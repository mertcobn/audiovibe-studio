// The RPio622's rear panel, in the pixels of Yamaha's rear photo: two power supplies, fans, FAULT OUTPUT, WORD CLOCK,
// NETWORK and the two HY slots (slot 2 an HY144-D, slot 1 the HY256-TL of the PM7). Nothing here takes an audio cable.
import { memo } from 'react'
import { RPIO622_REAR_CANVAS as C } from '../layout'
import { createRpio622State, type Rpio622State } from '../model/state'
import { DANTE, TWINLANE, YAMAHA } from './logos'
import { Defs, Lamp, P } from './parts'
import { RearDefs } from './rearParts'

/** The B supply is the A one, this much lower. */
const LOWER = 1661
const SCREWS = [
  ...[30, 374, 718, 1062, 1406].map((x) => [x * 2.4, 55]), ...[374, 728, 1082, 1436].map((y) => [73, y * 2.4]), ...[374, 718, 1062].map((x) => [x * 2.4, 3447]),
  [3377, 898], [3379, 1748], [3387, 2630], [3387, 3346], [2548, 2384], [2549, 3099],
]
const Use = ({ id, x, y }: { id: string; x: number; y: number }) => <use href={`#rpr-${id}`} x={x} y={y} />

const Supply = () => (
  <g>
    <rect x={106} y={95} width={857} height={1653} rx={12} fill="#303030" stroke="#8b8b8b" strokeOpacity={0.75} strokeWidth={1.8} /><path d="M108 1750H961" stroke="#121212" strokeWidth={3} />
    {[[202, 234], [707, 330], [707, 926], [707, 1522], [202, 1618]].map(([x, y]) => <Use key={`${x}${y}`} id="screw" x={x} y={y} />)}
    {[[184, 135], [924, 135], [924, 926], [184, 1709], [924, 1709]].map(([x, y]) => <Use key={`${x}${y}`} id="silver" x={x} y={y} />)}
    <Use id="fan-s" x={400} y={554} /><Use id="inlet" x={401} y={1428} /><Use id="ground" x={402} y={1618} />
  </g>
)

/** Card printing reads upwards from y0 to y1. */
const V = ({ x, y0, y1, h, children }: { x: number; y0: number; y1: number; h: number; children: string }) => <P x={x} y={(y0 + y1) / 2} h={h} w={y0 - y1} v c="rp-rear">{children}</P>
const Upright = ({ d, x, y, k }: { d: string; x: number; y: number; k: number }) => <path d={d} fillRule="evenodd" className="rp-rear" transform={`translate(${x} ${y}) rotate(-90) scale(${k})`} />
const Screw30 = ({ x, y }: { x: number; y: number }) => <Use id="black-screw" x={x} y={y} />

/** A card's plate; x is its left edge. */
const Plate = ({ x }: { x: number }) => (
  <g>
    <path d={`M${x + 10} 2372H${x + 259}Q${x + 269} 2372 ${x + 269} 2382V3265H${x + 98}V3354H${x + 10}Q${x} 3354 ${x} 3344V2382Q${x} 2372 ${x + 10} 2372Z`} fill="url(#rpr-card)" stroke="#111" strokeWidth={1.6} />
    <path d={`M${x + 8} 2373.4H${x + 261}`} stroke="#6b6b6b" strokeWidth={1.6} />
    <Screw30 x={x + 135} y={2411} /><Screw30 x={x + 48} y={3313} />
    <Upright d={YAMAHA} x={x + 8} y={2572} k={0.633} />
  </g>
)

