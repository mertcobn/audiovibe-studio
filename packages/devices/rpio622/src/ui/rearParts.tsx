// The pieces of the RPio622's rear panel, drawn once around their own origin (<defs>, ids `rpr-`).
const stops = (list: [number, string, number?][]) => list.map(([o, c, k]) => <stop key={o} offset={o} stopColor={c} stopOpacity={k} />)
const CROSS = 'M-3 -11.6L3.4 -11.2L3.6 -4L11.4 -3.4L11 3.2L4 3.6L3 11.4L-3.4 11L-3.8 3.8L-11.4 3.2L-11 -3.4L-4 -3.8Z'
const TURNS = [0, 90, 180, 270]
/** RJ45 opening, its contacts at the top. */
const RJ = 'M-46 -30H46V30H32V40H20V50H-20V40H-32V30H-46Z'
/** The maker's oval over an etherCON. */
const latch = 'M-26 -19H26Q38 -17 39 0Q37 12 22 18L18 24H-18L-22 18Q-37 12 -39 0Q-38 -17 -26 -19Z'

const Wire = ({ d, w = 8.2 }: { d: string; w?: number }) => (
  <g fill="none" strokeLinecap="round"><path d={d} stroke="#5d5d5d" strokeWidth={w} /><path d={d} stroke="#bdbdbd" strokeWidth={w * 0.72} /><path d={d} stroke="#fff" strokeWidth={w * 0.32} /></g>
)
const Ring = ({ r }: { r: number }) => (
  <g fill="none"><circle r={r} stroke="#5d5d5d" strokeWidth={9.4} /><circle r={r} stroke="#b4b4b4" strokeWidth={7} /><circle r={r + 0.8} stroke="url(#rpr-wire)" strokeWidth={3.6} /></g>
)
/** Blades seen between the wires. */
const Blades = ({ r, turns }: { r: number; turns: number[] }) => (
  <g>{turns.map((a) => <path key={a} transform={`rotate(${a}) scale(${r / 100})`} d="M36 -5L97 -24A100 100 0 0 1 99 -8L38 8Z" fill="#fff" fillOpacity={0.085} />)}
    {turns.map((a) => <path key={a} transform={`rotate(${a + 26}) scale(${r / 100})`} d="M36 -8L95 -30A100 100 0 0 1 98 14L38 10Z" fill="#fff" fillOpacity={0.045} />)}</g>
)

