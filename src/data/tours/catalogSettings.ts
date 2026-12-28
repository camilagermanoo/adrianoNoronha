import type { Picture } from 'vite-imagetools'
import { locales, type Localized } from '../../i18n/locales'
import type { Tour, TourOption } from '../../types'
import { privateBoats, type BoatConfig } from './boats'

export type PhotoRef =
  { builtin: number; source?: string } | { url: string; width: number; height: number }

export interface TextOverrides {
  summary?: Localized
  description?: Localized
  priceNote?: Localized
  includes?: Localized<string[]>
}

export interface SettingValues {
  archived: boolean | null
  prices: number[] | null
  photos: PhotoRef[] | null
  texts?: TextOverrides | null
}

export interface CatalogSetting extends SettingValues {
  key: string
  updatedAt?: string
}

export const PRIVATE_BOATS_TOUR_ID = 'lanchas-privativas'

export const tourKey = (tourId: string) => `tour:${tourId}`
export const coverKey = (tourId: string) => `cover:${tourId}`
export const optionKey = (tourId: string, optionId: string) => `option:${tourId}/${optionId}`

export const GALLERY_SOURCE = 'gallery'
export const optionSource = (optionId: string) => `option:${optionId}`

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isPositiveNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

function parsePhotoRef(value: unknown): PhotoRef | null {
  if (!isRecord(value)) return null
  if (typeof value.builtin === 'number' && Number.isInteger(value.builtin) && value.builtin >= 0) {
    return typeof value.source === 'string' && value.source.length > 0
      ? { builtin: value.builtin, source: value.source }
      : { builtin: value.builtin }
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

const MAX_TEXT_LENGTH = 4000

function parseLocalizedText(value: unknown): Localized | undefined {
  if (!isRecord(value)) return undefined
  const entries = locales.map((locale) => value[locale])
  if (!entries.every((entry) => typeof entry === 'string' && entry.trim().length > 0)) {
    return undefined
  }
  return Object.fromEntries(
    locales.map((locale) => [locale, (value[locale] as string).trim().slice(0, MAX_TEXT_LENGTH)]),
  ) as Localized
}

function parseLocalizedList(value: unknown): Localized<string[]> | undefined {
  if (!isRecord(value)) return undefined
  const lists = locales.map((locale) => value[locale])
  if (
    !lists.every((list) => Array.isArray(list) && list.every((item) => typeof item === 'string'))
  ) {
    return undefined
  }
  const cleaned = Object.fromEntries(
    locales.map((locale) => [
      locale,
      (value[locale] as string[])
        .map((item) => item.trim().slice(0, MAX_TEXT_LENGTH))
        .filter((item) => item.length > 0),
    ]),
  ) as Localized<string[]>
  return locales.every((locale) => cleaned[locale].length > 0) ? cleaned : undefined
}

function parseTexts(value: unknown): TextOverrides | null {
  if (!isRecord(value)) return null
  const texts: TextOverrides = {}
  const summary = parseLocalizedText(value.summary)
  const description = parseLocalizedText(value.description)
  const priceNote = parseLocalizedText(value.priceNote)
  const includes = parseLocalizedList(value.includes)
  if (summary) texts.summary = summary
  if (description) texts.description = description
  if (priceNote) texts.priceNote = priceNote
  if (includes) texts.includes = includes
  return Object.keys(texts).length > 0 ? texts : null
}

export function parseCatalogSettings(rows: unknown): CatalogSetting[] {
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
        key: row.boat_id,
        archived: typeof row.archived === 'boolean' ? row.archived : null,
        prices,
        photos,
        texts: parseTexts(row.texts),
        ...(typeof row.updated_at === 'string' && !Number.isNaN(Date.parse(row.updated_at))
          ? { updatedAt: row.updated_at }
          : {}),
      },
    ]
  })
}

export type SettingsLookup = (key: string) => CatalogSetting | undefined

export function settingsLookup(settings: CatalogSetting[]): SettingsLookup {
  const byKey = new Map(settings.map((setting) => [setting.key, setting]))
  return (key) => byKey.get(key)
}

