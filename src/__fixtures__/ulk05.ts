import raw from './ulk05.json'
import { GetObjectsResponse } from '../services/interfaces/object'
import { Connection, Node as GraphNode } from '../services/interfaces/route'
import { buildPlaces, Place } from '../utils/places'

/** Снимок УЛК-05: помещения, граф и настоящие ответы POST /route. Ключ маршрута — «начало>конец». */
export const building = raw.building as unknown as GetObjectsResponse
export const nodes = raw.nodes as GraphNode[]
export const connections = raw.connections as Connection[]
export const routes = raw.routes as Record<string, Connection[]>

export const findPlace = (label: string, floorLabel: string): Place => {
  const place = buildPlaces(building).find((p) => p.label === label && p.floorLabel === floorLabel)
  if (!place) throw new Error(`Нет места ${label}, ${floorLabel}`)
  return place
}

export const doorIds = (place: Place): string[] =>
  place.objects.flatMap((object) => (object.doors ?? []).map((door) => door.id))

export const recordedRoute = async (start: string, end: string): Promise<Connection[]> => {
  const edges = routes[`${start}>${end}`]
  if (!edges) throw new Error(`Маршрут ${start} > ${end} не записан`)
  return edges
}
