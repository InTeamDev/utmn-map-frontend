export interface Point {
  x: number
  y: number
}

/** Все величины в CSS-пикселях; плотность экрана учитывается только при отрисовке. */
export interface View {
  x: number
  y: number
  scale: number
}

export interface Size {
  width: number
  height: number
}

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export const toWorld = (view: View, point: Point): Point => ({
  x: (point.x - view.x) / view.scale,
  y: (point.y - view.y) / view.scale,
})

/** Меняет масштаб так, чтобы точка экрана осталась на том же месте плана. */
export const zoomAt = (view: View, point: Point, scale: number): View => {
  const world = toWorld(view, point)
  return { scale, x: point.x - world.x * scale, y: point.y - world.y * scale }
}

export const boundsOfPoints = (points: Point[]): Bounds | null =>
  points.length
    ? {
        minX: Math.min(...points.map((p) => p.x)),
        minY: Math.min(...points.map((p) => p.y)),
        maxX: Math.max(...points.map((p) => p.x)),
        maxY: Math.max(...points.map((p) => p.y)),
      }
    : null

export const boundsOfRects = (rects: Rect[]): Bounds | null =>
  boundsOfPoints(
    rects.flatMap((r) => [
      { x: r.x, y: r.y },
      { x: r.x + r.width, y: r.y + r.height },
    ]),
  )

export function fitBounds(bounds: Bounds, size: Size, padding: number, maxScale = Infinity): View {
  const width = Math.max(bounds.maxX - bounds.minX, 1)
  const height = Math.max(bounds.maxY - bounds.minY, 1)
  const scale = Math.min(
    Math.max(size.width - padding * 2, 1) / width,
    Math.max(size.height - padding * 2, 1) / height,
    maxScale,
  )
  return {
    scale,
    x: size.width / 2 - ((bounds.minX + bounds.maxX) / 2) * scale,
    y: size.height / 2 - ((bounds.minY + bounds.maxY) / 2) * scale,
  }
}

/** Верхний по порядку отрисовки объект под точкой плана. */
export function hitTest<T extends Rect>(objects: T[], point: Point): T | undefined {
  for (let i = objects.length - 1; i >= 0; i--) {
    const o = objects[i]
    if (point.x >= o.x && point.x <= o.x + o.width && point.y >= o.y && point.y <= o.y + o.height) return o
  }
  return undefined
}

/** Видна ли на экране хотя бы часть одного из объектов. */
export const isAnyVisible = (objects: Rect[], view: View, size: Size): boolean => {
  const min = toWorld(view, { x: 0, y: 0 })
  const max = toWorld(view, { x: size.width, y: size.height })
  return objects.some((o) => o.x < max.x && o.x + o.width > min.x && o.y < max.y && o.y + o.height > min.y)
}
