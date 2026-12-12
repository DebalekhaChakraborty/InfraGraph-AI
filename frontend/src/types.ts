export type NavPage =
  | 'Diagram Intelligence'
  | 'Topology RCA'
  | 'Enterprise Graph Brain'
  | 'Enterprise GNN RCA'
  | 'Agentic Ops Orchestrator';

export type JsonObject = Record<string, any>;

export type GalleryRecord = {
  gallery_id: string;
  display_name: string;
  description: string;
  source_scenario_id: string;
  source_diagram_id: string;
  source_dataset: string;
  source_split: string;
  image_url: string;
  overlay_url?: string;
  overlay_connectors_url?: string;
  graph_metadata_available?: boolean;
  connector_metadata_available?: boolean;
  ocr_metadata_available?: boolean;
  enterprise_mapping_available?: boolean;
  [key: string]: any;
};

export type OnboardingRecord = {
  sample_id: string;
  display_name: string;
  source_scenario_id: string;
  source_diagram_id: string;
  image_url: string;
  [key: string]: any;
};

export type DiagramDetail = {
  record: GalleryRecord;
  local_graph: JsonObject;
  annotation: JsonObject;
  enterprise_graph: JsonObject;
  stitch_map: JsonObject;
  alerts: JsonObject;
  packet: JsonObject;
  artifacts: JsonObject;
};

export type Bootstrap = {
  gallery: GalleryRecord[];
  onboarding: OnboardingRecord[];
  readiness: JsonObject;
  onboarding_runtime: JsonObject;
  remediation_runtime: JsonObject;
  gnn_runtime: JsonObject;
  global_memory: JsonObject;
  scenarios: string[];
  ops_presets: Record<string, JsonObject>;
  summary: JsonObject;
};

export type PipelineState = {
  selectedRecord: GalleryRecord | OnboardingRecord | null;
  detail: DiagramDetail | null;
  validationPacket: JsonObject;
  detectionSource: string;
  localGraph: JsonObject;
  localIncident: JsonObject;
  localRca: JsonObject;
  localPlan: JsonObject;
  absorption: JsonObject;
  enterpriseIncident: JsonObject;
  enterpriseRca: JsonObject;
  enterprisePlan: JsonObject;
};

export type OpsState = {
  phase: 'setup' | 'stream' | 'correlated' | 'clustered';
  stream: JsonObject;
  correlation: JsonObject;
  selectedAlertId: string;
  selectedClusterId: string;
  agentRun: JsonObject;
  clusterRuns: JsonObject;
  remediationPlans: JsonObject;
  governance: JsonObject;
  ticketCreated: boolean;
};

export type ChatMessage = {
  role: 'assistant' | 'user';
  content: string;
  source?: string;
};
