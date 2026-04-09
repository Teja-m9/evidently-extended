// =============================================================================
// Evidently Extended - API Client
// =============================================================================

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
  ApiError,
} from "@/types";

// ── Configuration ────────────────────────────────────────────────────────────

const API_BASE_URL =
  typeof window !== "undefined"
    ? (process.env.NEXT_PUBLIC_API_URL ?? "")
    : (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000");

const API_PREFIX = "/api/v1";

// ── Token Storage ────────────────────────────────────────────────────────────

const TOKEN_KEY = "evidently_access_token";
const REFRESH_TOKEN_KEY = "evidently_refresh_token";

function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

function storeTokens(tokens: AuthTokens): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, tokens.access_token);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
}

function clearTokens(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

// ── Fetch Wrapper ────────────────────────────────────────────────────────────

interface FetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  requiresAuth?: boolean;
}

class ApiClientError extends Error {
  constructor(
    public status: number,
    message: string,
    public detail?: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiClientError";
  }

  toApiError(): ApiError {
    return {
      status: this.status,
      message: this.message,
      detail: this.detail,
      errors: this.errors,
    };
  }
}

let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(cb: (token: string) => void): void {
  refreshSubscribers.push(cb);
}

function onTokenRefreshed(newToken: string): void {
  refreshSubscribers.forEach((cb) => cb(newToken));
  refreshSubscribers = [];
}

