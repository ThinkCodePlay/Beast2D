import { el, pressable } from "../sfx/buildDom";

export type MusicChainUi = {
  chainBar: HTMLElement;
  patternButtons: HTMLButtonElement[];
  chainSlots: HTMLButtonElement[];
  addChain: HTMLButtonElement;
};

export function buildMusicChain(
  onPatternSelect: (index: number) => void,
  onChainSelect: (index: number) => void,
  onAddChain: () => void,
): MusicChainUi {
  const chainBar = el("div", "beast2d-music-chain-bar");

  const patternRow = el("div", "beast2d-music-pattern-row");
  const patternTitle = el("span", "beast2d-music-section-label", "PAT");
  patternRow.append(patternTitle);
  const patternButtons: HTMLButtonElement[] = [];
  for (let index = 0; index < 4; index += 1) {
    const btn = el("button", "beast2d-sfx-btn beast2d-music-plain-btn") as HTMLButtonElement;
    btn.type = "button";
    btn.textContent = `P${index}`;
    btn.dataset.pattern = String(index);
    pressable(btn);
    btn.addEventListener("click", () => onPatternSelect(index));
    patternButtons.push(btn);
    patternRow.append(btn);
  }

  const songRow = el("div", "beast2d-music-pattern-row");
  const songTitle = el("span", "beast2d-music-section-label", "SONG");
  songRow.append(songTitle);
  const chainSlots: HTMLButtonElement[] = [];
  for (let index = 0; index < 8; index += 1) {
    const btn = el("button", "beast2d-sfx-btn beast2d-music-plain-btn beast2d-music-chain-slot") as HTMLButtonElement;
    btn.type = "button";
    btn.textContent = "·";
    btn.dataset.chainIndex = String(index);
    btn.hidden = index > 0;
    pressable(btn);
    btn.addEventListener("click", () => onChainSelect(index));
    chainSlots.push(btn);
    songRow.append(btn);
  }
  const addChain = el("button", "beast2d-sfx-btn beast2d-music-plain-btn") as HTMLButtonElement;
  addChain.type = "button";
  addChain.textContent = "+";
  addChain.title = "Add pattern to chain";
  pressable(addChain);
  addChain.addEventListener("click", onAddChain);
  songRow.append(addChain);

  chainBar.append(patternRow, songRow);
  return { chainBar, patternButtons, chainSlots, addChain };
}