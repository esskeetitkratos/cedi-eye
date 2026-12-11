export function EyeLogo({ className }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden>
      <path
        d="M2.5 16C5.9 9.8 10.5 6.5 16 6.5S26.1 9.8 29.5 16C26.1 22.2 21.5 25.5 16 25.5S5.9 22.2 2.5 16Z"
        stroke="#D8A24A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="5.4" fill="#D8A24A" />
      <circle cx="16" cy="16" r="2.1" fill="#0D1117" />
      <circle cx="18.1" cy="13.9" r="1" fill="#F2DDB0" />
    </svg>
  );
}
