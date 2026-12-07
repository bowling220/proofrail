interface LogoProps {
  size?: number;
}

export function ProofrailLogo({ size = 26 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="7" fill="#09090b" />
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="6.25" stroke="#27272f" strokeWidth="1.5" />
      {/* Parallel infrastructure verification rails */}
      <path d="M6.5 9.5H25.5" stroke="#52525b" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M6.5 22.5H25.5" stroke="#52525b" strokeWidth="1.5" strokeLinecap="round" />
      {/* Inline evidence verification gate */}
      <rect x="9.5" y="11.5" width="13" height="9" rx="2" fill="#111116" stroke="#10b981" strokeWidth="1.5" />
      <path
        d="M13 16L15.1 18.1L19.4 13.8"
        stroke="#34d399"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
