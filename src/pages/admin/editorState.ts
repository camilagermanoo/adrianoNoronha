import {
  coverKey,
  optionKey,
  optionSetting,
  PRIVATE_BOATS_TOUR_ID,
  tourKey,
  type PhotoRef,
  type SettingsLookup,
  type SettingValues,
} from '../../data/tours/catalogSettings'
import type { AdminOption, AdminTour } from './catalog'

export interface OptionState {
  archived: boolean
  prices: string[]
  photos: PhotoRef[]
}

export interface TourState {
  archived: boolean
  cover: PhotoRef[]
  gallery: PhotoRef[]
  options: OptionState[]
}

export interface SettingChanges {
  upserts: { key: string; values: SettingValues }[]
  deletes: string[]
}

const indexes = (length: number): PhotoRef[] =>
  Array.from({ length }, (_, index) => ({ builtin: index }))

export const sameList = <T>(a: T[], b: T[]) => JSON.stringify(a) === JSON.stringify(b)

const defaultPrices = ({ option }: AdminOption) =>
  (option.prices ?? []).map((price) => price.amount)

function defaultOptionState(item: AdminOption): OptionState {
  return {
    archived: item.archivedByDefault,
    prices: defaultPrices(item).map(String),
    photos: indexes(item.option.photos.length),
  }
}

export function defaultTourState(item: AdminTour): TourState {
  return {
    archived: false,
    cover: indexes(1),
    gallery: indexes(item.gallery.length),
    options: item.options.map(defaultOptionState),
  }
}

const nonEmpty = (photos: PhotoRef[] | null | undefined) =>
  photos && photos.length > 0 ? photos : null

export function initialTourState(item: AdminTour, lookup: SettingsLookup): TourState {
  const fallback = defaultTourState(item)
  const tourSetting = lookup(tourKey(item.tour.id))
  const coverSetting = lookup(coverKey(item.tour.id))
  return {
    archived: tourSetting?.archived ?? false,
    cover: nonEmpty(coverSetting?.photos)?.slice(0, 1) ?? fallback.cover,
    gallery: nonEmpty(tourSetting?.photos) ?? fallback.gallery,
    options: item.options.map((option, index) => {
      const setting = optionSetting(lookup, item.tour.id, option.option.id)
      const base = fallback.options[index]
      return {
        archived: setting?.archived ?? base.archived,
        prices:
          setting?.prices && setting.prices.length === base.prices.length
            ? setting.prices.map(String)
            : base.prices,
        photos: nonEmpty(setting?.photos) ?? base.photos,
      }
    }),
  }
}

export const parsePrices = (prices: string[]) => prices.map((value) => Number(value))

export const pricesAreValid = (state: TourState) =>
  state.options.every((option) =>
    parsePrices(option.prices).every((value) => Number.isInteger(value) && value > 0),
  )

export function tourKeys(item: AdminTour) {
  const legacy =
    item.tour.id === PRIVATE_BOATS_TOUR_ID ? item.options.map(({ option }) => option.id) : []
  return [
    tourKey(item.tour.id),
    coverKey(item.tour.id),
    ...item.options.map(({ option }) => optionKey(item.tour.id, option.id)),
    ...legacy,
  ]
}

const isEmpty = (values: SettingValues) =>
  values.archived === null && values.prices === null && values.photos === null

export function buildChanges(
  item: AdminTour,
  state: TourState,
  lookup: SettingsLookup,
): SettingChanges {
  const fallback = defaultTourState(item)
  const entries: { key: string; values: SettingValues }[] = [
    {
      key: tourKey(item.tour.id),
      values: {
        archived: state.archived ? true : null,
        prices: null,
        photos: sameList(state.gallery, fallback.gallery) ? null : state.gallery,
      },
    },
    {
      key: coverKey(item.tour.id),
      values: {
        archived: null,
        prices: null,
        photos: sameList(state.cover, fallback.cover) ? null : state.cover,
      },
    },
    ...item.options.map((option, index) => {
      const current = state.options[index]
      const base = fallback.options[index]
      const prices = parsePrices(current.prices)
      return {
        key: optionKey(item.tour.id, option.option.id),
        values: {
          archived: current.archived === base.archived ? null : current.archived,
          prices: sameList(prices, defaultPrices(option)) ? null : prices,
          photos: sameList(current.photos, base.photos) ? null : current.photos,
        },
      }
    }),
  ]
  const upserts = entries.filter((entry) => !isEmpty(entry.values))
  const upsertKeys = upserts.map((entry) => entry.key)
  const deletes = tourKeys(item).filter((key) => lookup(key) && !upsertKeys.includes(key))
  return { upserts, deletes }
}

export function uploadUrls(state: TourState) {
  return [state.cover, state.gallery, ...state.options.map((option) => option.photos)]
    .flat()
    .flatMap((photo) => ('url' in photo ? [photo.url] : []))
}

export function visibleOptionCount(state: TourState) {
  return state.options.filter((option) => !option.archived).length
}
