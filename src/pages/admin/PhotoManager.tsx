import type { ChangeEvent } from 'react'
import type { Picture } from 'vite-imagetools'
import { ResponsiveImage } from '../../components/ResponsiveImage/ResponsiveImage'
import { resolvePhotos, type PhotoRef } from '../../data/tours/catalogSettings'
import { asCoverRef } from './editorState'
import styles from './AdminPage.module.css'

interface PhotoManagerProps {
  legend: string
  hint?: string
  name: string
  base: Picture[]
  photos: PhotoRef[]
  single?: boolean
  minimum?: number
  uploading: boolean
  onChange: (photos: PhotoRef[]) => void
  onUpload: (files: File[]) => void
  resolve?: (photos: PhotoRef[]) => Picture[]
  coverSource?: string
  coverRef?: PhotoRef
  onUseAsCover?: (ref: PhotoRef) => void
}

function CoverButton({
  candidate,
  coverRef,
  label,
  onUseAsCover,
}: {
  candidate: PhotoRef
  coverRef?: PhotoRef
  label: string
  onUseAsCover: (ref: PhotoRef) => void
}) {
  const isCover = JSON.stringify(candidate) === JSON.stringify(coverRef)
  return (
    <button
      type="button"
      className={styles.coverButton}
      onClick={() => onUseAsCover(candidate)}
      disabled={isCover}
      aria-label={isCover ? `A ${label} é a capa` : `Usar ${label} como capa`}
    >
      {isCover ? 'É a capa' : 'Usar como capa'}
    </button>
  )
}

export function PhotoManager({
  legend,
  hint,
  name,
  base,
  photos,
  single = false,
  minimum = 1,
  uploading,
  onChange,
  onUpload,
  resolve = (refs) => resolvePhotos(base, refs),
  coverSource,
  coverRef,
  onUseAsCover,
}: PhotoManagerProps) {
  const section = legend.toLowerCase()
  const pictures = resolve(photos)
  const isOriginalCover =
    single && photos.length === 1 && 'builtin' in photos[0] && !photos[0].source

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= photos.length) return
    const next = [...photos]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length > 0) onUpload(single ? files.slice(0, 1) : files)
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend>{legend}</legend>
      {hint && <p className={styles.hint}>{hint}</p>}
      {pictures.length > 0 ? (
        <ul className={styles.photos} aria-label={legend}>
          {pictures.map((picture, index) => (
            <li key={`${picture.img.src}-${index}`} className={styles.photo}>
              <ResponsiveImage
                picture={picture}
                sizes="160px"
                alt={`Foto ${index + 1} de ${name}`}
                loading="lazy"
              />
              {!single && index === 0 && <span className={styles.cover}>Primeira</span>}
              {!single && (
                <div className={styles.photoActions}>
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Mover foto ${index + 1} de ${section} de ${name} para a esquerda`}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === pictures.length - 1}
                    aria-label={`Mover foto ${index + 1} de ${section} de ${name} para a direita`}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(photos.filter((_, item) => item !== index))}
                    disabled={photos.length <= minimum}
                    aria-label={`Remover foto ${index + 1} de ${section} de ${name}`}
                  >
                    Remover
                  </button>
                </div>
              )}
              {!single && onUseAsCover && coverSource && (
                <CoverButton
                  candidate={asCoverRef(photos[index], coverSource)}
                  coverRef={coverRef}
                  label={`foto ${index + 1} de ${section} de ${name}`}
                  onUseAsCover={onUseAsCover}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.hint}>Nenhuma foto por enquanto.</p>
      )}
      <div className={styles.photoButtons}>
        <label className={styles.upload}>
          <input
            type="file"
            accept="image/*"
            multiple={!single}
            onChange={handleFiles}
            disabled={uploading}
            aria-label={
              single ? `Trocar ${section} de ${name}` : `Adicionar fotos em ${section} de ${name}`
            }
          />
          <span>{uploading ? 'Enviando…' : single ? 'Trocar foto' : 'Adicionar fotos'}</span>
        </label>
        {single && !isOriginalCover && (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => onChange([{ builtin: 0 }])}
          >
            Usar a foto original
          </button>
        )}
      </div>
    </fieldset>
  )
}
