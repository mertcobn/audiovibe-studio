// Processor and device pictures: PREMIUM RACK MOUNTER and the mounted rack (RM p145), the Dante
// device lists (I/O DEVICE RM p154, DANTE SETUP DEVICE MOUNT / REMOTE HA ASSIGN RM p232-235) and
// the front panel on the AMP and WIRELESS pages (RM p159-160). Also checks that the pictures do not
// stretch the list rows.
import { start } from './lib.mjs'
const t = await start()
const { pg, ts, check, fa, finish } = t
const tab = (l) => ts.locator('.mt-tab', { hasText: l }).first().click()
const box = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height } })

// PREMIUM RACK MOUNTER: a picture per processor
await fa('RACK').click(); await tab('PREMIUM')
await ts.locator('.vr-mount').nth(0).click()
const pics = await ts.locator('.vrm-proc svg.vrm-proc-icon').evaluateAll((s) => s.map((e) => e.getAttribute('aria-label')))
check('mounter: 7 processor pictures', pics.join() === 'Portico5033,Portico5043,U76,Opt-2A,EQ-1A,Dynamic EQ,Buss Comp 369', pics.join())
check('mounter: no text placeholder left', (await ts.locator('div.vrm-proc-icon').count()) === 0)
const pb = await box(ts.locator('.vrm-proc-icon').first())
check('mounter: picture about 64x38', Math.abs(pb.w / pb.h - 64 / 38) < 0.1, JSON.stringify(pb))
await ts.locator('.vr-mounter .vrm-proc', { hasText: 'U76' }).locator('button', { hasText: 'DUAL' }).click()
await ts.locator('.vrm-actions button', { hasText: 'OK' }).click()
check('rack: mounted U76 shows its picture', (await ts.locator('.vr-unit svg.vr-pr-icon').first().getAttribute('aria-label')) === 'U76')

// Dante devices: mount one of each family
await pg.locator('button', { hasText: /^SETUP$/ }).first().click()
await ts.locator('.setup-btn', { hasText: 'DANTE' }).click()
await ts.locator('.win-tab', { hasText: 'DEVICE MOUNT' }).click()
const rowH = await box(ts.locator('.ds-devbtn').nth(1))
/** DEVICE SELECT's list is a drum (RM p231): clicking an item centres it, so walk down, then up, until the model shows. */
const pickDevice = async (model) => {
  const item = () => ts.locator('.ds-item', { hasText: new RegExp('^' + model + '$') })
  for (let k = 0; k < 60 && !(await item().count()); k++) await ts.locator('.ds-item:not(.empty)').nth(k < 30 ? -1 : 0).click()
  await item().click()
}
for (const [slot, model] of [[1, 'Rio1608-D'], [3, 'Ri8-D'], [4, 'XMV4280-D'], [5, 'ULXD4Q'], [6, 'CL5']]) {
  await ts.locator('.ds-devbtn').nth(slot).click()
  await ts.locator('.ds-modes .mg-btn', { hasText: 'SUPPORTED' }).click()
  await pickDevice(model)
  await ts.locator('.ds-sel button', { hasText: /^OK$/ }).click()
}
await ts.locator('.ds-devbtn').nth(2).click()
await ts.locator('.ds-modes .mg-btn', { hasText: 'DVS' }).click()
await ts.locator('.ds-sel button', { hasText: /^OK$/ }).click()
const dsPics = await ts.locator('.ds-dev svg.dev-thumb-pic').evaluateAll((s) => s.map((e) => e.getAttribute('aria-label')))
check('DEVICE MOUNT: a picture per device', dsPics.join() === 'Rio3224-D,Rio1608-D,DVS,Ri8-D,XMV4280-D,ULXD4Q,CL5', dsPics.join())
const rowH2 = await box(ts.locator('.ds-devbtn').nth(1))
check('DEVICE MOUNT: rows keep their height', Math.abs(rowH2.h - rowH.h) < 0.5, `${rowH.h} → ${rowH2.h}`)
check('DEVICE MOUNT: #2 VIRTUAL, #1 not', (await ts.locator('.ds-dev').nth(1).locator('.dev-virtual').count()) === 1 && (await ts.locator('.ds-dev').nth(0).locator('.dev-virtual').count()) === 0)
check('DEVICE MOUNT: model line', (await ts.locator('.ds-dev').nth(1).textContent()).replace(/\s+/g, ' ').includes('(Rio1608-D16in/8out)'), await ts.locator('.ds-dev').nth(1).textContent())
await ts.locator('.win-tab', { hasText: 'REMOTE HA' }).click()
check('REMOTE HA ASSIGN: Rio picture', (await ts.locator('.ds-dev svg.dev-thumb-pic').first().getAttribute('aria-label')) === 'Rio3224-D')
await ts.locator('.ds-win > .win-title .win-close').click()

// I/O DEVICE DANTE PATCH list
await pg.locator('button', { hasText: /^I\/O/ }).first().click()
const ioPics = await ts.locator('.io-dev svg.dev-thumb-pic').evaluateAll((s) => s.map((e) => e.getAttribute('aria-label')))
check('I/O DEVICE: a picture per device', ioPics.length === 7 && ioPics[0] === 'Rio3224-D', ioPics.join())
const slot = await box(ts.locator('.io-slot').nth(0)); const empty = await box(ts.locator('.io-slot').nth(11))
check('I/O DEVICE: rows with a picture as high as empty rows', Math.abs(slot.h - empty.h) < 0.5, `${slot.h} vs ${empty.h}`)
check('I/O DEVICE: label Y001', (await ts.locator('.io-dev .dev-label').first().textContent()) === 'Y001')

// AMP and WIRELESS: front panel, pressing it still opens OUTPUT PATCH
await ts.locator('.io-tab', { hasText: 'AMP' }).click()
check('AMP: XMV front panel', (await ts.locator('.io-kindpic svg').getAttribute('aria-label')) === 'XMV4280-D')
await ts.locator('.io-kindpic').click()
check('AMP: picture opens OUTPUT PATCH', (await ts.locator('.window .win-title').first().textContent()).includes('[OUTPUT PATCH]'))
await ts.locator('.win-close').first().click()
await ts.locator('.io-tab', { hasText: 'WIRELESS' }).click()
check('WIRELESS: ULXD front panel', (await ts.locator('.io-kindpic svg').getAttribute('aria-label')) === 'ULXD4Q')

// Function Access Area icons (RM p145): SENDS ON FADER, I/O DEVICE, RACK, MONITOR; buttons keep their size
const faIcons = await pg.locator('.faa .fa-btn').evaluateAll((bs) => bs.filter((b) => b.querySelector('svg.fa-icon')).map((b) => b.textContent.replace(/[\s▼]+/g, ' ').trim()))
check('FA: icons on SENDS ON FADER, I/O DEVICE, RACK, MONITOR', faIcons.join() === 'SENDSON FADER,I/ODEVICE,RACK,MONITOR', faIcons.join())
const faSizes = await pg.locator('.faa .fa-btn').evaluateAll((bs) => bs.map((b) => ({ t: b.textContent.trim().slice(0, 4), h: b.getBoundingClientRect().height, fits: b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1 })))
const chJob = faSizes.find((x) => x.t.startsWith('CH'))
check('FA: icon buttons as high as CH JOB, nothing overflows', faSizes.filter((x) => /I\/O|RACK|MONI/.test(x.t)).every((x) => Math.abs(x.h - chJob.h) < 0.5) && faSizes.every((x) => x.fits), JSON.stringify(faSizes))

await finish()
