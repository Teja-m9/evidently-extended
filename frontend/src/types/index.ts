// =============================================================================
// Evidently Extended - Core TypeScript Type Definitions
// =============================================================================

// ── Enums & Constants ────────────────────────────────────────────────────────

export enum DriftSeverity {
  NO_SHIFT = "no_shift",
  MODERATE = "moderate",
  SIGNIFICANT = "significant",
}

export enum AlertSeverity {
  INFO = "info",
  WARNING = "warning",
  CRITICAL = "critical",
}

export enum AlertStatus {
  ACTIVE = "active",
  ACKNOWLEDGED = "acknowledged",
  RESOLVED = "resolved",
  SILENCED = "silenced",
}

export enum ModelType {
  CLASSIFICATION = "classification",
  REGRESSION = "regression",
  RANKING = "ranking",
  LLM = "llm",
  EMBEDDINGS = "embeddings",
}

export enum ReportStatus {
  PENDING = "pending",
  RUNNING = "running",
  COMPLETED = "completed",
  FAILED = "failed",
}

export enum LLMMetricType {
  TOXICITY = "toxicity",
  RELEVANCE = "relevance",
  COHERENCE = "coherence",
  FAITHFULNESS = "faithfulness",
  HALLUCINATION = "hallucination",
  SENTIMENT = "sentiment",
  PII_DETECTION = "pii_detection",
  CUSTOM = "custom",
}

export enum WebSocketEventType {
  DRIFT_UPDATE = "drift_update",
  ALERT_TRIGGERED = "alert_triggered",
  REPORT_COMPLETED = "report_completed",
  METRIC_UPDATE = "metric_update",
  LLM_EVAL_COMPLETE = "llm_eval_complete",
  HEARTBEAT = "heartbeat",
  CONNECTION_STATUS = "connection_status",
}

export enum UserRole {
  ADMIN = "admin",
  EDITOR = "editor",
  VIEWER = "viewer",
}

// ── User & Auth ──────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatar_url: string | null;
  created_at: string;
  last_login: string | null;
  is_active: boolean;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

// ── Project ──────────────────────────────────────────────────────────────────

export interface Project {
  id: string;
  name: string;
  description: string;
  model_type: ModelType;
  created_at: string;
  updated_at: string;
  owner_id: string;
  tags: string[];
  is_active: boolean;
  last_report_at: string | null;
  drift_status: DriftSeverity;
  total_reports: number;
  total_alerts: number;
  settings: ProjectSettings;
}

export interface ProjectSettings {
  drift_threshold_moderate: number;
  drift_threshold_significant: number;
  monitoring_interval_seconds: number;
  auto_report_enabled: boolean;
  notification_channels: string[];
  retention_days: number;
}

export interface CreateProjectRequest {
  name: string;
  description: string;
  model_type: ModelType;
  tags?: string[];
  settings?: Partial<ProjectSettings>;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
  tags?: string[];
  is_active?: boolean;
  settings?: Partial<ProjectSettings>;
}

// ── Drift ────────────────────────────────────────────────────────────────────

export interface DriftResult {
  id: string;
  project_id: string;
  feature_name: string;
  psi_value: number;
  severity: DriftSeverity;
  bucket_psi: number[];
  bucket_edges: number[];
  reference_proportions: number[];
  actual_proportions: number[];
  computed_at: string;
  reference_data_range: DateRange;
  actual_data_range: DateRange;
  metadata: Record<string, unknown>;
}

export interface DriftSummary {
  project_id: string;
  total_features: number;
  features_no_shift: number;
  features_moderate: number;
  features_significant: number;
  overall_severity: DriftSeverity;
  computed_at: string;
  feature_results: DriftFeatureSummary[];
}

export interface DriftFeatureSummary {
  feature_name: string;
  psi_value: number;
  severity: DriftSeverity;
  trend: "increasing" | "decreasing" | "stable";
}

export interface DriftHistoryPoint {
  timestamp: string;
  psi_value: number;
  severity: DriftSeverity;
}

// ── LLM Evaluation ──────────────────────────────────────────────────────────

export interface LLMEvaluation {
  id: string;
  project_id: string;
  prompt: string;
  response: string;
  model_name: string;
  evaluated_at: string;
  scores: LLMEvaluationScore[];
  metadata: Record<string, unknown>;
  latency_ms: number;
  token_count: TokenCount;
  cost_usd: number | null;
}

export interface LLMEvaluationScore {
  metric_type: LLMMetricType;
  score: number;
  threshold: number;
  passed: boolean;
  details: string | null;
}

export interface LLMEvaluationSummary {
  project_id: string;
  total_evaluations: number;
  average_scores: Record<LLMMetricType, number>;
  pass_rates: Record<LLMMetricType, number>;
  average_latency_ms: number;
  total_cost_usd: number;
  evaluation_period: DateRange;
}