async function refreshAccessToken(): Promise<string> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    clearTokens();
    throw new ApiClientError(401, "No refresh token available");
  }

  const response = await fetch(`${API_BASE_URL}${API_PREFIX}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });

  if (!response.ok) {
    clearTokens();
    throw new ApiClientError(401, "Token refresh failed");
  }

  const tokens: AuthTokens = await response.json();
  storeTokens(tokens);
  return tokens.access_token;
}

async function apiFetch<T>(
  endpoint: string,
  options: FetchOptions = {},
): Promise<T> {
  const {
    body,
    params,
    requiresAuth = true,
    headers: customHeaders,
    ...fetchOptions
  } = options;

  // Build URL with query parameters
  let url = `${API_BASE_URL}${API_PREFIX}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  // Build headers
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(customHeaders as Record<string, string>),
  };

  if (requiresAuth) {
    const token = getStoredToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  // Build request
  const config: RequestInit = {
    ...fetchOptions,
    headers,
  };

  if (body !== undefined) {
    config.body = JSON.stringify(body);
  }

  // Execute request
  let response = await fetch(url, config);

  // Handle 401 with token refresh
  if (response.status === 401 && requiresAuth) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const newToken = await refreshAccessToken();
        isRefreshing = false;
        onTokenRefreshed(newToken);
        headers["Authorization"] = `Bearer ${newToken}`;
        response = await fetch(url, { ...config, headers });
      } catch {
        isRefreshing = false;
        clearTokens();
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        throw new ApiClientError(401, "Authentication failed");
      }
    } else {
      // Wait for the token refresh to complete
      const newToken = await new Promise<string>((resolve) => {
        subscribeTokenRefresh(resolve);
      });
      headers["Authorization"] = `Bearer ${newToken}`;
      response = await fetch(url, { ...config, headers });
    }
  }

  // Handle error responses
  if (!response.ok) {
    let errorBody: { message?: string; detail?: string; errors?: Record<string, string[]> } = {};
    try {
      errorBody = await response.json();
    } catch {
      // Response body might not be JSON
    }
    throw new ApiClientError(
      response.status,
      errorBody.message ?? errorBody.detail ?? `Request failed with status ${response.status}`,
      errorBody.detail,
      errorBody.errors,
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// ── Auth Endpoints ───────────────────────────────────────────────────────────

export const authApi = {
  login: async (data: LoginRequest): Promise<AuthTokens> => {
    const tokens = await apiFetch<AuthTokens>("/auth/login", {
      method: "POST",
      body: data,
      requiresAuth: false,
    });
    storeTokens(tokens);
    return tokens;
  },

  register: async (data: RegisterRequest): Promise<AuthTokens> => {
    const tokens = await apiFetch<AuthTokens>("/auth/register", {
      method: "POST",
      body: data,
      requiresAuth: false,
    });
    storeTokens(tokens);
    return tokens;
  },

  logout: async (): Promise<void> => {
    try {
      await apiFetch<void>("/auth/logout", { method: "POST" });
    } finally {
      clearTokens();
    }
  },

  getCurrentUser: async (): Promise<User> => {
    return apiFetch<User>("/auth/me");
  },

  updateProfile: async (data: Partial<User>): Promise<User> => {
    return apiFetch<User>("/auth/me", { method: "PATCH", body: data });
  },

  isAuthenticated: (): boolean => {
    return getStoredToken() !== null;
  },
};

// ── Projects Endpoints ───────────────────────────────────────────────────────

export const projectsApi = {
  list: async (
    params?: PaginationParams & { search?: string; model_type?: string; is_active?: boolean },
  ): Promise<PaginatedResponse<Project>> => {
    return apiFetch<PaginatedResponse<Project>>("/projects", {
      params: params as Record<string, string | number | boolean | undefined>,
    });
  },

  get: async (projectId: string): Promise<Project> => {
    return apiFetch<Project>(`/projects/${projectId}`);
  },

  create: async (data: CreateProjectRequest): Promise<Project> => {
    return apiFetch<Project>("/projects", { method: "POST", body: data });
  },

  update: async (
    projectId: string,
    data: UpdateProjectRequest,
  ): Promise<Project> => {
    return apiFetch<Project>(`/projects/${projectId}`, {
      method: "PATCH",
      body: data,
    });
  },

  delete: async (projectId: string): Promise<void> => {
    return apiFetch<void>(`/projects/${projectId}`, { method: "DELETE" });
  },

  getStats: async (projectId: string): Promise<DashboardStats> => {
    return apiFetch<DashboardStats>(`/projects/${projectId}/stats`);
  },
};

// ── Drift Endpoints ──────────────────────────────────────────────────────────

export const driftApi = {
  getSummary: async (projectId: string): Promise<DriftSummary> => {
    return apiFetch<DriftSummary>(`/projects/${projectId}/drift/summary`);
  },

  getFeatureDrift: async (
    projectId: string,
    featureName: string,
  ): Promise<DriftResult> => {
    return apiFetch<DriftResult>(
      `/projects/${projectId}/drift/features/${encodeURIComponent(featureName)}`,
    );
  },

  getHistory: async (
    projectId: string,
    featureName: string,
    params?: { start_time?: string; end_time?: string; limit?: number },
  ): Promise<DriftHistoryPoint[]> => {
    return apiFetch<DriftHistoryPoint[]>(
      `/projects/${projectId}/drift/features/${encodeURIComponent(featureName)}/history`,
      { params: params as Record<string, string | number | boolean | undefined> },
    );
  },

  compute: async (
    projectId: string,
    data: {
      reference_dataset_id: string;
      current_dataset_id: string;
      features?: string[];
      n_buckets?: number;
      method?: string;
    },
  ): Promise<DriftSummary> => {
    return apiFetch<DriftSummary>(`/projects/${projectId}/drift/compute`, {
      method: "POST",
      body: data,
    });
  },

  listResults: async (
    projectId: string,
    params?: PaginationParams,
  ): Promise<PaginatedResponse<DriftResult>> => {
    return apiFetch<PaginatedResponse<DriftResult>>(
      `/projects/${projectId}/drift/results`,
      { params: params as Record<string, string | number | boolean | undefined> },
    );
  },
};

// ── LLM Evaluation Endpoints ────────────────────────────────────────────────

export const llmApi = {
  listEvaluations: async (
    projectId: string,
    params?: PaginationParams & { metric_type?: string; model_name?: string },
  ): Promise<PaginatedResponse<LLMEvaluation>> => {
    return apiFetch<PaginatedResponse<LLMEvaluation>>(
      `/projects/${projectId}/llm/evaluations`,
      { params: params as Record<string, string | number | boolean | undefined> },
    );
  },

  getEvaluation: async (
    projectId: string,
    evaluationId: string,
  ): Promise<LLMEvaluation> => {
    return apiFetch<LLMEvaluation>(
      `/projects/${projectId}/llm/evaluations/${evaluationId}`,
    );
  },

  getSummary: async (
    projectId: string,
    params?: { start_time?: string; end_time?: string },
  ): Promise<LLMEvaluationSummary> => {
    return apiFetch<LLMEvaluationSummary>(
      `/projects/${projectId}/llm/summary`,
      { params: params as Record<string, string | number | boolean | undefined> },
    );
  },

  evaluate: async (
    projectId: string,
    data: {
      prompt: string;
      response: string;
      model_name: string;
      metrics?: string[];
      reference_response?: string;
      context?: string;
    },
  ): Promise<LLMEvaluation> => {
    return apiFetch<LLMEvaluation>(
      `/projects/${projectId}/llm/evaluate`,
      { method: "POST", body: data },
    );
  },

  batchEvaluate: async (
    projectId: string,
    data: {
      evaluations: Array<{
        prompt: string;
        response: string;
        model_name: string;
        reference_response?: string;
        context?: string;
      }>;
      metrics?: string[];
    },
  ): Promise<{ batch_id: string; total: number }> => {
    return apiFetch<{ batch_id: string; total: number }>(
      `/projects/${projectId}/llm/evaluate/batch`,
      { method: "POST", body: data },
    );
  },
};

// ── Alerts Endpoints ─────────────────────────────────────────────────────────

export const alertsApi = {
  list: async (
    params?: PaginationParams & {
      project_id?: string;
      severity?: string;
      status?: string;
    },
  ): Promise<PaginatedResponse<Alert>> => {
    return apiFetch<PaginatedResponse<Alert>>("/alerts", {
      params: params as Record<string, string | number | boolean | undefined>,
    });
  },

  get: async (alertId: string): Promise<Alert> => {
    return apiFetch<Alert>(`/alerts/${alertId}`);
  },

  acknowledge: async (alertId: string): Promise<Alert> => {
    return apiFetch<Alert>(`/alerts/${alertId}/acknowledge`, {
      method: "POST",
    });
  },

  resolve: async (alertId: string): Promise<Alert> => {
    return apiFetch<Alert>(`/alerts/${alertId}/resolve`, { method: "POST" });
  },

  silence: async (
    alertId: string,
    data: { duration_minutes: number },
  ): Promise<Alert> => {
    return apiFetch<Alert>(`/alerts/${alertId}/silence`, {
      method: "POST",
      body: data,
    });
  },

  // Alert Rules
  listRules: async (
    projectId: string,
  ): Promise<AlertRule[]> => {
    return apiFetch<AlertRule[]>(`/projects/${projectId}/alert-rules`);
  },

  createRule: async (
    projectId: string,
    data: CreateAlertRuleRequest,
  ): Promise<AlertRule> => {
    return apiFetch<AlertRule>(`/projects/${projectId}/alert-rules`, {
      method: "POST",
      body: data,
    });
  },

  updateRule: async (
    projectId: string,
    ruleId: string,
    data: Partial<CreateAlertRuleRequest>,
  ): Promise<AlertRule> => {
    return apiFetch<AlertRule>(
      `/projects/${projectId}/alert-rules/${ruleId}`,
      { method: "PATCH", body: data },
    );
  },

  deleteRule: async (projectId: string, ruleId: string): Promise<void> => {
    return apiFetch<void>(`/projects/${projectId}/alert-rules/${ruleId}`, {
      method: "DELETE",
    });
  },
};

// ── Reports Endpoints ────────────────────────────────────────────────────────

export const reportsApi = {
  list: async (
    projectId: string,
    params?: PaginationParams & { status?: string; report_type?: string },
  ): Promise<PaginatedResponse<Report>> => {
    return apiFetch<PaginatedResponse<Report>>(
      `/projects/${projectId}/reports`,
      { params: params as Record<string, string | number | boolean | undefined> },
    );
  },

  get: async (projectId: string, reportId: string): Promise<Report> => {
    return apiFetch<Report>(`/projects/${projectId}/reports/${reportId}`);
  },

  create: async (
    projectId: string,
    data: CreateReportRequest,
  ): Promise<Report> => {
    return apiFetch<Report>(`/projects/${projectId}/reports`, {
      method: "POST",
      body: data,
    });
  },

  cancel: async (projectId: string, reportId: string): Promise<Report> => {
    return apiFetch<Report>(
      `/projects/${projectId}/reports/${reportId}/cancel`,
      { method: "POST" },
    );
  },

  download: async (
    projectId: string,
    reportId: string,
    format: "json" | "html" | "pdf" = "json",
  ): Promise<Blob> => {
    const token = getStoredToken();
    const response = await fetch(
      `${API_BASE_URL}${API_PREFIX}/projects/${projectId}/reports/${reportId}/download?format=${format}`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      },
    );
    if (!response.ok) {
      throw new ApiClientError(response.status, "Download failed");
    }
    return response.blob();
  },
};

// ── Metrics Endpoints ────────────────────────────────────────────────────────

export const metricsApi = {
  query: async (
    projectId: string,
    data: MetricQuery,
  ): Promise<MetricSeries[]> => {
    return apiFetch<MetricSeries[]>(`/projects/${projectId}/metrics/query`, {
      method: "POST",
      body: data,
    });
  },

  getLatest: async (
    projectId: string,
    metricNames: string[],
  ): Promise<Record<string, number>> => {
    return apiFetch<Record<string, number>>(
      `/projects/${projectId}/metrics/latest`,
      {
        params: { metrics: metricNames.join(",") },
      },
    );
  },

  listAvailable: async (
    projectId: string,
  ): Promise<Array<{ name: string; description: string; unit: string | null }>> => {
    return apiFetch<Array<{ name: string; description: string; unit: string | null }>>(
      `/projects/${projectId}/metrics`,
    );
  },
};

// ── Datasets Endpoints ───────────────────────────────────────────────────────

export const datasetsApi = {
  list: async (
    projectId: string,
    params?: PaginationParams,
  ): Promise<PaginatedResponse<Dataset>> => {
    return apiFetch<PaginatedResponse<Dataset>>(
      `/projects/${projectId}/datasets`,
      { params: params as Record<string, string | number | boolean | undefined> },
    );
  },

  get: async (projectId: string, datasetId: string): Promise<Dataset> => {
    return apiFetch<Dataset>(
      `/projects/${projectId}/datasets/${datasetId}`,
    );
  },

  upload: async (
    projectId: string,
    file: File,
    metadata: { name: string; description?: string; tags?: string[] },
  ): Promise<Dataset> => {
    const token = getStoredToken();
    const formData = new FormData();
    formData.append("file", file);
    formData.append("metadata", JSON.stringify(metadata));

    const response = await fetch(
      `${API_BASE_URL}${API_PREFIX}/projects/${projectId}/datasets/upload`,
      {
        method: "POST",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: formData,
      },
    );

    if (!response.ok) {
      let errorBody: { message?: string; detail?: string } = {};
      try {
        errorBody = await response.json();
      } catch {
        // ignore parse errors
      }
      throw new ApiClientError(
        response.status,
        errorBody.message ?? errorBody.detail ?? "Upload failed",
      );
    }

    return response.json();
  },

  delete: async (projectId: string, datasetId: string): Promise<void> => {
    return apiFetch<void>(
      `/projects/${projectId}/datasets/${datasetId}`,
      { method: "DELETE" },
    );
  },
};

// ── Dashboard Endpoints ──────────────────────────────────────────────────────

export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    return apiFetch<DashboardStats>("/dashboard/stats");
  },

  getOverview: async (): Promise<{
    projects: Project[];
    recent_alerts: Alert[];
    recent_reports: Report[];
    drift_overview: Array<{ project_id: string; project_name: string; severity: string }>;
  }> => {
    return apiFetch("/dashboard/overview");
  },
};

// ── Export for convenience ───────────────────────────────────────────────────

export {
  ApiClientError,
  apiFetch,
  getStoredToken,
  clearTokens,
  storeTokens,
  API_BASE_URL,
  API_PREFIX,
};
