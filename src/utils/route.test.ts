import { Connection, Node as GraphNode } from '../services/interfaces/route'
import { building, connections, doorIds, findPlace, nodes, recordedRoute, routes } from '../__fixtures__/ulk05'
import { createRoute, describeRoute, findBestRoute, indexNodes, routeFloorIds } from './route'

const node = (id: string, x: number, y: number, floor_id = 'f1'): GraphNode => ({ id, x, y, floor_id, type: 'door' })
const edge = (from_id: string, to_id: string, weight = 1): Connection => ({ from_id, to_id, weight })

const small = indexNodes([node('a', 0, 0), node('b', 3, 4), node('c', 3, 4, 'f2'), node('d', 3, 10, 'f2')])

describe('createRoute', () => {
  it('делит путь на участки по этажам и считает длину по координатам', () => {
    const route = createRoute([edge('a', 'b'), edge('b', 'c', 40), edge('c', 'd')], 'a', 'd', small)
    expect(route.segments.map((s) => [s.floorId, s.nodeIds])).toEqual([
      ['f1', ['a', 'b']],
      ['f2', ['c', 'd']],
    ])
    // 5 и 6 — расстояния на этажах, 40 — вес лестницы
    expect(route.length).toBe(51)
  })

  it.each([
    ['разрыв в середине', [edge('a', 'b'), edge('c', 'd')], 'a', 'd'],
    ['начинается не там', [edge('b', 'c'), edge('c', 'd')], 'a', 'd'],
    ['заканчивается не там', [edge('a', 'b')], 'a', 'd'],
    ['пустой ответ для разных точек', [], 'a', 'd'],
    ['неизвестный узел', [edge('a', 'x')], 'a', 'x'],
    ['неизвестное начало', [], 'x', 'x'],
  ])('не принимает неверный маршрут: %s', (_, edges, start, end) => {
    expect(() => createRoute(edges as Connection[], start as string, end as string, small)).toThrow(
      expect.objectContaining({ code: 'invalid' }),
    )
  })
})

describe('маршруты УЛК-05', () => {
  const index = indexNodes(nodes)
  const edges = new Map(
    connections.flatMap((c) => [
      [`${c.from_id}>${c.to_id}`, c.weight] as const,
      [`${c.to_id}>${c.from_id}`, c.weight] as const,
    ]),
  )

  it.each(Object.keys(routes))('%s: идёт только по рёбрам графа от двери до двери', (key) => {
    const [start, end] = key.split('>')
    const route = createRoute(routes[key], start, end, index)
    const path = route.segments.flatMap((segment) => segment.nodeIds)

    expect(path[0]).toBe(start)
    expect(path[path.length - 1]).toBe(end)
    path.slice(1).forEach((id, i) => expect(edges.has(`${path[i]}>${id}`)).toBe(true))
    route.segments.forEach((segment) =>
      segment.nodeIds.forEach((id, i) => {
        const { x, y, floor_id } = index.get(id)!
        expect(floor_id).toBe(segment.floorId)
        expect(segment.points[i]).toEqual({ x, y })
      }),
    )
  })

  const best = (from: [string, string], to: [string, string], request = recordedRoute) =>
    findBestRoute(findPlace(...from), findPlace(...to), index, connections, request)

  it('ведёт от двери одного кабинета к двери другого', async () => {
    const route = await best(['115', '1 этаж'], ['117', '1 этаж'])
    expect(doorIds(findPlace('115', '1 этаж'))).toContain(route.startNodeId)
    expect(doorIds(findPlace('117', '1 этаж'))).toContain(route.endNodeId)
    expect(routeFloorIds(route)).toHaveLength(1)
  })

  it('меняет этажи по порядку, не перескакивая', async () => {
    const down = await best(['401', '4 этаж'], ['115', '1 этаж'])
    const names = new Map(building.objects.floors.map(({ floor }) => [floor.id, floor.name]))
    expect(down.segments.map(({ floorId }) => names.get(floorId))).toEqual(['4 этаж', '3 этаж', '2 этаж', '1 этаж'])
    // Этажи, которые проходят по лестнице насквозь, остановками не считаются
    expect(routeFloorIds(down).map((id) => names.get(id))).toEqual(['4 этаж', '1 этаж'])
  })

  it('обратный маршрут такой же длины', async () => {
    const there = await best(['401', '4 этаж'], ['115', '1 этаж'])
    const back = await best(['115', '1 этаж'], ['401', '4 этаж'])
    expect(back.length).toBeCloseTo(there.length)
  })

  it('из помещения с двумя дверями выбирает более короткий путь', async () => {
    const from = findPlace('403', '4 этаж')
    const to = findPlace('210', '2 этаж')
    const lengths = doorIds(from).flatMap((start) =>
      doorIds(to)
        .filter((end) => routes[`${start}>${end}`])
        .map((end) => createRoute(routes[`${start}>${end}`], start, end, index).length),
    )
    expect(lengths.length).toBeGreaterThan(1)
    expect((await best(['403', '4 этаж'], ['210', '2 этаж'])).length).toBe(Math.min(...lengths))
  })

  it('не обращается к серверу, если место то же самое или не размечено', async () => {
    const request = jest.fn()
    await expect(best(['115', '1 этаж'], ['115', '1 этаж'], request)).rejects.toMatchObject({ code: 'same-place' })
    await expect(best(['115', '1 этаж'], ['118', '2 этаж'], request)).rejects.toMatchObject({
      code: 'not-mapped',
      place: { label: '118' },
    })
    expect(request).not.toHaveBeenCalled()
  })

  it('описывает маршрут по точкам в сторону нужного этажа', async () => {
    const describeBetween = async (from: [string, string], to: [string, string]) =>
      describeRoute(await best(from, to), findPlace(...from), findPlace(...to), building).map(
        (point) => `${point.type}: ${point.label}, ${point.description}`,
      )

    const down = await describeBetween(['401', '4 этаж'], ['115', '1 этаж'])
    expect(down[0]).toBe('start: 401, 4 этаж')
    expect(down[down.length - 1]).toBe('end: 115, 1 этаж')
    expect(down.length).toBeGreaterThan(2)
    down.slice(1, -1).forEach((text) => expect(text).toMatch(/^intermediate: Лестница \d+, спуститесь на \d этаж$/))

    const up = await describeBetween(['115', '1 этаж'], ['401', '4 этаж'])
    up.slice(1, -1).forEach((text) => expect(text).toMatch(/^intermediate: Лестница \d+, поднимитесь на \d этаж$/))
    expect(await describeBetween(['115', '1 этаж'], ['117', '1 этаж'])).toHaveLength(2)
  })

  // У спортзала первая дверь не связана с графом: маршрут «от первой двери» сервер построить не может
  it('берёт дверь, которая связана с графом', async () => {
    const connected = new Set(connections.flatMap((c) => [c.from_id, c.to_id]))
    const gym = findPlace('Спортзал', '1 этаж')
    expect(connected.has(doorIds(gym)[0])).toBe(false)

    const route = await best(['115', '1 этаж'], ['Спортзал', '1 этаж'])
    expect(doorIds(gym)).toContain(route.endNodeId)
    expect(connected.has(route.endNodeId)).toBe(true)
  })
})
