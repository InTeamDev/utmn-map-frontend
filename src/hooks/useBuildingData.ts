import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/public.api'
import { GetObjectsResponse } from '../services/interfaces/object'

export function useBuildingData(buildingId: string | undefined) {
  const [data, setData] = useState<GetObjectsResponse | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!buildingId) return
    let cancelled = false
    setError(false)
    api
      .getObjects(buildingId)
      .then((next) => !cancelled && setData(next))
      .catch(() => {
        if (cancelled) return
        setData(null)
        setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [buildingId, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { data, error, loading: !data && !error, reload }
}
