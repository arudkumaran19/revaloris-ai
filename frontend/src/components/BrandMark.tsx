export function BrandMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M4 4H14.5C17.5376 4 20 6.46243 20 9.5C20 12.5376 17.5376 15 14.5 15H8.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
      <path d="M4 4V20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
      <path d="M12.5 15L19.5 20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
      <rect x="4" y="10.2" width="4.5" height="2.2" fill="#144a37" />
      <rect x="17.2" y="17.8" width="2.4" height="2.4" fill="#916224" />
    </svg>
  )
}
