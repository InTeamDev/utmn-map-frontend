import { authApi } from '../auth.api'
import { AuthError, TokenPair } from '../interfaces/auth'

const ACCESS_KEY = 'access_token'
const REFRESH_KEY = 'refresh_token'
const listeners = new Set<() => void>()
let refreshing: Promise<TokenPair> | null = null

const unauthorized = (): AuthError => ({ message: 'HTTP error! status: 401', status: 401 })

function read(): TokenPair | null {
  const access_token = localStorage.getItem(ACCESS_KEY)
  const refresh_token = localStorage.getItem(REFRESH_KEY)
  return access_token && refresh_token ? { access_token, refresh_token } : null
}

function write(tokens: TokenPair | null) {
  if (tokens) {
    localStorage.setItem(ACCESS_KEY, tokens.access_token)
    localStorage.setItem(REFRESH_KEY, tokens.refresh_token)
  } else {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  }
  listeners.forEach((listener) => listener())
}

function refresh({ refresh_token }: TokenPair): Promise<TokenPair> {
  // Refresh-токен одноразовый, поэтому параллельные запросы ждут одно обновление
  if (!refreshing) {
    refreshing = authApi
      .refresh({ refresh_token })
      .then((next) => {
        write(next)
        return next
      })
      .catch((error) => {
        // Токен отклонён, нужен новый вход. Если сервер просто недоступен, сессию не трогаем
        if (error?.status === 400 || error?.status === 401) write(null)
        throw error
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

export const session = {
  isActive: () => read() !== null,

  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  open: (tokens: TokenPair) => write(tokens),

  async close(): Promise<void> {
    const tokens = read()
    write(null)
    // Локально сессия уже закрыта, ошибка сервера выйти не мешает
    if (tokens) await authApi.logout(tokens.access_token, tokens.refresh_token).catch(() => undefined)
  },

  /** fetch с токеном: если он просрочен, один раз обновляем его и повторяем запрос. */
  async fetch(url: string, init: RequestInit = {}): Promise<Response> {
    const tokens = read()
    if (!tokens) {
      write(null)
      throw unauthorized()
    }
    const send = ({ access_token }: TokenPair) =>
      fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${access_token}` } })

    const response = await send(tokens)
    if (response.status !== 401) return response
    // Пока ждали ответ, токен мог обновить другой запрос
    const current = read()
    if (current && current.access_token !== tokens.access_token) return send(current)
    return send(await refresh(tokens))
  },
}
