import { domToBlob } from "modern-screenshot";

export type SnapshotResult = "copied" | "shared" | "downloaded";

/**
 * Bereich als PNG in die Zwischenablage legen.
 * Safari braucht das ClipboardItem noch im selben Klick, deshalb wird das Blob als Promise übergeben.
 * Geht das nicht, Teilen-Menü (iPhone) oder Download als Ersatz.
 */
export async function copyNodeAsImage(node: HTMLElement, filename: string): Promise<SnapshotResult> {
  const blob = domToBlob(node, { scale: 3, backgroundColor: "#0D0E10", type: "image/png" });
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("kein Clipboard");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    const file = new File([await blob], filename, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return "shared";
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    return "downloaded";
  }
}
