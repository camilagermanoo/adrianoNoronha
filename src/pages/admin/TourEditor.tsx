import { useEffect, useId, useMemo, useState } from 'react'
import type { Picture } from 'vite-imagetools'
import {
  GALLERY_SOURCE,
  optionSource,
  resolveCover,
  type PhotoRef,
  type SettingsLookup,
} from '../../data/tours/catalogSettings'
import { formatCurrency } from '../../utils/format'
import type { AdminTour } from './catalog'
import { categoryLabels } from './catalog'
import {
  buildChanges,
  defaultTourState,
  initialTourState,
  parsePrices,
  pricesAreValid,
  sameList,
  textsAreValid,
  tourKeys,
  uploadUrls,
  visibleOptionCount,
  type OptionState,
  type SettingChanges,
  type TourState,
} from './editorState'
import { formatUpdatedAt, lastUpdated } from './listHelpers'
import { LocalizedField } from './LocalizedField'
import { PhotoManager } from './PhotoManager'
import styles from './AdminPage.module.css'

interface TourEditorProps {
  item: AdminTour
  lookup: SettingsLookup
  onSave: (changes: SettingChanges, removedUploads: string[]) => Promise<void>
  onUpload: (folder: string, file: File) => Promise<PhotoRef>
  onDirtyChange?: (tourId: string, dirty: boolean) => void
}

type Status = 'idle' | 'saving' | 'saved' | 'error'

function statusLabel(item: AdminTour, state: TourState) {
  if (state.archived) return { text: 'Escondido', live: false }
  if (item.options.length <= 1) return { text: 'No site', live: true }
  const visible = visibleOptionCount(state)
  if (visible === 0) return { text: 'Escondido', live: false }
  if (visible === item.options.length) return { text: 'No site', live: true }
  return { text: `${visible} de ${item.options.length} opções no site`, live: true }
}

