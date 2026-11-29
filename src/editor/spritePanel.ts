import { nearestPaletteIndex } from "../core/sprite/rgba";
import { BEAST2D16_LIST, Beast2D16 } from "../core/ui/palette";
import { el, pressable } from "./sfx/buildDom";
import { syncSfxBoardMetrics } from "./sfx/syncSfxBoardMetrics";
import { PRESET_SPRITE_W } from "./sfx/presetSprites";
import { docToPngBase64, paintSpritePreview } from "./sprite/spriteExport";
import {
  SPRITE_GRID_SIZES,
  applyPointer,
  cellsFromImageData,
  clampZoom,
  createSpriteDoc,
  createUndoStack,
  popUndo,
  pushUndo,
  resizeSpriteDoc,
  spriteGridSizeFromImage,
  toolFromKey,
  type SpriteGridSize,
  type SpriteTool,
} from "./sprite/spriteModel";

const SPRITE_ASSET_URL = "/__beast2d/cart-sprite";
const STORAGE_KEY = "beast2d-sprite-draft";

export type SpriteDisk = {
  machine: HTMLElement;
  setLive: (on: boolean) => void;
  repaintChrome: () => void;
  handleKey: (event: KeyboardEvent) => boolean;
  savePng: () => Promise<string>;
  loadInitial: () => Promise<void>;
};

type ToolId = SpriteTool | "undo";

const TOOL_LABELS: Record<ToolId, string> = {
  pencil: "PEN",
  eraser: "ERS",
  bucket: "FILL",
  eyedropper: "DROP",
  undo: "UNDO",
};