const Dante = () => (
  <g>
    <Plate x={2680} />
    <V x={2702} y0={2747} y1={2586} h={14.6}>MODEL HY144-D</V><V x={2930} y0={2560} y1={2397} h={14.6}>MADE IN JAPAN</V>
    <V x={2792} y0={2566} y1={2496} h={15}>ERROR</V><V x={2792} y0={2646} y1={2592} h={15}>SYNC</V><V x={2792} y0={2747} y1={2667} h={15}>SYSTEM</V>
    <path d="M2815 2491V2753" className="rp-rear-line" />
    {[[2599, 2533, 2512, 2601, 2492, 'SECONDARY'], [2754, 2690, 2671, 2746, 2666, 'PRIMARY']].map(([a, g0, g1, n0, n1, name]) => (
      <g key={name}>
        <V x={2839} y0={+a} y1={+a - 50} h={14}>LINK/</V><V x={2859} y0={+a - 7} y1={+a - 45} h={14}>ACT</V>
        <V x={2859} y0={+g0} y1={+g1} h={14}>1G</V><V x={2907} y0={+n0} y1={+n1} h={13}>{String(name)}</V>
      </g>
    ))}
    {[[2861, 'SECONDARY', 2960, 2818], [3075, 'PRIMARY', 3138, 3032]].map(([y, name, a, b]) => (
      <g key={name}>
        <ellipse cx={2814} cy={+y + 8} rx={104} ry={102} fill="url(#rpr-drop)" /><use href="#rpr-rj" transform={`translate(2812 ${y}) rotate(-90)`} /><use href="#rpr-latch" transform={`translate(2708 ${y}) rotate(-90)`} />
        <Use id="screw" x={2913} y={+y - 77} /><Use id="screw" x={2714} y={+y + 76} />
        <V x={2928} y0={+a} y1={+b} h={17}>{String(name)}</V>
      </g>
    ))}
    <Upright d={DANTE} x={2732} y={3296} k={1} /><Use id="lever" x={2865} y={3209} />
  </g>
)
const TwinLane = () => (
  <g>
    <Plate x={3043} />
    <V x={3116} y0={2567} y1={2393} h={14.6}>MODEL HY256-TL</V><V x={3293} y0={2560} y1={2397} h={14.6}>MADE IN JAPAN</V>
    <Use id="fibre" x={3177} y={2683} /><Use id="fibre" x={3177} y={3042} />
    <V x={3059} y0={2821} y1={2796} h={20}>IN</V><V x={3059} y0={2934} y1={2877} h={20}>OUT</V>
    {([[3103, 'ERR', 2891, 2837], [3151, 'LINK', 2896, 2832], [3197, 'TX', 2882, 2846], [3245, 'RX', 2884, 2846]] as const).map(([x, t, a, b]) => <V key={t} x={x} y0={a} y1={b} h={18.6}>{t}</V>)}
    <Upright d={TWINLANE} x={3075} y={3292} k={1} /><Use id="lever" x={3228} y={3209} />
  </g>
)

