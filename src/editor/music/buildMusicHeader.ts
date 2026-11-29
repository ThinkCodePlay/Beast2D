import { TRANSPORT_SPRITE_H, TRANSPORT_SPRITE_W, transportSpriteUrl } from "../sfx/transportSprites";
import { el, pressable } from "../sfx/buildDom";

function transportSpriteImg(id: "play" | "stop" | "loop"): HTMLImageElement {
  const img = el("img", "beast2d-sfx-transport-sprite") as HTMLImageElement;
  img.src = transportSpriteUrl(id);
  img.width = TRANSPORT_SPRITE_W;
  img.height = TRANSPORT_SPRITE_H;
  img.alt = "";
  img.draggable = false;
  return img;
}

export type MusicHeaderUi = {
  top: HTMLElement;
  transport: HTMLElement;
  playButton: HTMLButtonElement;
  stopButton: HTMLButtonElement;
  loopButton: HTMLButtonElement;
  tempoDown: HTMLButtonElement;
  tempoUp: HTMLButtonElement;
  tempoReadout: HTMLElement;
  patDown: HTMLButtonElement;
  patUp: HTMLButtonElement;
  patReadout: HTMLElement;
  nameInput: HTMLInputElement;
  bounceButton: HTMLButtonElement;
};

export function buildMusicHeader(): MusicHeaderUi {
  const top = el("div", "beast2d-music-top");
  const transport = el("div", "beast2d-sfx-transport");

  const playButton = el("button", "beast2d-sfx-btn beast2d-sfx-pixel-btn beast2d-sfx-transport-btn") as HTMLButtonElement;
  playButton.type = "button";
  playButton.title = "Play";
  playButton.append(transportSpriteImg("play"));

  const stopButton = el("button", "beast2d-sfx-btn beast2d-sfx-pixel-btn beast2d-sfx-transport-btn") as HTMLButtonElement;
  stopButton.type = "button";
  stopButton.title = "Stop";
  stopButton.append(transportSpriteImg("stop"));

  const loopButton = el("button", "beast2d-sfx-btn beast2d-sfx-pixel-btn beast2d-sfx-transport-btn") as HTMLButtonElement;
  loopButton.type = "button";
  loopButton.title = "Loop";
  loopButton.append(transportSpriteImg("loop"));

  pressable(playButton);
  pressable(stopButton);
  pressable(loopButton);

  transport.append(playButton, stopButton, loopButton);

  const tempoPanel = el("div", "beast2d-music-tempo");
  const tempoDown = el("button", "beast2d-sfx-btn beast2d-music-plain-btn") as HTMLButtonElement;
  tempoDown.type = "button";
  tempoDown.textContent = "−";
  tempoDown.title = "Slower";
  const tempoReadout = el("span", "beast2d-music-tempo-readout", "120");
  const tempoUp = el("button", "beast2d-sfx-btn beast2d-music-plain-btn") as HTMLButtonElement;
  tempoUp.type = "button";
  tempoUp.textContent = "+";
  tempoUp.title = "Faster";
  const tempoLabel = el("span", "beast2d-music-tempo-label", "BPM");
  tempoPanel.append(tempoDown, tempoReadout, tempoUp, tempoLabel);
  pressable(tempoDown);
  pressable(tempoUp);

  const patPanel = el("div", "beast2d-music-pat");
  const patDown = el("button", "beast2d-sfx-btn beast2d-music-plain-btn") as HTMLButtonElement;
  patDown.type = "button";
  patDown.textContent = "−";
  patDown.title = "Previous pattern";
  const patReadout = el("span", "beast2d-music-pat-readout", "00");
  const patUp = el("button", "beast2d-sfx-btn beast2d-music-plain-btn") as HTMLButtonElement;
  patUp.type = "button";
  patUp.textContent = "+";
  patUp.title = "Next pattern";
  const patLabel = el("span", "beast2d-music-tempo-label", "PAT");
  patPanel.append(patDown, patReadout, patUp, patLabel);
  pressable(patDown);
  pressable(patUp);

  const nameLcd = el("div", "beast2d-sfx-name-lcd");
  const nameInput = el("input", "beast2d-sfx-name") as HTMLInputElement;
  nameInput.type = "text";
  nameInput.maxLength = 16;
  nameInput.spellcheck = false;
  nameInput.autocomplete = "off";
  nameInput.setAttribute("aria-label", "Song name");
  nameLcd.append(nameInput);

  const bounceButton = el("button", "beast2d-sfx-btn beast2d-music-plain-btn beast2d-music-bounce") as HTMLButtonElement;
  bounceButton.type = "button";
  bounceButton.textContent = "BOUNCE";
  bounceButton.title = "Render WAV into project";
  pressable(bounceButton);

  top.append(transport, tempoPanel, patPanel, nameLcd, bounceButton);
  return {
    top,
    transport,
    playButton,
    stopButton,
    loopButton,
    tempoDown,
    tempoUp,
    tempoReadout,
    patDown,
    patUp,
    patReadout,
    nameInput,
    bounceButton,
  };
}