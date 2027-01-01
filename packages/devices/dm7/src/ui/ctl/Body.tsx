// What does not move on the DM7 Control, seen from the chair as Yamaha's front photo shows it (project files
// ekipman/yamaha-dm7-control/foto-on.jpg; no photo is used). Two halves, each in the pixels it was measured in: the wall `<Wall>` (the
// photo's 680…1320 × 160…985, doubled) and the deck `<Deck>` (680…1320 × 960…1840, doubled); `K` brings them to the DM7's own scale,
// so both stand side by side at the same millimetres.

import { memo, type ReactNode } from 'react'
import { T } from '../panel/T'

export const K = 0.3215
/** Where the deck half starts. */
export const DECK_Y = 514.4
const r1 = (n: number) => Math.round(n * 10) / 10
/** Place on the panel of a point of the wall / deck half. */
export const wall = (x: number, y: number): [number, number] => [r1(x * K), r1(y * K)]
export const deck = (x: number, y: number): [number, number] => [r1(x * K), r1(DECK_Y + y * K)]
/** How the deck leans at x (deck half): it widens toward the operator. */
export const lean = (x: number) => r1((x - 642) * 0.9) / 10000

export const Wall = ({ children }: { children: ReactNode }) => <g transform={`scale(${K})`}>{children}</g>
export const Deck = ({ children }: { children: ReactNode }) => <g transform={`translate(0 ${DECK_Y}) scale(${K})`}>{children}</g>

type Stop = [number, string, number?]
const Grad = ({ id, stops, y, x }: { id: string; stops: Stop[]; y?: [number, number]; x?: [number, number] }) => (
  <linearGradient id={id} gradientUnits={x || y ? 'userSpaceOnUse' : undefined} x1={x ? x[0] : 0} x2={x ? x[1] : 0} y1={y ? y[0] : 0} y2={y ? y[1] : x ? 0 : 1}>
    {stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}
  </linearGradient>
)

/** Fader slots at the height y of the deck half. */
export const slotX = (k: number, y: number) => r1([244, 381][k] - ((y - 628) / 550) * [15.5, 10.5][k])
export const SLOT = { top: 660, bottom: 1142 } as const
export const SCALE_Y = [660, 718, 775, 833, 889, 945, 1003, 1060, 1088, 1117, 1142] as const
const SCALE_T = ['10', '5', '0', '5', '10', '20', '30', '40', '50', '60', '∞']
const MINOR = [692, 731, 746, 760, 789, 803, 818, 861, 917, 974, 1031]

/** An outline printed on the panel. */
const Line = ({ d, w = 4.8 }: { d: string; w?: number }) => <path d={d} className="dm7c-line" strokeWidth={w} />
const Label = ({ x, y, s = 20, k = 1.16, c = '', children }: { x: number; y: number; s?: number; k?: number; c?: string; children: ReactNode }) => <T x={x} y={y} s={s} k={k} c={`dm7c-t ${c}`}>{children}</T>

/** The screws of the side pad, or of the link to the DM7. */
const Bolts = ({ at }: { at: [number, number][] }) => at.map(([x, y]) => <Bolt key={y} x={x} y={y} />)
const Bolt = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M30 -27H-2Q-13 -25 -14 -12V12Q-13 25 -2 28H30Z" fill="#090909" />
    <path d="M-4 -20Q-8 0 -4 20M6 -23V23M14 -24V24" stroke="#2c2c2c" strokeWidth={2} fill="none" />
  </g>
)

