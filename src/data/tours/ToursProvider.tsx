import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchBoatSettingsRows } from '../../lib/supabaseConfig'
import { parseCatalogSettings, type CatalogSetting } from './catalogSettings'
import { ToursContext } from './context'
import { buildTours } from './index'

const CACHE_KEY = 'boatSettings'

function readCache(): CatalogSetting[] {
  try {
    const cached = localStorage.getItem(CACHE_KEY)
    return cached ? parseCatalogSettings(JSON.parse(cached)) : []
  } catch {
    return []
  }
}

function writeCache(rows: unknown) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(rows))
  } catch {
    return
  }
}

interface ToursProviderProps {
  children: ReactNode
  loadSettings?: (signal: AbortSignal) => Promise<unknown>
}

export function ToursProvider({
  children,
  loadSettings = fetchBoatSettingsRows,
}: ToursProviderProps) {
  const [settings, setSettings] = useState<CatalogSetting[]>(readCache)

  useEffect(() => {
    const controller = new AbortController()
    loadSettings(controller.signal)
      .then((rows) => {
        if (!Array.isArray(rows)) return
        writeCache(rows)
        setSettings(parseCatalogSettings(rows))
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [loadSettings])

  const value = useMemo(() => buildTours(settings), [settings])

  return <ToursContext.Provider value={value}>{children}</ToursContext.Provider>
}
