from pathlib import Path

import cv2
import numpy as np

from src.vision.edge_extraction.line_detector import detect_connector_segments


def test_detect_connector_segments_accepts_flat_hough_rows(
    monkeypatch,
    tmp_path: Path,
) -> None:
    image_path = tmp_path / "diagram.png"
    cv2.imwrite(str(image_path), np.full((120, 160, 3), 255, dtype=np.uint8))

    monkeypatch.setattr(
        cv2,
        "HoughLinesP",
        lambda *args, **kwargs: np.array([[10, 20, 140, 20]], dtype=np.int32),
    )

    result = detect_connector_segments(image_path)

    assert result["ok"] is True
    assert result["segment_count"] == 1
    assert result["segments"][0] == {
        "segment_id": "SEG-001",
        "x1": 10,
        "y1": 20,
        "x2": 140,
        "y2": 20,
        "length": 130.0,
        "angle": 0.0,
        "confidence": 0.708,
    }


def test_detect_connector_segments_accepts_nested_hough_rows(
    monkeypatch,
    tmp_path: Path,
) -> None:
    image_path = tmp_path / "diagram.png"
    cv2.imwrite(str(image_path), np.full((120, 160, 3), 255, dtype=np.uint8))

    monkeypatch.setattr(
        cv2,
        "HoughLinesP",
        lambda *args, **kwargs: np.array([[[10, 20, 140, 20]]], dtype=np.int32),
    )

    result = detect_connector_segments(image_path)

    assert result["ok"] is True
    assert result["segment_count"] == 1
    assert result["segments"][0]["x1"] == 10
    assert result["segments"][0]["x2"] == 140
