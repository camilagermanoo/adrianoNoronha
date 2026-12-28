import { locales } from '../../i18n/locales'
import type { SettingsLookup } from '../../data/tours/catalogSettings'
import type { AdminTour } from './catalog'
import { tourKeys } from './editorState'

export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export function matchesSearch(item: AdminTour, query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = normalize(
    [
      ...locales.map((locale) => item.tour.title[locale]),
      ...item.options.map(({ option }) => option.title.pt),
    ].join(' '),
  )
  return words.every((word) => haystack.includes(word))
}

export function lastUpdated(item: AdminTour, lookup: SettingsLookup) {
  const dates = tourKeys(item).flatMap((key) => {
    const updatedAt = lookup(key)?.updatedAt
    return updatedAt ? [updatedAt] : []
  })
  if (dates.length === 0) return null
  return dates.reduce((latest, date) => (Date.parse(date) > Date.parse(latest) ? date : latest))
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'America/Noronha',
})

const timeFormat = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Noronha',
})

export function formatUpdatedAt(iso: string) {
  const date = new Date(iso)
  return `${dateFormat.format(date)} às ${timeFormat.format(date)}`
}
