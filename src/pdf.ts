import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from 'pdf-lib'
import { reportDate, type ReportData } from './report'
import { sourceFor } from './engine'
const ink = rgb(0.07, 0.13, 0.22),
  gray = rgb(0.28, 0.36, 0.46),
  blue = rgb(0.15, 0.28, 0.82),
  light = rgb(0.93, 0.95, 1),
  line = rgb(0.85, 0.88, 0.92),
  white = rgb(1, 1, 1),
  green = rgb(0.03, 0.42, 0.35)
const clean = (s: string) =>
  s
    .replaceAll('→', ' to ')
    .replaceAll('·', ' / ')
    .replaceAll('–', '-')
    .replaceAll('’', "'")
    .replaceAll('“', '"')
    .replaceAll('”', '"')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
export async function makePdf(report: ReportData) {
  const pdf = await PDFDocument.create()
  pdf.setTitle('Plan C | Corrective action report | ' + report.id)
  pdf.setAuthor('Plan C')
  const normal = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const mono = await pdf.embedFont(StandardFonts.Courier)
  const W = 595,
    H = 842,
    left = 42,
    right = W - left,
    size = W - left * 2
  let pg: PDFPage,
    y = 0
  function bar(x: number, top: number, w: number, h: number, color = line) {
    pg.drawRectangle({ x, y: H - top - h, width: w, height: h, color })
  }
  function write(
    content: string,
    x: number,
    top: number,
    font: PDFFont = normal,
    n = 10,
    color = ink,
    max = size
  ) {
    const s = clean(content)
    const width = font.widthOfTextAtSize(s, n)
    const fit = width > max ? (n * max) / width : n
    pg.drawText(s, { x, y: H - top - fit, font, size: fit, color })
  }
  function page(section: string) {
    pg = pdf.addPage([W, H])
    bar(0, 0, W, 6, blue)
    write('Plan C', left, 25, bold, 22, blue)
    write('NYC   /   14 ST + 6 AV', left + 93, 33, mono, 10, gray)
    write('CORRECTIVE ACTION REPORT', right - 145, 33, mono, 10, gray)
    bar(left, 62, size, 1)
    write(section, left, 79, bold, 19)
    bar(left, 787, size, 1)
    write('SIMULATION ONLY   /   OPERATOR REVIEW REQUIRED', left, 799, mono, 8.5, gray)
    write(report.id.slice(0, 8) + '    /    ' + pdf.getPageCount(), right - 96, 799, mono, 8.5, gray)
    y = 115
  }
  function room(h: number) {
    if (y + h > 772) page('Review  /  continued')
  }
  function title(s: string) {
    room(44)
    y += 5
    write(s, left, y, bold, 12, blue)
    y += 19
  }
  function paragraph(text: string, font = normal, n = 10, color = gray) {
    const words = clean(text).split(' ')
    const lines: string[] = []
    let buffer = ''
    for (const w of words) {
      if (buffer && font.widthOfTextAtSize(buffer + ' ' + w, n) > size - 3) {
        lines.push(buffer)
        buffer = ''
      }
      buffer += (buffer ? ' ' : '') + w
    }
    if (buffer) lines.push(buffer)
    room(lines.length * (n + 4) + 5)
    for (const s of lines) {
      write(s, left, y, font, n, color)
      y += n + 4
    }
    y += 5
  }
  const { state, tests } = report
  page('01   /   Maintenance proposal')
  write(report.scope + '   /   ' + reportDate(report.at), left, y, mono, 9, gray)
  y += 23
  bar(left, y, size, 49, light)
  write(report.outcome, left + 12, y + 6, bold, 17, blue)
  write(report.summary, left + 12, y + 28, normal, 10, ink, size - 23)
  y += 62
  paragraph(report.note)
  title('Published conflicts')
  paragraph(report.conflicts.join('    /    ') || 'No conflict information returned.')
  paragraph(
    'Fixed jobs: ' +
      (state.locks.map((x) => 'EL' + x).join(', ') || 'none') +
      '     |     Extra outages: ' +
      (state.faults.map((f) => 'EL' + f.id + ' Jan ' + f.night).join(', ') || 'none'),
    normal,
    9
  )
  title(
    report.choice
      ? 'Proposed schedule   /   option ' + report.choice
      : 'Original schedule   /   no proposal'
  )
  const cols = [left + 9, left + 108, left + 236, left + 394]
  bar(left, y, size, 23, ink)
  ;['ELEVATOR', 'ORIGINAL', 'PROPOSAL', 'DECISION'].forEach((v, i) =>
    write(v, cols[i], y + 6, mono, 9, white)
  )
  y += 23
  for (const r of report.rows) {
    const moved = r.status === 'Move'
    if (moved) bar(left, y, size, 24, light)
    ;[
      r.job,
      'Jan ' + r.sourceNight,
      r.proposalNight ? 'Jan ' + r.proposalNight : '-',
      r.locked ? 'Locked' : r.status,
    ].forEach((v, i) =>
      write(v, cols[i], y + 6, i === 0 || moved ? bold : normal, 10, moved ? blue : ink)
    )
    bar(left, y + 23, size, 0.5)
    y += 24
  }
  y += 10
  if (tests)
    paragraph(
      tests.feasible +
        ' of ' +
        tests.total +
        ' schedules feasible. ' +
        tests.optima +
        ' minimum-change option(s). ' +
        (report.verification?.ok
          ? 'Independent schedule verification passed.'
          : 'No change authorized.'),
      bold,
      10,
      report.verification?.ok ? green : ink
    )
  title('Before approving work')
  for (const s of report.unknowns) paragraph('- ' + s, normal, 9.4)
  page('02   /   Verification and agent trace')
  if (report.proposalChecks.length) {
    title('Remaining alternatives in the selected proposal')
    for (const c of report.proposalChecks) {
      write('Jan ' + c.night, left, y, bold, 10)
      write(c.journey, left + 55, y, normal, 10)
      write(c.remaining, left + 251, y, mono, 9, green, 260)
      y += 17
    }
  }
  if (report.resilience) {
    const test = report.resilience.selected
    paragraph(
      'One more outage: ' +
        test.breaks +
        ' of ' +
        test.tested +
        ' single lift-night tests break a check. No probability is implied.',
      bold,
      9
    )
  }
  if (report.counterfactuals.length) {
    title('Other choices tested')
    for (const x of report.counterfactuals)
      paragraph((state.mode === 'challenge' ? 'EL' + x.id + ' alone: ' : '') + x.reason, normal, 9.5)
  }
  title('Agent execution')
  paragraph(
    [
      report.inference,
      report.model,
      report.capturedAt ? 'source decision ' + reportDate(report.capturedAt) : null,
      report.ms + ' ms',
    ]
      .filter(Boolean)
      .join('   /   '),
    mono,
    9
  )
  for (const step of report.steps) {
    room(52)
    write(
      step.tool + '()    ' + step.status.toUpperCase() + '   /   ' + step.ms + ' ms',
      left,
      y,
      mono,
      9,
      blue
    )
    y += 14
    paragraph(step.detail, normal, 9.5)
  }
  paragraph('Run ' + report.id, mono, 8)
  page('03   /   Source evidence')
  paragraph(
    'MTA alternative instructions   /   snapshot ' +
      report.dataset +
      '    /    ' +
      report.snapshotAt.replace('T', ' ').replace('Z', ' UTC')
  )
  for (const e of report.evidence) {
    room(86)
    title(e.source + '   /   ' + e.via.join(' to ') + '   /   ' + e.kind)
    paragraph(e.evidence, normal, 9.4, ink)
    if (e.kind === 'Inferred') paragraph(e.via[0] + ': ' + sourceFor(e.via[0])?.notes, normal, 9)
    paragraph(e.url, mono, 8.5, gray)
  }
  if (report.proof) {
    title('Independent search by number of moves')
    paragraph(
      report.proof.assignments.toLocaleString('en-US') +
        ' assignments before filters. Each column counts schedules with exactly that many job changes.',
      normal,
      9
    )
    const rows = report.proof.counts
    for (const [name, field] of [
      ['Jobs moved', 'moves'],
      ['Capacity and locks', 'eligible'],
      ['All checks', 'valid'],
    ] as const) {
      write(name, left, y, bold, 9)
      rows.forEach((row, i) =>
        write(
          String(row[field]),
          left + 118 + i * 39,
          y,
          mono,
          9,
          field === 'valid' && row.valid > 0 ? green : gray
        )
      )
      y += 14
    }
  }
  title('Source records')
  paragraph(report.source.feed, mono, 8)
  paragraph(report.source.inventory, mono, 8)
  paragraph(
    'The source may be delayed or incomplete. Use official MTA information for travel.',
    normal,
    9
  )
  return pdf.save()
}
