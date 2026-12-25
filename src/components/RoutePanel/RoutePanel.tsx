import React from 'react'
import { RoutePoint } from '../../utils/route'
import styles from './RoutePanel.module.css'

interface RoutePanelProps {
  points: RoutePoint[]
  time: string
  steps: number
  /** Этаж, который сейчас на экране: его точки выделены. */
  floorId: string
  onSelectPoint: (point: RoutePoint) => void
  onReverse: () => void
  onClose: () => void
}

const CIRCLES = {
  start: styles.startCircle,
  intermediate: styles.intermediateCircle,
  end: styles.endCircle,
}

const RoutePanel: React.FC<RoutePanelProps> = ({ points, time, steps, floorId, onSelectPoint, onReverse, onClose }) => (
  <section className={styles.panel} aria-label="Маршрут">
    <ol className={styles.pointsList}>
      {points.map((point, idx) => (
        <li key={idx}>
          <button
            type="button"
            className={`${styles.pointRow} ${point.floorId === floorId ? styles.currentFloor : ''}`}
            onClick={() => onSelectPoint(point)}
          >
            <span className={CIRCLES[point.type]} />
            <span>
              <span className={styles.pointLabel}>{point.label}</span>{' '}
              <span className={styles.pointDesc}>{point.description}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
    <div className={styles.footer}>
      <div className={styles.routeInfo}>
        <span>⏰ ~{time}</span>
        <span>🥾 Шагов: {steps}</span>
      </div>
      <button type="button" className={styles.reverseBtn} onClick={onReverse} aria-label="Поменять направление">
        <span aria-hidden="true">↕️</span>
      </button>
      <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Закрыть маршрут">
        <span aria-hidden="true">✖️</span>
      </button>
    </div>
  </section>
)

export default RoutePanel
