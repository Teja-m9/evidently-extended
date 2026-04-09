// =============================================================================
// Evidently Extended - React Query Hooks for Data Fetching
// =============================================================================

"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
  type UseQueryOptions,
  type UseMutationOptions,
  type QueryKey,
} from "@tanstack/react-query";

import {
  authApi,
  projectsApi,
  driftApi,
  llmApi,
  alertsApi,
  reportsApi,
  metricsApi,
  datasetsApi,
  dashboardApi,
  ApiClientError,
} from "@/lib/api";

import type {
  Alert,
  AlertRule,
  AuthTokens,
  CreateAlertRuleRequest,
  CreateProjectRequest,
  CreateReportRequest,
  DashboardStats,
  Dataset,
  DriftHistoryPoint,
  DriftResult,
  DriftSummary,
  LLMEvaluation,
  LLMEvaluationSummary,
  LoginRequest,
  MetricQuery,
  MetricSeries,
  PaginatedResponse,
  PaginationParams,
  Project,
  RegisterRequest,
  Report,
  UpdateProjectRequest,
  User,
} from "@/types";

// ── Query Key Factories ──────────────────────────────────────────────────────
// Structured query keys for cache management and invalidation

export const queryKeys = {
  // Auth
  auth: {
    all: ["auth"] as const,
    user: () => [...queryKeys.auth.all, "user"] as const,
  },

  // Dashboard
  dashboard: {
    all: ["dashboard"] as const,
    stats: () => [...queryKeys.dashboard.all, "stats"] as const,
    overview: () => [...queryKeys.dashboard.all, "overview"] as const,
  },

  // Projects
  projects: {
    all: ["projects"] as const,
    lists: () => [...queryKeys.projects.all, "list"] as const,
    list: (params?: Record<string, unknown>) =>
      [...queryKeys.projects.lists(), params] as const,
    details: () => [...queryKeys.projects.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.projects.details(), id] as const,
    stats: (id: string) => [...queryKeys.projects.detail(id), "stats"] as const,
  },

  // Drift
  drift: {
    all: (projectId: string) => ["drift", projectId] as const,
    summary: (projectId: string) =>
      [...queryKeys.drift.all(projectId), "summary"] as const,
    feature: (projectId: string, featureName: string) =>
      [...queryKeys.drift.all(projectId), "feature", featureName] as const,
    history: (projectId: string, featureName: string, params?: Record<string, unknown>) =>
      [...queryKeys.drift.feature(projectId, featureName), "history", params] as const,
    results: (projectId: string, params?: Record<string, unknown>) =>
      [...queryKeys.drift.all(projectId), "results", params] as const,
  },

  // LLM
  llm: {
    all: (projectId: string) => ["llm", projectId] as const,
    evaluations: (projectId: string, params?: Record<string, unknown>) =>
      [...queryKeys.llm.all(projectId), "evaluations", params] as const,
    evaluation: (projectId: string, evaluationId: string) =>
      [...queryKeys.llm.all(projectId), "evaluation", evaluationId] as const,
    summary: (projectId: string, params?: Record<string, unknown>) =>
      [...queryKeys.llm.all(projectId), "summary", params] as const,
  },

  // Alerts
  alerts: {
    all: ["alerts"] as const,
    lists: () => [...queryKeys.alerts.all, "list"] as const,
    list: (params?: Record<string, unknown>) =>
      [...queryKeys.alerts.lists(), params] as const,
    detail: (id: string) => [...queryKeys.alerts.all, "detail", id] as const,
    rules: (projectId: string) =>
      [...queryKeys.alerts.all, "rules", projectId] as const,
  },

  // Reports
  reports: {
    all: (projectId: string) => ["reports", projectId] as const,
    lists: (projectId: string) =>
      [...queryKeys.reports.all(projectId), "list"] as const,
    list: (projectId: string, params?: Record<string, unknown>) =>
      [...queryKeys.reports.lists(projectId), params] as const,
    detail: (projectId: string, reportId: string) =>
      [...queryKeys.reports.all(projectId), "detail", reportId] as const,
  },

  // Metrics
  metrics: {
    all: (projectId: string) => ["metrics", projectId] as const,
    query: (projectId: string, query: MetricQuery) =>
      [...queryKeys.metrics.all(projectId), "query", query] as const,
    latest: (projectId: string, metricNames: string[]) =>
      [...queryKeys.metrics.all(projectId), "latest", metricNames] as const,
    available: (projectId: string) =>
      [...queryKeys.metrics.all(projectId), "available"] as const,
  },

  // Datasets
  datasets: {
    all: (projectId: string) => ["datasets", projectId] as const,
    lists: (projectId: string) =>
      [...queryKeys.datasets.all(projectId), "list"] as const,
    list: (projectId: string, params?: Record<string, unknown>) =>
      [...queryKeys.datasets.lists(projectId), params] as const,
    detail: (projectId: string, datasetId: string) =>
      [...queryKeys.datasets.all(projectId), "detail", datasetId] as const,
  },
} as const;

