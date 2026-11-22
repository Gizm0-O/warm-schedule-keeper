import { afterEach, describe, expect, it, vi } from "vitest";
import { centeredCrop, getCroppedBlob } from "@/lib/cropImage";
import { isBlockedHost, MAX_IMAGE_BYTES, readImage } from "../../supabase/functions/fetch-og-image/imageSafety";

afterEach(() => vi.restoreAllMocks());

describe("bezpečný výřez", () => {
  it("bez area použije celý vystředěný viditelný výřez", () => {
    expect(centeredCrop(1600, 1200, 16 / 9)).toEqual({ x: 0, y: 150, width: 1600, height: 900 });
    expect(centeredCrop(1600, 1200, 1)).toEqual({ x: 200, y: 0, width: 1200, height: 1200 });
  });
  it("null z toBlob znamená chybu místo tichého úspěchu", async () => {
    vi.stubGlobal("Image", class { naturalWidth = 1600; naturalHeight = 1200; onload?: () => void; set src(_: string) { queueMicrotask(() => this.onload?.()); } });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(callback => callback(null));
    await expect(getCroppedBlob("blob:test", null, 1600, 900)).rejects.toThrow();
    vi.unstubAllGlobals();
  });
  it("zašpiněný canvas odmítne výřez a umožní náhradní načtení", async () => {
    vi.stubGlobal("Image", class { naturalWidth = 1600; naturalHeight = 1200; onload?: () => void; set src(_: string) { queueMicrotask(() => this.onload?.()); } });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(() => { throw new DOMException("tainted", "SecurityError"); });
    await expect(getCroppedBlob("https://example.com/a.jpg", null, 1600, 900)).rejects.toThrow("tainted");
    vi.unstubAllGlobals();
  });
});

describe("serverové obrázky", () => {
  it("blokuje interní adresy", () => {
    for (const host of ["localhost", "127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "172.16.0.1", "100.64.0.1", "[::1]"]) expect(isBlockedHost(host)).toBe(true);
    expect(isBlockedHost("93.184.216.34")).toBe(false);
  });
  it("povoluje pouze image/*", async () => {
    await expect(readImage(new Response("html", { headers: { "content-type": "text/html" } }))).rejects.toThrow();
    expect(await readImage(new Response(new Uint8Array([1, 2]), { headers: { "content-type": "image/png" } }))).toEqual(new Uint8Array([1, 2]));
  });
  it("dodržuje limit 10 MB i bez content-length", async () => {
    expect(MAX_IMAGE_BYTES).toBe(10 * 1024 * 1024);
    await expect(readImage(new Response(new Uint8Array(MAX_IMAGE_BYTES + 1), { headers: { "content-type": "image/jpeg" } }))).rejects.toThrow("10 MB");
  });
});