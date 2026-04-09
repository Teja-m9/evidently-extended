"""High-performance computation engine with caching and async batch processing.

Provides:
- **LRU result caching** with TTL support for expensive computations.
- **Async batch processor** that collects items and processes them in
  configurable-size batches on a background thread / asyncio task.
- **Computation registry** for named computation functions with automatic
  caching and profiling.
"""

from __future__ import annotations

import asyncio
import functools
import hashlib
import logging
import pickle
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass, field
from enum import Enum
from typing import (
    Any,
    Awaitable,
    Callable,
    Dict,
    Generic,
    List,
    Optional,
    Sequence,
    Tuple,
    TypeVar,
)

import numpy as np

logger = logging.getLogger(__name__)

__all__ = [
    "TTLCache",
    "BatchProcessor",
    "AsyncBatchProcessor",
    "ComputationEngine",
    "CacheStats",
    "BatchResult",
]

T = TypeVar("T")
R = TypeVar("R")


# ---------------------------------------------------------------------------
# Cache statistics
# ---------------------------------------------------------------------------


@dataclass
class CacheStats:
    """Runtime statistics for a TTLCache instance."""

    hits: int = 0
    misses: int = 0
    evictions: int = 0
    current_size: int = 0
    max_size: int = 0

    @property
    def hit_rate(self) -> float:
        total = self.hits + self.misses
        return self.hits / total if total > 0 else 0.0

    def to_dict(self) -> dict:
        return {
            "hits": self.hits,
            "misses": self.misses,
            "evictions": self.evictions,
            "current_size": self.current_size,
            "max_size": self.max_size,
            "hit_rate": self.hit_rate,
        }


# ---------------------------------------------------------------------------
# TTL-aware LRU cache
# ---------------------------------------------------------------------------


class TTLCache(Generic[T]):
    """Thread-safe LRU cache with per-entry time-to-live.

    Parameters
    ----------
    max_size : int
        Maximum number of entries.
    default_ttl : float
        Default time-to-live in seconds.  0 means entries never expire.
    """

    def __init__(self, max_size: int = 1024, default_ttl: float = 300.0) -> None:
        self._max_size = max_size
        self._default_ttl = default_ttl
        self._lock = threading.Lock()
        self._store: OrderedDict[str, Tuple[T, float]] = OrderedDict()  # key -> (value, expires_at)
        self._stats = CacheStats(max_size=max_size)

    # -- helpers -----------------------------------------------------------

    @staticmethod
    def make_key(*args: Any, **kwargs: Any) -> str:
        """Create a deterministic cache key from arbitrary arguments."""
        raw = pickle.dumps((args, sorted(kwargs.items())), protocol=pickle.HIGHEST_PROTOCOL)
        return hashlib.sha256(raw).hexdigest()

    # -- public API --------------------------------------------------------

    def get(self, key: str) -> Optional[T]:
        """Retrieve a value by *key*, returning *None* on miss or expiry."""
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                self._stats.misses += 1
                return None
            value, expires_at = entry
            if expires_at > 0 and time.monotonic() > expires_at:
                # Expired -- remove and count as miss
                del self._store[key]
                self._stats.misses += 1
                self._stats.evictions += 1
                self._stats.current_size = len(self._store)
                return None
            # Move to end (most recently used)
            self._store.move_to_end(key)
            self._stats.hits += 1
            return value

    def put(self, key: str, value: T, ttl: Optional[float] = None) -> None:
        """Insert or update an entry."""
        ttl = ttl if ttl is not None else self._default_ttl
        expires_at = (time.monotonic() + ttl) if ttl > 0 else 0.0
        with self._lock:
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = (value, expires_at)
            # Evict LRU entries if over capacity
            while len(self._store) > self._max_size:
                self._store.popitem(last=False)
                self._stats.evictions += 1
            self._stats.current_size = len(self._store)

    def invalidate(self, key: str) -> bool:
        """Remove a single entry.  Returns True if the key existed."""
        with self._lock:
            if key in self._store:
                del self._store[key]
                self._stats.current_size = len(self._store)
                return True
            return False

    def clear(self) -> None:
        with self._lock:
            self._store.clear()
            self._stats.current_size = 0

    @property
    def stats(self) -> CacheStats:
        with self._lock:
            self._stats.current_size = len(self._store)
            return CacheStats(
                hits=self._stats.hits,
                misses=self._stats.misses,
                evictions=self._stats.evictions,
                current_size=self._stats.current_size,
                max_size=self._stats.max_size,
            )

    def __len__(self) -> int:
        with self._lock:
            return len(self._store)


# ---------------------------------------------------------------------------
# Batch processing
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class BatchResult(Generic[R]):
    """Result of a batch computation."""

    results: List[R]
    batch_size: int
    processing_time_seconds: float
    errors: List[Optional[Exception]]

    def to_dict(self) -> dict:
        return {
            "batch_size": self.batch_size,
            "processing_time_seconds": self.processing_time_seconds,
            "n_errors": sum(1 for e in self.errors if e is not None),
        }


