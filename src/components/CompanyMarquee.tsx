import companies, { type CompanyEntry } from 'virtual:companies'

function MarqueeItem({ name, file }: CompanyEntry) {
  return (
    <div className="group flex shrink-0 items-center gap-2.5 px-6 sm:px-8">
      <img
        src={`./companies/${file}`}
        alt={`${name} logo`}
        className="h-5 w-5 object-contain opacity-60 grayscale transition-all duration-300 group-hover:scale-110 group-hover:opacity-100 group-hover:grayscale-0"
      />
      <span className="font-mono text-xs tracking-[0.12em] text-[#525866] uppercase transition-colors duration-200 group-hover:text-[#111318]">
        {name.toUpperCase()}
      </span>
    </div>
  )
}

export function CompanyMarquee() {
  if (companies.length === 0) return null

  return (
    <section
      aria-label="Featured alumni organizations"
      className="animate-editorial-fade border-b border-[#E2DDD5] bg-[#F5F2EB]/60 py-3.5"
      style={{ animationDelay: '240ms' }}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 sm:px-6">
        <span className="hidden shrink-0 font-mono text-[10px] font-medium tracking-[0.18em] text-[#8C919B] uppercase sm:inline">
          Alumni At
        </span>
        <div
          className="marquee-wrapper relative flex-1 overflow-hidden"
          style={{
            maskImage:
              'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
          }}
        >
          <div className="animate-marquee items-center">
            {companies.map((company) => (
              <MarqueeItem key={`a-${company.slug}`} {...company} />
            ))}
            {companies.map((company) => (
              <MarqueeItem key={`b-${company.slug}`} {...company} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
