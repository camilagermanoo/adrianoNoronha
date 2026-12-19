import { createContext, useContext } from 'react'
import type { Tour } from '../../types'
import { tours } from './index'

export const ToursContext = createContext<Tour[]>(tours)

export function useTours() {
  return useContext(ToursContext)
}
