// Career portal calls. The portal keeps its own token so that an applicant
// signing in on /career does not replace a staff session on /dashboard.
import { getApiBaseUrl } from "../utils/apiClient";

const PORTAL_TOKEN = "fazemate_portal_token";

export const portalToken = {
  get: () => localStorage.getItem(PORTAL_TOKEN),
  set: (token: string) => localStorage.setItem(PORTAL_TOKEN, token),
  clear: () => localStorage.removeItem(PORTAL_TOKEN),
};

export class PortalError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function portalRequest<T = any>(
  method: string,
  path: string,
  body?: unknown,
  token: string | null = portalToken.get()
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    const detail = await response.json().then((d) => d.detail).catch(() => null);
    throw new PortalError(
      typeof detail === "string" ? detail : "Something went wrong. Please try again.",
      response.status
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
