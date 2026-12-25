import React, { useState } from 'react'
import { saveErrorMessage } from '../../utils/apiError'
import Modal from '../Modal/Modal'

interface CreateBuildingModalProps {
  onSave: (building: { name: string; address: string }) => Promise<void>
  onCancel: () => void
}

const CreateBuildingModal: React.FC<CreateBuildingModalProps> = ({ onSave, onCancel }) => {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!name.trim() || !address.trim()) {
      setError('Укажите название и адрес.')
      return
    }
    setIsSubmitting(true)
    setError(null)
    try {
      await onSave({ name: name.trim(), address: address.trim() })
    } catch (err) {
      setError(saveErrorMessage(err))
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      title="Создать корпус"
      submitLabel="Создать"
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onClose={onCancel}
    >
      <div className="field">
        <label htmlFor="building-name">Название</label>
        <input id="building-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="building-address">Адрес</label>
        <input id="building-address" value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
    </Modal>
  )
}

export default CreateBuildingModal
