export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? ''
export const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
export const isSupabaseConfigured = supabaseUrl.startsWith('https://') && supabaseKey.length > 0

export const boatSettingsTable = 'boat_settings'
export const boatPhotosBucket = 'boat-photos'

export async function fetchBoatSettingsRows(signal?: AbortSignal): Promise<unknown> {
  if (!isSupabaseConfigured) return []
  const response = await fetch(
    `${supabaseUrl}/rest/v1/${boatSettingsTable}?select=boat_id,archived,prices,photos`,
    { headers: { apikey: supabaseKey }, signal },
  )
  if (!response.ok) throw new Error(`Supabase respondeu ${response.status}`)
  return response.json()
}