export const RearDefs = () => (
  <defs>
    <radialGradient id="rpr-drop">{stops([[0, '#000', 0.6], [0.6, '#000', 0.38], [0.82, '#000', 0.12], [1, '#000', 0]])}</radialGradient>
    <linearGradient id="rpr-wire" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#fff'], [0.3, '#cfcfcf'], [0.5, '#fff'], [0.75, '#c4c4c4'], [1, '#fff']])}</linearGradient>
    <linearGradient id="rpr-dark" x1=".2" y1="0" x2=".7" y2="1">{stops([[0, '#4e4e4f'], [0.5, '#5c5c5d'], [0.8, '#87878a'], [1, '#a0a0a1']])}</linearGradient>
    <linearGradient id="rpr-black" x1=".2" y1="0" x2=".7" y2="1">{stops([[0, '#3c3c3d'], [0.5, '#2b2b2c'], [0.8, '#4c4c4d'], [1, '#777778']])}</linearGradient>
    <radialGradient id="rpr-bright" cx=".42" cy=".36" r=".7">{stops([[0, '#fff'], [0.55, '#e3e1df'], [1, '#9d9a97']])}</radialGradient>
    <radialGradient id="rpr-brass" cx=".38" cy=".3" r=".8">{stops([[0, '#fffef0'], [0.35, '#e9e5cc'], [0.75, '#b9b496'], [1, '#8f8a6c']])}</radialGradient>
    <linearGradient id="rpr-washer" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#8a856f'], [0.5, '#a5a08a'], [1, '#7a7662']])}</linearGradient>
    <linearGradient id="rpr-steel" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#87837f'], [0.12, '#95918e'], [0.35, '#999591'], [0.75, '#95918e'], [0.93, '#8a8682'], [0.965, '#5e5a58'], [1, '#6a6663']])}</linearGradient>
    <linearGradient id="rpr-mid" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#6a6764'], [0.08, '#9b9794'], [0.3, '#a8a5a2'], [0.8, '#a6a29f'], [1, '#757270']])}</linearGradient>
    <linearGradient id="rpr-nickel" x1=".2" y1="0" x2=".7" y2="1">{stops([[0, '#b5aea6'], [0.5, '#ddd6ce'], [1, '#f3ede5']])}</linearGradient>
    <linearGradient id="rpr-fall" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#000', 0.5], [1, '#000', 0]])}</linearGradient>
    <linearGradient id="rpr-foot" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#080808'], [0.3, '#1b1b1b'], [0.5, '#4c4c4c'], [0.75, '#1a1a1a'], [1, '#050505']])}</linearGradient>
    <linearGradient id="rpr-foot-low" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#000', 0.55], [0.3, '#000', 0], [0.8, '#000', 0.2], [1, '#000', 0.8]])}</linearGradient>
    <linearGradient id="rpr-ring" x1="0" y1="0" x2=".6" y2="1">{stops([[0, '#8f8f90'], [0.3, '#4c4c4d'], [0.6, '#c9c9ca'], [1, '#f2f2f2']])}</linearGradient>
    <linearGradient id="rpr-bar" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#101010'], [0.25, '#262626'], [0.6, '#1d1d1d'], [0.72, '#6a6a6a'], [0.8, '#303030'], [1, '#0a0a0a']])}</linearGradient>
    <linearGradient id="rpr-hook" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#8b8b8b'], [0.4, '#fff'], [0.7, '#d0d0d0'], [1, '#777']])}</linearGradient>
    <linearGradient id="rpr-card" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#383838'], [0.1, '#2c2c2d'], [1, '#292929']])}</linearGradient>
    <pattern id="rpr-ribs" width={10} height={6.2} patternUnits="userSpaceOnUse"><rect width={10} height={6.2} fill="#4b4b4b" /><rect width={10} height={3.6} fill="#777" /></pattern>

    {/* gunmetal Phillips screw */}
    <g id="rpr-screw">
      <ellipse cx={1} cy={5} rx={33} ry={31} fill="url(#rpr-drop)" />
      <circle r={24} fill="url(#rpr-dark)" /><circle r={23.3} fill="none" stroke="#9a9a9b" strokeOpacity={0.6} strokeWidth={1.2} />
      <path d={CROSS} transform="rotate(22) scale(1.3)" fill="#0d0d0e" stroke="#a9a9aa" strokeWidth={1.2} /><path d="M-3.4 -2.6L3 3M-2.8 3.2L2.8 -3" stroke="#7d7d7e" strokeWidth={1.8} />
      <path d="M-18 9A20 20 0 0 0 14 14.4" fill="none" stroke="#b5b5b6" strokeOpacity={0.7} strokeWidth={2.4} strokeLinecap="round" />
    </g>
    <g id="rpr-black-screw">
      <ellipse cx={1} cy={6} rx={42} ry={40} fill="url(#rpr-drop)" />
      <circle r={31} fill="url(#rpr-black)" /><circle r={30} fill="none" stroke="#6b6b6c" strokeOpacity={0.6} strokeWidth={1.4} />
      <path d={CROSS} transform="rotate(22) scale(1.5)" fill="#090909" stroke="#9a9a9b" strokeWidth={1.2} />
    </g>
    <g id="rpr-torx-black"><circle r={31} fill="#1b1b1c" /><circle r={30} fill="none" stroke="#3a3a3b" strokeWidth={1.4} /><path d="M0 -13L4 -7L11 -7L8 0L11 7L4 7L0 13L-4 7L-11 7L-8 0L-11 -7L-4 -7Z" fill="#070707" stroke="#333" strokeWidth={1} /></g>
    {/* bright screw of the power supplies */}
    <g id="rpr-silver">
      <ellipse cx={1} cy={6} rx={42} ry={40} fill="url(#rpr-drop)" />
      <circle r={32} fill="#a7a4a1" /><circle r={31} fill="none" stroke="#dcdad8" strokeWidth={1.6} /><circle r={23.6} fill="url(#rpr-bright)" />
      <path d={CROSS} transform="rotate(8) scale(.95)" fill="#77736f" stroke="#4e4b48" strokeWidth={1} /><circle r={3} fill="#f4f2f0" />
    </g>
    <g id="rpr-brass-screw">
      <ellipse cx={1} cy={7} rx={60} ry={57} fill="url(#rpr-drop)" />
      <circle r={47.4} fill="url(#rpr-washer)" /><circle r={46.6} fill="none" stroke="#efecd9" strokeOpacity={0.8} strokeWidth={1.8} /><circle cx={0.6} cy={1.6} r={35.4} fill="#5b5745" fillOpacity={0.6} />
      <circle r={33.6} fill="url(#rpr-brass)" /><path d={CROSS} transform="rotate(14) scale(1.2)" fill="#6d6844" stroke="#4a4630" strokeWidth={1} /><path d="M-3.6 -3L3.4 3.4M-3 3.4L3 -3.6" stroke="#fffbe0" strokeWidth={2.4} />
    </g>
    {/* small fan of a power supply: three rings and a hub disc */}
    <g id="rpr-fan-s">
      <path d="M-120 -233H120L233 -120V120L120 233H-120L-233 120V-120Z" fill="#030303" stroke="#444" strokeWidth={1.4} />
      <Blades r={226} turns={[172, 262, 305, 12, 80]} /><circle r={146} fill="#1c1c1c" /><circle r={126} fill="#151515" />
      {[224, 177, 130].map((r) => <Ring key={r} r={r} />)}
      {TURNS.map((a) => <g key={a} transform={`rotate(${a})`}><Wire d="M-155 -193L-26 -64M-193 -155L-64 -26" /></g>)}
      <circle r={63.4} fill="#777" stroke="#a9a9a9" strokeWidth={1.8} /><circle r={21} fill="#0b0b0b" stroke="#e4e4e4" strokeWidth={2.2} />
      {[-199, 199].map((x) => [-199, 199].map((y) => <use key={`${x}${y}`} href="#rpr-brass-screw" x={x} y={y} />))}
    </g>
    <g id="rpr-fan-l">
      <path d="M-211 -347H211L347 -211V211L211 347H-211L-347 211V-211Z" fill="#292929" stroke="#4b4b4b" strokeWidth={1.4} /><circle r={352} fill="#050505" />
      <Blades r={350} turns={[184, 232, 290, 340, 16, 62, 112]} /><circle r={134} fill="#1e1e1e" /><circle r={118} fill="#161616" />
      {[356, 309, 263, 216, 169, 120, 73.5].map((r) => <Ring key={r} r={r} />)}
      {TURNS.map((a) => <g key={a} transform={`rotate(${a})`}><Wire d="M-284 -320L-17 -53M-310 -282L-15 13" w={8.6} /></g>)}
      {[-328, 328].map((x) => [-328, 328].map((y) => <use key={`${x}${y}`} href="#rpr-brass-screw" x={x} y={y} />))}
    </g>
    <g id="rpr-inlet">
      <path d="M-117 -76Q-190 -46 -194 0Q-190 46 -117 76H117Q190 46 194 0Q190 -46 117 -76Z" transform="translate(2 12)" fill="#000" fillOpacity={0.35} />
      <path d="M-116 -66L-170 -34Q-193 -20 -193 0Q-193 20 -170 34L-116 66H116L170 34Q193 20 193 0Q193 -20 170 -34L116 -66Z" fill="#2c2c2d" stroke="#858586" strokeWidth={2.6} />
      <rect x={-117} y={-84} width={234} height={167} rx={30} fill="#1f1f20" stroke="#8c8c8d" strokeWidth={2.8} />
      <path d="M-101 16V-52Q-101 -69 -84 -69H84Q101 -69 101 -52V16L47 70H-47Z" fill="#040404" stroke="#777" strokeWidth={2.2} />
      {[[-54, -17], [0, 15], [56, -17]].map(([x, y]) => <g key={x}><rect x={x - 9.6} y={y - 16.6} width={19.2} height={33.2} fill="#8d8a86" /><rect x={x - 5} y={y - 14} width={10} height={24} fill="#eeebe6" /></g>)}
      {[-159, 159].map((x) => <g key={x} transform={`translate(${x} 0)`}><circle r={24} fill="#242425" stroke="#6d6d6e" strokeWidth={1.6} /><path d={CROSS} transform="rotate(14) scale(1.2)" fill="#0b0b0b" stroke="#8a8a8b" strokeWidth={1.2} /></g>)}
    </g>
    <g id="rpr-ground">
      <ellipse cx={1} cy={7} rx={62} ry={60} fill="url(#rpr-drop)" /><circle r={48.4} fill="#c9c7c4" /><circle r={47.4} fill="none" stroke="#efeeec" strokeWidth={1.6} />
      <circle r={32.6} fill="url(#rpr-dark)" stroke="#3d3d3e" strokeWidth={1.4} /><path d={CROSS} transform="rotate(4) scale(1.3)" fill="#1a1a1b" stroke="#b9b9ba" strokeWidth={1.2} />
    </g>
    <g id="rpr-bnc">
      <ellipse cx={2} cy={14} rx={78} ry={74} fill="url(#rpr-drop)" />
      <path d="M-31 -78Q-31 -109 0 -109Q31 -109 31 -78V-40H-31Z" fill="url(#rpr-nickel)" /><use href="#rpr-screw" y={-80} />
      <circle r={61.6} fill="url(#rpr-nickel)" stroke="#6f6a64" strokeWidth={1.4} /><circle r={50} fill="none" stroke="#b9b2aa" strokeWidth={2} />
      <path d="M-46 -4H-37V5H-46ZM37 -4H46V5H37Z" fill="#8c857d" stroke="#f5f0ea" strokeWidth={1.4} />
      <circle r={39.6} fill="#c8c1b9" stroke="#8d8780" strokeWidth={1.6} /><circle r={33.6} fill="#5d5853" /><circle r={29.4} fill="#7f7a74" />
      <circle r={20.6} fill="#fbfaf8" stroke="#3b3835" strokeWidth={1.8} /><path d="M-12 -2.4H-4A4.6 4.6 0 0 1 4 -2.4H12V2.4H4A4.6 4.6 0 0 1 -4 2.4H-12Z" fill="#4a4744" />
    </g>
    <g id="rpr-rj">
      <circle r={86} fill="#101011" /><circle r={82.6} fill="none" stroke="url(#rpr-ring)" strokeWidth={5} /><circle r={69} fill="#19191a" stroke="#050505" strokeWidth={3} />
      <path d={RJ} fill="#020202" stroke="#2d2d2e" strokeWidth={1.4} />
      {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${-33 + i * 9.4} -29V-11`} stroke="#6f6a4a" strokeWidth={3} />)}
      {[-1, 1].map((k) => <path key={k} d={`M${k * 57} -14H${k * 45}V-3H${k * 57}ZM${k * 57} 2H${k * 45}V13H${k * 57}Z`} fill="#8f8f90" stroke="#f0f0f0" strokeWidth={2.2} />)}
    </g>
    <g id="rpr-latch">
      <path d={latch} fill="#59595a" stroke="#d9d9da" strokeWidth={2.4} />
      <circle cy={-9} r={7.6} fill="none" stroke="#fff" strokeWidth={1.8} /><path d="M-3 -6V-12L3 -6V-12" fill="none" stroke="#fff" strokeWidth={1.4} />
      <text y={15} fontSize={20} textLength={52} lengthAdjust="spacingAndGlyphs" textAnchor="middle" fill="none" stroke="#fff" strokeWidth={1.3} fontWeight={700}>PUSH</text>
    </g>
    {/* fibre connector of the TWINLANe card */}
    <g id="rpr-fibre">
      <rect x={-124} y={-103} width={243} height={206} rx={14} fill="#1d1d1e" stroke="#3a3a3b" strokeWidth={1.6} />
      <circle r={94} fill="#0c0c0d" stroke="#343435" strokeWidth={2} /><circle r={82} fill="#232324" /><circle r={70} fill="#101011" /><path d="M-95 -11H-70V9H-95Z" fill="#050505" />
      <path d="M-50 -46H-32V-36H-4V-46H22V-22H30V22H22V44H-4V32H-32V42H-50V14H-34V-16H-50Z" fill="#060606" stroke="#39393a" strokeWidth={2} />
      <path d="M-32 -34H-4M-32 30H-4" stroke="#444" strokeWidth={2} />
      {[[41, -33], [52, -12], [52, 11], [42, 32]].map(([x, y]) => <circle key={y} cx={x} cy={y} r={7} fill="#030303" stroke="#3c3c3d" strokeWidth={1.8} />)}
      {[[94, -73], [-97, 73]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><circle r={23} fill="#1e1e1f" stroke="#606061" strokeWidth={1.6} /><path d={CROSS} transform="rotate(14) scale(1.1)" fill="#090909" stroke="#858586" strokeWidth={1.1} /></g>)}
    </g>
    {/* ejector of a card: origin at the middle of its red bar */}
    <g id="rpr-lever">
      <path d="M-86 48H78V142H-86Z" fill="#141414" /><path d="M-86 138H78V152H-86Z" fill="#0b0b0b" />
      <rect x={-60} y={106} width={126} height={54} fill="url(#rpr-mid)" /><use href="#rpr-torx-black" transform="translate(20 131) scale(.8)" />
      <path d={CROSS} transform="translate(20 131) rotate(12)" fill="#050505" stroke="#444" strokeWidth={1} />
      <path d="M-83 12V-12Q-83 -21 -74 -21H64Q74 -21 74 -12V12Z" fill="#141414" stroke="#8a8a8b" strokeWidth={1.8} />
      <path d="M-52 -18H48" stroke="#8d2a2c" strokeWidth={2.4} /><rect x={-51} y={-11} width={102} height={21} fill="#ef1918" /><path d="M-51 -4H51M-51 4H51" stroke="#b30f10" strokeWidth={1.4} />
      <path d="M-68 -10H-54V8H-68ZM54 -10H66V8H54Z" fill="#2c2c2d" stroke="#4f4f50" strokeWidth={1} />
      <rect x={-82} y={11} width={164} height={43} rx={3} fill="url(#rpr-bar)" />
      <path d="M-76 53H79L77 98H-77Z" fill="url(#rpr-ribs)" /><path d="M-80 98H79V110H-80Z" fill="#101010" />
      {[-61, 56].map((x) => <path key={x} d={`M${x - 6} 110H${x + 7}L${x + 9} 140Q${x + 9} 168 ${x + 5} 180H${x - 5}Q${x - 8} 166 ${x - 8} 140Z`} fill="url(#rpr-hook)" stroke="#5a5a5b" strokeWidth={1} />)}
    </g>
  </defs>
)
