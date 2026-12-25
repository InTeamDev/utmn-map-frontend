import React from 'react'
import BuildingCard from '../../components/BuildingCard/BuildingCard'
import Error from '../../components/Error/Error'
import LoadingScreen from '../../components/LoadingScreen/LoadingScreen'
import TopBar from '../../components/TopBar/TopBar'
import { useBuildings } from '../../hooks/useBuildings'
import styles from './PublicPage.module.css'

const BuildingsPage: React.FC = () => {
  const { buildings, error, loading, reload } = useBuildings()

  return (
    <div className={`public ${styles.page}`}>
      <TopBar />
      <main className={styles.content}>
        <h1>Выберите здание</h1>
        <p>Покажем план по этажам и построим маршрут до аудитории.</p>
        {loading && <LoadingScreen text="Загружаем здания..." />}
        {error && <Error message="Не удалось загрузить список зданий." onRetry={reload} />}
        {buildings && !buildings.length && <p>Зданий пока нет.</p>}
        {buildings && buildings.length > 0 && (
          <ul className={styles.buildings}>
            {buildings.map((building) => (
              <li key={building.id}>
                <BuildingCard building={building} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

export default BuildingsPage
