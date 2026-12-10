// Saklama için JSON'u gzip ile sıkıştırır (tarayıcının kendi CompressionStream'i).
// CL5 kaydı ~800 KB metin; sıkıştırınca ~25-30 KB. Hesaba ve tarayıcıya bu kısa metin yazılır.

const PREFIX = 'gz1:'

export const isPacked = (v: unknown): v is string => typeof v === 'string' && v.startsWith(PREFIX)

async function through(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const src = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(bytes); c.close() } })
  const out = src.pipeThrough(stream as unknown as TransformStream<Uint8Array, Uint8Array>)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))

export async function packJson(value: unknown): Promise<string> {
  const gz = await through(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'))
  return PREFIX + toBase64(gz)
}

/** Okunamayan (bozuk) kayıt: undefined. */
export async function unpackJson(packed: string): Promise<unknown> {
  try {
    const raw = await through(fromBase64(packed.slice(PREFIX.length)), new DecompressionStream('gzip'))
    return JSON.parse(new TextDecoder().decode(raw))
  } catch {
    return undefined
  }
}