export interface TokenCount {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

// ── Alerts ───────────────────────────────────────────────────────────────────

export interface Alert {
  id: string;
  project_id: string;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  message: string;
  source: string;
  triggered_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  acknowledged_by: string | null;
  resolved_by: string | null;
  metadata: Record<string, unknown>;
  related_report_id: string | null;
}

export interface AlertRule {
  id: string;
  project_id: string;
  name: string;
  description: string;
  condition: AlertCondition;
  severity: AlertSeverity;
  is_active: boolean;
  notification_channels: string[];
  cooldown_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface AlertCondition {
  metric: string;
  operator: "gt" | "gte" | "lt" | "lte" | "eq" | "neq";
  threshold: number;
  window_minutes: number;
  consecutive_count: number;
}

export interface CreateAlertRuleRequest {
  name: string;
  description: string;
  condition: AlertCondition;
  severity: AlertSeverity;
  notification_channels?: string[];
  cooldown_minutes?: number;
}

// ── Reports ──────────────────────────────────────────────────────────────────

export interface Report {
  id: string;
  project_id: string;
  name: string;
  status: ReportStatus;
  report_type: string;
  created_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
  metrics: ReportMetric[];
  summary: string | null;
  error_message: string | null;
  triggered_by: string;
  metadata: Record<string, unknown>;
}

export interface ReportMetric {
  name: string;
  value: number;
  unit: string | null;
  status: "pass" | "fail" | "warn";
  threshold: number | null;
}

export interface CreateReportRequest {
  name: string;
  report_type: string;
  reference_data_id?: string;
  current_data_id?: string;
  parameters?: Record<string, unknown>;
}

// ── Metrics & Time Series ────────────────────────────────────────────────────

export interface MetricData {
  name: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
  unit: string | null;
}

export interface MetricSeries {
  name: string;
  data_points: MetricDataPoint[];
  aggregation: "avg" | "sum" | "min" | "max" | "count" | "p50" | "p95" | "p99";
  unit: string | null;
}

export interface MetricDataPoint {
  timestamp: string;
  value: number;
}

export interface MetricQuery {
  metric_names: string[];
  start_time: string;
  end_time: string;
  aggregation?: "avg" | "sum" | "min" | "max" | "count" | "p50" | "p95" | "p99";
  interval?: string;
  labels?: Record<string, string>;
}

// ── WebSocket ────────────────────────────────────────────────────────────────

export interface WebSocketMessage<T = unknown> {
  event: WebSocketEventType;
  data: T;
  timestamp: string;
  project_id?: string;
}

export interface DriftUpdatePayload {
  project_id: string;
  feature_name: string;
  psi_value: number;
  severity: DriftSeverity;
  computed_at: string;
}

export interface AlertTriggeredPayload {
  alert: Alert;
}

export interface MetricUpdatePayload {
  project_id: string;
  metrics: MetricData[];
}

export interface ReportCompletedPayload {
  report: Report;
}

export interface LLMEvalCompletePayload {
  evaluation: LLMEvaluation;
}

export interface HeartbeatPayload {
  server_time: string;
  connected_clients: number;
}

export interface ConnectionStatusPayload {
  status: "connected" | "disconnected" | "reconnecting";
  attempt?: number;
}

// ── Dashboard ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  total_projects: number;
  active_projects: number;
  total_reports_today: number;
  active_alerts: number;
  critical_alerts: number;
  drift_status_counts: Record<DriftSeverity, number>;
  recent_activity: ActivityItem[];
}

export interface ActivityItem {
  id: string;
  type: "report" | "alert" | "drift" | "evaluation";
  title: string;
  description: string;
  timestamp: string;
  project_id: string;
  project_name: string;
  severity?: AlertSeverity | DriftSeverity;
}

// ── Datasets ─────────────────────────────────────────────────────────────────

export interface Dataset {
  id: string;
  project_id: string;
  name: string;
  description: string;
  row_count: number;
  column_count: number;
  size_bytes: number;
  uploaded_at: string;
  schema: DatasetColumn[];
  tags: string[];
}

export interface DatasetColumn {
  name: string;
  dtype: string;
  nullable: boolean;
  unique_count: number;
  missing_count: number;
  stats: ColumnStats | null;
}

export interface ColumnStats {
  mean?: number;
  std?: number;
  min?: number;
  max?: number;
  median?: number;
  p25?: number;
  p75?: number;
  top_values?: Array<{ value: string; count: number }>;
}

// ── Generic / Utility ────────────────────────────────────────────────────────

export interface DateRange {
  start: string;
  end: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}

export interface PaginationParams {
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_order?: "asc" | "desc";
}

export interface ApiError {
  status: number;
  message: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface TimeRange {
  label: string;
  value: string;
  duration_hours: number;
}

export const TIME_RANGES: TimeRange[] = [
  { label: "1h", value: "1h", duration_hours: 1 },
  { label: "6h", value: "6h", duration_hours: 6 },
  { label: "24h", value: "24h", duration_hours: 24 },
  { label: "7d", value: "7d", duration_hours: 168 },
  { label: "30d", value: "30d", duration_hours: 720 },
  { label: "90d", value: "90d", duration_hours: 2160 },
];

// ── Navigation ───────────────────────────────────────────────────────────────

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  badge?: number;
  children?: NavItem[];
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}
