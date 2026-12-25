import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/public.api'
import { Building } from '../services/interfaces/building'

export function useBuildings() {
  const [buildings, setBuildings] = useState<Building[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(false)
    api
      .getBuildings()
      .then((response) => !cancelled && setBuildings(response.buildings ?? []))
      .catch(() => !cancelled && setError(true))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { buildings, error, loading: !buildings && !error, reload }
}
