export class ApiError extends Error {
  constructor(message, status, errors) { super(message); this.status = status; this.errors = errors }
}

const OFFLINE = 'No se pudo conectar con el servidor de Jarusa. Revisa tu conexión e inténtalo de nuevo.'

export async function api(method, path, { user, body, retry = true } = {}) {
  let res
  try {
    res = await fetch('/api' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(user ? { 'x-user-email': user } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(OFFLINE, 0)
  }
  if (res.status === 401 && user && retry) {
    await api('POST', '/session', { body: { email: user }, retry: false })
    return api(method, path, { user, body, retry: false })
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.error || (data?.errors ? 'Revisa los campos marcados' : res.status >= 500 && !data ? OFFLINE : `Error del servidor (${res.status})`), res.status, data?.errors)
  return data
}
