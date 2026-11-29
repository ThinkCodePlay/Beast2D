import { el, pressable } from "./sfx/buildDom";
import { syncSfxBoardMetrics } from "./sfx/syncSfxBoardMetrics";
import { PRESET_SPRITE_W } from "./sfx/presetSprites";
import { paintMapPreview, paintSheetPreview } from "./map/mapPaint";
import {
  clampMapZoom,
  createMapDoc,
  fitMapZoom,
  fitSheetTileZoom,
  maxTileIndex,
  paintMapCell,
  parseMapFile,
  rectFillMap,
  serializeMapDoc,
  sheetSizeFromLoadedImage,
  tileGridDim,
  toolFromMapKey,
  MAP_COLS,
  MAP_ROWS,
  TILE_PX,
  type MapTool,
} from "./map/mapModel";
import type { SpriteGridSize } from "./sprite/spriteModel";

const SPRITE_ASSET_URL = "/__beast2d/cart-sprite";
const MAP_ASSET_URL = "/__beast2d/cart-map";
const STORAGE_KEY = "beast2d-map-draft";

export type MapDisk = {
  machine: HTMLElement;
  setLive: (on: boolean) => void;
  repaintChrome: () => void;
  handleKey: (event: KeyboardEvent) => boolean;
  saveJson: () => string;
  loadInitial: () => Promise<void>;
};

const TOOL_LABELS: Record<MapTool, string> = {
  pencil: "PEN",
  eraser: "ERS",
  rect: "RECT",
};

