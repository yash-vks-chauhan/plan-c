import { Accessibility, ArrowRight, ChevronRight, MapPin, TrainFront, ArrowUpRight } from 'lucide-react'
import { type Arrivals } from '../../src/arrivals'
import { departures, type stationNow } from '../../src/ticker'
import { districts, nextAccessible } from '../../src/district'
import type { Site, Visit } from '../../src/explore'
import { fmtTime } from '../../src/engine'
import { assetLink } from '../../src/sources'

type Props = {
  site: Site
  visit: Visit
  data: Arrivals | null
  now: number
  items: ReturnType<typeof stationNow>['items']
  loaded: boolean
  asOf?: string
}
const scenes: Record<string, [string, string]> = {
  line: ['livonia', 'Watch the L and 3 cross'],
  L26: ['livonia/access', 'Test both elevators in 3D'],
  L03: ['union-square', 'Walk through Union Square Park'],
  L08: ['williamsburg/train', 'See the J on Williamsburg Bridge'],
  L10: ['queens/train', 'Follow the 7 at Court Square'],
}
export function CitySceneLink({ id }: { id: string }) {
  const target = scenes[id]
  if (!target) return null
  return (
    <a href={'#city/' + target[0]} className="rail-scene">
      <span>
        {target[1]}
        <small>3D simulation · Weekday timetable</small>
      </span>
      <ArrowRight size={16} />
    </a>
  )
}
export function StopInfo({ site, visit, data, now, items, loaded, asOf }: Props) {
  const { index } = site
  const s = districts[index]
  const trains = departures(data, s.id, now)
  const alternate = nextAccessible(index)
  const listed = items?.filter((x) => s.lifts.includes(x.equipment))
  const delta = Math.abs(alternate.index - index)
  const entries = s.gates.filter((g) => g.entry && g.type === 'Elevator')
  return (
    <>
      <h1 className="stop-title">
        {s.name}
        <span>.</span>
      </h1>
      <div className="site-context">
        <MapPin size={14} /> {s.area} · {s.borough}
      </div>
      <div className="site-badges">
        <span>{s.type === 'Subway' ? 'Underground' : s.type}</span>
        <span>{s.platform === 'Island' ? 'Island platform' : s.platform}</span>
        {s.routes.map((line) => (
          <b title={'Connection to ' + line} key={line}>
            {line}
          </b>
        ))}
      </div>
      <CitySceneLink id={s.id} />
      <div className="signal-title">
        <h2>L train estimates</h2>
        <span>{data ? fmtTime(data.timestamp) + ' ET' : 'New York time'}</span>
      </div>
      <div className="departure-panel">
        {trains.map((t, i) => {
          const seconds = t ? Math.max(0, Math.ceil((t.at - now) / 1000)) : 0
          return (
            <div className="departure" key={i}>
              <span className="train-glyph">
                <TrainFront size={17} />
              </span>
              <div>
                <b>{i === 0 ? 'Toward 8 Av' : 'Toward Canarsie'}</b>
                <small>
                  {t
                    ? (t.type === 'departure' ? 'Departs ' : 'Expected ') + fmtTime(t.at)
                    : loaded
                      ? 'No current estimate'
                      : 'Checking feed…'}
                </small>
              </div>
              <strong>
                {!t
                  ? '–'
                  : seconds > 59
                    ? Math.ceil(seconds / 60) + ' min'
                    : seconds
                      ? seconds + ' sec'
                      : 'Now'}
              </strong>
            </div>
          )
        })}
      </div>
      <div className="signal-title">
        <h2>L platform access</h2>
        <span>Station directory</span>
      </div>
      <div className="access-card" data-access={s.ada}>
        <div>
          <Accessibility size={19} />
          <strong>
            {s.ada === 1 ? 'Listed as ADA accessible' : s.ada === 2 ? s.note : 'No ADA access listed'}
          </strong>
        </div>
        {entries.length > 0 &&
          entries.map((g) => (
            <button
              key={g.number}
              type="button"
              onClick={() => visit({ index, space: 'street', gate: g.number - 1 })}
            >
              <span>
                Mapped elevator entrance {g.number}
                <br />
                <b>Near {g.street}</b>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        {!entries.length && s.lifts.length > 0 && (
          <p className="access-note">
            The 2024 entrance file identifies no street elevator here. Check the current MTA directions.
          </p>
        )}
        {s.ada !== 1 && (
          <button
            type="button"
            onClick={() => visit({ index: alternate.index, space: 'district', gate: 0 })}
          >
            <span>
              Closest fully listed L stop
              <br />
              <b>
                {alternate.name} · {delta} {delta === 1 ? 'stop' : 'stops'} away
              </b>
            </span>
            <ChevronRight size={16} />
          </button>
        )}
      </div>
      {s.lifts.length > 0 && (
        <details className="gate-list lift-list">
          <summary>
            Complex elevators · {listed ? listed.length + ' listed out' : 'Status unknown'}
          </summary>
          {asOf && listed && <p className="access-note">Outage list retrieved at {fmtTime(asOf)} ET</p>}
          {s.lifts.map((id) => (
            <a href={assetLink(id)} key={id} target="_blank" rel="noreferrer">
              <b>{id}</b>
              <small>
                {!listed
                  ? 'Unknown'
                  : listed.some((x) => x.equipment === id)
                    ? 'Listed out'
                    : 'Unlisted'}
              </small>
              <ArrowUpRight size={13} />
            </a>
          ))}
        </details>
      )}
      <details key={s.id} className="gate-list">
        <summary>Entrances & exits · {s.gates.length}</summary>
        {s.gates.map((g, i) => (
          <button
            key={i}
            type="button"
            aria-label={'Street view near ' + g.street + ', ' + g.type + ' ' + g.number}
            aria-pressed={site.space === 'street' && site.gate === i}
            onClick={() => visit({ index, space: 'street', gate: i })}
          >
            <span>{g.number}</span>
            <b>{g.street}</b>
            <small>
              {g.type}
              {!g.entry ? ' · Exit only' : !g.exit ? ' · Entry only' : ''}
            </small>
          </button>
        ))}
      </details>
      <button
        className="preview-arrival"
        type="button"
        onClick={() =>
          visit({ index, space: site.space === 'platform' ? 'district' : 'platform', gate: 0 })
        }
      >
        {site.space === 'platform' ? 'See the neighborhood' : 'View the platform'}
        <ArrowRight size={15} />
      </button>
      <p className="feed-time">
        The directory describes the L stop. Equipment and 2024 entrances cover the whole complex. Street
        names are approximate. Check current access before travel.
      </p>
    </>
  )
}
