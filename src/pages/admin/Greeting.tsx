import type { CSSProperties } from 'react'
import styles from './AdminPage.module.css'

export function Greeting({ name }: { name: string }) {
  const text = `Olá, ${name}`
  const letters = Array.from(text)

  return (
    <p className={styles.greeting} aria-label={text}>
      {letters.map((letter, index) => (
        <span
          key={`${letter}-${index}`}
          aria-hidden="true"
          className={styles.greetingLetter}
          style={{ '--i': index } as CSSProperties}
        >
          {letter}
        </span>
      ))}
      <span
        aria-hidden="true"
        className={styles.greetingWave}
        style={{ '--i': letters.length } as CSSProperties}
      >
        {' 👋'}
      </span>
    </p>
  )
}
