import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  parseBoatSettings,
  type BoatPhotoRef,
  type BoatSetting,
} from '../../data/tours/boatSettings'
import {
  boatPhotosBucket,
  boatSettingsTable,
  isSupabaseConfigured,
  supabaseKey,
  supabaseUrl,
} from '../../lib/supabaseConfig'
import { resizeImage } from '../../utils/resizeImage'
import type { BoatEditorValues } from './BoatEditor'

let client: SupabaseClient | null = null

export function getAdminClient() {
  if (!isSupabaseConfigured) return null
  client ??= createClient(supabaseUrl, supabaseKey)
  return client
}

const publicPrefix = `/storage/v1/object/public/${boatPhotosBucket}/`

export function storagePath(url: string) {
  const index = url.indexOf(publicPrefix)
  return index === -1 ? null : decodeURIComponent(url.slice(index + publicPrefix.length))
}

export function createAdminApi(supabase: SupabaseClient) {
  const removeUploads = async (urls: string[]) => {
    const paths = urls.map(storagePath).filter((path) => path !== null)
    if (paths.length > 0) await supabase.storage.from(boatPhotosBucket).remove(paths)
  }

  return {
    async loadSettings(): Promise<BoatSetting[]> {
      const { data, error } = await supabase
        .from(boatSettingsTable)
        .select('boat_id,archived,prices,photos')
      if (error) throw error
      return parseBoatSettings(data)
    },

    async saveSetting(boatId: string, values: BoatEditorValues, removedUploads: string[]) {
      const isEmpty = values.archived === null && values.prices === null && values.photos === null
      const { error } = isEmpty
        ? await supabase.from(boatSettingsTable).delete().eq('boat_id', boatId)
        : await supabase.from(boatSettingsTable).upsert({
            boat_id: boatId,
            ...values,
            updated_at: new Date().toISOString(),
          })
      if (error) throw error
      await removeUploads(removedUploads).catch(() => undefined)
    },

    async resetSetting(boatId: string, uploads: string[]) {
      const { error } = await supabase.from(boatSettingsTable).delete().eq('boat_id', boatId)
      if (error) throw error
      await removeUploads(uploads).catch(() => undefined)
    },

    async uploadPhoto(boatId: string, file: File): Promise<BoatPhotoRef> {
      const { blob, width, height } = await resizeImage(file)
      const path = `${boatId}/${Date.now()}-${crypto.randomUUID()}.webp`
      const bucket = supabase.storage.from(boatPhotosBucket)
      const { error } = await bucket.upload(path, blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
      })
      if (error) throw error
      return { url: bucket.getPublicUrl(path).data.publicUrl, width, height }
    },
  }
}

export type AdminApi = ReturnType<typeof createAdminApi>