export function TourEditor({ item, lookup, onSave, onUpload, onDirtyChange }: TourEditorProps) {
  const id = useId()
  const { tour } = item
  const title = tour.title.pt
  const initial = useMemo(() => initialTourState(item, lookup), [item, lookup])
  const [state, setState] = useState(initial)
  const [open, setOpen] = useState(false)
  const [sessionUploads, setSessionUploads] = useState<string[]>([])
  const [uploading, setUploading] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState('')

  const isDirty = !sameList([state], [initial])
  const updatedAt = lastUpdated(item, lookup)

  useEffect(() => {
    onDirtyChange?.(tour.id, isDirty)
  }, [onDirtyChange, tour.id, isDirty])

  useEffect(() => () => onDirtyChange?.(tour.id, false), [onDirtyChange, tour.id])
  const hasCustomSettings = tourKeys(item).some((key) => lookup(key)) || sessionUploads.length > 0
  const busy = status === 'saving' || uploading !== null
  const badge = statusLabel(item, state)
  const multipleOptions = item.options.length > 1
  const coverRef = state.cover[0]
  const resolveCoverPhotos = (refs: PhotoRef[]): Picture[] =>
    refs.flatMap((ref) => {
      const picture = 'url' in ref || ref.source ? resolveCover(tour, ref) : item.cover[0]
      return picture ? [picture] : []
    })
  const useAsCover = (ref: PhotoRef) => update((current) => ({ ...current, cover: [ref] }))

  const update = (next: (current: TourState) => TourState) => {
    setState(next)
    setStatus('idle')
  }

  const updateOption = (index: number, patch: (option: OptionState) => Partial<OptionState>) =>
    update((current) => ({
      ...current,
      options: current.options.map((option, i) =>
        i === index ? { ...option, ...patch(option) } : option,
      ),
    }))

  const upload = async (
    slot: string,
    folder: string,
    files: File[],
    apply: (refs: PhotoRef[]) => void,
  ) => {
    setUploading(slot)
    setStatus('idle')
    const refs: PhotoRef[] = []
    for (const file of files) {
      try {
        const ref = await onUpload(folder, file)
        refs.push(ref)
        if ('url' in ref) setSessionUploads((current) => [...current, ref.url])
      } catch {
        setStatus('error')
        setMessage(`Não foi possível enviar a foto ${file.name}. Tente de novo.`)
      }
    }
    if (refs.length > 0) apply(refs)
    setUploading(null)
  }

  const save = async () => {
    if (!pricesAreValid(state)) {
      setStatus('error')
      setMessage('Confira os preços: use só números inteiros maiores que zero.')
      return
    }
    if (!textsAreValid(state)) {
      setStatus('error')
      setMessage('Preencha os textos nos três idiomas: português, inglês e espanhol.')
      return
    }
    setStatus('saving')
    const kept = uploadUrls(state)
    const removedUploads = [...uploadUrls(initial), ...sessionUploads].filter(
      (url) => !kept.includes(url),
    )
    try {
      await onSave(buildChanges(item, state, lookup), removedUploads)
      setSessionUploads([])
      setStatus('saved')
      setMessage('Alterações salvas! Atualize o site para ver.')
    } catch {
      setStatus('error')
      setMessage('Não foi possível salvar. Confira a internet e tente de novo.')
    }
  }

  const reset = async () => {
    if (!window.confirm(`Voltar ${title} para as informações originais do site?`)) return
    setStatus('saving')
    const original = defaultTourState(item)
    try {
      await onSave(buildChanges(item, original, lookup), [
        ...uploadUrls(initial),
        ...uploadUrls(state),
        ...sessionUploads,
      ])
      setState(original)
      setSessionUploads([])
      setStatus('saved')
      setMessage('O passeio voltou para as informações originais.')
    } catch {
      setStatus('error')
      setMessage('Não foi possível restaurar. Confira a internet e tente de novo.')
    }
  }

  return (
    <article className={styles.card} aria-labelledby={`${id}-title`}>
      <button
        type="button"
        className={styles.cardToggle}
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={styles.cardHeading}>
          <span className={styles.category}>{categoryLabels[tour.category]}</span>
          <span id={`${id}-title`} className={styles.cardTitle}>
            {title}
          </span>
          {multipleOptions && <span className={styles.hint}>{item.options.length} opções</span>}
          <span className={styles.updated}>
            {updatedAt
              ? `Última alteração em ${formatUpdatedAt(updatedAt)}`
              : 'Sem alterações pelo painel'}
          </span>
        </span>
        <span className={styles.badges}>
          <span className={badge.live ? styles.badgeLive : styles.badgeArchived}>{badge.text}</span>
          {isDirty && <span className={styles.badgeUnsaved}>Não salvo</span>}
        </span>
        <span className={styles.chevron} aria-hidden="true">
          {open ? '−' : '+'}
        </span>
      </button>

      {open && (
        <div id={`${id}-body`} className={styles.cardBody}>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={!state.archived}
              onChange={(event) => {
                const archived = !event.target.checked
                update((current) => ({ ...current, archived }))
              }}
            />
            <span>Mostrar este passeio no site</span>
          </label>

          <p className={styles.notice}>
            Os textos aparecem em português, inglês e espanhol. Se mudar um texto em português,
            atualize também o inglês e o espanhol.
          </p>

          <LocalizedField
            legend="Resumo"
            hint="Frase curta do card na página inicial e do topo da página do passeio."
            rows={2}
            value={state.texts.summary}
            onChange={(summary) =>
              update((current) => ({ ...current, texts: { ...current.texts, summary } }))
            }
          />

          <LocalizedField
            legend="Descrição"
            hint="Texto da parte “Sobre o passeio”."
            rows={5}
            value={state.texts.description}
            onChange={(description) =>
              update((current) => ({ ...current, texts: { ...current.texts, description } }))
            }
          />

          <PhotoManager
            legend="Foto de capa"
            hint="Aparece no card da página inicial e no topo da página do passeio. Envie uma foto nova ou toque em “Usar como capa” em qualquer foto abaixo."
            name={title}
            base={item.cover}
            photos={state.cover}
            resolve={resolveCoverPhotos}
            single
            uploading={uploading === 'cover'}
            onChange={(cover) => update((current) => ({ ...current, cover }))}
            onUpload={(files) =>
              upload('cover', tour.id, files, (refs) =>
                update((current) => ({ ...current, cover: refs.slice(0, 1) })),
              )
            }
          />

          <PhotoManager
            legend="Galeria"
            hint="Fotos do fim da página do passeio."
            name={title}
            base={item.gallery}
            photos={state.gallery}
            minimum={item.gallery.length > 0 ? 1 : 0}
            coverSource={GALLERY_SOURCE}
            coverRef={coverRef}
            onUseAsCover={useAsCover}
            uploading={uploading === 'gallery'}
            onChange={(gallery) => update((current) => ({ ...current, gallery }))}
            onUpload={(files) =>
              upload('gallery', tour.id, files, (refs) =>
                update((current) => ({ ...current, gallery: [...current.gallery, ...refs] })),
              )
            }
          />

          {item.options.map((option, index) => {
            const optionState = state.options[index]
            const optionName = multipleOptions ? option.option.title.pt : title
            const prices = option.option.prices ?? []
            const parsed = parsePrices(optionState.prices)
            const content = (
              <>
                {multipleOptions && (
                  <label className={styles.toggle}>
                    <input
                      type="checkbox"
                      checked={!optionState.archived}
                      onChange={(event) => {
                        const archived = !event.target.checked
                        updateOption(index, () => ({ archived }))
                      }}
                    />
                    <span>Mostrar esta opção no site</span>
                  </label>
                )}
                <LocalizedField
                  legend={multipleOptions ? 'Texto da opção' : 'Texto da modalidade'}
                  hint="Texto que aparece junto com os preços e as fotos desta opção."
                  rows={4}
                  value={optionState.texts.summary}
                  onChange={(summary) =>
                    updateOption(index, (current) => ({ texts: { ...current.texts, summary } }))
                  }
                />
                {optionState.texts.includes && (
                  <LocalizedField
                    legend="O que está incluso"
                    hint="Escreva um item por linha."
                    rows={5}
                    value={optionState.texts.includes}
                    onChange={(includes) =>
                      updateOption(index, (current) => ({ texts: { ...current.texts, includes } }))
                    }
                  />
                )}
                {prices.length > 0 && (
                  <fieldset className={styles.fieldset}>
                    <legend>Preços (R$)</legend>
                    {prices.map((price, priceIndex) => (
                      <label key={`${price.label.pt}-${priceIndex}`} className={styles.priceField}>
                        <span>{price.label.pt}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          value={optionState.prices[priceIndex]}
                          onChange={(event) => {
                            const value = event.target.value
                            updateOption(index, (current) => ({
                              prices: current.prices.map((item, i) =>
                                i === priceIndex ? value : item,
                              ),
                            }))
                          }}
                        />
                        {Number.isInteger(parsed[priceIndex]) && parsed[priceIndex] > 0 && (
                          <small>{formatCurrency(parsed[priceIndex], 'pt-BR')}</small>
                        )}
                      </label>
                    ))}
                    {optionState.texts.priceNote && (
                      <p className={styles.hint}>
                        Se mudar um preço, confira se a observação do preço abaixo continua certa.
                      </p>
                    )}
                  </fieldset>
                )}
                {optionState.texts.priceNote && (
                  <LocalizedField
                    legend="Observação do preço"
                    hint="Texto pequeno que aparece logo abaixo da tabela de preços."
                    rows={3}
                    value={optionState.texts.priceNote}
                    onChange={(priceNote) =>
                      updateOption(index, (current) => ({ texts: { ...current.texts, priceNote } }))
                    }
                  />
                )}
                <PhotoManager
                  legend={multipleOptions ? 'Fotos da opção' : 'Fotos do passeio'}
                  hint="A primeira foto é a que aparece primeiro."
                  name={optionName}
                  base={option.option.photos}
                  photos={optionState.photos}
                  coverSource={optionSource(option.option.id)}
                  coverRef={coverRef}
                  onUseAsCover={useAsCover}
                  uploading={uploading === `option-${index}`}
                  onChange={(photos) => updateOption(index, () => ({ photos }))}
                  onUpload={(files) =>
                    upload(`option-${index}`, `${tour.id}/${option.option.id}`, files, (refs) =>
                      updateOption(index, (current) => ({ photos: [...current.photos, ...refs] })),
                    )
                  }
                />
              </>
            )
            return multipleOptions ? (
              <section
                key={option.option.id}
                className={styles.option}
                aria-label={option.option.title.pt}
              >
                <h3 className={styles.optionTitle}>
                  {option.option.title.pt}
                  <span className={optionState.archived ? styles.badgeArchived : styles.badgeLive}>
                    {optionState.archived ? 'Escondida' : 'No site'}
                  </span>
                </h3>
                {content}
              </section>
            ) : (
              <div key={option.option.id} className={styles.cardBody}>
                {content}
              </div>
            )
          })}

          <div className={styles.cardFooter}>
            <button
              type="button"
              className={styles.primary}
              onClick={save}
              disabled={!isDirty || busy}
            >
              {status === 'saving' ? 'Salvando…' : 'Salvar alterações'}
            </button>
            {hasCustomSettings && (
              <button type="button" className={styles.secondary} onClick={reset} disabled={busy}>
                Voltar ao original
              </button>
            )}
          </div>
        </div>
      )}

      {(status === 'saved' || status === 'error') && (
        <p role="status" className={status === 'error' ? styles.error : styles.success}>
          {message}
        </p>
      )}
    </article>
  )
}
