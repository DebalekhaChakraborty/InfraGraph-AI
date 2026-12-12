import type { Bootstrap, DiagramDetail, JsonObject } from './types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(body || `${response.status} ${response.statusText}`);
  }
  return response.json();
}

function post<T>(path: string, body: JsonObject): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

function query(path: string, values: JsonObject): string {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null) params.set(key, String(value));
  });
  return `${path}?${params.toString()}`;
}

export const api = {
  bootstrap: () => request<Bootstrap>('/api/bootstrap'),
  diagram: (id: string, connectors = false) =>
    request<DiagramDetail>(`/api/diagram/${encodeURIComponent(id)}?connectors=${connectors}`),
  onboardingRun: (sample_id: string, use_live_rfdetr: boolean) =>
    post<JsonObject>('/api/onboarding/run', { sample_id, use_live_rfdetr }),
  absorb: (record_id: string, local_graph: JsonObject, onboarding: boolean) =>
    post<JsonObject>('/api/enterprise/absorb', { record_id, local_graph, onboarding }),
  globalMemoryGraph: (filters: JsonObject) =>
    request<JsonObject>(query('/api/global-memory/graph', filters)),
  globalMemoryEdges: (filters: JsonObject) =>
    request<JsonObject>(query('/api/global-memory/edges', filters)),
  topologyIncident: (local_graph: JsonObject, diagram_id: string) =>
    post<JsonObject>('/api/topology/incident', { local_graph, diagram_id }),
  topologyRca: (incident: JsonObject) =>
    post<JsonObject>('/api/topology/rca', { incident }),
  enterpriseIncident: (
    enterprise_graph: JsonObject,
    alerts: JsonObject,
    selected_diagram: string
  ) => post<JsonObject>('/api/enterprise/incident', {
    enterprise_graph,
    alerts,
    selected_diagram
  }),
  enterpriseRca: (incident: JsonObject, enterprise_graph: JsonObject) =>
    post<JsonObject>('/api/enterprise/rca', { incident, enterprise_graph }),
  remediation: (payload: JsonObject) => post<JsonObject>('/api/remediation', payload),
  opsStream: (preset: string) => post<JsonObject>('/api/ops/stream', { preset }),
  opsCorrelate: (payload: JsonObject) => post<JsonObject>('/api/ops/correlate', payload),
  opsAgentRun: (scenario_id: string, diagram_id: string, model_provider: 'qwen' | 'gemini') =>
    post<JsonObject>('/api/ops/agent-run', {
      scenario_id,
      diagram_id,
      model_provider,
      prefer_qwen: model_provider === 'qwen'
    }),
  opsGovernance: (agent_run: JsonObject, remediation_plan: JsonObject, graph: JsonObject) =>
    post<JsonObject>('/api/ops/governance', { agent_run, remediation_plan, graph }),
  copilot: (question: string, context: JsonObject) =>
    post<JsonObject>('/api/copilot', { question, context })
};
