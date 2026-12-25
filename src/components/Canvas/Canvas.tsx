import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GetObjectsResponse, Object as MapObject } from '../../services/interfaces/object'
import { floorLabel } from '../../utils/places'
import { Route, routeFloorIds } from '../../utils/route'
import {
  Bounds,
  boundsOfRects,
  fitBounds,
  hitTest,
  isAnyVisible,
  Point,
  Size,
  toWorld,
  View,
  zoomAt,
} from '../../utils/viewport'
import './Canvas.css'
import { drawFloor, visibleObjects } from './drawFloor'
import { drawPlan } from './drawPlan'
import { FloorButtons } from './FloorBtns/FloorBtns'
import { ScaleControls } from './Scale/ScaleControl'

const FIT_PADDING = 16
// Полоса справа и снизу, где лежат кнопки этажей и масштаба
const CONTROLS_INSET = 64
const MAX_ZOOM = 12
const MIN_ZOOM = 0.5
const ZOOM_STEP = 1.3
const CLICK_TOLERANCE = 5
const NO_IDS: string[] = []
const NO_POINTS: Point[] = []

// То же условие, что в HomePage.module.css: на телефоне и вертикальном планшете этажи стоят в ряд под планом
const STACKED_LAYOUT = '(max-width: 600px), (max-width: 900px) and (orientation: portrait)'
const isNarrow = () => window.matchMedia?.(STACKED_LAYOUT)?.matches ?? false

const freeArea = ({ width, height }: Size, editable: boolean): Size => ({
  width: editable || !isNarrow() ? width - CONTROLS_INSET : width,
  height: editable || isNarrow() ? height - CONTROLS_INSET : height,
})

interface InteractiveCanvasProps {
  data: GetObjectsResponse
  floorId: string | null
  onFloorChange: (floorId: string) => void
  /** object — помещение под курсором, point — координаты на плане */
  onPick?: (object: MapObject | undefined, point: Point) => void
  route?: Route | null
  fromIds?: string[]
  toIds?: string[]
  selectedId?: string
  /** Область, которую нужно показать. Новый объект — новая команда. */
  focus?: Bounds | null
  editable?: boolean
  cursor?: string
  polygon?: Point[]
  /** Если задан, помещения можно перетаскивать. Возвращает, удалось ли сохранить новое место. */
  onMove?: (object: MapObject, position: Point) => Promise<boolean>
}

