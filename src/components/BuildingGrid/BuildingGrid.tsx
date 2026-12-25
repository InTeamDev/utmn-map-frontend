import React, { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Building } from '../../services/interfaces/building'
import styles from './BuildingGrid.module.css'

interface BuildingGridProps {
  buildings: Building[]
  basePath: string
  deletingId?: string | null
  onContextMenu?: (e: React.MouseEvent, building: Building) => void
  children?: ReactNode
}

const BuildingGrid: React.FC<BuildingGridProps> = ({ buildings, basePath, deletingId, onContextMenu, children }) => (
  <ul className={styles.grid}>
    {buildings.map((building) => (
      <li key={building.id}>
        <Link
          className={`${styles.card} ${building.id === deletingId ? styles.deleting : ''}`}
          to={`${basePath}/${building.id}`}
          onContextMenu={onContextMenu && ((e) => onContextMenu(e, building))}
        >
          <span className={styles.name}>{building.name}</span>
          <span className={styles.address}>{building.address || 'Адрес не указан'}</span>
        </Link>
      </li>
    ))}
    {children && <li>{children}</li>}
  </ul>
)

export default BuildingGrid
