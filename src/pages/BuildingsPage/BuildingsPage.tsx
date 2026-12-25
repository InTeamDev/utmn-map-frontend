import React from 'react'
import BuildingGrid from '../../components/BuildingGrid/BuildingGrid'
import Error from '../../components/Error/Error'
import Header from '../../components/Header/Header'
import LoadingScreen from '../../components/LoadingScreen/LoadingScreen'
import { useBuildings } from '../../hooks/useBuildings'
import styles from './BuildingsPage.module.css'

const BuildingsPage: React.FC = () => {
  const { buildings, error, loading, reload } = useBuildings()

  return (
    <>
      <Header title="UTMN MAP" />
      <main className={styles.content}>
        <h2>Выберите здание</h2>
        <p>Покажем план по этажам и построим маршрут до аудитории.</p>
        {loading && <LoadingScreen text="Загружаем здания..." />}
        {error && <Error message="Не удалось загрузить список зданий." onRetry={reload} />}
        {buildings &&
          (buildings.length ? <BuildingGrid buildings={buildings} basePath="/building" /> : <p>Зданий пока нет.</p>)}
      </main>
    </>
  )
}

export default BuildingsPage
