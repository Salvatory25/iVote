export async function extractEdgeFunctionError(
  error: unknown,
  data: unknown,
  fallback: string
): Promise<string> {
  const fromData = (data as { error?: { message?: string } } | null)?.error?.message;
  if (fromData) return fromData;

  if (error && typeof error === 'object') {
    const errObj = error as { message?: string; context?: Response };
    if (errObj.context && typeof errObj.context.json === 'function') {
      try {
        const body = (await errObj.context.clone().json()) as { error?: { message?: string }; message?: string };
        if (body?.error?.message) return body.error.message;
        if (body?.message) return body.message;
      } catch {
        // ignore JSON parse errors
      }
    }
    if (errObj.message && !errObj.message.includes('non-2xx status code')) {
      return errObj.message;
    }
  }

  return fallback;
}