/** План здания: рисует этаж и отвечает за масштаб, перемещение и нажатия. */
const InteractiveCanvas: React.FC<InteractiveCanvasProps> = ({
  data,
  floorId,
  onFloorChange,
  onPick,
  route = null,
  fromIds = NO_IDS,
  toIds = NO_IDS,
  selectedId,
  focus = null,
  editable = false,
  cursor,
  polygon = NO_POINTS,
  onMove,
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sizeRef = useRef<Size>({ width: 0, height: 0 })
  const viewRef = useRef<View>({ x: 0, y: 0, scale: 1 })
  const fitScaleRef = useRef(1)
  const isFittedRef = useRef(true)
  // Область, которая показана сейчас. Сбрасывается, как только план сдвинули или приблизили
  const shownBoundsRef = useRef<Bounds | null>(null)
  const routeProgressRef = useRef(1)
  const movedRef = useRef<MapObject | null>(null)
  const [zoom, setZoom] = useState(1)

  const floor = data.objects.floors.find((f) => f.floor.id === floorId)
  // Общие границы всех этажей: при переключении этажа план остаётся на месте
  const planBounds = useMemo(() => boundsOfRects(data.objects.floors.flatMap((f) => f.objects)), [data])

  const drawRef = useRef<() => void>(() => undefined)
  drawRef.current = () => {
    const ctx = canvasRef.current?.getContext('2d')
    const size = sizeRef.current
    if (!ctx || !floor || !size.width || !size.height) return
    const moved = movedRef.current
    const shown = moved ? { ...floor, objects: floor.objects.map((o) => (o.id === moved.id ? moved : o)) } : floor
    const routeProgress = routeProgressRef.current
    const scene = { floor: shown, route, routeProgress, fromIds, toIds, selectedId, editable, polygon }
    const draw = editable ? drawFloor : drawPlan
    draw(ctx, scene, viewRef.current, size, window.devicePixelRatio || 1, () => drawRef.current())
  }

  const applyView = useCallback((view: View, fitted = false) => {
    viewRef.current = view
    isFittedRef.current = fitted
    shownBoundsRef.current = null
    setZoom(view.scale / fitScaleRef.current)
    drawRef.current()
  }, [])

  const showAll = useCallback(() => {
    if (!planBounds) return
    const view = fitBounds(planBounds, freeArea(sizeRef.current, editable), FIT_PADDING)
    fitScaleRef.current = view.scale
    applyView(view, true)
  }, [applyView, planBounds, editable])

  const showBounds = useCallback(
    (bounds: Bounds) => {
      const area = freeArea(sizeRef.current, editable)
      const padding = Math.min(area.width, area.height) * 0.15
      // Ближе не подъезжаем, чтобы было понятно, в какой части здания это место
      applyView(fitBounds(bounds, area, padding, fitScaleRef.current * (isNarrow() ? 3 : 1.8)))
      shownBoundsRef.current = bounds
    },
    [applyView, editable],
  )

  const zoomTo = useCallback(
    (point: Point, scale: number) => {
      const min = fitScaleRef.current * MIN_ZOOM
      const max = fitScaleRef.current * MAX_ZOOM
      applyView(zoomAt(viewRef.current, point, Math.min(max, Math.max(min, scale))))
    },
    [applyView],
  )

  const zoomByButton = (factor: number) => {
    const { width, height } = sizeRef.current
    zoomTo({ x: width / 2, y: height / 2 }, viewRef.current.scale * factor)
  }

  // Размер холста следует за контейнером, вид при этом не сбрасывается
  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const resize = () => {
      const { width, height } = container.getBoundingClientRect()
      const previous = sizeRef.current
      const dpr = window.devicePixelRatio || 1
      if (!width || !height) return
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      sizeRef.current = { width, height }
      if (isFittedRef.current || !previous.width) {
        showAll()
        return
      }
      if (planBounds)
        fitScaleRef.current = fitBounds(planBounds, freeArea(sizeRef.current, editable), FIT_PADDING).scale
      // Панель маршрута меняет высоту плана: маршрут при этом должен остаться виден целиком
      if (shownBoundsRef.current) {
        showBounds(shownBoundsRef.current)
        return
      }
      const view = viewRef.current
      applyView({
        ...view,
        x: view.x + (width - previous.width) / 2,
        y: view.y + (height - previous.height) / 2,
      })
    }

    resize()
    window.addEventListener('resize', resize)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    observer?.observe(container)
    return () => {
      window.removeEventListener('resize', resize)
      observer?.disconnect()
    }
  }, [applyView, planBounds, showAll, showBounds, editable])

  useEffect(() => {
    if (focus && sizeRef.current.width) showBounds(focus)
  }, [focus, showBounds])

  // Этажи занимают разные части здания: если на экране оказалось пусто, показываем план целиком
  useEffect(() => {
    if (floor && sizeRef.current.width && !isAnyVisible(floor.objects, viewRef.current, sizeRef.current)) showAll()
  }, [floor, showAll])

  // Маршрут прорисовывается от начала к концу
  useEffect(() => {
    if (!route || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const nodes = route.segments.reduce((sum, segment) => sum + segment.points.length, 0)
    const duration = 400 + nodes * 27
    let start: number | null = null
    routeProgressRef.current = 0
    let frame = requestAnimationFrame(function animate(now: number) {
      start = start ?? now
      routeProgressRef.current = Math.min(1, (now - start) / duration)
      drawRef.current()
      if (routeProgressRef.current < 1) frame = requestAnimationFrame(animate)
    })
    return () => {
      cancelAnimationFrame(frame)
      routeProgressRef.current = 1
    }
  }, [route])

  useEffect(() => {
    drawRef.current()
  }, [floor, route, fromIds, toIds, selectedId, editable, polygon])

  // Подписи на плане ждут шрифт: canvas сам не перерисуется, когда тот загрузится
  useEffect(() => {
    document.fonts?.load("500 14px 'Golos Text'", '0Аа').then(
      () => drawRef.current(),
      () => undefined,
    )
  }, [])

  // Новые данные уже содержат перенесённое помещение (или прежнее место, если сохранить не вышло)
  useEffect(() => {
    movedRef.current = null
    drawRef.current()
  }, [data])

  const objectAt = (screenPoint: Point) =>
    floor && hitTest(visibleObjects(floor, editable), toWorld(viewRef.current, screenPoint))

  const handlersRef = useRef({ objectAt, pick: (_: Point) => undefined as void, onMove })
  handlersRef.current = {
    objectAt,
    pick: (point) => floor && onPick?.(objectAt(point), toWorld(viewRef.current, point)),
    onMove,
  }

  // Мышь, тач и перо обрабатываются одинаково через Pointer Events
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const pointers = new Map<number, Point>()
    let start: Point | null = null
    let dragged: MapObject | undefined
    let moved = false

    const position = (e: MouseEvent): Point => {
      const rect = canvas.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }

    const dropDragged = () => {
      dragged = undefined
      movedRef.current = null
      drawRef.current()
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      // Захват нужен, чтобы отпускание кнопки за пределами карты не терялось
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, position(e))
      if (pointers.size === 1) {
        start = position(e)
        moved = false
        dragged = handlersRef.current.onMove ? handlersRef.current.objectAt(start) : undefined
      } else {
        moved = true
        dropDragged()
      }
    }

    const move = (e: PointerEvent) => {
      const previous = pointers.get(e.pointerId)
      if (!previous) return
      const next = position(e)

      if (pointers.size === 1) {
        if (!moved && start && Math.hypot(next.x - start.x, next.y - start.y) < CLICK_TOLERANCE) return
        moved = true
        const view = viewRef.current
        if (dragged && start) {
          movedRef.current = {
            ...dragged,
            x: dragged.x + (next.x - start.x) / view.scale,
            y: dragged.y + (next.y - start.y) / view.scale,
          }
          drawRef.current()
          return
        }
        pointers.set(e.pointerId, next)
        applyView({ ...view, x: view.x + next.x - previous.x, y: view.y + next.y - previous.y })
        return
      }

      const other = Array.from(pointers.entries()).find(([id]) => id !== e.pointerId)?.[1]
      pointers.set(e.pointerId, next)
      if (!other) return
      const distance = (a: Point, b: Point) => Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1)
      const center = { x: (next.x + other.x) / 2, y: (next.y + other.y) / 2 }
      const view = viewRef.current
      viewRef.current = { ...view, x: view.x + (next.x - previous.x) / 2, y: view.y + (next.y - previous.y) / 2 }
      zoomTo(center, view.scale * (distance(next, other) / distance(previous, other)))
    }

    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId) || pointers.size) return
      if (e.type === 'pointercancel') dropDragged()
      else if (!moved) handlersRef.current.pick(position(e))
      else if (dragged && movedRef.current) {
        const { x, y } = movedRef.current
        handlersRef.current.onMove?.(dragged, { x, y }).then((saved) => !saved && dropDragged())
      }
    }

    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = Math.max(-60, Math.min(60, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY))
      zoomTo(position(e), viewRef.current.scale * Math.exp(-delta * 0.004))
    }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
    }
  }, [applyView, zoomTo])

  return (
    <div className="canvas-container" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="canvas"
        style={{ cursor }}
        role="img"
        aria-label={`План здания ${data.objects.building.name}${floor ? `, ${floorLabel(floor.floor)}` : ''}`}
      />
      <FloorButtons
        floors={data.objects.floors}
        currentFloorId={floorId}
        routeFloorIds={route ? routeFloorIds(route) : NO_IDS}
        onFloorChange={onFloorChange}
      />
      <ScaleControls
        scale={zoom}
        withIcons={!editable}
        onZoomIn={() => zoomByButton(ZOOM_STEP)}
        onZoomOut={() => zoomByButton(1 / ZOOM_STEP)}
        onResetScale={showAll}
      />
    </div>
  )
}

export default InteractiveCanvas
