export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M4 12 L20 4 L36 12 L36 31 L20 37 L4 31 Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M4 12 L20 24 L36 12" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="20" cy="24" r="8.5" fill="#E2482B" />
      {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={15.5 + c * 4.5} cy={19.5 + r * 4.5} r="1.1" fill="#F3F1EC" />))}
    </svg>
  );
}

export function WaxSeal({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Wax seal with a lattice impression">
      <defs>
        <radialGradient id="wax" cx="40%" cy="35%"><stop offset="0" stopColor="#F26A4D" /><stop offset="1" stopColor="#B8301A" /></radialGradient>
        <linearGradient id="trace" x1="0" x2="1"><stop offset="0" stopColor="#7C4DFF" /><stop offset="1" stopColor="#2ED3B7" /></linearGradient>
      </defs>
      <path d="M60 6c10 0 14 8 24 10s20 6 22 18-6 18-4 28 6 20-4 28-18 4-26 12-18 8-24 0-18-6-26-12-16-10-14-22 8-18 6-28-8-16 0-26 18-8 26-12 12-6 20-6z" fill="url(#wax)" />
      <circle cx="60" cy="60" r="34" fill="none" stroke="#8E2412" strokeOpacity=".5" strokeWidth="2" />
      {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={40 + c * 20} cy={40 + r * 20} r="3.2" fill="#8E2412" fillOpacity=".7" />))}
      <path d="M40 40H80M40 60H80M40 80H80M40 40V80M60 40V80M80 40V80" stroke="url(#trace)" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="200" strokeDashoffset="200">
        <animate attributeName="stroke-dashoffset" from="200" to="0" dur="2.4s" begin="0.8s" fill="freeze" />
      </path>
    </svg>
  );
}
