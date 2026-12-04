import { EVENT_BOOST_GEMS, EVENT_BOOST_GIFTS, EVENT_BOOST_TRAINING } from "../shop/entitlements.ts";
import { clockIcon, gemIcon, giftIcon, medalIcon, relicIcon } from "./dom.ts";

/** The Event Booster's rewards, a line each with its icon: shown on its
 * offer on the Events page and where the Familiars tab offers it. */
export const eventBoostPerks = () => {
  const line = (icon: string, text: string) => `<li>${icon}<span>${text}</span></li>`;
  return `<ul class="event-boost-perks">` +
    line(medalIcon(), "×2 Medals this Carnival, those already claimed too") +
    line(relicIcon("epic"), "Opens its two premium relics") +
    line(giftIcon(), `+${EVENT_BOOST_GIFTS} Gifts`) +
    line(gemIcon(), `+${EVENT_BOOST_GEMS} Gems`) +
    line(clockIcon(), `×${EVENT_BOOST_TRAINING} training speed until the Carnival ends`) +
    `</ul>`;
};
