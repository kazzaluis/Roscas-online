export const Logo = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      aria-label="Logo de El mundo de Cioccolatini"
      {...props}
    >
      <defs>
        <linearGradient id="crown-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ stopColor: 'hsl(var(--secondary))', stopOpacity: 1 }} />
          <stop offset="100%" style={{ stopColor: 'hsl(var(--primary))', stopOpacity: 1 }} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--primary))" strokeWidth="4" />
      <path
        d="M25 70 Q50 50 75 70"
        fill="none"
        stroke="hsl(var(--secondary))"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M30,40 L35,25 L50,35 L65,25 L70,40 Z"
        fill="url(#crown-gradient)"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
      />
      <circle cx="35" cy="25" r="3" fill="hsl(var(--accent-foreground))" />
      <circle cx="50" cy="35" r="3" fill="hsl(var(--accent-foreground))" />
      <circle cx="65" cy="25" r="3" fill="hsl(var(--accent-foreground))" />
    </svg>
  );
