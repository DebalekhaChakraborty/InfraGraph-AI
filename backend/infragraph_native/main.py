from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from . import domain

app = FastAPI(title="InfraGraph Native API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def not_found(kind: str, value: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"Unknown {kind}: {value}")


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "app": "infragraph-native", "version": app.version}


@app.get("/api/file")
def file(path: str = Query(...)) -> FileResponse:
    resolved = (domain.REPO_ROOT / Path(path)).resolve()
    repo_root = domain.REPO_ROOT.resolve()
    if resolved != repo_root and repo_root not in resolved.parents:
        raise HTTPException(status_code=400, detail="Path escapes repository root")
    if not resolved.exists() or not resolved.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(resolved)


@app.get("/api/bootstrap")
def bootstrap() -> dict[str, Any]:
    gallery = domain.gallery_records()
    onboarding = domain.onboarding_records()
    return {
        "gallery": gallery,
        "onboarding": onboarding,
        "readiness": domain.readiness(),
        "onboarding_runtime": domain.onboarding_runtime(),
        "remediation_runtime": domain.remediation_runtime(),
        "gnn_runtime": domain.gnn_runtime(),
        "global_memory": domain.global_memory_summary(),
        "scenarios": domain.list_scenarios(),
        "ops_presets": domain.OPS_PRESETS,
        "summary": {
            "gallery_total": len(gallery),
            "onboarding_total": len(onboarding),
            "scenario_total": len(domain.list_scenarios()),
            "diagram_types": sorted(
                {
                    str(record.get("source_diagram_id", ""))
                    for record in gallery
                    if record.get("source_diagram_id")
                }
            ),
        },
    }


@app.get("/api/global-memory/graph")
def global_memory_graph(
    split: str = Query("all"),
    node_type: str = Query("all"),
    diagram_type: str = Query("all"),
    cross_only: bool = Query(False),
    max_nodes: int = Query(500, ge=1, le=2500),
) -> dict[str, Any]:
    return domain.global_memory_graph(
        split=split,
        node_type=node_type,
        diagram_type=diagram_type,
        cross_only=cross_only,
        max_nodes=max_nodes,
    )


@app.get("/api/global-memory/edges")
def global_memory_edges(
    scenario: str = Query("all"),
    edge_scope: str = Query("all"),
    relationship: str = Query("all"),
    source_diagram: str = Query("all"),
    target_diagram: str = Query("all"),
    source_contains: str = Query(""),
    target_contains: str = Query(""),
    cross_only: bool = Query(False),
    limit: int = Query(500, ge=1, le=2000),
) -> dict[str, Any]:
    return domain.global_memory_edges(
        scenario=scenario,
        edge_scope=edge_scope,
        relationship=relationship,
        source_diagram=source_diagram,
        target_diagram=target_diagram,
        source_contains=source_contains,
        target_contains=target_contains,
        cross_only=cross_only,
        limit=limit,
    )


@app.get("/api/readiness")
def readiness() -> dict[str, Any]:
    return domain.readiness()


@app.get("/api/gallery")
def gallery(
    diagram_type: str = Query("all"),
    search: str = Query(""),
) -> dict[str, Any]:
    rows = domain.gallery_records()
    if diagram_type and diagram_type != "all":
        rows = [row for row in rows if row.get("source_diagram_id") == diagram_type]
    needle = search.strip().lower()
    if needle:
        rows = [
            row
            for row in rows
            if needle
            in " ".join(
                str(row.get(key, ""))
                for key in ("gallery_id", "display_name", "source_scenario_id", "source_diagram_id")
            ).lower()
        ]
    return {"diagrams": rows, "total": len(rows)}


@app.get("/api/diagram/{gallery_id}")
def diagram(gallery_id: str, connectors: bool = Query(False)) -> dict[str, Any]:
    try:
        return domain.diagram_detail(gallery_id, connectors=connectors)
    except KeyError:
        raise not_found("gallery id", gallery_id) from None


@app.get("/api/onboarding")
def onboarding() -> dict[str, Any]:
    return {
        "samples": domain.onboarding_records(),
        "runtime": domain.onboarding_runtime(),
    }


@app.post("/api/onboarding/run")
def onboarding_run(payload: dict[str, Any]) -> dict[str, Any]:
    sample_id = str(payload.get("sample_id", ""))
    if not sample_id:
        raise HTTPException(status_code=400, detail="sample_id is required")
    try:
        return domain.run_onboarding(sample_id, bool(payload.get("use_live_rfdetr", True)))
    except KeyError:
        raise not_found("onboarding sample", sample_id) from None


