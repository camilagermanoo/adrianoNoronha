import { describe, expect, it } from 'vitest'
import { privateBoats } from './boats'
import {
  applyBoatSettings,
  applyTourSettings,
  coverKey,
  optionKey,
  parseCatalogSettings,
  settingsLookup,
  tourKey,
  uploadedPicture,
} from './catalogSettings'
import { buildTours, catalogTours } from './index'

const upload = { url: 'https://exemplo.supabase.co/nova.webp', width: 800, height: 600 }
const victa = privateBoats.find((boat) => boat.option.id === 'victa-maris-50')!
const ilhaTour = catalogTours.find((tour) => tour.id === 'ilha-tour')!
const canoa = catalogTours.find((tour) => tour.id === 'canoa-havaiana')!

describe('parseCatalogSettings', () => {
  it('keeps valid rows and drops invalid values', () => {
    expect(
      parseCatalogSettings([
        {
          boat_id: 'option:ilha-tour/coletivo',
          archived: true,
          prices: [300],
          photos: [
            { builtin: 1 },
            upload,
            { url: 'http://inseguro.com/foto.webp', width: 10, height: 10 },
            { builtin: -1 },
          ],
        },
        { boat_id: 'leo-23', archived: 'sim', prices: [0], photos: 'nada' },
        { archived: true },
        'texto',
      ]),
    ).toEqual([
      {
        key: 'option:ilha-tour/coletivo',
        archived: true,
        prices: [300],
        photos: [{ builtin: 1 }, upload],
        texts: null,
      },
      { key: 'leo-23', archived: null, prices: null, photos: null, texts: null },
    ])
  })

  it('returns an empty list for anything that is not a list', () => {
    expect(parseCatalogSettings(null)).toEqual([])
    expect(parseCatalogSettings({ boat_id: 'leo-23' })).toEqual([])
  })
})

describe('applyBoatSettings', () => {
  it('reads the new option keys and the keys saved before', () => {
    const [byNewKey] = applyBoatSettings(
      [victa],
      settingsLookup([
        {
          key: optionKey('lanchas-privativas', 'victa-maris-50'),
          archived: true,
          prices: [6000, 12000, 500],
          photos: [{ builtin: 2 }, upload, { builtin: 99 }],
        },
      ]),
    )
    expect(byNewKey.archived).toBe(true)
    expect(byNewKey.option.prices?.map((price) => price.amount)).toEqual([6000, 12000, 500])
    expect(byNewKey.option.photos).toEqual([victa.option.photos[2], uploadedPicture(upload)])

    const [byOldKey] = applyBoatSettings(
      [victa],
      settingsLookup([{ key: 'victa-maris-50', archived: true, prices: null, photos: null }]),
    )
    expect(byOldKey.archived).toBe(true)
  })

  it('ignores prices that do not match the price table and empty photo lists', () => {
    const [boat] = applyBoatSettings(
      [victa],
      settingsLookup([
        { key: 'victa-maris-50', archived: null, prices: [1], photos: [{ builtin: 99 }] },
      ]),
    )
    expect(boat.archived).toBe(victa.archived)
    expect(boat.option.prices).toEqual(victa.option.prices)
    expect(boat.option.photos).toEqual(victa.option.photos)
  })
})

describe('applyTourSettings', () => {
  it('hides a tour', () => {
    const lookup = settingsLookup([
      { key: tourKey('canoa-havaiana'), archived: true, prices: null, photos: null },
    ])
    expect(applyTourSettings(canoa, lookup)).toBeNull()
  })

  it('hides one option and keeps the others', () => {
    const lookup = settingsLookup([
      { key: optionKey('ilha-tour', 'coletivo'), archived: true, prices: null, photos: null },
    ])
    expect(applyTourSettings(ilhaTour, lookup)?.options?.map((option) => option.id)).toEqual([
      'privativo',
    ])
  })

  it('hides a tour when all its options are hidden', () => {
    const lookup = settingsLookup(
      (ilhaTour.options ?? []).map((option) => ({
        key: optionKey('ilha-tour', option.id),
        archived: true,
        prices: null,
        photos: null,
      })),
    )
    expect(applyTourSettings(ilhaTour, lookup)).toBeNull()
  })

  it('changes the cover and the gallery', () => {
    const lookup = settingsLookup([
      { key: coverKey('canoa-havaiana'), archived: null, prices: null, photos: [upload] },
      {
        key: tourKey('canoa-havaiana'),
        archived: null,
        prices: null,
        photos: [{ builtin: 1 }, upload],
      },
    ])
    const tour = applyTourSettings(canoa, lookup)!
    expect(tour.image).toEqual(uploadedPicture(upload))
    expect(tour.heroImage).toEqual(uploadedPicture(upload))
    expect(tour.imagePosition).toBeUndefined()
    expect(tour.gallery).toEqual([canoa.gallery![1], uploadedPicture(upload)])
  })

  it('keeps the original cover when the saved cover is the original photo', () => {
    const lookup = settingsLookup([
      { key: coverKey('canoa-havaiana'), archived: null, prices: null, photos: [{ builtin: 0 }] },
    ])
    expect(applyTourSettings(canoa, lookup)?.image).toBe(canoa.image)
  })
})

