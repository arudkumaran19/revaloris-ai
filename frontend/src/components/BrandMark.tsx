export function BrandMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="24" height="24" rx="6" fill="#185a3f" />
      <path
        d="M7.5 11A4.5 4.5 0 0 1 15.2 7.8M16.5 13A4.5 4.5 0 0 1 8.8 16.2"
        stroke="#ffffff"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M13.3 8.1H15.6V5.8M10.7 15.9H8.4V18.2"
        stroke="#b6e3c9"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
