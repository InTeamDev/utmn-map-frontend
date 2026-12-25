import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { building, connections, doorIds, findPlace, nodes, routes } from './__fixtures__/ulk05'

const BUILDING_PATH = `/building/${building.objects.building.id}`

const reply = (status: number, body: unknown = {}) =>
  ({ ok: status < 400, status, json: async () => JSON.parse(JSON.stringify(body)) }) as Response

type Handler = (body: any) => Response
let handlers: Record<string, Handler>
let requests: { path: string; body: any; headers: any }[]

const routeRequests = () => requests.filter((r) => r.path.endsWith('/route'))

beforeEach(() => {
  requests = []
  handlers = {
    '/route': ({ start_node_id, end_node_id }) => {
      const edges = routes[`${start_node_id}>${end_node_id}`]
      return edges ? reply(200, { edges }) : reply(500)
    },
    '/objects': () => reply(200, building),
    '/graph/nodes': () => reply(200, { nodes }),
    '/connections': () => reply(200, { connections }),
    '/api/buildings': () => reply(200, { buildings: [building.objects.building] }),
  }
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(String(url), 'http://localhost')
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    requests.push({ path: pathname, body, headers: init?.headers })
    const key = Object.keys(handlers).find((suffix) => pathname.endsWith(suffix))
    return key ? handlers[key](body) : reply(404)
  }) as typeof fetch
})

const open = (path: string) => {
  window.history.pushState({}, '', path)
  render(<App />)
}

const choose = async (field: string, query: string, option: RegExp) => {
  const input = await screen.findByRole('combobox', { name: field })
  userEvent.clear(input)
  userEvent.type(input, query)
  userEvent.click(within(screen.getByRole('listbox', { name: field })).getByRole('option', { name: option }))
}