@app.post("/api/enterprise/absorb")
def absorb(payload: dict[str, Any]) -> dict[str, Any]:
    record_id = str(payload.get("record_id", ""))
    local_graph = payload.get("local_graph") or {}
    if not record_id or not local_graph:
        raise HTTPException(status_code=400, detail="record_id and local_graph are required")
    try:
        return domain.run_absorption(
            record_id,
            local_graph,
            onboarding=bool(payload.get("onboarding", False)),
        )
    except KeyError:
        raise not_found("diagram record", record_id) from None


@app.post("/api/topology/incident")
def topology_incident(payload: dict[str, Any]) -> dict[str, Any]:
    local_graph = payload.get("local_graph") or {}
    diagram_id = str(payload.get("diagram_id", ""))
    if not local_graph or not diagram_id:
        raise HTTPException(status_code=400, detail="local_graph and diagram_id are required")
    return domain.build_local_incident(local_graph, diagram_id)


@app.post("/api/topology/rca")
def topology_rca(payload: dict[str, Any]) -> dict[str, Any]:
    incident = payload.get("incident") or {}
    if not incident:
        raise HTTPException(status_code=400, detail="incident is required")
    return domain.local_rca_from_incident(incident)


@app.post("/api/enterprise/incident")
def enterprise_incident(payload: dict[str, Any]) -> dict[str, Any]:
    graph = payload.get("enterprise_graph") or {}
    alerts = payload.get("alerts") or {}
    selected_diagram = str(payload.get("selected_diagram", ""))
    if not graph or not alerts:
        raise HTTPException(status_code=400, detail="enterprise_graph and alerts are required")
    return domain.build_enterprise_incident(graph, alerts, selected_diagram)


@app.post("/api/enterprise/rca")
def enterprise_rca(payload: dict[str, Any]) -> dict[str, Any]:
    incident = payload.get("incident") or {}
    graph = payload.get("enterprise_graph") or {}
    if not incident or not graph:
        raise HTTPException(status_code=400, detail="incident and enterprise_graph are required")
    return domain.enterprise_rca_from_incident(incident, graph)


@app.post("/api/remediation")
def remediation(payload: dict[str, Any]) -> dict[str, Any]:
    incident = payload.get("incident") or {}
    rca = payload.get("rca") or {}
    graph = payload.get("graph") or {}
    if not incident or not rca:
        raise HTTPException(status_code=400, detail="incident and rca are required")
    return domain.generate_remediation(
        str(payload.get("scope", "enterprise")),
        incident,
        rca,
        graph,
        payload.get("packet") or {},
        bool(payload.get("prefer_qwen", True)),
        str(payload.get("model_provider", "")).strip() or None,
    )


@app.post("/api/ops/stream")
def ops_stream(payload: dict[str, Any]) -> dict[str, Any]:
    return domain.ops_stream(str(payload.get("preset", "random")))


@app.post("/api/ops/correlate")
def ops_correlate(payload: dict[str, Any]) -> dict[str, Any]:
    return domain.correlate_ops(payload)


@app.post("/api/ops/agent-run")
def ops_agent_run(payload: dict[str, Any]) -> dict[str, Any]:
    prefer_qwen = bool(payload.get("prefer_qwen", True))
    return domain.run_agentic_flow(
        str(payload.get("scenario_id", "")),
        str(payload.get("diagram_id", "")),
        prefer_qwen,
        str(payload.get("model_provider", "")).strip()
        or ("qwen" if prefer_qwen else "template"),
    )


@app.post("/api/ops/governance")
def ops_governance(payload: dict[str, Any]) -> dict[str, Any]:
    return domain.governance_review(
        payload.get("agent_run") or {},
        payload.get("remediation_plan") or {},
        payload.get("graph") or {},
    )


@app.post("/api/copilot")
def copilot(payload: dict[str, Any]) -> dict[str, Any]:
    question = str(payload.get("question", "")).strip()
    if not question:
        raise HTTPException(status_code=400, detail="question is required")
    result = domain.copilot_answer(question, payload.get("context") or {})
    result["workflow_fingerprint"] = domain.workflow_fingerprint(payload.get("context") or {})
    return result
