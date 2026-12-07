"use client";
/** Shrinks a photo in the browser and stores it (same storage as listing photos). Returns its URL or null. */
export async function uploadPhoto(file: File, max = 1600): Promise<string | null> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.82));
    const r = await fetch("/api/sell/photo", { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob });
    const d = await r.json();
    return r.ok ? (d.url as string) : null;
  } catch { return null; }
}
