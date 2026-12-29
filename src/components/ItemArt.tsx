import type { Category } from '../lib/types'

const BG = ['#a9cbd9', '#f2b5a7', '#edb841', '#b9d3a8', '#e7c6e0', '#f4d9a6']
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

const INK = '#1c1a17'
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

function Glyph({ c, accent }: { c: Category; accent: string }) {
  switch (c) {
    case 'kitap':
      return (
        <g {...S}>
          <rect x="52" y="112" width="96" height="22" rx="3" fill={accent} />
          <rect x="60" y="90" width="84" height="22" rx="3" fill="#fffdf7" />
          <rect x="46" y="68" width="100" height="22" rx="3" fill="#e4472a" transform="rotate(-4 96 79)" />
          <path d="M66 101h40M60 123h50" fill="none" />
          <path d="M120 46l14 10-14 10z" fill="#2e5b3b" strokeWidth="3" />
        </g>
      )
    case 'kiyafet':
      return (
        <g {...S}>
          <path d="M72 46l-30 18 12 24 14-6v56h64V82l14 6 12-24-30-18c-4 10-14 16-28 16s-24-6-28-16z" fill={accent} />
          <path d="M86 46c2 8 8 12 14 12s12-4 14-12" fill="none" />
          <circle cx="100" cy="96" r="4" fill={INK} /><circle cx="100" cy="114" r="4" fill={INK} />
        </g>
      )
    case 'ev':
      return (
        <g {...S}>
          <path d="M62 82h76l-6 52a10 10 0 0 1-10 9H78a10 10 0 0 1-10-9z" fill={accent} />
          <path d="M138 92c18 0 18 30-2 30" fill="none" />
          <path d="M62 82c0-10 18-16 38-16s38 6 38 16" fill="#fffdf7" />
          <circle cx="100" cy="58" r="6" fill="#e4472a" />
          <path d="M84 40c-4-8 4-10 0-18M100 36c-4-8 4-10 0-18M116 40c-4-8 4-10 0-18" fill="none" strokeWidth="3" />
        </g>
      )
    case 'oyuncak':
      return (
        <g {...S}>
          <rect x="48" y="96" width="60" height="40" rx="4" fill="#e4472a" />
          <rect x="94" y="64" width="60" height="40" rx="4" fill={accent} />
          {[60, 84].map((x) => <rect key={x} x={x} y="86" width="14" height="10" rx="2" fill="#e4472a" />)}
          {[106, 130].map((x) => <rect key={x} x={x} y="54" width="14" height="10" rx="2" fill={accent} />)}
          <circle cx="140" cy="128" r="12" fill="#2e5b3b" />
        </g>
      )
    case 'ekipman':
      return (
        <g {...S}>
          <path d="M60 140l52-52" strokeWidth="14" />
          <path d="M60 140l52-52" stroke={accent} strokeWidth="7" />
          <path d="M108 70a22 22 0 0 0 30 30l12-12-10-4-4-10 12-12a22 22 0 0 0-40 8z" fill="#fffdf7" />
          <rect x="120" y="112" width="34" height="26" rx="4" fill="#e4472a" />
          <path d="M128 112v-8h18v8" fill="none" />
        </g>
      )
    case 'kirtasiye':
      return (
        <g {...S}>
          <rect x="44" y="110" width="112" height="22" rx="3" fill="#fffdf7" transform="rotate(-8 100 121)" />
          <path d="M58 122v-8M74 120v-12M90 118v-8M106 116v-12M122 114v-8M138 112v-12" transform="rotate(-8 100 121)" strokeWidth="2.5" />
          <path d="M70 100l56-56 14 14-56 56-20 6z" fill={accent} />
          <path d="M126 44l14 14" /><path d="M70 100l14 14" />
          <path d="M64 120l4-14 10 10z" fill={INK} />
        </g>
      )
  }
}

export default function ItemArt({ category, seed, className = '' }: { category: Category; seed: string; className?: string }) {
  const h = hash(seed)
  const bg = BG[h % BG.length]
  // >>> : h 2^31'den büyükken >> negatif indeks üretir ve renk tanımsız (siyah) kalır
  const pick = BG[(h >>> 3) % BG.length]
  const accent = pick === bg ? '#fffdf7' : pick
  const ang = (h % 4) * 15 - 20
  const id = `p${h}`
  return (
    <svg viewBox="0 0 200 170" className={className} role="img" aria-label="Eşya çizimi" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id={id} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform={`rotate(${ang})`}>
          <circle cx="2" cy="2" r="1.3" fill="rgba(28,26,23,.18)" />
        </pattern>
      </defs>
      <rect width="200" height="170" fill={bg} />
      <rect width="200" height="170" fill={`url(#${id})`} />
      <circle cx={30 + (h % 140)} cy={30 + (h % 50)} r={40 + (h % 20)} fill="#fffdf7" opacity=".35" />
      <g transform={`rotate(${(h % 7) - 3} 100 90)`}>
        <Glyph c={category} accent={accent} />
      </g>
    </svg>
  )
}
