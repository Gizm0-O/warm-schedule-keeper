import { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getCroppedBlob } from "@/lib/cropImage";

interface Props {
  src: string;
  open: boolean;
  onClose: () => void;
  onCropped: (blob: Blob) => void | Promise<void>;
  aspect?: number;
  cropShape?: "round" | "rect";
  /** longest output side in px */
  outputSize?: number;
}

// Canvas conversion is shared with regression tests in cropImage.

export default function AvatarCropDialog({ src, open, onClose, onCropped, aspect = 1, cropShape = "round", outputSize = 1024 }: Props) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const cropperRef = useRef<Cropper>(null);

  useEffect(() => {
    setArea(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  }, [src, open]);

  const onComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    let objectUrl: string | undefined;
    try {
      const outW = aspect >= 1 ? outputSize : Math.round(outputSize * aspect);
      const outH = aspect >= 1 ? Math.round(outputSize / aspect) : outputSize;
      const pixels = cropperRef.current?.getCropData()?.croppedAreaPixels ?? area;
      let blob: Blob;
      try {
        blob = await getCroppedBlob(src, pixels, outW, outH);
      } catch (error) {
        if (!/^https?:\/\//i.test(src)) throw error;
        const { data, error: fetchError } = await supabase.functions.invoke("fetch-og-image", { body: { url: src, mode: "image" } });
        if (fetchError || !(data instanceof Blob) || !data.size) throw fetchError ?? new Error("Obrázek se nepodařilo stáhnout");
        objectUrl = URL.createObjectURL(data);
        blob = await getCroppedBlob(objectUrl, pixels, outW, outH);
      }
      await onCropped(blob);
      onClose();
    } catch {
      toast.error("Výřez se nepodařilo uložit");
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !savingRef.current && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Vyber výřez fotky</DialogTitle>
        </DialogHeader>
        <div className="relative w-full h-80 bg-muted rounded-lg overflow-hidden">
          <Cropper
            ref={cropperRef}
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            cropShape={cropShape}
            showGrid={false}
            minZoom={1}
            maxZoom={4}
            restrictPosition
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onComplete}
            onCropAreaChange={onComplete}
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm text-muted-foreground">Přiblížení</label>
          <Slider value={[zoom]} min={1} max={4} step={0.01} onValueChange={(v) => setZoom(v[0])} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Zrušit</Button>
          <Button onClick={save} disabled={saving} aria-busy={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Použít
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
