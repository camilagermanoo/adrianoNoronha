import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  parseCatalogSettings,
  type CatalogSetting,
  type PhotoRef,
} from '../../data/tours/catalogSettings'
import {
  boatPhotosBucket,
  boatSettingsTable,
  isSupabaseConfigured,
  supabaseKey,
  supabaseUrl,
} from '../../lib/supabaseConfig'
import { resizeImage } from '../../utils/resizeImage'
import type { SettingChanges } from './editorState'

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
    async loadSettings(): Promise<CatalogSetting[]> {
      const { data, error } = await supabase.from(boatSettingsTable).select('*')
      if (error) throw error
      return parseCatalogSettings(data)
    },

    async saveChanges({ upserts, deletes }: SettingChanges, removedUploads: string[]) {
      if (upserts.length > 0) {
        const updatedAt = new Date().toISOString()
        const withTexts = upserts.some(({ values }) => values.texts)
        const { error } = await supabase.from(boatSettingsTable).upsert(
          upserts.map(({ key, values: { texts, ...values } }) => ({
            boat_id: key,
            ...values,
            ...(withTexts ? { texts: texts ?? null } : {}),
            updated_at: updatedAt,
          })),
        )
        if (error) throw error
      }
      if (deletes.length > 0) {
        const { error } = await supabase.from(boatSettingsTable).delete().in('boat_id', deletes)
        if (error) throw error
      }
      await removeUploads(removedUploads).catch(() => undefined)
    },

    async uploadPhoto(folder: string, file: File): Promise<PhotoRef> {
      const { blob, width, height } = await resizeImage(file)
      const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.webp`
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
