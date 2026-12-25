import React from 'react'
import { useParams } from 'react-router-dom'
import CanvasEditor from '../../components/Canvas/CanvasEditor'
import Error from '../../components/Error/Error'
import Header from '../../components/Header/Header'
import LoadingScreen from '../../components/LoadingScreen/LoadingScreen'
import { useBuildingData } from '../../hooks/useBuildingData'
import styles from '../HomePage/HomePage.module.css'

const BACK = { to: '/admin', label: 'К списку' }

const BuildingDetails: React.FC = () => {
  const { buildingId } = useParams<{ buildingId: string }>()
  const { data, error, loading, reload } = useBuildingData(buildingId)
  const building = data?.objects.building

  return (
    <div className={styles.page}>
      <Header
        title={building ? `Редактирование ${building.name}, ${building.address}` : 'Редактирование'}
        back={BACK}
      />
      {loading && <LoadingScreen text="Загрузка информации о строении..." />}
      {error && (
        <main className={styles.message}>
          <Error message="Не удалось загрузить план здания." onRetry={reload} />
        </main>
      )}
      {data && !data.objects.floors.length && (
        <main className={styles.message}>
          <h2>Плана пока нет</h2>
          <p>В этом корпусе нет этажей. Добавить объект можно только на этаж.</p>
        </main>
      )}
      {data && data.objects.floors.length > 0 && (
        <CanvasEditor key={data.objects.building.id} data={data} onChanged={reload} />
      )}
    </div>
  )
}

export default BuildingDetails
