import type { Picture } from 'vite-imagetools'
import { privateBoats } from '../../data/tours/boats'
import { coverPhotos, PRIVATE_BOATS_TOUR_ID } from '../../data/tours/catalogSettings'
import { catalogTours } from '../../data/tours/index'
import type { Tour, TourCategory, TourOption } from '../../types'

export interface AdminOption {
  option: TourOption
  archivedByDefault: boolean
}

export interface AdminTour {
  tour: Tour
  cover: Picture[]
  gallery: Picture[]
  options: AdminOption[]
}

export const adminCategories: TourCategory[] = ['Terra', 'Mar', 'Lancha', 'Experiência', 'Aluguel']

export const categoryLabels: Record<'Todos' | TourCategory, string> = {
  Todos: 'Todos',
  Terra: 'Terra',
  Mar: 'Mar',
  Lancha: 'Lanchas',
  Experiência: 'Experiências',
  Aluguel: 'Aluguéis',
}

export const adminCatalog: AdminTour[] = catalogTours.map((tour) => ({
  tour,
  cover: coverPhotos(tour),
  gallery: tour.gallery ?? [],
  options:
    tour.id === PRIVATE_BOATS_TOUR_ID
      ? privateBoats.map((boat) => ({
          option: boat.option,
          archivedByDefault: Boolean(boat.archived),
        }))
      : (tour.options ?? []).map((option) => ({ option, archivedByDefault: false })),
}))
