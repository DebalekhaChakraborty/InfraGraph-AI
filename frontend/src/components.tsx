import React, { useEffect, useMemo, useRef } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Database,
  Expand,
  GitBranch,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Moon,
  Network as NetworkIcon,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  X
} from 'lucide-react';
import type { ChatMessage, JsonObject, NavPage } from './types';

export const NAV_PAGES: NavPage[] = [
  'Diagram Intelligence',
  'Topology RCA',
  'Enterprise Graph Brain',
  'Enterprise GNN RCA',
  'Agentic Ops Orchestrator'
];

export function Button({
  children,
  icon,
  variant = 'secondary',
  busy = false,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  busy?: boolean;
}) {
  return (
    <button className={`button ${variant} ${className}`} {...props} disabled={busy || props.disabled}>
      {busy ? <LoaderCircle className="spin" size={16} /> : icon}
      <span>{children}</span>
    </button>
  );
}

export function IconButton({
  label,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button className="iconButton" title={label} aria-label={label} {...props}>
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = 'info'
}: {
  children: React.ReactNode;
  tone?: 'info' | 'success' | 'warning' | 'danger' | 'neutral' | 'purple';
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function StatusDot({ ok, optional = false }: { ok: boolean; optional?: boolean }) {
  return <span className={`statusDot ${ok ? 'ok' : optional ? 'warn' : 'bad'}`} />;
}

export function Header({ title, description }: { title: string; description: string }) {
  return (
    <header className="workspaceHeader">
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}

export function Metric({
  label,
  value,
  accent
}: {
  label: string;
  value: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong style={accent ? { color: accent } : undefined}>{value}</strong>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon = <CircleAlert size={22} />
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="emptyState">
      <div>{icon}</div>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

export function LoadingState({ label = 'Loading graph evidence' }: { label?: string }) {
  return (
    <div className="loadingState">
      <LoaderCircle className="spin" size={20} />
      <span>{label}</span>
    </div>
  );
}

export function Sidebar({
  active,
  completed,
  collapsed,
  theme,
  onNavigate,
  onCollapsed,
  onTheme
}: {
  active: NavPage;
  completed: Set<NavPage>;
  collapsed: boolean;
  theme: 'dark' | 'light';
  onNavigate: (page: NavPage) => void;
  onCollapsed: (collapsed: boolean) => void;
  onTheme: (theme: 'dark' | 'light') => void;
}) {
  const navIcons: Record<NavPage, React.ReactNode> = {
    'Diagram Intelligence': <Search size={17} />,
    'Topology RCA': <NetworkIcon size={17} />,
    'Enterprise Graph Brain': <Database size={17} />,
    'Enterprise GNN RCA': <GitBranch size={17} />,
    'Agentic Ops Orchestrator': <Bot size={17} />
  };
  const navButton = (page: NavPage) => (
    <button
      key={page}
      className={`navItem ${active === page ? 'active' : ''}`}
      onClick={() => onNavigate(page)}
      aria-label={page}
      title={collapsed ? page : undefined}
    >
      <span className="navItemMain">
        <span className="navIcon">{navIcons[page]}</span>
        <span className="navText">{page}</span>
      </span>
      {completed.has(page) && <span className="completeMark"><Check size={13} /></span>}
    </button>
  );
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <button
        className="sidebarToggle"
        onClick={() => onCollapsed(!collapsed)}
        aria-label={collapsed ? 'Expand navigation panel' : 'Minimize navigation panel'}
        title={collapsed ? 'Expand navigation panel' : 'Minimize navigation panel'}
      >
        {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
      </button>
      <div className="brand">
        <div className="brandMark"><ShieldCheck size={18} /></div>
        <div className="brandCopy">
          <div className="brandTitle">InfraGraph Dashboard</div>
          <div className="brandSub">Operational Graph Workbench</div>
        </div>
      </div>
      <div className="sideLabel">Navigate Pipeline Progress</div>
      <nav className="navList">
        {NAV_PAGES.slice(0, 4).map(navButton)}
      </nav>
      <div className="sidebarDivider" />
      <div className="sideLabel purple">InfraGraph AI Enterprise Experience</div>
      {navButton(NAV_PAGES[4])}
      <div className="sidebarBottom">
        <div className="sideLabel">Appearance</div>
        <label className="switchRow" title={collapsed ? `${theme === 'light' ? 'Disable' : 'Enable'} light mode` : undefined}>
          <input
            type="checkbox"
            checked={theme === 'light'}
            onChange={(event) => onTheme(event.target.checked ? 'light' : 'dark')}
          />
          <span className="switch" />
          <span className="themeIcon">{theme === 'light' ? <Sun size={15} /> : <Moon size={15} />}</span>
          <span className="themeText">Light mode</span>
        </label>
      </div>
    </aside>
  );
}

export function PageNav({
  active,
  onNavigate
}: {
  active: NavPage;
  onNavigate: (page: NavPage) => void;
}) {
  const index = NAV_PAGES.indexOf(active);
  if (active === 'Agentic Ops Orchestrator') return null;
  return (
    <div className="pageNav">
      <div>
        {index > 0 && (
          <Button
            icon={<ChevronLeft size={16} />}
            onClick={() => onNavigate(NAV_PAGES[index - 1])}
          >
            {NAV_PAGES[index - 1]}
          </Button>
        )}
      </div>
      <div>
        {index < NAV_PAGES.length - 1 && (
          <Button
            className="nextButton"
            onClick={() => onNavigate(NAV_PAGES[index + 1])}
          >
            {NAV_PAGES[index + 1]}
            <ChevronRight size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}

function graphColor(type: string) {
  const normalized = type.toLowerCase();
  if (normalized.includes('firewall')) return '#ef4444';
  if (normalized.includes('router') || normalized.includes('wan')) return '#0ea5e9';
  if (normalized.includes('switch')) return '#6366f1';
  if (normalized.includes('database')) return '#a855f7';
  if (normalized.includes('load')) return '#f59e0b';
  if (normalized.includes('service')) return '#10b981';
  return '#64748b';
}

export function GraphView({
  graph,
  rca,
  currentNode,
  height = 470
}: {
  graph: JsonObject;
  rca?: JsonObject;
  currentNode?: string;
  height?: number;
}) {
  const host = useRef<HTMLDivElement | null>(null);
  const network = useRef<any>(null);
  const root = rca?.root_cause || '';
  const alertNodes = useMemo(() => new Set<string>(rca?.alert_nodes || []), [rca]);
  const impactedNodes = useMemo(() => new Set<string>(rca?.impacted_nodes || []), [rca]);
  const path = useMemo(() => new Set<string>(rca?.impact_path || []), [rca]);

  useEffect(() => {
    if (!host.current) return;
    let cancelled = false;
    const render = async () => {
      const { DataSet, Network } = await import('vis-network/standalone');
      if (cancelled || !host.current) return;
      const sourceNodes = graph?.nodes || [];
      const sourceEdges = graph?.edges || [];
      const nodes = new DataSet(
        sourceNodes.map((node: any) => {
          const id = String(node.id || node.node_id || '');
          const isRoot = id === root;
          const isCurrent = id === currentNode;
          const color = isRoot
            ? '#ef4444'
            : isCurrent
              ? '#22d3ee'
              : alertNodes.has(id)
                ? '#f59e0b'
                : impactedNodes.has(id)
                  ? '#eab308'
                  : graphColor(String(node.type || node.node_type || ''));
          return {
            id,
            label: String(node.node_id || id),
            title: [
              `Node: ${id}`,
              `Type: ${node.type || node.node_type || 'unknown'}`,
              `Diagram: ${node.diagram_id || node.diagram || 'local'}`,
              node.is_shared_entity ? 'Shared entity' : ''
            ].filter(Boolean).join('\n'),
            color: {
              background: color,
              border: isCurrent ? '#ecfeff' : node.is_shared_entity ? '#22d3ee' : '#0f172a',
              highlight: { background: color, border: '#ffffff' }
            },
            borderWidth: isCurrent || node.is_shared_entity ? 3 : 1,
            shape: isRoot ? 'diamond' : 'dot',
            size: isRoot || isCurrent ? 19 : 14,
            font: { color: '#e2e8f0', size: 11, face: 'Inter' }
          };
        })
      );
      const edges = new DataSet(
        sourceEdges.map((edge: any, index: number) => {
          const source = String(edge.source || edge.from || '');
          const target = String(edge.target || edge.to || '');
          const inPath = path.has(source) && path.has(target);
          const isCrossDiagram = edge.edge_scope === 'cross_diagram';
          return {
            id: edge.id || `edge-${index}`,
            from: source,
            to: target,
            label: edge.label || edge.relationship || '',
            title: edge.relationship || edge.label || 'connected_to',
            arrows: edge.directed === false ? '' : 'to',
            color: { color: inPath ? '#22d3ee' : isCrossDiagram ? '#a855f7' : '#475569', opacity: inPath || isCrossDiagram ? 1 : 0.66 },
            width: inPath ? 3 : isCrossDiagram ? 1.7 : 1,
            font: { color: '#94a3b8', size: 8, strokeWidth: 0 },
            smooth: { type: 'dynamic' }
          };
        })
      );
      network.current?.destroy();
      network.current = new Network(host.current, { nodes, edges }, {
        autoResize: true,
        physics: {
          stabilization: { iterations: 180 },
          barnesHut: { gravitationalConstant: -4200, springLength: 120, springConstant: 0.035 }
        },
        interaction: { hover: true, navigationButtons: true, keyboard: true },
        nodes: { shadow: true },
        edges: { selectionWidth: 2 }
      });
    };
    void render();
    return () => {
      cancelled = true;
      network.current?.destroy();
      network.current = null;
    };
  }, [graph, root, alertNodes, impactedNodes, path, currentNode]);

  if (!graph?.nodes?.length) {
    return <EmptyState title="Graph unavailable" description="No topology nodes are loaded." />;
  }
  return <div className="graphView" ref={host} style={{ height }} />;
}

export function DataTable({
  rows,
  columns,
  empty = 'No evidence rows'
}: {
  rows: any[];
  columns?: string[];
  empty?: string;
}) {
  const selectedColumns = columns || Object.keys(rows?.[0] || {}).slice(0, 8);
  if (!rows?.length) return <div className="tableEmpty">{empty}</div>;
  return (
    <div className="tableWrap">
      <table>
        <thead>
          <tr>{selectedColumns.map((column) => <th key={column}>{column.replaceAll('_', ' ')}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={row.id || row.node_id || row.node || row.event_id || rowIndex}>
              {selectedColumns.map((column) => (
                <td key={column} title={typeof row[column] === 'object' ? JSON.stringify(row[column]) : String(row[column] ?? '')}>
                  {typeof row[column] === 'object'
                    ? JSON.stringify(row[column])
                    : String(row[column] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Timeline({ events }: { events: JsonObject[] }) {
  if (!events?.length) return <div className="tableEmpty">No alert events</div>;
  return (
    <div className="timelineList">
      {events.map((event, index) => (
        <div className={`timelineEvent ${String(event.severity || '').toLowerCase()}`} key={event.event_id || index}>
          <div className="timelineRail"><span>{index + 1}</span></div>
          <div>
            <div className="timelineTop">
              <code>{event.node || event.node_id}</code>
              <Badge tone={String(event.severity).toLowerCase() === 'critical' ? 'danger' : 'warning'}>
                {event.severity || 'high'}
              </Badge>
              <span>{event.time_label || `T+${event.time_offset_min ?? event.timestamp_offset ?? index}m`}</span>
            </div>
            <strong>{event.alert_type || event.title || 'Infrastructure alert'}</strong>
            <p>{event.message || event.description}</p>
            {(event.diagram_id || event.diagram) && (
              <small>{event.diagram_id || event.diagram} · {event.correlation_role || 'signal'}</small>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Traversal({
  path,
  step,
  setStep
}: {
  path: string[];
  step: number;
  setStep: (value: number) => void;
}) {
  if (!path?.length) return null;
  return (
    <section className="traversal">
      <div className="sectionHeading">
        <div>
          <span>Graph traversal</span>
          <strong>Step {step + 1} of {path.length}</strong>
        </div>
        <code>{path[step]}</code>
      </div>
      <input
        type="range"
        min={0}
        max={Math.max(path.length - 1, 0)}
        value={Math.min(step, path.length - 1)}
        onChange={(event) => setStep(Number(event.target.value))}
      />
      <div className="pathChips">
        {path.map((node, index) => (
          <React.Fragment key={`${node}-${index}`}>
            <span className={index < step ? 'visited' : index === step ? 'current' : ''}>{node}</span>
            {index < path.length - 1 && <ChevronRight size={13} />}
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}

export function ResolutionWorkspace({
  plan,
  runtime,
  scope,
  rcaSource,
  diagramId,
  scenarioId,
  rootCause,
  busy,
  onGenerate
}: {
  plan: JsonObject;
  runtime: JsonObject;
  scope: 'local' | 'enterprise';
  rcaSource: string;
  diagramId: string;
  scenarioId: string;
  rootCause: string;
  busy: boolean;
  onGenerate: () => void;
}) {
  const qwenAvailable = Boolean(runtime.qwen_available);
  const adapterAvailable = Boolean(runtime.adapter_available);
  const adapterLoaded = Boolean(runtime.adapter_loaded);
  const scopeLabel = scope === 'local' ? 'Topology (single-diagram)' : 'Enterprise (cross-diagram)';
  const planLabel = qwenAvailable
    ? `Generate ${scope === 'local' ? 'Topology' : 'Enterprise'} AI Resolution Plan`
    : `Generate ${scope === 'local' ? 'Topology' : 'Enterprise'} Template Resolution Plan`;

  return (
    <section className="resolutionWorkspace">
      <div className="resolutionTitle">AI Resolution Agent - {scope === 'local' ? 'Topology' : 'Enterprise'} Remediation</div>
      <div className="resolutionStatusGrid">
        <Metric label="RCA scope" value={scopeLabel} accent="#38bdf8" />
        <Metric label="RCA source" value={rcaSource || 'Graph-grounded RCA'} />
        <Metric label="Qwen / vLLM" value={qwenAvailable ? 'Available' : 'Unavailable'} accent={qwenAvailable ? '#34d399' : '#f87171'} />
        <Metric
          label="Fine-tuned adapter"
          value={adapterLoaded ? 'Loaded' : adapterAvailable ? 'Available, not served' : 'Not found'}
          accent={adapterLoaded ? '#34d399' : adapterAvailable ? '#fbbf24' : '#f87171'}
        />
      </div>

      {!qwenAvailable && (
        <div className="resolutionNotice">
          <CircleAlert size={17} />
          <span><strong>Qwen3 vLLM server is not reachable.</strong> Generating from deterministic template fallback. Start a local vLLM server and set <code>INFRAGRAPH_QWEN_BASE_URL</code> to enable model inference.</span>
        </div>
      )}
      {adapterAvailable && !adapterLoaded && (
        <p className="adapterNotice">
          SOP-grounded LoRA adapter found at <code>{runtime.adapter_path}</code>, but it is not currently served by vLLM. Set <code>INFRAGRAPH_LORA_ADAPTER_PATH</code> when starting the model runtime.
        </p>
      )}
      {!adapterAvailable && (
        <p className="adapterNotice">
          SOP-grounded LoRA adapter not detected. Train with <code>scripts/train_qwen_sop_lora.py</code> or set <code>INFRAGRAPH_LORA_ADAPTER_PATH</code>.
        </p>
      )}

      <Button variant="primary" busy={busy} className="fullButton resolutionButton" onClick={onGenerate}>
        {planLabel}
      </Button>
      <RemediationPlan plan={plan} />

      {Object.keys(plan || {}).length > 0 && (
        <div className="resolutionProofs">
          <details className="details">
            <summary>Qwen Runtime Proof</summary>
            <DataTable rows={[
              {
                qwen_base_url: runtime.qwen_base_url,
                qwen_model: runtime.qwen_model,
                vllm_status: qwenAvailable ? 'reachable' : 'unavailable',
                adapter_path: runtime.adapter_path || 'not found',
                adapter_status: runtime.adapter_status,
                response_source: plan.source,
                generated_at: plan._generated_at
              }
            ]} />
          </details>
          <details className="details">
            <summary>AI Pipeline Trace</summary>
            <DataTable rows={[
              {
                selected_diagram: diagramId || '—',
                selected_scenario: scenarioId || '—',
                rca_source: rcaSource || '—',
                root_cause: rootCause || '—',
                response_source: plan.source || '—',
                adapter_available: adapterAvailable ? 'yes' : 'no'
              }
            ]} />
          </details>
        </div>
      )}
    </section>
  );
}

export function RemediationPlan({
  plan,
  showItsm = true
}: {
  plan: JsonObject;
  showItsm?: boolean;
}) {
  const response = plan?.response || plan?.remediation || plan || {};
  const listSections = [
    ['Graph Evidence', response.evidence_from_graph, 'green'],
    ['Pre-checks', response.pre_checks?.length ? response.pre_checks : response.triage_steps, 'blue'],
    ['Validation Steps', response.validation_steps, 'cyan'],
    ['Remediation Steps', response.remediation_steps, 'amber'],
    ['Post-checks', response.post_checks, 'teal'],
    ['Do Not Execute If', response.do_not_execute_if, 'red'],
    ['Rollback / Safety', response.rollback_or_safety_notes, 'orange']
  ].filter(([, rows]) => Array.isArray(rows) && rows.length);
  if (!Object.keys(response).length) return null;
  const source = plan.source || response.source || 'template';
  const template = source === 'template' || source === 'template_fallback';
  const requestedProvider = plan.requested_provider || (plan.gemini_error ? 'gemini' : 'qwen');
  const evidenceIds = Array.isArray(response.evidence_ids_used)
    ? response.evidence_ids_used.join(', ') || 'none'
    : response.evidence_ids_used || 'none';
  return (
    <div className="remediation">
      {template && (
        <div className="templateNotice">
          Template output is deterministic and not AI-generated.
          {source === 'template_fallback'
            ? ` ${requestedProvider === 'gemini' ? 'Gemini/Vertex AI' : 'Qwen/vLLM'} returned an error; provider details are shown below.`
            : requestedProvider === 'gemini'
              ? ' Configure Vertex AI credentials to enable Gemini inference.'
              : ' Connect a vLLM server to enable Qwen3 AI inference.'}
        </div>
      )}
      {(plan.qwen_error || plan.gemini_error || plan.error) && (
        <div className="errorBanner"><CircleAlert size={16} />{plan.qwen_error || plan.gemini_error || plan.error}</div>
      )}
      <div className="remediationSource">
        <Badge tone={source === 'qwen_vllm' || source === 'gemini_vertex' ? 'success' : 'warning'}>
          {source === 'qwen_vllm'
            ? 'Live Qwen/vLLM response'
            : source === 'gemini_vertex'
              ? `Live Gemini/Vertex AI response · ${plan.model || 'Gemini'}`
            : 'Template/fallback response - deterministic, not model-generated'}
        </Badge>
      </div>
      <div className="remediationMetrics">
        <Metric label="Risk level" value={response.risk_level || 'unknown'} />
        <Metric label="Blast radius" value={response.blast_radius || 'unknown'} />
        <Metric label="Automation eligibility" value={response.automation_eligibility || 'unknown'} />
        <Metric label="Evidence IDs" value={evidenceIds} />
      </div>

      {response.executive_summary && (
        <section className="planSection green">
          <h4>Executive Summary</h4>
          <p>{response.executive_summary}</p>
        </section>
      )}
      {response.probable_root_cause && (
        <section className="planSection cyan">
          <h4>Probable Root Cause</h4>
          <p>{response.probable_root_cause}</p>
        </section>
      )}
      {listSections.map(([title, rows, tone]) => (
        <section className={`planSection ${tone}`} key={title as string}>
          <h4>{title as string}</h4>
          <ol>
            {(rows as string[]).map((row, index) => <li key={`${title}-${index}`}>{row}</li>)}
          </ol>
        </section>
      ))}
      {response.escalation_recommendation && (
        <section className="planSection purple">
          <h4>Escalation Recommendation</h4>
          <p>{response.escalation_recommendation}</p>
        </section>
      )}
      {(response.runbook_chain?.length > 0 || response.automation_plan) && (
        <section className="planSection purple">
          <h4>Runbooks &amp; Automation Plan ({response.runbook_chain?.length || 0})</h4>
          {(response.runbook_chain || []).map((runbook: JsonObject, index: number) => (
            <div className="runbookItem" key={runbook.runbook_id || index}>
              <strong>[{runbook.runbook_id || index + 1}] {runbook.title || 'Runbook'}</strong>
              <span>{runbook.domain || 'infrastructure'} · {runbook.execution_mode || 'manual'} · {runbook.approval_required === false ? 'no approval required' : 'approval required'}</span>
            </div>
          ))}
          {response.automation_plan && (
            <div className="automationSummary">
              <Badge tone={response.automation_plan.can_execute ? 'success' : 'warning'}>
                {response.automation_plan.can_execute ? 'Automation ready' : 'Manual execution required'}
              </Badge>
              <span>{response.automation_plan.execution_note}</span>
            </div>
          )}
        </section>
      )}
      {(response.audit_summary || response.confidence_notes) && (
        <details className="planAudit">
          <summary>Audit and confidence</summary>
          {response.audit_summary && <p><strong>Audit summary:</strong> {response.audit_summary}</p>}
          {response.confidence_notes && <p><strong>Confidence notes:</strong> {response.confidence_notes}</p>}
        </details>
      )}
      {showItsm && response.itsm_ticket_summary && (
        <section className="itsmDraft">
          <div><Database size={17} /><strong>ITSM Ticket Draft</strong></div>
          <DataTable rows={[response.itsm_ticket_summary]} />
        </section>
      )}
    </div>
  );
}

export function ReadinessPanel({ readiness }: { readiness: JsonObject }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="readiness">
      <button onClick={() => setOpen((value) => !value)}>
        <span><StatusDot ok={readiness.required_ready} /> System readiness</span>
        <span>{readiness.ready}/{readiness.total} <ChevronDown size={14} /></span>
      </button>
      {open && (
        <div>
          {(readiness.checks || []).map((check: JsonObject) => (
            <p key={check.label}>
              <StatusDot ok={check.ok} optional={check.optional} />
              <span>{check.label}</span>
              <small>{check.detail}</small>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function CopilotDrawer({
  open,
  setOpen,
  messages,
  input,
  setInput,
  sending,
  onSend
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  messages: ChatMessage[];
  input: string;
  setInput: (value: string) => void;
  sending: boolean;
  onSend: (question?: string) => void;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const quick = ['What is the root cause?', 'Show the impact path', 'Draft the ITSM ticket'];
  return (
    <>
      <button className="copilotFab" onClick={() => setOpen(!open)} title="InfraGraph Aegis">
        <Bot size={23} />
        <span>InfraGraph Aegis</span>
      </button>
      <aside className={`copilotDrawer ${open ? 'open' : ''} ${expanded ? 'expanded' : ''}`}>
        <header>
          <div>
            <h2><span className="livePulse" /> InfraGraph Aegis</h2>
            <p>Graph-grounded operations copilot</p>
          </div>
          <div>
            <IconButton label={expanded ? 'Restore drawer' : 'Expand drawer'} onClick={() => setExpanded(!expanded)}>
              {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </IconButton>
            <IconButton label="Close copilot" onClick={() => setOpen(false)}><X size={18} /></IconButton>
          </div>
        </header>
        <div className="quickPrompts">
          {quick.map((prompt) => <button key={prompt} onClick={() => onSend(prompt)}>{prompt}</button>)}
        </div>
        <div className="chatLog">
          {messages.map((message, index) => (
            <div className={`chatMessage ${message.role}`} key={index}>
              <div>{message.content}</div>
              {message.source && <small>{message.source}</small>}
            </div>
          ))}
          {sending && <div className="chatMessage assistant typing"><LoaderCircle className="spin" size={15} /> Reading graph evidence</div>}
        </div>
        <footer>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                onSend();
              }
            }}
            placeholder="Ask the enterprise graph"
          />
          <IconButton label="Send query" onClick={() => onSend()} disabled={sending || !input.trim()}>
            <Send size={18} />
          </IconButton>
        </footer>
      </aside>
    </>
  );
}