/** The scale of the pots: dots from 0 to 10 round the knob. */
const Dial = ({ x }: { x: number }) => {
  const at = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [r1(x + Math.cos(a) * r), r1(1122 + Math.sin(a) * r)] }
  return (
    <g>
      {Array.from({ length: 21 }, (_, i) => {
        const [a, b] = [at(-150 + i * 15, i % 2 ? 54 : 50), at(-150 + i * 15, 60)]
        return <path key={i} d={`M${a}L${b}`} className="dm7c-dial" strokeWidth={i % 2 ? 3 : 4} />
      })}
      <path d={`M${x - 43} 1172h13l8 -9M${x + 41} 1172h-13l-8 -9`} className="dm7c-dial" fill="none" strokeWidth={2.6} />
      <Label x={x - 55} y={1172} s={17}>0</Label><Label x={x + 56} y={1172} s={17}>10</Label><Label x={x} y={1187} s={19}>LEVEL</Label>
    </g>
  )
}

function CtlDefs() {
  return (
    <defs>
      <Grad id="dm7c-lid" y={[14, 214]} stops={[[0, '#050505'], [0.2, '#090909'], [0.25, '#2a2a2a'], [0.3, '#6a6a6a'], [0.35, '#2e2e2e'], [0.4, '#121212'], [1, '#131313']]} />
      <Grad id="dm7c-wall" y={[216, 1610]} stops={[[0, '#606060'], [0.03, '#585858'], [0.1, '#515151'], [0.25, '#484848'], [0.5, '#424242'], [1, '#3b3b3b']]} />
      <radialGradient id="dm7c-lamp" gradientUnits="userSpaceOnUse" cx="640" cy="212" r="420" gradientTransform="translate(0 148) scale(1 .3)"><stop offset="0" stopOpacity=".95" stopColor="var(--dm7c-lamp)" /><stop offset=".5" stopOpacity=".4" stopColor="var(--dm7c-lamp)" /><stop offset="1" stopOpacity="0" stopColor="var(--dm7c-lamp)" /></radialGradient>
      <Grad id="dm7c-bank" y={[326, 482]} stops={[[0, '#a6a6a6'], [0.5, '#8d8d8d'], [1, '#767676']]} />
      <Grad id="dm7c-rail" y={[-42, 52]} stops={[[0, '#4a4a4a'], [0.14, '#6a6a6a'], [0.3, '#757575'], [0.42, '#4b4b4b'], [0.5, '#343434'], [0.68, '#3e3e3e'], [0.86, '#5b5b5b'], [0.93, '#2a2a2a'], [1, '#101010']]} />
      <Grad id="dm7c-deck" y={[50, 1290]} stops={[[0, '#3e3e40'], [0.5, '#3c3c3c'], [1, '#3f3d3c']]} />
      <Grad id="dm7c-lane" y={[50, 1290]} stops={[[0, '#808080'], [0.5, '#747474'], [1, '#777']]} />
      <Grad id="dm7c-jog" y={[620, 1251]} stops={[[0, '#7d7d7d'], [0.6, '#737373'], [1, '#7a7a7a']]} />
      <Grad id="dm7c-rest" y={[1290, 1746]} stops={[[0, '#1f1e20'], [0.05, '#242424'], [0.38, '#262626'], [0.43, '#3a3a3a'], [0.46, '#606060'], [0.49, '#585858'], [0.53, '#343434'], [0.59, '#151515'], [0.68, '#020202'], [1, '#000']]} />
      <Grad id="dm7c-pot" x={[-44, 44]} stops={[[0, '#232323'], [0.4, '#343434'], [1, '#131313']]} />
      <radialGradient id="dm7c-knobtop" cx=".45" cy=".4" r=".65"><stop offset="0" stopColor="#6c6c6e" /><stop offset=".7" stopColor="#5a5a5c" /><stop offset="1" stopColor="#3c3c3e" /></radialGradient>
      <Grad id="dm7c-wheelside" x={[-188, 188]} stops={[[0, '#6b6b6b'], [0.1, '#9a9a9a'], [0.25, '#707070'], [0.5, '#8f8f8f'], [0.72, '#5c5c5c'], [0.9, '#8c8c8c'], [1, '#4c4c4c']]} />
      <Grad id="dm7c-wheelrim" stops={[[0, '#6e6e6e'], [0.25, '#8f8f8f'], [0.6, '#b5b5b5'], [0.88, '#ececec'], [1, '#c4c4c4']]} />
      <Grad id="dm7c-wheelin" stops={[[0, '#a2a2a2'], [0.12, '#7c7c7c'], [0.5, '#8d8d8d'], [1, '#b9b9b9']]} />
      <radialGradient id="dm7c-wheeldish" cx=".5" cy=".8" r=".85"><stop offset="0" stopColor="#f2f2f2" /><stop offset=".16" stopColor="#dcdcdc" /><stop offset=".4" stopColor="#adadad" /><stop offset=".75" stopColor="#8b8b8b" /><stop offset="1" stopColor="#757575" /></radialGradient>
      <Grad id="dm7c-stick" x={[-27, 27]} stops={[[0, '#4f4f4f'], [0.2, '#c9c9c9'], [0.34, '#929292'], [0.55, '#6b6b6b'], [0.8, '#bdbdbd'], [1, '#4d4d4d']]} />
      <radialGradient id="dm7c-orange"><stop offset="0" stopColor="#ff7a50" stopOpacity=".5" /><stop offset=".55" stopColor="#ff7a50" stopOpacity=".16" /><stop offset="1" stopColor="#ff7a50" stopOpacity="0" /></radialGradient>
      <radialGradient id="dm7c-cyan"><stop offset="0" stopColor="#4fe9ff" stopOpacity=".35" /><stop offset="1" stopColor="#4fe9ff" stopOpacity="0" /></radialGradient>
      <linearGradient id="dm7c-orangefront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd9c0" /><stop offset=".4" stopColor="#ffbd98" /><stop offset="1" stopColor="#ff9566" /></linearGradient>
    </defs>
  )
}

