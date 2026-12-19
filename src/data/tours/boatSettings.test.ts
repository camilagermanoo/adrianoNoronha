import { describe, expect, it } from 'vitest'
import { privateBoats } from './boats'
import { applyBoatSettings, parseBoatSettings, uploadedPicture } from './boatSettings'

const victa = privateBoats.find((boat) => boat.option.id === 'victa-maris-50')!

describe('parseBoatSettings', () => {
  it('keeps valid rows and drops invalid values', () => {
    const settings = parseBoatSettings([
      {
        boat_id: 'victa-maris-50',
        archived: true,
        prices: [5000, 10000, 400],
        photos: [
          { builtin: 1 },
          { url: 'https://exemplo.supabase.co/foto.webp', width: 1600, height: 1200 },
          { url: 'http://inseguro.com/foto.webp', width: 10, height: 10 },
          { builtin: -1 },
        ],
      },
      { boat_id: 'leo-23', archived: 'sim', prices: [0], photos: 'nada' },
      { archived: true },
      'texto',
    ])

    expect(settings).toEqual([
      {
        boatId: 'victa-maris-50',
        archived: true,
        prices: [5000, 10000, 400],
        photos: [
          { builtin: 1 },
          { url: 'https://exemplo.supabase.co/foto.webp', width: 1600, height: 1200 },
        ],
      },
      { boatId: 'leo-23', archived: null, prices: null, photos: null },
    ])
  })

  it('returns an empty list for anything that is not a list', () => {
    expect(parseBoatSettings(null)).toEqual([])
    expect(parseBoatSettings({ boat_id: 'leo-23' })).toEqual([])
  })
})

describe('applyBoatSettings', () => {
  it('returns the original boats when there are no settings', () => {
    expect(applyBoatSettings(privateBoats, [])).toBe(privateBoats)
  })

  it('archives a boat, changes its prices and orders its photos', () => {
    const upload = { url: 'https://exemplo.supabase.co/nova.webp', width: 800, height: 600 }
    const [boat] = applyBoatSettings(
      [victa],
      [
        {
          boatId: 'victa-maris-50',
          archived: true,
          prices: [6000, 12000, 500],
          photos: [{ builtin: 2 }, upload, { builtin: 99 }],
        },
      ],
    )

    expect(boat.archived).toBe(true)
    expect(boat.option.prices?.map((price) => price.amount)).toEqual([6000, 12000, 500])
    expect(boat.option.prices?.[0].label).toEqual(victa.option.prices?.[0].label)
    expect(boat.option.photos).toEqual([victa.option.photos[2], uploadedPicture(upload)])
  })

  it('ignores prices that do not match the price table and empty photo lists', () => {
    const [boat] = applyBoatSettings(
      [victa],
      [{ boatId: 'victa-maris-50', archived: null, prices: [1], photos: [{ builtin: 99 }] }],
    )

    expect(boat.archived).toBe(victa.archived)
    expect(boat.option.prices).toEqual(victa.option.prices)
    expect(boat.option.photos).toEqual(victa.option.photos)
  })

  it('can bring back an archived boat', () => {
    const archivedBoat = privateBoats.find((boat) => boat.archived)!
    const [boat] = applyBoatSettings(
      [archivedBoat],
      [{ boatId: archivedBoat.option.id, archived: false, prices: null, photos: null }],
    )

    expect(boat.archived).toBe(false)
  })
})