export function mountSpriteDisk(): SpriteDisk {
  let doc = createSpriteDoc(16);
  let undo = createUndoStack();
  let hover: { x: number; y: number } | null = null;
  let painting = false;
  let strokePushed = false;

  const machine = document.createElement("section");
  machine.className = "beast2d-sfx beast2d-sprite";
  machine.setAttribute("aria-label", "Sprite editor");

  const tools = el("div", "beast2d-sprite-tools");
  const toolButtons = new Map<ToolId, HTMLButtonElement>();

  function makeToolButton(id: ToolId, title: string): HTMLButtonElement {
    const button = el(
      "button",
      "beast2d-sfx-btn beast2d-sprite-labeled-btn",
      TOOL_LABELS[id],
    ) as HTMLButtonElement;
    button.type = "button";
    button.title = title;
    pressable(button);
    toolButtons.set(id, button);
    tools.append(button);
    return button;
  }

  for (const tool of ["pencil", "eraser", "bucket", "eyedropper"] as const) {
    const btn = makeToolButton(tool, tool.toUpperCase());
    btn.addEventListener("click", () => setTool(tool));
  }
  const undoBtn = makeToolButton("undo", "Undo");
  undoBtn.addEventListener("click", () => doUndo());

  const zoomOut = el("button", "beast2d-sfx-btn beast2d-sprite-labeled-btn", "Z-") as HTMLButtonElement;
  zoomOut.type = "button";
  zoomOut.title = "Zoom out";
  pressable(zoomOut);
  const zoomIn = el("button", "beast2d-sfx-btn beast2d-sprite-labeled-btn", "Z+") as HTMLButtonElement;
  zoomIn.type = "button";
  zoomIn.title = "Zoom in";
  pressable(zoomIn);
  tools.append(zoomOut, zoomIn);

  const sizeButtons = new Map<SpriteGridSize, HTMLButtonElement>();
  for (const size of SPRITE_GRID_SIZES) {
    const button = el(
      "button",
      "beast2d-sfx-btn beast2d-sprite-labeled-btn",
      String(size),
    ) as HTMLButtonElement;
    button.type = "button";
    button.title = `${size}×${size} canvas`;
    pressable(button);
    button.addEventListener("click", () => setSize(size));
    sizeButtons.set(size, button);
    tools.append(button);
  }

  const importBtn = el("button", "beast2d-sfx-btn beast2d-sprite-labeled-btn", "IMPORT") as HTMLButtonElement;
  importBtn.type = "button";
  importBtn.title = "Import PNG";
  pressable(importBtn);
  tools.append(importBtn);

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/png";
  fileInput.hidden = true;
  machine.append(fileInput);

  const paletteRow = el("div", "beast2d-sprite-palette");
  const swatches = new Map<number, HTMLButtonElement>();
  for (let i = 0; i < BEAST2D16_LIST.length; i += 1) {
    const button = el("button", "beast2d-sprite-swatch") as HTMLButtonElement;
    button.type = "button";
    button.title = String(i);
    button.style.backgroundColor = `#${(BEAST2D16_LIST[i]! & 0xffffff).toString(16).padStart(6, "0")}`;
    button.addEventListener("click", () => {
      doc = { ...doc, color: i };
      paintUi();
    });
    swatches.set(i, button);
    paletteRow.append(button);
  }

  const stage = el("div", "beast2d-sprite-stage");
  const viewport = el("div", "beast2d-sprite-viewport");
  const canvas = el("canvas", "beast2d-sprite-canvas") as HTMLCanvasElement;
  viewport.append(canvas);
  stage.append(viewport);

  const coords = el("div", "beast2d-sprite-coords", "—");
  machine.append(tools, paletteRow, stage, coords);

  function syncMetrics(): void {
    syncSfxBoardMetrics(machine);
    const chrome =
      Number.parseInt(getComputedStyle(machine).getPropertyValue("--beast-scale"), 10) ||
      Number.parseInt(getComputedStyle(document.documentElement).getPropertyValue("--beast-scale"), 10) ||
      1;
    const keyWBase =
      Number.parseInt(getComputedStyle(machine).getPropertyValue("--sfx-key-w"), 10) || PRESET_SPRITE_W;
    const keyHBase =
      Number.parseInt(getComputedStyle(machine).getPropertyValue("--sfx-key-h"), 10) ||
      Math.round(keyWBase * (28 / 32));
    const gap =
      Number.parseFloat(getComputedStyle(machine).getPropertyValue("--sfx-gap").replace("px", "")) || 4 * chrome;
    const toolCount = tools.childElementCount;
    const toolsW = tools.clientWidth;
    const fitW =
      toolCount > 0 ? Math.floor((toolsW - Math.max(0, toolCount - 1) * gap) / toolCount) : keyWBase;
    const keyW = Math.max(chrome * 6, Math.min(keyWBase, fitW));
    const keyH = Math.max(chrome * 5, Math.round(keyHBase * (keyW / keyWBase)));
    const fontPx = Math.max(chrome * 5, Math.min(10 * chrome * (keyW / keyWBase), keyH * 0.45));
    machine.style.setProperty("--sprite-tool-font", `${fontPx}px`);
    const sizeTools = (btn: HTMLElement) => {
      btn.style.width = `${keyW}px`;
      btn.style.height = `${keyH}px`;
      btn.style.minWidth = `${keyW}px`;
      btn.style.minHeight = `${keyH}px`;
    };
    for (const btn of toolButtons.values()) sizeTools(btn);
    sizeTools(zoomIn);
    sizeTools(zoomOut);
    sizeTools(importBtn);
    for (const btn of sizeButtons.values()) sizeTools(btn);

    const swatchGap = Math.max(1, 2 * chrome);
    machine.style.setProperty("--sprite-swatch-gap", `${swatchGap}px`);
    const paletteW = paletteRow.clientWidth;
    const swatchCount = BEAST2D16_LIST.length;
    const rowFit =
      paletteW > 0
        ? Math.floor((paletteW - (swatchCount - 1) * swatchGap) / swatchCount) - 4 * chrome
        : keyWBase;
    const swatch = Math.max(8, Math.min(Math.round(keyWBase * 0.55), rowFit));
    machine.style.setProperty("--sprite-swatch-size", `${swatch}px`);
  }

  function persistDraft(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ size: doc.size, cells: [...doc.cells], color: doc.color, tool: doc.tool, zoom: doc.zoom }),
      );
    } catch {
      /* quota */
    }
  }

  function loadDraft(): boolean {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as {
        size?: SpriteGridSize;
        cells?: number[];
        color?: number;
        tool?: SpriteTool;
        zoom?: number;
      };
      if (!parsed.cells || !parsed.size) return false;
      if (!SPRITE_GRID_SIZES.includes(parsed.size)) return false;
      const cells = Int8Array.from(parsed.cells.map((n) => (n < 0 ? -1 : Math.min(15, Math.max(0, n)))));
      if (cells.length !== parsed.size * parsed.size) return false;
      doc = {
        size: parsed.size,
        cells,
        color: parsed.color ?? 4,
        tool: parsed.tool ?? "pencil",
        zoom: clampZoom(parsed.zoom ?? 8),
      };
      return true;
    } catch {
      return false;
    }
  }

  function setTool(tool: SpriteTool): void {
    doc = { ...doc, tool };
    paintUi();
  }

  function setSize(size: SpriteGridSize): void {
    if (size === doc.size) return;
    pushBeforeEdit();
    doc = resizeSpriteDoc(doc, size);
    undo = createUndoStack();
    paintUi();
    persistDraft();
  }

  function pushBeforeEdit(): void {
    undo = pushUndo(undo, doc.cells);
  }

  function doUndo(): void {
    const result = popUndo(undo, doc);
    if (!result) return;
    undo = result.stack;
    doc = result.doc;
    paintUi();
    persistDraft();
  }

  function cellFromEvent(event: PointerEvent): { x: number; y: number } | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const scale = doc.size > 0 ? rect.width / doc.size : 1;
    const x = Math.floor((event.clientX - rect.left) / scale);
    const y = Math.floor((event.clientY - rect.top) / scale);
    if (x < 0 || y < 0 || x >= doc.size || y >= doc.size) return null;
    return { x, y };
  }

  function applyAt(event: PointerEvent): void {
    const pos = cellFromEvent(event);
    if (!pos) return;
    hover = pos;
    if (doc.tool === "eyedropper") {
      doc = applyPointer(doc, pos.x, pos.y);
      paintUi();
      persistDraft();
      return;
    }
    if (doc.tool === "bucket") {
      if (!strokePushed) {
        pushBeforeEdit();
        strokePushed = true;
      }
      doc = applyPointer(doc, pos.x, pos.y);
    } else {
      if (!strokePushed) {
        pushBeforeEdit();
        strokePushed = true;
      }
      doc = applyPointer(doc, pos.x, pos.y);
    }
    paintUi();
    persistDraft();
  }

  function paintUi(): void {
    syncMetrics();
    paintSpritePreview(canvas, doc, doc.zoom, true);
    canvas.style.width = `${doc.size * doc.zoom}px`;
    canvas.style.height = `${doc.size * doc.zoom}px`;
    coords.textContent = hover ? `${hover.x},${hover.y}` : "—";
    for (const [id, btn] of toolButtons) {
      if (id === "undo") continue;
      btn.classList.toggle("is-selected", doc.tool === id);
    }
    for (const [i, btn] of swatches) {
      btn.classList.toggle("is-selected", doc.color === i);
      btn.style.boxShadow = doc.color === i ? `inset 0 0 0 3px #${(Beast2D16.Yellow & 0xffffff).toString(16).padStart(6, "0")}` : "";
    }
    for (const [size, btn] of sizeButtons) {
      btn.classList.toggle("is-selected", doc.size === size);
    }
  }

  zoomOut.addEventListener("click", () => {
    doc = { ...doc, zoom: clampZoom(doc.zoom - 1) };
    paintUi();
    persistDraft();
  });
  zoomIn.addEventListener("click", () => {
    doc = { ...doc, zoom: clampZoom(doc.zoom + 1) };
    paintUi();
    persistDraft();
  });

  importBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const off = document.createElement("canvas");
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const ctx = off.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, off.width, off.height);
      const size = spriteGridSizeFromImage(off.width, off.height) ?? doc.size;
      pushBeforeEdit();
      doc = resizeSpriteDoc(doc, size);
      doc = { ...doc, cells: cellsFromImageData(data, size, nearestPaletteIndex) };
      paintUi();
      persistDraft();
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    painting = true;
    strokePushed = false;
    canvas.setPointerCapture(event.pointerId);
    applyAt(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    const pos = cellFromEvent(event);
    hover = pos;
    if (!painting) {
      coords.textContent = pos ? `${pos.x},${pos.y}` : "—";
      return;
    }
    if (doc.tool === "bucket" || doc.tool === "eyedropper") return;
    applyAt(event);
  });
  const endStroke = () => {
    painting = false;
    strokePushed = false;
  };
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointerleave", () => {
    if (!painting) hover = null;
    endStroke();
  });
  canvas.addEventListener("pointercancel", endStroke);

  async function loadFromUrl(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return false;
      const blob = await res.blob();
      const obj = URL.createObjectURL(blob);
      const img = new Image();
      const ok = await new Promise<boolean>((resolve) => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = obj;
      });
      URL.revokeObjectURL(obj);
      if (!ok) return false;
      const off = document.createElement("canvas");
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const ctx = off.getContext("2d");
      if (!ctx) return false;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, off.width, off.height);
      const size = spriteGridSizeFromImage(off.width, off.height) ?? doc.size;
      doc = resizeSpriteDoc(doc, size);
      doc = { ...doc, cells: cellsFromImageData(data, size, nearestPaletteIndex) };
      paintUi();
      return true;
    } catch {
      return false;
    }
  }

  const layoutObserver = new ResizeObserver(() => paintUi());
  layoutObserver.observe(machine);
  if (machine.parentElement) layoutObserver.observe(machine.parentElement);

  return {
    machine,
    setLive() {
      /* static UI */
    },
    repaintChrome() {
      paintUi();
    },
    async savePng() {
      return docToPngBase64(doc);
    },
    async loadInitial() {
      if (loadDraft()) {
        paintUi();
        return;
      }
      if (await loadFromUrl(SPRITE_ASSET_URL)) {
        persistDraft();
        return;
      }
      paintUi();
    },
    handleKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return false;
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return false;
      const tool = toolFromKey(event.key);
      if (tool) {
        setTool(tool);
        return true;
      }
      if (event.key === "z" || event.key === "Z") {
        if (event.shiftKey) return false;
        doUndo();
        return true;
      }
      return false;
    },
  };
}