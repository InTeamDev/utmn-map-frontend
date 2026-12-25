import React from 'react'
import { RoutePoint } from '../../utils/route'
import { Icon } from '../icons'
import styles from './RoutePanel.module.css'

interface RoutePanelProps {
  points: RoutePoint[]
  time: string
  steps: number
  /** Этаж, который сейчас на экране: его точки выделены. */
  floorId: string
  /** Кнопка перехода к следующему участку; на последнем её нет. */
  next?: { label: string; onClick: () => void }
  onSelectPoint: (point: RoutePoint, index: number) => void
  onClose: () => void
}

const RoutePanel: React.FC<RoutePanelProps> = ({ points, time, steps, floorId, next, onSelectPoint, onClose }) => (
  <section className={styles.panel} aria-label="Маршрут">
    <div className={styles.summary}>
      <p>
        <strong className={styles.time}>{time}</strong> <span className={styles.steps}>около {steps} шагов</span>
      </p>
      <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Закрыть маршрут">
        <Icon name="close" />
      </button>
    </div>
    {next && (
      <button type="button" className={`btn primary ${styles.next}`} onClick={next.onClick}>
        {next.label}
      </button>
    )}
    {!next && points.length > 2 && (
      <p className={styles.lastLeg} role="status">
        Последний участок: до «{points[points.length - 1].label}»
      </p>
    )}
    <ol className={styles.pointsList}>
      {points.map((point, idx) => (
        <li key={idx} className={point.floorId === floorId ? styles.currentFloor : undefined}>
          <button type="button" className={styles.pointRow} onClick={() => onSelectPoint(point, idx)}>
            <span className={`${styles.marker} ${styles[point.type]}`}>
              {point.type === 'intermediate' && <Icon name="stair" size={16} />}
            </span>
            <span className={styles.pointText}>
              <span className={styles.pointLabel}>{point.label}</span>{' '}
              <span className={styles.pointDesc}>{point.description}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  </section>
)

export default RoutePanel
