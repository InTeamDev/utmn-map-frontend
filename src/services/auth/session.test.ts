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

describe('локальный токен разработчика', () => {
  const ENV = process.env
  afterEach(() => {
    process.env = ENV
  })

  const load = (env: Record<string, string>) => {
    process.env = { ...ENV, REACT_APP_DEV_ADMIN_TOKEN: 'dev', REACT_APP_ADMIN_API: 'http://localhost:8001', ...env }
    let loaded!: typeof session
    jest.isolateModules(() => {
      loaded = jest.requireActual('./session').session
    })
    return loaded
  }

  beforeEach(() => localStorage.clear())

  it('пускает без входа только в разработке и только с локальным adminapi', async () => {
    expect(load({ NODE_ENV: 'production' }).isActive()).toBe(false)
    expect(load({ NODE_ENV: 'development', REACT_APP_ADMIN_API: 'https://localhost.example.com' }).isActive()).toBe(
      false,
    )

    const dev = load({ NODE_ENV: 'development' })
    fetchMock.mockResolvedValue(reply(200))
    await dev.fetch('/a')
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer dev')
  })

  it('если его не приняли, отправляет на вход и не обращается к authapi', async () => {
    const dev = load({ NODE_ENV: 'development' })
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    fetchMock.mockResolvedValue(reply(401))
    await expect(dev.fetch('/a')).rejects.toMatchObject({ status: 401 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledWith(expect.stringContaining('npm run dev:token'))
    expect(dev.isActive()).toBe(false)
  })
})