class BatchProcessor(Generic[T, R]):
    """Synchronous batch processor.

    Collects items and processes them in batches using a caller-provided
    function.

    Parameters
    ----------
    process_fn : callable
        A function that takes ``List[T]`` and returns ``List[R]``.
    batch_size : int
        Maximum items per batch.
    """

    def __init__(
        self,
        process_fn: Callable[[List[T]], List[R]],
        batch_size: int = 64,
    ) -> None:
        self._process_fn = process_fn
        self._batch_size = batch_size
        self._buffer: List[T] = []
        self._lock = threading.Lock()

    def add(self, item: T) -> Optional[BatchResult[R]]:
        """Add an item.  Returns a :class:`BatchResult` when a full batch is ready."""
        with self._lock:
            self._buffer.append(item)
            if len(self._buffer) >= self._batch_size:
                return self._flush_locked()
            return None

    def add_many(self, items: Sequence[T]) -> List[BatchResult[R]]:
        """Add multiple items, flushing as batches fill."""
        results: List[BatchResult[R]] = []
        with self._lock:
            self._buffer.extend(items)
            while len(self._buffer) >= self._batch_size:
                results.append(self._flush_locked())
        return results

    def flush(self) -> Optional[BatchResult[R]]:
        """Force-process whatever is currently in the buffer."""
        with self._lock:
            if not self._buffer:
                return None
            return self._flush_locked()

    def _flush_locked(self) -> BatchResult[R]:
        batch = self._buffer[: self._batch_size]
        self._buffer = self._buffer[self._batch_size :]
        t0 = time.perf_counter()
        errors: List[Optional[Exception]] = [None] * len(batch)
        try:
            out = self._process_fn(batch)
        except Exception as exc:
            logger.exception("Batch processing failed")
            out = []
            errors = [exc] * len(batch)
        elapsed = time.perf_counter() - t0
        return BatchResult(
            results=out,
            batch_size=len(batch),
            processing_time_seconds=elapsed,
            errors=errors,
        )

    @property
    def pending(self) -> int:
        with self._lock:
            return len(self._buffer)


class AsyncBatchProcessor(Generic[T, R]):
    """Asyncio-based batch processor.

    Accumulates items and processes them via an async function when the
    batch is full or when :meth:`flush` is called.

    Parameters
    ----------
    process_fn : async callable
        An async function that takes ``List[T]`` and returns ``List[R]``.
    batch_size : int
        Maximum items per batch.
    max_wait_seconds : float
        Maximum time to wait before auto-flushing a partial batch.
        Set to 0 to disable time-based flushing.
    """

    def __init__(
        self,
        process_fn: Callable[[List[T]], Awaitable[List[R]]],
        batch_size: int = 64,
        max_wait_seconds: float = 1.0,
    ) -> None:
        self._process_fn = process_fn
        self._batch_size = batch_size
        self._max_wait = max_wait_seconds

        self._buffer: List[T] = []
        self._lock = asyncio.Lock()
        self._timer_task: Optional[asyncio.Task] = None
        self._results: List[BatchResult[R]] = []

    async def add(self, item: T) -> Optional[BatchResult[R]]:
        async with self._lock:
            self._buffer.append(item)
            if len(self._buffer) >= self._batch_size:
                return await self._flush_locked()
            # Start a timer for partial-batch flushing
            self._start_timer()
            return None

    async def add_many(self, items: Sequence[T]) -> List[BatchResult[R]]:
        results: List[BatchResult[R]] = []
        async with self._lock:
            self._buffer.extend(items)
            while len(self._buffer) >= self._batch_size:
                results.append(await self._flush_locked())
            if self._buffer:
                self._start_timer()
        return results

    async def flush(self) -> Optional[BatchResult[R]]:
        async with self._lock:
            self._cancel_timer()
            if not self._buffer:
                return None
            return await self._flush_locked()

    async def _flush_locked(self) -> BatchResult[R]:
        self._cancel_timer()
        batch = self._buffer[: self._batch_size]
        self._buffer = self._buffer[self._batch_size :]
        t0 = time.perf_counter()
        errors: List[Optional[Exception]] = [None] * len(batch)
        try:
            out = await self._process_fn(batch)
        except Exception as exc:
            logger.exception("Async batch processing failed")
            out = []
            errors = [exc] * len(batch)
        elapsed = time.perf_counter() - t0
        result = BatchResult(
            results=out,
            batch_size=len(batch),
            processing_time_seconds=elapsed,
            errors=errors,
        )
        self._results.append(result)
        return result

    def _start_timer(self) -> None:
        if self._max_wait <= 0:
            return
        if self._timer_task is not None and not self._timer_task.done():
            return
        try:
            loop = asyncio.get_running_loop()
            self._timer_task = loop.create_task(self._timer_flush())
        except RuntimeError:
            pass

    def _cancel_timer(self) -> None:
        if self._timer_task is not None and not self._timer_task.done():
            self._timer_task.cancel()
            self._timer_task = None

    async def _timer_flush(self) -> None:
        await asyncio.sleep(self._max_wait)
        await self.flush()

    @property
    def pending(self) -> int:
        return len(self._buffer)


