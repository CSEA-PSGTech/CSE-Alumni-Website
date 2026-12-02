import { useState } from 'react'

interface LogoSlot {
  src: string
  alt: string
  fallbackLabel: string
}

const LOGO_SLOTS: LogoSlot[] = [
  { src: './logos/psghundred.png', alt: 'PSG 100 Years Centenary', fallbackLabel: 'PSG 100' },
  { src: './logos/psg.png', alt: 'PSG Institutions', fallbackLabel: 'PSG' },
  { src: './logos/PSGLogo.png', alt: 'PSG College of Technology Crest', fallbackLabel: 'PSG Tech' },
  { src: './logos/Year75w.png', alt: 'PSG Tech 75 Years', fallbackLabel: '75 Years' },
]

function LogoItem({ slot }: { slot: LogoSlot }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        className="flex h-12 min-w-18 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50/80 px-3 text-xs font-semibold tracking-tight text-slate-500"
        title={`Place ${slot.src.replace('./', 'public/')} to display ${slot.alt}`}
      >
        {slot.fallbackLabel}
      </div>
    )
  }

  return (
    <img
      src={slot.src}
      alt={slot.alt}
      onError={() => setFailed(true)}
      className="h-12 w-auto max-w-30 object-contain sm:h-14"
    />
  )
}

export function HeaderLogoStrip() {
  return (
    <header className="w-full border-b border-slate-200/80 bg-linear-to-b from-white to-blue-50/40">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-4 py-4 sm:gap-10 sm:py-5">
        {LOGO_SLOTS.map((slot) => (
          <LogoItem key={slot.src} slot={slot} />
        ))}
      </div>
    </header>
  )
}
