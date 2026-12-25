import { FloorWithData } from '../../services/interfaces/floor'
import { Object as MapObject } from '../../services/interfaces/object'
import { isUnnamed, objectType, placeTitle } from '../../utils/places'
import { Route } from '../../utils/route'
import { Point, Size, View } from '../../utils/viewport'
import { OBJECT_ICONS } from '../objectIcons'

const ROOM = '#C9E6FA'
const WALL = '#4f7f9f'
const TEXT = '#000000'
const DOOR = '#FF6B6B'
const SELECTED = '#4CAF50'
const ROUTE = '#2e8b32'
const POLYGON = '#1976d2'
// Те же цвета, что у точек в RoutePanel
const START = '#29AE00'
const TRANSITION = '#FFBC21'
const FINISH = '#0097FF'

const iconCache = new Map<string, HTMLImageElement>()

function getIcon(src: string, onLoad: () => void): HTMLImageElement | null {
  const cached = iconCache.get(src)
  if (cached) {
    if (cached.complete) return cached
    cached.addEventListener('load', onLoad, { once: true })
    return null
  }
  const image = new Image()
  iconCache.set(src, image)
  image.addEventListener('load', onLoad, { once: true })
  image.src = src
  return null
}

export interface Scene {
  floor: FloorWithData
  route: Route | null
  /** Какая часть маршрута уже нарисована, от 0 до 1. */
  routeProgress: number
  fromIds: string[]
  toIds: string[]
  selectedId?: string
  /** Редактор видит служебные имена и помещения без названия. */
  editable: boolean
  polygon: Point[]
}

/** Помещения, которые видны на плане и на которые можно нажать. */
export const visibleObjects = (floor: FloorWithData, editable: boolean): MapObject[] =>
  editable ? floor.objects : floor.objects.filter((object) => !isUnnamed(object))

export function drawFloor(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  view: View,
  size: Size,
  dpr: number,
  onIconLoad: () => void,
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, size.width, size.height)
  const screen = (p: Point): Point => ({ x: p.x * view.scale + view.x, y: p.y * view.scale + view.y })
  const line = (points: Point[]) => {
    ctx.beginPath()
    points.map(screen).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  }

  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  scene.floor.background.forEach(({ points }) => {
    if (!points || points.length < 2) return
    line(points)
    ctx.closePath()
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.strokeStyle = '#8c9aa4'
    ctx.lineWidth = 1.5
    ctx.stroke()
  })

  const objects = visibleObjects(scene.floor, scene.editable)
  objects.forEach((object) => drawRoom(ctx, object, scene, view, screen, onIconLoad))
  objects.forEach((object) =>
    object.doors?.forEach((door) => {
      const p = screen(door)
      ctx.fillStyle = DOOR
      ctx.fillRect(p.x, p.y, Math.max(door.width * view.scale, 2), Math.max(door.height * view.scale, 2))
    }),
  )

  if (scene.route) drawRoute(ctx, scene.route, scene.routeProgress, scene.floor.floor.id, line, screen)

  if (scene.polygon.length) {
    line(scene.polygon)
    ctx.strokeStyle = POLYGON
    ctx.lineWidth = 2
    ctx.setLineDash([6, 4])
    ctx.stroke()
    ctx.setLineDash([])
    scene.polygon.map(screen).forEach((p) => drawDot(ctx, p, 4, POLYGON))
  }
}

function drawRoom(
  ctx: CanvasRenderingContext2D,
  object: MapObject,
  scene: Scene,
  view: View,
  screen: (p: Point) => Point,
  onIconLoad: () => void,
) {
  const { x, y } = screen(object)
  const width = object.width * view.scale
  const height = object.height * view.scale
  const mark = scene.fromIds.includes(object.id) ? START : scene.toIds.includes(object.id) ? FINISH : null

  ctx.fillStyle = ROOM
  ctx.fillRect(x, y, width, height)
  ctx.strokeStyle = WALL
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, width, height)

  const highlight = mark ?? (object.id === scene.selectedId ? SELECTED : null)
  if (highlight) {
    ctx.globalAlpha = 0.25
    ctx.fillStyle = highlight
    ctx.fillRect(x, y, width, height)
    ctx.globalAlpha = 1
    ctx.strokeStyle = highlight
    ctx.lineWidth = 3
    ctx.strokeRect(x, y, width, height)
  }

  const type = objectType(object)
  if (type !== 'cabinet') {
    const side = Math.min(26, width - 2, height - 2)
    const icon = side >= 9 ? getIcon(OBJECT_ICONS[type], onIconLoad) : null
    if (icon) ctx.drawImage(icon, x + (width - side) / 2, y + (height - side) / 2, side, side)
    return
  }

  // Подпись держим читаемой на любом масштабе и прячем, если она не влезает в комнату
  const title = scene.editable ? object.name : placeTitle(object)
  const fontSize = Math.min(18, Math.max(11, 18 * view.scale))
  ctx.font = `${mark ? 'bold ' : ''}${fontSize}px Arial, sans-serif`
  if (!mark && (ctx.measureText(title).width > width - 4 || fontSize > height)) return
  ctx.fillStyle = TEXT
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, x + width / 2, y + height / 2)
}

/** Первая часть ломаной, длина которой — доля progress от всей. */
export function partialLine(points: Point[], progress: number): Point[] {
  if (progress >= 1 || points.length < 2) return points
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y))
  let rest = lengths.reduce((sum, length) => sum + length, 0) * progress
  const result = [points[0]]
  for (let i = 0; i < lengths.length; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (rest < lengths[i]) {
      const t = rest / lengths[i]
      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      break
    }
    result.push(b)
    rest -= lengths[i]
  }
  return result
}

function drawRoute(
  ctx: CanvasRenderingContext2D,
  route: Route,
  progress: number,
  floorId: string,
  line: (points: Point[]) => void,
  screen: (p: Point) => Point,
) {
  route.segments.forEach((segment, i) => {
    if (segment.floorId !== floorId) return
    line(partialLine(segment.points, progress))
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 8
    ctx.stroke()
    ctx.strokeStyle = ROUTE
    ctx.lineWidth = 4
    ctx.setLineDash([10, 8])
    ctx.stroke()
    ctx.setLineDash([])

    drawDot(ctx, screen(segment.points[0]), 7, i === 0 ? START : TRANSITION)
    if (progress < 1) return
    const end = segment.points[segment.points.length - 1]
    drawDot(ctx, screen(end), 7, i === route.segments.length - 1 ? FINISH : TRANSITION)
  })
}

function drawDot(ctx: CanvasRenderingContext2D, point: Point, radius: number, color: string) {
  ctx.beginPath()
  ctx.arc(point.x, point.y, radius, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.stroke()
}
