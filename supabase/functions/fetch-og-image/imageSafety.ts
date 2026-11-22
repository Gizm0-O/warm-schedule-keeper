export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function isBlockedAddress(address: string): boolean {
  // Only global unicast IPv6; reject local, mapped IPv4 and transition ranges.
  if (address.includes(":")) return !/^[23][0-9a-f]{3}:/i.test(address) || /^200[12]:/i.test(address);
  return isBlockedHost(address);
}

export function isBlockedHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h.includes(":")) return true;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(h)) return false;
  const parts = h.split(".").map(Number);
  if (parts.some(n => n < 0 || n > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) || (a === 100 && b >= 64 && b <= 127) ||
    (a === 198 && (b === 18 || b === 19));
}

export async function readImage(response: Response): Promise<Uint8Array> {
  if (!response.ok || !response.headers.get("content-type")?.toLowerCase().startsWith("image/")) throw new Error("Zdroj nevrátil obrázek");
  if (Number(response.headers.get("content-length")) > MAX_IMAGE_BYTES) throw new Error("Obrázek je větší než 10 MB");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Obrázek je prázdný");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) throw new Error("Obrázek je větší než 10 MB");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  if (!size) throw new Error("Obrázek je prázdný");
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}