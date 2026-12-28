import { locales, type Localized } from '../../i18n/locales'
import {
  coverKey,
  optionKey,
  optionSetting,
  PRIVATE_BOATS_TOUR_ID,
  tourKey,
  type PhotoRef,
  type SettingsLookup,
  type SettingValues,
  type TextOverrides,
} from '../../data/tours/catalogSettings'
import type { AdminOption, AdminTour } from './catalog'

export interface OptionTexts {
  summary: Localized
  priceNote: Localized | null
  includes: Localized | null
}

export interface OptionState {
  archived: boolean
  prices: string[]
  photos: PhotoRef[]
  texts: OptionTexts
}

export interface TourTexts {
  summary: Localized
  description: Localized
}

export interface TourState {
  archived: boolean
  cover: PhotoRef[]
  gallery: PhotoRef[]
  texts: TourTexts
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

const joinLines = (list: Localized<string[]>): Localized =>
  Object.fromEntries(locales.map((locale) => [locale, list[locale].join('\n')])) as Localized

const splitLines = (text: Localized): Localized<string[]> =>
  Object.fromEntries(
    locales.map((locale) => [
      locale,
      text[locale]
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    ]),
  ) as Localized<string[]>

function defaultOptionTexts({ option }: AdminOption): OptionTexts {
  return {
    summary: option.summary,
    priceNote: option.priceNote ?? null,
    includes: option.includes ? joinLines(option.includes) : null,
  }
}

function defaultOptionState(item: AdminOption): OptionState {
  return {
    archived: item.archivedByDefault,
    prices: defaultPrices(item).map(String),
    photos: indexes(item.option.photos.length),
    texts: defaultOptionTexts(item),
  }
}

export function defaultTourState(item: AdminTour): TourState {
  return {
    archived: false,
    cover: indexes(1),
    gallery: indexes(item.gallery.length),
    texts: { summary: item.tour.summary, description: item.tour.description },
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
    texts: {
      summary: tourSetting?.texts?.summary ?? fallback.texts.summary,
      description: tourSetting?.texts?.description ?? fallback.texts.description,
    },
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
        texts: {
          summary: setting?.texts?.summary ?? base.texts.summary,
          priceNote: base.texts.priceNote && (setting?.texts?.priceNote ?? base.texts.priceNote),
          includes:
            base.texts.includes &&
            (setting?.texts?.includes ? joinLines(setting.texts.includes) : base.texts.includes),
        },
      }
    }),
  }
}

export const parsePrices = (prices: string[]) => prices.map((value) => Number(value))

const filled = (text: Localized | null) =>
  text === null || locales.every((locale) => text[locale].trim().length > 0)

export const textsAreValid = (state: TourState) =>
  filled(state.texts.summary) &&
  filled(state.texts.description) &&
  state.options.every(
    ({ texts }) => filled(texts.summary) && filled(texts.priceNote) && filled(texts.includes),
  )

const trimText = (text: Localized): Localized =>
  Object.fromEntries(locales.map((locale) => [locale, text[locale].trim()])) as Localized

const sameText = (a: Localized | null, b: Localized | null) =>
  JSON.stringify(a && trimText(a)) === JSON.stringify(b && trimText(b))

function tourTextChanges(current: TourTexts, base: TourTexts): TextOverrides | null {
  const texts: TextOverrides = {}
  if (!sameText(current.summary, base.summary)) texts.summary = trimText(current.summary)
  if (!sameText(current.description, base.description)) {
    texts.description = trimText(current.description)
  }
  return Object.keys(texts).length > 0 ? texts : null
}

function optionTextChanges(current: OptionTexts, base: OptionTexts): TextOverrides | null {
  const texts: TextOverrides = {}
  if (!sameText(current.summary, base.summary)) texts.summary = trimText(current.summary)
  if (current.priceNote && !sameText(current.priceNote, base.priceNote)) {
    texts.priceNote = trimText(current.priceNote)
  }
  if (current.includes && !sameText(current.includes, base.includes)) {
    texts.includes = splitLines(current.includes)
  }
  return Object.keys(texts).length > 0 ? texts : null
}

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
  values.archived === null && values.prices === null && values.photos === null && !values.texts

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
        texts: tourTextChanges(state.texts, fallback.texts),
      },
    },
    {
      key: coverKey(item.tour.id),
      values: {
        archived: null,
        prices: null,
        photos: sameList(state.cover, fallback.cover) ? null : state.cover,
        texts: null,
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
          texts: optionTextChanges(current.texts, base.texts),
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

export function asCoverRef(ref: PhotoRef, source: string): PhotoRef {
  return 'url' in ref ? ref : { builtin: ref.builtin, source }
}
