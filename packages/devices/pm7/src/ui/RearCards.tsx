// The HY256 slots of the rear panel with the cards of the photo: two HY144-D (Dante) and the HY256-TL (TWINLANe).
// Card artwork is drawn in its own units, 3.4 to a rear-canvas pixel, from the top left corner of a card.

import { YAMAHA } from './logos'
import { Led, P, Screw } from './rearParts'

const U = 1 / 3.4
const CARD_X = [2640.3, 2745.5, 2851.2]
const TOP = 515.3

/** Card printing reads upwards; y0 is the start (bottom), y1 the end. */
const V = ({ x, y0, y1, h, children }: { x: number; y0: number; y1: number; h: number; children: string }) => (
  <P x={x} y={(y0 + y1) / 2} h={h} w={y0 - y1} v c="pm7r-card-print">{children}</P>
)
const Maker = () => <path d={YAMAHA} fillRule="evenodd" className="pm7r-card-print" transform="translate(54 197) rotate(-90) scale(.3) translate(-231.2 -225.3)" />
const CardScrew = ({ x, y }: { x: number; y: number }) => <use href="#pm7r-silver-screw" transform={`translate(${x} ${y}) scale(3.6)`} opacity={0.4} />

const Plate = () => (
  <>
    <path d="M12 0H258Q270 0 270 12V895H100V985H12Q0 985 0 973V12Q0 0 12 0Z" fill="#050709" />
    <circle cx={134} cy={38} r={30} fill="#0b0d11" stroke="#14171d" strokeWidth={3} />
    <circle cx={44} cy={942} r={28} fill="#0a0c10" stroke="#1b1f27" strokeWidth={3} />
    <path d="M34 942H54M44 932V952" stroke="#262b35" strokeWidth={5} />
    {/* ejector */}
    <rect x={106} y={855} width={150} height={150} fill="#0f131a" />
    <path d="M118 940H128V1012H118ZM232 940H242V1012H232Z" fill="#69748a" />
    <rect x={106} y={862} width={150} height={74} fill="#1d222c" />
    <rect x={102} y={842} width={157} height={5} fill="#39404e" /><rect x={102} y={852} width={157} height={6} fill="#2a303b" />
    <rect x={128} y={820} width={103} height={23} fill="#a11a25" /><rect x={128} y={818} width={103} height={7} fill="#7e5a60" />
  </>
)

const Ether = ({ y, name, end }: { y: number; name: string; end: [number, number] }) => (
  <g>
    <circle cx={133} cy={y} r={84} fill="#08090c" stroke="#5c6472" strokeWidth={3.4} />
    <path d="M100 -46H150V-38H164V-22H176V22H164V38H150V46H100Z" transform={`translate(6 ${y})`} fill="#020303" />
    <path d={`M108 ${y - 40}V${y + 40}`} stroke="#23262c" strokeWidth={6} strokeDasharray="5 5" />
    {[-52, 52].map((d) => <path key={d} d={`M120 ${y + d + (d < 0 ? 8 : -8)}V${y + d}H146V${y + d + (d < 0 ? 8 : -8)}`} fill="none" stroke="#6e7788" strokeWidth={6} />)}
    <use href="#pm7r-latch" transform={`translate(28 ${y}) rotate(-90) scale(3.4)`} opacity={0.6} />
    <CardScrew x={233} y={y - 77} /><CardScrew x={34} y={y + 77} />
    <V x={252} y0={end[0]} y1={end[1]} h={19}>{name}</V>
  </g>
)

const Port = ({ y, name }: { y: number; name: string }) => (
  <>
    <V x={163} y0={y + 74} y1={y + 19} h={16}>LINK/</V>
    <V x={183} y0={y + 74} y1={y + 33} h={16}>ACT</V>
    <V x={183} y0={y + 7} y1={y - 13} h={16}>1G</V>
    <Led x={207} y={y} r={10} c="yellow" /><Led x={207} y={y + 43} r={10} c="green" />
    <V x={231} y0={name === 'PRIMARY' ? y + 63 : y + 77} y1={name === 'PRIMARY' ? y - 17 : y - 33} h={15}>{name}</V>
  </>
)

const Dante = () => (
  <g>
    <Plate /><Maker />
    <V x={27} y0={377} y1={215} h={18}>MODEL HY144-D</V>
    <V x={116} y0={195} y1={125} h={16}>ERROR</V><V x={116} y0={277} y1={221} h={16}>SYNC</V><V x={116} y0={377} y1={295} h={16}>SYSTEM</V>
    <Led x={86} y={157} r={10} c="red" /><Led x={86} y={244} r={10} c="yellow" /><Led x={86} y={335} r={10} c="green" />
    <path d="M138 118V383" stroke="#59616f" strokeWidth={3} />
    <Port y={153} name="SECONDARY" /><Port y={312} name="PRIMARY" />
    <V x={254} y0={188} y1={24} h={16}>MADE IN JAPAN</V>
    <Ether y={490} name="SECONDARY" end={[590, 447]} /><Ether y={705} name="PRIMARY" end={[767, 665]} />
    {/* Dante wordmark with its ring mark */}
    <g className="pm7r-card-print is-bright">
      <path d="M90 920H78A17 17 0 1 1 90 890V920M80 906V914" fill="none" stroke="#7c8697" strokeWidth={6} />
      <P x={75} y={842} h={26} w={78} v c="pm7r-card-print is-bright is-bold">Dante</P>
    </g>
  </g>
)

