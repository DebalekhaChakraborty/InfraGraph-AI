from __future__ import annotations

from fastapi.testclient import TestClient

from backend.infragraph_native.main import app

client = TestClient(app)


def test_health_and_bootstrap_inventory() -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    response = client.get("/api/bootstrap")
    assert response.status_code == 200
    body = response.json()
    assert body["summary"]["gallery_total"] == 250
    assert body["summary"]["onboarding_total"] == 20
    assert body["summary"]["scenario_total"] >= 80
    assert body["readiness"]["required_ready"] is True
    assert body["remediation_runtime"]["adapter_available"] is True
    assert body["remediation_runtime"]["adapter_path"].endswith("infragraph_sop_grounded")
    assert body["remediation_runtime"]["gemini_model"] == "gemini-2.5-flash"
    assert "gemini_available" in body["remediation_runtime"]
    assert body["gnn_runtime"]["model_available"] is True
    assert body["global_memory"]["total_nodes"] == 2448
    assert body["global_memory"]["total_edges"] == 4150


def test_global_graph_and_edge_memory_are_filterable() -> None:
    graph_response = client.get(
        "/api/global-memory/graph",
        params={
            "split": "test",
            "node_type": "database",
            "max_nodes": 50,
        },
    )
    assert graph_response.status_code == 200
    graph = graph_response.json()
    assert graph["counts"]["filtered_nodes"] > 0
    assert graph["counts"]["rendered_nodes"] <= 50
    assert all(node["type"] == "database" for node in graph["nodes"])
    assert all(node["split"] == "test" for node in graph["nodes"])
    assert all(edge["source"] and edge["target"] for edge in graph["edges"])

    edge_response = client.get(
        "/api/global-memory/edges",
        params={"edge_scope": "cross_diagram", "limit": 25},
    )
    assert edge_response.status_code == 200
    edge_memory = edge_response.json()
    assert edge_memory["metrics"]["total_edges"] == 4150
    assert edge_memory["metrics"]["cross_diagram_edges"] == 1158
    assert edge_memory["filtered_total"] == 1158
    assert len(edge_memory["rows"]) == 25
    assert all(row["edge_scope"] == "cross_diagram" for row in edge_memory["rows"])


def test_gallery_detail_exposes_all_evidence_surfaces() -> None:
    response = client.get("/api/diagram/DG-0001")
    assert response.status_code == 200
    body = response.json()
    assert body["record"]["source_diagram_id"] == "branch_topology"
    assert len(body["local_graph"]["nodes"]) == 8
    assert len(body["packet"]["devices"]) == 8
    assert "connectors" in body["packet"]
    assert "interfaces" in body["packet"]
    assert "ocr_text" in body["packet"]
    assert body["record"]["image_url"].startswith("/api/file")


def test_topology_incident_to_rca_contract() -> None:
    detail = client.get("/api/diagram/DG-0001").json()
    incident_response = client.post(
        "/api/topology/incident",
        json={
            "local_graph": detail["local_graph"],
            "diagram_id": detail["record"]["source_diagram_id"],
        },
    )
    assert incident_response.status_code == 200
    incident = incident_response.json()
    assert len(incident["alert_timeline"]) >= 3
    assert incident["root_cause"]

    rca_response = client.post("/api/topology/rca", json={"incident": incident})
    assert rca_response.status_code == 200
    rca = rca_response.json()
    assert rca["root_cause"] == incident["root_cause"]
    assert rca["impact_path"] == incident["impact_path"]
    assert rca["rca_source"]


