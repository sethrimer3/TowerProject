import { HERO_SKINS, heroBodyId, heroPortraitId, type HeroSkin } from "../sprites/hero-skins.ts";
import { drawKit } from "../sprites/kit.ts";

/** The first choice on a new profile, before the opening lesson. */
export function chooseFirstHero(modal: HTMLDialogElement, choose: (skin: HeroSkin) => void) {
  modal.innerHTML = `<h2 id="hero-picker-title">Choose your adventurer</h2>
    <div class="hero-picker-options">${HERO_SKINS.map(([id, label]) =>
      `<button type="button" data-hero-skin="${id}">
        <canvas class="hero-picker-portrait" width="24" height="24" aria-hidden="true"></canvas>
        <canvas class="hero-picker-body" width="24" height="24" aria-hidden="true"></canvas>
        <span>${label}</span>
      </button>`).join("")}</div>
    <p>You can change your hero skin in Visual Settings.</p>`;
  modal.setAttribute("aria-labelledby", "hero-picker-title");
  const keepOpen = (event: Event) => event.preventDefault();
  modal.addEventListener("cancel", keepOpen);
  const buttons = modal.querySelectorAll<HTMLButtonElement>("[data-hero-skin]");
  HERO_SKINS.forEach(([skin], i) => {
    const button = buttons[i]!;
    const [portrait, body] = button.querySelectorAll("canvas");
    drawKit(portrait!.getContext("2d")!, heroPortraitId(skin));
    drawKit(body!.getContext("2d")!, heroBodyId(skin, "down"));
    button.onclick = () => {
      modal.removeEventListener("cancel", keepOpen);
      modal.removeAttribute("aria-labelledby");
      modal.close();
      modal.replaceChildren();
      choose(skin);
    };
  });
  modal.showModal();
}