const ROWS = [0, 345, 689]
const WALL_D = 'M76 216H1205V1612H78Z'
const DECK_D = 'M84 48H1196L1250 1290H22Z'
const REST_D = 'M22 1288H1250L1262 1480Q1266 1560 1266 1600L1254 1668L1242 1672L1235 1746H47L40 1672L24 1668L13 1600Q13 1540 15 1480Z'

/** The wall with the lid. `linked`: bolted to a DM7, so its screws are out of sight. */
export const CtlWallBody = memo(function CtlWallBody({ linked }: { linked: boolean }) {
  return (
    <g className="dm7c-body">
      <CtlDefs />
      <Wall>
        {!linked && <Bolts at={[[62, 1202], [60, 1304]]} />}
        <path d="M95 13H1186L1201 27V41L1215 66V212H1205V216H76V212H66V66L80 41V27Z" fill="url(#dm7c-lid)" />
        <path d="M70 80H1211V211H70Z" fill="url(#dm7-grain-fine)" />
        <path d={WALL_D} fill="url(#dm7c-wall)" />
        <path d={WALL_D} fill="url(#dm7c-lamp)" className="dm7c-lamp" />
        <path d={WALL_D} fill="url(#dm7-grain-fine)" />
        <path d="M77 217H1204" stroke="#0b0b0b" strokeWidth={3} />
        <path d="M78 218V1612M1203 218V1612" stroke="#151515" strokeWidth={6} />
        <path d="M84 222V1612M1196 222V1612" stroke="#6a6a6a" strokeOpacity={0.4} strokeWidth={2} />

        <Label x={469} y={271} s={22} c="is-bright">USER DEFINED KEYS</Label>
        <Label x={953} y={271} s={22} c="is-bright">USER DEFINED KNOBS</Label>
        <Line d="M180 290.500H740Q757 290.5 757 307V1551" />
        <Line d="M183 307V505Q183 518.5 198 518.500H740" />
        <Line d="M184 533V1534Q184 1549 199 1549H739" />
        <rect x={207} y={326} width={524} height={156} rx={9} fill="url(#dm7c-bank)" />
        <Label x={470} y={354} s={22} c="is-plate">BANK</Label>
        {['A', 'B', 'C', 'D'].map((t, k) => <Label key={t} x={[267, 399, 539, 671][k]} y={389} s={20} c="is-plate">{t}</Label>)}
        {ROWS.map((y, r) => (
          <g key={y}>
            {[268, 400, 539, 671].map((x, k) => <Label key={x} x={x - 1} y={757 + y} s={20}>{r * 4 + k + 1}</Label>)}
            <path d={[334, 470, 606].map((x) => `M${x} ${748 + y}V${839 + y}`).join('')} className="dm7c-sep" />
            {r < 2 && <Line d={`M205 ${879.5 + y}H735`} w={4} />}
          </g>
        ))}
        <Line d="M800 290.500H1089Q1106 290.5 1106 307V967" />
        <Line d="M803 307V951Q803 965.5 818 965.500H1086" />
        {[[887, 503, 1], [1019, 503, 2], [887, 849, 3], [1019, 849, 4]].map(([x, y, n]) => <Label key={n} x={x} y={y} s={20}>{n}</Label>)}
        <path d="M953 494V603M953 840V948" className="dm7c-sep" />
        <Line d="M823 638H1083" w={3.4} />
        {/* MONITOR */}
        <Label x={952} y={999} s={22}>MONITOR</Label>
        <Line d="M800 1017.500H1086Q1102 1017.5 1102 1033V1546" />
        <Line d="M803 1034V1534Q803 1549 818 1549H1084" />
        <Line d="M951.5 1034V1305Q951.5 1319 966 1319H1085" w={3.4} />
        <Label x={874} y={1044} s={20}>A</Label><Label x={1030} y={1044} s={20}>B</Label>
        <Dial x={875} /><Dial x={1031} />
        {[['DIM', 873, 1227], ['DIM', 1030, 1227], ['MONO', 873, 1337], ['ALT2', 1030, 1337], ['MAIN', 873, 1446], ['ALT1', 1030, 1446]].map(([t, x, y], k) => <Label key={k} x={x as number} y={y as number} s={20}>{t}</Label>)}
        <path d="M915 1494H988M952 1494V1394Q952 1385 961 1385H988" className="dm7c-sep" />
      </Wall>
    </g>
  )
})

