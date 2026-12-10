export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-brand ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="size-6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="15" y="19" width="34" height="30" rx="4" />
        <path d="M15 29h34M24 14v9M40 14v9" />
      </svg>
    </span>
  );
}