export function optionSetting(lookup: SettingsLookup, tourId: string, optionId: string) {
  return (
    lookup(optionKey(tourId, optionId)) ??
    (tourId === PRIVATE_BOATS_TOUR_ID ? lookup(optionId) : undefined)
  )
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

export function resolvePhotos(base: Picture[], refs: PhotoRef[]): Picture[] {
  return refs.flatMap((ref) => {
    if ('builtin' in ref) {
      const photo = base[ref.builtin]
      return photo ? [photo] : []
    }
    return [uploadedPicture(ref)]
  })
}

function overridePhotos(base: Picture[], setting?: CatalogSetting) {
  const resolved = setting?.photos ? resolvePhotos(base, setting.photos) : []
  return resolved.length > 0 ? resolved : base
}

function overridePrices(option: TourOption, setting?: CatalogSetting) {
  return setting?.prices && option.prices && setting.prices.length === option.prices.length
    ? option.prices.map((price, index) => ({ ...price, amount: setting.prices![index] }))
    : option.prices
}

export function applyOptionSetting(option: TourOption, setting?: CatalogSetting): TourOption {
  if (!setting) return option
  const texts = setting.texts ?? {}
  return {
    ...option,
    summary: texts.summary ?? option.summary,
    priceNote: texts.priceNote ?? option.priceNote,
    includes: texts.includes ?? option.includes,
    prices: overridePrices(option, setting),
    photos: overridePhotos(option.photos, setting),
  }
}

export function applyBoatSettings(boats: BoatConfig[], lookup: SettingsLookup): BoatConfig[] {
  return boats.map((boat) => {
    const setting = optionSetting(lookup, PRIVATE_BOATS_TOUR_ID, boat.option.id)
    if (!setting) return boat
    return {
      ...boat,
      archived: setting.archived ?? boat.archived,
      option: applyOptionSetting(boat.option, setting),
    }
  })
}

export function coverPhotos(tour: Tour): Picture[] {
  return [tour.heroImage ?? tour.image]
}

function originalOptionPhotos(tour: Tour, optionId: string) {
  const options =
    tour.id === PRIVATE_BOATS_TOUR_ID
      ? privateBoats.map((boat) => boat.option)
      : (tour.options ?? [])
  return options.find((option) => option.id === optionId)?.photos ?? []
}

export function resolveCover(tour: Tour, ref: PhotoRef | undefined): Picture | null {
  if (!ref) return null
  if ('url' in ref) return uploadedPicture(ref)
  if (ref.source === GALLERY_SOURCE) return tour.gallery?.[ref.builtin] ?? null
  if (ref.source?.startsWith('option:')) {
    return originalOptionPhotos(tour, ref.source.slice('option:'.length))[ref.builtin] ?? null
  }
  return null
}

export function applyTourSettings(tour: Tour, lookup: SettingsLookup): Tour | null {
  if (lookup(tourKey(tour.id))?.archived) return null

  const options =
    tour.id === PRIVATE_BOATS_TOUR_ID
      ? tour.options
      : tour.options?.flatMap((option) => {
          const setting = optionSetting(lookup, tour.id, option.id)
          return setting?.archived ? [] : [applyOptionSetting(option, setting)]
        })
  if (options !== undefined && options.length === 0) return null

  const gallerySetting = lookup(tourKey(tour.id))
  const gallery =
    tour.gallery && tour.gallery.length > 0
      ? overridePhotos(tour.gallery, gallerySetting)
      : gallerySetting?.photos && gallerySetting.photos.length > 0
        ? resolvePhotos([], gallerySetting.photos)
        : tour.gallery

  const cover = resolveCover(tour, lookup(coverKey(tour.id))?.photos?.[0])
  const texts = lookup(tourKey(tour.id))?.texts ?? {}

  return {
    ...tour,
    summary: texts.summary ?? tour.summary,
    description: texts.description ?? tour.description,
    options,
    gallery,
    ...(cover
      ? {
          image: cover,
          heroImage: cover,
          imagePosition: undefined,
          heroImagePosition: undefined,
        }
      : {}),
  }
}
