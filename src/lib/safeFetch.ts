export async function fetchJsonSafe<T = any>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<{ res: Response; data: T }> {
  const res = await fetch(input, init);
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();

  if (!text) {
    if (!res.ok) {
      throw new Error(`Request failed (${res.status}). Please try again.`);
    }
    return { res, data: {} as T };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    const trimmed = text.trimStart();
    if (trimmed.startsWith('<') || contentType.includes('text/html')) {
      throw new Error(
        res.status >= 500
          ? 'Server connection was briefly interrupted. Please retry in a moment.'
          : 'Unexpected HTML response from server. Please refresh or retry.',
      );
    }
    throw new Error(`Unexpected response from server (${res.status}). Please retry.`);
  }

  return { res, data: parsed as T };
}
