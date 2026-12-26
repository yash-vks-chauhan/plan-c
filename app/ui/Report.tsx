import { useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Link2,
  Printer,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { reportFor, csv, reportDate } from '../../src/report'
import { sourceFor, label } from '../../src/engine'
import type { Runner } from './useRun'
import { SourceLink, Trace, ModelNote, duration, inferenceLabel } from './common'

export function Report({ runner }: { runner: Runner }) {
  const run = runner.result!
  const data = reportFor(run, runner.choice)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [link, setLink] = useState('')
  async function download(type: 'pdf' | 'csv' | 'json') {
    setBusy(true)
    setStatus('')
    try {
      const file =
        type === 'csv'
          ? new Blob([csv(data)], { type: 'text/csv;charset=utf-8' })
          : type === 'json'
            ? new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
            : new Blob([new Uint8Array(await (await import('../../src/pdf')).makePdf(data))], {
                type: 'application/pdf',
              })
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download =
        'plan-c-' + run.state.mode + '-' + run.id.slice(0, 8) + '-v' + (runner.choice + 1) + '.' + type
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      setStatus(type.toUpperCase() + ' ready.')
    } catch {
      setStatus('Could not export. Try another format.')
    } finally {
      setBusy(false)
    }
  }
  async function share() {
    const addr = new URL(location.href)
    addr.hash = 'run/' + run.id + '/' + runner.choice
    setLink(addr.href)
    try {
      await navigator.clipboard.writeText(addr.href)
      setStatus('Share link copied. Anyone with it can view this run for 30 days.')
    } catch {
      setStatus('Copy the read-only link below. It works for 30 days.')
    }
  }
  return (
    <div className="stack report">
      <div className="report-band">
        <div className="eyebrow">{data.scope}</div>
        <h2>{run.outcome}</h2>
        <p>{data.summary}</p>
        <div className="report-meta">
          {reportDate(data.at)} · {data.dataset} · {data.id.slice(0, 8)}
        </div>
      </div>
      <div>
        <div className="report-actions">
          <button disabled={busy} className="btn primary" onClick={() => download('pdf')}>
            <Download size={16} />
            PDF
          </button>
          <button disabled={busy} className="btn secondary" onClick={() => download('csv')}>
            <FileSpreadsheet size={16} />
            CSV
          </button>
          <button disabled={busy} className="btn secondary" onClick={() => download('json')}>
            <FileJson size={16} />
            JSON
          </button>
          {run.stored && (
            <button className="btn secondary" onClick={share}>
              <Link2 size={16} />
              Copy link
            </button>
          )}
        </div>
        <p className="caption" role="status">
          {status ||
            (!run.stored
              ? 'This run is saved in this browser only. Download a copy to keep it.'
              : 'The read-only link includes constraints and results. The raw note is excluded.')}
        </p>
        {link && (
          <input
            className="share-input"
            aria-label="Report link"
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
      <div className="report-block">
        <h3>Published conflicts</h3>
        {data.conflicts.map((item) => (
          <p key={item} className="report-line">
            <TriangleAlert size={15} />
            {item}
          </p>
        ))}
        {!data.conflicts.length && <p>No conflicts returned.</p>}
        {run.state.faults.length > 0 && (
          <p className="caption">
            Extra outages · {run.state.faults.map((f) => label(f.id) + ' on Jan ' + f.night).join(', ')}
          </p>
        )}
      </div>
      <div className="report-block">
        <h3>{data.choice ? 'Proposed work · option ' + data.choice : 'Original work windows'}</h3>
        <table className="mini-table">
          <thead>
            <tr>
              <th>Lift</th>
              <th>Original</th>
              <th>Proposal</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr className={row.status === 'Move' ? 'delta' : ''} key={row.job}>
                <th scope="row">{row.job}</th>
                <td>Jan {row.sourceNight}</td>
                <td>{row.proposalNight ? 'Jan ' + row.proposalNight : '–'}</td>
                <td>{row.locked ? 'Locked' : row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.tests && (
          <p className="caption">
            {data.tests.feasible} of {data.tests.total.toLocaleString('en-US')} schedules meet all rules
            · {data.tests.optima} minimum-change solutions.
          </p>
        )}
        {data.verification?.ok && (
          <p className="verified">
            <ShieldCheck size={16} /> This option passed the independent verifier.
          </p>
        )}
      </div>
      {data.proof && data.tests && (
        <details className="proof">
          <summary>
            {data.tests.minMoves === null ? 'Why no plan fits' : 'Why this is the minimum'}{' '}
            <ChevronDown size={16} />
          </summary>
          <p>
            A second search assigned each job to every possible night, starting with{' '}
            {data.proof.assignments.toLocaleString('en-US')} combinations. It checked job counts, locks
            and routes independently.
          </p>
          <table className="mini-table">
            <caption className="sr-only">Independent results by number of jobs moved</caption>
            <thead>
              <tr>
                <th scope="col">Jobs moved</th>
                <th scope="col">Count &amp; locks fit</th>
                <th scope="col">All checks pass</th>
              </tr>
            </thead>
            <tbody>
              {data.proof.counts.map((row) => (
                <tr key={row.moves} className={row.moves === data.tests!.minMoves ? 'delta' : ''}>
                  <th scope="row">
                    {row.moves}
                    {row.moves === data.tests!.minMoves ? (
                      <span className="sr-only"> minimum</span>
                    ) : null}
                  </th>
                  <td>{row.eligible}</td>
                  <td>{row.valid}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {data.tests.minMoves === null
              ? 'No schedule passed every check. No locks were released.'
              : 'No schedule passes with fewer changes. Option 1 also minimizes the total number of calendar days moved.'}
          </p>
        </details>
      )}
      {data.resilience && (
        <details>
          <summary>
            One more outage <ChevronDown size={16} />
          </summary>
          <p>
            {data.resilience.selected.breaks} of {data.resilience.selected.tested} additional lift
            outages would break a modeled check. Each test assumes one additional outage for one night.
            The counts do not estimate likelihood.
          </p>
          {data.resilience.comparison.map((row) => (
            <div key={row.choice} className="remaining">
              <span>
                Option {row.choice}
                {row.choice === data.choice ? ' · selected' : ''}
              </span>
              <b>
                {row.breaks} / {row.tested} fail
              </b>
            </div>
          ))}
        </details>
      )}
      {data.proposalChecks.length > 0 && (
        <details>
          <summary>
            Remaining alternatives by night <ChevronDown size={16} />
          </summary>
          {data.proposalChecks.map((row, i) => (
            <div className="remaining" key={i}>
              <span>
                Jan {row.night} · {row.journey}
              </span>
              <b>{row.remaining}</b>
            </div>
          ))}
        </details>
      )}
      {data.counterfactuals.length > 0 && (
        <details>
          <summary>
            Other choices tested <ChevronDown size={16} />
          </summary>
          {data.counterfactuals.map((a) => (
            <p key={a.id}>
              {data.state.mode === 'challenge' ? 'Move ' + label(a.id) + ' alone · ' : ''}
              {a.reason}
            </p>
          ))}
        </details>
      )}
      <div className="report-block">
        <div className="flex items-center justify-between wrap gap-2">
          <h3>Agent trace</h3>
          <span className="tag">
            {inferenceLabel(run)} · {duration(data.ms)}
          </span>
        </div>
        <ModelNote result={run} />
        <Trace full steps={run.steps} />
        {run.usage && (
          <p className="caption">
            Model tokens in this run · {run.usage.input} input, {run.usage.output} output.
          </p>
        )}
      </div>
      <div className="report-block">
        <h3>Source evidence</h3>
        {data.evidence.map((e) => (
          <details key={e.source}>
            <summary>
              {e.source} → {e.via.join(' → ')} <span className="tag">{e.kind}</span>
              <ChevronDown size={16} />
            </summary>
            <blockquote>{e.evidence}</blockquote>
            {e.kind === 'Inferred' && (
              <p>
                {e.via[0]} · {sourceFor(e.via[0])?.notes}
              </p>
            )}
            <SourceLink url={e.url}>MTA equipment record</SourceLink>
          </details>
        ))}
        <div className="source-links">
          <SourceLink url={data.source.feed}>MTA schedule</SourceLink>
          <SourceLink url={data.source.inventory}>Asset inventory</SourceLink>
        </div>
      </div>
      <div className="inset">
        <h3>Operator review required</h3>
        <ul>
          {data.unknowns.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <p className="caption">{data.note}</p>
      </div>
    </div>
  )
}
