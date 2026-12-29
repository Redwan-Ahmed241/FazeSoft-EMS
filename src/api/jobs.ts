// Jobs API (staff) — matches app/api/v1/routers/portal_router.py.
import { apiClient } from "../utils/apiClient";

export interface JobPayload {
  expected?: Record<string, unknown>;
  title?: string;
  department?: string;
  location?: string;
  employment_type?: string;
  salary_range?: string;
  description?: string;
  requirements?: string;
  platforms?: string[];
  status?: "Active" | "Archived";
}

export const jobsApi = {
  list: () => apiClient.get("/jobs"),
  create: (data: JobPayload) => apiClient.post("/jobs", data),
  update: (id: number, data: JobPayload) => apiClient.patch(`/jobs/${id}`, data),
  delete: (id: number) => apiClient.delete(`/jobs/${id}`),
};
