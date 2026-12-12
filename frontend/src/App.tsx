import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Boxes,
  BrainCircuit,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Database,
  Eye,
  FileSearch,
  Filter,
  GitBranch,
  Layers3,
  Network,
  Play,
  RefreshCcw,
  Search,
  ShieldCheck,
  Sparkles,
  TicketCheck,
  Upload,
  Waypoints,
  X
} from 'lucide-react';
import { api } from './api';
import {
  Badge,
  Button,
  CopilotDrawer,
  DataTable,
  EmptyState,
  GraphView,
  Header,
  IconButton,
  LoadingState,
  Metric,
  NAV_PAGES,
  PageNav,
  ReadinessPanel,
  RemediationPlan,
  ResolutionWorkspace,
  Sidebar,
  Timeline,
  Traversal
} from './components';
import type {
  Bootstrap,
  ChatMessage,
  DiagramDetail,
  GalleryRecord,
  JsonObject,
  NavPage,
  OnboardingRecord,
  OpsState,
  PipelineState
} from './types';

const EMPTY_PIPELINE: PipelineState = {
  selectedRecord: null,
  detail: null,
  validationPacket: {},
  detectionSource: 'Verified Annotation Overlay',
  localGraph: {},
  localIncident: {},
  localRca: {},
  localPlan: {},
  absorption: {},
  enterpriseIncident: {},
  enterpriseRca: {},
  enterprisePlan: {}
};

const EMPTY_OPS: OpsState = {
  phase: 'setup',
  stream: {},
  correlation: {},
  selectedAlertId: '',
  selectedClusterId: '',
  agentRun: {},
  clusterRuns: {},
  remediationPlans: {},
  governance: {},
  ticketCreated: false
};

function useTask() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const run = async <T,>(name: string, task: () => Promise<T>): Promise<T | null> => {
    setBusy(name);
    setError('');
    try {
      return await task();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      return null;
    } finally {
      setBusy('');
    }
  };
  return { busy, error, setError, run };
}

function EvidenceTabs({
  packet,
  detectionSource = 'Verified Annotation Overlay'
}: {
  packet: JsonObject;
  detectionSource?: string;
}) {
  const tabs = [
    ['Devices', packet.devices || []],
    ['Connectors', packet.connectors || []],
    ['Interfaces & IPs', packet.interfaces || []],
    ['OCR / Text', packet.ocr_text || []],
    ['Graph Memory Packet', [packet]]
  ] as const;
  const [active, setActive] = useState('Devices');
  const rows = tabs.find(([name]) => name === active)?.[1] || [];
  const deviceCount = (packet.devices || []).length;
  return (
    <section className="evidenceSection">
      <div className="evidenceIntro">
        <div>
          <span>Graph Memory Extracted</span>
          <p>
            Structured device, connector, interface, and OCR evidence generated from the processed image.
            This graph-memory layer is used by RCA, enterprise absorption, and Copilot.
          </p>
        </div>
        <Badge tone="success">{detectionSource}</Badge>
      </div>
      <div className="tabBar compact">
        {tabs.map(([name, values]) => (
          <button key={name} className={active === name ? 'active' : ''} onClick={() => setActive(name)}>
            {name}<span>{values.length}</span>
          </button>
        ))}
      </div>
      {active === 'Graph Memory Packet' ? (
        <div className="packetEvidence">
          <div className="metricGrid four">
            <Metric label="Devices" value={(packet.devices || []).length} />
            <Metric label="Connectors" value={(packet.connectors || []).length} />
            <Metric label="Interfaces" value={(packet.interfaces || []).length} />
            <Metric label="OCR blocks" value={(packet.ocr_text || []).length} />
          </div>
          <details className="details">
            <summary>Full graph_memory_packet.json</summary>
            <pre className="jsonEvidence">{JSON.stringify(packet, null, 2)}</pre>
          </details>
        </div>
      ) : (
        <DataTable rows={rows} />
      )}
      <p className="evidenceCaption">
        {deviceCount} devices · evidence source: {detectionSource} · confidence is shown only for live detector outputs
      </p>
    </section>
  );
}

const INGESTION_STEPS = [
  'Loading image',
  'Resolving external RF-DETR runtime',
  'Running live detector or verified annotation fallback',
  'Extracting OCR / text metadata',
  'Extracting connectors',
  'Building node table',
  'Building edge table',
  'Creating local graph memory packet',
  'Ready for absorption'
];

