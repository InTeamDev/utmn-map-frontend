import { session } from './session'

const reply = (status: number, body: unknown = {}) => ({ ok: status < 400, status, json: async () => body }) as Response

const NEXT = { access_token: 'new', refresh_token: 'refresh2' }
const isRefresh = (url: string) => /refresh$/.test(url)

let fetchMock: jest.Mock

beforeEach(() => {
  fetchMock = jest.fn()
  global.fetch = fetchMock
})

const open = () => session.open({ access_token: 'old', refresh_token: 'refresh' })

/** Сервер, который принимает только новый токен. */
const expiredTokenServer = async (url: string, init: RequestInit) => {
  if (isRefresh(url)) return reply(200, NEXT)
  return reply((init.headers as Record<string, string>).Authorization === 'Bearer new' ? 200 : 401)
}

it('без входа запрос не отправляется', async () => {
  await expect(session.fetch('/admin')).rejects.toMatchObject({ status: 401 })
  expect(fetchMock).not.toHaveBeenCalled()
})

it('параллельные запросы обновляют просроченный токен один раз', async () => {
  open()
  fetchMock.mockImplementation(expiredTokenServer)
  const responses = await Promise.all([session.fetch('/a'), session.fetch('/b')])
  expect(responses.map((response) => response.status)).toEqual([200, 200])
  expect(fetchMock.mock.calls.filter(([url]) => isRefresh(url))).toHaveLength(1)
  expect(localStorage.getItem('refresh_token')).toBe('refresh2')
})

it('если токен обновить нельзя, сессия закрывается', async () => {
  open()
  fetchMock.mockResolvedValue(reply(401))
  await expect(session.fetch('/a')).rejects.toMatchObject({ status: 401 })
  expect(session.isActive()).toBe(false)
})

it('сбой сервера при обновлении не разлогинивает', async () => {
  open()
  fetchMock.mockImplementation(async (url: string) => reply(isRefresh(url) ? 500 : 401))
  await expect(session.fetch('/a')).rejects.toMatchObject({ status: 500 })
  expect(session.isActive()).toBe(true)
})
