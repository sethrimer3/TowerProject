import type { NoticeTree, Save } from "../save/shape.ts";
import { MODES } from "../modes.ts";

// The Inspiration and Breakthrough trees' help (their heading's ? button):
// how each currency is earned. Inspiration's slower rates past floor 100
// and 1,000 are told once the player has climbed that far.

/** The most floors completed in the Tower, in any tier. */
function furthest(save: Save) {
  const slice = save.tower;
  return MODES.tower.equivalentFloor(Math.max(slice.best, ...Object.values(slice.tierRecords).map((r) => r.best)));
}

/** The help dialog's title and body for `tree`. */
export function currencyHelp(save: Save, tree: NoticeTree) {
  const p = (text: string) => `<p>${text}</p>`;
  if (tree === "breakthrough")
    return {
      title: "Earning Breakthrough Points",
      body: p("Reach Tower Goals to earn Breakthrough points. You get +1 for each Goal reward you claim.") +
        `<p class="hint">Spend them to push beyond your limits. Premium rewards pay no Breakthrough points.</p>`,
    };
  const far = furthest(save);
  const body = p("Climb above your highest floor to earn Inspiration. You get +1 for each new floor you complete.") +
    `<p class="help-gap">Clearing every enemy from a set of ten floors (1–10, 11–20, …) earns +1 bonus Inspiration, once per set in each tower.</p>`;
  const later = [far >= 100 ? "Past floor 100, every 10 floors earns +1 Inspiration." : "", far >= 1000 ? "Past floor 1,000, every 100 floors earns +1 Inspiration, up to floor 10,000." : ""]
    .filter(Boolean).map(p).join("");
  return { title: "Earning Inspiration Points", body: body + later + `<p class="hint">Beat your record to earn more.</p>` };
}