describe('построение маршрута', () => {
  it('план открывается без входа, маршрут запрашивается между дверями и описывается по шагам', async () => {
    open(BUILDING_PATH)
    await choose('Откуда', '401', /^401\s*4 этаж$/)
    await choose('Куда', '115', /^115\s*1 этаж$/)

    expect(await screen.findByRole('button', { name: '401 4 этаж' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '115 1 этаж' })).toBeInTheDocument()
    expect(routeRequests()).toHaveLength(1)
    const { start_node_id, end_node_id } = routeRequests()[0].body
    expect(doorIds(findPlace('401', '4 этаж'))).toContain(start_node_id)
    expect(doorIds(findPlace('115', '1 этаж'))).toContain(end_node_id)

    // Показан этаж начала, а шаг переключает на свой этаж
    expect(screen.getByRole('button', { name: '4 этаж, на маршруте' })).toHaveAttribute('aria-pressed', 'true')
    userEvent.click(screen.getByRole('button', { name: '115 1 этаж' }))
    expect(screen.getByRole('button', { name: '1 этаж, на маршруте' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('кнопка «Поменять направление» строит обратный маршрут', async () => {
    open(BUILDING_PATH)
    await choose('Откуда', '401', /^401\s*4 этаж$/)
    await choose('Куда', '115', /^115\s*1 этаж$/)
    await screen.findByRole('button', { name: '401 4 этаж' })
    userEvent.click(screen.getByRole('button', { name: 'Поменять направление' }))
    expect(await screen.findByRole('button', { name: '115 1 этаж' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '401 4 этаж' })).toBeInTheDocument()
  })

  it('после ошибки сервера маршрут можно запросить повторно', async () => {
    const working = handlers['/route']
    handlers['/route'] = () => reply(500)
    open(BUILDING_PATH)
    await choose('Откуда', '115', /^115\s*1 этаж$/)
    await choose('Куда', '117', /^117\s*1 этаж$/)
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось построить маршрут')

    handlers['/route'] = working
    userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByRole('button', { name: '117 1 этаж' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('не рисует маршрут, если сервер вернул путь не к той двери', async () => {
    handlers['/route'] = () => reply(200, { edges: Object.values(routes)[0].slice(0, 1) })
    open(BUILDING_PATH)
    await choose('Откуда', '401', /^401\s*4 этаж$/)
    await choose('Куда', '115', /^115\s*1 этаж$/)
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось построить маршрут')
  })

  it('честно говорит, что для места маршруты не размечены', async () => {
    open(BUILDING_PATH)
    await choose('Откуда', '115', /^115\s*1 этаж$/)
    await choose('Куда', '118', /^118\s*2 этаж$/)
    expect(await screen.findByRole('alert')).toHaveTextContent('Для места «118» маршруты пока не размечены')
    expect(routeRequests()).toHaveLength(0)
  })
})

describe('поиск места', () => {
  it('управляется с клавиатуры', async () => {
    open(BUILDING_PATH)
    const input = await screen.findByRole('combobox', { name: 'Откуда' })
    userEvent.type(input, '115{enter}')
    expect(input).toHaveValue('115, 1 этаж')
    userEvent.type(input, '{selectall}неттакого')
    expect(screen.getByText(/Ничего не найдено/)).toBeInTheDocument()
    userEvent.type(input, '{esc}')
    expect(input).toHaveValue('115, 1 этаж')
  })
})

describe('страницы', () => {
  it('на главной карточка здания — ссылка на его план', async () => {
    open('/')
    const link = await screen.findByRole('link', { name: new RegExp(building.objects.building.name) })
    expect(link).toHaveAttribute('href', BUILDING_PATH)
  })

  it('у здания без этажей показывает пояснение', async () => {
    handlers['/objects'] = () =>
      reply(200, { objects: { building: { id: 'x', name: 'string', address: 'string' }, floors: null } })
    open('/building/x')
    expect(await screen.findByText('Плана пока нет')).toBeInTheDocument()
  })

  it('ошибку загрузки плана можно повторить', async () => {
    const working = handlers['/objects']
    handlers['/objects'] = () => reply(500)
    open(BUILDING_PATH)
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить план')
    handlers['/objects'] = working
    userEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByRole('combobox', { name: 'Откуда' })).toBeInTheDocument()
  })

  it('вход по коду возвращает на нужную страницу, корпус создаётся с токеном', async () => {
    handlers['/send_code'] = () => reply(200)
    handlers['/verify'] = () => reply(200, { access_token: 'access', refresh_token: 'refresh' })
    open('/admin')

    userEvent.type(await screen.findByLabelText('Telegram username'), 'editor')
    userEvent.click(screen.getByRole('button', { name: 'Получить код' }))
    userEvent.type(await screen.findByLabelText('Код подтверждения'), '123456')
    userEvent.click(screen.getByRole('button', { name: 'Подтвердить' }))
    expect(await screen.findByRole('heading', { name: 'Админ-панель' })).toBeInTheDocument()
    expect(requests.find((r) => r.path.endsWith('/verify'))?.body).toEqual({ tg_username: '@editor', code: '123456' })

    userEvent.click(await screen.findByRole('button', { name: '+ Создать корпус' }))
    handlers['/api/buildings'] = () => reply(500)
    userEvent.type(screen.getByLabelText('Название'), 'УЛК-99')
    userEvent.type(screen.getByLabelText('Адрес'), 'Тестовая, 1')
    userEvent.click(screen.getByRole('button', { name: 'Создать' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('ошибка на сервере')

    const created: any[] = []
    handlers['/api/buildings'] = (body) => {
      if (!body) return reply(200, { buildings: created })
      created.push({ id: 'new', ...body })
      return reply(200, { building: created[0] })
    }
    userEvent.click(screen.getByRole('button', { name: 'Создать' }))
    expect(await screen.findByRole('link', { name: /УЛК-99/ })).toHaveAttribute('href', '/admin/new')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(requests.filter((r) => r.body?.address).pop()?.headers.Authorization).toBe('Bearer access')
  })
})

describe('ссылка на помещение', () => {
  it('открывает нужный этаж и предлагает построить маршрут', async () => {
    const place = findPlace('401', '4 этаж')
    open(`${BUILDING_PATH}/object/${place.objects[0].id}`)
    userEvent.click(await screen.findByRole('button', { name: 'Отсюда' }))
    expect(screen.getByRole('button', { name: '4 этаж' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('combobox', { name: 'Откуда' })).toHaveValue('401, 4 этаж')
    expect(window.location.pathname).toBe(BUILDING_PATH)
  })
})

describe('редактор плана', () => {
  const floorId = building.objects.floors[1].floor.id
  const room = building.objects.floors[1].objects[0]

  beforeEach(() => {
    localStorage.setItem('access_token', 'access')
    localStorage.setItem('refresh_token', 'refresh')
  })

  // В jsdom нет PointerEvent, а план без размеров рисуется в масштабе 1:1 от левого верхнего угла
  const pointer = (type: string, x: number, y: number) => {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y })
    fireEvent(screen.getByRole('img', { name: /План здания/ }), Object.assign(event, { pointerId: 1 }))
  }
  const click = (x: number, y: number) => {
    pointer('pointerdown', x, y)
    pointer('pointerup', x, y)
  }

  const openEditor = async () => {
    HTMLCanvasElement.prototype.setPointerCapture = () => undefined
    open(`/admin/${building.objects.building.id}`)
    userEvent.click(await screen.findByRole('button', { name: '2 этаж' }))
  }
  const saved = () => requests.filter((r) => r.headers?.Authorization)

  it('создаёт объект в точке нажатия и на открытом этаже', async () => {
    // Впереди остальных: путь тоже заканчивается на /objects
    handlers = { [`/floors/${floorId}/objects`]: () => reply(201, { object: {} }), ...handlers }
    await openEditor()
    userEvent.click(screen.getByRole('button', { name: 'Создать объект' }))
    click(120, 340)

    userEvent.type(await screen.findByLabelText('Название'), '999')
    userEvent.click(screen.getByRole('button', { name: 'Создать' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Укажите название и алиас')
    userEvent.type(screen.getByLabelText('Алиас'), 'room_999')
    userEvent.selectOptions(screen.getByLabelText('Тип'), 'Кафедра')
    userEvent.click(screen.getByRole('button', { name: 'Создать' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(saved()).toHaveLength(1)
    expect(saved()[0].path).toContain(`/floors/${floorId}/objects`)
    expect(saved()[0].body).toEqual({
      name: '999',
      alias: 'room_999',
      description: '',
      x: 120,
      y: 340,
      width: 60,
      height: 60,
      object_type_id: 2,
    })
  })

  it('форма не закрывается и показывает ошибку, если объект не сохранился', async () => {
    handlers = { [`/floors/${floorId}/objects`]: () => reply(400), ...handlers }
    await openEditor()
    userEvent.click(screen.getByRole('button', { name: 'Создать объект' }))
    click(120, 340)
    userEvent.type(await screen.findByLabelText('Название'), '999')
    userEvent.type(screen.getByLabelText('Алиас'), 'room_999')
    userEvent.click(screen.getByRole('button', { name: 'Создать' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер не принял данные')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('перетаскивание сохраняет новое место объекта', async () => {
    handlers[`/objects/${room.id}`] = () => reply(200, { object: {} })
    await openEditor()
    userEvent.click(screen.getByRole('button', { name: 'Переместить объект' }))
    // На плане помещения могут перекрываться, поэтому проверяем сдвиг того, которое взяли
    const x = room.x + room.width / 2
    const y = room.y + room.height / 2
    pointer('pointerdown', x, y)
    pointer('pointermove', x + 30, y + 10)
    pointer('pointerup', x + 30, y + 10)

    await waitFor(() => expect(saved()).toHaveLength(1))
    expect(saved()[0].path).toContain(`/floors/${floorId}/objects/${room.id}`)
    expect(saved()[0].body.x).toBeCloseTo(room.x + 30)
    expect(saved()[0].body.y).toBeCloseTo(room.y + 10)
  })

  it('полигон сохраняется вместе с точками', async () => {
    handlers[`/floors/${floorId}/poligons`] = () => reply(200, { polygon: { id: 'polygon-1' } })
    handlers['/poligons/polygon-1/points'] = () => reply(201, { points: [] })
    await openEditor()
    userEvent.click(screen.getByRole('button', { name: 'Рисовать полигон' }))
    click(10, 10)
    click(200, 10)
    expect(screen.queryByRole('button', { name: 'Завершить полигон' })).not.toBeInTheDocument()
    click(200, 150)
    userEvent.click(screen.getByRole('button', { name: 'Завершить полигон' }))

    await waitFor(() => expect(saved()).toHaveLength(2))
    expect(saved()[1].body).toEqual([
      { point_order: 0, x: 10, y: 10 },
      { point_order: 1, x: 200, y: 10 },
      { point_order: 2, x: 200, y: 150 },
    ])
  })
})
