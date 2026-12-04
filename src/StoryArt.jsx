// Original illustrations for the welcome page and sign-in screen.

export function OpenBook({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 600 430" role="img" aria-label="An open picture book: a garden with a palm tree and a singing bird on one page, the story text in Dhivehi and English on the other">
      <defs>
        <clipPath id="ob-pic"><rect x="68" y="88" width="210" height="252" rx="14" /></clipPath>
        <linearGradient id="ob-spine" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset=".5" stopColor="#000" stopOpacity=".12" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* cover */}
      <path d="M22 70 Q22 48 44 46 L300 52 L556 46 Q578 48 578 70 L578 392 Q578 410 558 410 L300 404 L42 410 Q22 410 22 392 Z" fill="#E8559A" />
      {/* pages */}
      <path d="M300 64 C 222 44 110 46 40 62 L 40 388 C 110 372 222 370 300 392 Z" fill="#FFFDF9" />
      <path d="M300 64 C 378 44 490 46 560 62 L 560 388 C 490 372 378 370 300 392 Z" fill="#FFFFFF" />
      <rect x="270" y="56" width="60" height="340" fill="url(#ob-spine)" />
      {/* bookmark ribbon */}
      <path d="M470 380 L470 426 L481 416 L492 426 L492 378 Z" fill="#FCBF54" />

      {/* left page picture */}
      <g clipPath="url(#ob-pic)">
        <rect x="68" y="88" width="210" height="252" fill="#CDEBF3" />
        <circle className="ob-sun" cx="236" cy="128" r="22" fill="#FCBF54" />
        <path d="M96 150 q10 -14 24 -6 q8 -12 22 -4 q14 2 10 14 z" fill="#fff" opacity=".9" />
        <path d="M68 278 Q130 236 196 266 T 278 250 V 340 H 68 Z" fill="#9AD3A8" />
        <path d="M68 300 Q150 270 220 296 T 278 292 V 340 H 68 Z" fill="#5DAE83" />
        {/* palm */}
        <path d="M122 306 Q114 246 142 192" stroke="#A8714A" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d="M142 192 Q112 170 86 186 Q114 178 140 196 Z" fill="#3E8E6B" />
        <path d="M142 192 Q168 160 200 170 Q170 172 144 198 Z" fill="#3E8E6B" />
        <path d="M142 192 Q126 158 138 136 Q136 164 146 194 Z" fill="#4FA27A" />
        <path d="M142 192 Q176 190 194 214 Q170 198 142 198 Z" fill="#4FA27A" />
        <path d="M142 192 Q108 198 98 224 Q116 204 142 198 Z" fill="#3E8E6B" />
        <circle cx="146" cy="200" r="5" fill="#7A4E2E" /><circle cx="138" cy="202" r="5" fill="#7A4E2E" />
        {/* bird singing */}
        <g className="ob-bird">
          <ellipse cx="214" cy="218" rx="17" ry="12" fill="#3C7FB8" />
          <circle cx="230" cy="208" r="9" fill="#3C7FB8" />
          <path d="M238 206 L248 209 L238 212 Z" fill="#F29A38" />
          <circle cx="232" cy="206" r="2" fill="#1A1334" />
          <path d="M208 214 Q214 200 224 214 Z" fill="#2B6496" />
          <path d="M198 220 L188 214 L190 226 Z" fill="#3C7FB8" />
        </g>
        <text x="250" y="188" fontSize="18" fill="#710461">♪</text>
        <text x="262" y="166" fontSize="14" fill="#710461">♫</text>
        {/* flowers */}
        {[[86, 322, '#E8559A'], [112, 330, '#FCBF54'], [190, 326, '#E8559A'], [222, 334, '#fff'], [250, 322, '#FCBF54']].map(([x, y, c]) => (
          <g key={x}><line x1={x} y1={y} x2={x} y2={y + 14} stroke="#3E8E6B" strokeWidth="2" /><circle cx={x} cy={y} r="5" fill={c} /></g>
        ))}
      </g>

      {/* right page text */}
      <text className="ob-dv" x="532" y="132" textAnchor="end" fontSize="27" fill="#1A1334">ބަގީޗާގައި ކުޑަ ދޫނި</text>
      <text className="ob-dv" x="532" y="174" textAnchor="end" fontSize="27" fill="#1A1334">ލަވައެއް ކިޔައިފި.</text>
      <text className="ob-en" x="330" y="222" fontSize="15" fill="#5A5370">In the garden, a little bird</text>
      <text className="ob-en" x="330" y="244" fontSize="15" fill="#5A5370">sang a song.</text>
      <rect x="330" y="276" width="190" height="7" rx="3.5" fill="#EFEAF2" />
      <rect x="330" y="294" width="160" height="7" rx="3.5" fill="#EFEAF2" />
      <rect x="330" y="312" width="176" height="7" rx="3.5" fill="#EFEAF2" />
      <text className="ob-en" x="96" y="366" fontSize="12" fill="#A39CB2">4</text>
      <text className="ob-en" x="500" y="366" fontSize="12" fill="#A39CB2">5</text>
    </svg>
  );
}

export function Island({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 320 200" aria-hidden="true">
      <circle cx="250" cy="52" r="24" fill="#FCBF54" />
      <ellipse cx="160" cy="150" rx="110" ry="26" fill="#F4D9A6" />
      <path d="M150 146 Q144 100 168 62" stroke="#A8714A" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M168 62 Q140 44 116 58 Q142 52 166 68 Z" fill="#3E8E6B" />
      <path d="M168 62 Q190 36 220 44 Q192 46 170 68 Z" fill="#3E8E6B" />
      <path d="M168 62 Q198 64 210 86 Q190 70 168 68 Z" fill="#4FA27A" />
      <path d="M168 62 Q140 70 132 92 Q148 74 168 68 Z" fill="#4FA27A" />
      <path d="M0 170 Q40 156 80 170 T 160 170 T 240 170 T 320 170 V 200 H 0 Z" fill="#7CCAD8" />
      <path d="M0 184 Q40 172 80 184 T 160 184 T 240 184 T 320 184 V 200 H 0 Z" fill="#4FB1C6" />
    </svg>
  );
}
