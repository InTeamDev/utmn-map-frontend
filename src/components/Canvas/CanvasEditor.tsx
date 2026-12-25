import React, { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../services/admin.api'
import { CreateObjectInput, Door, GetObjectsResponse, Object as MapObject } from '../../services/interfaces/object'
import { saveErrorMessage } from '../../utils/apiError'
import { sortedFloors } from '../../utils/places'
import { hitTest, Point } from '../../utils/viewport'
import Error from '../Error/Error'
import InteractiveCanvas from './Canvas'
import { CreationModal } from './CreateObjectModal/CreateObjectModal'
import { InfoBox } from './InfoBox/InfoBox'

type Mode = 'select' | 'create' | 'move' | 'polygon'

const MODES: { mode: Mode; icon: string; title: string; hint?: string }[] = [
  { mode: 'select', icon: 'touch_app', title: 'Выбрать объект' },
  {
    mode: 'create',
    icon: 'add_circle',
    title: 'Создать объект',
    hint: 'Нажмите на план, чтобы указать место объекта.',
  },
  { mode: 'move', icon: 'open_with', title: 'Переместить объект', hint: 'Перетащите объект на новое место.' },
  { mode: 'polygon', icon: 'edit', title: 'Рисовать полигон', hint: 'Отметьте на плане не меньше трёх углов.' },
]

// Координаты в базе хранятся с точностью до десятых
const round = ({ x, y }: Point): Point => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 })

interface CanvasEditorProps {
  data: GetObjectsResponse
  onChanged: () => void
}

const CanvasEditor: React.FC<CanvasEditorProps> = ({ data, onChanged }) => {
  const building = data.objects.building
  const [floorId, setFloorId] = useState(sortedFloors(data)[0].floor.id)
  const [mode, setMode] = useState<Mode>('select')
  const [selectedId, setSelectedId] = useState<string>()
  const [selectedDoorId, setSelectedDoorId] = useState<string>()
  const [newPosition, setNewPosition] = useState<Point | null>(null)
  const [polygon, setPolygon] = useState<Point[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isInfoBoxVisible, setInfoBoxVisible] = useState(() => window.innerWidth > 668)

  const objects = data.objects.floors.find((f) => f.floor.id === floorId)?.objects ?? []
  const selectedObject = objects.find((object) => object.id === selectedId)
  const selectedDoor = selectedObject?.doors?.find((door) => door.id === selectedDoorId)

  const changeMode = (next: Mode) => {
    setMode(next)
    setPolygon([])
    setError(null)
  }

  const handlePick = (object: MapObject | undefined, point: Point) => {
    if (mode === 'create') setNewPosition(point)
    if (mode === 'polygon') setPolygon((points) => [...points, point])
    if (mode === 'select') {
      // Дверь меньше помещения и лежит на его границе, поэтому проверяем её первой
      const doors = objects.flatMap((o) => (o.doors ?? []).map((door: Door) => ({ ...door, owner: o.id })))
      const door = hitTest(doors, point)
      setSelectedId(door?.owner ?? object?.id)
      setSelectedDoorId(door?.id)
    }
  }

  const handleCreate = async (object: CreateObjectInput) => {
    await adminApi.createObject(building.id, floorId, object)
    setNewPosition(null)
    changeMode('select')
    onChanged()
  }

  const handleMove = useCallback(
    async (object: MapObject, position: Point) => {
      setError(null)
      try {
        await adminApi.updateObject(building.id, floorId, object.id, round(position))
        onChanged()
        return true
      } catch (err) {
        setError(saveErrorMessage(err))
        return false
      }
    },
    [building.id, floorId, onChanged],
  )

  const finishPolygon = async () => {
    setIsSaving(true)
    setError(null)
    try {
      const floor = data.objects.floors.find((f) => f.floor.id === floorId)?.floor
      const { id } = await adminApi.createPolygon(building.id, floorId, `Фон этажа ${floor?.name ?? ''}`.trim(), 0)
      const points = polygon.map((point, i) => ({ point_order: i, ...round(point) }))
      await adminApi.addPolygonPoints(building.id, floorId, id, points)
      changeMode('select')
      onChanged()
    } catch (err) {
      setError(saveErrorMessage(err))
    } finally {
      setIsSaving(false)
    }
  }

  // Esc отменяет начатое действие; открытая форма закрывается сама
  useEffect(() => {
    if (mode === 'select' || newPosition) return
    const cancel = (e: KeyboardEvent) => e.key === 'Escape' && changeMode('select')
    document.addEventListener('keydown', cancel)
    return () => document.removeEventListener('keydown', cancel)
  }, [mode, newPosition])

  const hint = MODES.find((m) => m.mode === mode)?.hint

  return (
    <main className="editor">
      <div className="editor-stage">
        <InteractiveCanvas
          data={data}
          floorId={floorId}
          onFloorChange={(id) => {
            setFloorId(id)
            setSelectedId(undefined)
            setPolygon([])
          }}
          onPick={handlePick}
          onMove={mode === 'move' ? handleMove : undefined}
          selectedId={selectedId}
          polygon={polygon}
          cursor={mode === 'create' || mode === 'polygon' ? 'crosshair' : undefined}
          editable
        />

        <div className="mode-buttons" role="toolbar" aria-label="Режимы редактора">
          {MODES.map(({ mode: value, icon, title }) => (
            <button
              key={value}
              type="button"
              onClick={() => changeMode(value)}
              className={`mode-button ${mode === value ? 'active' : ''}`}
              title={title}
              aria-label={title}
              aria-pressed={mode === value}
            >
              <span className="material-icons" aria-hidden="true">
                {icon}
              </span>
            </button>
          ))}
        </div>

        <div className="canvas-notice">
          {error && <Error message={error} />}
          {!error && hint && polygon.length < 3 && (
            <p className="canvas-hint" role="status">
              {hint}
            </p>
          )}
          {polygon.length >= 3 && (
            <button type="button" className="btn primary" onClick={finishPolygon} disabled={isSaving}>
              {isSaving ? 'Сохранение...' : 'Завершить полигон'}
            </button>
          )}
        </div>

        <button
          type="button"
          className="toggle-infobox-btn"
          aria-expanded={isInfoBoxVisible}
          onClick={() => setInfoBoxVisible((visible) => !visible)}
        >
          {isInfoBoxVisible ? 'Скрыть панель' : 'Показать панель'}
        </button>
      </div>

      {isInfoBoxVisible && <InfoBox building={building} object={selectedObject} door={selectedDoor} />}

      {newPosition && (
        <CreationModal position={newPosition} onClose={() => setNewPosition(null)} onSubmit={handleCreate} />
      )}
    </main>
  )
}

export default CanvasEditor
