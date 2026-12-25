import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import InteractiveCanvas from '../../components/Canvas/Canvas'
import Dropdown from '../../components/DropDown/DropDown'
import Error from '../../components/Error/Error'
import Header from '../../components/Header/Header'
import LoadingScreen from '../../components/LoadingScreen/LoadingScreen'
import { OBJECT_ICONS } from '../../components/objectIcons'
import RoutePanel from '../../components/RoutePanel/RoutePanel'
import { useBuildingData } from '../../hooks/useBuildingData'
import { api } from '../../services/public.api'
import { GetObjectsResponse, Object as MapObject } from '../../services/interfaces/object'
import { buildPlaces, objectType, Place, sortedFloors } from '../../utils/places'
import { describeRoute, findBestRoute, indexNodes, Route, RouteError } from '../../utils/route'
import { Bounds, boundsOfPoints, boundsOfRects } from '../../utils/viewport'
import styles from './HomePage.module.css'

const BACK = { to: '/', label: 'Все здания' }

const HomePage: React.FC = () => {
  const { buildingId, objectId } = useParams<{ buildingId: string; objectId?: string }>()
  const { data, loading, reload } = useBuildingData(buildingId)

  return (
    <div className={styles.page}>
      <Header title={data?.objects.building.name || 'UTMN MAP'} back={BACK} />
      {loading && <LoadingScreen text="Загружаем план здания..." />}
      {!loading && !data && (
        <main className={styles.message}>
          <Error message="Не удалось загрузить план здания." onRetry={reload} />
        </main>
      )}
      {data && !data.objects.floors.length && (
        <main className={styles.message}>
          <h2>Плана пока нет</h2>
          <p>Для этого здания ещё не добавили этажи.</p>
        </main>
      )}
      {data && data.objects.floors.length > 0 && (
        <Navigator key={data.objects.building.id} data={data} objectId={objectId} />
      )}
    </div>
  )
}

type RouteState =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; route: Route }
  | { status: 'error'; message: string; canRetry: boolean }

const errorState = (error: unknown): RouteState => {
  if (error instanceof RouteError && error.code === 'same-place') {
    return { status: 'error', message: 'Вы выбрали одно и то же место. Укажите другую точку.', canRetry: false }
  }
  if (error instanceof RouteError && error.code === 'not-mapped' && error.place) {
    const message = `Для места «${error.place.label}» маршруты пока не размечены.`
    return { status: 'error', message, canRetry: false }
  }
  return { status: 'error', message: 'Не удалось построить маршрут.', canRetry: true }
}

const objectIds = (place?: Place) => place?.objects.map((object) => object.id) ?? []

const formatTime = (seconds: number) =>
  seconds < 60 ? `${seconds} сек` : `${Math.floor(seconds / 60)} мин ${seconds % 60} сек`

