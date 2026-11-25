import type React from 'react'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useNavigate, useOutletContext, useParams } from 'react-router-dom'

import DOMPurify from 'dompurify'

import api from '../services/api'

import Spinner from '../components/Common/Spinner'
import ForgeTabs from '../components/Common/ForgeTabs'

import { toast } from '../store/toastStore'

import type { LayoutOutletContext } from '../components/Layout/Layout'



type SearchResponse = {

  results: string[]

  total: number

  page: number

  limit: number

  pages: number

}



type ManResponse = {

  command: string

  section: string

  content: string

  format: 'text' | 'html'

  source: 'man' | 'database'

  lang?: 'ru' | 'en'

  note?: string

}



type RouteParams = {

  command?: string

}



function readManLang(): 'ru' | 'en' {

  const raw = localStorage.getItem('man_lang')

  return raw === 'ru' ? 'ru' : 'en'

}



export default function ManPage(): React.ReactElement {

  const params = useParams<RouteParams>()

  const navigate = useNavigate()

  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()



  const lastManRequestIdRef = useRef(0)



  const urlCommand = useMemo(() => {

    const raw = params.command

    if (!raw) return ''

    try {

      return decodeURIComponent(raw)

    } catch {

      return raw

    }

  }, [params.command])



  const [query, setQuery] = useState('')

  const [searchData, setSearchData] = useState<SearchResponse | null>(null)

  const [currentMan, setCurrentMan] = useState<ManResponse | null>(null)

  const [loadingSearch, setLoadingSearch] = useState(false)

  const [loadingMan, setLoadingMan] = useState(false)

  const [currentPage, setCurrentPage] = useState(1)



  const [lang, setLang] = useState<'ru' | 'en'>(() => readManLang())



  useEffect(() => {

    setHeaderLeft(

      <div>

        <h1 className="page-title">Linux MAN — полная документация</h1>

        <p className="app-shell-subtitle max-w-2xl">Поиск по командам и просмотр man-страниц</p>

      </div>

    )

    return () => setHeaderLeft(null)

  }, [setHeaderLeft])



  const openMan = useCallback(

    async (cmd: string, format: 'text' | 'html' = 'text', forcedLang?: 'ru' | 'en') => {

      const trimmed = String(cmd || '').trim()

      if (!trimmed) return



      const requestId = ++lastManRequestIdRef.current



      setLoadingMan(true)

      try {

        const currentLang = forcedLang || lang

        const res = (await api.get(`/man/${encodeURIComponent(trimmed)}`, {

          params: { format, lang: currentLang },

        })) as any



        const data = (res?.data || null) as any

        if (requestId !== lastManRequestIdRef.current) {

          return

        }



        const returnedCommand = String(data?.command || '').trim()

        if (returnedCommand && returnedCommand.toLowerCase() !== trimmed.toLowerCase()) {

          toast().error(`MAN вернул команду "${returnedCommand}", хотя запрашивали "${trimmed}"`)

          return

        }

        

        if (data && typeof data === 'object' && 'error' in data) {

          toast().error(String((data as any).error || 'Ошибка загрузки MAN'))

          setCurrentMan(null)

          return

        }



        setCurrentMan(data as ManResponse)

      } catch (err: any) {

        if (requestId !== lastManRequestIdRef.current) {

          return

        }

        const msg = err?.response?.data?.error || 'Ошибка загрузки MAN'

        toast().error(msg)

        setCurrentMan(null)

      } finally {

        if (requestId === lastManRequestIdRef.current) {

          setLoadingMan(false)

        }

      }

    },

    [lang]

  )



  const handleLangChange = (newLang: 'ru' | 'en') => {

    if (newLang === lang) return

    setLang(newLang)

    localStorage.setItem('man_lang', newLang)

    // Если у нас открыта текущая man-страница, перезагружаем её с новым языком

    if (currentMan?.command) {

      openMan(currentMan.command, currentMan.format, newLang)

    }

  }



  useEffect(() => {

    if (!urlCommand) return

    openMan(urlCommand, currentMan?.format || 'text', lang)

    // eslint-disable-next-line react-hooks/exhaustive-deps

  }, [urlCommand])



  useEffect(() => {

    if (urlCommand) return

    setCurrentMan(null)

  }, [urlCommand])



  const searchMan = useCallback(

    async (page = 1) => {

      const q = query.trim()

      if (!q) return



      setLoadingSearch(true)

      try {

        const res = (await api.get('/man/search', {

          params: { q, page, limit: 30 },

        })) as any



        const data = (res?.data || null) as SearchResponse | null

        setSearchData(data)

        setCurrentPage(Number(data?.page || page))

      } catch (err: any) {

        const msg = err?.response?.data?.error || 'Ошибка поиска'

        toast().error(msg)

      } finally {

        setLoadingSearch(false)

      }

    },

    [query]

  )



  const copyAll = () => {

    if (!currentMan?.content) return

    navigator.clipboard.writeText(currentMan.content)

    toast().success('MAN скопирован в буфер')

  }



  const copyExamples = () => {

    if (!currentMan?.content) return



    const lines = currentMan.content.split('\n')

    const exampleLines: string[] = []

    let inExampleBlock = false



    const exampleHeader = /^(Examples?|Примеры?|EXAMPLES?)\s*$/i

    const commandPrompt = /^[ ]*[$#]\s+/



    for (const line of lines) {

      if (exampleHeader.test(line.trim())) {

        inExampleBlock = true

        exampleLines.push(line)

        continue

      }

      if (inExampleBlock) {

        if (line.trim() === '' || commandPrompt.test(line)) {

          exampleLines.push(line)

        } else {

          inExampleBlock = false

        }

      } else if (commandPrompt.test(line)) {

        exampleLines.push(line)

      }

    }



    const examplesText = exampleLines.join('\n')

    if (examplesText.trim()) {

      navigator.clipboard.writeText(examplesText)

      toast().success('Примеры команд скопированы')

    } else {

      toast().info('Примеры не найдены в этой странице')

    }

  }



  const sanitizedHTML = useMemo(() => {

    if (currentMan?.format !== 'html' || !currentMan?.content) return ''

    return DOMPurify.sanitize(currentMan.content, { USE_PROFILES: { html: true } })

  }, [currentMan])



  return (

    <div className="max-w-7xl h-[calc(100vh-140px)] flex flex-col">

      <div className="flex flex-col gap-4 mb-6 shrink-0">

        <div className="flex justify-end">
          <ForgeTabs
            ariaLabel="Язык MAN"
            value={lang}
            onChange={handleLangChange}
            tabs={[
              { id: 'ru' as const, label: 'Русский' },
              { id: 'en' as const, label: 'English' },
            ]}
          />
        </div>

        <div className="forge-panel p-5">

          <div className="flex flex-col sm:flex-row gap-3">

            <input

              type="text"

              value={query}

              onChange={(e) => setQuery(e.target.value)}

              onKeyDown={(e) => e.key === 'Enter' && searchMan(1)}

              placeholder="Например: ls, grep, systemctl..."

              className="flex-1 h-11 px-4 rounded-xl landing-input"

            />

            <button

              type="button"

              onClick={() => searchMan(1)}

              disabled={loadingSearch}

              className="min-h-11 px-6 py-2 rounded-xl font-semibold landing-btn disabled:opacity-40"

            >

              {loadingSearch ? 'Ищу...' : 'Найти'}

            </button>

          </div>

        </div>

      </div>



      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">

        <div className="forge-panel p-5 overflow-hidden flex flex-col min-h-0">

          <div className="flex items-center justify-between mb-3">

            <div className="forge-section-heading">Результаты поиска</div>

          </div>



          {searchData && (

            <div className="text-xs text-[var(--text-secondary)] mb-3">

              Найдено: {searchData.total} · Стр. {searchData.page} из {searchData.pages}

            </div>

          )}



          {!loadingSearch && !searchData?.results?.length && !currentMan && (

            <div className="text-sm text-[var(--text-secondary)]">

              {query.trim() ? 'Ничего не найдено' : 'Введите поисковый запрос или выберите команду из списка'}

            </div>

          )}



          <div className="space-y-2 flex-1 min-h-0 overflow-auto thin-scrollbar">

            {((searchData?.results || []) as string[]).sort((a, b) => {

              const nameA = a.split(/\s+\(/)[0].toLowerCase()

              const nameB = b.split(/\s+\(/)[0].toLowerCase()

              const q = query.toLowerCase().trim()

              const exactA = nameA === q

              const exactB = nameB === q

              if (exactA && !exactB) return -1

              if (!exactA && exactB) return 1

              return 0 // сохраняем исходный порядок для неточных совпадений

            }).map((cmd) => {

              // Извлекаем имя команды из результата поиска (например, "ls (1)" -> "ls")

              const commandName = cmd.split(/\s+\(/)[0]

              return (

                <button

                  key={cmd}

                  type="button"

                  onClick={() => {

                    navigate(`/man/${encodeURIComponent(commandName)}`)

                  }}

                  className="w-full text-left px-4 py-3 rounded-xl border hover:bg-white/[0.04] transition-colors"

                  style={{ borderColor: 'var(--glass-border)' }}

                >

                  <div className="flex items-center justify-between gap-3">

                    <span className="font-mono font-semibold text-[var(--text-primary)]">{cmd}</span>

                    <span className="text-xs" style={{ color: 'var(--icon-accent)' }}>→ открыть</span>

                  </div>

                </button>

              )

            })}

          </div>



          {searchData && searchData.pages > 1 && (

            <div className="mt-4 flex items-center justify-center gap-2">

              <button

                type="button"

                onClick={() => searchMan(currentPage - 1)}

                disabled={currentPage <= 1}

                className="h-10 w-10 rounded-xl flex items-center justify-center landing-btn disabled:opacity-30"

              >

                ‹

              </button>

              <div className="h-10 px-4 rounded-xl flex items-center justify-center text-sm font-semibold"

                style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--text-primary)' }}

              >

                {currentPage} / {searchData.pages}

              </div>

              <button

                type="button"

                onClick={() => searchMan(currentPage + 1)}

                disabled={currentPage >= searchData.pages}

                className="h-10 w-10 rounded-xl flex items-center justify-center landing-btn disabled:opacity-30"

              >

                ›

              </button>

            </div>

          )}

        </div>



        <div className="forge-panel p-5 overflow-hidden flex flex-col min-h-0">

          {!currentMan && (

            <div className="text-sm text-[var(--text-secondary)]">Откройте команду из списка слева или перейдите на /man/&lt;command&gt;</div>

          )}



          {currentMan && (

            <div className="relative flex flex-col min-h-0 flex-1">

              {loadingMan && (

                <div className="absolute inset-0 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}>

                  <Spinner />

                </div>

              )}



              <div className="flex items-start justify-between gap-3 mb-4 border-b pb-4" style={{ borderColor: 'var(--glass-border)' }}>

                <div className="min-w-0">

                  <div className="flex items-center gap-2 flex-wrap">

                    <div className="text-lg font-bold font-mono text-[var(--text-primary)]">

                      {currentMan.command} ({currentMan.section})

                    </div>

                    {currentMan.source === 'database' && (

                      <span className="text-xs px-2 py-1 rounded-full border" style={{ borderColor: 'rgba(251, 191, 36, 0.25)', color: 'rgba(251, 191, 36, 0.95)', backgroundColor: 'rgba(251, 191, 36, 0.08)' }}>

                        из базы

                      </span>

                    )}

                    {currentMan.lang && (

                      <span className="text-xs px-2 py-1 rounded-full border" style={{ borderColor: 'rgba(96, 165, 250, 0.25)', color: 'rgba(96, 165, 250, 0.95)', backgroundColor: 'rgba(96, 165, 250, 0.08)' }}>

                        {currentMan.lang === 'ru' ? 'русский' : 'english'}

                      </span>

                    )}

                  </div>



                  {currentMan.note && (

                    <div className="mt-2 text-sm" style={{ color: 'rgba(251, 191, 36, 0.95)' }}>

                      {currentMan.note}

                    </div>

                  )}

                </div>



                <button

                  type="button"

                  onClick={() => setCurrentMan(null)}

                  className="h-10 w-10 rounded-xl flex items-center justify-center landing-btn"

                  aria-label="Закрыть"

                >

                  ✕

                </button>

              </div>



              <div className="rounded-2xl overflow-hidden flex-1 min-h-0">

                {currentMan.format === 'html' ? (

                  <div className="man-html h-full overflow-auto thin-scrollbar" dangerouslySetInnerHTML={{ __html: sanitizedHTML }} />

                ) : (

                  <pre className="whitespace-pre-wrap leading-relaxed font-mono text-sm h-full overflow-auto thin-scrollbar" style={{ color: 'var(--text-primary)' }}>

                    {currentMan.content}

                  </pre>

                )}

              </div>



              <div className="mt-4 flex flex-wrap gap-2 shrink-0">

                <button

                  type="button"

                  onClick={copyAll}

                  className="min-h-11 px-4 py-2 rounded-xl font-semibold landing-btn"

                >

                  Копировать весь MAN

                </button>

                <button

                  type="button"

                  onClick={copyExamples}

                  className="min-h-11 px-4 py-2 rounded-xl font-semibold landing-btn"

                >

                  Копировать примеры

                </button>



                {currentMan.source === 'man' && (

                  <div className="flex items-center gap-2 ml-auto">

                    <button

                      type="button"

                      onClick={() => openMan(currentMan.command, 'text', lang)}

                      className={`h-10 px-3 rounded-xl text-xs font-semibold ${currentMan.format === 'text' ? 'glass-accent-green text-white' : 'landing-btn'}`}

                    >

                      текст

                    </button>

                    <button

                      type="button"

                      onClick={() => openMan(currentMan.command, 'html', lang)}

                      className={`h-10 px-3 rounded-xl text-xs font-semibold ${currentMan.format === 'html' ? 'glass-accent-green text-white' : 'landing-btn'}`}

                    >

                      HTML

                    </button>

                  </div>

                )}

              </div>

            </div>

          )}

        </div>

      </div>

    </div>

  )

}

