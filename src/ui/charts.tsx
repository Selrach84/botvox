/** Hand-drawn SVG charts. No chart library — every path is computed here. */

const AX = 'var(--line)'
const TXT = 'var(--fg-2)'

export interface Series { label: string; values: number[]; color?: string }

export function LineChart({ series, labels, height = 190, area = true, testId }: {
  series: Series[]; labels: string[]; height?: number; area?: boolean; testId?: string
}) {
  const W = 620, H = height, PL = 40, PR = 10, PT = 12, PB = 26
  const iw = W - PL - PR, ih = H - PT - PB
  const all = series.flatMap((s) => s.values)
  const max = Math.max(1, ...all)
  const n = Math.max(1, labels.length - 1)
  const x = (i: number) => PL + (i / n) * iw
  const y = (v: number) => PT + ih - (v / max) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" data-testid={testId} aria-label="Line chart">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PL} x2={W - PR} y1={PT + ih - t * ih} y2={PT + ih - t * ih} stroke={AX} strokeDasharray="3 4" />
          <text x={PL - 7} y={PT + ih - t * ih + 4} fill={TXT} fontSize="10" textAnchor="end">
            {Math.round(max * t).toLocaleString()}
          </text>
        </g>
      ))}
      {labels.map((l, i) => (
        (labels.length <= 10 || i % Math.ceil(labels.length / 8) === 0) ? (
          <text key={l + i} x={x(i)} y={H - 7} fill={TXT} fontSize="10" textAnchor="middle">{l}</text>
        ) : null
      ))}
      {series.map((s, si) => {
        const color = s.color ?? (si === 0 ? 'var(--accent)' : 'var(--info)')
        const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')
        return (
          <g key={s.label}>
            {area ? (
              <polygon
                points={`${PL},${PT + ih} ${pts} ${x(s.values.length - 1)},${PT + ih}`}
                fill={color}
                opacity="0.12"
              />
            ) : null}
            <polyline points={pts} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
            {s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.8" fill={color} />)}
          </g>
        )
      })}
    </svg>
  )
}

export function BarChart({ data, height = 190, horizontal, testId }: {
  data: Array<{ label: string; value: number; color?: string }>
  height?: number
  horizontal?: boolean
  testId?: string
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  if (horizontal) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }} data-testid={testId}>
        {data.map((d) => (
          <div key={d.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span style={{ color: 'var(--fg-1)' }}>{d.label}</span>
              <span style={{ fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>{d.value.toLocaleString()}</span>
            </div>
            <div className="bar">
              <div className="bar__fill" style={{ width: `${(d.value / max) * 100}%`, background: d.color ?? 'var(--accent)' }} />
            </div>
          </div>
        ))}
      </div>
    )
  }
  const W = 620, H = height, PL = 40, PR = 10, PT = 12, PB = 28
  const iw = W - PL - PR, ih = H - PT - PB
  const bw = iw / Math.max(1, data.length)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" data-testid={testId} aria-label="Bar chart">
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={PL} x2={W - PR} y1={PT + ih - t * ih} y2={PT + ih - t * ih} stroke={AX} strokeDasharray="3 4" />
          <text x={PL - 7} y={PT + ih - t * ih + 4} fill={TXT} fontSize="10" textAnchor="end">{Math.round(max * t).toLocaleString()}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const h = (d.value / max) * ih
        return (
          <g key={d.label + i}>
            <rect x={PL + i * bw + bw * 0.18} y={PT + ih - h} width={bw * 0.64} height={Math.max(1, h)} rx="4" fill={d.color ?? 'var(--accent)'} />
            <text x={PL + i * bw + bw / 2} y={H - 9} fill={TXT} fontSize="10" textAnchor="middle">{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function Donut({ data, size = 170, testId }: {
  data: Array<{ label: string; value: number; color: string }>; size?: number; testId?: string
}) {
  const total = data.reduce((a, d) => a + d.value, 0)
  const R = size / 2, SW = size * 0.19, r = R - SW / 2
  const C = 2 * Math.PI * r
  let off = 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }} data-testid={testId}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Donut chart">
        <circle cx={R} cy={R} r={r} fill="none" stroke="var(--bg-3)" strokeWidth={SW} />
        {total > 0 && data.map((d) => {
          const len = (d.value / total) * C
          const el = (
            <circle
              key={d.label}
              cx={R} cy={R} r={r} fill="none"
              stroke={d.color} strokeWidth={SW}
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-off}
              transform={`rotate(-90 ${R} ${R})`}
            />
          )
          off += len
          return el
        })}
        <text x={R} y={R - 2} textAnchor="middle" fill="var(--fg)" fontSize={size * 0.17} fontWeight="700">
          {total.toLocaleString()}
        </text>
        <text x={R} y={R + size * 0.12} textAnchor="middle" fill={TXT} fontSize={size * 0.075}>total</text>
      </svg>
      <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, minWidth: 130 }}>
        {data.map((d) => (
          <li key={d.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: d.color, flex: '0 0 auto' }} />
            <span style={{ flex: '1 1 auto', color: 'var(--fg-1)' }}>{d.label}</span>
            <span style={{ fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>{d.value.toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Sparkline({ values, width = 90, height = 26, color = 'var(--accent)' }: {
  values: number[]; width?: number; height?: number; color?: string
}) {
  const max = Math.max(1, ...values)
  const n = Math.max(1, values.length - 1)
  const pts = values.map((v, i) => `${(i / n) * width},${height - (v / max) * (height - 3) - 1.5}`).join(' ')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function Funnel({ steps, testId }: { steps: Array<{ label: string; value: number }>; testId?: string }) {
  const top = Math.max(1, steps[0]?.value ?? 1)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }} data-testid={testId}>
      {steps.map((s, i) => {
        const w = (s.value / top) * 100
        const prev = steps[i - 1]?.value
        const drop = prev && prev > 0 ? Math.round((1 - s.value / prev) * 100) : null
        return (
          <div key={s.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
              <span style={{ color: 'var(--fg-1)' }}>{s.label}</span>
              <span style={{ display: 'flex', gap: 9, alignItems: 'center' }}>
                {drop !== null ? <span style={{ color: 'var(--bad)', fontSize: 11 }}>−{drop}%</span> : null}
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{s.value.toLocaleString()}</strong>
              </span>
            </div>
            <div style={{ height: 22, background: 'var(--bg-3)', borderRadius: 5, overflow: 'hidden' }}>
              <div style={{
                width: `${w}%`, height: '100%', borderRadius: 5,
                background: `linear-gradient(90deg, var(--accent), var(--accent-2))`,
                opacity: 1 - i * 0.12,
              }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
