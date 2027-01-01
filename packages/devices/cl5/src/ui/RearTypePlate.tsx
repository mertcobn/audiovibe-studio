// The type plate on the CL5's rear, in the pixels of a 3.4 × enlargement of Yamaha's photo (RearPanel scales it back).
import type { ReactNode } from 'react'
import { YAMAHA } from './panel/logos'
import { P, Wave } from './rearParts'

const T = (p: { x: number; y: number; h?: number; w: number; c?: string; children: ReactNode }) => <P a="start" h={p.h ?? 15} x={p.x} y={p.y} w={p.w} c={p.c ?? 'rp-print'}>{p.children}</P>
const Frame = ({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) => <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={4} className="rp-frame" />
const CHINA: [string, number, ReactNode, number, boolean?][] = [
  ['制造商', 66, '雅马哈株式会社', 155, true], ['产品名称', 88, '数字调音台', 110, true], ['型号', 42, 'CL5', 49], ['电源', 42, <>100-240V <Wave />50/60Hz</>, 283],
  ['功率', 42, '170W', 66], ['原产地', 66, '日本制造', 86, true], ['产品技术标准', 132, 'GB8898', 102],
]

export const RearTypePlate = () => (
  <g>
    <path d="M94 66L1892 56Q1899 56 1899 63L1906 956Q1906 963 1899 963L99 974Q92 974 92 967L86 73Q86 66 94 66Z" fill="#1a1a1a" stroke="#0e0e0e" strokeWidth={2} />
    <path transform="translate(-25 52.4) scale(.418 .4435) translate(112 0)" d={YAMAHA} fillRule="evenodd" className="rp-print" />
    <T x={375} y={107} w={341}>DIGITAL MIXING CONSOLE</T><T x={375} y={134} w={152}>MODEL CL5</T>
    <T x={181} y={177} w={374}>100-240V <Wave />50/60Hz  170W</T><T x={181} y={210} h={18} w={351} c="rp-print is-light">YAMAHA CORPORATION</T><T x={181} y={240} w={207}>MADE IN JAPAN</T>

    <g className="rp-stroke"><path d="M1190 128H1236L1230 186H1197ZM1174 115L1250 197M1254 113L1176 196M1194 128Q1213 108 1234 128M1204 140V172M1213 140V172M1222 140V172" /><circle cx={1229} cy={187} r={5} /></g>
    <rect x={1181} y={212} width={67} height={17} className="rp-print" />
    <Frame x0={1422} y0={99} x1={1883} y1={235} /><T x={1431} y={120} w={82}>JAPAN</T>
    <circle cx={1460} cy={171} r={28} className="rp-stroke" /><P x={1450} y={163} h={15} c="rp-print is-bold">P</P><P x={1470} y={163} h={15} c="rp-print is-bold">S</P><P x={1460} y={185} h={15} c="rp-print is-bold">E</P>
    <T x={1502} y={169} h={18} w={283} c="rp-print is-light">YAMAHA CORPORATION</T><T x={1503} y={209} h={17} w={310}>100V <Wave />50/60Hz  170W</T>

    <Frame x0={645} y0={249} x1={920} y1={642} /><T x={655} y={270} w={240}>USA AND CANADA</T><T x={656} y={306} w={160}>110-240V <Wave /></T><T x={656} y={333} w={195}>50/60Hz  170W</T>
    <Frame x0={934} y0={247} x1={1412} y1={637} /><T x={943} y={269} w={80}>CHINA</T>
    {CHINA.map(([k, kw, v, w, cjk], i) => (
      <g key={k}><T x={945} y={301 + i * 27.4} h={14} w={kw} c="rp-cjk">{k}</T><P x={1091} y={301 + i * 27.4} h={13}>:</P><T x={1107} y={301 + i * 27.4} h={cjk ? 14 : 15} w={w} c={cjk ? 'rp-cjk' : undefined}>{v}</T></g>
    ))}
    <circle cx={1324} cy={453} r={33} fill="none" stroke="#dedcda" strokeWidth={9} /><path d="M1284 452L1291 434L1302 454ZM1364 452L1357 472L1346 452Z" className="rp-print" /><P x={1324} y={454} h={23} w={34} c="rp-print is-bold">10</P>
    <rect x={945} y={502} width={129} height={109} rx={3} className="rp-frame" /><rect x={945} y={502} width={129} height={50} className="rp-print" />
    <P x={1010} y={529} h={25} w={72} c="rp-cjk is-dark">警告</P><P x={1008} y={568} h={17} w={98} c="rp-cjk">电击危险</P><P x={1008} y={594} h={17} w={98} c="rp-cjk">请勿打开</P>
    <path d="M1102 560Q1112 508 1172 505M1258 526V511H1294" className="rp-stroke" />

    <T x={103} y={686} w={828} c="rp-print is-light">"Laite on liitettävä suojamaadoituskoskettimilla varustettuun pistorasiaan"</T>
    <T x={103} y={716} w={476} c="rp-print is-light">"Apparatet må tilkoples jordet stikkontakt"</T><T x={103} y={745} w={463} c="rp-print is-light">"Apparaten skall anslutas till jordat uttag"</T>
    <Frame x0={934} y0={648} x1={1885} y1={832} />
    <T x={962} y={695} w={860}>THIS DEVICE HAS NOT BEEN AUTHORIZED AS REQUIRED BY THE</T><T x={962} y={726} w={765}>RULES OF THE FEDERAL COMMUNICATIONS COMMISSION.</T>
    <T x={962} y={756} w={841}>THIS DEVICE IS NOT, AND MAY NOT BE, OFFERED FOR SALE OR</T><T x={962} y={788} w={870}>LEASE, OR SOLD OR LEASED, UNTIL AUTHORIZATION IS OBTAINED.</T>

    <path d="M239 779L316 909H165ZM794 775L870 905H718Z" className="rp-stroke" />
    <path d="M238 802H249L241 838L256 834L246 878H252L240 900L234 876H240L244 848L226 853ZM786 802Q794 794 802 802L798 868H790Z" className="rp-print" /><circle cx={794} cy={885} r={6.4} className="rp-print" />
    <rect x={338} y={776} width={358} height={132} className="rp-frame" /><rect x={338} y={776} width={358} height={62} className="rp-print" />
    <P x={517} y={808} h={27} w={172} c="rp-neg is-heavy">CAUTION</P><P x={517} y={859} h={19} w={311} c="rp-print is-bold">RISK OF ELECTRIC SHOCK</P><P x={519} y={888} h={19} w={166} c="rp-print is-bold">DO NOT OPEN</P>
    <T x={201} y={942} h={22} w={157} c="rp-print is-bold">ATTENTION</T><T x={376} y={938} h={17} w={456}>RISQUE DE CHOC ÉLECTRIQUE·NE PAS OUVRIR.</T>
  </g>
)
