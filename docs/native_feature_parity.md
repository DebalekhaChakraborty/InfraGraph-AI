# Native InfraGraph Feature Parity Contract

`app/streamlit_app.py` remains the behavioral reference until every parity row
below passes native browser verification. The native app must use the existing
domain modules and artifacts; UI code must not invent alternate RCA,
correlation, remediation, or governance behavior.

## Workflow Mapping

| Streamlit workspace | Native route | Backend operations | Required behavior |
|---|---|---|---|
| Diagram Intelligence / Gallery | Diagram Intelligence / Gallery | `GET /api/gallery`, `GET /api/diagram/{id}` | Type filter, search, selection, connector toggle, source/overlay comparison, source diagnostics, device/connector/interface/OCR/packet evidence |
| Diagram Intelligence / Onboard | Diagram Intelligence / Onboard | `GET /api/onboarding`, `POST /api/onboarding/run` | Runtime status, sample selection, RF-DETR toggle, live ingestion, expanded ingestion stages, detector/fallback diagnostics, runtime provenance, graph packet output, original/detected and interactive local-graph views, confidence and graph-memory evidence |
| Topology RCA | Topology RCA | `POST /api/topology/incident`, `POST /api/topology/rca`, `POST /api/remediation` | Alert simulation, timeline, root cause, reasoning, graph overlay, traversal slider, impact path, ranking, developer details, Qwen/LoRA readiness, response provenance, full graph-grounded remediation, safety gates, runtime proof, and ITSM draft |
| Enterprise Graph Brain | Enterprise Graph Brain | `POST /api/enterprise/absorb`, `GET /api/global-memory/graph`, `GET /api/global-memory/edges` | Explicit absorption, three-part absorption story, before/after graph, entity matching, cross-diagram links, scenario metrics, filterable Global InfraGraph Galaxy, and filterable Global Edge Memory |
| Enterprise GNN RCA | Enterprise GNN RCA | `POST /api/enterprise/incident`, `POST /api/enterprise/rca`, `POST /api/remediation` | Engine/model readiness, cross-diagram incident summary and alert stream, developer diagnostics, scenario graph, investigation journey, explanation and blast radius, trained GNN/V2 provenance, reasoning, traversal, ranking, model evidence, and enterprise remediation |
| Agentic Ops Orchestrator | Agentic Ops | `POST /api/ops/stream`, `POST /api/ops/correlate`, `POST /api/ops/agent-run`, `POST /api/ops/governance` | Presets, alert stream, correlation groups, clusters, 10-agent trace, calibrated confidence, remediation, governance, approval and ITSM draft |
| InfraGraph Copilot | Global Aegis drawer | `POST /api/copilot` | Floating launcher, persistent chat, quick prompts, current workflow context, graph-grounded fallback and response-source proof |

## Shared State Mapping

| Streamlit session key | Native state |
|---|---|
| `catalog_selected_record`, `selected_diagram_id`, `selected_diagram_path` | `selection.record`, `selection.detail` |
| `validation_packet`, `node_table`, `edge_table` | `pipeline.packet`, `detail.packet` |
| `local_graph`, `local_incident`, `local_rca_result` | `pipeline.localGraph`, `pipeline.localIncident`, `pipeline.localRca` |
| `enterprise_graph_before`, `enterprise_graph_after` | `pipeline.absorption.enterprise_before`, `pipeline.absorption.enterprise_after` |
| `enterprise_ingestion_summary` | `pipeline.absorption.summary` |
| `enterprise_incident`, `enterprise_rca_result` | `pipeline.enterpriseIncident`, `pipeline.enterpriseRca` |
| `local_ai_resolution_plan`, `enterprise_ai_resolution_plan` | `pipeline.localPlan`, `pipeline.enterprisePlan` |
| `ops_phase`, `ops_alert_stream`, `ops_clusters` | `ops.phase`, `ops.stream`, `ops.correlation` |
| `ops_cluster_runs`, `ops_governance_reviews` | `ops.agentRuns`, `ops.governance` |
| `v3_chat_messages`, `ops_copilot_open` | `copilot.messages`, `copilot.open` |

## Visual References

The complete Streamlit page captures in `streamlit_sample/` are the visual and
content-order reference for Diagram Intelligence, Topology RCA, Enterprise
Graph Brain, and Enterprise GNN RCA. Native browser verification captures the
matching states in `frontend/test-results/`.

## Promotion Gate

The native app becomes the default only when:

1. Every mapping above has an API contract test.
2. Every user-triggered state transition has a browser workflow test.
3. Desktop and mobile screenshots have no overlap, clipped labels, or blank graphs.
4. Streamlit and native produce the same root cause, ranking source, incident
   scope, remediation source, and governance result for the same scenario.
5. The full Streamlit cockpit remains available during migration and is not
   relabeled as legacy before this gate passes.
