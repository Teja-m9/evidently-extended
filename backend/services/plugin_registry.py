"""Plugin system: register, discover, load custom metrics and detectors."""

from __future__ import annotations

import importlib
import importlib.util
import logging
import os
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Type

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import settings
from backend.models.database import Plugin, async_session_factory

logger = logging.getLogger(__name__)


# ── Plugin Interface ─────────────────────────────────────────────────────

class BasePlugin:
    """Base class that all plugins should extend."""

    name: str = "unnamed"
    version: str = "0.0.0"
    plugin_type: str = "metric"  # metric | detector | exporter | notifier

    def setup(self, config: Dict[str, Any] | None = None) -> None:
        """Called once when the plugin is loaded."""

    async def execute(self, **kwargs: Any) -> Any:
        """Main entry point for the plugin logic."""
        raise NotImplementedError

    def teardown(self) -> None:
        """Called when the plugin is unloaded."""


# ── Registry ─────────────────────────────────────────────────────────────

class PluginRegistry:
    """In-memory registry of loaded plugin instances, backed by the database."""

    def __init__(self) -> None:
        self._plugins: Dict[str, BasePlugin] = {}
        self._metadata: Dict[str, Dict[str, Any]] = {}

    # ── Public API ───────────────────────────────────────────────────────

    def register(
        self,
        name: str,
        plugin_instance: BasePlugin,
        metadata: Dict[str, Any] | None = None,
    ) -> None:
        """Register a plugin instance in memory."""
        if name in self._plugins:
            logger.warning("Plugin '%s' is already registered; overwriting.", name)
            self._plugins[name].teardown()

        self._plugins[name] = plugin_instance
        self._metadata[name] = metadata or {}
        logger.info("Plugin registered: %s (type=%s, v%s)", name, plugin_instance.plugin_type, plugin_instance.version)

    def unregister(self, name: str) -> None:
        """Unregister and teardown a plugin."""
        plugin = self._plugins.pop(name, None)
        self._metadata.pop(name, None)
        if plugin:
            plugin.teardown()
            logger.info("Plugin unregistered: %s", name)

    def get(self, name: str) -> BasePlugin | None:
        return self._plugins.get(name)

    def list_plugins(self, plugin_type: str | None = None) -> List[Dict[str, Any]]:
        """Return a list of registered plugins with their metadata."""
        results: List[Dict[str, Any]] = []
        for pname, plugin in self._plugins.items():
            if plugin_type and plugin.plugin_type != plugin_type:
                continue
            results.append(
                {
                    "name": pname,
                    "version": plugin.version,
                    "plugin_type": plugin.plugin_type,
                    "metadata": self._metadata.get(pname, {}),
                }
            )
        return results

    async def execute_plugin(self, name: str, **kwargs: Any) -> Any:
        """Execute a plugin by name."""
        plugin = self._plugins.get(name)
        if plugin is None:
            raise KeyError(f"Plugin '{name}' is not registered")
        return await plugin.execute(**kwargs)

    # ── Discovery & Loading ──────────────────────────────────────────────

    def discover_from_directory(self, directory: str | Path) -> List[str]:
        """Scan a directory for Python modules that define plugins.

        Each module should have a top-level ``plugin_class`` attribute
        pointing to a subclass of BasePlugin.
        """
        directory = Path(directory)
        if not directory.is_dir():
            logger.warning("Plugin directory does not exist: %s", directory)
            return []

        loaded: List[str] = []
        for filepath in sorted(directory.glob("*.py")):
            if filepath.name.startswith("_"):
                continue
            try:
                plugin_cls = self._load_class_from_file(filepath)
                if plugin_cls is None:
                    continue
                instance = plugin_cls()
                instance.setup()
                self.register(instance.name, instance, {"source": str(filepath)})
                loaded.append(instance.name)
            except Exception:
                logger.exception("Failed to load plugin from %s", filepath)

        return loaded

    async def discover_from_database(self) -> List[str]:
        """Load enabled plugins whose metadata is stored in the database."""
        loaded: List[str] = []
        async with async_session_factory() as session:
            result = await session.execute(
                select(Plugin).where(Plugin.is_enabled == True)  # noqa: E712
            )
            db_plugins = result.scalars().all()

        for record in db_plugins:
            try:
                plugin_cls = self._load_class_from_module(
                    record.module_path, record.entry_point
                )
                if plugin_cls is None:
                    continue
                instance = plugin_cls()
                instance.name = record.name
                instance.version = record.version
                instance.plugin_type = record.plugin_type
                instance.setup(record.config)
                self.register(
                    record.name,
                    instance,
                    {"db_id": str(record.id), "module_path": record.module_path},
                )
                loaded.append(record.name)
            except Exception:
                logger.exception("Failed to load plugin '%s' from database", record.name)

        return loaded

    # ── Internal Helpers ─────────────────────────────────────────────────

    @staticmethod
    def _load_class_from_file(filepath: Path) -> Type[BasePlugin] | None:
        """Import a module from a file path and return its ``plugin_class``."""
        module_name = f"_plugin_{filepath.stem}"
        spec = importlib.util.spec_from_file_location(module_name, filepath)
        if spec is None or spec.loader is None:
            return None
        module = importlib.util.module_from_spec(spec)
        sys.modules[module_name] = module
        spec.loader.exec_module(module)  # type: ignore[union-attr]

        cls = getattr(module, "plugin_class", None)
        if cls is None or not (isinstance(cls, type) and issubclass(cls, BasePlugin)):
            return None
        return cls

    @staticmethod
    def _load_class_from_module(module_path: str, entry_point: str) -> Type[BasePlugin] | None:
        """Import a class from a dotted module path and attribute name."""
        try:
            module = importlib.import_module(module_path)
            cls = getattr(module, entry_point, None)
            if cls is None or not (isinstance(cls, type) and issubclass(cls, BasePlugin)):
                logger.warning(
                    "%s.%s is not a valid BasePlugin subclass", module_path, entry_point
                )
                return None
            return cls
        except ModuleNotFoundError:
            logger.warning("Module '%s' not found", module_path)
            return None

    def teardown_all(self) -> None:
        """Teardown all registered plugins."""
        for name in list(self._plugins.keys()):
            self.unregister(name)


# ── Singleton ────────────────────────────────────────────────────────────

registry = PluginRegistry()


async def initialize_plugins() -> None:
    """Load plugins from the configured directory and database."""
    plugin_dir = Path(settings.plugin_directory)
    if plugin_dir.is_dir():
        loaded_files = registry.discover_from_directory(plugin_dir)
        logger.info("Loaded %d plugins from directory '%s'", len(loaded_files), plugin_dir)

    try:
        loaded_db = await registry.discover_from_database()
        logger.info("Loaded %d plugins from database", len(loaded_db))
    except Exception:
        logger.warning("Could not load plugins from database (DB may not be ready)")
