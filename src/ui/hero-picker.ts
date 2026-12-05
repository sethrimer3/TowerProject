import { HERO_SKINS, heroBodyId, heroIdleId, type HeroSkin } from "../sprites/hero-skins.ts";
import { drawKit } from "../sprites/kit.ts";
import { drawSpriteFrame } from "../sprites/animations.ts";

/** How long each frame of the chosen hero shows (ms): a slow turn round. */
export const WELCOME_FRAME_MS = 360;
/** The breath the hero takes on each facing (its idle frames, 0 the body). */
const BREATH = [0, 1, 2, 1, 0, 3] as const;
/** The facings the chosen hero turns through, in order. */
const TURN = ["down", "right", "up", "left"] as const;
/** How long the welcome takes to fade into the game (ms). */
export const WELCOME_FADE_MS = 600;

/** The hero's frame at `age` ms since it was chosen: each facing in turn
 * (down, right, up, left), breathing through its idle frames on each. */
export function welcomeFrame(age: number) {
  const step = Math.floor(Math.max(0, age) / WELCOME_FRAME_MS);
  return { facing: TURN[Math.floor(step / BREATH.length) % TURN.length]!, frame: BREATH[step % BREATH.length]! };
}

/** Draws `skin` facing `facing` at idle frame `frame` (0, the still body). */
function drawHero(c: CanvasRenderingContext2D, skin: HeroSkin, facing: (typeof TURN)[number], frame: number) {
  c.clearRect(0, 0, 24, 24);
  if (!frame || !drawSpriteFrame(c, heroIdleId(skin, facing), frame)) drawKit(c, heroBodyId(skin, facing));
}

/** The welcome on a new profile (and after Erase all progress), before the
 * opening lesson: on a black screen, each hero avatar in its own box with
 * its name below. A tapped box is chosen (the others fade) and its hero
 * turns slowly round, breathing; Select then fades into the game. */
export function chooseFirstHero(modal: HTMLDialogElement, choose: (skin: HeroSkin) => void, reduceMotion = false) {
  modal.classList.add("hero-welcome");
  modal.innerHTML = `<h2 id="hero-picker-title">Welcome to Tower Delve!</h2>
    <p class="hero-picker-ask" id="hero-picker-ask">Select your hero avatar</p>
    <div class="hero-picker-options" role="radiogroup" aria-labelledby="hero-picker-ask">${HERO_SKINS.map(([id, label]) =>
      `<button type="button" role="radio" aria-checked="false" data-hero-skin="${id}">
        <canvas class="hero-picker-body" width="24" height="24" aria-hidden="true"></canvas>
        <span>${label}</span>
      </button>`).join("")}</div>
    <p class="hint">This can be adjusted later in the game Settings.</p>
    <button type="button" class="wide" id="hero-select" disabled>Select</button>`;
  modal.setAttribute("aria-labelledby", "hero-picker-title");
  const keepOpen = (event: Event) => event.preventDefault();
  modal.addEventListener("cancel", keepOpen);
  const buttons = [...modal.querySelectorAll<HTMLButtonElement>("[data-hero-skin]")];
  const canvases = buttons.map((b) => b.querySelector("canvas")!.getContext("2d")!);
  const select = modal.querySelector<HTMLButtonElement>("#hero-select")!;
  HERO_SKINS.forEach(([skin], i) => drawHero(canvases[i]!, skin, "down", 0));
  let chosen = -1, since = 0, raf = 0;
  const animate = (now: number) => {
    if (chosen < 0 || !modal.open) return;
    const { facing, frame } = welcomeFrame(now - since);
    drawHero(canvases[chosen]!, HERO_SKINS[chosen]![0], facing, frame);
    raf = requestAnimationFrame(animate);
  };
  buttons.forEach((button, i) => {
    button.onclick = () => {
      if (chosen === i) return;
      // The hero turned before stands still again, facing the player.
      if (chosen >= 0) drawHero(canvases[chosen]!, HERO_SKINS[chosen]![0], "down", 0);
      chosen = i;
      buttons.forEach((b, j) => {
        b.classList.toggle("chosen", j === i);
        b.setAttribute("aria-checked", String(j === i));
      });
      modal.querySelector(".hero-picker-options")!.classList.add("has-choice");
      select.disabled = false;
      cancelAnimationFrame(raf);
      since = performance.now();
      if (!reduceMotion) raf = requestAnimationFrame(animate);
    };
  });
  select.onclick = () => {
    if (chosen < 0) return;
    const skin = HERO_SKINS[chosen]![0];
    select.disabled = true;
    const close = () => {
      cancelAnimationFrame(raf);
      modal.removeEventListener("cancel", keepOpen);
      modal.removeAttribute("aria-labelledby");
      modal.close();
      modal.classList.remove("hero-welcome", "leaving");
      modal.replaceChildren();
      choose(skin);
    };
    // The black lifts off the first floor of the Tower.
    if (reduceMotion) return close();
    modal.classList.add("leaving");
    setTimeout(close, WELCOME_FADE_MS);
  };
  modal.showModal();
}
