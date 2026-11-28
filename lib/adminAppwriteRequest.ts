export class AdminAppwriteHttpError extends Error {
  constructor(public code: number, public type: string) {
    super("Appwrite rejected an admin authentication request");
    this.name = "AdminAppwriteHttpError";
  }
}

export async function adminAppwriteRequest<T>(
  endpoint: string,
  projectId: string,
  path: string,
  auth: { key: string } | { session: string },
  method = "GET",
  body?: Record<string, string>,
): Promise<T> {
  const response = await fetch(`${endpoint}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Appwrite-Project": projectId,
      ...("key" in auth ? { "X-Appwrite-Key": auth.key } : { "X-Appwrite-Session": auth.session }),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const type = typeof data?.type === "string" && /^[a-z0-9_]{1,100}$/i.test(data.type) ? data.type : "unexpected_response";
    throw new AdminAppwriteHttpError(response.status, type);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function adminAuthFailureDetails(error: unknown) {
  const failure = error as { name?: unknown; code?: unknown; type?: unknown; cause?: { code?: unknown } } | null;
  const safe = (value: unknown) => typeof value === "string" && /^[a-z0-9_]{1,100}$/i.test(value) ? value : undefined;
  return {
    name: safe(failure?.name),
    code: typeof failure?.code === "number" ? failure.code : safe(failure?.code),
    type: safe(failure?.type),
    causeCode: safe(failure?.cause?.code),
  };
}
