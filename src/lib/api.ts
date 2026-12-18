export interface ApiResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T;
  error?: string;
}

export async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { error: `Unexpected server response (${res.status}). Please try again.` };
  }
}

export async function apiFetchJson<T = Record<string, unknown>>(
  url: string,
  options?: RequestInit,
): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, options);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const isNetworkErr =
      !rawMsg ||
      rawMsg.toLowerCase().includes('failed to fetch') ||
      rawMsg.toLowerCase().includes('networkerror') ||
      rawMsg.toLowerCase().includes('load failed');
    return {
      ok: false,
      status: 0,
      data: {} as T,
      error: isNetworkErr
        ? 'Could not reach the VYBZ server right now. Please check your connection or try again in a few seconds.'
        : rawMsg,
    };
  }

  const parsed = await parseJsonSafe(res);
  const errMsg = typeof parsed.error === 'string' ? parsed.error : undefined;
  return {
    ok: res.ok,
    status: res.status,
    data: parsed as T,
    error: res.ok ? undefined : errMsg || `Request failed (${res.status}). Please try again.`,
  };
}