const Navigator: React.FC<{ data: GetObjectsResponse; objectId?: string }> = ({ data, objectId }) => {
  const navigate = useNavigate()
  const buildingId = data.objects.building.id
  const places = useMemo(() => buildPlaces(data), [data])
  const options = useMemo(
    () =>
      places.map((place) => ({
        value: place.id,
        label: place.label,
        hint: place.floorLabel,
        icon: OBJECT_ICONS[objectType(place.objects[0])],
        keywords: place.objects.map((o) => `${o.name} ${o.alias} ${o.description}`).join(' '),
      })),
    [places],
  )

  const [fromId, setFromId] = useState<string | null>(null)
  const [toId, setToId] = useState<string | null>(null)
  const [floorId, setFloorId] = useState<string>(sortedFloors(data)[0].floor.id)
  const [focus, setFocus] = useState<Bounds | null>(null)
  const [routeState, setRouteState] = useState<RouteState>({ status: 'idle' })
  const [attempt, setAttempt] = useState(0)

  const from = places.find((place) => place.id === fromId)
  const to = places.find((place) => place.id === toId)
  // Выбранное на плане помещение живёт в адресе, чтобы ссылкой на него можно было поделиться
  const picked = places.find((place) => place.objects.some((object) => object.id === objectId))
  const fromIds = useMemo(() => objectIds(from), [from])
  const toIds = useMemo(() => objectIds(to), [to])
  const route = routeState.status === 'ready' ? routeState.route : null

  useEffect(() => {
    const floor = data.objects.floors.find(({ objects }) => objects.some((object) => object.id === objectId))
    if (floor) setFloorId(floor.floor.id)
  }, [data, objectId])

  const showPlace = useCallback((place?: Place) => {
    if (!place) return
    setFloorId(place.floorId)
    setFocus(boundsOfRects(place.objects))
  }, [])

  const showRouteFloor = useCallback((shown: Route, id: string) => {
    setFloorId(id)
    const points = shown.segments.filter((segment) => segment.floorId === id).flatMap((segment) => segment.points)
    setFocus(boundsOfPoints(points))
  }, [])

  useEffect(() => {
    if (!from || !to) {
      setRouteState({ status: 'idle' })
      return
    }
    // Пользователь мог сменить точки, пока ждали ответ: такой ответ уже не нужен
    let cancelled = false
    const requestEdges = async (start_node_id: string, end_node_id: string) =>
      (await api.buildRoute(buildingId, { start_node_id, end_node_id })).edges ?? []

    setRouteState({ status: 'loading' })
    Promise.all([api.getGraphNodes(buildingId), api.getConnections(buildingId)])
      .then(([{ nodes }, { connections }]) =>
        findBestRoute(from, to, indexNodes(nodes ?? []), connections ?? [], requestEdges),
      )
      .then((next) => {
        if (cancelled) return
        setRouteState({ status: 'ready', route: next })
        showRouteFloor(next, next.segments[0].floorId)
      })
      .catch((error) => !cancelled && setRouteState(errorState(error)))
    return () => {
      cancelled = true
    }
  }, [from, to, buildingId, attempt, showRouteFloor])

  const clearPicked = () => objectId && navigate(`/building/${buildingId}`)

  const choose = (setter: (id: string | null) => void) => (id: string | null) => {
    setter(id)
    clearPicked()
    showPlace(places.find((place) => place.id === id))
  }

  const handlePick = (object?: MapObject) => {
    if (object) navigate(`/building/${buildingId}/object/${object.id}`)
    else clearPicked()
  }

  const steps = Math.round((route?.length ?? 0) / 5)

  return (
    <main className={styles.container}>
      <section className={styles.navigationPanel} aria-label="Построение маршрута">
        <Dropdown label="Откуда" options={options} value={fromId} onChange={choose(setFromId)} />
        <Dropdown label="Куда" options={options} value={toId} onChange={choose(setToId)} />

        {picked && (
          <div className={styles.card}>
            <p>
              <strong>{picked.label}</strong>, {picked.floorLabel}
            </p>
            <div className={styles.actions}>
              <button type="button" className="btn" onClick={() => choose(setFromId)(picked.id)}>
                Отсюда
              </button>
              <button type="button" className="btn primary" onClick={() => choose(setToId)(picked.id)}>
                Сюда
              </button>
            </div>
          </div>
        )}

        <div aria-live="polite">
          {routeState.status === 'loading' && <p className={styles.hint}>Строим маршрут...</p>}
          {routeState.status === 'error' && (
            <Error
              message={routeState.message}
              onRetry={routeState.canRetry ? () => setAttempt((n) => n + 1) : undefined}
            />
          )}
          {routeState.status === 'idle' && !picked && (
            <p className={styles.hint}>Выберите две точки в полях или нажмите на помещение на плане.</p>
          )}
        </div>
      </section>

      <InteractiveCanvas
        data={data}
        floorId={floorId}
        onFloorChange={setFloorId}
        onPick={handlePick}
        route={route}
        fromIds={fromIds}
        toIds={toIds}
        selectedId={objectId}
        focus={focus}
      />

      {route && from && to && (
        <div className={styles.routePanel}>
          <RoutePanel
            points={describeRoute(route, from, to, data)}
            time={formatTime(Math.round(steps * 0.6))}
            steps={steps}
            floorId={floorId}
            onSelectPoint={(point) => showRouteFloor(route, point.floorId)}
            onReverse={() => {
              setFromId(toId)
              setToId(fromId)
            }}
            onClose={() => {
              setFromId(null)
              setToId(null)
            }}
          />
        </div>
      )}
    </main>
  )
}

export default HomePage