def test_onboarding_fallback_builds_graph_memory_packet() -> None:
    response = client.post(
        "/api/onboarding/run",
        json={"sample_id": "ONB-001", "use_live_rfdetr": False},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["record"]["sample_id"] == "ONB-001"
    assert body["local_graph"]["nodes"]
    assert body["packet"]["node_count"] > 0
    assert body["packet"]["edge_count"] > 0
    assert body["original_url"].startswith("/api/file")
    assert body["detected_url"].startswith("/api/file")
    assert len(body["ingestion_steps"]) == 9
    assert all(step["status"] == "completed" for step in body["ingestion_steps"])
    assert body["output"]["graph_packet_id"] == "ONB-001"
    assert body["output"]["absorption_mode"] == "SESSION_MEMORY_ABSORPTION"
    assert body["detector"] == {}


def test_enterprise_incident_uses_selected_scenario_gnn() -> None:
    detail = client.get("/api/diagram/DG-0001").json()
    incident_response = client.post(
        "/api/enterprise/incident",
        json={
            "enterprise_graph": detail["enterprise_graph"],
            "alerts": detail["alerts"],
            "selected_diagram": detail["record"]["source_diagram_id"],
        },
    )
    assert incident_response.status_code == 200
    incident = incident_response.json()
    assert len(incident["alert_timeline"]) >= 5
    assert len(incident["impacted_diagrams"]) >= 3

    rca_response = client.post(
        "/api/enterprise/rca",
        json={"incident": incident, "enterprise_graph": detail["enterprise_graph"]},
    )
    assert rca_response.status_code == 200
    rca = rca_response.json()
    assert rca["root_cause"] == "APP-LB-01"
    assert "GNN" in rca["rca_source"]
    assert rca["ranking"][0]["node"] == rca["root_cause"]


def test_template_remediation_preserves_safety_and_ticket_fields() -> None:
    detail = client.get("/api/diagram/DG-0001").json()
    incident = client.post(
        "/api/topology/incident",
        json={
            "local_graph": detail["local_graph"],
            "diagram_id": detail["record"]["source_diagram_id"],
        },
    ).json()
    rca = client.post("/api/topology/rca", json={"incident": incident}).json()
    response = client.post(
        "/api/remediation",
        json={
            "scope": "local",
            "incident": incident,
            "rca": rca,
            "graph": detail["local_graph"],
            "packet": detail["packet"],
            "prefer_qwen": False,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "template"
    assert body["response"]["validation_steps"]
    assert body["response"]["remediation_steps"]
    assert body["response"]["rollback_or_safety_notes"]
    assert body["response"]["itsm_ticket_summary"]["affected_ci"]
    assert body["response"]["evidence_from_graph"]
    assert body["response"]["do_not_execute_if"]
    assert body["response"]["automation_plan"]["requires_approval"] is True
    assert body["requested_qwen"] is False
    assert body["_generated_at"]


def test_gemini_remediation_provider_preserves_structured_contract(monkeypatch) -> None:
    from ai_remediation import gemini_client

    def fake_gemini(context: dict, **_: object) -> dict:
        return {
            "source": "gemini_vertex",
            "model": "gemini-2.5-flash",
            "ok": True,
            "response": {
                "executive_summary": "Gemini generated remediation.",
                "probable_root_cause": context["root_cause"],
                "remediation_steps": ["Apply the approved corrective action."],
                "validation_steps": ["Validate service recovery."],
                "rollback_or_safety_notes": ["Rollback on failed validation."],
                "evidence_from_graph": ["Root cause is graph-grounded."],
                "itsm_ticket_summary": {
                    "short_description": "Gemini remediation draft",
                    "affected_ci": context["root_cause"],
                },
            },
            "error": "",
            "raw": "{}",
        }

    monkeypatch.setattr(gemini_client, "generate_remediation_with_gemini", fake_gemini)
    response = client.post(
        "/api/remediation",
        json={
            "scope": "enterprise",
            "incident": {
                "incident_id": "OPS-CORR-001",
                "scenario_id": "enterprise_v3_0079",
                "selected_diagram_id": "datacenter_topology",
                "alert_timeline": [{"node_id": "DC-FW-01", "severity": "critical"}],
            },
            "rca": {
                "root_cause": "DC-FW-01",
                "root_cause_diagram": "datacenter_topology",
                "confidence": 1.0,
                "rca_source": "Enterprise GNN RCA V2",
                "impacted_nodes": ["DC-FW-01"],
                "impacted_diagrams": ["datacenter_topology"],
            },
            "graph": {"nodes": [{"id": "DC-FW-01", "type": "firewall"}], "edges": []},
            "prefer_qwen": False,
            "model_provider": "gemini",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "gemini_vertex"
    assert body["model"] == "gemini-2.5-flash"
    assert body["requested_provider"] == "gemini"
    assert body["response"]["remediation_steps"]
    assert body["response"]["itsm_ticket_summary"]["affected_ci"] == "DC-FW-01"


def test_agentic_ops_stream_and_correlation_contract() -> None:
    stream_response = client.post(
        "/api/ops/stream",
        json={"preset": "curated_enterprise_incident"},
    )
    assert stream_response.status_code == 200
    stream = stream_response.json()
    assert "enterprise_v3_0079" in stream["scenario_ids"]
    assert len(stream["alerts"]) >= 10

    correlation_response = client.post(
        "/api/ops/correlate",
        json={**stream, "threshold": 0.62},
    )
    assert correlation_response.status_code == 200
    correlation = correlation_response.json()
    assert correlation["n_clusters"] >= 1
    assert len(correlation["correlated_alerts"]) == len(stream["alerts"])
    assert correlation["warnings"] == []


def test_agentic_ops_agent_run_threads_gemini_provider(monkeypatch) -> None:
    from agents import tools
    from ai_remediation.template_mode import generate_template_remediation

    def fake_resolution(context: dict, **kwargs: object) -> dict:
        assert kwargs.get("provider") == "gemini"
        return {
            "source": "gemini_vertex",
            "model": "gemini-2.5-flash",
            "ok": True,
            "response": generate_template_remediation(context),
            "error": "",
            "raw": "{}",
        }

    monkeypatch.setattr(tools, "_generate_resolution_plan", fake_resolution)
    response = client.post(
        "/api/ops/agent-run",
        json={
            "scenario_id": "enterprise_v3_0079",
            "diagram_id": "datacenter_topology",
            "model_provider": "gemini",
            "prefer_qwen": False,
        },
    )
    assert response.status_code == 200
    body = response.json()
    step_six = next(step for step in body["steps"] if step["step_id"] == 6)
    assert body["remediation_source"] == "gemini_vertex"
    assert step_six["payload"]["provider"] == "gemini"
    assert step_six["payload"]["gemini_used"] is True
    assert body["governance_review"]["status"] in {"passed", "warning"}


def test_copilot_is_grounded_in_active_pipeline_context() -> None:
    response = client.post(
        "/api/copilot",
        json={
            "question": "What is the root cause?",
            "context": {
                "selected_diagram_id": "branch_topology",
                "enterprise_rca_result": {
                    "root_cause": "APP-LB-01",
                    "root_cause_diagram": "app_db_topology",
                    "rca_source": "Enterprise GNN RCA",
                    "impacted_diagrams": ["app_db_topology"],
                    "impact_path": ["APP-LB-01", "APP-01"],
                },
            },
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert "APP-LB-01" in body["answer"]
    assert body["source"] in {"qwen_vllm", "deterministic_graph_evidence"}
    assert body["workflow_fingerprint"]
