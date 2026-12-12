from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import random
import re
import sys
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
SRC_ROOT = REPO_ROOT / "src"
APP_ROOT = REPO_ROOT / "app"

for module_root in (SRC_ROOT, APP_ROOT):
    module_path = str(module_root)
    if module_path not in sys.path:
        sys.path.insert(0, module_path)


def read_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError):
        return default


def json_safe(value: Any) -> Any:
    if isinstance(value, Path):
        return str(value)
    if isinstance(value, dict):
        return {str(key): json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [json_safe(item) for item in value]
    return value


def resolve_repo_path(raw: str | Path | None) -> Path:
    if not raw:
        return Path("")
    path = Path(raw)
    if path.exists():
        return path.resolve()
    rooted_segments = ("assets", "datasets", "outputs", "runtime_state", "model_artifacts")
    if path.is_absolute():
        for index, part in enumerate(path.parts):
            if part in rooted_segments:
                candidate = REPO_ROOT.joinpath(*path.parts[index:])
                if candidate.exists():
                    return candidate.resolve()
    candidate = REPO_ROOT / path
    return candidate.resolve() if candidate.exists() else candidate


def asset_url(raw: str | Path | None) -> str:
    path = resolve_repo_path(raw)
    if not path or not path.exists() or not path.is_file():
        return ""
    try:
        relative = path.relative_to(REPO_ROOT)
    except ValueError:
        return ""
    return f"/api/file?path={relative.as_posix()}"


def find_scenario_dir(scenario_id: str) -> Path | None:
    for split in ("train", "val", "test"):
        candidate = REPO_ROOT / "datasets" / "infragraph_v3" / "scenarios" / split / scenario_id
        if candidate.exists():
            return candidate
    return None


def load_gnn_result(scenario_id: str) -> dict[str, Any]:
    candidates = [
        REPO_ROOT
        / "outputs"
        / "enterprise_gnn_rca_v2"
        / f"{scenario_id}_enterprise_gnn_v2_rca_result.json",
        REPO_ROOT
        / "outputs"
        / "enterprise_gnn_rca"
        / f"{scenario_id}_enterprise_gnn_rca_result.json",
        REPO_ROOT
        / "assets"
        / "preloaded"
        / "enterprise_gnn_rca"
        / f"{scenario_id}_enterprise_gnn_rca_result.json",
    ]
    for path in candidates:
        value = read_json(path, {})
        if isinstance(value, dict) and value:
            value["_source_path"] = str(path)
            return value
    return {}


def list_scenarios() -> list[str]:
    base = REPO_ROOT / "datasets" / "infragraph_v3" / "scenarios"
    scenarios: set[str] = set()
    for split in ("train", "val", "test"):
        split_dir = base / split
        if split_dir.exists():
            scenarios.update(path.name for path in split_dir.iterdir() if path.is_dir())
    return sorted(scenarios)


GLOBAL_MEMORY_ROOT = REPO_ROOT / "runtime_state" / "global_graph_memory"


@lru_cache(maxsize=1)
def _global_memory_document() -> dict[str, Any]:
    value = read_json(GLOBAL_MEMORY_ROOT / "infragraph_global_graph.json", {})
    return value if isinstance(value, dict) else {}


def global_memory_summary() -> dict[str, Any]:
    summary = read_json(GLOBAL_MEMORY_ROOT / "summary.json", {})
    document = _global_memory_document()
    nodes = document.get("nodes", [])
    edges = document.get("edges", [])
    if not isinstance(summary, dict):
        summary = {}
    return {
        **summary,
        "available": bool(nodes or edges),
        "node_types": sorted(
            {str(node.get("type", "")) for node in nodes if node.get("type")}
        ),
        "diagram_types": sorted(
            {
                str(node.get("diagram_type", ""))
                for node in nodes
                if node.get("diagram_type")
            }
        ),
        "splits": sorted(
            {str(node.get("split", "")) for node in nodes if node.get("split")}
        ),
        "scenarios": sorted(
            {
                str(node.get("scenario_id", ""))
                for node in nodes
                if node.get("scenario_id")
            }
        ),
        "relationships": sorted(
            {
                str(edge.get("relationship", ""))
                for edge in edges
                if edge.get("relationship")
            }
        ),
        "source_diagrams": sorted(
            {
                str(edge.get("source_diagram", ""))
                for edge in edges
                if edge.get("source_diagram")
            }
        ),
        "target_diagrams": sorted(
            {
                str(edge.get("target_diagram", ""))
                for edge in edges
                if edge.get("target_diagram")
            }
        ),
    }


def global_memory_graph(
    split: str = "all",
    node_type: str = "all",
    diagram_type: str = "all",
    cross_only: bool = False,
    max_nodes: int = 500,
) -> dict[str, Any]:
    document = _global_memory_document()
    nodes = [
        node
        for node in document.get("nodes", [])
        if (split == "all" or node.get("split") == split)
        and (node_type == "all" or node.get("type") == node_type)
        and (diagram_type == "all" or node.get("diagram_type") == diagram_type)
    ]
    node_ids = {str(node.get("global_node_id", "")) for node in nodes}
    edges = [
        edge
        for edge in document.get("edges", [])
        if edge.get("source_global_id") in node_ids
        and edge.get("target_global_id") in node_ids
        and (not cross_only or edge.get("edge_scope") == "cross_diagram")
    ]
    if cross_only:
        connected_ids = {
            str(node_id)
            for edge in edges
            for node_id in (
                edge.get("source_global_id", ""),
                edge.get("target_global_id", ""),
            )
            if node_id
        }
        nodes = [node for node in nodes if node.get("global_node_id") in connected_ids]

    filtered_node_count = len(nodes)
    filtered_edge_count = len(edges)
    rendered_nodes = nodes[: max(1, min(max_nodes, 2500))]
    rendered_ids = {
        str(node.get("global_node_id", "")) for node in rendered_nodes
    }
    rendered_edges = [
        edge
        for edge in edges
        if edge.get("source_global_id") in rendered_ids
        and edge.get("target_global_id") in rendered_ids
    ]
    return {
        "nodes": [
            {
                **node,
                "id": node.get("global_node_id"),
                "node_id": node.get("node_id"),
                "diagram_id": node.get("diagram_id"),
            }
            for node in rendered_nodes
        ],
        "edges": [
            {
                **edge,
                "source": edge.get("source_global_id"),
                "target": edge.get("target_global_id"),
            }
            for edge in rendered_edges
        ],
        "counts": {
            "global_nodes": len(document.get("nodes", [])),
            "global_edges": len(document.get("edges", [])),
            "filtered_nodes": filtered_node_count,
            "filtered_edges": filtered_edge_count,
            "rendered_nodes": len(rendered_nodes),
            "rendered_edges": len(rendered_edges),
        },
    }


def global_memory_edges(
    scenario: str = "all",
    edge_scope: str = "all",
    relationship: str = "all",
    source_diagram: str = "all",
    target_diagram: str = "all",
    source_contains: str = "",
    target_contains: str = "",
    cross_only: bool = False,
    limit: int = 500,
) -> dict[str, Any]:
    document = _global_memory_document()
    all_edges = document.get("edges", [])
    source_needle = source_contains.strip().lower()
    target_needle = target_contains.strip().lower()
    selected_scope = "cross_diagram" if cross_only else edge_scope
    rows = [
        edge
        for edge in all_edges
        if (scenario == "all" or edge.get("scenario_id") == scenario)
        and (selected_scope == "all" or edge.get("edge_scope") == selected_scope)
        and (relationship == "all" or edge.get("relationship") == relationship)
        and (source_diagram == "all" or edge.get("source_diagram") == source_diagram)
        and (target_diagram == "all" or edge.get("target_diagram") == target_diagram)
        and (
            not source_needle
            or source_needle in str(edge.get("source_global_id", "")).lower()
        )
        and (
            not target_needle
            or target_needle in str(edge.get("target_global_id", "")).lower()
        )
    ]
    return {
        "rows": [
            {
                "scenario_id": edge.get("scenario_id", ""),
                "source": edge.get("source_global_id", ""),
                "target": edge.get("target_global_id", ""),
                "relationship": edge.get("relationship", ""),
                "label": edge.get("label", ""),
                "edge_scope": edge.get("edge_scope", ""),
                "source_diagram": edge.get("source_diagram", ""),
                "target_diagram": edge.get("target_diagram", ""),
            }
            for edge in rows[: max(1, min(limit, 2000))]
        ],
        "filtered_total": len(rows),
        "returned": min(len(rows), max(1, min(limit, 2000))),
        "metrics": {
            "total_edges": len(all_edges),
            "local_edges": sum(
                1 for edge in all_edges if edge.get("edge_scope") == "local"
            ),
            "cross_diagram_edges": sum(
                1
                for edge in all_edges
                if edge.get("edge_scope") == "cross_diagram"
            ),
            "unique_relationships": len(
                {
                    edge.get("relationship")
                    for edge in all_edges
                    if edge.get("relationship")
                }
            ),
            "scenarios": len(
                {
                    edge.get("scenario_id")
                    for edge in all_edges
                    if edge.get("scenario_id")
                }
            ),
        },
    }


def gnn_runtime() -> dict[str, Any]:
    model_candidates = [
        REPO_ROOT / "model_artifacts" / "enterprise_gnn_rca" / "enterprise_gnn_rca.pt",
        REPO_ROOT / "model_artifacts" / "enterprise_gnn_rca_v2" / "enterprise_gnn_v2_rca.pt",
        REPO_ROOT / "assets" / "preloaded" / "enterprise_gnn_rca" / "enterprise_gnn_model.pt",
    ]
    model_path = next((path for path in model_candidates if path.exists()), None)
    metrics_path = (
        REPO_ROOT
        / "assets"
        / "preloaded"
        / "enterprise_gnn_rca"
        / "enterprise_gnn_metrics.json"
    )
    return {
        "model_available": bool(model_path),
        "model_path": str(model_path or model_candidates[0]),
        "model_source": (
            "model_artifacts (canonical)"
            if model_path and "model_artifacts" in model_path.parts
            else "preloaded artifact"
        ),
        "metrics_path": str(metrics_path),
        "metrics_available": metrics_path.exists(),
    }


def _preloaded_artifacts(scenario_id: str) -> dict[str, Any]:
    preloaded = REPO_ROOT / "assets" / "preloaded"
    return {
        "gnn": load_gnn_result(scenario_id),
        "correlation": read_json(preloaded / "event_correlation" / f"{scenario_id}.json", {}),
        "remediation": read_json(preloaded / "remediation" / f"{scenario_id}.json", {}),
        "enterprise": read_json(preloaded / "enterprise_gnn_rca" / f"{scenario_id}.json", {}),
    }


def _overlay_url(record: dict[str, Any], connectors: bool = False) -> str:
    gallery_id = str(record.get("gallery_id", "unknown"))
    filename = "detected_clean_connectors.png" if connectors else "detected_clean.png"
    candidates = [
        REPO_ROOT / "assets" / "preloaded" / "annotation_overlays" / gallery_id / filename,
        REPO_ROOT / "runtime_state" / "native_overlays" / gallery_id / filename,
    ]
    if connectors:
        candidates.extend(
            [
                REPO_ROOT
                / "assets"
                / "preloaded"
                / "annotation_overlays"
                / gallery_id
                / "detected_clean.png",
                REPO_ROOT / "runtime_state" / "native_overlays" / gallery_id / "detected_clean.png",
            ]
        )
    for path in candidates:
        if path.exists():
            return asset_url(path)

    image_path = resolve_repo_path(record.get("image_path"))
    annotation_path = resolve_repo_path(record.get("annotation_path"))
    if not image_path.exists() or not annotation_path.exists():
        return ""
    try:
        from runtime_ingestion import render_v3_annotation_preview

        output_dir = REPO_ROOT / "runtime_state" / "native_overlays" / gallery_id
        output_dir.mkdir(parents=True, exist_ok=True)
        output_path = output_dir / filename
        render_v3_annotation_preview(
            image_path,
            annotation_path,
            output_path,
            overlay_mode="clean",
            draw_connectors=connectors,
        )
        return asset_url(output_path)
    except Exception:
        return ""


def gallery_records() -> list[dict[str, Any]]:
    records = read_json(REPO_ROOT / "assets" / "gallery" / "manifest.json", [])
    if not isinstance(records, list):
        return []
    output: list[dict[str, Any]] = []
    for raw in records:
        record = dict(raw)
        record["image_url"] = asset_url(record.get("image_path"))
        detected = resolve_repo_path(record.get("detected_preview_path"))
        record["detected_url"] = asset_url(detected) if detected.exists() else ""
        output.append(record)
    return output


def onboarding_records() -> list[dict[str, Any]]:
    records = read_json(REPO_ROOT / "assets" / "onboarding" / "manifest.json", [])
    if not isinstance(records, list):
        return []
    output: list[dict[str, Any]] = []
    for raw in records:
        record = dict(raw)
        record["image_url"] = asset_url(record.get("image_path"))
        output.append(record)
    return output


def find_record(record_id: str, *, onboarding: bool = False) -> dict[str, Any]:
    records = onboarding_records() if onboarding else gallery_records()
    id_key = "sample_id" if onboarding else "gallery_id"
    for record in records:
        if str(record.get(id_key)) == record_id:
            return record
    raise KeyError(record_id)


def readiness() -> dict[str, Any]:
    checks: list[dict[str, Any]] = []

    def add(label: str, ok: bool, optional: bool = False, detail: str = "") -> None:
        checks.append({"label": label, "ok": bool(ok), "optional": optional, "detail": detail})

    scenario = find_scenario_dir("enterprise_v3_0072")
    add("Gallery manifest", (REPO_ROOT / "assets" / "gallery" / "manifest.json").exists())
    add("Onboarding manifest", (REPO_ROOT / "assets" / "onboarding" / "manifest.json").exists())
    add("V3 scenario library", bool(list_scenarios()))
    add("Hero enterprise graph", bool(scenario and (scenario / "enterprise_graph.json").exists()))
    add("Hero alert evidence", bool(scenario and (scenario / "alerts.json").exists()))
    add(
        "Enterprise GNN output",
        (REPO_ROOT / "assets" / "preloaded" / "enterprise_gnn_rca").exists(),
    )
    add(
        "Local topology model",
        (REPO_ROOT / "model_artifacts" / "topology_rca" / "topology_rca_model.joblib").exists(),
        optional=True,
    )
    add(
        "RF-DETR checkpoint",
        (REPO_ROOT / "model_artifacts" / "rfdetr_v3" / "checkpoint_best_total.pth").exists(),
        optional=True,
    )
    add("Interactive graph runtime", importlib.util.find_spec("networkx") is not None, optional=True)
    add("Vector memory", importlib.util.find_spec("chromadb") is not None, optional=True)
    qwen_url = (
        os.environ.get("INFRAGRAPH_QWEN_BASE_URL")
        or os.environ.get("QWEN_BASE_URL")
        or "http://localhost:8000/v1"
    )
    qwen_ok = False
    try:
        from ai_remediation import check_vllm_available

        qwen_ok = check_vllm_available(qwen_url, timeout=1)
    except Exception:
        pass
    add("Qwen/vLLM endpoint", qwen_ok, optional=True, detail=qwen_url)
    try:
        from ai_remediation import check_gemini_available, get_gemini_runtime_config

        gemini_config = get_gemini_runtime_config()
        add(
            "Gemini/Vertex AI",
            check_gemini_available(),
            optional=True,
            detail=(
                f"{gemini_config.get('model', 'gemini-2.5-flash')} · "
                f"{gemini_config.get('project', 'project unavailable')} · "
                f"{gemini_config.get('location', 'us-central1')}"
            ),
        )
    except Exception as exc:
        add("Gemini/Vertex AI", False, optional=True, detail=str(exc))
    ready = sum(1 for item in checks if item["ok"])
    required = [item for item in checks if not item["optional"]]
    return {
        "checks": checks,
        "ready": ready,
        "total": len(checks),
        "required_ready": all(item["ok"] for item in required),
    }


def remediation_runtime() -> dict[str, Any]:
    qwen_url = (
        os.environ.get("INFRAGRAPH_QWEN_BASE_URL")
        or os.environ.get("QWEN_BASE_URL")
        or "http://localhost:8000/v1"
    ).rstrip("/")
    qwen_model = (
        os.environ.get("INFRAGRAPH_QWEN_MODEL")
        or os.environ.get("QWEN_MODEL")
        or "Qwen/Qwen3-8B"
    )
    qwen_available = False
    try:
        from ai_remediation import check_vllm_available

        qwen_available = check_vllm_available(qwen_url, timeout=1)
    except Exception:
        pass
    gemini_available = False
    gemini_config: dict[str, Any] = {}
    try:
        from ai_remediation import check_gemini_available, get_gemini_runtime_config

        gemini_config = get_gemini_runtime_config()
        gemini_available = check_gemini_available()
    except Exception:
        pass

    configured_adapter = os.environ.get("INFRAGRAPH_LORA_ADAPTER_PATH", "").strip()
    adapter_candidates = [
        Path(configured_adapter) if configured_adapter else None,
        REPO_ROOT / "model_artifacts" / "qwen_lora" / "infragraph_sop_grounded",
        REPO_ROOT / "model_artifacts" / "qwen3_grpo_lora_adapter",
    ]
    adapter_path = next(
        (
            candidate
            for candidate in adapter_candidates
            if candidate
            and candidate.exists()
            and (candidate / "adapter_config.json").exists()
        ),
        None,
    )
    adapter_available = bool(adapter_path)
    adapter_configured = bool(
        configured_adapter
        and adapter_path
        and Path(configured_adapter).resolve() == adapter_path.resolve()
    )
    adapter_loaded = bool(qwen_available and adapter_configured)

    return {
        "qwen_available": qwen_available,
        "qwen_base_url": qwen_url,
        "qwen_model": qwen_model,
        "gemini_available": gemini_available,
        "gemini_project": gemini_config.get("project", ""),
        "gemini_location": gemini_config.get("location", ""),
        "gemini_model": gemini_config.get("model", "gemini-2.5-flash"),
        "gemini_credentials": gemini_config.get("credentials_type", ""),
        "adapter_available": adapter_available,
        "adapter_configured": adapter_configured,
        "adapter_loaded": adapter_loaded,
        "adapter_path": str(adapter_path or configured_adapter),
        "adapter_status": (
            "Loaded"
            if adapter_loaded
            else "Available, not served"
            if adapter_available
            else "Not found"
        ),
    }


def diagram_detail(gallery_id: str, connectors: bool = False) -> dict[str, Any]:
    record = find_record(gallery_id)
    local_graph = read_json(resolve_repo_path(record.get("local_graph_path")), {})
    annotation = read_json(resolve_repo_path(record.get("annotation_path")), {})
    enterprise_graph = read_json(resolve_repo_path(record.get("enterprise_graph_path")), {})
    stitch_map = read_json(resolve_repo_path(record.get("stitch_map_path")), {})
    alerts = read_json(resolve_repo_path(record.get("alerts_path")), {})

    packet: dict[str, Any] = {}
    try:
        from runtime_ingestion import (
            build_connector_rows,
            build_device_rows,
            build_interface_rows,
            build_ocr_rows,
        )

        detection_source = "Verified Annotation"
        packet = {
            "devices": build_device_rows(local_graph, annotation, detection_source),
            "connectors": build_connector_rows(local_graph, annotation, detection_source),
            "interfaces": build_interface_rows(local_graph, annotation),
            "ocr_text": build_ocr_rows(annotation),
        }
    except Exception:
        packet = {
            "devices": local_graph.get("nodes", []),
            "connectors": local_graph.get("edges", []),
            "interfaces": annotation.get("interfaces", []),
            "ocr_text": annotation.get("text_blocks", []),
        }
    record["overlay_url"] = _overlay_url(record, connectors)
    record["overlay_connectors_url"] = _overlay_url(record, True)
    scenario_id = str(record.get("source_scenario_id", ""))
    return {
        "record": record,
        "local_graph": local_graph,
        "annotation": annotation,
        "enterprise_graph": enterprise_graph,
        "stitch_map": stitch_map,
        "alerts": alerts,
        "packet": packet,
        "artifacts": _preloaded_artifacts(scenario_id),
    }


def onboarding_runtime() -> dict[str, Any]:
    result: dict[str, Any] = {
        "bridge_available": False,
        "checkpoint": "",
        "checkpoint_available": False,
        "runtime": {},
        "http": {},
    }
    try:
        from rfdetr_subprocess_bridge import (
            check_rfdetr_http_service,
            find_best_rfdetr_checkpoint,
            resolve_rfdetr_python_details,
        )

        checkpoint = find_best_rfdetr_checkpoint(REPO_ROOT)
        resolution = resolve_rfdetr_python_details()
        result.update(
            {
                "bridge_available": True,
                "checkpoint": str(checkpoint or ""),
                "checkpoint_available": bool(checkpoint),
                "runtime": json_safe(resolution),
                "http": json_safe(check_rfdetr_http_service()),
            }
        )
    except Exception as exc:
        result["error"] = str(exc)
    return result


INGESTION_STEPS = [
    "Loading image",
    "Resolving external RF-DETR runtime",
    "Running live detector or verified annotation fallback",
    "Extracting OCR / text metadata",
    "Extracting connectors",
    "Building node table",
    "Building edge table",
    "Creating local graph memory packet",
    "Ready for absorption",
]


def run_onboarding(sample_id: str, use_live_rfdetr: bool) -> dict[str, Any]:
    record = find_record(sample_id, onboarding=True)
    external_result: dict[str, Any] = {}
    if use_live_rfdetr:
        try:
            from rfdetr_subprocess_bridge import find_best_rfdetr_checkpoint, run_rfdetr_detection

            checkpoint = find_best_rfdetr_checkpoint(REPO_ROOT)
            if checkpoint:
                external_result = run_rfdetr_detection(
                    image_path=resolve_repo_path(record.get("image_path")),
                    checkpoint_path=checkpoint,
                    confidence=float(os.environ.get("INFRAGRAPH_RFDETR_CONFIDENCE", "0.25")),
                    timeout=max(1, int(os.environ.get("INFRAGRAPH_RFDETR_TIMEOUT", "120"))),
                )
            else:
                external_result = {
                    "ok": False,
                    "source": "verified_annotation_fallback",
                    "detector_runtime_mode": "verified_annotation_fallback",
                    "error": "RF-DETR checkpoint not found",
                    "fallback_reason": (
                        "Live RF-DETR checkpoint is unavailable; using verified annotation "
                        "fallback for demo continuity."
                    ),
                    "checkpoint_path": "",
                    "image_path": str(resolve_repo_path(record.get("image_path"))),
                }
        except Exception as exc:
            external_result = {
                "ok": False,
                "source": "verified_annotation_fallback",
                "detector_runtime_mode": "verified_annotation_fallback",
                "error": str(exc),
                "fallback_reason": (
                    "Live RF-DETR is unavailable; using verified annotation fallback "
                    "for demo continuity."
                ),
            }

    from runtime_ingestion import run_ingestion

    result = run_ingestion(
        repo_root=REPO_ROOT,
        image_path=resolve_repo_path(record.get("image_path")),
        diagram_id=str(record.get("source_diagram_id", "")),
        run_id=sample_id,
        annotation_path=resolve_repo_path(record.get("annotation_path")),
        local_graph_path=resolve_repo_path(record.get("local_graph_path")),
        enterprise_graph_path=resolve_repo_path(record.get("enterprise_graph_path")),
        stitch_map_path=resolve_repo_path(record.get("stitch_map_path")),
        alerts_path=resolve_repo_path(record.get("alerts_path")),
        use_live_rfdetr=use_live_rfdetr,
        external_rfdetr_result=external_result,
    )
    result["record"] = record
    result["original_url"] = asset_url(result.get("original_image"))
    result["detected_url"] = asset_url(result.get("detected_image"))
    result["detector"] = external_result
    result["ingestion_steps"] = [
        {"label": label, "status": "completed"} for label in INGESTION_STEPS
    ]
    result["output"] = {
        "source": result.get("packet", {}).get("source", result.get("source", "")),
        "runtime_mode": result.get("packet", {}).get(
            "runtime_mode", result.get("runtime_mode", "")
        ),
        "node_count": result.get("packet", {}).get("node_count", 0),
        "edge_count": result.get("packet", {}).get("edge_count", 0),
        "edge_extraction_source": result.get("packet", {}).get(
            "edge_extraction_source", ""
        ),
        "graph_packet_id": sample_id,
        "absorption_mode": result.get("packet", {}).get(
            "absorption_mode", "SESSION_MEMORY_ABSORPTION"
        ),
        "refresh_behavior": "refresh resets onboarded graph",
    }
    return json_safe(result)


def run_absorption(record_id: str, local_graph: dict[str, Any], onboarding: bool = False) -> dict[str, Any]:
    record = find_record(record_id, onboarding=onboarding)
    from runtime_ingestion import run_absorption as absorb

    run_id = str(record.get("sample_id") or record.get("gallery_id") or record_id)
    result = absorb(
        repo_root=REPO_ROOT,
        run_id=run_id,
        local_graph=local_graph,
        diagram_id=str(record.get("source_diagram_id", "")),
        enterprise_graph_path=resolve_repo_path(record.get("enterprise_graph_path")),
        stitch_map_path=resolve_repo_path(record.get("stitch_map_path")),
        alerts_path=resolve_repo_path(record.get("alerts_path")),
    )
    result["record"] = record
    return json_safe(result)


def build_local_incident(local_graph: dict[str, Any], diagram_id: str) -> dict[str, Any]:
    from incident_simulation import build_local_incident as build_incident

    return json_safe(build_incident(local_graph, diagram_id))


def local_rca_from_incident(incident: dict[str, Any]) -> dict[str, Any]:
    timeline = incident.get("alert_timeline", [])
    steps = incident.get("reasoning_steps", [])
    return {
        "mode": "Graph-grounded RCA",
        "root_cause": incident.get("root_cause", ""),
        "first_observed": incident.get("first_observed_node", ""),
        "first_observed_node": incident.get("first_observed_node", ""),
        "alert_nodes": [event.get("node", "") for event in timeline if event.get("node")],
        "impacted_nodes": incident.get("impacted_nodes", []),
        "impact_path": incident.get("impact_path", []),
        "ranking": incident.get("candidate_ranking", []),
        "incident_title": incident.get("incident_title", ""),
        "severity": incident.get("severity", "High"),
        "alert_summary": incident.get("alert_summary", ""),
        "suspected_domain": incident.get("suspected_domain", ""),
        "symptoms": [event.get("message", "") for event in timeline[:3]],
        "why_root": steps[2] if len(steps) > 2 else " ".join(steps),
        "reasoning_steps": steps,
        "recommended_actions": incident.get("recommended_actions", []),
        "rca_source": incident.get("rca_source", "Graph-grounded RCA"),
    }


def build_enterprise_incident(
    enterprise_graph: dict[str, Any],
    alerts: dict[str, Any],
    selected_diagram: str,
) -> dict[str, Any]:
    from incident_simulation import build_cross_diagram_hero_incident

    scenario_id = str(alerts.get("scenario_id", ""))
    return json_safe(
        build_cross_diagram_hero_incident(
            enterprise_graph,
            alerts,
            selected_diagram,
            load_gnn_result(scenario_id) or None,
        )
    )


def enterprise_rca_from_incident(
    incident: dict[str, Any],
    enterprise_graph: dict[str, Any],
) -> dict[str, Any]:
    scenario_id = str(incident.get("scenario_id", ""))
    gnn = load_gnn_result(scenario_id)
    if gnn:
        root = gnn.get("predicted_root_cause") or gnn.get("root_cause", "")
        ranking = []
        for index, candidate in enumerate(gnn.get("top_candidates", [])[:8]):
            ranking.append(
                {
                    "node": candidate.get("node_id", ""),
                    "score": candidate.get("score", 0),
                    "reason": (
                        f"GNN rank {candidate.get('rank', index + 1)}, "
                        f"type={candidate.get('type') or candidate.get('node_type', '?')}"
                    ),
                    **candidate,
                }
            )
        return {
            "mode": gnn.get("mode") or "Enterprise GNN RCA",
            "rca_source": gnn.get("rca_source") or "Enterprise GNN RCA",
            "root_cause": root,
            "root_cause_diagram": gnn.get("root_cause_diagram", ""),
            "impacted_diagrams": gnn.get("impacted_diagrams", []),
            "alert_count": gnn.get("alert_count", len(incident.get("alert_timeline", []))),
            "alert_nodes": [
                event.get("node", "")
                for event in incident.get("alert_timeline", [])
                if event.get("node")
            ],
            "impacted_nodes": incident.get("impacted_nodes", []),
            "impact_path": incident.get("impact_path", []),
            "ranking": ranking,
            "enterprise_node_count": gnn.get("node_count", len(enterprise_graph.get("nodes", []))),
            "model_notes": gnn.get("model_notes", {}),
            "evaluation": gnn.get("evaluation", {}),
            "backend": gnn.get("backend", ""),
            "model_type": gnn.get("model_type", ""),
            "confidence": gnn.get("confidence", ranking[0].get("score", 0) if ranking else 0),
            "gnn_source_file": gnn.get("_source_path", ""),
        }
    return {
        "mode": incident.get("rca_source", "Graph-grounded RCA fallback"),
        "rca_source": incident.get("rca_source", "Graph-grounded RCA fallback"),
        "root_cause": incident.get("root_cause", ""),
        "root_cause_diagram": incident.get("root_cause_diagram", ""),
        "impacted_diagrams": incident.get("impacted_diagrams", []),
        "alert_count": len(incident.get("alert_timeline", [])),
        "alert_nodes": [
            event.get("node", "")
            for event in incident.get("alert_timeline", [])
            if event.get("node")
        ],
        "impacted_nodes": incident.get("impacted_nodes", []),
        "impact_path": incident.get("impact_path", []),
        "ranking": incident.get("candidate_ranking", []),
        "enterprise_node_count": len(enterprise_graph.get("nodes", [])),
    }


def generate_remediation(
    scope: str,
    incident: dict[str, Any],
    rca: dict[str, Any],
    graph: dict[str, Any],
    packet: dict[str, Any] | None,
    prefer_qwen: bool,
    model_provider: str | None = None,
) -> dict[str, Any]:
    from ai_remediation import generate_resolution_plan, make_remediation_input

    packet = packet or {}
    context = make_remediation_input(
        incident_id=str(incident.get("incident_id", "")),
        scope=scope,
        selected_diagram_id=str(incident.get("selected_diagram_id", "")),
        diagram_type=str(incident.get("selected_diagram_id", "")),
        scenario_id=str(incident.get("scenario_id", "")),
        alert_timeline=incident.get("alert_timeline", []),
        graph_memory_summary=(
            f"{len(graph.get('nodes', []))} nodes, {len(graph.get('edges', []))} edges"
        ),
        root_cause=str(rca.get("root_cause", "")),
        root_cause_diagram=str(rca.get("root_cause_diagram", "")),
        first_observed_node=str(
            rca.get("first_observed_node") or rca.get("first_observed", "")
        ),
        impacted_nodes=rca.get("impacted_nodes", []),
        impacted_diagrams=rca.get("impacted_diagrams", []),
        impact_path=rca.get("impact_path", []),
        candidate_ranking=rca.get("ranking", []),
        gnn_result_available="gnn" in str(rca.get("rca_source", "")).lower(),
        rca_source=str(rca.get("rca_source") or rca.get("mode", "")),
        device_context=packet.get("devices", []),
        connector_context=packet.get("connectors", []),
        interface_context=packet.get("interfaces", []),
    )
    requested_provider = (
        str(model_provider).strip().lower()
        if model_provider
        else "qwen"
        if prefer_qwen
        else "template"
    )
    result = generate_resolution_plan(
        context,
        scope=scope,
        prefer_qwen=prefer_qwen,
        provider=requested_provider,
    )
    result["_generated_at"] = datetime.now(UTC).isoformat()
    result["requested_qwen"] = prefer_qwen
    result["requested_provider"] = requested_provider
    return json_safe(result)


OPS_PRESETS: dict[str, dict[str, Any]] = {
    "random": {
        "label": "Random enterprise alert storm",
        "description": "Exploratory mode across available enterprise scenarios.",
        "mode": "random",
        "scenario_ids": [],
    },
    "curated_enterprise_incident": {
        "label": "Curated enterprise incident scenario",
        "description": "Repeatable cross-diagram firewall RCA and supporting alert noise.",
        "mode": "fixed",
        "scenario_ids": [
            "enterprise_v3_0079",
            "enterprise_v3_0077",
            "enterprise_v3_0078",
            "enterprise_v3_0073",
        ],
        "expected_root": "DC-FW-01",
        "expected_diagram": "datacenter_topology",
    },
    "hybrid_anchor_plus_random": {
        "label": "Hybrid: 0079 anchor + random noise",
        "description": "Strong V2 RCA anchor mixed with random enterprise noise.",
        "mode": "hybrid",
        "scenario_ids": ["enterprise_v3_0079"],
        "expected_root": "DC-FW-01",
        "expected_diagram": "datacenter_topology",
    },
}


def _scenario_context(scenario_id: str) -> tuple[dict[str, Any], dict[str, Any]]:
    scenario_dir = find_scenario_dir(scenario_id)
    if not scenario_dir:
        return {}, {}
    return (
        read_json(scenario_dir / "enterprise_graph.json", {}),
        read_json(scenario_dir / "alerts.json", {}),
    )


def ops_stream(preset_key: str) -> dict[str, Any]:
    preset = OPS_PRESETS.get(preset_key, OPS_PRESETS["random"])
    available = list_scenarios()
    selected = [sid for sid in preset.get("scenario_ids", []) if sid in available]
    if preset.get("mode") == "random":
        selected = available[:5]
    elif preset.get("mode") == "hybrid":
        others = [sid for sid in available if sid not in selected]
        random.Random(79).shuffle(others)
        selected.extend(others[:3])
    if len(selected) < 3:
        selected.extend([sid for sid in available if sid not in selected][: 5 - len(selected)])

    alerts_out: list[dict[str, Any]] = []
    graph_by_scenario: dict[str, dict[str, Any]] = {}
    gnn_by_scenario: dict[str, dict[str, Any]] = {}
    for scenario_index, scenario_id in enumerate(selected[:5]):
        graph, alerts_doc = _scenario_context(scenario_id)
        graph_by_scenario[scenario_id] = graph
        gnn_by_scenario[scenario_id] = load_gnn_result(scenario_id)
        nodes = {
            str(node.get("id", "")): node for node in graph.get("nodes", []) if node.get("id")
        }
        edges = graph.get("edges", [])
        for index, raw in enumerate(alerts_doc.get("alerts", [])[:8]):
            node_id = str(raw.get("node") or raw.get("node_id") or f"NODE-{index + 1}")
            node = nodes.get(node_id, {})
            neighbors = []
            for edge in edges:
                source, target = str(edge.get("source", "")), str(edge.get("target", ""))
                if source == node_id and target:
                    neighbors.append(target)
                elif target == node_id and source:
                    neighbors.append(source)
            alerts_out.append(
                {
                    "alert_id": f"ALT-{scenario_id[-4:]}-{index}",
                    "scenario_id": scenario_id,
                    "scenario_idx": scenario_index,
                    "node_id": node_id,
                    "node_type": node.get("type") or raw.get("node_type") or "node",
                    "severity": str(raw.get("severity", "high")).lower(),
                    "timestamp_offset": int(
                        raw.get("timestamp_offset", raw.get("time_offset_min", index * 2))
                    ),
                    "diagram": node.get("diagram_id") or raw.get("diagram_id") or "unknown",
                    "neighbors": list(dict.fromkeys(neighbors))[:5],
                    "description": raw.get("message")
                    or raw.get("description")
                    or f"Telemetry anomaly on {node_id}",
                    "service": node.get("type", "Infrastructure"),
                    "title": f"{node.get('type', 'Infrastructure').replace('_', ' ').title()} alert",
                    "has_gnn": bool(gnn_by_scenario[scenario_id]),
                }
            )
    alerts_out.sort(key=lambda item: item["timestamp_offset"])
    return {
        "preset": preset,
        "scenario_ids": selected[:5],
        "alerts": alerts_out,
        "enterprise_graph_by_scenario": graph_by_scenario,
        "gnn_result_by_scenario": gnn_by_scenario,
        "started_at": datetime.now(UTC).isoformat(),
    }


def correlate_ops(payload: dict[str, Any]) -> dict[str, Any]:
    from event_correlation.inference import correlate_alerts

    return json_safe(
        correlate_alerts(
            payload.get("alerts", []),
            payload.get("enterprise_graph_by_scenario", {}),
            payload.get("gnn_result_by_scenario", {}),
            threshold=float(payload.get("threshold", 0.62)),
        )
    )


def run_agentic_flow(
    scenario_id: str,
    diagram_id: str,
    prefer_qwen: bool,
    model_provider: str | None = None,
) -> dict[str, Any]:
    from agents.orchestrator import run_agentic_incident_flow

    return json_safe(
        run_agentic_incident_flow(
            REPO_ROOT,
            selected_diagram_id=diagram_id or None,
            scenario_id=scenario_id or None,
            prefer_qwen=prefer_qwen,
            remediation_provider=model_provider,
            mode="demo",
        )
    )


def governance_review(
    agent_run: dict[str, Any],
    remediation_plan: dict[str, Any],
    graph: dict[str, Any],
) -> dict[str, Any]:
    from governance.evidence_critic import validate_rca_and_remediation

    return json_safe(validate_rca_and_remediation(agent_run, remediation_plan, graph))


def _format_evidence(items: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    for index, item in enumerate(items[:8], 1):
        metadata = item.get("metadata") or {}
        evidence_id = metadata.get("evidence_id") or f"E{index:03d}"
        lines.append(
            f"{evidence_id} [{metadata.get('source_type', 'unknown')}] "
            f"node={metadata.get('node_id', '')} text={item.get('text', '')}"
        )
    return "\n".join(lines)


def deterministic_copilot(question: str, context: dict[str, Any]) -> str:
    query = question.lower()
    local_graph = context.get("local_graph") or {}
    ingestion = context.get("enterprise_ingestion_summary") or {}
    local_rca = context.get("local_rca_result") or {}
    enterprise_rca = context.get("enterprise_rca_result") or {}
    packet = context.get("validation_packet") or {}
    diagram_id = context.get("selected_diagram_id") or ingestion.get(
        "absorbed_diagram_id", "unknown"
    )
    local_nodes = [
        node.get("id", node.get("node_id", "")) for node in local_graph.get("nodes", [])
    ]
    matched = ingestion.get("matched_entities", [])
    links = ingestion.get("cross_diagram_links", [])
    enterprise_path = enterprise_rca.get("impact_path", [])
    local_path = local_rca.get("impact_path", [])

    if any(term in query for term in ("detection", "source", "rf-detr")):
        confidence = packet.get("confidence_summary", {})
        return (
            f"Detection source for `{diagram_id}`: "
            f"**{context.get('detection_source', 'Verified Annotation Overlay')}**.\n\n"
            f"- Device confidence: {confidence.get('device_detection_avg', 'N/A')}\n"
            f"- Edge confidence: {confidence.get('edge_extraction_avg', 'N/A')}\n"
            f"- Low-confidence items: {confidence.get('low_confidence_items', 0)}"
        )
    if any(term in query for term in ("absorbed", "stitched", "uploaded")):
        return (
            f"`{diagram_id}` is loaded into enterprise graph memory.\n\n"
            f"- Nodes absorbed: **{ingestion.get('nodes_absorbed', 0)}**\n"
            f"- Edges absorbed: **{ingestion.get('edges_absorbed', 0)}**\n"
            f"- Shared entities matched: **{ingestion.get('shared_entities_matched', 0)}**\n"
            f"- Cross-diagram links: **{ingestion.get('cross_diagram_links_created', 0)}**"
        )
    if "node" in query and any(term in query for term in ("list", "all", "what")):
        rendered = "\n".join(f"- `{node}`" for node in local_nodes[:30])
        return f"Local nodes for `{diagram_id}` ({len(local_nodes)} total):\n\n{rendered}"
    if any(term in query for term in ("shared", "matched", "canonical")):
        rendered = "\n".join(f"- `{node}`" for node in matched)
        return (
            f"Shared entities matched for `{diagram_id}`:\n\n{rendered}"
            if matched
            else "No shared entities are currently matched."
        )
    if any(term in query for term in ("cross", "link")):
        rendered = "\n".join(
            f"- `{edge.get('source', edge.get('source_node', '?'))}` -> "
            f"`{edge.get('target', edge.get('target_node', '?'))}`"
            for edge in links[:10]
        )
        return f"Cross-diagram links:\n\n{rendered}" if rendered else "No stitch links loaded."
    if "local" in query or "topology rca" in query:
        return (
            f"Topology RCA for `{diagram_id}`:\n\n"
            f"- Root cause: **`{local_rca.get('root_cause', 'not simulated')}`**\n"
            f"- Impacted nodes: {', '.join(local_rca.get('impacted_nodes', [])) or 'none'}\n"
            f"- Impact path: {' -> '.join(local_path) or 'not available'}"
        )
    if "root cause" in query or "why" in query:
        return (
            f"Enterprise root cause: **`{enterprise_rca.get('root_cause', 'not simulated')}`** "
            f"in `{enterprise_rca.get('root_cause_diagram', 'unknown')}`.\n\n"
            f"- RCA source: {enterprise_rca.get('rca_source', enterprise_rca.get('mode', 'unknown'))}\n"
            f"- Impacted diagrams: "
            f"{', '.join(enterprise_rca.get('impacted_diagrams', [])) or 'none'}\n"
            f"- Impact path: {' -> '.join(enterprise_path) or 'not available'}"
        )
    if "itsm" in query or "ticket" in query:
        root = enterprise_rca.get("root_cause", "unknown")
        return (
            "### ITSM Ticket Draft\n\n"
            f"| Field | Value |\n|---|---|\n"
            f"| Affected CI | `{root}` |\n"
            f"| Priority | P1 |\n"
            f"| Assignment group | Network Operations |\n"
            f"| RCA source | {enterprise_rca.get('rca_source', 'unknown')} |"
        )
    return (
        f"Loaded evidence for `{diagram_id}`:\n\n"
        f"- Local nodes: {len(local_nodes)}\n"
        f"- Shared entities: {ingestion.get('shared_entities_matched', 0)}\n"
        f"- Enterprise root cause: `{enterprise_rca.get('root_cause', 'not simulated')}`\n\n"
        "Ask about detection, topology RCA, root cause, impact path, absorption, or ITSM."
    )


def copilot_answer(question: str, context: dict[str, Any]) -> dict[str, Any]:
    qwen_url = (
        os.environ.get("INFRAGRAPH_QWEN_BASE_URL")
        or os.environ.get("QWEN_BASE_URL")
        or "http://localhost:8000/v1"
    ).rstrip("/")
    model = os.environ.get("INFRAGRAPH_QWEN_MODEL") or os.environ.get("QWEN_MODEL") or "infragraph"
    try:
        import requests

        response = requests.post(
            f"{qwen_url}/chat/completions",
            headers={"Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "You are InfraGraph Aegis. Answer only from supplied graph evidence. "
                            "Cite node IDs, diagram IDs, paths, and evidence IDs."
                        ),
                    },
                    {
                        "role": "user",
                        "content": (
                            f"Graph evidence:\n{json.dumps(context, default=str)[:12000]}\n\n"
                            f"Question: /no_think {question}"
                        ),
                    },
                ],
                "max_tokens": 700,
                "temperature": 0.1,
            },
            timeout=5,
        )
        response.raise_for_status()
        answer = response.json()["choices"][0]["message"]["content"]
        answer = re.sub(r"<think>.*?</think>", "", answer, flags=re.DOTALL).strip()
        return {"answer": answer, "source": "qwen_vllm"}
    except Exception:
        return {
            "answer": deterministic_copilot(question, context),
            "source": "deterministic_graph_evidence",
        }


def workflow_fingerprint(payload: dict[str, Any]) -> str:
    raw = json.dumps(payload, sort_keys=True, default=str).encode()
    return hashlib.sha1(raw).hexdigest()[:12]
