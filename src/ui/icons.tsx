/** Hand-drawn inline SVG icon set. No icon library, no emoji, no copied asset bytes. */

const P: Record<string, string> = {
  // shell
  commerce: 'M3 9h18M5 9V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9M9 13h6',
  automation: 'M12 3v3M8 6h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM9.5 11v.01M14.5 11v.01M9 14.5h6M4 11v3M20 11v3',
  dashboard: 'M4 13h7V4H4v9Zm0 7h7v-5H4v5Zm9 0h7v-9h-7v9Zm0-16v5h7V4h-7Z',
  inbox: 'M4 13h4l2 3h4l2-3h4M4 13 6 5h12l2 8v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5Z',
  orders: 'M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm9 0v5h5M9 13h6M9 17h4',
  product: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 0v18M4 7.5l8 4.5 8-4.5',
  customers: 'M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.87M16 2.13A4 4 0 0 1 16 10',
  post: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm4 3h8M8 12h8M8 16h5',
  megaphone: 'm3 11 14-6v14L3 13v-2Zm0 0H2a1 1 0 0 1-1-1V9m2 2v4a1 1 0 0 0 1 1h2l1 4h3l-1-4M19 9a3 3 0 0 1 0 6',
  stats: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  channels: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 2h-4l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2l.4 2.6h4l.4-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
  flow: 'M5 3h5v5H5V3Zm9 13h5v5h-5v-5Zm-9 0h5v5H5v-5Zm2.5-8v4.5h9V16M16.5 12.5V16',
  trigger: 'm13 2-9 12h7l-1 8 9-12h-7l1-8Z',
  sequence: 'M6 4v16M6 8h6a3 3 0 0 1 0 6H6M18 4v16M18 14h-2',
  comment: 'M21 11.5a8.4 8.4 0 0 1-9 8.4 8.8 8.8 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z',
  users: 'M17 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm11 10v-2a4 4 0 0 0-3-3.9',
  growth: 'M3 17l6-6 4 4 7-7M14 8h7v7',
  analytics: 'M21 21H3V3M7 15l4-5 3 3 5-7',
  menu: 'M4 6h16M4 12h16M4 18h16',
  botsettings: 'M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  // actions
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.3-4.3',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'm4 12 5 5L20 6',
  x: 'M18 6 6 18M6 6l12 12',
  chevronDown: 'm6 9 6 6 6-6',
  chevronRight: 'm9 6 6 6-6 6',
  chevronLeft: 'm15 6-6 6 6 6',
  chevronUp: 'm6 15 6-6 6 6',
  arrowRight: 'M5 12h14m-6-7 7 7-7 7',
  arrowLeft: 'M19 12H5m6 7-7-7 7-7',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z',
  trash: 'M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6h14ZM10 11v6M14 11v6',
  edit: 'M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z',
  copy: 'M9 9h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2ZM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  star: 'm12 2 3.1 6.3 7 1-5 4.9 1.1 7-6.2-3.3-6.2 3.3 1.1-7-5-4.9 7-1L12 2Z',
  filter: 'M3 4h18l-7 8v7l-4 2v-9L3 4Z',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  refresh: 'M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6',
  play: 'm6 3 14 9-14 9V3Z',
  pause: 'M8 4h3v16H8V4Zm5 0h3v16h-3V4Z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-16v6l4 2',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 21a2 2 0 0 1-3.4 0',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-14v2m0 14v2M5.6 5.6l1.4 1.4m10 10 1.4 1.4M3 12h2m14 0h2M5.6 18.4 7 17m10-10 1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-14v.01M12 12v5',
  warning: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4m0 4v.01',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
  grid: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  drag: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
  tag: 'm20.6 13.4-7.2 7.2a2 2 0 0 1-2.8 0l-7.2-7.2a2 2 0 0 1-.6-1.4V4a1 1 0 0 1 1-1h8a2 2 0 0 1 1.4.6l7.4 7.4a2 2 0 0 1 0 2.8ZM7.5 7.5h.01',
  swap: 'M7 16H3m0 0 4-4m-4 4 4 4M17 8h4m0 0-4-4m4 4-4 4',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z',
  sparkle: 'm12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Zm7 11 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z',
  code: 'm16 18 6-6-6-6M8 6l-6 6 6 6',
  doc: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 0v6h6M9 13h6M9 17h6',
  box: 'M21 8v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8M1 3h22v5H1V3Zm9 9h4',
  truck: 'M1 3h13v13H1V3Zm13 5h4l3 4v4h-7V8ZM5.5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm13 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  wallet: 'M20 7H5a2 2 0 0 1 0-4h13v4Zm0 0a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5m14 8h.01',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9',
  eye: 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Zm11 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  eyeOff: 'M17.9 17.9A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a20 20 0 0 1 5.1-5.9m3.6-1.8A11 11 0 0 1 12 5c7 0 11 7 11 7a20 20 0 0 1-2.2 3.2M1 1l22 22M9.9 9.9a3 3 0 0 0 4.2 4.2',
  lightning: 'm13 2-9 12h7l-1 8 9-12h-7l1-8Z',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-4a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm0-4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  sliders: 'M4 21v-7M4 10V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6',
  question: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm-2.3-12a2.4 2.4 0 0 1 4.6.8c0 1.6-2.3 2.4-2.3 2.4M12 17h.01',
}

/**
 * A real union. It used to be `keyof typeof P | string`, which collapsed to `string` and
 * let a misspelled icon compile and silently render nothing.
 */
export type IconName = keyof typeof P

export function Icon({ name, size = 16, className, strokeWidth = 1.8 }: {
  name: IconName
  size?: number
  className?: string
  strokeWidth?: number
}) {
  const d = P[name]
  if (!d) return null
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  )
}

/** The BOTVOX wordmark: a speech bubble whose tail is a circuit trace. */
export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="bvg" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0" stopColor="#00b5a3" />
          <stop offset="1" stopColor="#7c5cff" />
        </linearGradient>
      </defs>
      <rect x="2" y="3" width="28" height="21" rx="7" fill="url(#bvg)" />
      <path d="M10 27.5 14.5 23h4L14 29.5a1.2 1.2 0 0 1-2.2-.2L10 27.5Z" fill="url(#bvg)" />
      <circle cx="11.5" cy="13" r="2.1" fill="#04080e" />
      <circle cx="20.5" cy="13" r="2.1" fill="#04080e" />
      <path d="M16 7.5v3" stroke="#04080e" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="6.2" r="1.4" fill="#04080e" />
    </svg>
  )
}

/** Channel glyphs, drawn rather than copied from any platform's brand kit. */
export function ChannelIcon({ kind, size = 14 }: { kind: string; size?: number }) {
  const colors: Record<string, string> = {
    messenger: '#0084ff', instagram: '#e1306c', whatsapp: '#25d366', tiktok: '#ff0050', zalo: '#0068ff',
  }
  const letter: Record<string, string> = {
    messenger: 'M', instagram: 'I', whatsapp: 'W', tiktok: 'T', zalo: 'Z',
  }
  return (
    <span
      title={kind}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: size, height: size, borderRadius: '50%',
        background: colors[kind] ?? 'var(--fg-2)', color: '#fff',
        fontSize: Math.round(size * 0.62), fontWeight: 800, lineHeight: 1, flex: '0 0 auto',
      }}
    >
      {letter[kind] ?? '?'}
    </span>
  )
}
