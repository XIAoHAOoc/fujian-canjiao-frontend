export async function requestLocalApi(base: string, url: string, token: string | null, options: any = {}, unauthorized?: () => void) {
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort();
  if (options.signal?.aborted) cancel();
  else options.signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? (options.form || options.binary ? 120000 : 30000));
  try {
    const response = await fetch(`${base}/local-api${url}`, {
      method: options.method || 'GET', signal: controller.signal,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.body && !options.form ? { 'Content-Type': 'application/json' } : {}) },
      ...(options.form ? { body: options.form } : options.body ? { body: JSON.stringify(options.body) } : {})
    });
    if (!response.ok) {
      if (response.status === 401) unauthorized?.();
      const data = await response.json().catch(() => ({}));
      throw Object.assign(new Error(data.message || `请求失败（${response.status}），请刷新核对数据后重试`), { status: response.status, data });
    }
    return options.binary ? await response.blob() : await response.json();
  } catch (error: any) {
    if (timedOut) throw new Error('请求超时，请刷新核对结果后再操作');
    if (controller.signal.aborted) throw Object.assign(new Error('请求已取消'), { name: 'AbortError' });
    if (error instanceof TypeError) throw new Error('无法连接本地服务，请检查启动窗口后重试');
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', cancel);
  }
}