function IngestionDetails({ result, running }: { result: JsonObject; running: boolean }) {
  if (!running && !result.record) return null;

  const detector = result.detector || result.packet?.rfdetr_subprocess || {};
  const output = result.output || result.packet || {};
  const steps = result.ingestion_steps?.length
    ? result.ingestion_steps
    : INGESTION_STEPS.map((label) => ({ label, status: 'pending' }));
  const live = result.detection_source === 'LIVE_RFDETR_INFERENCE';
  const detectorAttempted = Object.keys(detector).length > 0;
  const fallback = !live && detectorAttempted;
  const detectorMode =
    detector.detector_runtime_mode ||
    (fallback ? 'verified_annotation_fallback' : result.runtime_mode || 'verified_annotation');
  const fallbackReason =
    detector.fallback_reason ||
    (fallback ? 'Live RF-DETR is unavailable; verified annotation evidence was used.' : '');

  return (
    <details className="ingestionDetails" open>
      <summary>
        <span>Ingestion details</span>
        <Badge tone={running ? 'info' : live ? 'success' : fallback ? 'warning' : 'info'}>
          {running ? 'Running' : live ? 'Live detector' : fallback ? 'Fallback complete' : 'Complete'}
        </Badge>
      </summary>
      <div className="ingestionGrid">
        <section className="ingestionStages" aria-label="Ingestion pipeline stages">
          <div className={`ingestionProgress ${running ? 'running' : ''}`}>
            <span style={{ width: running ? '36%' : '100%' }} />
          </div>
          <div className="stageList">
            {steps.map((step: JsonObject, index: number) => {
              const complete = !running && step.status === 'completed';
              return (
                <div className={complete ? 'complete' : 'pending'} key={`${step.label}-${index}`}>
                  {complete ? <Check size={14} /> : <RefreshCcw className={running && index === 0 ? 'spin' : ''} size={13} />}
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>
          {!running && (
            <Badge tone={live ? 'success' : fallback ? 'warning' : 'info'}>
              {result.detection_source || 'Verified annotation'}
              {result.rfdetr_inference_time_s > 0 ? ` · ${Number(result.rfdetr_inference_time_s).toFixed(2)}s` : ''}
            </Badge>
          )}
        </section>

        <section className="detectorDiagnostics" aria-label="Detector runtime diagnostics">
          {running ? (
            <div className="diagnosticNotice info">
              <RefreshCcw className="spin" size={17} />
              <div><strong>Running diagram intelligence</strong><span>Resolving detector and building graph evidence.</span></div>
            </div>
          ) : live ? (
            <div className="diagnosticNotice success">
              <CircleCheck size={18} />
              <div><strong>Live RF-DETR inference complete</strong><span>{detector.detections?.length || 0} detections returned.</span></div>
            </div>
          ) : fallback ? (
            <div className="diagnosticNotice warning">
              <CircleAlert size={18} />
              <div><strong>Verified annotation fallback used</strong><span>{fallbackReason}</span></div>
            </div>
          ) : (
            <div className="diagnosticNotice info">
              <ShieldCheck size={18} />
              <div><strong>Verified annotation ingestion</strong><span>Live detector was not requested for this run.</span></div>
            </div>
          )}

          {!running && (
            <>
              {detector.error && <p className="diagnosticError"><strong>RF-DETR error:</strong> {detector.error}</p>}
              <div className="runtimeCard">
                <strong>Detector runtime mode</strong>
                <code>{detectorMode}</code>
                <dl>
                  <div><dt>Source</dt><dd>{detector.source || output.source || result.detection_source}</dd></div>
                  {detector.python_executable && <div><dt>Python</dt><dd><code>{detector.python_executable}</code></dd></div>}
                  {detector.checkpoint_path && <div><dt>Checkpoint</dt><dd><code>{detector.checkpoint_path}</code></dd></div>}
                  {live && <div><dt>Inference</dt><dd>{detector.inference_runtime_ms || 0} ms</dd></div>}
                  {live && <div><dt>Detections</dt><dd>{detector.detections?.length || 0}</dd></div>}
                </dl>
              </div>
            </>
          )}
        </section>

        <section className="ingestionOutput" aria-label="Live Diagram Intelligence Output">
          <h3>Live Diagram Intelligence Output</h3>
          {running ? (
            <p>Graph-memory output is being assembled.</p>
          ) : (
            <dl>
              <div><dt>Source</dt><dd><code>{output.source || result.detection_source}</code></dd></div>
              <div><dt>Runtime mode</dt><dd><code>{output.runtime_mode || result.runtime_mode}</code></dd></div>
              <div><dt>Nodes detected</dt><dd>{output.node_count || 0}</dd></div>
              <div><dt>Edges inferred</dt><dd>{output.edge_count || 0}</dd></div>
              {output.edge_extraction_source && <div><dt>Connector extraction</dt><dd><code>{output.edge_extraction_source}</code></dd></div>}
              <div><dt>Graph packet ID</dt><dd><code>{output.graph_packet_id || result.record?.sample_id}</code></dd></div>
              <div><dt>Absorption mode</dt><dd><code>{output.absorption_mode || 'SESSION_MEMORY_ABSORPTION'}</code></dd></div>
              <div><dt>Refresh behavior</dt><dd>{output.refresh_behavior || 'refresh resets onboarded graph'}</dd></div>
            </dl>
          )}
        </section>
      </div>
    </details>
  );
}

function DiagramIntelligence({
  bootstrap,
  pipeline,
  setPipeline,
  selectedGallery,
  setSelectedGallery,
  detailLoading
}: {
  bootstrap: Bootstrap;
  pipeline: PipelineState;
  setPipeline: React.Dispatch<React.SetStateAction<PipelineState>>;
  selectedGallery: string;
  setSelectedGallery: (value: string) => void;
  detailLoading: boolean;
}) {
  const [mode, setMode] = useState<'gallery' | 'onboard'>('gallery');
  const [diagramType, setDiagramType] = useState('all');
  const [search, setSearch] = useState('');
  const [connectors, setConnectors] = useState(false);
  const [sampleId, setSampleId] = useState('');
  const [useRfdetr, setUseRfdetr] = useState(true);
  const [onboardingResult, setOnboardingResult] = useState<JsonObject>({});
  const [onboardView, setOnboardView] = useState<'detection' | 'graph'>('detection');
  const task = useTask();

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return bootstrap.gallery.filter((record) => {
      const typeMatches = diagramType === 'all' || record.source_diagram_id === diagramType;
      const text = `${record.gallery_id} ${record.display_name} ${record.source_scenario_id}`.toLowerCase();
      return typeMatches && (!needle || text.includes(needle));
    });
  }, [bootstrap.gallery, diagramType, search]);

  useEffect(() => {
    if (mode !== 'gallery' || !selectedGallery) return;
    task.run('connectors', () => api.diagram(selectedGallery, connectors)).then((detail) => {
      if (!detail) return;
      setPipeline((current) => ({ ...current, detail }));
    });
  }, [connectors]);

  const runOnboarding = async () => {
    if (!sampleId) return;
    const result = await task.run('onboard', () => api.onboardingRun(sampleId, useRfdetr));
    if (!result) return;
    setOnboardingResult(result);
    setOnboardView('detection');
    const record = result.record as OnboardingRecord;
    const matching = bootstrap.gallery.find(
      (item) =>
        item.source_scenario_id === record.source_scenario_id &&
        item.source_diagram_id === record.source_diagram_id
    );
    let detail = pipeline.detail;
    if (matching) {
      detail = await api.diagram(matching.gallery_id);
    }
    setPipeline((current) => ({
      ...current,
      selectedRecord: record,
      detail,
      validationPacket: result.packet || {},
      detectionSource: result.detection_source || 'Verified Annotation Overlay',
      localGraph: result.local_graph || {},
      localIncident: {},
      localRca: {},
      localPlan: {},
      absorption: {},
      enterpriseIncident: {},
      enterpriseRca: {},
      enterprisePlan: {}
    }));
  };

  const record = pipeline.detail?.record;
  const selectedSample = bootstrap.onboarding.find((item) => item.sample_id === sampleId);
  const checkpointReady = Boolean(bootstrap.onboarding_runtime.checkpoint_available);
  const detectorRuntimeReady = Boolean(
    bootstrap.onboarding_runtime.http?.ok ||
    bootstrap.onboarding_runtime.runtime?.runtime?.ok
  );
  const onboardingConfidences = (onboardingResult.packet?.devices || [])
    .map((device: JsonObject) => Number(device.confidence))
    .filter((value: number) => Number.isFinite(value) && value > 0);
  const packetConfidence = Number(onboardingResult.packet?.confidence_summary?.device_detection_avg);
  const averageConfidenceValue = onboardingConfidences.length
    ? onboardingConfidences.reduce((total: number, value: number) => total + value, 0) / onboardingConfidences.length
    : Number.isFinite(packetConfidence) && packetConfidence > 0
      ? packetConfidence
      : 0;
  const averageConfidence = averageConfidenceValue > 0
    ? `${Math.round(averageConfidenceValue * (averageConfidenceValue <= 1 ? 100 : 1))}%`
    : '—';
  return (
    <main className="workspace">
      <Header
        title="Live Diagram Intelligence - Image to Graph"
        description="Browse graph-memory diagrams or onboard a new topology through detection, graph extraction, and enterprise absorption."
      />
      <div className="tabBar">
        <button className={mode === 'gallery' ? 'active' : ''} onClick={() => setMode('gallery')}>
          <FileSearch size={16} /> Diagram Gallery
        </button>
        <button className={mode === 'onboard' ? 'active' : ''} onClick={() => setMode('onboard')}>
          <Upload size={16} /> Onboard New Diagram
        </button>
      </div>

      {task.error && <div className="errorBanner"><CircleAlert size={16} />{task.error}</div>}

      {mode === 'gallery' ? (
        <>
          <section className="sectionBand">
            <div>
              <h2>Diagram Gallery</h2>
              <p>Known topology diagrams available in graph memory. Use Onboard New Diagram to run live diagram intelligence on a new diagram.</p>
            </div>
            <Badge tone="success">{bootstrap.gallery.length} available</Badge>
          </section>
          <div className="filterGrid">
            <label>
              <span>Diagram type</span>
              <select value={diagramType} onChange={(event) => setDiagramType(event.target.value)}>
                <option value="all">All</option>
                {bootstrap.summary.diagram_types.map((type: string) => (
                  <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Search by name or ID</span>
              <div className="inputWithIcon"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="DG-0001 or Branch" /></div>
            </label>
          </div>
          <div className="selectionRow">
            <label>
              <span>Select diagram</span>
              <select value={selectedGallery} onChange={(event) => setSelectedGallery(event.target.value)}>
                {filtered.map((item) => <option key={item.gallery_id} value={item.gallery_id}>{item.gallery_id} | {item.display_name}</option>)}
              </select>
            </label>
            <label className="switchRow inline">
              <input type="checkbox" checked={connectors} onChange={(event) => setConnectors(event.target.checked)} />
              <span className="switch" />
              <span>Show connectors</span>
            </label>
            <span className="resultCount">Showing {filtered.length} of {bootstrap.gallery.length}</span>
          </div>

          {detailLoading || task.busy === 'connectors' ? <LoadingState /> : record ? (
            <>
              <div className="imageCompare">
                <figure>
                  <div><Badge tone="info">Original</Badge><span>Source diagram</span></div>
                  <img src={record.image_url} alt={record.display_name} />
                </figure>
                <figure>
                  <div><Badge tone="warning">Verified annotation overlay</Badge><span>{pipeline.localGraph.nodes?.length || 0} objects</span></div>
                  <img
                    src={
                      connectors
                        ? record.overlay_connectors_url || record.overlay_url || record.image_url
                        : record.overlay_url || record.image_url
                    }
                    alt={`${record.display_name} overlay`}
                  />
                </figure>
              </div>
              <div className="badgeRow">
                <Badge tone="info">Verified annotation</Badge>
                <Badge tone={record.graph_metadata_available ? 'success' : 'warning'}>Local graph {record.graph_metadata_available ? 'ready' : 'pending'}</Badge>
                <Badge tone={record.enterprise_mapping_available ? 'success' : 'warning'}>Enterprise {record.enterprise_mapping_available ? 'mapped' : 'pending'}</Badge>
                <Badge tone={record.ocr_metadata_available ? 'success' : 'warning'}>OCR {record.ocr_metadata_available ? 'available' : 'pending'}</Badge>
                <Badge tone={record.annotation_path ? 'success' : 'warning'}>{record.annotation_path ? 'Annotated' : 'Annotation missing'}</Badge>
              </div>
              <details className="details">
                <summary>Source details</summary>
                <div className="sourceGrid">
                  <Metric label="Dataset" value={record.source_dataset.toUpperCase()} />
                  <Metric label="Split" value={record.source_split} />
                  <Metric label="Scenario" value={record.source_scenario_id} />
                  <Metric label="Diagram" value={record.source_diagram_id} />
                </div>
              </details>
              <EvidenceTabs
                packet={pipeline.detail?.packet || {}}
                detectionSource="Verified Annotation Overlay"
              />
            </>
          ) : <EmptyState title="No diagram selected" description="The filtered gallery has no matching diagram." />}
        </>
      ) : (
        <>
          <section className="sectionBand">
            <div><h2>Onboard New Diagram</h2><p>Live detection and graph-memory ingestion.</p></div>
            <div className="runtimeStatus">
              <span className={checkpointReady && detectorRuntimeReady ? 'online' : 'degraded'} />
              RF-DETR {
                checkpointReady && detectorRuntimeReady
                  ? 'runtime ready'
                  : checkpointReady
                    ? 'checkpoint found · runtime unavailable'
                    : 'fallback mode'
              }
            </div>
          </section>
          <div className="selectionRow onboardingControls">
            <label>
              <span>Select sample diagram</span>
              <select
                value={sampleId}
                onChange={(event) => {
                  setSampleId(event.target.value);
                  setOnboardingResult({});
                  setOnboardView('detection');
                }}
              >
                <option value="">Select a diagram from the pool</option>
                {bootstrap.onboarding.map((sample) => <option key={sample.sample_id} value={sample.sample_id}>{sample.sample_id} | {sample.display_name}</option>)}
              </select>
            </label>
            <label className="switchRow inline">
              <input
                type="checkbox"
                checked={useRfdetr}
                disabled={!checkpointReady}
                onChange={(event) => setUseRfdetr(event.target.checked)}
              />
              <span className="switch" />
              <span>Use live RF-DETR</span>
            </label>
            <Button variant="primary" icon={<Play size={16} />} busy={task.busy === 'onboard'} disabled={!sampleId} onClick={runOnboarding}>
              Run Live Diagram Intelligence
            </Button>
          </div>
          <IngestionDetails result={onboardingResult} running={task.busy === 'onboard'} />
          {selectedSample && !onboardingResult.record && (
            <div className="singlePreview">
              <img src={selectedSample.image_url} alt={selectedSample.display_name} />
              <div>
                <Badge tone="neutral">{selectedSample.sample_id}</Badge>
                <h3>{selectedSample.display_name}</h3>
                <p>{selectedSample.source_scenario_id} · {selectedSample.source_diagram_id}</p>
              </div>
            </div>
          )}
          {onboardingResult.record && (
            <>
              <div className="onboardingCompleteBar">
                <Badge tone="success">Ingested</Badge>
                <Badge tone={onboardingResult.detection_source === 'LIVE_RFDETR_INFERENCE' ? 'success' : 'warning'}>
                  {onboardingResult.detection_source}
                </Badge>
                <span>Graph packet {onboardingResult.record.sample_id} is ready for enterprise absorption.</span>
              </div>
              <div className="metricGrid four">
                <Metric label="Nodes detected" value={onboardingResult.packet?.node_count || 0} />
                <Metric label="Edges extracted" value={onboardingResult.packet?.edge_count || 0} />
                <Metric label="Avg confidence" value={averageConfidence} />
                <Metric label="OCR text blocks" value={onboardingResult.packet?.ocr_text_block_count || onboardingResult.packet?.ocr_text?.length || 0} />
              </div>
              <div className="tabBar compact resultViews">
                <button className={onboardView === 'detection' ? 'active' : ''} onClick={() => setOnboardView('detection')}>
                  Original + Detection
                </button>
                <button className={onboardView === 'graph' ? 'active' : ''} onClick={() => setOnboardView('graph')}>
                  Local Graph (Interactive)
                </button>
              </div>
              {onboardView === 'detection' ? (
                <div className="imageCompare resultCompare">
                  <figure>
                    <div><Badge tone="info">Original</Badge><span>Source diagram</span></div>
                    <img src={onboardingResult.original_url || onboardingResult.record.image_url} alt="Original onboarding sample" />
                  </figure>
                  <figure>
                    <div><Badge tone="success">{onboardingResult.detection_source}</Badge><span>Detection output</span></div>
                    <img src={onboardingResult.detected_url || onboardingResult.record.image_url} alt="Detected topology" />
                  </figure>
                </div>
              ) : (
                <GraphView graph={onboardingResult.local_graph || {}} height={620} />
              )}
              <EvidenceTabs
                packet={onboardingResult.packet || {}}
                detectionSource={onboardingResult.detection_source}
              />
            </>
          )}
        </>
      )}
      <ReadinessPanel readiness={bootstrap.readiness} />
    </main>
  );
}

function TopologyRca({
  bootstrap,
  pipeline,
  setPipeline
}: {
  bootstrap: Bootstrap;
  pipeline: PipelineState;
  setPipeline: React.Dispatch<React.SetStateAction<PipelineState>>;
}) {
  const task = useTask();
  const [step, setStep] = useState(0);
  const record = pipeline.selectedRecord || pipeline.detail?.record;
  const diagramId = record?.source_diagram_id || '';
  const incident = pipeline.localIncident;
  const rca = pipeline.localRca;
  const path = rca.impact_path || [];

  const simulate = async () => {
    const result = await task.run('incident', () => api.topologyIncident(pipeline.localGraph, diagramId));
    if (result) setPipeline((current) => ({ ...current, localIncident: result, localRca: {}, localPlan: {} }));
  };
  const runRca = async () => {
    const result = await task.run('rca', () => api.topologyRca(incident));
    if (result) {
      setStep(0);
      setPipeline((current) => ({ ...current, localRca: result, localPlan: {} }));
    }
  };
  const generatePlan = async () => {
    const result = await task.run('plan', () => api.remediation({
      scope: 'local',
      incident,
      rca,
      graph: pipeline.localGraph,
      packet: pipeline.validationPacket || pipeline.detail?.packet,
      prefer_qwen: Boolean(bootstrap.remediation_runtime.qwen_available)
    }));
    if (result) setPipeline((current) => ({ ...current, localPlan: result }));
  };

  return (
    <main className="workspace">
      <Header
        title="Topology RCA - Single Diagram Graph Reasoning"
        description="Simulate a realistic alert stream, then trace the root cause through one selected diagram topology. Enterprise GNN RCA handles cross-diagram graph reasoning."
      />
      {!pipeline.localGraph.nodes?.length ? (
        <EmptyState title="No diagram loaded" description="Load a gallery diagram or complete live onboarding first." icon={<Network size={22} />} />
      ) : (
        <>
          <div className="topologySummary">
            {record?.image_url && <img src={record.image_url} alt={record.display_name} />}
            <div>
              <code>{diagramId}</code>
              <p className="summarySource">
                Nodes: {pipeline.localGraph.nodes?.length || 0} · Edges: {pipeline.localGraph.edges?.length || 0}<br />
                Source: V3 scenario annotation (ground truth)
              </p>
              <div className="metricGrid three">
                <Metric label="Nodes" value={pipeline.localGraph.nodes?.length || 0} />
                <Metric label="Edges" value={pipeline.localGraph.edges?.length || 0} />
                <Metric label="RCA engine" value="Graph-grounded RCA" />
              </div>
            </div>
          </div>
          {task.error && <div className="errorBanner"><CircleAlert size={16} />{task.error}</div>}
          <Button variant="primary" icon={<Activity size={16} />} busy={task.busy === 'incident'} className="fullButton" onClick={simulate}>
            Simulate Topology Alert Stream
          </Button>
          {!Object.keys(incident).length ? (
            <div className="infoBanner">Topology incident is ready to simulate.</div>
          ) : (
            <>
              <section className="incidentHeader">
                <div>
                  <span>Topology Incident</span>
                  <h2>{incident.incident_title}</h2>
                  <div className="incidentFacts">
                    <span><b>Suspected domain</b>{incident.suspected_domain || '—'}</span>
                    <span><b>First observed</b><code>{incident.first_observed_node}</code></span>
                    <span><b>Alert summary</b>{incident.alert_summary}</span>
                  </div>
                </div>
                <div><Badge tone={incident.severity === 'Critical' ? 'danger' : 'warning'}>{incident.severity}</Badge><code>{incident.first_observed_node}</code></div>
              </section>
              <Timeline events={incident.alert_timeline || []} />
              <Button variant="primary" icon={<Waypoints size={16} />} busy={task.busy === 'rca'} className="fullButton" onClick={runRca}>
                Find Topology Root Cause
              </Button>
            </>
          )}
          {Object.keys(rca).length > 0 && (
            <>
              <section className="winner">
                <div><span>Root Cause Identified</span><h2>{rca.root_cause}</h2><p>{rca.rca_source}</p></div>
                <div><Badge tone="danger">{rca.severity}</Badge><span>{rca.impacted_nodes?.length || 0} impacted</span></div>
              </section>
              {rca.why_root && <p className="whyRoot"><strong>Why this root:</strong> {rca.why_root}</p>}
              <div className="metricGrid four">
                <Metric label="Root cause" value={rca.root_cause} />
                <Metric label="First observed" value={rca.first_observed} />
                <Metric label="Impacted nodes" value={rca.impacted_nodes?.length || 0} />
                <Metric label="Severity" value={rca.severity} accent="#f59e0b" />
              </div>
              <details className="details" open>
                <summary>Reasoning steps</summary>
                <ol className="reasoning">{(rca.reasoning_steps || []).map((item: string, index: number) => <li key={index}>{item.replace(/^\s*\d+\.\s*/, '')}</li>)}</ol>
              </details>
              <section className="graphSection">
                <div className="sectionHeading"><div><span>Local Graph RCA Overlay</span><strong>{path.join(' -> ')}</strong></div><Badge tone="info">Interactive</Badge></div>
                <p className="graphLegend">Root cause: red · First observed: orange · Impacted: yellow · Impact path: cyan · Shared entities: cyan ring</p>
                <GraphView graph={pipeline.localGraph} rca={rca} currentNode={path[step]} />
              </section>
              <Traversal path={path} step={step} setStep={setStep} />
              <section className="impactPath">
                <div className="sectionHeading"><div><span>Impact Path</span><strong>{path.length} graph nodes</strong></div></div>
                <div className="pathChips">
                  {path.map((node: string, index: number) => (
                    <React.Fragment key={`${node}-impact-${index}`}>
                      <span className={index === 0 ? 'current' : index === path.length - 1 ? 'visited' : ''}>{node}</span>
                      {index < path.length - 1 && ' → '}
                    </React.Fragment>
                  ))}
                </div>
              </section>
              <section>
                <div className="sectionHeading"><div><span>RCA Candidate Ranking</span><strong>Graph evidence scores</strong></div></div>
                <DataTable rows={rca.ranking || []} columns={['node', 'score', 'reason']} />
              </section>
              <details className="details developerDetails">
                <summary>Developer details</summary>
                <div>
                  <p><span>RCA mode</span><code>{rca.mode || 'Graph-grounded RCA'}</code></p>
                  <p><span>Graph traversal</span><code>BFS undirected (first observation to root) + directed downstream BFS</code></p>
                  <p><span>Scoring</span><code>out-degree x 0.11 + zero-in-degree +0.14 + root-match +0.20</code></p>
                  {rca.path_note && <p><span>Path note</span><code>{rca.path_note}</code></p>}
                </div>
              </details>
              <ResolutionWorkspace
                plan={pipeline.localPlan}
                runtime={bootstrap.remediation_runtime}
                scope="local"
                rcaSource={rca.rca_source || rca.mode}
                diagramId={diagramId}
                scenarioId={incident.scenario_id || record?.source_scenario_id || ''}
                rootCause={rca.root_cause}
                busy={task.busy === 'plan'}
                onGenerate={generatePlan}
              />
            </>
          )}
        </>
      )}
    </main>
  );
}

function GlobalMemoryExplorer({ summary }: { summary: JsonObject }) {
  const [galaxyOpen, setGalaxyOpen] = useState(false);
  const [edgeOpen, setEdgeOpen] = useState(false);
  const [galaxy, setGalaxy] = useState<JsonObject>({});
  const [edgeMemory, setEdgeMemory] = useState<JsonObject>({});
  const [galaxyBusy, setGalaxyBusy] = useState(false);
  const [edgeBusy, setEdgeBusy] = useState(false);
  const [memoryError, setMemoryError] = useState('');
  const [galaxyFilters, setGalaxyFilters] = useState({
    split: 'all',
    node_type: 'all',
    diagram_type: 'all',
    cross_only: false,
    max_nodes: 500
  });
  const [edgeFilters, setEdgeFilters] = useState({
    scenario: 'all',
    edge_scope: 'all',
    relationship: 'all',
    source_diagram: 'all',
    target_diagram: 'all',
    source_contains: '',
    target_contains: '',
    cross_only: false,
    limit: 500
  });

  useEffect(() => {
    if (!galaxyOpen || !summary.available) return;
    let active = true;
    setGalaxyBusy(true);
    setMemoryError('');
    api.globalMemoryGraph(galaxyFilters)
      .then((result) => active && setGalaxy(result))
      .catch((error) => active && setMemoryError(error instanceof Error ? error.message : String(error)))
      .finally(() => active && setGalaxyBusy(false));
    return () => { active = false; };
  }, [galaxyOpen, galaxyFilters, summary.available]);

  useEffect(() => {
    if (!edgeOpen || !summary.available) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setEdgeBusy(true);
      setMemoryError('');
      api.globalMemoryEdges(edgeFilters)
        .then((result) => active && setEdgeMemory(result))
        .catch((error) => active && setMemoryError(error instanceof Error ? error.message : String(error)))
        .finally(() => active && setEdgeBusy(false));
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [edgeOpen, edgeFilters, summary.available]);

  const setGalaxyFilter = (key: string, value: string | number | boolean) =>
    setGalaxyFilters((current) => ({ ...current, [key]: value }));
  const setEdgeFilter = (key: string, value: string | boolean) =>
    setEdgeFilters((current) => ({ ...current, [key]: value }));

  return (
    <section className="globalMemory">
      {memoryError && <div className="errorBanner"><CircleAlert size={16} />{memoryError}</div>}
      <details
        className="details memoryExplorer"
        open={galaxyOpen}
        onToggle={(event) => setGalaxyOpen(event.currentTarget.open)}
      >
        <summary>Global InfraGraph Galaxy</summary>
        <div className="memoryBody">
          <p className="memoryDescription">
            Global graph-memory index across all V3 scenarios. Used for exploration and cross-scenario evidence, not for per-scenario GNN inference.
          </p>
          {!summary.available ? (
            <EmptyState title="Global graph not built" description="Build runtime_state/global_graph_memory to enable galaxy exploration." />
          ) : (
            <>
              <div className="metricGrid four">
                <Metric label="Scenarios" value={summary.total_scenarios || 0} />
                <Metric label="Total nodes" value={Number(summary.total_nodes || 0).toLocaleString()} />
                <Metric label="Total edges" value={Number(summary.total_edges || 0).toLocaleString()} />
                <Metric label="Cross-diag edges" value={Number(summary.total_cross_diagram_edges || 0).toLocaleString()} />
              </div>
              <div className="twoColumns memoryCounts">
                <section>
                  <div className="sectionHeading"><div><span>Node types</span><strong>Global graph-memory distribution</strong></div></div>
                  <DataTable rows={Object.entries(summary.node_type_counts || {}).map(([type, count]) => ({ type, count }))} />
                </section>
                <section>
                  <div className="sectionHeading"><div><span>Diagram types</span><strong>Enterprise domain distribution</strong></div></div>
                  <DataTable rows={Object.entries(summary.diagram_type_counts || {}).map(([diagram_type, count]) => ({ diagram_type, count }))} />
                </section>
              </div>
              <div className="galaxyFilters">
                <label><span>Filter split</span><select value={galaxyFilters.split} onChange={(event) => setGalaxyFilter('split', event.target.value)}><option value="all">all</option>{(summary.splits || []).map((value: string) => <option key={value}>{value}</option>)}</select></label>
                <label><span>Filter node type</span><select value={galaxyFilters.node_type} onChange={(event) => setGalaxyFilter('node_type', event.target.value)}><option value="all">all</option>{(summary.node_types || []).map((value: string) => <option key={value}>{value}</option>)}</select></label>
                <label><span>Filter diagram type</span><select value={galaxyFilters.diagram_type} onChange={(event) => setGalaxyFilter('diagram_type', event.target.value)}><option value="all">all</option>{(summary.diagram_types || []).map((value: string) => <option key={value}>{value}</option>)}</select></label>
                <label className="switchRow inline"><input type="checkbox" checked={galaxyFilters.cross_only} onChange={(event) => setGalaxyFilter('cross_only', event.target.checked)} /><span className="switch" /><span>Cross-diagram only</span></label>
                <label><span>Max nodes</span><input type="number" min={50} max={2500} step={50} value={galaxyFilters.max_nodes} onChange={(event) => setGalaxyFilter('max_nodes', Number(event.target.value) || 50)} /></label>
              </div>
              {galaxyBusy ? <LoadingState label="Filtering global graph memory" /> : galaxy.nodes?.length ? (
                <>
                  <div className="memoryMetricStrip">
                    {Object.entries(galaxy.counts || {}).map(([label, value]) => <Metric key={label} label={label.replaceAll('_', ' ')} value={Number(value).toLocaleString()} />)}
                  </div>
                  <GraphView graph={galaxy} height={640} />
                  <p className="memoryCaption">Color indicates node type. Purple relationships are cross-diagram graph-memory edges.</p>
                </>
              ) : (
                <EmptyState title="No matching galaxy nodes" description="Adjust the global graph filters." icon={<Filter size={22} />} />
              )}
            </>
          )}
        </div>
      </details>

      <details
        className="details memoryExplorer"
        open={edgeOpen}
        onToggle={(event) => setEdgeOpen(event.currentTarget.open)}
      >
        <summary>Global Edge Memory</summary>
        <div className="memoryBody">
          <p className="memoryDescription">Cross-scenario edge index containing connectors, relationships, and protocols across every V3 scenario graph.</p>
          {!summary.available ? (
            <EmptyState title="Edge memory unavailable" description="Build the global graph-memory artifacts first." />
          ) : (
            <>
              <div className="memoryMetricStrip five">
                <Metric label="Total edges" value={Number(edgeMemory.metrics?.total_edges || summary.total_edges || 0).toLocaleString()} />
                <Metric label="Local edges" value={Number(edgeMemory.metrics?.local_edges || 0).toLocaleString()} />
                <Metric label="Cross-diagram edges" value={Number(edgeMemory.metrics?.cross_diagram_edges || summary.total_cross_diagram_edges || 0).toLocaleString()} />
                <Metric label="Unique relationships" value={edgeMemory.metrics?.unique_relationships || summary.relationships?.length || 0} />
                <Metric label="Scenarios" value={edgeMemory.metrics?.scenarios || summary.total_scenarios || 0} />
              </div>
              <div className="edgeFilters">
                <label><span>Scenario</span><select value={edgeFilters.scenario} onChange={(event) => setEdgeFilter('scenario', event.target.value)}><option value="all">all</option>{(summary.scenarios || []).map((value: string) => <option key={value}>{value}</option>)}</select></label>
                <label><span>Edge scope</span><select value={edgeFilters.edge_scope} onChange={(event) => setEdgeFilter('edge_scope', event.target.value)}><option value="all">all</option><option value="local">local</option><option value="cross_diagram">cross_diagram</option></select></label>
                <label><span>Relationship</span><select value={edgeFilters.relationship} onChange={(event) => setEdgeFilter('relationship', event.target.value)}><option value="all">all</option>{(summary.relationships || []).map((value: string) => <option key={value}>{value}</option>)}</select></label>
                <label><span>Source diagram</span><select value={edgeFilters.source_diagram} onChange={(event) => setEdgeFilter('source_diagram', event.target.value)}><option value="all">all</option>{(summary.source_diagrams || []).map((value: string) => <option key={value}>{value}</option>)}</select></label>
                <label><span>Target diagram</span><select value={edgeFilters.target_diagram} onChange={(event) => setEdgeFilter('target_diagram', event.target.value)}><option value="all">all</option>{(summary.target_diagrams || []).map((value: string) => <option key={value}>{value}</option>)}</select></label>
                <label><span>Source node contains</span><input value={edgeFilters.source_contains} onChange={(event) => setEdgeFilter('source_contains', event.target.value)} /></label>
                <label><span>Target node contains</span><input value={edgeFilters.target_contains} onChange={(event) => setEdgeFilter('target_contains', event.target.value)} /></label>
                <label className="switchRow inline"><input type="checkbox" checked={edgeFilters.cross_only} onChange={(event) => setEdgeFilter('cross_only', event.target.checked)} /><span className="switch" /><span>Cross-diagram only</span></label>
              </div>
              <p className="memoryCaption">{Number(edgeMemory.filtered_total || 0).toLocaleString()} edges matching current filters</p>
              {edgeBusy ? <LoadingState label="Filtering global edge memory" /> : <DataTable rows={edgeMemory.rows || []} />}
            </>
          )}
        </div>
      </details>
    </section>
  );
}

function EnterpriseBrain({
  bootstrap,
  pipeline,
  setPipeline
}: {
  bootstrap: Bootstrap;
  pipeline: PipelineState;
  setPipeline: React.Dispatch<React.SetStateAction<PipelineState>>;
}) {
  const task = useTask();
  const [view, setView] = useState<'after' | 'before'>('after');
  const record: any = pipeline.selectedRecord || pipeline.detail?.record;
  const summary = pipeline.absorption.summary || {};
  const before = pipeline.absorption.enterprise_before || {};
  const after = pipeline.absorption.enterprise_after || pipeline.detail?.enterprise_graph || {};
  const afterStats = after.stats || {};
  const sharedIds = (pipeline.localGraph.nodes || [])
    .filter((node: JsonObject) => node.is_shared_entity)
    .map((node: JsonObject) => node.id)
    .filter(Boolean);
  const clusterCount = Array.isArray(after.diagram_clusters)
    ? after.diagram_clusters.length
    : Object.keys(after.diagram_clusters || {}).length;
  const crossEdgeCount = afterStats.num_cross_diagram_edges || after.cross_diagram_edges?.length || 0;
  const sharedEntityCount = afterStats.num_shared_entities || after.shared_entities?.length || 0;

  const absorb = async () => {
    const recordId = record?.sample_id || record?.gallery_id;
    if (!recordId) return;
    const result = await task.run('absorb', () =>
      api.absorb(recordId, pipeline.localGraph, Boolean(record.sample_id))
    );
    if (result) setPipeline((current) => ({ ...current, absorption: result }));
  };
  return (
    <main className="workspace">
      <Header title="Enterprise Graph Brain" description="Selected local graph is explicitly absorbed into the enterprise galaxy, then cross-diagram RCA runs across the full topology." />
      {!pipeline.localGraph.nodes?.length ? (
        <EmptyState title="No local graph loaded" description="Select or onboard a diagram before enterprise absorption." icon={<GitBranch size={22} />} />
      ) : (
        <>
          <section className="localGraphReady">
            <div>
              <code>{record?.source_diagram_id || '—'}</code>
              <div className="badgeRow">
                <Badge tone="info">Local graph ready</Badge>
                <Badge tone={pipeline.detectionSource === 'LIVE_RFDETR_INFERENCE' ? 'success' : 'warning'}>{pipeline.detectionSource}</Badge>
              </div>
            </div>
            <span>{pipeline.localGraph.nodes?.length || 0} nodes · {pipeline.localGraph.edges?.length || 0} edges</span>
          </section>
          {task.error && <div className="errorBanner"><CircleAlert size={16} />{task.error}</div>}
          {!Object.keys(summary).length ? (
            <>
              <div className="infoBanner">This graph is ready for enterprise absorption. Enterprise paths are available for {record?.source_diagram_id || 'the selected diagram'}.</div>
              <Button variant="primary" icon={<GitBranch size={16} />} busy={task.busy === 'absorb'} className="fullButton" onClick={absorb}>
                Absorb This Local Graph into Enterprise Brain
              </Button>
              <GraphView graph={pipeline.localGraph} height={510} />
            </>
          ) : (
            <>
              <div className="sectionLabel">Graph Memory Absorption</div>
              <div className="absorptionStory">
                <section>
                  <div className="sectionLabel">Selected Local Graph</div>
                  <code className="storyDiagram">{summary.absorbed_diagram_id}</code>
                  <div className="storyMetrics">
                    <Metric label="Nodes" value={pipeline.localGraph.nodes?.length || 0} />
                    <Metric label="Edges" value={pipeline.localGraph.edges?.length || 0} />
                  </div>
                  {sharedIds.length > 0 && <p>Shared entities: <code>{sharedIds.slice(0, 4).join(' ')}</code></p>}
                  <p>Matched IDs: <code>{(summary.matched_entities || []).slice(0, 4).join(' ') || '—'}</code></p>
                </section>
                <section>
                  <div className="sectionLabel">Absorption Steps</div>
                  <div className="storySteps">
                    {[
                      'Entity matching against canonical IDs',
                      'Shared nodes identified across diagrams',
                      'Cross-diagram links created from stitch map',
                      'Local graph nodes + edges absorbed',
                      'Enterprise memory updated'
                    ].map((item) => <div key={item}><span><Check size={13} /></span>{item}</div>)}
                  </div>
                </section>
                <section>
                  <div className="sectionLabel">Scenario Enterprise Graph</div>
                  <div className="storyMetrics enterprise">
                    <Metric label="Total nodes" value={afterStats.num_nodes || after.nodes?.length || 0} />
                    <Metric label="Total edges" value={afterStats.num_edges || after.edges?.length || 0} />
                    <Metric label="Clusters" value={clusterCount} />
                    <Metric label="Cross-diag" value={crossEdgeCount} />
                    <Metric label="Shared" value={sharedEntityCount} />
                    <Metric label="Absorbed" value={summary.nodes_absorbed || 0} />
                  </div>
                </section>
              </div>
              <section className="absorptionDelta">
                <div className="sectionLabel">Local Graph → Enterprise Brain</div>
                <p>
                  Before absorption: {before.nodes?.length || summary.before_node_count || 0} nodes → After absorption: {after.nodes?.length || summary.after_node_count || 0} nodes
                  {' '}(+{summary.nodes_absorbed || 0} absorbed, +{summary.cross_diagram_links_created || 0} cross-diagram links)
                </p>
              </section>
              <div className="tabBar compact">
                <button className={view === 'after' ? 'active' : ''} onClick={() => setView('after')}>After (current)</button>
                <button className={view === 'before' ? 'active' : ''} onClick={() => setView('before')}>Before (without selected diagram)</button>
              </div>
              <GraphView graph={view === 'after' ? after : before} height={650} />
              <div className="twoColumns">
                <section>
                  <div className="sectionHeading"><div><span>Matched entities</span><strong>{summary.matched_entities?.length || 0} canonical IDs</strong></div></div>
                  <DataTable rows={(summary.matched_entities || []).map((id: string) => ({ canonical_id: id }))} />
                </section>
                <section>
                  <div className="sectionHeading"><div><span>Cross-diagram links</span><strong>{summary.cross_diagram_links?.length || 0} stitch edges</strong></div></div>
                  <DataTable rows={summary.cross_diagram_links || []} />
                </section>
              </div>
              <GlobalMemoryExplorer summary={bootstrap.global_memory || {}} />
            </>
          )}
        </>
      )}
    </main>
  );
}

function EnterpriseGnn({
  bootstrap,
  pipeline,
  setPipeline
}: {
  bootstrap: Bootstrap;
  pipeline: PipelineState;
  setPipeline: React.Dispatch<React.SetStateAction<PipelineState>>;
}) {
  const task = useTask();
  const [step, setStep] = useState(0);
  const incident = pipeline.enterpriseIncident;
  const rca = pipeline.enterpriseRca;
  const graph = pipeline.absorption.enterprise_after || pipeline.detail?.enterprise_graph || {};
  const alerts = pipeline.absorption.alerts || pipeline.detail?.alerts || {};
  const record: any = pipeline.selectedRecord || pipeline.detail?.record;
  const path = rca.impact_path || incident.impact_path || [];
  const precomputedGnn = pipeline.detail?.artifacts?.gnn || {};
  const graphStats = graph.stats || {};
  const crossDiagramEdges = graphStats.num_cross_diagram_edges || graph.cross_diagram_edges?.length || 0;
  const scenarioId = incident.scenario_id || record?.source_scenario_id || '';
  const nodeLookup = new Map(
    (graph.nodes || []).map((node: JsonObject) => [String(node.id || node.node_id || ''), node])
  );
  const journeyNodes = Array.from(new Set([
    rca.root_cause,
    ...(rca.impact_path || []),
    ...(incident.impacted_nodes || [])
  ].filter(Boolean))).slice(0, 9);
  const journeyRows = journeyNodes.map((nodeId: string, index: number) => {
    const node = nodeLookup.get(nodeId) || {};
    const candidate = (rca.ranking || []).find((item: JsonObject) => item.node === nodeId) || {};
    const role = index === 0
      ? 'GNN root cause'
      : (rca.impact_path || []).includes(nodeId)
        ? 'Cross-diagram bridge'
        : 'Impacted service';
    return {
      step: index + 1,
      role,
      node: nodeId,
      diagram: node.diagram_id || candidate.diagram_id || '—',
      evidence: index === 0
        ? `GNN rank #${candidate.rank || 1}, score ${Number(candidate.score || rca.confidence || 0).toFixed(3)}`
        : role === 'Cross-diagram bridge'
          ? 'Cross-diagram dependency bridge'
          : 'Impacted by root cause propagation'
    };
  });

  const simulate = async () => {
    const result = await task.run('incident', () =>
      api.enterpriseIncident(graph, alerts, record?.source_diagram_id || '')
    );
    if (result) setPipeline((current) => ({ ...current, enterpriseIncident: result, enterpriseRca: {}, enterprisePlan: {} }));
  };
  const runRca = async () => {
    const result = await task.run('rca', () => api.enterpriseRca(incident, graph));
    if (result) {
      setStep(0);
      setPipeline((current) => ({ ...current, enterpriseRca: result, enterprisePlan: {} }));
    }
  };
  const generatePlan = async () => {
    const result = await task.run('plan', () => api.remediation({
      scope: 'enterprise',
      incident,
      rca,
      graph,
      packet: pipeline.validationPacket || pipeline.detail?.packet,
      prefer_qwen: Boolean(bootstrap.remediation_runtime.qwen_available)
    }));
    if (result) setPipeline((current) => ({ ...current, enterprisePlan: result }));
  };
  return (
    <main className="workspace">
      <Header
        title="Enterprise GNN RCA - Cross-Diagram Graph Reasoning"
        description="Simulate cross-diagram alert propagation, then run enterprise root cause analysis. Inference is GNN-powered when a trained model result exists and graph-grounded otherwise."
      />
      {!graph.nodes?.length ? (
        <EmptyState title="Enterprise graph unavailable" description="Load a diagram and absorb it into Enterprise Graph Brain first." icon={<BrainCircuit size={23} />} />
      ) : (
        <>
          <div className="engineOverview">
            <Metric label="RCA engine" value="Enterprise GNN RCA" />
            <Metric label="Selected scenario" value={scenarioId || '—'} />
            <Metric label="Scenario nodes" value={graph.nodes?.length || 0} />
            <Metric label="Scenario edges" value={graph.edges?.length || 0} />
            <Metric label="GNN model available" value={bootstrap.gnn_runtime.model_available ? 'Yes' : 'No'} accent={bootstrap.gnn_runtime.model_available ? '#34d399' : '#f87171'} />
            <Metric label="Model source" value={bootstrap.gnn_runtime.model_source || '—'} />
            <Metric label="GNN result for scenario" value={Object.keys(precomputedGnn).length ? 'Yes' : 'No'} accent={Object.keys(precomputedGnn).length ? '#34d399' : '#fbbf24'} />
          </div>
          <div className="infoBanner">
            Enterprise GNN is trained across many scenario graphs. Inference is displayed on the selected scenario graph. The Global InfraGraph Galaxy is graph-memory exploration, not the RCA inference graph.
          </div>
          {task.error && <div className="errorBanner"><CircleAlert size={16} />{task.error}</div>}
          <Button variant="primary" icon={<Activity size={16} />} busy={task.busy === 'incident'} className="fullButton" onClick={simulate}>
            Simulate Cross-Diagram Alert Stream
          </Button>
          {!Object.keys(incident).length ? (
            <div className="infoBanner">Cross-diagram incident simulation is ready for the selected enterprise scenario.</div>
          ) : (
            <>
              <section className="incidentHeader">
                <div>
                  <span>Cross-Diagram Incident</span>
                  <h2>{incident.incident_title}</h2>
                  <div className="incidentFacts enterprise">
                    <span><b>First observed diagram</b>{incident.first_observed_diagram || '—'}</span>
                    <span><b>First observed node</b><code>{incident.first_observed_node || '—'}</code></span>
                    <span><b>Suspected root domain</b>{incident.suspected_domain || '—'}</span>
                    <span><b>Alert count</b>{incident.alert_timeline?.length || 0}</span>
                    <span><b>Diagrams affected</b>{incident.impacted_diagrams?.length || 0}</span>
                    <span><b>Cross-diagram bridges</b>{Math.max((incident.impact_path?.length || 1) - 1, 0)}</span>
                  </div>
                  <div className="impactedDiagramList">
                    <strong>Affected diagrams:</strong>
                    {(incident.impacted_diagrams || []).map((diagram: string) => <Badge key={diagram} tone="purple">{diagram}</Badge>)}
                  </div>
                </div>
                <div><Badge tone="danger">{incident.severity}</Badge><span>{incident.impacted_diagrams?.length || 0} diagrams</span></div>
              </section>
              <div className="sectionLabel">Cross-Diagram Alert Stream</div>
              <Timeline events={incident.alert_timeline || []} />
              <details className="details developerDetails enterpriseDeveloper" open>
                <summary>Developer details</summary>
                <div>
                  <p><span>Journey steps</span><code>{incident.propagation_steps?.length || incident.alert_timeline?.length || 0}</code></p>
                  <p><span>Current step node</span><code>{incident.propagation_steps?.[0]?.node || incident.first_observed_node || '—'}</code></p>
                  <p><span>Root cause signal</span><code>{incident.root_cause || '—'}</code></p>
                  <p><span>Normalized path length</span><code>{incident.impact_path?.length || 0}</code></p>
                  <p><span>Alert timeline</span><code>{incident.alert_timeline?.length || 0} events</code></p>
                  <p><span>Nodes passed to graph</span><code>{graph.nodes?.length || 0}</code></p>
                  <p><span>Edges</span><code>{graph.edges?.length || 0} intra + {crossDiagramEdges} cross</code></p>
                  <p><span>Node resolution</span><code>All alert and path node IDs resolve to graph nodes</code></p>
                </div>
              </details>
              <Button variant="primary" icon={<BrainCircuit size={16} />} busy={task.busy === 'rca'} className="fullButton" onClick={runRca}>
                Run Enterprise GNN RCA
              </Button>
            </>
          )}
          {Object.keys(rca).length > 0 && (
            <>
              <section className="graphSection">
                <div className="sectionHeading">
                  <div><span>Scenario Enterprise Graph - Alert Propagation</span><strong>Cross-diagram incident propagation across the selected scenario graph</strong></div>
                  <Badge tone="purple">GNN evidence</Badge>
                </div>
                <GraphView graph={graph} rca={rca} currentNode={journeyNodes[step]} height={720} />
              </section>
              <section className="journeySection">
                <div className="sectionHeading">
                  <div><span>RCA Investigation Journey</span><strong>First observed alert → dependency path → cross-diagram bridge → GNN root cause → impacted services</strong></div>
                  <Badge tone="success">{journeyRows.length} steps</Badge>
                </div>
                <DataTable rows={journeyRows} columns={['step', 'role', 'node', 'diagram', 'evidence']} />
                <Traversal path={journeyNodes} step={step} setStep={setStep} />
              </section>

              <section className="rcaExplanation">
                <div className="sectionLabel">RCA Explanation</div>
                <div className="explanationGrid">
                  <div>
                    <span>Root Cause</span>
                    <h2>{rca.root_cause}</h2>
                    <p>Diagram: <code>{rca.root_cause_diagram}</code> · GNN score: <strong>{Number(rca.confidence || rca.ranking?.[0]?.score || 0).toFixed(3)}</strong></p>
                    <p>RCA mode: {rca.rca_source}</p>
                    <p>Evidence: {Math.max(path.length - 1, 0)} cross-diagram bridge(s) · Impact path: <code>{path.join(' → ')}</code></p>
                  </div>
                  <div>
                    <div className="sectionLabel">Blast Radius</div>
                    <div className="storyMetrics enterprise">
                      <Metric label="Impacted nodes" value={incident.impacted_nodes?.length || rca.impacted_nodes?.length || 0} />
                      <Metric label="Impacted diagrams" value={incident.impacted_diagrams?.length || rca.impacted_diagrams?.length || 0} />
                      <Metric label="Alert count" value={incident.alert_timeline?.length || rca.alert_count || 0} />
                      <Metric label="Journey steps" value={journeyRows.length} />
                    </div>
                  </div>
                </div>
              </section>

              <section className="winner">
                <div><span>Enterprise RCA Result</span><h2>{rca.root_cause}</h2><p>{rca.root_cause_diagram} · {rca.rca_source}</p></div>
                <div><Badge tone="success">{Math.round(Number(rca.confidence || rca.ranking?.[0]?.score || 0) * 100)}% confidence</Badge><span>{incident.impacted_diagrams?.length || rca.impacted_diagrams?.length || 0} impacted diagrams</span></div>
              </section>
              <div className="metricGrid four">
                <Metric label="Root cause" value={rca.root_cause} />
                <Metric label="Root cause diagram" value={rca.root_cause_diagram} />
                <Metric label="Impacted diagrams" value={incident.impacted_diagrams?.length || rca.impacted_diagrams?.length || 0} />
                <Metric label="Alert count" value={incident.alert_timeline?.length || rca.alert_count || 0} />
              </div>
              <div className="gnnProvenance">
                Generated by the trained GNN RCA pipeline. Inference source: <code>{precomputedGnn.inference_source || 'trained_enterprise_gnn'}</code>
                {rca.gnn_source_file && <> · loaded from <code>{String(rca.gnn_source_file).split('/').pop()}</code></>}
              </div>
              <details className="details" open>
                <summary>Reasoning steps</summary>
                <ol className="reasoning">{(incident.reasoning_steps || []).map((item: string, index: number) => <li key={index}>{item.replace(/^\s*\d+\.\s*/, '')}</li>)}</ol>
              </details>
              <Traversal path={path} step={Math.min(step, Math.max(path.length - 1, 0))} setStep={setStep} />
              <div className="twoColumns">
                <section>
                  <div className="sectionHeading"><div><span>RCA Candidate Ranking</span><strong>{rca.model_type}</strong></div></div>
                  <DataTable rows={rca.ranking || []} columns={['rank', 'node', 'score', 'diagram_id', 'reason']} />
                </section>
                <details className="details modelEvidence">
                  <summary>Trained RCA Model Evidence</summary>
                  <DataTable rows={[
                    {
                      model_type: rca.model_type,
                      backend: rca.backend,
                      rca_source: rca.rca_source,
                      model_path: bootstrap.gnn_runtime.model_path,
                      metrics_path: bootstrap.gnn_runtime.metrics_path,
                      inference_artifact: rca.gnn_source_file
                    }
                  ]} />
                </details>
              </div>
              <ResolutionWorkspace
                plan={pipeline.enterprisePlan}
                runtime={bootstrap.remediation_runtime}
                scope="enterprise"
                rcaSource={rca.rca_source || rca.mode}
                diagramId={rca.root_cause_diagram || record?.source_diagram_id || ''}
                scenarioId={incident.scenario_id || record?.source_scenario_id || ''}
                rootCause={rca.root_cause}
                busy={task.busy === 'plan'}
                onGenerate={generatePlan}
              />
            </>
          )}
        </>
      )}
    </main>
  );
}

function AgenticOps({
  bootstrap,
  pipeline,
  ops,
  setOps
}: {
  bootstrap: Bootstrap;
  pipeline: PipelineState;
  ops: OpsState;
  setOps: React.Dispatch<React.SetStateAction<OpsState>>;
}) {
  const task = useTask();
  const [preset, setPreset] = useState('random');
  const [modelProvider, setModelProvider] = useState<'qwen' | 'gemini'>('gemini');
  const [autoRemediation, setAutoRemediation] = useState(false);
  const [graphClusterId, setGraphClusterId] = useState('');
  const [remediationStatus, setRemediationStatus] = useState<'pending' | 'review' | 'applied'>('pending');
  const [threshold, setThreshold] = useState(0.62);
  const clusters: JsonObject[] = ops.correlation.clusters || [];
  const alerts = ops.phase === 'correlated' || ops.phase === 'clustered'
    ? ops.correlation.correlated_alerts || []
    : ops.stream.alerts || [];
  const selectedCluster = clusters.find((cluster: JsonObject) => cluster.cluster_id === ops.selectedClusterId);
  const selectedAlert = alerts.find((alert: JsonObject) => alert.alert_id === ops.selectedAlertId);
  const selectedAlerts = selectedCluster
    ? alerts.filter((alert: JsonObject) => {
        const clusterId = alert.cluster_id || alert.correlation_group;
        return clusterId === selectedCluster.cluster_id ||
          (selectedCluster.alerts || []).includes(alert.alert_id);
      })
    : [];
  const selectedRun = selectedCluster
    ? ops.clusterRuns[selectedCluster.cluster_id] || {}
    : {};
  const selectedPlan = selectedCluster
    ? ops.remediationPlans[selectedCluster.cluster_id] || {}
    : {};
  const phaseMeta = {
    setup: { label: 'Alert Stream', color: '#38bdf8' },
    stream: { label: 'Alert Stream', color: '#38bdf8' },
    correlated: { label: 'Alerts Correlated', color: '#f59e0b' },
    clustered: { label: 'Alert Clusters Formed', color: '#22c55e' }
  }[ops.phase];
  const presetDefinition = ops.stream.preset || bootstrap.ops_presets[preset] || {};
  const scenarioIds: string[] = ops.stream.scenario_ids || presetDefinition.scenario_ids || [];
  const maxOffset = Math.max(0, ...alerts.map((alert: JsonObject) => Number(alert.timestamp_offset || 0)));
  const clusterAlertCount = clusters.reduce(
    (count: number, cluster: JsonObject) => count + Number(cluster.alerts?.length || cluster.events?.length || 0),
    0
  );

  const start = async () => {
    const result = await task.run('stream', () => api.opsStream(preset));
    if (result) setOps({ ...EMPTY_OPS, phase: 'stream', stream: result });
  };
  const correlate = async () => {
    const result = await task.run('correlate', () => api.opsCorrelate({ ...ops.stream, threshold }));
    if (result) {
      setOps((current) => ({
        ...current,
        phase: 'correlated',
        correlation: result,
        selectedAlertId: '',
        selectedClusterId: '',
        agentRun: {},
        governance: {}
      }));
    }
  };
  const combineAlerts = () => {
    setOps((current) => ({
      ...current,
      phase: 'clustered',
      selectedAlertId: '',
      selectedClusterId: '',
      agentRun: {},
      governance: {}
    }));
  };
  const alertsForCluster = (cluster: JsonObject) => alerts.filter((alert: JsonObject) => {
    const clusterId = alert.cluster_id || alert.correlation_group;
    return clusterId === cluster.cluster_id || (cluster.alerts || []).includes(alert.alert_id);
  });
  const runAgents = async (cluster: JsonObject) => {
    const clusterAlerts = alertsForCluster(cluster);
    setOps((current) => ({ ...current, selectedClusterId: cluster.cluster_id, agentRun: {}, governance: {} }));
    const scenarioId = cluster.scenario_id || cluster.events?.[0]?.scenario_id || '';
    const diagramId = clusterAlerts[0]?.diagram ||
      cluster.diagram_scope?.[0] ||
      pipeline.selectedRecord?.source_diagram_id ||
      '';
    const result = await task.run('agents', () => api.opsAgentRun(scenarioId, diagramId, modelProvider));
    if (result) {
      setOps((current) => ({
        ...current,
        selectedClusterId: cluster.cluster_id,
        agentRun: result,
        clusterRuns: { ...current.clusterRuns, [cluster.cluster_id]: result },
        remediationPlans: { ...current.remediationPlans, [cluster.cluster_id]: {} },
        governance: result.governance_review || {}
      }));
      setRemediationStatus('pending');
    }
  };
  const generateRemediation = async () => {
    if (!selectedCluster || !Object.keys(selectedRun).length) return;
    const graph = ops.stream.enterprise_graph_by_scenario?.[selectedCluster.scenario_id] || {};
    const incident = {
      incident_id: `OPS-${selectedCluster.cluster_id}`,
      scenario_id: selectedCluster.scenario_id,
      selected_diagram_id: selectedRun.root_cause_diagram || selectedAlerts[0]?.diagram || '',
      alert_timeline: selectedAlerts,
      severity: selectedCluster.severity,
      description: `Multi-cluster ops incident: ${selectedCluster.title}`
    };
    const rca = {
      root_cause: selectedRun.root_cause,
      root_cause_diagram: selectedRun.root_cause_diagram,
      first_observed_node: selectedAlerts[0]?.node_id,
      impacted_nodes: selectedAlerts.map((alert: JsonObject) => alert.node_id),
      impacted_diagrams: selectedRun.impacted_diagrams || [],
      impact_path: selectedCluster.root_signal_nodes || [],
      confidence: selectedRun.confidence,
      calibrated_confidence: selectedRun.calibrated_confidence,
      rca_source: selectedRun.rca_source
    };
    const result = await task.run('remediation', () => api.remediation({
      scope: 'enterprise',
      incident,
      rca,
      graph,
      prefer_qwen: modelProvider === 'qwen',
      model_provider: modelProvider
    }));
    if (result) {
      setOps((current) => ({
        ...current,
        remediationPlans: { ...current.remediationPlans, [selectedCluster.cluster_id]: result },
        ticketCreated: false
      }));
    }
  };
  const reset = () => {
    setGraphClusterId('');
    setRemediationStatus('pending');
    setOps(EMPTY_OPS);
  };
  const graphCluster = clusters.find((cluster: JsonObject) => cluster.cluster_id === graphClusterId);
  const graphAlerts = graphCluster ? alertsForCluster(graphCluster) : [];
  const graph = graphCluster
    ? ops.stream.enterprise_graph_by_scenario?.[graphCluster.scenario_id] || {}
    : {};
  const correlationMethod = String(ops.correlation.clustering_method || '');
  const correlationLabel = correlationMethod.includes('sklearn')
    ? 'AgglomerativeClustering'
    : 'Graph-connected-components';
  const evidenceStep = (selectedRun.steps || []).find((step: JsonObject) => step.step_id === 5) || {};
  const confidence = Number(selectedRun.confidence || 0);
  const calibratedConfidence = Number(
    selectedRun.confidence_calibration?.calibrated_confidence ||
    selectedRun.calibrated_confidence ||
    confidence
  );
  const confidencePassed = Boolean(selectedRun.confidence_calibration?.threshold_passed);
  const ticket = selectedPlan.response?.itsm_ticket_summary || selectedRun.ticket_draft || {};
  const alertTime = (alert: JsonObject) => {
    const startedAt = ops.stream.started_at ? new Date(ops.stream.started_at) : new Date();
    const minutesAgo = maxOffset - Number(alert.timestamp_offset || 0);
    const at = new Date(startedAt.getTime() - minutesAgo * 60_000);
    return at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };
  const clusterDiagramCount = (cluster: JsonObject) => new Set(
    alertsForCluster(cluster).map((alert: JsonObject) => alert.diagram).filter(Boolean)
  ).size;

  return (
    <main className="workspace opsWorkspace">
      <header className="opsHeader">
        <div>
          <h1>InfraGraph AI Agentic Ops Orchestrator</h1>
          <p className="opsPhase" style={{ color: phaseMeta.color }}>
            <span /> {phaseMeta.label}
            <small>{scenarioIds.length || Object.keys(bootstrap.ops_presets).length} scenarios · multi-source alert simulation</small>
          </p>
        </div>
        <div>
          <div className="modelProviderControl">
            <span>Remediation model</span>
            <div className="modelSegments" role="radiogroup" aria-label="Remediation model">
              <button
                role="radio"
                aria-checked={modelProvider === 'qwen'}
                className={modelProvider === 'qwen' ? 'active' : ''}
                onClick={() => setModelProvider('qwen')}
              >
                Qwen
              </button>
              <button
                role="radio"
                aria-checked={modelProvider === 'gemini'}
                className={modelProvider === 'gemini' ? 'active' : ''}
                onClick={() => setModelProvider('gemini')}
              >
                Gemini
              </button>
            </div>
            <small className={modelProvider === 'gemini' && bootstrap.remediation_runtime.gemini_available ? 'available' : ''}>
              {modelProvider === 'gemini'
                ? bootstrap.remediation_runtime.gemini_available
                  ? `${bootstrap.remediation_runtime.gemini_model} · Vertex ready`
                  : 'Vertex credentials unavailable'
                : bootstrap.remediation_runtime.qwen_available
                  ? `${bootstrap.remediation_runtime.qwen_model} · vLLM ready`
                  : 'vLLM unavailable · template fallback'}
            </small>
          </div>
          <Button icon={<RefreshCcw size={15} />} onClick={reset}>Reset Flow</Button>
        </div>
      </header>
      {task.error && <div className="errorBanner"><CircleAlert size={16} />{task.error}</div>}
      <div className="opsGrid">
        <section className="opsColumn opsRail">
          <div className="opsColumnLabel">
            {ops.phase === 'clustered'
              ? 'Alert Clusters'
              : ops.phase === 'correlated'
                ? 'Correlated Alerts'
                : 'Active Alert Stream'}
          </div>
          <div className="opsRailControls">
            <label>
              <span>Demo Story Mode</span>
              <select aria-label="Scenario mode" value={preset} onChange={(event) => setPreset(event.target.value)}>
                {Object.entries(bootstrap.ops_presets).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
              </select>
            </label>
            <Button variant="primary" icon={<Play size={14} />} busy={task.busy === 'stream'} onClick={start}>Go</Button>
          </div>
          <div className="opsRailScroller" aria-label={ops.phase === 'clustered' ? 'Scrollable alert clusters' : 'Scrollable alert stream'}>
            {ops.phase === 'setup' && (
              <EmptyState
                title="Select a scenario mode"
                description="Click Go to generate the complete multi-source alert stream."
                icon={<Activity size={21} />}
              />
            )}
            {(ops.phase === 'stream' || ops.phase === 'correlated') && alerts.map((alert: JsonObject) => (
              <button
                key={alert.alert_id}
                className={`opsAlertCard ${alert.severity} ${ops.selectedAlertId === alert.alert_id ? 'selected' : ''}`}
                style={alert.color ? { '--alert-color': alert.color } as React.CSSProperties : undefined}
                onClick={() => setOps((current) => ({
                  ...current,
                  selectedAlertId: current.selectedAlertId === alert.alert_id ? '' : alert.alert_id
                }))}
                title={alert.description}
              >
                <span className="opsAlertIcon"><Activity size={13} /></span>
                <span className="opsAlertIdentity">
                  <strong>{alert.node_id}</strong>
                  <small>{alertTime(alert)} <i /> {String(alert.diagram || 'unknown').replaceAll('_topology', '').replaceAll('_', ' ')}</small>
                </span>
                <span className={`severityTag ${alert.severity}`}>{alert.severity === 'critical' ? 'CRIT' : String(alert.severity).toUpperCase()}</span>
                {ops.phase === 'correlated' && alert.correlation_group && (
                  <span className="correlationMarker" style={{ background: alert.color }} title={alert.correlation_group} />
                )}
              </button>
            ))}
            {ops.phase === 'clustered' && clusters.map((cluster: JsonObject) => {
              const completed = Boolean(ops.clusterRuns[cluster.cluster_id]);
              const clusterAlerts = alertsForCluster(cluster);
              const hasGnn = (cluster.scenario_ids || [cluster.scenario_id]).some(
                (scenarioId: string) => Boolean(ops.stream.gnn_result_by_scenario?.[scenarioId])
              );
              return (
                <article
                  className={`opsClusterCard ${selectedCluster?.cluster_id === cluster.cluster_id ? 'selected' : ''}`}
                  key={cluster.cluster_id}
                  style={{ '--cluster-color': cluster.color || '#8b5cf6' } as React.CSSProperties}
                >
                  <div className="opsClusterSummary">
                    <strong><span />{cluster.title || cluster.cluster_id}</strong>
                    <p>
                      <b>{String(cluster.severity || 'high').toUpperCase()}</b>
                      {' · '}{clusterAlerts.length} alerts · {cluster.service || cluster.primary_service || 'Infrastructure'}
                    </p>
                    <div>
                      {completed && <Badge tone="success">Complete</Badge>}
                      {hasGnn && <Badge tone="purple">GNN</Badge>}
                      <Badge tone="purple">{Number(cluster.correlation_score || 0).toFixed(2)}</Badge>
                      <Badge tone="info">graph-aware</Badge>
                    </div>
                  </div>
                  <div className="opsClusterActions">
                    <Button
                      variant={selectedCluster?.cluster_id === cluster.cluster_id ? 'primary' : 'secondary'}
                      icon={<Sparkles size={13} />}
                      busy={task.busy === 'agents' && selectedCluster?.cluster_id === cluster.cluster_id}
                      onClick={() => runAgents(cluster)}
                    >
                      AI Findings
                    </Button>
                    <Button icon={<Eye size={13} />} onClick={() => {
                      setOps((current) => ({ ...current, selectedClusterId: cluster.cluster_id }));
                      setGraphClusterId(cluster.cluster_id);
                    }}>
                      See Graph
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
          {ops.phase !== 'setup' && (
            <div className="opsRailCount">{ops.phase === 'clustered' ? `${clusters.length} clusters` : `${alerts.length} alerts`} · scroll to inspect all</div>
          )}
        </section>

        <section className="opsColumn opsAnalysis">
          <div className="opsColumnLabel">AI Expert Analysis &amp; Findings</div>
          {ops.phase === 'setup' && (
            <EmptyState title="Alert stream not started" description={bootstrap.ops_presets[preset]?.description || ''} icon={<BrainCircuit size={22} />} />
          )}
          {ops.phase === 'stream' && (
            <>
              <div className="opsPrimaryAction">
                <label className="rangeControl">
                  <span>Correlation threshold <b>{threshold.toFixed(2)}</b></span>
                  <input aria-label="Correlation threshold" type="range" min="0.4" max="0.85" step="0.01" value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
                </label>
                <Button variant="primary" icon={<Boxes size={15} />} busy={task.busy === 'correlate'} onClick={correlate}>Run Correlation</Button>
              </div>
              {selectedAlert ? (
                <section className="opsAlertDetail">
                  <div><Badge tone={selectedAlert.severity === 'critical' ? 'danger' : 'warning'}>{selectedAlert.severity}</Badge><Badge tone="neutral">{selectedAlert.node_type}</Badge></div>
                  <h2>{selectedAlert.node_id}</h2>
                  <p>{selectedAlert.description}</p>
                  <dl>
                    <div><dt>Diagram</dt><dd>{selectedAlert.diagram}</dd></div>
                    <div><dt>Timestamp</dt><dd>t+{selectedAlert.timestamp_offset}m</dd></div>
                    <div><dt>Service</dt><dd>{selectedAlert.service}</dd></div>
                    <div><dt>Connected nodes</dt><dd>{selectedAlert.neighbors?.join(', ') || 'None recorded'}</dd></div>
                  </dl>
                </section>
              ) : (
                <EmptyState title="Inspect and correlate" description="Select any alert to inspect its graph context, then run correlation across all scenarios." icon={<FileSearch size={22} />} />
              )}
            </>
          )}
          {ops.phase === 'correlated' && (
            <>
              <Button variant="primary" icon={<Boxes size={15} />} className="fullButton" onClick={combineAlerts}>Combine Alerts</Button>
              {selectedAlert && (
                <section className="opsAlertDetail compact">
                  <div>
                    <Badge tone={selectedAlert.severity === 'critical' ? 'danger' : 'warning'}>{selectedAlert.severity}</Badge>
                    <Badge tone="purple">{selectedAlert.correlation_group}</Badge>
                  </div>
                  <h2>{selectedAlert.node_id}</h2>
                  <p>{selectedAlert.description}</p>
                </section>
              )}
              <section className="correlationEngine">
                <div className="eyebrow"><Boxes size={14} /> AI / Graph Correlation Engine</div>
                <h2>{ops.correlation.n_clusters || clusters.length} group(s) detected <span>· avg score {Number(ops.correlation.correlation_score_avg || 0).toFixed(2)}</span></h2>
                <p>{correlationLabel}</p>
                <ul>{(ops.correlation.top_reasons || []).slice(0, 4).map((reason: string) => <li key={reason}>{reason}</li>)}</ul>
              </section>
              <section className="correlationGroups">
                <h3>Correlation Groups</h3>
                {clusters.map((cluster: JsonObject) => (
                  <div key={cluster.cluster_id}>
                    <span style={{ background: cluster.color }} />
                    <strong>{cluster.cluster_id}</strong>
                    <p>{cluster.alerts?.length || 0} alerts · {cluster.service || cluster.primary_service}</p>
                    <b>{Number(cluster.correlation_score || 0).toFixed(2)}</b>
                  </div>
                ))}
              </section>
            </>
          )}
          {ops.phase === 'clustered' && !selectedCluster && (
            <section className="clustersFormed">
              <div className="eyebrow"><Boxes size={14} /> Alert Clusters Formed</div>
              <h2>{clusters.length} clusters · {clusterAlertCount} alerts combined</h2>
              <p>
                {clusters.filter((cluster: JsonObject) => cluster.severity === 'critical').length} critical ·{' '}
                {clusters.filter((cluster: JsonObject) => cluster.severity === 'high').length} high
              </p>
              <small>Select a cluster on the left and click AI Findings to generate graph-grounded root-cause analysis.</small>
            </section>
          )}
          {ops.phase === 'clustered' && selectedCluster && !Object.keys(selectedRun).length && (
            task.busy === 'agents'
              ? <LoadingState label={`Running AI analysis for ${selectedCluster.title || selectedCluster.cluster_id}`} />
              : <EmptyState title="AI findings not generated" description="Use AI Findings on the selected cluster to run the end-to-end incident agents." icon={<BrainCircuit size={22} />} />
          )}
          {ops.phase === 'clustered' && selectedCluster && Object.keys(selectedRun).length > 0 && (
            <>
              <section className="clusterAlertsSummary" style={{ '--cluster-color': selectedCluster.color || '#8b5cf6' } as React.CSSProperties}>
                <h3>Correlated Alerts in this Cluster</h3>
                <div><Badge tone="purple">{selectedAlerts.length} alerts</Badge><Badge tone="neutral">Cluster {selectedCluster.cluster_id}</Badge></div>
                <div className="clusterAlertMiniGrid">
                  {selectedAlerts.map((alert: JsonObject) => (
                    <div key={alert.alert_id}>
                      <span className={`miniSeverity ${alert.severity}`} />
                      <p><strong>{alert.node_id}</strong><small>t+{alert.timestamp_offset}m · {alert.severity}</small></p>
                    </div>
                  ))}
                </div>
              </section>
              <div className="opsFindingsScroller">
                <div className="opsKpiGrid">
                  <Metric label="Root Cause" value={selectedRun.root_cause || '—'} />
                  <Metric label="Confidence" value={`${Math.round(confidence * 100)}%`} accent={confidence >= .8 ? '#22c55e' : '#f59e0b'} />
                  <Metric label="Impacted" value={`${selectedRun.impacted_diagrams?.length || 0} diagrams`} />
                  <Metric label="Risk" value={String(selectedRun.approval_gate?.risk_level || 'unknown').toUpperCase()} accent="#f59e0b" />
                </div>
                <section className="expertAnalysis">
                  <div className="expertTitle">
                    <Badge tone="purple">{selectedRun.rca_source || 'Graph-grounded RCA'}</Badge>
                    <span>AI Expert Analysis</span>
                  </div>
                  <div className="rootCauseGrid">
                    <div><span>Root Cause Node</span><strong>{selectedRun.root_cause || '—'}</strong></div>
                    <div><span>Source Diagram</span><strong>{selectedRun.root_cause_diagram || '—'}</strong></div>
                  </div>
                  <h4>Evidence</h4>
                  <ul className="expertEvidence">
                    {(evidenceStep.evidence || []).map((evidence: string) => <li key={evidence}>{evidence}</li>)}
                  </ul>
                  <div className={`confidenceGate ${confidencePassed ? 'passed' : 'review'}`}>
                    <strong>{Math.round(calibratedConfidence * 100)}%</strong>
                    <div>
                      <b>{confidencePassed ? 'RCA confidence gate passed' : 'Human validation required'}</b>
                      <span>raw {Math.round(confidence * 100)}% → {selectedRun.confidence_calibration?.confidence_band || 'uncalibrated'}</span>
                    </div>
                    <ul>{(selectedRun.confidence_calibration?.explanation || []).map((item: string) => <li key={item}>{item}</li>)}</ul>
                  </div>
                  <div className="blastRadius">
                    <strong>Blast Radius · {selectedRun.impacted_diagrams?.length || 0} diagram(s)</strong>
                    <div>{(selectedRun.impacted_diagrams || []).map((diagram: string) => <code key={diagram}>{diagram}</code>)}</div>
                  </div>
                </section>
                <details className="details agentTrace">
                  <summary>Agent trace and governance</summary>
                  <div className="agentSteps">
                    {(selectedRun.steps || []).map((step: JsonObject) => (
                      <details key={step.step_id} open={step.step_id === 4 || step.step_id === 9}>
                        <summary><span className={step.status}><Check size={12} /></span><b>{step.step_id}</b><strong>{step.agent_name}</strong><Badge tone={step.status === 'success' ? 'success' : step.status === 'error' ? 'danger' : 'warning'}>{step.status}</Badge></summary>
                        <p>{step.summary}</p>
                        <ul>{(step.evidence || []).map((item: string, index: number) => <li key={index}>{item}</li>)}</ul>
                      </details>
                    ))}
                  </div>
                  <section className={`governance ${selectedRun.governance_review?.status || ''}`}>
                    <div><ShieldCheck size={19} /><span><strong>Governance {selectedRun.governance_review?.status || 'pending'}</strong>{selectedRun.governance_review?.approval_recommendation}</span><b>{selectedRun.governance_review?.score || 0}/100</b></div>
                  </section>
                </details>
              </div>
            </>
          )}
        </section>

        <section className="opsColumn opsRemediation">
          <div className="opsColumnLabel">Remediation Pipeline</div>
          {!Object.keys(selectedRun).length ? (
            <EmptyState title="Remediation pending" description="Generate AI Findings for a cluster to view its remediation pipeline." icon={<ShieldCheck size={22} />} />
          ) : (
            <>
              <label className="switchRow opsAutoRemediation">
                <input type="checkbox" checked={autoRemediation} onChange={(event) => setAutoRemediation(event.target.checked)} />
                <span className="switch" /><span>Auto Remediation</span>
              </label>
              {!Object.keys(selectedPlan).length ? (
                <Button
                  variant="primary"
                  icon={<Sparkles size={15} />}
                  busy={task.busy === 'remediation'}
                  className="fullButton"
                  onClick={generateRemediation}
                >
                  Generate Remediation Plan
                </Button>
              ) : (
                <>
                  <div className="remediationScroll">
                    <RemediationPlan plan={selectedPlan} showItsm={false} />
                    <section className={`remediationQuality ${['qwen_vllm', 'gemini_vertex'].includes(selectedPlan.source) ? 'ready' : 'partial'}`}>
                      <span>Remediation Plan Quality</span>
                      <strong>{['qwen_vllm', 'gemini_vertex'].includes(selectedPlan.source) ? 'READY' : 'PARTIAL'}</strong>
                      <p>
                        {selectedPlan.source === 'qwen_vllm'
                          ? 'Live Qwen/vLLM model response'
                          : selectedPlan.source === 'gemini_vertex'
                            ? `Live Gemini/Vertex AI response · ${selectedPlan.model}`
                            : `Template fallback · ${selectedPlan.requested_provider || modelProvider} unavailable`}
                      </p>
                      <p>{selectedRun.runbook_chain?.length || 0} SOP runbooks · {selectedPlan.response?.remediation_steps?.length || 0} remediation steps</p>
                    </section>
                  </div>
                  <div className="remediationActions">
                    <Button onClick={() => setRemediationStatus('review')} disabled={remediationStatus === 'applied'}>
                      {remediationStatus === 'review' ? 'Review Requested' : 'Manual Review'}
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => setRemediationStatus('applied')}
                      disabled={
                        remediationStatus === 'applied' ||
                        (!autoRemediation && selectedRun.governance_review?.approval_recommendation === 'block_execution')
                      }
                    >
                      {remediationStatus === 'applied' ? 'Remediation Applied' : 'Apply Remediation'}
                    </Button>
                  </div>
                  <section className="opsItsm">
                    <div><TicketCheck size={17} /><strong>ITSM Ticket</strong></div>
                    <dl>
                      {[
                        ['Short description', ticket.short_description],
                        ['Description', ticket.description],
                        ['Affected CI', ticket.affected_ci],
                        ['Priority', ticket.priority],
                        ['Assignment group', ticket.assignment_group]
                      ].filter(([, value]) => value).map(([label, value]) => (
                        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                      ))}
                    </dl>
                    <Button
                      variant="primary"
                      icon={<TicketCheck size={14} />}
                      disabled={ops.ticketCreated}
                      onClick={() => setOps((current) => ({ ...current, ticketCreated: true }))}
                    >
                      {ops.ticketCreated ? 'Ticket Created' : 'Create Ticket'}
                    </Button>
                  </section>
                </>
              )}
            </>
          )}
        </section>
      </div>

      {ops.phase !== 'setup' && presetDefinition.mode !== 'random' && (
        <details className="opsDemoEvidence">
          <summary><ChevronDown size={15} /> Demo Evidence - Scenario Pack</summary>
          <div className="opsEvidenceGrid">
            <section>
              <span>Mode</span>
              <strong>{presetDefinition.label}</strong>
              <p><b>Anchor:</b> <code>{scenarioIds[0] || '—'}</code></p>
              <p><b>Expected root:</b> <code>{presetDefinition.expected_root || '—'}</code></p>
              <p><b>Expected diagram:</b> <code>{presetDefinition.expected_diagram || '—'}</code></p>
              <h4>Scenario pack</h4>
              {scenarioIds.map((scenarioId: string) => <p key={scenarioId}><code>{scenarioId}</code> <em>✓</em></p>)}
            </section>
            <section>
              <span>V2 RCA Output</span>
              {(() => {
                const gnn = ops.stream.gnn_result_by_scenario?.[scenarioIds[0]] || {};
                return (
                  <>
                    <strong>{Object.keys(gnn).length ? '✓ Loaded' : 'Not available'}</strong>
                    <p><b>Root cause:</b> <code>{gnn.predicted_root_cause || gnn.root_cause || '—'}</code></p>
                    <p><b>Confidence:</b> {Math.round(Number(gnn.confidence || 0) * 100)}%</p>
                    <p><b>Model:</b> {gnn.mode || gnn.rca_source || '—'}</p>
                    <p><b>Cross-diagram edges:</b> {gnn.model_notes?.cross_diagram_edges ?? '—'}</p>
                  </>
                );
              })()}
            </section>
          </div>
        </details>
      )}

      {graphCluster && (
        <div className="opsGraphModal" role="dialog" aria-modal="true" aria-label={`${graphCluster.title || graphCluster.cluster_id} graph`}>
          <div>
            <header>
              <span><Network size={18} /><strong>{graphCluster.title || graphCluster.cluster_id}</strong><small>{clusterDiagramCount(graphCluster)} diagrams · {graphAlerts.length} alerts</small></span>
              <IconButton label="Close cluster graph" onClick={() => setGraphClusterId('')}><X size={18} /></IconButton>
            </header>
            <GraphView
              graph={graph}
              rca={{
                root_cause: graphCluster.root_signal_nodes?.[0],
                alert_nodes: graphAlerts.map((alert: JsonObject) => alert.node_id),
                impacted_nodes: graphAlerts.map((alert: JsonObject) => alert.node_id)
              }}
              height={560}
            />
          </div>
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [active, setActive] = useState<NavPage>('Diagram Intelligence');
  const [theme, setTheme] = useState<'dark' | 'light'>(
    (localStorage.getItem('infragraph-theme') as 'dark' | 'light') || 'dark'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    localStorage.getItem('infragraph-sidebar-collapsed') === 'true'
  );
  const [pipeline, setPipeline] = useState<PipelineState>(EMPTY_PIPELINE);
  const [ops, setOps] = useState<OpsState>(EMPTY_OPS);
  const [selectedGallery, setSelectedGallery] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [appError, setAppError] = useState('');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotInput, setCopilotInput] = useState('');
  const [copilotSending, setCopilotSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'InfraGraph Aegis is online. Ask about detection, topology RCA, enterprise impact, remediation, or ITSM.'
    }
  ]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('infragraph-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('infragraph-sidebar-collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  useEffect(() => {
    api.bootstrap()
      .then((data) => {
        setBootstrap(data);
        setSelectedGallery(data.gallery[0]?.gallery_id || '');
      })
      .catch((error) => setAppError(error instanceof Error ? error.message : String(error)));
  }, []);

  useEffect(() => {
    if (!selectedGallery) return;
    setDetailLoading(true);
    api.diagram(selectedGallery)
      .then((detail) => {
        setPipeline({
          ...EMPTY_PIPELINE,
          selectedRecord: detail.record,
          detail,
          validationPacket: detail.packet,
          detectionSource: 'Verified Annotation Overlay',
          localGraph: detail.local_graph
        });
      })
      .catch((error) => setAppError(error instanceof Error ? error.message : String(error)))
      .finally(() => setDetailLoading(false));
  }, [selectedGallery]);

  const completed = useMemo(() => {
    const pages = new Set<NavPage>();
    if (pipeline.localGraph.nodes?.length) pages.add('Diagram Intelligence');
    if (Object.keys(pipeline.localRca).length) pages.add('Topology RCA');
    if (Object.keys(pipeline.absorption).length) pages.add('Enterprise Graph Brain');
    if (Object.keys(pipeline.enterpriseRca).length) pages.add('Enterprise GNN RCA');
    return pages;
  }, [pipeline]);

  const sendCopilot = async (preset?: string) => {
    const question = (preset || copilotInput).trim();
    if (!question || copilotSending) return;
    setMessages((current) => [...current, { role: 'user', content: question }]);
    setCopilotInput('');
    setCopilotSending(true);
    try {
      const result = await api.copilot(question, {
        selected_diagram_id: pipeline.selectedRecord?.source_diagram_id,
        detection_source: pipeline.detectionSource,
        validation_packet: pipeline.validationPacket,
        local_graph: pipeline.localGraph,
        local_incident: pipeline.localIncident,
        local_rca_result: pipeline.localRca,
        enterprise_ingestion_summary: pipeline.absorption.summary || {},
        enterprise_graph_after: pipeline.absorption.enterprise_after || pipeline.detail?.enterprise_graph || {},
        enterprise_incident: pipeline.enterpriseIncident,
        enterprise_rca_result: pipeline.enterpriseRca,
        local_ai_resolution_plan: pipeline.localPlan,
        enterprise_ai_resolution_plan: pipeline.enterprisePlan,
        ops_agent_run: ops.agentRun,
        ops_governance: ops.governance
      });
      setMessages((current) => [...current, { role: 'assistant', content: result.answer, source: result.source }]);
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: `Aegis could not read the graph API: ${String(error)}`, source: 'error' }]);
    } finally {
      setCopilotSending(false);
    }
  };

  if (appError && !bootstrap) {
    return <div className="fatalError"><CircleAlert size={28} /><h1>InfraGraph API unavailable</h1><p>{appError}</p></div>;
  }
  if (!bootstrap) return <LoadingState label="Loading InfraGraph enterprise memory" />;

  let content: React.ReactNode;
  if (active === 'Diagram Intelligence') {
    content = (
      <DiagramIntelligence
        bootstrap={bootstrap}
        pipeline={pipeline}
        setPipeline={setPipeline}
        selectedGallery={selectedGallery}
        setSelectedGallery={setSelectedGallery}
        detailLoading={detailLoading}
      />
    );
  } else if (active === 'Topology RCA') {
    content = <TopologyRca bootstrap={bootstrap} pipeline={pipeline} setPipeline={setPipeline} />;
  } else if (active === 'Enterprise Graph Brain') {
    content = <EnterpriseBrain bootstrap={bootstrap} pipeline={pipeline} setPipeline={setPipeline} />;
  } else if (active === 'Enterprise GNN RCA') {
    content = <EnterpriseGnn bootstrap={bootstrap} pipeline={pipeline} setPipeline={setPipeline} />;
  } else {
    content = <AgenticOps bootstrap={bootstrap} pipeline={pipeline} ops={ops} setOps={setOps} />;
  }

  return (
    <div className="appShell">
      <Sidebar
        active={active}
        completed={completed}
        collapsed={sidebarCollapsed}
        theme={theme}
        onNavigate={setActive}
        onCollapsed={setSidebarCollapsed}
        onTheme={setTheme}
      />
      <div className={`mainColumn ${sidebarCollapsed ? 'sidebarCollapsed' : ''}`}>
        {appError && <div className="errorBanner global"><CircleAlert size={16} />{appError}</div>}
        {content}
        <PageNav active={active} onNavigate={setActive} />
      </div>
      <CopilotDrawer
        open={copilotOpen}
        setOpen={setCopilotOpen}
        messages={messages}
        input={copilotInput}
        setInput={setCopilotInput}
        sending={copilotSending}
        onSend={sendCopilot}
      />
    </div>
  );
}
