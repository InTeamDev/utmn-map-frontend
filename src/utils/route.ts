import { GetObjectsResponse } from '../services/interfaces/object'
import { Connection, Node as GraphNode } from '../services/interfaces/route'
import { floorLabel, floorNumber, Place, placeTitle } from './places'
import { Point } from './viewport'

/** Непрерывный участок маршрута в пределах одного этажа. */
export interface RouteSegment {
  floorId: string
  nodeIds: string[]
  points: Point[]
}

export interface Route {
  startNodeId: string
  endNodeId: string
  segments: RouteSegment[]
  length: number
}

/** Точка в описании маршрута; по нажатию на неё открывается этаж floorId. */
export interface RoutePoint {
  type: 'start' | 'intermediate' | 'end'
  floorId: string
  label: string
  description: string
}

export type NodeIndex = Map<string, GraphNode>

export type RouteErrorCode = 'same-place' | 'not-mapped' | 'invalid'

export class RouteError extends Error {
  code: RouteErrorCode
  place?: Place

  constructor(code: RouteErrorCode, message: string, place?: Place) {
    super(message)
    Object.setPrototypeOf(this, RouteError.prototype)
    this.name = 'RouteError'
    this.code = code
    this.place = place
  }
}

export const indexNodes = (nodes: GraphNode[]): NodeIndex => new Map(nodes.map((node) => [node.id, node]))

/**
 * Превращает рёбра ответа /route в линию на карте. Проверяет, что путь начинается
 * и заканчивается в заданных узлах и нигде не рвётся: лучше сообщить об ошибке,
 * чем нарисовать человеку неверный маршрут.
 */
export function createRoute(edges: Connection[], startNodeId: string, endNodeId: string, nodes: NodeIndex): Route {
  const start = nodes.get(startNodeId)
  if (!start) throw new RouteError('invalid', `Неизвестный узел ${startNodeId}`)

  const segments: RouteSegment[] = [
    { floorId: start.floor_id, nodeIds: [start.id], points: [{ x: start.x, y: start.y }] },
  ]
  let current = start
  let length = 0

  edges.forEach((edge) => {
    if (edge.from_id !== current.id) throw new RouteError('invalid', 'Маршрут прерывается')
    const next = nodes.get(edge.to_id)
    if (!next) throw new RouteError('invalid', `Неизвестный узел ${edge.to_id}`)

    const point = { x: next.x, y: next.y }
    if (next.floor_id === current.floor_id) {
      const segment = segments[segments.length - 1]
      segment.nodeIds.push(next.id)
      segment.points.push(point)
      // На этаже считаем расстояние по координатам: у части рёбер в базе вес-заглушка 1
      length += Math.hypot(next.x - current.x, next.y - current.y)
    } else {
      segments.push({ floorId: next.floor_id, nodeIds: [next.id], points: [point] })
      length += edge.weight
    }
    current = next
  })

  if (current.id !== endNodeId) throw new RouteError('invalid', 'Маршрут не доходит до цели')
  return { startNodeId, endNodeId, segments, length }
}

/** Узлы, из которых можно куда-то пройти. */
export const connectedNodes = (connections: Connection[]): Set<string> =>
  new Set(connections.flatMap((edge) => [edge.from_id, edge.to_id]))

/** Двери места, от которых можно построить маршрут. Если их нет, место ещё не размечено. */
export const doorsInGraph = (place: Place, connected: Set<string>): string[] =>
  place.objects.flatMap((object) => (object.doors ?? []).map((door) => door.id)).filter((id) => connected.has(id))

/** Строит маршруты между всеми дверями двух мест и возвращает самый короткий. */
export async function findBestRoute(
  from: Place,
  to: Place,
  nodes: NodeIndex,
  connections: Connection[],
  requestEdges: (startNodeId: string, endNodeId: string) => Promise<Connection[]>,
): Promise<Route> {
  if (from.id === to.id) throw new RouteError('same-place', 'Начало и конец маршрута совпадают')

  const connected = connectedNodes(connections)
  const startDoors = doorsInGraph(from, connected)
  const endDoors = doorsInGraph(to, connected)
  if (!startDoors.length) throw new RouteError('not-mapped', 'Место не связано с маршрутами', from)
  if (!endDoors.length) throw new RouteError('not-mapped', 'Место не связано с маршрутами', to)

  const routes = await Promise.all(
    startDoors.flatMap((start) =>
      endDoors.map(async (end) => createRoute(await requestEdges(start, end), start, end, nodes)),
    ),
  )
  return routes.reduce((best, route) => (route.length < best.length ? route : best))
}

/** Участки, по которым человек идёт. Этаж, который проходят по лестнице насквозь, — это один узел. */
const routeLegs = ({ segments }: Route): RouteSegment[] =>
  segments.filter((segment, i) => i === 0 || i === segments.length - 1 || segment.nodeIds.length > 1)

/** Этажи, на которых нужно куда-то идти. */
export const routeFloorIds = (route: Route): string[] => Array.from(new Set(routeLegs(route).map((leg) => leg.floorId)))

/** Описание маршрута по точкам. Этажи, которые проходят по лестнице насквозь, не упоминаются. */
export function describeRoute(route: Route, from: Place, to: Place, data: GetObjectsResponse): RoutePoint[] {
  const floors = new Map(data.objects.floors.map(({ floor }) => [floor.id, floor]))
  const rooms = new Map(
    data.objects.floors.flatMap(({ objects }) =>
      objects.flatMap((object) => (object.doors ?? []).map((door) => [door.id, placeTitle(object)] as const)),
    ),
  )
  const legs = routeLegs(route)

  const transitions = legs.slice(0, -1).flatMap((leg, i): RoutePoint[] => {
    const here = floors.get(leg.floorId)
    const there = floors.get(legs[i + 1].floorId)
    if (!here || !there) return []
    const verb = floorNumber(there) > floorNumber(here) ? 'поднимитесь' : 'спуститесь'
    const stairs = rooms.get(leg.nodeIds[leg.nodeIds.length - 1]) || 'Лестница'
    const description = `${verb} на ${floorLabel(there)}`
    return [{ type: 'intermediate', floorId: leg.floorId, label: stairs, description }]
  })
  return [
    { type: 'start', floorId: from.floorId, label: from.label, description: from.floorLabel },
    ...transitions,
    { type: 'end', floorId: to.floorId, label: to.label, description: to.floorLabel },
  ]
}
