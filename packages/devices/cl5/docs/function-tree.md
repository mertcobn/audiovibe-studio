# Function Tree kontrolü (RM s.4-5)

1. adımın bitti ölçütü (plan §9): Function Tree'deki her ekranın var olması. 7. oturum sonunda yapılan karşılaştırma.

Durum: ✅ var · ❌ yok · ⚠️ var ama eksiği var (ayrıntı handoff §11'de)

## Main ve CHANNEL PARAMETER

| Satır | RM | Durum | Kod |
|---|---|---|---|
| SELECTED CHANNEL | 6 | ✅ | `SelectedChannelView.tsx` |
| OVERVIEW | 13 | ✅ | `Overview.tsx` |
| FUNCTION ACCESS AREA | OM 18 | ✅ | `FunctionAccessArea.tsx` |
| PATCH/NAME | 18, 28, 50 | ✅ | `PatchNameWindow.tsx` |
| GAIN/PATCH 1ch, 8ch, CH1-48, CH49-72/ST IN, OUTPUT | 29-32 | ✅ | `GainPatchWindow.tsx` |
| INPUT DELAY 8ch, CH1-48, CH49-72/ST IN, DELAY SCALE | 40-42 | ✅ | `InputDelayWindow.tsx`, `DelayScale.tsx` |
| INSERT/DIRECT OUT 1ch, 8ch | 21-24 | ✅ | `InsertWindow.tsx` |
| HPF/EQ 1ch, 8ch, CH1-48, CH49-72/ST IN, OUTPUT | 58-60 | ✅ (ses işlemez) | `EqWindow.tsx` |
| DYNAMICS 1ch, KEY IN SOURCE SELECT, 8ch, CH1-48, CH49-72/ST IN, OUTPUT | 61-64 | ✅ (ses işlemez) | `DynamicsWindow.tsx` |
| MIX SEND/MATRIX SEND | 38 | ✅ | `SendWindow.tsx` |
| TO STEREO/MONO 8ch, CH1-48, CH49-72/ST IN, OUTPUT | 51-52 | ✅ | `ToStereoWindow.tsx` |
| SURROUND (surround pan, SURROUND PAN 1ch, CH1-48, CH49-72/ST IN) | 44-46 | ✅ (7. oturum, kontrolden sonra yapıldı) | `SurroundParts.tsx`, `surroundPan.ts` |

## LIBRARY

| Satır | RM | Durum |
|---|---|---|
| CHANNEL LIBRARY | 48 | ✅ |
| EQ LIBRARY, DYNAMICS LIBRARY | 64 | ✅ |
| GEQ/PEQ LIBRARY | 153 | ✅ |
| EFFECT LIBRARY | 153 | ✅ |
| Portico5033/5043/U76/Opt-2A/EQ-1A/DynamicEQ LIBRARY | 153 | ✅ |
| DANTE INPUT PATCH LIBRARY | 155 | ✅ |

## RACK

| Satır | RM | Durum |
|---|---|---|
| VIRTUAL RACK, RACK MOUNTER | 125, 128 | ✅ |
| GEQ EDIT, RACK LINK | 129 | ✅ |
| EFFECT RACK, EFFECT EDIT, EFFECT TYPE | 139 | ✅ |
| PREMIUM RACK, PREMIUM RACK MOUNTER, PREMIUM RACK EDIT | 144-146 | ✅ |
| AUTOMIXER | 135 | ✅ |
| PARAMETRIC EQ | 132 | ✅ |

## I/O DEVICE

| Satır | RM | Durum |
|---|---|---|
| DANTE PATCH, DANTE INPUT PATCH, OUTPUT PATCH | 154-156 | ✅ |
| I/O (Rio) | 156 | ✅ |
| AMP, WIRELESS | 159-160 | ✅ |
| EXTERNAL HA, RACK, EDIT, PORT SELECT | 162-163 | ✅ |

## MONITOR ve METER

| Satır | RM | Durum |
|---|---|---|
| MONITOR, CUE, MONITOR, OSCILLATOR, TALKBACK | 103-117 | ✅ (ses 5. adımda) |
| INPUT METER, OUTPUT METER | 119 | ✅ (çıkış metreleri 2. adımda) |

## SETUP

| Satır | RM | Durum |
|---|---|---|
| USER SETUP: PREFERENCE, USER DEFINED KEYS/KNOBS (+ listeler), ASSIGNABLE ENCODER, CUSTOM FADER BANK/MASTER FADER, FADER ASSIGN SELECT | 186-209 | ✅ |
| USER LEVEL / CREATE USER KEY, CREATE KEY, SAVE KEY, LOGIN | 189-193 | ✅ |
| SAVE/LOAD | 211 | ✅ (JSON dosyası) |
| WORD CLOCK/SLOT SETUP | 218 | ✅ |
| CASCADE IN/OUT PATCH | 221-222 | ✅ |
| OUTPUT PORT | 56 | ✅ |
| MIDI/GPI: MIDI SETUP, PROGRAM CHANGE, CONTROL CHANGE, GPI, FADER START | 165-171, 237-241 | ✅ |
| BUS SETUP | 223 | ✅ |
| CONSOLE LOCK | 210 | ✅ |
| DATE/TIME, NETWORK | 225-226 | ✅ |
| DANTE SETUP | 226 | ✅ |

## SCENE, RECORDER, CH JOB

| Satır | RM | Durum |
|---|---|---|
| SCENE LIST, GLOBAL PASTE, Fade time, SONG SELECT, FOCUS RECALL | 88-100 | ✅ |
| RECORDER USB, NUENDO LIVE | 173, 182 | ✅ (cihaz yok) |
| CH LINK MODE, DCA/MUTE GROUP ASSIGN, RECALL SAFE MODE, CH COPY/MOVE/DEFAULT MODE | 66-84 | ✅ |

## PATCH ve Others

| Satır | RM | Durum |
|---|---|---|
| PORT SELECT, CH SELECT | 20-25, 106-174, 209, 222 | ✅ |
| CONFIRMATION | 196 | ✅ |
| SOFT KEYBOARD | OM 21 | ✅ |
| LOGIN | 191 | ✅ |
| HELP (ağaçta yok, RM 243) | 243 | ✅ (yardım dosyası yok) |

## Startup Menu

| Satır | RM | Durum |
|---|---|---|
| MODE SELECT, INITIALIZE ALL / CURRENT MEMORIES, TOUCH SCREEN CALIBRATION, INPUT/OUTPUT/SLOT PORT TRIM, FADER CALIBRATION, LED COLOR CALIBRATION | 245-248 | Kapsam dışı (handoff karar 23; 7. oturumda Mert yeniden onayladı). Sayfayı yenilemek fabrika durumuna döndürür. |

## Sonuç

- Kontrolde eksik çıkan SURROUND kanal parametreleri (RM s.44-46) aynı oturumda yapıldı.
- Startup Menu (RM s.245-248) kapsam dışı (karar 23).
- Function Tree'nin bütün satırları var. 1. adımın bitti ölçütü karşılandı; Mert'in onayı bekleniyor.
