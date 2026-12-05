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

function LogoItem({ slot, index }: { slot: LogoSlot; index: number }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        style={{ animationDelay: `${index * 60}ms` }}
        className="animate-editorial-fade flex h-10 min-w-16 items-center justify-center rounded-[2px] border border-dashed border-[#D6D0C4] bg-[#F2EFE9] px-3 font-mono text-[11px] font-medium tracking-wider text-[#525866]"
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
      style={{ animationDelay: `${index * 60}ms` }}
      className="animate-editorial-fade h-10 w-auto max-w-28 object-contain opacity-90 transition-all duration-300 hover:scale-[1.03] hover:opacity-100 sm:h-11"
    />
  )
}

export function HeaderLogoStrip() {
  return (
    <header className="w-full border-b border-[#E2DDD5] bg-[#FAF8F4]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-4 py-4 sm:gap-10 sm:px-6 sm:py-5">
        {LOGO_SLOTS.map((slot, index) => (
          <LogoItem key={slot.src} slot={slot} index={index} />
        ))}
      </div>
    </header>
  )
}
