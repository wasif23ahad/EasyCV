import { cn } from "@/lib/utils";

export function EasyCvBrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs ring-1 ring-black/5",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="4" y="3" width="12" height="15" rx="2.5" fill="#1E1B3A" />
        <rect x="8" y="6" width="12" height="15" rx="2.5" fill="#E11D64" />
        <path
          d="M11 10.5H17M11 13.5H17M11 16.5H14.5"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
