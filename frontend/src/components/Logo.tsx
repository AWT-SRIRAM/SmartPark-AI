export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id="sp-logo-bg"
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1d4ed8" />
          <stop offset="55%" stopColor="#0f5f9e" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
        <linearGradient
          id="sp-logo-ring"
          x1="16"
          y1="12"
          x2="48"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#sp-logo-bg)" />
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="15"
        stroke="url(#sp-logo-ring)"
        strokeWidth="2"
      />
      <path
        d="M19 47V17h14.5c7.2 0 12 4.3 12 10.7 0 6.4-4.8 10.7-12 10.7H27.2V47H19Zm8.2-15.4h5.7c2.9 0 4.6-1.5 4.6-3.9 0-2.4-1.7-3.9-4.6-3.9h-5.7v7.8Z"
        fill="#ffffff"
      />
      <circle
        cx="46.5"
        cy="45.5"
        r="5.5"
        fill="#61e8bc"
        stroke="#0f172a"
        strokeOpacity="0.22"
        strokeWidth="2"
      />
      <circle cx="46.5" cy="45.5" r="2.2" fill="#064e3b" />
    </svg>
  );
}

export function BrandLogo({
  surface = "dark",
  size = 34,
}: {
  surface?: "dark" | "auto";
  size?: number;
}) {
  return (
    <div className={surface === "auto" ? "brand brand-auto" : "brand"}>
      <LogoMark size={size} />
      <span>
        PSGCAS <b>Park</b>
      </span>
    </div>
  );
}
