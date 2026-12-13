// Browser-side fetch helpers. They cope with error pages that aren't JSON
// (a 401 from the login, a 504 from the host) instead of crashing on res.json().

function readError(data: unknown): string | null {
  if (typeof data === "object" && data !== null && "error" in data) {
    const error = (data as { error: unknown }).error;
    if (typeof error === "string" && error) return error;
  }
  return null;
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();

  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // not JSON, handled below
  }

  const error = readError(data);
  if (!res.ok || error) {
    if (res.status === 401 && !url.startsWith("/api/login")) {
      // Not redirecting on purpose: that would throw away the post being edited.
      throw new Error("Your session has expired. Sign in again in a new tab (/login), then retry.");
    }
    if (res.status === 504) throw new Error("The server took too long to answer. Try again.");
    throw new Error(error || `Request failed (${res.status})`);
  }
  if (data === null) throw new Error("The server sent an empty answer.");
  return data as T;
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
  return requestJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
