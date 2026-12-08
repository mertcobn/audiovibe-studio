/** Hangi CL5 şu an sekmede açık. CL5'in mağazası tek kopya: açık olanın güncel durumu konsoldadır, kayıtta değil. */
let live: { wsId: string; deviceId: string } | null = null

export const setLiveCl5 = (v: { wsId: string; deviceId: string } | null) => { live = v }
export const isLiveCl5 = (wsId: string, deviceId: string) => live?.wsId === wsId && live.deviceId === deviceId
