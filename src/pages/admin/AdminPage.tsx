import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Logo } from '../../components/Logo/Logo'
import { privateBoats } from '../../data/tours/boats'
import type { BoatSetting } from '../../data/tours/boatSettings'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { createAdminApi, getAdminClient, type AdminApi } from './adminApi'
import { BoatEditor } from './BoatEditor'
import styles from './AdminPage.module.css'

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

function LoginForm({ supabase }: { supabase: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (signInError) setError('E-mail ou senha incorretos.')
  }

  return (
    <form className={styles.login} onSubmit={handleSubmit}>
      <h1>Entrar no painel</h1>
      <label>
        <span>E-mail</span>
        <input
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        <span>Senha</span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <button type="submit" className={styles.primary} disabled={loading}>
        {loading ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  )
}

export function BoatList({ api }: { api: AdminApi }) {
  const [settings, setSettings] = useState<BoatSetting[] | null>(null)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    api
      .loadSettings()
      .then(setSettings)
      .catch(() => setLoadError(true))
  }, [api])

  if (loadError) {
    return (
      <p role="alert" className={styles.error}>
        Não foi possível carregar as lanchas. Atualize a página para tentar de novo.
      </p>
    )
  }

  if (!settings) return <p className={styles.hint}>Carregando as lanchas…</p>

  const updateSetting = (boatId: string, next?: BoatSetting) =>
    setSettings((current) => [
      ...(current ?? []).filter((item) => item.boatId !== boatId),
      ...(next ? [next] : []),
    ])

  return (
    <div className={styles.list}>
      {privateBoats.map((boat) => {
        const boatId = boat.option.id
        return (
          <BoatEditor
            key={boatId}
            boat={boat}
            setting={settings.find((item) => item.boatId === boatId)}
            onUpload={(file) => api.uploadPhoto(boatId, file)}
            onSave={async (values, removedUploads) => {
              await api.saveSetting(boatId, values, removedUploads)
              const isEmpty =
                values.archived === null && values.prices === null && values.photos === null
              updateSetting(boatId, isEmpty ? undefined : { boatId, ...values })
            }}
            onReset={async (uploads) => {
              await api.resetSetting(boatId, uploads)
              updateSetting(boatId)
            }}
          />
        )
      })}
    </div>
  )
}

function AdminPanel({ supabase }: { supabase: SupabaseClient }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const api = useMemo(() => createAdminApi(supabase), [supabase])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => data.subscription.unsubscribe()
  }, [supabase])

  if (!ready) return <p className={styles.hint}>Carregando…</p>
  if (!session) return <LoginForm supabase={supabase} />

  return (
    <>
      <div className={styles.intro}>
        <div>
          <h1>Lanchas privativas</h1>
          <p className={styles.hint}>
            Mostre ou esconda lanchas, mude preços e organize as fotos. Depois de salvar, as
            mudanças aparecem no site para os visitantes.
          </p>
        </div>
        <button type="button" className={styles.secondary} onClick={() => supabase.auth.signOut()}>
          Sair
        </button>
      </div>
      <BoatList api={api} />
    </>
  )
}

export default function AdminPage() {
  useDocumentTitle('Painel | Adriano Noronha Passeios')
  useNoIndex()
  const supabase = getAdminClient()

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <Logo />
        <Link to="/passeios/lanchas-privativas" className={styles.siteLink}>
          Ver lanchas no site
        </Link>
      </header>
      <main className={styles.content}>
        {supabase ? (
          <AdminPanel supabase={supabase} />
        ) : (
          <p role="alert" className={styles.error}>
            O painel ainda não foi configurado. Fale com a Camila.
          </p>
        )}
      </main>
    </div>
  )
}
