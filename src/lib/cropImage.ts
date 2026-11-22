import type { Area } from "react-easy-crop";

export function centeredCrop(width: number, height: number, aspect: number): Area {
  const cropWidth = Math.min(width, height * aspect);
  const cropHeight = cropWidth / aspect;
  return { x: (width - cropWidth) / 2, y: (height - cropHeight) / 2, width: cropWidth, height: cropHeight };
}

export async function getCroppedBlob(src: string, area: Area | null, outW: number, outH: number): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Obrázek se nepodařilo načíst"));
    image.src = src;
  });
  const pixels = area ?? centeredCrop(img.naturalWidth, img.naturalHeight, outW / outH);
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Výřez není dostupný");
  ctx.drawImage(img, pixels.x, pixels.y, pixels.width, pixels.height, 0, 0, outW, outH);
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Výřez je prázdný")), "image/jpeg", 0.9);
    } catch (error) { reject(error); }
  });
}