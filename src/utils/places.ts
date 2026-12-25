import { Floor } from '../services/interfaces/floor'
import { GetObjectsResponse, Object as MapObject, ObjectType, OBJECT_TYPE_MAP } from '../services/interfaces/object'

/** Вариант в поиске: помещение или несколько одинаковых помещений одного этажа. */
export interface Place {
  id: string
  label: string
  floorId: string
  floorLabel: string
  objects: MapObject[]
}

const TITLES: Record<string, string> = {
  dining: 'Столовая',
  gym: 'Спортзал',
  wardrobe: 'Гардероб',
  server: 'Серверная',
  toiletm: 'Туалет',
  toiletw: 'Туалет',
}

export const floorNumber = (floor: Pick<Floor, 'name' | 'alias'>): number => {
  const digits = `${floor.alias || floor.name}`.match(/-?\d+/)
  return digits ? parseInt(digits[0], 10) : 0
}

export const floorLabel = (floor: Pick<Floor, 'name' | 'alias'>): string => floor.alias || floor.name

/** Служебные имена (IDK12, ???) — помещения, назначение которых ещё не выяснено. */
export const isUnnamed = (object: Pick<MapObject, 'name'>): boolean =>
  !object.name?.trim() || /IDK|\?\?\?/.test(object.name)

/** Тип помещения. У части объектов в базе стоит «аудитория», тогда тип понятен только из названия. */
export function objectType(object: Pick<MapObject, 'name' | 'object_type_id'>): ObjectType {
  const name = (object.name ?? '').trim().toLowerCase()
  if (/^(гардероб|wardrobe)/.test(name)) return 'wardrobe'
  if (/^(dining|столовая)/.test(name)) return 'canteen'
  if (/^(gym|спортзал)/.test(name)) return 'gym'
  if (name === 'toiletm') return 'man-toilet'
  if (name === 'toiletw') return 'woman-toilet'
  if (/^лестница/.test(name)) return 'stair'
  return OBJECT_TYPE_MAP[object.object_type_id] ?? 'cabinet'
}

/** Название помещения, понятное посетителю. Для безымянных возвращает пустую строку. */
export function placeTitle(object: Pick<MapObject, 'name' | 'object_type_id'>): string {
  if (isUnnamed(object)) return ''
  const name = object.name.trim()
  const kitchen = name.match(/^kitchen-?(\d*)$/i)
  const title = kitchen ? `Кухня ${kitchen[1]}`.trim() : (TITLES[name.toLowerCase()] ?? name)

  const type = objectType(object)
  if (type === 'man-toilet') return `${title}, мужской`
  if (type === 'woman-toilet') return `${title}, женский`
  return title
}

export const sortedFloors = (data: GetObjectsResponse) =>
  [...data.objects.floors].sort((a, b) => floorNumber(a.floor) - floorNumber(b.floor))

/** Лестницы нужны только на плане: в поиске они мешали бы искать аудитории. */
export function buildPlaces(data: GetObjectsResponse, withStairs = false): Place[] {
  return sortedFloors(data).flatMap(({ floor, objects }) => {
    const places = new Map<string, Place>()
    objects.forEach((object) => {
      const label = placeTitle(object)
      if (!label || (!withStairs && objectType(object) === 'stair')) return
      const id = `${floor.id}:${label}`
      const place = places.get(id)
      if (place) place.objects.push(object)
      else places.set(id, { id, label, floorId: floor.id, floorLabel: floorLabel(floor), objects: [object] })
    })
    return Array.from(places.values()).sort((a, b) => a.label.localeCompare(b.label, 'ru', { numeric: true }))
  })
}