describe('buildTours', () => {
  it('returns the catalog when nothing was saved', () => {
    expect(buildTours()).toBe(catalogTours)
  })

  it('removes hidden tours and recounts the private boats', () => {
    const tours = buildTours([
      { key: tourKey('canoa-havaiana'), archived: true, prices: null, photos: null },
      { key: 'leo-23', archived: true, prices: null, photos: null },
    ])
    expect(tours.find((tour) => tour.id === 'canoa-havaiana')).toBeUndefined()
    const boats = tours.find((tour) => tour.id === 'lanchas-privativas')!
    expect(boats.details.pt[0]).toBe('8 opções de lanchas')
    expect(boats.options?.some((option) => option.id === 'leo-23')).toBe(false)
  })

  it('hides the private boats page when every boat is hidden', () => {
    const tours = buildTours(
      privateBoats.map((boat) => ({
        key: boat.option.id,
        archived: true,
        prices: null,
        photos: null,
      })),
    )
    expect(tours.find((tour) => tour.id === 'lanchas-privativas')).toBeUndefined()
  })
})

describe('texts and cover choice', () => {
  const texts = { pt: 'Novo texto', en: 'New text', es: 'Texto nuevo' }

  it('reads texts only when the three languages are filled', () => {
    const [setting] = parseCatalogSettings([
      {
        boat_id: tourKey('canoa-havaiana'),
        texts: {
          summary: texts,
          description: { pt: 'Só português', en: '', es: 'Solo' },
          includes: { pt: [' Água ', ''], en: ['Water'], es: ['Agua'] },
          priceNote: 'texto solto',
        },
      },
    ])
    expect(setting.texts).toEqual({
      summary: texts,
      includes: { pt: ['Água'], en: ['Water'], es: ['Agua'] },
    })
  })

  it('applies the tour and option texts', () => {
    const lookup = settingsLookup([
      {
        key: tourKey('ilha-tour'),
        archived: null,
        prices: null,
        photos: null,
        texts: { summary: texts, description: texts },
      },
      {
        key: optionKey('ilha-tour', 'privativo'),
        archived: null,
        prices: null,
        photos: null,
        texts: { summary: texts, priceNote: texts, includes: { pt: ['A'], en: ['A'], es: ['A'] } },
      },
    ])
    const tour = applyTourSettings(ilhaTour, lookup)!
    expect(tour.summary).toEqual(texts)
    expect(tour.description).toEqual(texts)
    const privativo = tour.options!.find((option) => option.id === 'privativo')!
    expect(privativo.summary).toEqual(texts)
    expect(privativo.priceNote).toEqual(texts)
    expect(privativo.includes).toEqual({ pt: ['A'], en: ['A'], es: ['A'] })
  })

  it('uses a gallery or option photo as the cover', () => {
    const fromGallery = applyTourSettings(
      canoa,
      settingsLookup([
        {
          key: coverKey('canoa-havaiana'),
          archived: null,
          prices: null,
          photos: [{ builtin: 2, source: 'gallery' }],
        },
      ]),
    )!
    expect(fromGallery.image).toBe(canoa.gallery![2])
    expect(fromGallery.heroImage).toBe(canoa.gallery![2])

    const coletivo = ilhaTour.options!.find((option) => option.id === 'coletivo')!
    const fromOption = applyTourSettings(
      ilhaTour,
      settingsLookup([
        {
          key: coverKey('ilha-tour'),
          archived: null,
          prices: null,
          photos: [{ builtin: 1, source: 'option:coletivo' }],
        },
      ]),
    )!
    expect(fromOption.image).toBe(coletivo.photos[1])
  })

  it('uses a private boat photo as the cover of the private boats page', () => {
    const tour = buildTours([
      {
        key: coverKey('lanchas-privativas'),
        archived: null,
        prices: null,
        photos: [{ builtin: 0, source: 'option:victa-maris-50' }],
      },
    ]).find((item) => item.id === 'lanchas-privativas')!
    expect(tour.image).toBe(victa.option.photos[0])
  })
})
