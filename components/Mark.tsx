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
      <path d="M113.00 60.00C113.45 62.73 113.63 65.71 113.09 68.41C112.56 71.11 111.22 73.80 109.80 76.18C108.38 78.56 106.27 80.61 104.58 82.71C102.88 84.82 101.18 86.70 99.63 88.79C98.07 90.88 96.86 93.18 95.25 95.25C93.64 97.32 92.02 99.61 89.96 101.24C87.91 102.87 85.42 104.17 82.93 105.01C80.44 105.84 77.63 106.00 75.03 106.27C72.44 106.53 69.89 106.44 67.38 106.60C64.88 106.76 62.48 107.05 60.00 107.21C57.52 107.36 54.99 107.63 52.47 107.52C49.95 107.41 47.40 107.05 44.88 106.53C42.36 106.02 39.91 105.21 37.36 104.44C34.81 103.66 32.18 102.90 29.58 101.87C26.98 100.84 24.09 99.85 21.75 98.25C19.41 96.66 17.05 94.66 15.55 92.29C14.05 89.93 13.21 86.90 12.76 84.07C12.32 81.24 12.78 78.09 12.90 75.30C13.02 72.52 13.47 69.92 13.49 67.37C13.51 64.82 13.18 62.48 13.00 60.00C12.83 57.52 12.35 54.98 12.45 52.47C12.54 49.95 12.89 47.35 13.57 44.91C14.25 42.48 15.41 40.15 16.52 37.85C17.64 35.55 18.93 33.35 20.27 31.13C21.60 28.91 22.91 26.59 24.54 24.54C26.17 22.48 27.99 20.41 30.07 18.80C32.14 17.19 34.59 15.94 37.00 14.86C39.40 13.77 41.99 13.14 44.49 12.28C47.00 11.42 49.45 10.55 52.03 9.71C54.62 8.86 57.27 7.68 60.00 7.21C62.73 6.74 65.72 6.36 68.41 6.87C71.11 7.39 73.84 8.72 76.15 10.31C78.45 11.89 80.37 14.35 82.22 16.38C84.07 18.42 85.53 20.65 87.24 22.51C88.94 24.37 90.67 25.89 92.46 27.54C94.25 29.19 96.25 30.63 97.99 32.40C99.73 34.16 101.43 36.07 102.91 38.14C104.39 40.20 105.64 42.45 106.89 44.77C108.13 47.08 109.36 49.48 110.38 52.02C111.40 54.56 112.55 57.27 113.00 60.00Z" fill="url(#wax)" />
      <circle cx="60" cy="60" r="34" fill="none" stroke="#8E2412" strokeOpacity=".5" strokeWidth="2" />
      {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={40 + c * 20} cy={40 + r * 20} r="3.2" fill="#8E2412" fillOpacity=".7" />))}
      <path d="M40 40H80M40 60H80M40 80H80M40 40V80M60 40V80M80 40V80" stroke="url(#trace)" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="200" strokeDashoffset="200">
        <animate attributeName="stroke-dashoffset" from="200" to="0" dur="2.4s" begin="0.8s" fill="freeze" />
      </path>
    </svg>
  );
}
