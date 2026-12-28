import { useId } from 'react'
import { htmlLang, localeNames, locales, type Localized } from '../../i18n/locales'
import styles from './AdminPage.module.css'

interface LocalizedFieldProps {
  legend: string
  hint?: string
  value: Localized
  rows?: number
  onChange: (value: Localized) => void
}

export function LocalizedField({ legend, hint, value, rows = 3, onChange }: LocalizedFieldProps) {
  const id = useId()

  return (
    <fieldset className={styles.fieldset}>
      <legend>{legend}</legend>
      {hint && <p className={styles.hint}>{hint}</p>}
      <div className={styles.languages}>
        {locales.map((locale) => (
          <label key={locale} htmlFor={`${id}-${locale}`} className={styles.textField}>
            <span>
              {localeNames[locale]}
              {value[locale].trim().length === 0 && (
                <strong className={styles.missing}> · preencha este idioma</strong>
              )}
            </span>
            <textarea
              id={`${id}-${locale}`}
              lang={htmlLang[locale]}
              rows={rows}
              value={value[locale]}
              aria-label={`${legend} em ${localeNames[locale]}`}
              onChange={(event) => onChange({ ...value, [locale]: event.target.value })}
            />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
