export function Campus() {
  return (
    <svg
      viewBox="0 0 600 340"
      role="img"
      aria-label="Illustration of the campus library and parking lot"
    >
      <defs>
        <pattern
          id="windows"
          width="29"
          height="42"
          patternUnits="userSpaceOnUse"
        >
          <rect width="18" height="30" fill="#52688c" />
          <path d="M0 7H18M9 0V30" stroke="#abbad0" strokeWidth="2" />
        </pattern>
        <g id="tree">
          <path d="M0 0V-42" stroke="#344e62" strokeWidth="7" />
          <ellipse cy="-45" rx="19" ry="32" fill="#198972" />
          <ellipse cx="-6" cy="-51" rx="14" ry="25" fill="#46c797" />
        </g>
        <g id="car">
          <rect
            width="37"
            height="61"
            rx="10"
            fill="#0a172d"
            opacity=".35"
            x="3"
            y="5"
          />
          <rect width="37" height="61" rx="10" fill="currentColor" />
          <rect x="4" y="10" width="29" height="42" rx="6" fill="#233954" />
          <rect
            x="5"
            y="20"
            width="27"
            height="24"
            rx="5"
            fill="currentColor"
          />
          <path d="M5 5h7m13 0h7" stroke="white" strokeWidth="3" />
        </g>
      </defs>
      <g transform="matrix(.88 .23 -.75 .39 211 62)">
        <rect x="-26" y="-25" width="455" height="425" rx="34" fill="#18576a" />
        <rect x="-26" y="-43" width="455" height="425" rx="34" fill="#83cdc0" />
        <rect x="-8" y="-20" width="422" height="386" rx="22" fill="#e3e9ed" />
        <rect x="7" y="152" width="393" height="200" rx="13" fill="#415470" />
        {Array.from({ length: 7 }, (_, i) => (
          <path
            key={i}
            d={`M${47 + i * 52} 155v70m0 50v72`}
            stroke="white"
            strokeWidth="2"
            opacity=".65"
          />
        ))}
        <path
          d="M30 250h344"
          stroke="#aec0d2"
          strokeDasharray="21 11"
          strokeWidth="3"
        />
        <use href="#car" x="55" y="159" color="#e3ecff" />
        <use href="#car" x="159" y="159" color="#62e1b9" />
        <use href="#car" x="263" y="159" color="#ff875c" />
        <use href="#car" x="107" y="280" color="#809eff" />
        <use href="#car" x="211" y="280" color="#f0f3fa" />
        <use href="#car" x="315" y="280" color="#fed16f" />
        <rect
          x="259"
          y="277"
          width="44"
          height="70"
          rx="4"
          fill="#3bcc96"
          stroke="#b1ffe8"
          strokeWidth="3"
        />
      </g>
      <g transform="translate(146 104) skewY(14.64)">
        <rect width="282" height="98" y="-75" fill="#fcf4e3" />
        <rect x="10" width="265" y="-63" height="76" fill="url(#windows)" />
        <rect x="105" y="-50" width="71" height="73" fill="#fefdf6" />
        <rect x="119" y="-22" width="43" height="45" fill="#203a56" />
        <text
          x="140"
          y="-32"
          fontSize="11"
          fill="#293e65"
          fontWeight="bold"
          textAnchor="middle"
        >
          LIBRARY
        </text>
      </g>
      <path d="M428 102l72-37v98l-72 37" fill="#a7b9d1" />
      <path d="M141 28L215 -9 506 65 429 105Z" fill="#e0e8f5" />
      <path
        d="M141 28L429 105 506 65"
        stroke="#637993"
        strokeWidth="7"
        fill="none"
      />
      <use href="#tree" x="119" y="131" />
      <use href="#tree" x="74" y="160" />
      <use href="#tree" x="479" y="205" />
      <use href="#tree" x="518" y="183" />
      <g transform="translate(339 204)">
        <path d="M0 0v45" stroke="#122844" strokeWidth="5" />
        <rect
          x="-21"
          y="-29"
          width="42"
          height="42"
          rx="9"
          fill="#396bf3"
          stroke="white"
          strokeWidth="3"
        />
        <text
          y="3"
          fill="white"
          fontSize="31"
          fontWeight="bold"
          textAnchor="middle"
        >
          P
        </text>
      </g>
    </svg>
  );
}
