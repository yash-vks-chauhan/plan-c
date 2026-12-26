'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { MotionConfig } from 'motion/react'
import {
  Radio,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileSearch,
  Building2,
  History,
  Moon,
  Sun,
  Table2,
  Target,
  Trash2,
  X,
} from 'lucide-react'
import { label } from '../../src/engine'
import { maps } from '../../src/map-files'
import { reportDate, reportFor } from '../../src/report'
import type { Analysis } from '../../src/contracts'
import { clearPast, past, useRun } from './useRun'
import { AssetInfo, Constraints, HowTo, Overlay, inferenceLabel, modes } from './common'
import { Report } from './Report'
import { Challenge } from './Challenge'
import { Planner } from './Planner'
import { Now } from './Now'
import { Replay } from './Replay'
import { Evidence } from './Evidence'

const CityTour = dynamic(() => import('./CityTour').then((m) => m.CityTour), {
  loading: () => (
    <div className="nyc-loading" role="status">
      Opening New York…
    </div>
  ),
})
const views = ['challenge', 'now', 'planner', 'replay', 'evidence', 'city'] as const
type Page = (typeof views)[number]
const names = { ...modes, now: 'Live station', city: '3D city', replay: 'Replay', evidence: 'Evidence' }
const icons = {
  challenge: Target,
  now: Radio,
  city: Building2,
  planner: Table2,
  replay: History,
  evidence: FileSearch,
}
type Dialog = 'settings' | 'help' | 'history' | 'report' | number | null
export default function Workspace() {
  const [page, setPage] = useState<Page>('challenge')
  const [scenePath, setScenePath] = useState('')
  const [revision, bump] = useState(0)
  const [intro, setIntro] = useState<'home' | 'ride' | null>('home')
  const [entrance, setEntrance] = useState(false)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dark, setDark] = useState(true)
  const [notice, setNotice] = useState('')
  const a = useRun('challenge'),
    b = useRun('planner')
  const current = page === 'planner' ? b : a
  const link = useRef<AbortController | null>(null)
  const close = () => {
    if (location.hash.startsWith('#run/')) history.replaceState(history.state, '', '#' + page)
    setDialog(null)
  }
  const go = (to: Page) => {
    if (to === 'city' || to === 'now') maps.prepare()
    link.current?.abort()
    if ((to === 'now' || to === 'replay') && page === to) bump((n) => n + 1)
    setScenePath(to === 'now' || to === 'city' || to === 'replay' ? '#' + to : '')
    setIntro(null)
    setEntrance(false)
    setPage(to)
    setDialog(null)
    setNotice('')
    if (location.hash !== '#' + to) history.pushState(history.state, '', '#' + to)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const open = (value: Analysis, choice = 0, fromURL = false) => {
    try {
      reportFor(value, choice)
      const target = value.state.mode
      if (!fromURL) go(target)
      else setPage(target)
      ;(target === 'challenge' ? a : b).view(value, choice)
      setNotice('')
      setDialog('report')
    } catch {
      setDialog(null)
      setNotice('This run uses a different snapshot or could not be verified. Run a new investigation.')
    }
  }
  useLayoutEffect(() => {
    document.documentElement.dataset.ready = 'true'
    setDark(document.documentElement.dataset.theme === 'dark')
    const load = async () => {
      const [view, id, n] = location.hash.slice(1).split('/')
      if (view === 'city' || view === 'now') maps.prepare()
      if (view === 'replay' || view === 'now' || view === 'city') bump((n) => n + 1)
      setScenePath(view === 'now' || view === 'city' || view === 'replay' ? location.hash : '')
      link.current?.abort()
      setDialog(null)
      setEntrance(false)
      setNotice('')
      if (!view || (view === 'ride' && !id)) {
        setPage('challenge')
        setIntro(view ? 'ride' : 'home')
        window.scrollTo({ top: 0, behavior: 'instant' })
        return
      }
      setIntro(null)
      if (view === 'run' && id) {
        setPage('challenge')
        const controller = new AbortController()
        link.current = controller
        setNotice('Loading the saved run…')
        try {
          const res = await fetch('/api/runs/' + encodeURIComponent(id), { signal: controller.signal })
          if (!res.ok) throw Error()
          const value = await res.json()
          if (!controller.signal.aborted) open(value, Number(n) || 0, true)
        } catch {
          if (!controller.signal.aborted)
            setNotice('That saved run is unavailable or expired. You can start a new one.')
        }
        return
      }
      setPage(views.find((v) => v === view) || 'challenge')
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    void load()
    window.addEventListener('hashchange', load)
    return () => {
      link.current?.abort()
      window.removeEventListener('hashchange', load)
    }
  }, [])
  useEffect(() => {
    if (!entrance) return
    document.getElementById('main')?.focus({ preventScroll: true })
    const timer = window.setTimeout(() => setEntrance(false), 1200)
    return () => window.clearTimeout(timer)
  }, [entrance])
  function enter() {
    setEntrance(true)
    setIntro(null)
    history.replaceState(history.state, '', '#challenge')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  useEffect(() => {
    document.title =
      'Plan C · ' + (intro ? 'One rider. Two schedules.' : names[page]) + ' | NYC elevator maintenance'
  }, [page, intro])
  function theme() {
    const next = !dark
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    setDark(next)
    try {
      localStorage.setItem('pc-theme', next ? 'dark' : 'light')
    } catch {}
  }
  const props = {
    runner: current,
    settings: () => setDialog('settings'),
    report: () => setDialog('report'),
    inspect: (id: number) => setDialog(id),
  }
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={
          intro ? 'watching' : page === 'city' ? 'exploring' : entrance ? 'arriving' : 'workspace'
        }
      >
        <a
          className="skip"
          href="#main"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('main')?.focus()
          }}
        >
          Skip to content
        </a>
        <header className="masthead">
          <div className="wrap-site nav-row">
            <a
              className="brand"
              href="#challenge"
              onClick={(e) => {
                e.preventDefault()
                go('challenge')
              }}
              aria-label="Plan C home"
            >
              <img src="/mark.svg" width="35" height="35" alt="" />
              Plan C
            </a>
            <nav aria-label="Workspace">
              {views.map((v) => {
                const Icon = icons[v]
                return (
                  <a
                    key={v}
                    className="nav-link"
                    onPointerEnter={v === 'city' || v === 'now' ? maps.prepare : undefined}
                    onFocus={v === 'city' || v === 'now' ? maps.prepare : undefined}
                    href={'#' + v}
                    aria-current={page === v ? 'page' : undefined}
                    onClick={(e) => {
                      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
                        e.preventDefault()
                        go(v)
                      }
                    }}
                  >
                    <Icon size={17} />
                    {names[v]}
                  </a>
                )
              })}
            </nav>
            <div className="nav-tools">
              <button
                className="history-link"
                onClick={() => setDialog('history')}
                aria-label="Run history"
                title="Run history"
              >
                <Clock3 size={17} />
                <span>Run history</span>
              </button>
              <i />
              <button
                className="icon-button"
                aria-label="Help"
                title="Help"
                onClick={() => setDialog('help')}
              >
                <CircleHelp size={19} />
              </button>
              <button
                className="icon-button"
                aria-label={dark ? 'Use light theme' : 'Use dark theme'}
                title={dark ? 'Use light theme' : 'Use dark theme'}
                onClick={theme}
              >
                {dark ? <Sun size={19} /> : <Moon size={18} />}
              </button>
            </div>
          </div>
        </header>
        <main
          className={
            page === 'city'
              ? 'nyc-stage'
              : page === 'challenge' || page === 'now'
                ? 'wrap-site theater'
                : 'wrap-site'
          }
          id="main"
          tabIndex={-1}
        >
          {notice && (
            <div className="notice flex items-center justify-between gap-3" role="status">
              {notice}
              <button className="icon-button" aria-label="Dismiss message" onClick={() => setNotice('')}>
                <X size={16} />
              </button>
            </div>
          )}
          {page === 'challenge' ? (
            <Challenge
              {...props}
              feature={intro ? { auto: intro === 'home', enter, city: () => go('city') } : undefined}
              planner={() => go('planner')}
              help={() => setDialog('help')}
            />
          ) : page === 'city' ? (
            <CityTour key={revision + scenePath} path={scenePath} />
          ) : page === 'now' ? (
            <Now
              key={revision + scenePath}
              path={scenePath}
              challenge={() => go('challenge')}
              inspect={props.inspect}
            />
          ) : page === 'planner' ? (
            <Planner {...props} />
          ) : page === 'replay' ? (
            <Replay key={revision + scenePath} path={scenePath} />
          ) : (
            <Evidence />
          )}
        </main>
        <footer className="wrap-site app-footer">
          <div>
            <span>Plan C</span>
            <b>·</b> NYC · Planning simulation
          </div>
          <div className="footer-info">
            <span>{page === 'now' ? 'Estimates may be delayed' : 'Snapshot · Dec 26, 2026 UTC'}</span>
            <b>·</b>
            <a
              href="#evidence"
              onClick={(e) => {
                e.preventDefault()
                go('evidence')
              }}
            >
              Sources & limits
            </a>
          </div>
        </footer>
      </div>
      {dialog === 'settings' && (
        <Overlay title="Change constraints" subtitle={names[page]} close={close}>
          <Constraints runner={current} done={close} />
        </Overlay>
      )}
      {dialog === 'help' && (
        <Overlay title="How Plan C works" subtitle="Guide" close={close}>
          <HowTo mode={current.mode} />
        </Overlay>
      )}
      {typeof dialog === 'number' && (
        <Overlay title={label(dialog)} subtitle="Equipment record" close={close}>
          <AssetInfo id={dialog} runner={current} />
        </Overlay>
      )}
      {dialog === 'history' && (
        <Overlay title="Run history" subtitle="This browser" close={close}>
          <HistoryList open={open} />
        </Overlay>
      )}
      {dialog === 'report' && current.result && (
        <Overlay
          title="Corrective action report"
          subtitle={'14 St / 6 Av · ' + names[page]}
          close={close}
          wide
        >
          <Report runner={current} />
        </Overlay>
      )}
    </MotionConfig>
  )
}
function HistoryList({ open }: { open: (result: Analysis) => void }) {
  const [history, setHistory] = useState(past)
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="stack">
      <p>
        Up to 15 recent investigations are kept in this browser. Choose a run to restore its constraints
        and report.
      </p>
      {history.length ? (
        <div className="history-list">
          {history.map((run) => (
            <button key={run.id} onClick={() => open(run)}>
              <div>
                <strong>
                  {names[run.state.mode]} · {run.outcome}
                </strong>
                <small>
                  {reportDate(run.at)} · {inferenceLabel(run)}
                </small>
              </div>
              <ChevronRight size={17} />
            </button>
          ))}
        </div>
      ) : (
        <div className="inset">
          <h3>No runs yet</h3>
          <p>Run Plan C from Challenge or Planner to save your first result.</p>
        </div>
      )}
      {history.length > 0 && (
        <div className="flex items-center gap-2">
          <button
            className="btn secondary"
            onClick={() => {
              if (!confirm) setConfirm(true)
              else {
                clearPast()
                setHistory([])
              }
            }}
          >
            <Trash2 size={15} />
            {confirm ? 'Confirm clearing this browser' : 'Clear local history'}
          </button>
          {confirm && (
            <button className="btn ghost" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          )}
        </div>
      )}
      <p className="caption">
        When storage is connected, a shareable report is accessible for 30 days. Raw operator notes are
        excluded. Clearing this browser leaves shared links intact.
      </p>
    </div>
  )
}
