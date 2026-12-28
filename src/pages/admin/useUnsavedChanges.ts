import { useCallback, useEffect, useState } from 'react'

export const UNSAVED_MESSAGE =
  'Você tem alterações que ainda não foram salvas. Quer sair mesmo assim?'

export function useUnsavedChanges() {
  const [dirtyTours, setDirtyTours] = useState<string[]>([])
  const hasUnsaved = dirtyTours.length > 0

  const onDirtyChange = useCallback((tourId: string, dirty: boolean) => {
    setDirtyTours((current) => {
      if (dirty === current.includes(tourId)) return current
      return dirty ? [...current, tourId] : current.filter((id) => id !== tourId)
    })
  }, [])

  useEffect(() => {
    if (!hasUnsaved) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = UNSAVED_MESSAGE
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasUnsaved])

  return { hasUnsaved, onDirtyChange }
}
