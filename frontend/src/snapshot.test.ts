import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("modern-screenshot", () => ({ domToBlob: vi.fn(async () => new Blob(["png"], { type: "image/png" })) }));

import { copyNodeAsImage } from "./snapshot";

const node = {} as HTMLElement;

describe("copyNodeAsImage", () => {
  let click: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    click = vi.fn();
    vi.stubGlobal("document", { createElement: () => ({ click }) });
    vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: vi.fn() });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("copies to the clipboard", async () => {
    const write = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { clipboard: { write } });
    vi.stubGlobal("ClipboardItem", class {
      constructor(public items: Record<string, unknown>) {}
    });
    expect(await copyNodeAsImage(node, "a.png")).toBe("copied");
    expect(write).toHaveBeenCalledOnce();
  });

  it("falls back to the share sheet", async () => {
    const share = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });
    expect(await copyNodeAsImage(node, "a.png")).toBe("shared");
    expect(share).toHaveBeenCalledOnce();
  });

  it("downloads as last resort", async () => {
    vi.stubGlobal("navigator", { clipboard: { write: vi.fn(async () => Promise.reject(new Error("denied"))) } });
    vi.stubGlobal("ClipboardItem", function ClipboardItem() {});
    expect(await copyNodeAsImage(node, "a.png")).toBe("downloaded");
    expect(click).toHaveBeenCalledOnce();
  });
});
