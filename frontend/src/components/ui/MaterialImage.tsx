import { useState } from 'react'
import { resolveMaterialMedia } from './materialMedia'

export interface MaterialImageProps {
  title: string
  categoryCode?: string
  overrideSrc?: string
  overrideAlt?: string
  className?: string
  aspectClass?: string
  eager?: boolean
}

export function MaterialImage({
  title,
  categoryCode,
  overrideSrc,
  overrideAlt,
  className = '',
  aspectClass = 'aspect-[16/10]',
  eager = false,
}: MaterialImageProps) {
  const resolved = resolveMaterialMedia(title, categoryCode)
  const [failed, setFailed] = useState(false)
  const src = overrideSrc ?? resolved.src
  const alt = overrideAlt ?? resolved.alt

  return (
    <div
      className={`relative overflow-hidden bg-[#ede8df] ${aspectClass} ${className}`.trim()}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          width={1200}
          height={900}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out [@media(hover:hover)]:group-hover:scale-[1.02]"
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center bg-[#f4f0e8] px-4 text-center text-xs text-[#454b46]"
        >
          <span className="font-semibold text-[#151916]">{title}</span>
          {categoryCode && <span className="mt-0.5 font-mono text-[11px]">{categoryCode}</span>}
        </div>
      )}
    </div>
  )
}
