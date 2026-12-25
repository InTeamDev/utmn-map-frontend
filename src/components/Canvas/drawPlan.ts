import { Object as MapObject, ObjectType } from '../../services/interfaces/object'
import { isUnnamed, objectType, placeTitle } from '../../utils/places'
import { Route } from '../../utils/route'
import { Point, Size, View } from '../../utils/viewport'
import { iconUri } from '../icons'
import { drawDot, getIcon, Scene, visibleObjects } from './drawFloor'

// Те же значения, что в styles/public.css
const INK = '#0f3f60'
const ROUTE = '#d63a12'
const SELECTED = '#0a6ebd'

const CORRIDOR = '#ffffff'
const OUTLINE = '#7f99ab'
const WALL = '#8fb0c6'
const ROOM = '#dcebf6'
const STAIR = '#b3d3e8'
const SERVICE = '#fdeebb'
const SERVICE_WALL = '#d9bf6a'
const UNNAMED = '#e7ebee'
const UNNAMED_WALL = '#c9d1d7'
const FONT = "'Golos Text', Arial, sans-serif"

interface Box {
  x: number
  y: number
  width: number
  height: number
}

const roomStyle = (type: ObjectType): { fill: string; wall: string } => {
  if (type === 'cabinet' || type === 'department') return { fill: ROOM, wall: WALL }
  if (type === 'stair') return { fill: STAIR, wall: WALL }
  return { fill: SERVICE, wall: SERVICE_WALL }
}

function drawBox(ctx: CanvasRenderingContext2D, { x, y, width, height }: Box, fill: string, wall: string) {
  ctx.fillStyle = fill
  ctx.fillRect(x, y, width, height)
  ctx.strokeStyle = wall
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, width, height)
}

/** План для посетителя: коридоры, помещения, двери просветами в стенах и маршрут поверх. */
export function drawPlan(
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
  const box = (o: Box): Box => ({ ...screen(o), width: o.width * view.scale, height: o.height * view.scale })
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
    ctx.fillStyle = CORRIDOR
    ctx.fill()
    ctx.strokeStyle = OUTLINE
    ctx.lineWidth = 1.5
    ctx.stroke()
  })

  // Безымянные помещения показываем без подписи, иначе на их месте видна пустота
  scene.floor.objects.filter(isUnnamed).forEach((object) => drawBox(ctx, box(object), UNNAMED, UNNAMED_WALL))

  const objects = visibleObjects(scene.floor, false)
  objects.forEach((object) => {
    const { fill, wall } = roomStyle(objectType(object))
    drawBox(ctx, box(object), fill, wall)
  })
  objects.forEach((object) =>
    object.doors?.forEach((door) => {
      const { x, y, width, height } = box(door)
      ctx.fillStyle = CORRIDOR
      ctx.fillRect(x - 0.5, y - 0.5, Math.max(width, 2) + 1, Math.max(height, 2) + 1)
    }),
  )

  const accentOf = ({ id }: MapObject): string | null => {
    if (scene.fromIds.includes(id)) return INK
    if (scene.toIds.includes(id)) return ROUTE
    return id === scene.selectedId ? SELECTED : null
  }
  objects.forEach((object) => {
    const accent = accentOf(object)
    if (accent) drawBox(ctx, box(object), accent, accent)
    drawLabel(ctx, object, box(object), view.scale, accent !== null, onIconLoad)
  })

  if (scene.route) drawRoute(ctx, scene.route, scene.routeProgress, scene.floor.floor.id, line, screen)
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  object: MapObject,
  { x, y, width, height }: Box,
  scale: number,
  isAccented: boolean,
  onIconLoad: () => void,
) {
  const type = objectType(object)
  const color = isAccented ? '#ffffff' : INK
  const centerX = x + width / 2
  const centerY = y + height / 2
  const text = (value: string, atX: number, atY: number) => {
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(value, atX, atY)
  }

  if (type === 'cabinet') {
    // Подпись держим читаемой на любом масштабе и прячем, если она не влезает в комнату
    const title = placeTitle(object)
    const fontSize = Math.min(18, Math.max(11, 20 * scale))
    ctx.font = `${isAccented ? 700 : 500} ${fontSize}px ${FONT}`
    const fits = ctx.measureText(title).width <= width - 4 && fontSize <= height
    if (fits) text(title, centerX, centerY)
    return
  }

  const src = iconUri(type, color)
  const drawIcon = (atX: number, atY: number, side: number) => {
    const icon = side >= 9 ? getIcon(src, onIconLoad) : null
    if (icon) ctx.drawImage(icon, atX - side / 2, atY - side / 2, side, side)
  }

  // У лестницы рядом с иконкой стоит номер, который назван в маршруте
  const number = type === 'stair' ? placeTitle(object).match(/\d+/)?.[0] : undefined
  if (number) {
    const fontSize = Math.min(18, Math.max(11, Math.min(width, height) * 0.4))
    ctx.font = `700 ${fontSize}px ${FONT}`
    const textWidth = ctx.measureText(number).width
    const gap = 2
    const isRow = width >= height
    const textLength = isRow ? textWidth : fontSize
    // Вдоль длинной стороны стоят иконка и номер, поперёк должно хватить места каждому
    const side = isRow
      ? Math.min(24, height - 4, width - textWidth - gap - 4)
      : Math.min(24, width - 2, height - fontSize - gap - 4)
    if (side >= 9 && (isRow ? fontSize <= height : textWidth <= width - 2)) {
      const shift = (side + gap + textLength) / 2
      const iconAt = side / 2 - shift
      const textAt = shift - textLength / 2
      drawIcon(isRow ? centerX + iconAt : centerX, isRow ? centerY : centerY + iconAt, side)
      text(number, isRow ? centerX + textAt : centerX, isRow ? centerY : centerY + textAt)
      return
    }
  }
  const room = Math.min(width, height)
  drawIcon(centerX, centerY, Math.min(28, room - 2, Math.max(14, room * 0.55)))
}

/** Первая часть ломаной, длина которой — доля progress от всей. */
function partialLine(points: Point[], progress: number): Point[] {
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
    ctx.lineWidth = 9
    ctx.stroke()
    ctx.strokeStyle = ROUTE
    ctx.lineWidth = 5
    ctx.stroke()

    drawDot(ctx, screen(segment.points[0]), 7, INK)
    if (progress < 1) return
    const end = segment.points[segment.points.length - 1]
    drawDot(ctx, screen(end), 7, i === route.segments.length - 1 ? ROUTE : INK)
  })
}
