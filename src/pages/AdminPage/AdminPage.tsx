import React, { useEffect, useState } from 'react'
import BuildingGrid from '../../components/BuildingGrid/BuildingGrid'
import gridStyles from '../../components/BuildingGrid/BuildingGrid.module.css'
import CreateBuildingModal from '../../components/CreateBuildingModal/CreateBuildingModal'
import Error from '../../components/Error/Error'
import Header from '../../components/Header/Header'
import LoadingScreen from '../../components/LoadingScreen/LoadingScreen'
import { useBuildings } from '../../hooks/useBuildings'
import { adminApi } from '../../services/admin.api'
import { useAuth } from '../../services/auth/AuthContext'
import { Building } from '../../services/interfaces/building'
import pageStyles from '../BuildingsPage/BuildingsPage.module.css'
import styles from './AdminPage.module.css'

const AdminPage: React.FC = () => {
  const { logout } = useAuth()
  const { buildings, error, loading, reload } = useBuildings()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; building: Building } | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    const close = () => setContextMenu(null)
    const closeOnEscape = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('click', close)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  const handleDelete = async (building: Building) => {
    if (!window.confirm(`Удалить здание «${building.name}» вместе с планом? Вернуть его будет нельзя.`)) return
    setDeletingId(building.id)
    setDeleteError(null)
    try {
      await adminApi.deleteBuilding(building.id)
      reload()
    } catch {
      setDeleteError(`Не удалось удалить здание «${building.name}».`)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <Header title="Админ-панель" showLogOut onLogout={logout} />
      <main className={pageStyles.content}>
        <h2>Доступные строения</h2>
        {loading && <LoadingScreen text="Загрузка строений..." />}
        {error && <Error message="Не удалось загрузить список строений." onRetry={reload} />}
        {deleteError && <Error message={deleteError} />}
        {buildings && (
          <BuildingGrid
            buildings={buildings}
            basePath="/admin"
            deletingId={deletingId}
            onContextMenu={(e, building) => {
              e.preventDefault()
              setContextMenu({ x: e.clientX, y: e.clientY, building })
            }}
          >
            <button type="button" className={gridStyles.add} onClick={() => setIsModalOpen(true)}>
              + Создать корпус
            </button>
          </BuildingGrid>
        )}
      </main>

      {contextMenu && (
        <div className={styles.contextMenu} style={{ top: contextMenu.y, left: contextMenu.x }}>
          <button type="button" autoFocus onClick={() => handleDelete(contextMenu.building)}>
            Удалить здание
          </button>
        </div>
      )}

      {isModalOpen && (
        <CreateBuildingModal
          onSave={async (building) => {
            await adminApi.createBuilding(building)
            setIsModalOpen(false)
            reload()
          }}
          onCancel={() => setIsModalOpen(false)}
        />
      )}
    </>
  )
}

export default AdminPage
