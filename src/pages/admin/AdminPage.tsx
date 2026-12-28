import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Logo } from '../../components/Logo/Logo'
import { settingsLookup, type CatalogSetting } from '../../data/tours/catalogSettings'
import type { TourCategory } from '../../types'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { createAdminApi, getAdminClient, type AdminApi } from './adminApi'
import { adminCatalog, adminCategories, categoryLabels } from './catalog'
import { Greeting } from './Greeting'
import { greetingName } from './greetingName'
import { matchesSearch } from './listHelpers'
import { UNSAVED_MESSAGE, useUnsavedChanges } from './useUnsavedChanges'
import { TourEditor } from './TourEditor'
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

type Filter = 'Todos' | TourCategory

const filters: Filter[] = ['Todos', ...adminCategories]

const countByFilter = (filter: Filter) =>
  filter === 'Todos'
    ? adminCatalog.length
    : adminCatalog.filter((item) => item.tour.category === filter).length

interface TourListProps {
  api: AdminApi
  onDirtyChange?: (tourId: string, dirty: boolean) => void
}

export function TourList({ api, onDirtyChange }: TourListProps) {
  const [settings, setSettings] = useState<CatalogSetting[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [filter, setFilter] = useState<Filter>('Todos')
  const [query, setQuery] = useState('')
  const lookup = useMemo(() => settingsLookup(settings ?? []), [settings])

  useEffect(() => {
    api
      .loadSettings()
      .then(setSettings)
      .catch(() => setLoadError(true))
  }, [api])

  if (loadError) {
    return (
      <p role="alert" className={styles.error}>
        Não foi possível carregar os passeios. Atualize a página para tentar de novo.
      </p>
    )
  }

  if (!settings) return <p className={styles.hint}>Carregando os passeios…</p>

  const isVisible = (item: (typeof adminCatalog)[number]) =>
    (filter === 'Todos' || item.tour.category === filter) && matchesSearch(item, query)
  const visibleCount = adminCatalog.filter(isVisible).length
  const searching = query.trim().length > 0

  return (
    <>
      <label className={styles.search}>
        <span>Buscar passeio</span>
        <input
          type="search"
          value={query}
          placeholder="Ex.: canoa, Victa Maris, buggy"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className={styles.tabs} role="tablist" aria-label="Categorias de passeios">
        {filters.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={filter === item}
            className={filter === item ? styles.tabActive : styles.tab}
            onClick={() => setFilter(item)}
          >
            {categoryLabels[item]}
            <span className={styles.tabCount}>{countByFilter(item)}</span>
          </button>
        ))}
      </div>
      {searching && (
        <p className={styles.hint} role="status">
          {visibleCount === 0
            ? 'Nenhum passeio encontrado. Confira o nome ou troque de aba.'
            : visibleCount === 1
              ? '1 passeio encontrado.'
              : `${visibleCount} passeios encontrados.`}
        </p>
      )}
      <div className={styles.list} role="tabpanel" aria-label={categoryLabels[filter]}>
        {adminCatalog.map((item) => (
          <div key={item.tour.id} hidden={!isVisible(item)}>
            <TourEditor
              item={item}
              lookup={lookup}
              onDirtyChange={onDirtyChange}
              onUpload={(folder, file) => api.uploadPhoto(folder, file)}
              onSave={async (changes, removedUploads) => {
                await api.saveChanges(changes, removedUploads)
                setSettings((current) => {
                  const changed = new Set([
                    ...changes.deletes,
                    ...changes.upserts.map((entry) => entry.key),
                  ])
                  return [
                    ...(current ?? []).filter((setting) => !changed.has(setting.key)),
                    ...changes.upserts.map(({ key, values }) => ({
                      key,
                      ...values,
                      updatedAt: new Date().toISOString(),
                    })),
                  ]
                })
              }}
            />
          </div>
        ))}
      </div>
    </>
  )
}

function AdminPanel({ supabase }: { supabase: SupabaseClient }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const api = useMemo(() => createAdminApi(supabase), [supabase])
  const { hasUnsaved, onDirtyChange } = useUnsavedChanges()

  const signOut = () => {
    if (hasUnsaved && !window.confirm(UNSAVED_MESSAGE)) return
    supabase.auth.signOut()
  }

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
          <Greeting name={greetingName(session.user.user_metadata)} />
          <h1>Passeios</h1>
          <p className={styles.hint}>
            Toque em um passeio para abrir. Você pode mostrar ou esconder passeios e opções, editar
            os textos, escolher a capa, organizar as fotos e mudar os preços. Depois de salvar, as
            mudanças aparecem no site para os visitantes.
          </p>
        </div>
        <button type="button" className={styles.secondary} onClick={signOut}>
          Sair
        </button>
      </div>
      <TourList api={api} onDirtyChange={onDirtyChange} />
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
        <Link to="/" target="_blank" rel="noopener" className={styles.siteLink}>
          Ver o site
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
