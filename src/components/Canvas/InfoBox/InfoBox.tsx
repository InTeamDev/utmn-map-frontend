import { ReactNode } from 'react'
import { Building } from '../../../services/interfaces/building'
import { Door, Object as MapObject } from '../../../services/interfaces/object'
import { objectType } from '../../../utils/places'
import { OBJECT_TYPE_LABELS } from '../objectTypeLabels'
import styles from './InfoBox.module.css'

interface InfoBoxProps {
  building: Building
  object?: MapObject
  /** Дверь помещения object. */
  door?: Door
}

const Section: React.FC<{ title: string; rows: [string, ReactNode][] }> = ({ title, rows }) => (
  <section className={styles['info-section']}>
    <h2 className={styles['info-title']}>{title}</h2>
    <dl>
      {rows.map(([label, value]) => (
        <div className={styles['info-row']} key={label}>
          <dt className={styles['info-label']}>{label}</dt>
          <dd className={styles['info-value']}>{value || '-'}</dd>
        </div>
      ))}
    </dl>
  </section>
)

export const InfoBox: React.FC<InfoBoxProps> = ({ building, object, door }) => (
  <aside className={styles['info-box']} aria-label="Свойства">
    <Section
      title="Свойства корпуса"
      rows={[
        ['Имя', building.name],
        ['Адрес', building.address],
      ]}
    />
    {object && door && (
      <Section
        title="Свойства двери"
        rows={[
          ['Привязанный объект', object.name],
          ['Номер двери', `${object.doors.indexOf(door) + 1} из ${object.doors.length}`],
          ['Координаты', `X ${door.x} Y ${door.y}`],
          ['Размер', `${door.width} x ${door.height}`],
        ]}
      />
    )}
    {object && !door && (
      <Section
        title="Свойства объекта"
        rows={[
          ['Имя', object.name],
          ['Доп. информация', object.alias],
          ['Описание', object.description],
          ['Тип', OBJECT_TYPE_LABELS[objectType(object)]],
          ['Координаты', `X ${object.x} Y ${object.y}`],
          ['Размер', `${object.width} x ${object.height}`],
        ]}
      />
    )}
    {!object && <p className={styles['info-hint']}>Нажмите на объект или дверь, чтобы увидеть свойства.</p>}
  </aside>
)
