import React, { useState } from 'react'
import { CreateObjectInput, ObjectType, OBJECT_TYPE_TO_ID } from '../../../services/interfaces/object'
import { saveErrorMessage } from '../../../utils/apiError'
import { Point } from '../../../utils/viewport'
import Modal from '../../Modal/Modal'
import { OBJECT_TYPE_LABELS } from '../objectTypeLabels'
import styles from './CreateObjectModal.module.css'

interface CreationModalProps {
  position: Point
  onClose: () => void
  onSubmit: (data: CreateObjectInput) => Promise<void>
}

const NUMBERS = [
  ['x', 'X'],
  ['y', 'Y'],
  ['width', 'Ширина'],
  ['height', 'Высота'],
] as const

const round = (value: number) => String(Math.round(value * 10) / 10)

export const CreationModal: React.FC<CreationModalProps> = ({ position, onClose, onSubmit }) => {
  const [form, setForm] = useState({
    name: '',
    alias: '',
    description: '',
    x: round(position.x),
    y: round(position.y),
    width: '60',
    height: '60',
    type: 'cabinet',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const field = (name: keyof typeof form) => ({
    id: `object-${name}`,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [name]: e.target.value })),
  })

  const handleSubmit = async () => {
    const numbers = { x: Number(form.x), y: Number(form.y), width: Number(form.width), height: Number(form.height) }
    if (!form.name.trim() || !form.alias.trim()) return setError('Укажите название и алиас.')
    if (!form.x || !form.y || !Object.values(numbers).every(Number.isFinite)) return setError('Укажите координаты.')
    if (numbers.width < 1 || numbers.height < 1) return setError('Ширина и высота должны быть не меньше 1.')

    setIsSubmitting(true)
    setError(null)
    try {
      await onSubmit({
        ...numbers,
        name: form.name.trim(),
        alias: form.alias.trim(),
        description: form.description.trim(),
        object_type_id: OBJECT_TYPE_TO_ID[form.type as ObjectType],
      })
    } catch (err) {
      setError(saveErrorMessage(err))
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      title="Создать объект"
      submitLabel="Создать"
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <div className="field">
        <label htmlFor="object-name">Название</label>
        <input {...field('name')} />
      </div>
      <div className="field">
        <label htmlFor="object-alias">Алиас</label>
        <input {...field('alias')} />
      </div>
      <div className="field">
        <label htmlFor="object-type">Тип</label>
        <select {...field('type')}>
          {Object.entries(OBJECT_TYPE_LABELS).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.numbers}>
        {NUMBERS.map(([name, label]) => (
          <div className="field" key={name}>
            <label htmlFor={`object-${name}`}>{label}</label>
            <input type="number" step="any" {...field(name)} />
          </div>
        ))}
      </div>
      <div className="field">
        <label htmlFor="object-description">Описание</label>
        <textarea rows={2} {...field('description')} />
      </div>
    </Modal>
  )
}