const Fibre = ({ y }: { y: number }) => (
  <g fill="none" stroke="#12151b">
    <rect x={48} y={y - 88} width={196} height={182} rx={22} fill="#080a0d" stroke="none" />
    <circle cx={128} cy={y} r={78} fill="#0a0c10" strokeWidth={9} /><circle cx={128} cy={y} r={58} strokeWidth={4} />
    <path d={`M92 ${y - 34}H146V${y - 8}H92ZM92 ${y + 8}H120V${y + 34}H92ZM132 ${y + 12}H150V${y + 34}H132Z`} fill="#14171d" strokeWidth={3} />
    {[-36, -14, 10, 32].map((d) => <circle key={d} cx={184} cy={y + d} r={6} strokeWidth={3} />)}
  </g>
)

const TwinLane = () => (
  <g>
    <Plate /><Maker />
    <V x={75} y0={195} y1={20} h={18}>MODEL HY256-TL</V>
    <V x={252} y0={188} y1={25} h={16}>MADE IN JAPAN</V>
    <Fibre y={313} /><Fibre y={680} />
    <CardScrew x={230} y={238} /><CardScrew x={38} y={383} /><CardScrew x={230} y={600} /><CardScrew x={38} y={746} />
    <V x={17} y0={451} y1={425} h={20}>IN</V><V x={17} y0={565} y1={508} h={20}>OUT</V>
    {([[61, 'ERR', 60], [109, 'LINK', 62], [156, 'TX', 34], [204, 'RX', 36]] as const).map(([x, t, w]) => (
      <g key={t}>
        <Led x={x} y={436} r={11} c={t === 'ERR' ? 'red' : 'green'} /><Led x={x} y={548} r={11} c={t === 'ERR' ? 'red' : 'green'} />
        <V x={x} y0={495 + w / 2} y1={495 - w / 2} h={20}>{t}</V>
      </g>
    ))}
    <path d="M46 876V838L66 872V832M46 838V852M66 872V858" fill="none" stroke="#7c8697" strokeWidth={6} />
    <P x={80} y={853} h={14} w={127} v c="pm7r-card-print is-bright is-bold">TWINLANe</P>
  </g>
)

export const RearCards = () => (
  <g>
    <path d="M2585 482H2969V490H2585Z" fill="#2d3441" />
    <rect x={2588} y={486.5} width={378} height={358.5} fill="url(#pm7r-cage)" />
    <path d="M2587.4 487V845M2966.6 487V845" stroke="#1a1f29" strokeWidth={1.6} />
    <path d="M2587 845.6H2967" stroke="#5a657780" strokeWidth={1} />
    {[[2645.9, 496.5], [2783.5, 496.5], [2924, 496.5], [2600.6, 517.6], [2600.6, 731], [2952, 589.4], [2952, 803], [2639.7, 824.7], [2746, 824.7], [2851, 824.7]].map(([x, y]) => <g key={`${x}${y}`} opacity={0.75}><Screw x={x} y={y} r={7} /></g>)}
    {/* the cage: blanking strip at the left, rails between the cards with their rivets */}
    <rect x={2614} y={508.8} width={324.6} height={304.4} fill="#363e4c" />
    <path d="M2614 509.6H2938.6" stroke="#4c5667" strokeWidth={1.6} /><path d="M2614 812.6H2938.6" stroke="#69758a" strokeWidth={1.4} />
    <rect x={2616} y={513.4} width={18} height={293} fill="#3d4655" /><path d="M2634.8 513V808" stroke="#161b24" strokeWidth={1.6} />
    {CARD_X.map((x) => <rect key={x} x={x - 1.6} y={540} width={84.6} height={238} fill="#0a0d12" />)}
    {[2732.4, 2837.8].map((x) => (
      <g key={x}>
        <rect x={x - 7.6} y={513} width={15} height={296} fill="#434c5b" />
        {[526.5, 792.4].map((y) => <circle key={y} cx={x} cy={y} r={8.8} fill="#4d5768" stroke="#566174" strokeWidth={1} />)}
      </g>
    ))}
    {CARD_X.map((x, i) => <g key={x} transform={`translate(${x} ${TOP}) scale(${U})`}>{i < 2 ? <Dante /> : <TwinLane />}</g>)}
    {/* the cards sit deep in the cage, in its shade */}
    <rect x={2589} y={487} width={376} height={357} fill="#04060a" fillOpacity={0.2} />
  </g>
)
