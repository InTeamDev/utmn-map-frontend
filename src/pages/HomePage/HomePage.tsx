import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import InteractiveCanvas from '../../components/Canvas/Canvas'
import Dropdown from '../../components/DropDown/DropDown'
import Error from '../../components/Error/Error'
import { Icon, IconName } from '../../components/icons'
import LoadingScreen from '../../components/LoadingScreen/LoadingScreen'
import RoutePanel from '../../components/RoutePanel/RoutePanel'
import TopBar from '../../components/TopBar/TopBar'
import { useBuildingData } from '../../hooks/useBuildingData'
import { api } from '../../services/public.api'
import { GetObjectsResponse, Object as MapObject } from '../../services/interfaces/object'
import { buildPlaces, floorLabel, objectType, Place, sortedFloors } from '../../utils/places'
import {
  connectedNodes,
  describeRoute,
  doorsInGraph,
  findBestRoute,
  indexNodes,
  Route,
  RouteError,
} from '../../utils/route'
import { Bounds, boundsOfPoints, boundsOfRects } from '../../utils/viewport'
import styles from './HomePage.module.css'

const HomePage: React.FC = () => {
  const { buildingId, objectId } = useParams<{ buildingId: string; objectId?: string }>()
  const { data, loading, reload } = useBuildingData(buildingId)

  return (
    <div className={`public ${styles.page}`}>
      {!data?.objects.floors.length && <TopBar />}
      {loading && <LoadingScreen text="Загружаем план здания..." />}
      {!loading && !data && (
        <main className={styles.message}>
          <Error message="Не удалось загрузить план здания." onRetry={reload} />
          <Link to="/">Выбрать другое здание</Link>
        </main>
      )}
      {data && !data.objects.floors.length && (
        <main className={styles.message}>
          <h1>{data.objects.building.name}</h1>
          <h2>Плана пока нет</h2>
          <p>Для этого здания ещё не добавили этажи.</p>
          <Link to="/" className="btn primary">
            Выбрать другое здание
          </Link>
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

const NOT_MAPPED = 'маршрут не размечен'

/** «3 этаж» → «Я на 3 этаже»; у этажей с другими названиями падеж не угадываем. */
const arrivedLabel = (floor: string) => {
  const number = floor.match(/^(-?\d+) этаж$/)?.[1]
  return number ? `Я на ${number} этаже` : `Дальше: ${floor}`
}

const objectIds = (place?: Place) => place?.objects.map((object) => object.id) ?? []

// Расчёт приблизительный, поэтому секунды не показываем
const formatTime = (seconds: number) => (seconds < 60 ? 'Меньше минуты' : `${Math.round(seconds / 60)} мин`)

const placeIcon = (place: Place): IconName | undefined => {
  const type = objectType(place.objects[0])
  return type === 'cabinet' ? undefined : type
}

const Navigator: React.FC<{ data: GetObjectsResponse; objectId?: string }> = ({ data, objectId }) => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const buildingId = data.objects.building.id
  const places = useMemo(() => buildPlaces(data, true), [data])
  const placeOf = (id?: string | null) => places.find((place) => place.objects.some((object) => object.id === id))

  // Маршрут и выбранное на плане помещение живут в адресе: ими можно поделиться, и они переживают обновление
  const from = placeOf(params.get('from'))
  const to = placeOf(params.get('to'))
  const picked = placeOf(objectId)
  const fromId = from?.id ?? null
  const toId = to?.id ?? null

  const [connected, setConnected] = useState<Set<string> | null>(null)
  // Пока граф не загружен, ничего плохого о местах не говорим
  const isNotMapped = useCallback(
    (place?: Place) => Boolean(place && connected && !doorsInGraph(place, connected).length),
    [connected],
  )
  // Лестницу выбирают на плане, в списке она появляется только уже выбранной
  const options = useMemo(
    () =>
      places
        .filter((place) => objectType(place.objects[0]) !== 'stair' || place.id === fromId || place.id === toId)
        .map((place) => ({
          value: place.id,
          label: place.label,
          hint: place.floorLabel,
          icon: placeIcon(place),
          note: isNotMapped(place) ? NOT_MAPPED : undefined,
          keywords: place.objects.map((o) => `${o.name} ${o.alias} ${o.description}`).join(' '),
        })),
    [places, fromId, toId, isNotMapped],
  )
  const [floorId, setFloorId] = useState<string>((from ?? to)?.floorId ?? sortedFloors(data)[0].floor.id)
  const [focus, setFocus] = useState<Bounds | null>(null)
  const [routeState, setRouteState] = useState<RouteState>({ status: 'idle' })
  const [attempt, setAttempt] = useState(0)
  // На телефоне поля готового маршрута свёрнуты в строку, чтобы не закрывать план
  const [isEditing, setIsEditing] = useState(false)
  // Участок маршрута, до которого дошёл человек
  const [leg, setLeg] = useState(0)

  const fromIds = useMemo(() => objectIds(from), [from])
  const toIds = useMemo(() => objectIds(to), [to])
  const route = routeState.status === 'ready' ? routeState.route : null

  useEffect(() => {
    let cancelled = false
    // Без пометок страница работает как обычно, поэтому об ошибке здесь не сообщаем
    api.getConnections(buildingId).then(
      ({ connections }) => !cancelled && setConnected(connectedNodes(connections ?? [])),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [buildingId])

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
        setIsEditing(false)
        setLeg(0)
        showRouteFloor(next, next.segments[0].floorId)
      })
      .catch((error) => !cancelled && setRouteState(errorState(error)))
    return () => {
      cancelled = true
    }
  }, [from, to, buildingId, attempt, showRouteFloor])

  const buildingPath = `/building/${buildingId}`

  const clearPicked = () => objectId && navigate({ pathname: buildingPath, search: params.toString() })

  const setRoute = (nextFrom?: Place, nextTo?: Place) => {
    const next = new URLSearchParams()
    if (nextFrom) next.set('from', nextFrom.objects[0].id)
    if (nextTo) next.set('to', nextTo.objects[0].id)
    navigate({ pathname: buildingPath, search: next.toString() }, { replace: true })
  }

  const chooseFrom = (id: string | null) => {
    const place = places.find((p) => p.id === id)
    setRoute(place, to)
    showPlace(place)
  }

  const chooseTo = (id: string | null) => {
    const place = places.find((p) => p.id === id)
    setRoute(from, place)
    showPlace(place)
  }

  /** Первое нажатие — откуда, второе — куда. При готовом маршруте нажатие начинает новый. */
  const clickPlace = (place: Place) => {
    if (isNotMapped(place)) {
      // Точкой маршрута такое место быть не может: показываем карточку с пояснением
      navigate({ pathname: `${buildingPath}/object/${place.objects[0].id}`, search: params.toString() })
    } else if (from && to) {
      // Без replace: если нажали случайно, прежний маршрут вернёт кнопка «Назад»
      navigate({ pathname: buildingPath, search: `from=${place.objects[0].id}` })
    } else if (!from) {
      // Второе нажатие на то же место не считаем концом маршрута: это двойной клик
      if (place !== to) setRoute(place, to)
    } else if (place !== from) {
      setRoute(from, place)
    }
  }

  const handlePick = (object?: MapObject) => {
    const place = placeOf(object?.id)
    if (place) clickPlace(place)
    else clearPicked()
  }

  const points = route && from && to ? describeRoute(route, from, to, data) : []
  // Каждый участок заканчивается своей точкой, и она на том же этаже
  const legFloorIds = points.slice(1).map((point) => point.floorId)
  // Этаж могли переключить вручную: тогда считаем, что человек на этом участке
  const shownLeg = legFloorIds[leg] === floorId ? leg : legFloorIds.indexOf(floorId)
  const nextLeg = (shownLeg < 0 ? leg : shownLeg) + 1
  const nextFloor = data.objects.floors.find(({ floor }) => floor.id === legFloorIds[nextLeg])?.floor

  const showLeg = (shown: Route, index: number) => {
    setLeg(index)
    showRouteFloor(shown, legFloorIds[index])
  }

  const steps = (route?.length ?? 0) / 5
  const services = places.filter((place) => {
    const type = objectType(place.objects[0])
    return place.floorId === floorId && !['cabinet', 'department', 'stair'].includes(type)
  })
  const notMapped = [from, to].find(isNotMapped)
  const hint = notMapped
    ? `Для места «${notMapped.label}» маршруты пока не размечены.`
    : from
      ? 'Теперь нажмите, куда идти.'
      : to
        ? 'Теперь нажмите, откуда идти.'
        : 'Нажмите на плане, откуда идти, а затем куда.'

  return (
    <main className={styles.container}>
      <section
        className={`${styles.search} ${route && !isEditing ? styles.collapsed : ''}`}
        aria-label="Построение маршрута"
      >
        <div className={styles.head}>
          <Link to="/" className={styles.iconButton} aria-label="Все здания" title="Все здания">
            <Icon name="back" />
          </Link>
          <div className={styles.building}>
            <h1>{data.objects.building.name}</h1>
            <p>{data.objects.building.address}</p>
          </div>
          {route && from && to && (
            <button
              type="button"
              className={styles.routeSummary}
              aria-label={`Изменить маршрут: ${from.label}, ${to.label}`}
              onClick={() => setIsEditing(true)}
            >
              <span>{from.label}</span>
              <span className={styles.summaryLine} />
              <span>{to.label}</span>
            </button>
          )}
        </div>

        <div className={styles.fields}>
          <div className={styles.inputs}>
            <Dropdown label="Откуда" marker="start" options={options} value={fromId} onChange={chooseFrom} />
            <Dropdown label="Куда" marker="end" options={options} value={toId} onChange={chooseTo} />
          </div>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Поменять направление"
            title="Поменять направление"
            disabled={!from && !to}
            onClick={() => setRoute(to, from)}
          >
            <Icon name="swap" />
          </button>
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

      <div className={`${styles.details} ${picked ? styles.hasPicked : ''}`}>
        {picked && (
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <p>
                <strong>{picked.label}</strong> <span>{picked.floorLabel}</span>
              </p>
              <button type="button" className={styles.iconButton} aria-label="Закрыть карточку" onClick={clearPicked}>
                <Icon name="close" />
              </button>
            </div>
            {isNotMapped(picked) ? (
              <p className={styles.hint}>Маршруты сюда пока не размечены.</p>
            ) : (
              <div className={styles.actions}>
                <button type="button" className="btn" onClick={() => chooseFrom(picked.id)}>
                  Отсюда
                </button>
                <button type="button" className="btn primary" onClick={() => chooseTo(picked.id)}>
                  Сюда
                </button>
              </div>
            )}
          </div>
        )}

        <div aria-live="polite" className={styles.status}>
          {routeState.status === 'loading' && <p className={styles.hint}>Строим маршрут...</p>}
          {routeState.status === 'error' && (
            <Error
              message={routeState.message}
              onRetry={routeState.canRetry ? () => setAttempt((n) => n + 1) : undefined}
            />
          )}
          {routeState.status === 'idle' && !picked && <p className={styles.hint}>{hint}</p>}
        </div>

        {route && from && to && (
          <div className={styles.route}>
            <RoutePanel
              points={points}
              time={formatTime(steps * 0.6)}
              steps={Math.max(10, Math.round(steps / 10) * 10)}
              floorId={floorId}
              next={
                nextFloor && {
                  label: arrivedLabel(floorLabel(nextFloor)),
                  onClick: () => showLeg(route, nextLeg),
                }
              }
              onSelectPoint={(_, index) => showLeg(route, Math.max(0, index - 1))}
              onClose={() => setRoute()}
            />
          </div>
        )}

        {!route && services.length > 0 && (
          <section className={styles.services} aria-labelledby="services-title">
            <h2 id="services-title">На этом этаже</h2>
            <ul>
              {services.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    aria-pressed={place === picked || place === from || place === to}
                    onClick={() => {
                      clickPlace(place)
                      showPlace(place)
                    }}
                  >
                    <span className={styles.serviceIcon}>
                      <Icon name={placeIcon(place) ?? 'building'} />
                    </span>
                    {place.label}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  )
}

export default HomePage
