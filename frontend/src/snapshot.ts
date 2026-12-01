import { domToBlob } from "modern-screenshot";

export type ShareResult = "shared" | "cancelled" | "copied" | "downloaded";

/** Alle geteilten Bilder im gleichen Hochformat 9:16; längere Inhalte werden nicht abgeschnitten. */
const PORTRAIT = 16 / 9;

/** Bereich als PNG-Datei rendern. Vorab aufrufen: Safari erlaubt Teilen nur direkt im Klick. */
export async function renderImage(node: HTMLElement, filename: string): Promise<File> {
  const width = node.offsetWidth;
  const height = Math.max(node.offsetHeight, Math.round(width * PORTRAIT));
  const blob = await domToBlob(node, {
    scale: 3,
    width,
    height,
    backgroundColor: "#0D0E10",
    type: "image/png",
    style: { minHeight: `${height}px` },
  });
  return new File([blob], filename, { type: "image/png" });
}

/**
 * Teilen-Menü öffnen (Telegram, WhatsApp, Kopieren …).
 * Ohne Teilen-Funktion (z. B. Desktop-Chrome): in die Zwischenablage, sonst Download.
 */
export async function shareImage(file: File): Promise<ShareResult> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
      throw err;
    }
  }
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("kein Clipboard");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
    return "copied";
  } catch {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
    return "downloaded";
  }
}