// ── Shared Options ───────────────────────────────────────────────────────────

const defaultStaleTime = 30_000; // 30 seconds
const longStaleTime = 5 * 60_000; // 5 minutes

// ── Auth Hooks ───────────────────────────────────────────────────────────────

export function useCurrentUser(
  options?: Omit<UseQueryOptions<User, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<User, ApiClientError>({
    queryKey: queryKeys.auth.user(),
    queryFn: () => authApi.getCurrentUser(),
    staleTime: longStaleTime,
    retry: false,
    ...options,
  });
}

export function useLogin(
  options?: UseMutationOptions<AuthTokens, ApiClientError, LoginRequest>,
) {
  const queryClient = useQueryClient();
  return useMutation<AuthTokens, ApiClientError, LoginRequest>({
    mutationFn: (data) => authApi.login(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
    },
    ...options,
  });
}

export function useRegister(
  options?: UseMutationOptions<AuthTokens, ApiClientError, RegisterRequest>,
) {
  const queryClient = useQueryClient();
  return useMutation<AuthTokens, ApiClientError, RegisterRequest>({
    mutationFn: (data) => authApi.register(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
    },
    ...options,
  });
}

export function useLogout(
  options?: UseMutationOptions<void, ApiClientError, void>,
) {
  const queryClient = useQueryClient();
  return useMutation<void, ApiClientError, void>({
    mutationFn: () => authApi.logout(),
    onSuccess: () => {
      queryClient.clear();
    },
    ...options,
  });
}

// ── Dashboard Hooks ──────────────────────────────────────────────────────────

export function useDashboardStats(
  options?: Omit<UseQueryOptions<DashboardStats, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<DashboardStats, ApiClientError>({
    queryKey: queryKeys.dashboard.stats(),
    queryFn: () => dashboardApi.getStats(),
    staleTime: defaultStaleTime,
    refetchInterval: 60_000, // refresh every minute
    ...options,
  });
}

export function useDashboardOverview(
  options?: Omit<
    UseQueryOptions<
      {
        projects: Project[];
        recent_alerts: Alert[];
        recent_reports: Report[];
        drift_overview: Array<{ project_id: string; project_name: string; severity: string }>;
      },
      ApiClientError
    >,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery({
    queryKey: queryKeys.dashboard.overview(),
    queryFn: () => dashboardApi.getOverview(),
    staleTime: defaultStaleTime,
    ...options,
  });
}

// ── Project Hooks ────────────────────────────────────────────────────────────

export function useProjects(
  params?: PaginationParams & { search?: string; model_type?: string; is_active?: boolean },
  options?: Omit<
    UseQueryOptions<PaginatedResponse<Project>, ApiClientError>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery<PaginatedResponse<Project>, ApiClientError>({
    queryKey: queryKeys.projects.list(params as Record<string, unknown>),
    queryFn: () => projectsApi.list(params),
    staleTime: defaultStaleTime,
    ...options,
  });
}

