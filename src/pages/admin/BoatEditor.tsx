import { useId, useMemo, useState, type ChangeEvent } from 'react'
import { ResponsiveImage } from '../../components/ResponsiveImage/ResponsiveImage'
import type { BoatConfig } from '../../data/tours/boats'
import { resolvePhotos, type BoatPhotoRef, type BoatSetting } from '../../data/tours/boatSettings'
import { formatCurrency } from '../../utils/format'
import styles from './AdminPage.module.css'

export interface BoatEditorValues {
  archived: boolean | null
  prices: number[] | null
  photos: BoatPhotoRef[] | null
}

interface BoatEditorProps {
  boat: BoatConfig
  setting?: BoatSetting
  onSave: (values: BoatEditorValues, removedUploads: string[]) => Promise<void>
  onReset: (uploads: string[]) => Promise<void>
  onUpload: (file: File) => Promise<BoatPhotoRef>
}

type Status = 'idle' | 'saving' | 'saved' | 'error'

const sameList = <T,>(a: T[], b: T[]) => JSON.stringify(a) === JSON.stringify(b)

const uploadUrls = (photos: BoatPhotoRef[]) =>
  photos.flatMap((photo) => ('url' in photo ? [photo.url] : []))

function defaultPhotos(boat: BoatConfig): BoatPhotoRef[] {
  return boat.option.photos.map((_, index) => ({ builtin: index }))
}

function defaultPrices(boat: BoatConfig) {
  return (boat.option.prices ?? []).map((price) => price.amount)
}

function initialState(boat: BoatConfig, setting?: BoatSetting) {
  const prices = defaultPrices(boat)
  return {
    archived: setting?.archived ?? Boolean(boat.archived),
    prices:
      setting?.prices && setting.prices.length === prices.length
        ? setting.prices.map(String)
        : prices.map(String),
    photos: setting?.photos && setting.photos.length > 0 ? setting.photos : defaultPhotos(boat),
  }
}

