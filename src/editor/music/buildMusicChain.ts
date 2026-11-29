import { el, pressable } from "../sfx/buildDom";

export type MusicChainUi = {
  chainBar: HTMLElement;
  chainSlots: HTMLButtonElement[];
  addChain: HTMLButtonElement;
};

export function buildMusicChain(
  onChainSelect: (index: number) => void,
  onAddChain: () => void,
): MusicChainUi {
  const chainBar = el("div", "beast2d-music-chain-bar");

  const songTitle = el("span", "beast2d-music-section-label", "SONG");
  chainBar.append(songTitle);
  const chainSlots: HTMLButtonElement[] = [];
  for (let index = 0; index < 8; index += 1) {
    const btn = el("button", "beast2d-sfx-btn beast2d-music-plain-btn beast2d-music-chain-btn") as HTMLButtonElement;
    btn.type = "button";
    btn.textContent = "·";
    btn.dataset.chainIndex = String(index);
    btn.hidden = index > 0;
    pressable(btn);
    btn.addEventListener("click", () => onChainSelect(index));
    chainSlots.push(btn);
    chainBar.append(btn);
  }
  const addChain = el("button", "beast2d-sfx-btn beast2d-music-plain-btn beast2d-music-chain-btn") as HTMLButtonElement;
  addChain.type = "button";
  addChain.textContent = "+";
  addChain.title = "Add pattern to chain";
  pressable(addChain);
  addChain.addEventListener("click", onAddChain);
  chainBar.append(addChain);

  return { chainBar, chainSlots, addChain };
}