# ---------------------------------------------------------------------------
# Computation registry / engine
# ---------------------------------------------------------------------------


class ComputationEngine:
    """Registry for named computation functions with automatic caching and profiling.

    Usage::

        engine = ComputationEngine()

        @engine.register("psi")
        def compute_psi(ref, actual):
            ...
            return result

        result = engine.run("psi", ref_data, actual_data)
        # Second call with same args hits cache.
        result = engine.run("psi", ref_data, actual_data)

    Parameters
    ----------
    cache_max_size : int
        Max entries in the shared result cache.
    cache_ttl : float
        Default TTL for cached results (seconds).
    """

    def __init__(
        self,
        cache_max_size: int = 2048,
        cache_ttl: float = 300.0,
    ) -> None:
        self._cache: TTLCache[Any] = TTLCache(max_size=cache_max_size, default_ttl=cache_ttl)
        self._registry: Dict[str, Callable] = {}
        self._async_registry: Dict[str, Callable] = {}
        self._timings: Dict[str, List[float]] = {}

    # -- registration ------------------------------------------------------

    def register(
        self,
        name: str,
        ttl: Optional[float] = None,
        cache: bool = True,
    ) -> Callable:
        """Decorator to register a synchronous computation function.

        Parameters
        ----------
        name : str
            Unique name for the computation.
        ttl : float, optional
            Cache TTL override.
        cache : bool
            Whether to cache results (default True).
        """

        def decorator(fn: Callable) -> Callable:
            @functools.wraps(fn)
            def wrapper(*args: Any, **kwargs: Any) -> Any:
                if cache:
                    key = self._cache.make_key(name, *args, **kwargs)
                    cached = self._cache.get(key)
                    if cached is not None:
                        return cached

                t0 = time.perf_counter()
                result = fn(*args, **kwargs)
                elapsed = time.perf_counter() - t0

                self._timings.setdefault(name, []).append(elapsed)

                if cache:
                    self._cache.put(key, result, ttl=ttl)

                return result

            self._registry[name] = wrapper
            return wrapper

        return decorator

    def register_async(
        self,
        name: str,
        ttl: Optional[float] = None,
        cache: bool = True,
    ) -> Callable:
        """Decorator to register an async computation function."""

        def decorator(fn: Callable[..., Awaitable[Any]]) -> Callable[..., Awaitable[Any]]:
            @functools.wraps(fn)
            async def wrapper(*args: Any, **kwargs: Any) -> Any:
                if cache:
                    key = self._cache.make_key(name, *args, **kwargs)
                    cached = self._cache.get(key)
                    if cached is not None:
                        return cached

                t0 = time.perf_counter()
                result = await fn(*args, **kwargs)
                elapsed = time.perf_counter() - t0

                self._timings.setdefault(name, []).append(elapsed)

                if cache:
                    self._cache.put(key, result, ttl=ttl)

                return result

            self._async_registry[name] = wrapper
            return wrapper

        return decorator

    # -- execution ---------------------------------------------------------

    def run(self, name: str, *args: Any, **kwargs: Any) -> Any:
        """Run a registered synchronous computation by name."""
        fn = self._registry.get(name)
        if fn is None:
            raise KeyError(f"No computation registered with name {name!r}")
        return fn(*args, **kwargs)

    async def run_async(self, name: str, *args: Any, **kwargs: Any) -> Any:
        """Run a registered async computation by name."""
        fn = self._async_registry.get(name)
        if fn is None:
            raise KeyError(f"No async computation registered with name {name!r}")
        return await fn(*args, **kwargs)

    # -- profiling / introspection -----------------------------------------

    def get_timings(self, name: str) -> Dict[str, float]:
        """Return profiling statistics for a named computation."""
        times = self._timings.get(name, [])
        if not times:
            return {"count": 0, "mean": 0.0, "min": 0.0, "max": 0.0, "total": 0.0}
        arr = np.array(times, dtype=np.float64)
        return {
            "count": len(times),
            "mean": float(np.mean(arr)),
            "min": float(np.min(arr)),
            "max": float(np.max(arr)),
            "p50": float(np.median(arr)),
            "p95": float(np.percentile(arr, 95)),
            "p99": float(np.percentile(arr, 99)),
            "total": float(np.sum(arr)),
        }

    def all_timings(self) -> Dict[str, Dict[str, float]]:
        return {name: self.get_timings(name) for name in self._timings}

    @property
    def cache_stats(self) -> CacheStats:
        return self._cache.stats

    @property
    def registered_names(self) -> List[str]:
        return sorted(set(self._registry.keys()) | set(self._async_registry.keys()))

    def invalidate_cache(self, name: str, *args: Any, **kwargs: Any) -> bool:
        """Invalidate a specific cached result."""
        key = self._cache.make_key(name, *args, **kwargs)
        return self._cache.invalidate(key)

    def clear_cache(self) -> None:
        self._cache.clear()

    def clear_timings(self) -> None:
        self._timings.clear()