export function BoatEditor({ boat, setting, onSave, onReset, onUpload }: BoatEditorProps) {
  const id = useId()
  const initial = useMemo(() => initialState(boat, setting), [boat, setting])
  const [archived, setArchived] = useState(initial.archived)
  const [prices, setPrices] = useState(initial.prices)
  const [photos, setPhotos] = useState(initial.photos)
  const [sessionUploads, setSessionUploads] = useState<string[]>([])
  const [uploading, setUploading] = useState(0)
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState('')

  const title = boat.option.title.pt
  const priceLabels = (boat.option.prices ?? []).map((price) => price.label.pt)
  const pictures = resolvePhotos(boat, photos)
  const parsedPrices = prices.map((value) => Number(value))
  const pricesValid = parsedPrices.every((value) => Number.isInteger(value) && value > 0)
  const isDirty =
    archived !== initial.archived ||
    !sameList(prices, initial.prices) ||
    !sameList(photos, initial.photos)
  const hasCustomSettings = Boolean(setting) || sessionUploads.length > 0
  const busy = status === 'saving' || uploading > 0

  const movePhoto = (index: number, direction: -1 | 1) => {
    setPhotos((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const next = [...current]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
    setStatus('idle')
  }

  const removePhoto = (index: number) => {
    setPhotos((current) =>
      current.length > 1 ? current.filter((_, item) => item !== index) : current,
    )
    setStatus('idle')
  }

  const addPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return
    setUploading((count) => count + files.length)
    setStatus('idle')
    for (const file of files) {
      try {
        const ref = await onUpload(file)
        setPhotos((current) => [...current, ref])
        if ('url' in ref) setSessionUploads((current) => [...current, ref.url])
      } catch {
        setStatus('error')
        setMessage(`Não foi possível enviar a foto ${file.name}. Tente de novo.`)
      } finally {
        setUploading((count) => count - 1)
      }
    }
  }

  const save = async () => {
    if (!pricesValid) {
      setStatus('error')
      setMessage('Confira os preços: use só números inteiros maiores que zero.')
      return
    }
    setStatus('saving')
    const values: BoatEditorValues = {
      archived: archived === Boolean(boat.archived) ? null : archived,
      prices: sameList(parsedPrices, defaultPrices(boat)) ? null : parsedPrices,
      photos: sameList(photos, defaultPhotos(boat)) ? null : photos,
    }
    const kept = uploadUrls(photos)
    const removedUploads = [...uploadUrls(initial.photos), ...sessionUploads].filter(
      (url) => !kept.includes(url),
    )
    try {
      await onSave(values, removedUploads)
      setSessionUploads([])
      setStatus('saved')
      setMessage('Alterações salvas! Atualize o site para ver.')
    } catch {
      setStatus('error')
      setMessage('Não foi possível salvar. Confira a internet e tente de novo.')
    }
  }

  const reset = async () => {
    if (!window.confirm(`Voltar a ${title} para as informações originais do site?`)) return
    setStatus('saving')
    try {
      await onReset([...uploadUrls(initial.photos), ...sessionUploads])
      const original = initialState(boat)
      setArchived(original.archived)
      setPrices(original.prices)
      setPhotos(original.photos)
      setSessionUploads([])
      setStatus('saved')
      setMessage('A lancha voltou para as informações originais.')
    } catch {
      setStatus('error')
      setMessage('Não foi possível restaurar. Confira a internet e tente de novo.')
    }
  }

  return (
    <article className={styles.card} aria-labelledby={`${id}-title`}>
      <header className={styles.cardHeader}>
        <h2 id={`${id}-title`}>{title}</h2>
        <span className={archived ? styles.badgeArchived : styles.badgeLive}>
          {archived ? 'Arquivada' : 'No site'}
        </span>
      </header>

      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={!archived}
          onChange={(event) => {
            setArchived(!event.target.checked)
            setStatus('idle')
          }}
        />
        <span>Mostrar esta lancha no site</span>
      </label>

      {priceLabels.length > 0 && (
        <fieldset className={styles.fieldset}>
          <legend>Preços (R$)</legend>
          {priceLabels.map((label, index) => (
            <label key={label} className={styles.priceField}>
              <span>{label}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={prices[index]}
                onChange={(event) => {
                  const value = event.target.value
                  setPrices((current) => current.map((item, i) => (i === index ? value : item)))
                  setStatus('idle')
                }}
              />
              {pricesValid && <small>{formatCurrency(parsedPrices[index], 'pt-BR')}</small>}
            </label>
          ))}
          <p className={styles.hint}>
            Os textos de observação do preço não mudam sozinhos. Se precisar mudar um texto, fale
            com a Camila.
          </p>
        </fieldset>
      )}

      <fieldset className={styles.fieldset}>
        <legend>Fotos</legend>
        <p className={styles.hint}>A primeira foto é a que aparece primeiro no site.</p>
        <ul className={styles.photos}>
          {pictures.map((picture, index) => (
            <li key={`${picture.img.src}-${index}`} className={styles.photo}>
              <ResponsiveImage
                picture={picture}
                sizes="160px"
                alt={`Foto ${index + 1} de ${title}`}
                loading="lazy"
              />
              {index === 0 && <span className={styles.cover}>Primeira</span>}
              <div className={styles.photoActions}>
                <button
                  type="button"
                  onClick={() => movePhoto(index, -1)}
                  disabled={index === 0}
                  aria-label={`Mover foto ${index + 1} para a esquerda`}
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => movePhoto(index, 1)}
                  disabled={index === pictures.length - 1}
                  aria-label={`Mover foto ${index + 1} para a direita`}
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => removePhoto(index)}
                  disabled={pictures.length === 1}
                  aria-label={`Remover foto ${index + 1}`}
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
        <label className={styles.upload}>
          <input type="file" accept="image/*" multiple onChange={addPhotos} disabled={busy} />
          <span>{uploading > 0 ? `Enviando ${uploading} foto(s)…` : 'Adicionar fotos'}</span>
        </label>
      </fieldset>

      <div className={styles.cardFooter}>
        <button type="button" className={styles.primary} onClick={save} disabled={!isDirty || busy}>
          {status === 'saving' ? 'Salvando…' : 'Salvar alterações'}
        </button>
        {hasCustomSettings && (
          <button type="button" className={styles.secondary} onClick={reset} disabled={busy}>
            Voltar ao original
          </button>
        )}
      </div>

      {(status === 'saved' || status === 'error') && (
        <p role="status" className={status === 'error' ? styles.error : styles.success}>
          {message}
        </p>
      )}
    </article>
  )
}