export function mountMapDisk(): MapDisk {
  let doc = createMapDoc();
  let hover: { x: number; y: number } | null = null;
  let painting = false;
  let rectAnchor: { x: number; y: number } | null = null;
  let rectCellsSnapshot: Uint16Array | null = null;
  let sheetImage: HTMLImageElement | null = null;
  let sheetSize: SpriteGridSize | null = null;
  let maxFitZoom = 1;
  let sheetTileZoom = 1;
  let userAdjustedZoom = false;

  const machine = document.createElement("section");
  machine.className = "beast2d-sfx beast2d-map";
  machine.setAttribute("aria-label", "Map editor");

  const tools = el("div", "beast2d-map-tools");
  const toolButtons = new Map<MapTool, HTMLButtonElement>();

  function makeToolButton(tool: MapTool, title: string): HTMLButtonElement {
    const button = el(
      "button",
      "beast2d-sfx-btn beast2d-map-labeled-btn",
      TOOL_LABELS[tool],
    ) as HTMLButtonElement;
    button.type = "button";
    button.title = title;
    pressable(button);
    toolButtons.set(tool, button);
    tools.append(button);
    button.addEventListener("click", () => setTool(tool));
    return button;
  }

  makeToolButton("pencil", "Pencil");
  makeToolButton("eraser", "Eraser");
  makeToolButton("rect", "Rectangle fill");

  const zoomOut = el("button", "beast2d-sfx-btn beast2d-map-labeled-btn", "Z-") as HTMLButtonElement;
  zoomOut.type = "button";
  zoomOut.title = "Zoom out";
  pressable(zoomOut);
  const zoomIn = el("button", "beast2d-sfx-btn beast2d-map-labeled-btn", "Z+") as HTMLButtonElement;
  zoomIn.type = "button";
  zoomIn.title = "Zoom in";
  pressable(zoomIn);
  tools.append(zoomOut, zoomIn);

  const sheetStage = el("div", "beast2d-map-sheet-stage");
  const sheetViewport = el("div", "beast2d-map-sheet-viewport");
  const sheetCanvas = el("canvas", "beast2d-map-sheet-canvas") as HTMLCanvasElement;
  sheetViewport.append(sheetCanvas);
  sheetStage.append(sheetViewport);

  const mapStage = el("div", "beast2d-map-stage");
  const mapViewport = el("div", "beast2d-map-viewport");
  const mapCanvas = el("canvas", "beast2d-map-canvas") as HTMLCanvasElement;
  mapViewport.append(mapCanvas);
  mapStage.append(mapViewport);

  const coords = el("div", "beast2d-map-coords", "—");

  machine.append(tools, sheetStage, mapStage, coords);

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
    machine.style.setProperty("--map-tool-font", `${fontPx}px`);
    const sizeTools = (btn: HTMLElement) => {
      btn.style.width = `${keyW}px`;
      btn.style.height = `${keyH}px`;
      btn.style.minWidth = `${keyW}px`;
      btn.style.minHeight = `${keyH}px`;
    };
    for (const btn of toolButtons.values()) sizeTools(btn);
    sizeTools(zoomIn);
    sizeTools(zoomOut);
  }

  function measureFitZoom(): number {
    const pad =
      Number.parseFloat(getComputedStyle(mapStage).getPropertyValue("padding-left").replace("px", "")) +
      Number.parseFloat(getComputedStyle(mapStage).getPropertyValue("padding-right").replace("px", ""));
    const innerW = Math.max(0, mapStage.clientWidth - pad);
    const innerH = Math.max(0, mapStage.clientHeight - pad);
    return fitMapZoom(innerW, innerH);
  }

  function measureSheetZoom(): number {
    if (!sheetSize) return 1;
    const pad =
      Number.parseFloat(getComputedStyle(sheetStage).getPropertyValue("padding-left").replace("px", "")) +
      Number.parseFloat(getComputedStyle(sheetStage).getPropertyValue("padding-right").replace("px", ""));
    const innerW = Math.max(0, sheetStage.clientWidth - pad);
    const innerH = Math.max(0, sheetStage.clientHeight - pad);
    return fitSheetTileZoom(innerW, innerH, sheetSize);
  }

  function applyZoomFit(): void {
    maxFitZoom = measureFitZoom();
    sheetTileZoom = measureSheetZoom();
    if (!userAdjustedZoom) {
      doc = { ...doc, zoom: maxFitZoom };
    } else {
      doc = { ...doc, zoom: clampMapZoom(doc.zoom, 1, maxFitZoom) };
    }
  }

  function persistDraft(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          cells: [...doc.cells],
          selectedTile: doc.selectedTile,
          tool: doc.tool,
          zoom: doc.zoom,
          userAdjustedZoom,
        }),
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
        cells?: number[];
        selectedTile?: number;
        tool?: MapTool;
        zoom?: number;
        userAdjustedZoom?: boolean;
      };
      if (!parsed.cells || parsed.cells.length !== MAP_COLS * MAP_ROWS) return false;
      const maxT = maxTileIndex(sheetSize);
      const cells = new Uint16Array(
        parsed.cells.map((n) => (Number.isInteger(n) && n >= 0 && n <= maxT ? n : 0)),
      );
      doc = {
        ...createMapDoc(),
        cells,
        selectedTile: Math.min(maxT, Math.max(0, parsed.selectedTile ?? 1)),
        tool: parsed.tool ?? "pencil",
        zoom: clampMapZoom(parsed.zoom ?? 1),
      };
      userAdjustedZoom = parsed.userAdjustedZoom === true;
      return true;
    } catch {
      return false;
    }
  }

  function setTool(tool: MapTool): void {
    doc = { ...doc, tool };
    paintUi();
  }

  function mapCellFromEvent(event: PointerEvent): { x: number; y: number } | null {
    const rect = mapCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const cellX = Math.floor((event.clientX - rect.left) / (rect.width / MAP_COLS));
    const cellY = Math.floor((event.clientY - rect.top) / (rect.height / MAP_ROWS));
    if (cellX < 0 || cellY < 0 || cellX >= MAP_COLS || cellY >= MAP_ROWS) return null;
    return { x: cellX, y: cellY };
  }

  function sheetTileFromEvent(event: PointerEvent): number | null {
    if (!sheetSize) return null;
    const rect = sheetCanvas.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const dim = tileGridDim(sheetSize);
    const cellX = Math.floor((event.clientX - rect.left) / (rect.width / dim));
    const cellY = Math.floor((event.clientY - rect.top) / (rect.height / dim));
    if (cellX < 0 || cellY < 0 || cellX >= dim || cellY >= dim) return null;
    return cellY * dim + cellX;
  }

  function paintUi(): void {
    syncMetrics();
    applyZoomFit();
    paintSheetPreview(sheetCanvas, sheetImage, sheetSize, doc.selectedTile, sheetTileZoom);
    const sheetW = sheetCanvas.width;
    const sheetH = sheetCanvas.height;
    sheetCanvas.style.width = `${sheetW}px`;
    sheetCanvas.style.height = `${sheetH}px`;

    paintMapPreview(mapCanvas, doc, sheetImage, sheetSize, doc.zoom);
    const mapW = MAP_COLS * TILE_PX * doc.zoom;
    const mapH = MAP_ROWS * TILE_PX * doc.zoom;
    mapCanvas.style.width = `${mapW}px`;
    mapCanvas.style.height = `${mapH}px`;

    coords.textContent = hover ? `${hover.x},${hover.y}` : "—";
    for (const [tool, btn] of toolButtons) {
      btn.classList.toggle("is-selected", doc.tool === tool);
    }
    zoomIn.disabled = doc.zoom >= maxFitZoom;
  }

  zoomOut.addEventListener("click", () => {
    userAdjustedZoom = true;
    doc = { ...doc, zoom: clampMapZoom(doc.zoom - 1, 1, maxFitZoom) };
    paintUi();
    persistDraft();
  });
  zoomIn.addEventListener("click", () => {
    userAdjustedZoom = true;
    doc = { ...doc, zoom: clampMapZoom(doc.zoom + 1, 1, maxFitZoom) };
    paintUi();
    persistDraft();
  });

  mapCanvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    painting = true;
    mapCanvas.setPointerCapture(event.pointerId);
    const pos = mapCellFromEvent(event);
    if (!pos) return;
    hover = pos;
    if (doc.tool === "rect") {
      rectCellsSnapshot = new Uint16Array(doc.cells);
      rectAnchor = pos;
      doc = rectFillMap(doc, rectCellsSnapshot, pos.x, pos.y, pos.x, pos.y);
      paintUi();
    } else {
      doc = paintMapCell(doc, pos.x, pos.y);
      paintUi();
      persistDraft();
    }
  });
  mapCanvas.addEventListener("pointermove", (event) => {
    const pos = mapCellFromEvent(event);
    if (pos) hover = pos;
    if (!painting) {
      coords.textContent = pos ? `${pos.x},${pos.y}` : "—";
      return;
    }
    if (doc.tool === "rect" && rectAnchor && rectCellsSnapshot && pos) {
      doc = rectFillMap(doc, rectCellsSnapshot, rectAnchor.x, rectAnchor.y, pos.x, pos.y);
      paintUi();
      return;
    }
    if (doc.tool === "pencil" || doc.tool === "eraser") {
      if (!pos) return;
      doc = paintMapCell(doc, pos.x, pos.y);
      paintUi();
    }
  });
  const endMapStroke = () => {
    if (painting) persistDraft();
    painting = false;
    rectAnchor = null;
    rectCellsSnapshot = null;
  };
  mapCanvas.addEventListener("pointerup", endMapStroke);
  mapCanvas.addEventListener("pointerleave", () => {
    if (!painting) hover = null;
    endMapStroke();
  });
  mapCanvas.addEventListener("pointercancel", endMapStroke);

  sheetCanvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const tile = sheetTileFromEvent(event);
    if (tile === null) return;
    const maxT = maxTileIndex(sheetSize);
    doc = { ...doc, selectedTile: Math.min(maxT, Math.max(0, tile + 1)) };
    paintUi();
    persistDraft();
  });

  async function loadSpriteFromUrl(url: string): Promise<void> {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        sheetImage = null;
        sheetSize = null;
        doc = { ...doc, selectedTile: 0 };
        return;
      }
      const blob = await res.blob();
      const obj = URL.createObjectURL(blob);
      const img = new Image();
      const ok = await new Promise<boolean>((resolve) => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = obj;
      });
      URL.revokeObjectURL(obj);
      if (!ok) {
        sheetImage = null;
        sheetSize = null;
        doc = { ...doc, selectedTile: 0 };
        return;
      }
      sheetSize = sheetSizeFromLoadedImage(img.naturalWidth, img.naturalHeight);
      sheetImage = sheetSize ? img : null;
      if (!sheetImage) {
        sheetSize = null;
        doc = { ...doc, selectedTile: 0 };
        return;
      }
      const maxT = maxTileIndex(sheetSize);
      doc = { ...doc, selectedTile: Math.min(maxT, Math.max(0, doc.selectedTile)) };
    } catch {
      sheetImage = null;
      sheetSize = null;
      doc = { ...doc, selectedTile: 0 };
    }
  }

  async function loadMapFromUrl(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return false;
      const json = (await res.json()) as unknown;
      const parsed = parseMapFile(json, maxTileIndex(sheetSize));
      if (!parsed) return false;
      doc = { ...parsed, tool: doc.tool, zoom: doc.zoom, selectedTile: doc.selectedTile };
      return true;
    } catch {
      return false;
    }
  }

  const layoutObserver = new ResizeObserver(() => paintUi());
  layoutObserver.observe(machine);
  if (machine.parentElement) layoutObserver.observe(machine.parentElement);
  layoutObserver.observe(mapStage);
  layoutObserver.observe(sheetStage);

  return {
    machine,
    setLive(on: boolean) {
      if (on) void reloadAssets();
    },
    repaintChrome() {
      paintUi();
    },
    saveJson() {
      return JSON.stringify(serializeMapDoc(doc));
    },
    async loadInitial() {
      await loadSpriteFromUrl(SPRITE_ASSET_URL);
      if (!loadDraft()) {
        await loadMapFromUrl(MAP_ASSET_URL);
      }
      userAdjustedZoom = false;
      paintUi();
    },
    handleKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return false;
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return false;
      }
      const tool = toolFromMapKey(event.key);
      if (tool) {
        setTool(tool);
        return true;
      }
      return false;
    },
  };

  async function reloadAssets(): Promise<void> {
    await loadSpriteFromUrl(SPRITE_ASSET_URL);
    const maxT = maxTileIndex(sheetSize);
    if (!sheetSize) {
      doc = { ...doc, selectedTile: 0 };
    } else {
      doc = { ...doc, selectedTile: Math.min(maxT, Math.max(0, doc.selectedTile)) };
    }
    paintUi();
  }
}