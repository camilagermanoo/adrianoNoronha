import { describe, expect, it } from 'vitest'
import { coverKey, optionKey, settingsLookup, tourKey } from '../../data/tours/catalogSettings'
import { adminCatalog } from './catalog'
import {
  buildChanges,
  defaultTourState,
  initialTourState,
  textsAreValid,
  uploadUrls,
} from './editorState'

const upload = { url: 'https://exemplo.supabase.co/nova.webp', width: 800, height: 600 }
const ilhaTour = adminCatalog.find((item) => item.tour.id === 'ilha-tour')!
const boats = adminCatalog.find((item) => item.tour.id === 'lanchas-privativas')!
const empty = settingsLookup([])

describe('adminCatalog', () => {
  it('lists every tour, including the archived private boats', () => {
    expect(adminCatalog).toHaveLength(23)
    expect(boats.options.map(({ option }) => option.id)).toContain('descaradinha')
    expect(
      boats.options.find(({ option }) => option.id === 'descaradinha')?.archivedByDefault,
    ).toBe(true)
  })
})

describe('initialTourState', () => {
  it('starts from the site information when nothing was saved', () => {
    expect(initialTourState(ilhaTour, empty)).toEqual(defaultTourState(ilhaTour))
  })

  it('reads what was saved for the tour, the cover and the options', () => {
    const state = initialTourState(
      ilhaTour,
      settingsLookup([
        { key: tourKey('ilha-tour'), archived: true, prices: null, photos: [{ builtin: 2 }] },
        { key: coverKey('ilha-tour'), archived: null, prices: null, photos: [upload] },
        { key: optionKey('ilha-tour', 'coletivo'), archived: true, prices: [999], photos: null },
      ]),
    )
    expect(state.archived).toBe(true)
    expect(state.gallery).toEqual([{ builtin: 2 }])
    expect(state.cover).toEqual([upload])
    expect(state.options[1]).toMatchObject({ archived: true, prices: ['999'] })
  })
})

describe('buildChanges', () => {
  it('saves only what changed', () => {
    const state = defaultTourState(ilhaTour)
    state.options[1] = { ...state.options[1], archived: true }
    state.cover = [upload]

    expect(buildChanges(ilhaTour, state, empty)).toEqual({
      upserts: [
        {
          key: coverKey('ilha-tour'),
          values: { archived: null, prices: null, photos: [upload], texts: null },
        },
        {
          key: optionKey('ilha-tour', 'coletivo'),
          values: { archived: true, prices: null, photos: null, texts: null },
        },
      ],
      deletes: [],
    })
  })

  it('deletes saved rows that went back to the original, including old boat keys', () => {
    const lookup = settingsLookup([
      { key: 'leo-23', archived: true, prices: null, photos: null },
      { key: tourKey('lanchas-privativas'), archived: true, prices: null, photos: null },
    ])
    expect(buildChanges(boats, defaultTourState(boats), lookup)).toEqual({
      upserts: [],
      deletes: [tourKey('lanchas-privativas'), 'leo-23'],
    })
  })

  it('keeps an archived boat archived by default without saving anything', () => {
    expect(buildChanges(boats, defaultTourState(boats), empty)).toEqual({
      upserts: [],
      deletes: [],
    })
  })
})

describe('uploadUrls', () => {
  it('lists the uploaded photos of the cover, gallery and options', () => {
    const state = defaultTourState(ilhaTour)
    state.cover = [upload]
    state.options[0] = { ...state.options[0], photos: [{ builtin: 0 }, upload] }
    expect(uploadUrls(state)).toEqual([upload.url, upload.url])
  })
})

describe('texts', () => {
  it('saves only the texts that changed', () => {
    const state = defaultTourState(ilhaTour)
    state.texts = {
      ...state.texts,
      description: { pt: ' Nova descrição ', en: 'New description', es: 'Nueva descripción' },
    }
    const privativo = state.options[0]
    state.options[0] = {
      ...privativo,
      texts: {
        ...privativo.texts,
        includes: privativo.texts.includes && {
          ...privativo.texts.includes,
          pt: 'Item um\n\n Item dois ',
        },
      },
    }

    const { upserts } = buildChanges(ilhaTour, state, empty)
    expect(upserts).toEqual([
      {
        key: tourKey('ilha-tour'),
        values: {
          archived: null,
          prices: null,
          photos: null,
          texts: {
            description: { pt: 'Nova descrição', en: 'New description', es: 'Nueva descripción' },
          },
        },
      },
      {
        key: optionKey('ilha-tour', 'privativo'),
        values: {
          archived: null,
          prices: null,
          photos: null,
          texts: {
            includes: {
              pt: ['Item um', 'Item dois'],
              en: ilhaTour.options[0].option.includes!.en,
              es: ilhaTour.options[0].option.includes!.es,
            },
          },
        },
      },
    ])
  })

  it('reads saved texts back into the form', () => {
    const description = { pt: 'Texto salvo', en: 'Saved text', es: 'Texto guardado' }
    const state = initialTourState(
      ilhaTour,
      settingsLookup([
        {
          key: tourKey('ilha-tour'),
          archived: null,
          prices: null,
          photos: null,
          texts: { description },
        },
      ]),
    )
    expect(state.texts.description).toEqual(description)
    expect(state.texts.summary).toEqual(ilhaTour.tour.summary)
  })

  it('does not accept a text missing in one language', () => {
    const state = defaultTourState(ilhaTour)
    expect(textsAreValid(state)).toBe(true)
    state.texts = { ...state.texts, summary: { ...state.texts.summary, es: '  ' } }
    expect(textsAreValid(state)).toBe(false)
  })
})
