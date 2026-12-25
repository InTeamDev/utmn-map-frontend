import React from 'react'
import { Link } from 'react-router-dom'
import { useBuildingData } from '../../hooks/useBuildingData'
import { Building } from '../../services/interfaces/building'
import { FloorWithData } from '../../services/interfaces/floor'
import { sortedFloors } from '../../utils/places'
import { boundsOfRects } from '../../utils/viewport'
import { Icon } from '../icons'
import styles from './BuildingCard.module.css'

const PlanOutline: React.FC<{ floor: FloorWithData }> = ({ floor }) => {
  const bounds = boundsOfRects(floor.objects)
  if (!bounds) return null
  const { minX, minY, maxX, maxY } = bounds
  return (
    <svg viewBox={`${minX - 10} ${minY - 10} ${maxX - minX + 20} ${maxY - minY + 20}`} aria-hidden="true">
      {floor.background.map(({ id, points }) => (
        <polygon key={id} className={styles.corridor} points={(points ?? []).map((p) => `${p.x},${p.y}`).join(' ')} />
      ))}
      {floor.objects.map(({ id, x, y, width, height }) => (
        <rect key={id} className={styles.room} x={x} y={y} width={width} height={height} />
      ))}
    </svg>
  )
}

const floorsLabel = (count: number) => {
  const form = new Intl.PluralRules('ru').select(count)
  return `${count} ${form === 'one' ? 'этаж' : form === 'few' ? 'этажа' : 'этажей'}`
}

/** Карточка здания с настоящим контуром нижнего этажа вместо фотографии. */
const BuildingCard: React.FC<{ building: Building }> = ({ building }) => {
  const { data } = useBuildingData(building.id)
  const floors = data ? sortedFloors(data) : []

  return (
    <Link to={`/building/${building.id}`} className={styles.card}>
      <span className={styles.plan}>
        {floors.length > 0 ? <PlanOutline floor={floors[0]} /> : <Icon name="building" size={48} />}
      </span>
      <span className={styles.text}>
        <span className={styles.name}>{building.name}</span>
        <span className={styles.address}>{building.address || 'Адрес не указан'}</span>
        {data && <span className={styles.floors}>{floors.length ? floorsLabel(floors.length) : 'Плана пока нет'}</span>}
      </span>
    </Link>
  )
}

export default BuildingCard