export function useProject(
  projectId: string,
  options?: Omit<UseQueryOptions<Project, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<Project, ApiClientError>({
    queryKey: queryKeys.projects.detail(projectId),
    queryFn: () => projectsApi.get(projectId),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useProjectStats(
  projectId: string,
  options?: Omit<UseQueryOptions<DashboardStats, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<DashboardStats, ApiClientError>({
    queryKey: queryKeys.projects.stats(projectId),
    queryFn: () => projectsApi.getStats(projectId),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useCreateProject(
  options?: UseMutationOptions<Project, ApiClientError, CreateProjectRequest>,
) {
  const queryClient = useQueryClient();
  return useMutation<Project, ApiClientError, CreateProjectRequest>({
    mutationFn: (data) => projectsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
    ...options,
  });
}

export function useUpdateProject(
  projectId: string,
  options?: UseMutationOptions<Project, ApiClientError, UpdateProjectRequest>,
) {
  const queryClient = useQueryClient();
  return useMutation<Project, ApiClientError, UpdateProjectRequest>({
    mutationFn: (data) => projectsApi.update(projectId, data),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.projects.detail(projectId), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists() });
    },
    ...options,
  });
}

export function useDeleteProject(
  options?: UseMutationOptions<void, ApiClientError, string>,
) {
  const queryClient = useQueryClient();
  return useMutation<void, ApiClientError, string>({
    mutationFn: (projectId) => projectsApi.delete(projectId),
    onSuccess: (_data, projectId) => {
      queryClient.removeQueries({ queryKey: queryKeys.projects.detail(projectId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
    ...options,
  });
}

// ── Drift Hooks ──────────────────────────────────────────────────────────────

export function useDriftSummary(
  projectId: string,
  options?: Omit<UseQueryOptions<DriftSummary, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<DriftSummary, ApiClientError>({
    queryKey: queryKeys.drift.summary(projectId),
    queryFn: () => driftApi.getSummary(projectId),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useFeatureDrift(
  projectId: string,
  featureName: string,
  options?: Omit<UseQueryOptions<DriftResult, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<DriftResult, ApiClientError>({
    queryKey: queryKeys.drift.feature(projectId, featureName),
    queryFn: () => driftApi.getFeatureDrift(projectId, featureName),
    staleTime: defaultStaleTime,
    enabled: !!projectId && !!featureName,
    ...options,
  });
}

export function useDriftHistory(
  projectId: string,
  featureName: string,
  params?: { start_time?: string; end_time?: string; limit?: number },
  options?: Omit<UseQueryOptions<DriftHistoryPoint[], ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<DriftHistoryPoint[], ApiClientError>({
    queryKey: queryKeys.drift.history(projectId, featureName, params as Record<string, unknown>),
    queryFn: () => driftApi.getHistory(projectId, featureName, params),
    staleTime: defaultStaleTime,
    enabled: !!projectId && !!featureName,
    ...options,
  });
}

export function useDriftResults(
  projectId: string,
  params?: PaginationParams,
  options?: Omit<
    UseQueryOptions<PaginatedResponse<DriftResult>, ApiClientError>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery<PaginatedResponse<DriftResult>, ApiClientError>({
    queryKey: queryKeys.drift.results(projectId, params as Record<string, unknown>),
    queryFn: () => driftApi.listResults(projectId, params),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useComputeDrift(
  projectId: string,
  options?: UseMutationOptions<
    DriftSummary,
    ApiClientError,
    {
      reference_dataset_id: string;
      current_dataset_id: string;
      features?: string[];
      n_buckets?: number;
      method?: string;
    }
  >,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      reference_dataset_id: string;
      current_dataset_id: string;
      features?: string[];
      n_buckets?: number;
      method?: string;
    }) => driftApi.compute(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.drift.all(projectId),
      });
    },
    ...options,
  });
}

// ── LLM Evaluation Hooks ────────────────────────────────────────────────────

export function useLLMEvaluations(
  projectId: string,
  params?: PaginationParams & { metric_type?: string; model_name?: string },
  options?: Omit<
    UseQueryOptions<PaginatedResponse<LLMEvaluation>, ApiClientError>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery<PaginatedResponse<LLMEvaluation>, ApiClientError>({
    queryKey: queryKeys.llm.evaluations(projectId, params as Record<string, unknown>),
    queryFn: () => llmApi.listEvaluations(projectId, params),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useLLMEvaluation(
  projectId: string,
  evaluationId: string,
  options?: Omit<UseQueryOptions<LLMEvaluation, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<LLMEvaluation, ApiClientError>({
    queryKey: queryKeys.llm.evaluation(projectId, evaluationId),
    queryFn: () => llmApi.getEvaluation(projectId, evaluationId),
    staleTime: defaultStaleTime,
    enabled: !!projectId && !!evaluationId,
    ...options,
  });
}

export function useLLMSummary(
  projectId: string,
  params?: { start_time?: string; end_time?: string },
  options?: Omit<UseQueryOptions<LLMEvaluationSummary, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<LLMEvaluationSummary, ApiClientError>({
    queryKey: queryKeys.llm.summary(projectId, params as Record<string, unknown>),
    queryFn: () => llmApi.getSummary(projectId, params),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useRunLLMEvaluation(
  projectId: string,
  options?: UseMutationOptions<
    LLMEvaluation,
    ApiClientError,
    {
      prompt: string;
      response: string;
      model_name: string;
      metrics?: string[];
      reference_response?: string;
      context?: string;
    }
  >,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      prompt: string;
      response: string;
      model_name: string;
      metrics?: string[];
      reference_response?: string;
      context?: string;
    }) => llmApi.evaluate(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.llm.all(projectId) });
    },
    ...options,
  });
}

export function useBatchLLMEvaluation(
  projectId: string,
  options?: UseMutationOptions<
    { batch_id: string; total: number },
    ApiClientError,
    {
      evaluations: Array<{
        prompt: string;
        response: string;
        model_name: string;
        reference_response?: string;
        context?: string;
      }>;
      metrics?: string[];
    }
  >,
) {
  return useMutation({
    mutationFn: (data: {
      evaluations: Array<{
        prompt: string;
        response: string;
        model_name: string;
        reference_response?: string;
        context?: string;
      }>;
      metrics?: string[];
    }) => llmApi.batchEvaluate(projectId, data),
    ...options,
  });
}

// ── Alert Hooks ──────────────────────────────────────────────────────────────

export function useAlerts(
  params?: PaginationParams & {
    project_id?: string;
    severity?: string;
    status?: string;
  },
  options?: Omit<
    UseQueryOptions<PaginatedResponse<Alert>, ApiClientError>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery<PaginatedResponse<Alert>, ApiClientError>({
    queryKey: queryKeys.alerts.list(params as Record<string, unknown>),
    queryFn: () => alertsApi.list(params),
    staleTime: 15_000, // Alerts should refresh more frequently
    refetchInterval: 30_000,
    ...options,
  });
}

export function useAlert(
  alertId: string,
  options?: Omit<UseQueryOptions<Alert, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<Alert, ApiClientError>({
    queryKey: queryKeys.alerts.detail(alertId),
    queryFn: () => alertsApi.get(alertId),
    staleTime: 15_000,
    enabled: !!alertId,
    ...options,
  });
}

export function useAcknowledgeAlert(
  options?: UseMutationOptions<Alert, ApiClientError, string>,
) {
  const queryClient = useQueryClient();
  return useMutation<Alert, ApiClientError, string>({
    mutationFn: (alertId) => alertsApi.acknowledge(alertId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.alerts.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.alerts.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
    ...options,
  });
}

export function useResolveAlert(
  options?: UseMutationOptions<Alert, ApiClientError, string>,
) {
  const queryClient = useQueryClient();
  return useMutation<Alert, ApiClientError, string>({
    mutationFn: (alertId) => alertsApi.resolve(alertId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.alerts.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.alerts.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
    ...options,
  });
}

export function useSilenceAlert(
  options?: UseMutationOptions<
    Alert,
    ApiClientError,
    { alertId: string; duration_minutes: number }
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<
    Alert,
    ApiClientError,
    { alertId: string; duration_minutes: number }
  >({
    mutationFn: ({ alertId, duration_minutes }) =>
      alertsApi.silence(alertId, { duration_minutes }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.alerts.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.alerts.lists() });
    },
    ...options,
  });
}

export function useAlertRules(
  projectId: string,
  options?: Omit<UseQueryOptions<AlertRule[], ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<AlertRule[], ApiClientError>({
    queryKey: queryKeys.alerts.rules(projectId),
    queryFn: () => alertsApi.listRules(projectId),
    staleTime: longStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useCreateAlertRule(
  projectId: string,
  options?: UseMutationOptions<AlertRule, ApiClientError, CreateAlertRuleRequest>,
) {
  const queryClient = useQueryClient();
  return useMutation<AlertRule, ApiClientError, CreateAlertRuleRequest>({
    mutationFn: (data) => alertsApi.createRule(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.alerts.rules(projectId),
      });
    },
    ...options,
  });
}

export function useDeleteAlertRule(
  projectId: string,
  options?: UseMutationOptions<void, ApiClientError, string>,
) {
  const queryClient = useQueryClient();
  return useMutation<void, ApiClientError, string>({
    mutationFn: (ruleId) => alertsApi.deleteRule(projectId, ruleId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.alerts.rules(projectId),
      });
    },
    ...options,
  });
}

// ── Report Hooks ─────────────────────────────────────────────────────────────

export function useReports(
  projectId: string,
  params?: PaginationParams & { status?: string; report_type?: string },
  options?: Omit<
    UseQueryOptions<PaginatedResponse<Report>, ApiClientError>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery<PaginatedResponse<Report>, ApiClientError>({
    queryKey: queryKeys.reports.list(projectId, params as Record<string, unknown>),
    queryFn: () => reportsApi.list(projectId, params),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useReport(
  projectId: string,
  reportId: string,
  options?: Omit<UseQueryOptions<Report, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<Report, ApiClientError>({
    queryKey: queryKeys.reports.detail(projectId, reportId),
    queryFn: () => reportsApi.get(projectId, reportId),
    staleTime: defaultStaleTime,
    enabled: !!projectId && !!reportId,
    ...options,
  });
}

export function useCreateReport(
  projectId: string,
  options?: UseMutationOptions<Report, ApiClientError, CreateReportRequest>,
) {
  const queryClient = useQueryClient();
  return useMutation<Report, ApiClientError, CreateReportRequest>({
    mutationFn: (data) => reportsApi.create(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.reports.lists(projectId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
    ...options,
  });
}

export function useCancelReport(
  projectId: string,
  options?: UseMutationOptions<Report, ApiClientError, string>,
) {
  const queryClient = useQueryClient();
  return useMutation<Report, ApiClientError, string>({
    mutationFn: (reportId) => reportsApi.cancel(projectId, reportId),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        queryKeys.reports.detail(projectId, updated.id),
        updated,
      );
      queryClient.invalidateQueries({
        queryKey: queryKeys.reports.lists(projectId),
      });
    },
    ...options,
  });
}

// ── Metrics Hooks ────────────────────────────────────────────────────────────

export function useMetricsQuery(
  projectId: string,
  query: MetricQuery,
  options?: Omit<UseQueryOptions<MetricSeries[], ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<MetricSeries[], ApiClientError>({
    queryKey: queryKeys.metrics.query(projectId, query),
    queryFn: () => metricsApi.query(projectId, query),
    staleTime: defaultStaleTime,
    enabled: !!projectId && query.metric_names.length > 0,
    ...options,
  });
}

export function useLatestMetrics(
  projectId: string,
  metricNames: string[],
  options?: Omit<
    UseQueryOptions<Record<string, number>, ApiClientError>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery<Record<string, number>, ApiClientError>({
    queryKey: queryKeys.metrics.latest(projectId, metricNames),
    queryFn: () => metricsApi.getLatest(projectId, metricNames),
    staleTime: 15_000,
    refetchInterval: 30_000,
    enabled: !!projectId && metricNames.length > 0,
    ...options,
  });
}

export function useAvailableMetrics(
  projectId: string,
  options?: Omit<
    UseQueryOptions<
      Array<{ name: string; description: string; unit: string | null }>,
      ApiClientError
    >,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery({
    queryKey: queryKeys.metrics.available(projectId),
    queryFn: () => metricsApi.listAvailable(projectId),
    staleTime: longStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

// ── Dataset Hooks ────────────────────────────────────────────────────────────

export function useDatasets(
  projectId: string,
  params?: PaginationParams,
  options?: Omit<
    UseQueryOptions<PaginatedResponse<Dataset>, ApiClientError>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery<PaginatedResponse<Dataset>, ApiClientError>({
    queryKey: queryKeys.datasets.list(projectId, params as Record<string, unknown>),
    queryFn: () => datasetsApi.list(projectId, params),
    staleTime: defaultStaleTime,
    enabled: !!projectId,
    ...options,
  });
}

export function useDataset(
  projectId: string,
  datasetId: string,
  options?: Omit<UseQueryOptions<Dataset, ApiClientError>, "queryKey" | "queryFn">,
) {
  return useQuery<Dataset, ApiClientError>({
    queryKey: queryKeys.datasets.detail(projectId, datasetId),
    queryFn: () => datasetsApi.get(projectId, datasetId),
    staleTime: longStaleTime,
    enabled: !!projectId && !!datasetId,
    ...options,
  });
}

export function useUploadDataset(
  projectId: string,
  options?: UseMutationOptions<
    Dataset,
    ApiClientError,
    { file: File; metadata: { name: string; description?: string; tags?: string[] } }
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<
    Dataset,
    ApiClientError,
    { file: File; metadata: { name: string; description?: string; tags?: string[] } }
  >({
    mutationFn: ({ file, metadata }) =>
      datasetsApi.upload(projectId, file, metadata),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.datasets.lists(projectId),
      });
    },
    ...options,
  });
}

export function useDeleteDataset(
  projectId: string,
  options?: UseMutationOptions<void, ApiClientError, string>,
) {
  const queryClient = useQueryClient();
  return useMutation<void, ApiClientError, string>({
    mutationFn: (datasetId) => datasetsApi.delete(projectId, datasetId),
    onSuccess: (_data, datasetId) => {
      queryClient.removeQueries({
        queryKey: queryKeys.datasets.detail(projectId, datasetId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.datasets.lists(projectId),
      });
    },
    ...options,
  });
}

// ── Paginated / Infinite Query Hook ──────────────────────────────────────────

/**
 * Generic infinite query hook for any paginated endpoint.
 */
export function useInfinitePaginated<T>(
  queryKey: QueryKey,
  fetchFn: (page: number) => Promise<PaginatedResponse<T>>,
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useInfiniteQuery<PaginatedResponse<T>, ApiClientError>({
    queryKey,
    queryFn: ({ pageParam }) => fetchFn(pageParam as number),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.has_next ? lastPage.page + 1 : undefined,
    getPreviousPageParam: (firstPage) =>
      firstPage.has_previous ? firstPage.page - 1 : undefined,
    staleTime: options?.staleTime ?? defaultStaleTime,
    enabled: options?.enabled,
  });
}
