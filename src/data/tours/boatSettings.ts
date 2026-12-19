import type { Picture } from 'vite-imagetools'
import type { BoatConfig } from './boats'

export type BoatPhotoRef = { builtin: number } | { url: string; width: number; height: number }

export interface BoatSetting {
  boatId: string
  archived: boolean | null
  prices: number[] | null
  photos: BoatPhotoRef[] | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isPositiveNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

function parsePhotoRef(value: unknown): BoatPhotoRef | null {
  if (!isRecord(value)) return null
  if (typeof value.builtin === 'number' && Number.isInteger(value.builtin) && value.builtin >= 0) {
    return { builtin: value.builtin }
  }
  if (
    typeof value.url === 'string' &&
    value.url.startsWith('https://') &&
    isPositiveNumber(value.width) &&
    isPositiveNumber(value.height)
  ) {
    return { url: value.url, width: value.width, height: value.height }
  }
  return null
}

export function parseBoatSettings(rows: unknown): BoatSetting[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((row) => {
    if (!isRecord(row) || typeof row.boat_id !== 'string') return []
    const prices =
      Array.isArray(row.prices) && row.prices.every(isPositiveNumber) ? row.prices : null
    const photos = Array.isArray(row.photos)
      ? row.photos.map(parsePhotoRef).filter((photo) => photo !== null)
      : null
    return [
      {
        boatId: row.boat_id,
        archived: typeof row.archived === 'boolean' ? row.archived : null,
        prices,
        photos,
      },
    ]
  })
}

export function uploadedPicture({
  url,
  width,
  height,
}: {
  url: string
  width: number
  height: number
}): Picture {
  return {
    img: { src: url, w: width, h: height },
    sources: { webp: `${url} ${width}w` },
  }
}

export function resolvePhotos(boat: BoatConfig, refs: BoatPhotoRef[]): Picture[] {
  return refs.flatMap((ref) => {
    if ('builtin' in ref) {
      const photo = boat.option.photos[ref.builtin]
      return photo ? [photo] : []
    }
    return [uploadedPicture(ref)]
  })
}

function applySetting(boat: BoatConfig, setting: BoatSetting): BoatConfig {
  const { option } = boat
  const prices =
    setting.prices && option.prices && setting.prices.length === option.prices.length
      ? option.prices.map((price, index) => ({ ...price, amount: setting.prices![index] }))
      : option.prices
  const resolvedPhotos = setting.photos ? resolvePhotos(boat, setting.photos) : []
  const photos = resolvedPhotos.length > 0 ? resolvedPhotos : option.photos

  return {
    ...boat,
    archived: setting.archived ?? boat.archived,
    option: { ...option, prices, photos },
  }
}

export function applyBoatSettings(boats: BoatConfig[], settings: BoatSetting[]): BoatConfig[] {
  if (settings.length === 0) return boats
  const byId = new Map(settings.map((setting) => [setting.boatId, setting]))
  return boats.map((boat) => {
    const setting = byId.get(boat.option.id)
    return setting ? applySetting(boat, setting) : boat
  })
}