/** The deck with the arm rest. */
export const CtlDeckBody = memo(function CtlDeckBody({ linked }: { linked: boolean }) {
  return (
    <g className="dm7c-body">
      <Deck>
        {!linked && <Bolts at={[[60, 185], [51, 399], [39, 670], [28, 897], [12, 1325], [8, 1450]]} />}
        <path d="M78 -42H1204L1200 50H78Z" fill="url(#dm7c-rail)" />
        <path d={DECK_D} fill="url(#dm7c-deck)" />
        <path d="M190 49H334L307 1290H148Z" fill="url(#dm7c-lane)" />
        <path d="M190 49H201L161 1290H148ZM332 49H338L311 1290H305ZM470 49H482L467 1290H454Z" className="dm7c-edge" />
        <path d={DECK_D} fill="url(#dm7-grain-fine)" />
        <path d="M84 49L22 1290M1196 49L1250 1290" stroke="#0e0e0e" strokeWidth={6} />
        {/* strips E and F */}
        <path d={Array.from({ length: 17 }, (_, i) => `M203 ${242 + i * 4.9}H327M337 ${242 + i * 4.9}H460`).join('')} className="dm7c-rib" />
        {[0, 1].map((k) => (
          <g key={k}>
            <path d={SCALE_Y.map((y) => { const x = slotX(k, y); return `M${x - 47} ${y}H${x + 42}` }).join('')} className="dm7c-tick" />
            <path d={MINOR.map((y) => { const x = slotX(k, y); return `M${x - 43} ${y}H${x + 38}` }).join('')} className="dm7c-tick is-minor" />
            {SCALE_Y.map((y, i) => <T key={y} x={slotX(k, y) + (i === 10 ? 47 : 46)} y={i === 10 ? y - 2 : y} s={i === 10 ? 24 : 18} k={i === 10 ? 1.3 : 1.18} a="start" c="dm7c-t is-num">{SCALE_T[i]}</T>)}
            <path d={`M${slotX(k, 636)} 636L${slotX(k, 1169)} 1169`} className="dm7c-slot" />
            <Label x={[236, 379][k]} y={1251} s={21}>{'EF'[k]}</Label>
          </g>
        ))}
        {/* PANNER */}
        <Label x={820} y={77}>PANNER</Label>
        <Line d="M537 90.500H1089Q1103 90.5 1103.5 104L1110 327" />
        <Line d="M541 105L537 311Q537 324 551 324H1094" />
        <rect x={576} y={107} width={88} height={22} rx={3} className="dm7c-tab" /><rect x={778} y={107} width={87} height={22} rx={3} className="dm7c-tab" />
        <Label x={620} y={118.5}>REL</Label><Label x={822} y={118.5}>ABS</Label><Label x={823} y={247}>GRAB</Label><Label x={1027} y={247}>ASSIGN</Label>
        <path d="M664 157H779M866 157H982M822.5 181V234" className="dm7c-sep" />
        <path d="M983 129H1066L1069 176Q1069 187 1058 187H992Q981 187 981 176Z" fill="#050505" />
        {/* SCENE MEMORY */}
        <Label x={827} y={353}>SCENE MEMORY</Label>
        <Label x={618} y={372}>UPDATE</Label><Label x={1029} y={372}>PREVIEW</Label><Label x={618} y={500}>STORE</Label><Label x={1033} y={500}>RECALL</Label>
        <Line d="M534 406.500H577M662 406.500H696M957 406.500H988M1075 406.500H1097Q1113 406.5 1113.5 420L1119 577" />
        <Line d="M538 420L536 562Q536 575.5 550 575.500H1101" />
        <path d="M701 486H825.500V568H701Q693 568 693 560V494Q693 486 701 486ZM830 486H951Q959 486 959.5 494L961 560Q961 568 953 568H830Z" className="dm7c-plate" />
        <Label x={758} y={500} c="is-dark">DEC</Label><Label x={893} y={500} c="is-dark">INC</Label>
        {/* jog wheel */}
        <path d="M542 619H1111Q1121 619 1121.5 629L1126 688Q1190 740 1190 816Q1186 885 1134 937L1144 1241Q1144 1251 1134 1251H539Q529 1251 529 1241L533 628Q533 619 542 619Z" fill="url(#dm7c-jog)" />
        <path d="M574 671H870V734H572Q564 734 564 726L566 679Q566 671 574 671Z" className="dm7c-recess" />
        <ellipse cx={950} cy={809} rx={209} ry={157} fill="#050505" />
        <Label x={618} y={638}>JOG</Label><Label x={618} y={657}>ON/OFF</Label><Label x={618} y={773}>F1</Label><Label x={618} y={858}>F2</Label>
        {[618, 760, 910, 1056].map((x, k) => <Label key={x} x={x} y={1168}>{`E${k + 1}`}</Label>)}
        <path d="M689 1160V1236M836 1160L837 1236M982 1160L985 1236" stroke="#3a3a3a" strokeWidth={3} />
        {/* arm rest */}
        <path d={REST_D} fill="url(#dm7c-rest)" />
        <path d="M22 1288H1250L1262 1480H15Z" fill="url(#dm7-leather)" />
        <path d="M15 1480H1262L1265 1530H13Z" fill="url(#dm7-leather)" opacity={0.3} />
        <path d="M22 1289H1250" stroke="#0c0c0c" strokeWidth={3} />
      </Deck>
    </g>
  )
})
