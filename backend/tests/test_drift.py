"""Tests for drift detection algorithms."""

import numpy as np
import pytest

from core.drift.psi import PSIDetector
from core.drift.mmd import MMDDetector
from core.drift.cusum import CUSUMDetector
from core.drift.wasserstein import WassersteinDetector


class TestPSIDetector:
    """Tests for Population Stability Index."""

    def test_no_drift_identical_distributions(self):
        detector = PSIDetector(threshold=0.2)
        data = np.random.normal(0, 1, 1000)
        result = detector.detect(data, data)
        assert not result.is_drift
        assert result.score < 0.2

    def test_detects_mean_shift(self):
        detector = PSIDetector(threshold=0.2)
        reference = np.random.normal(0, 1, 1000)
        current = np.random.normal(2, 1, 1000)
        result = detector.detect(reference, current)
        assert result.is_drift
        assert result.score > 0.2

    def test_detects_variance_change(self):
        detector = PSIDetector(threshold=0.2)
        reference = np.random.normal(0, 1, 1000)
        current = np.random.normal(0, 3, 1000)
        result = detector.detect(reference, current)
        assert result.is_drift


class TestMMDDetector:
    """Tests for Maximum Mean Discrepancy."""

    def test_no_drift_same_distribution(self):
        detector = MMDDetector(threshold=0.05)
        reference = np.random.normal(0, 1, 200)
        current = np.random.normal(0, 1, 200)
        result = detector.detect(reference, current)
        assert result.p_value > 0.05

    def test_detects_distribution_shift(self):
        detector = MMDDetector(threshold=0.05)
        reference = np.random.normal(0, 1, 200)
        current = np.random.normal(3, 1, 200)
        result = detector.detect(reference, current)
        assert result.is_drift


class TestCUSUMDetector:
    """Tests for CUSUM change detection."""

    def test_detects_change_point(self):
        detector = CUSUMDetector(threshold=5.0, drift_magnitude=1.0)
        data = np.concatenate([
            np.random.normal(0, 1, 100),
            np.random.normal(3, 1, 100),
        ])
        result = detector.detect_change_points(data)
        assert len(result.change_points) > 0

    def test_no_false_alarm_stable(self):
        detector = CUSUMDetector(threshold=10.0, drift_magnitude=1.0)
        data = np.random.normal(0, 0.5, 200)
        result = detector.detect_change_points(data)
        assert len(result.change_points) == 0


class TestWassersteinDetector:
    """Tests for Wasserstein distance."""

    def test_zero_distance_identical(self):
        detector = WassersteinDetector(threshold=0.1)
        data = np.array([1.0, 2.0, 3.0, 4.0, 5.0])
        result = detector.detect(data, data)
        assert result.score == pytest.approx(0.0, abs=1e-10)

    def test_detects_shift(self):
        detector = WassersteinDetector(threshold=0.5)
        reference = np.random.normal(0, 1, 500)
        current = np.random.normal(2, 1, 500)
        result = detector.detect(reference, current)
        assert result.is_drift
        assert result.score > 0.5