const RearPanel = memo(() => (
  <g>
    {/* rack ears and their bright screws, behind the case */}
    <rect x={0} y={165} width={30} height={3165} rx={8} fill="#191919" /><rect x={3422} y={165} width={33} height={3165} rx={8} fill="#161616" />
    {[84, 1154, 2345, 3410].map((y) => [14, 3438].map((x) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={22} fill="url(#rpr-bright)" /><path d={`M${x - 10} ${y}H${x + 10}`} stroke="#6f6c69" strokeWidth={3} /></g>))}
    {[354, 3100].map((x) => (
      <g key={x}><path id={`rpr-foot-${x}`} d={`M${x - 109} 3488H${x + 109}L${x + 98} 3580Q${x + 95} 3597 ${x + 78} 3597H${x - 78}Q${x - 95} 3597 ${x - 98} 3580Z`} fill="url(#rpr-foot)" />
        <path d={`M${x - 109} 3488H${x + 109}L${x + 98} 3580Q${x + 95} 3597 ${x + 78} 3597H${x - 78}Q${x - 95} 3597 ${x - 98} 3580Z`} fill="url(#rpr-foot-low)" /></g>
    ))}
    <rect x={19} y={0} width={3413} height={3495} rx={3} fill="#303030" /><path d="M20 2.6H3431" stroke="#565656" strokeWidth={4} /><path d="M3429 4V3490" stroke="#4a4a4a" strokeWidth={3} /><path d="M20 3493H3431" stroke="#0c0c0c" strokeWidth={5} /><path d="M22 3489H3430" stroke="#5a5a5a" strokeWidth={1.6} />
    <Supply /><g transform={`translate(0 ${LOWER})`}><Supply /></g>
    <P x={1007} y={1429} h={26} c="rp-rear is-bold">A</P><P x={1007} y={1429 + LOWER} h={26} c="rp-rear is-bold">B</P>
    <Use id="fan-l" x={1686} y={557} />
    <path d="M1757 1137V979H1994M2748 979H2947" className="rp-rear-line" />
    {SCREWS.map(([x, y]) => <Use key={`${x}${y}`} id="screw" x={x} y={y} />)}
    <use href="#rpr-screw" x={2553} y={3448} />
    {[[2707, 2314], [3288, 2314], [2686, 3422], [3044, 3422]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={30} fill="#080808" stroke="#4c4c4c" strokeWidth={1.2} /><Use id="screw" x={x} y={y} /></g>)}

    <g className="rp-rear-box">
      <path d="M2405 1903H2380Q2368 1903 2368 1915V2165Q2368 2177 2380 2177H2702Q2714 2177 2714 2165V1915Q2714 1903 2702 1903H2677" />
      <path d="M2749 1903H2733Q2721 1903 2721 1915V2165Q2721 2177 2733 2177H3016Q3028 2177 3028 2165V1915Q3028 1903 3016 1903H3000" />
      <path d="M3187 1903H3047Q3035 1903 3035 1915V2165Q3035 2177 3047 2177H3316Q3328 2177 3328 2165V1915Q3328 1903 3316 1903H3306M3175 2177V2244" />
    </g>
    <rect x={2410} y={1887} width={262} height={34} rx={2} className="rp-rear" /><P x={2541} y={1904} h={24.6} w={248} c="rp-rear-neg">FAULT OUTPUT</P>
    <P x={2484} y={1994} h={24.6} w={49} c="rp-rear is-mid">NO</P><P x={2540} y={1994} h={24.6} w={24} c="rp-rear is-mid">C</P><P x={2594} y={1994} h={24.6} w={48} c="rp-rear is-mid">NC</P>
    <ellipse cx={2430} cy={2116} rx={40} ry={38} fill="url(#rpr-drop)" /><ellipse cx={2654} cy={2116} rx={40} ry={38} fill="url(#rpr-drop)" />
    <path d="M2461 2057H2623V2083H2654A27 27 0 0 1 2654 2137H2623V2161H2461V2137H2431A27 27 0 0 1 2431 2083H2461Z" fill="#080808" />
    <Use id="screw" x={2431} y={2109} /><Use id="screw" x={2654} y={2109} />
    <rect x={2474} y={2081} width={137} height={69} fill="#6aefb5" /><rect x={2482} y={2092} width={121} height={48} fill="#008f3f" /><path d="M2474 2081H2611L2603 2092H2482Z" fill="#43e09b" />
    {[2502, 2542, 2582].map((x) => <g key={x}><circle cx={x} cy={2117} r={19} fill="#007a32" stroke="#00a950" strokeWidth={2} /><rect x={x - 4.4} y={2112} width={8.8} height={10} fill="#d9ead9" /><path d={`M${x - 11} 2150H${x + 11}V2154H${x - 11}ZM${x - 9} 2077H${x + 9}V2081H${x - 9}Z`} fill="#00a24a" /></g>)}

    <P x={2807} y={1904} h={24.6} w={103} c="rp-rear is-mid">WORD</P><P x={2936} y={1904} h={24.6} w={116} c="rp-rear is-mid">CLOCK</P>
    <P x={2790} y={1940} h={24.6} w={70} c="rp-rear is-mid">OUT</P><P x={2959} y={1940} h={24.6} w={32} c="rp-rear is-mid">IN</P><P x={2953} y={1969} h={15.4} w={134} c="rp-rear is-mid">75Ω TRMTD</P>
    <Use id="bnc" x={2792} y={2092} /><Use id="bnc" x={2959} y={2092} />

    <path d="M3103 1916Q3103 1910 3109 1910H3179Q3185 1910 3185 1916V1948Q3240 1975 3243 2045Q3243 2080 3236 2098Q3254 2108 3254 2128Q3252 2156 3224 2157Q3204 2156 3196 2142Q3150 2162 3098 2142Q3050 2110 3049 2050Q3048 2020 3056 1997Q3038 1984 3039 1966Q3044 1940 3068 1940Q3084 1941 3092 1952L3103 1946Z" fill="#0a0a0b" stroke="#454546" strokeWidth={1.4} />
    <Use id="screw" x={3068} y={1967} /><Use id="screw" x={3224} y={2127} /><Use id="rj" x={3145} y={2050} /><Use id="latch" x={3147} y={1944} />
    <path d="M3233 1890H3259V1907H3233ZM3205 1922H3231V1939H3205ZM3262 1922H3288V1939H3262Z" className="rp-rear" /><path d="M3204 1914H3289M3246 1905V1914M3218 1914V1923M3275 1914V1923" className="rp-rear-line" />
    <V x={3274} y0={2102} y1={1966} h={20.6}>LINK/ACT</V>
    <circle cx={3277} cy={2130} r={15} fill="#0c0c0c" />

    {[[2767, '128', 97, '2', 2817], [3123, '256', 103, '1', 3174]].map(([x, n, w, slot, c]) => (
      <g key={n}><P x={+x} y={2276} h={27} w={52} a="start" c="rp-rear is-mid">HY</P><P x={+x + 54} y={2279.6} h={20} w={+w - 54} a="start" c="rp-rear is-mid">{n}</P>
        <rect x={+x} y={2299} width={101} height={36} rx={1.6} className="rp-rear" /><P x={+c} y={2317.4} h={26} c="rp-rear-neg">{slot}</P></g>
    ))}

    {/* the cage with its two cards */}
    <rect x={2602} y={2356} width={730} height={1015} fill="#0b0b0b" /><path d="M2602 2358H3332" stroke="#a39f9c" strokeWidth={4} />
    <rect x={2604} y={2363} width={56} height={998} fill="url(#rpr-steel)" /><rect x={2660} y={2363} width={5.6} height={998} fill="#c3c0bd" /><path d="M2606 2364V3360" stroke="#7b7773" strokeWidth={2} />
    <rect x={2667} y={2369} width={12} height={92} fill="url(#rpr-steel)" /><rect x={2667} y={3264} width={12} height={92} fill="#7e7a76" />
    <path d="M2948 2364H3042V2462H3020V3240H3042V3356H2948V3265H2970V2452H2948Z" fill="url(#rpr-mid)" /><path d="M2972 2462V3240" stroke="#dedbd8" strokeWidth={3} /><path d="M3018 2462V3240" stroke="#c4c1be" strokeWidth={2} />
    <path d="M2978 3236V3340Q2978 3356 2997 3356Q3016 3356 3016 3340V3236Z" fill="#8d8986" />
    <rect x={3025} y={2470} width={10} height={764} fill="#686868" />
    <rect x={3312} y={2369} width={10} height={92} fill="url(#rpr-steel)" /><rect x={3323} y={2364} width={7} height={1000} fill="#a4a5a0" />
    <path d="M2780 3264H2970V3358H2780ZM3142 3264H3324V3358H3142Z" fill="url(#rpr-steel)" /><path d="M2604 3363H3330" stroke="#8b8784" strokeWidth={5} /><path d="M2602 3369H3332" stroke="#c9c6c3" strokeWidth={1.8} />
    <Use id="torx-black" x={2997} y={2411} /><Use id="torx-black" x={2997} y={3316} />
    <Dante /><TwinLane />
    <rect x={2604} y={2360} width={726} height={26} fill="url(#rpr-fall)" />
  </g>
))

/** What lights: `photo` lights every lamp as Yamaha's picture does. */
const LEDS: [number, number, 'red' | 'green' | 'yellow', boolean][] = [
  [2766, 2529, 'red', false], [2766, 2615, 'yellow', false], [2766, 2706, 'green', true],
  [2886, 2525, 'yellow', false], [2886, 2566, 'green', false], [2886, 2683, 'yellow', false], [2886, 2724, 'green', false],
  ...[2807, 2918].flatMap((y) => ([[3103, y, 'red', false], [3151, y, 'green', true], [3197, y, 'green', true], [3245, y, 'green', true]] as [number, number, 'red' | 'green', boolean][])),
]

export function Rear({ label, state, photo }: { label: string; state?: Rpio622State; photo?: boolean }) {
  const s = state ?? createRpio622State()
  return (
    <svg className="rio-root rp622" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · RPio622`}>
      <Defs /><RearDefs />
      <RearPanel />
      <Lamp x={3277} y={2130} c="green" on={false} r={9} />
      {LEDS.map(([x, y, c, live]) => <Lamp key={`${x}${y}`} id={`REAR-${x}-${y}`} x={x} y={y} c={c} on={photo || (s.power && live)} r={9.6} />)}
    </svg>
  )
}
