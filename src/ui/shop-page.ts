import { controlIcon } from "./control-icon.ts";
import { whole } from "../whole.ts";
import { CURRENCIES, type CurrencyId } from "../shop/currency.ts";
import { estimatedServerTime } from "../shop/clock.ts";
import { CATEGORIES, OFFERS, limitedShown, offer, premiumOffers, premiumShown, requirementText, unmet, type CategoryId, type OfferId, type Price, type ShopOffer } from "../shop/offers.ts";
import { CHAMPION_ENTITLEMENT, CHAMPION_PREMIUM_SHOWN, isChampion } from "../shop/champion.ts";
import { championBanner, showChampionClub } from "./champion-club.ts";
import { RELICS } from "../economy/relics.ts";
import { ENTITLEMENTS } from "../shop/entitlements.ts";
import { discountOn, priceOf } from "../shop/discounts.ts";
import { itemCurrencies } from "../shop/items.ts";
import { RARITIES } from "../shop/rarity.ts";
import { stubServer, type ShopServer } from "../shop/server.ts";
import { availableAgain, priceText, refusal, soldOut, timesBought, type Refusal } from "../shop/transactions.ts";
import type { AppContext } from "./app.ts";
import { el, gemIcon, giftIcon, goldIcon, pointsIcon, medalIcon, arcaniteIcon, relicIcon, vipIcon } from "./dom.ts";
import { giftsShown, offerShown, revealRewards } from "./reward-reveal.ts";
import { giftsSince } from "../economy/gifts.ts";
import { play } from "../sound.ts";

/** Gem prices from this up ask the player to confirm first. */
export const CONFIRM_GEMS = 200;
const CURRENCY_ICONS: Record<CurrencyId, () => string> = { gems: () => gemIcon(), arcanite: () => arcaniteIcon(), gold: goldIcon, medals: () => medalIcon(), vip: () => vipIcon() };

/** What `o` grants, each a large icon over its amount, all on one row: a
 * perk's Gold multiplier on the coin, its relic, Champion Status's Daily
 * Training Points (no amount: they come every day), its gifts, then the
 * currencies, and, for a Champion (`vip`), the VIP Points its real-money
 * price pays (`price`, a discount's while one runs). What a card shows in
 * place of writing them out. */
function rewardTiles(o: ShopOffer, price: Price = o.price, vip = false) {
  const tile = (icon: string, amount: string, label: string) => `<span class="shop-reward" aria-label="${label}">${icon}<b>${amount}</b></span>`;
  const perk = o.item?.kind === "entitlement" ? ENTITLEMENTS[o.item.id] : undefined, factor = perk?.goldFactor ?? 1;
  const relic = perk?.relic ? RELICS[perk.relic] : undefined;
  const tiles = [
    ...(factor > 1 ? [tile(goldIcon(), `×${factor}`, `×${factor} Gold forever`)] : []),
    ...(relic ? [tile(relicIcon(relic), "", relic.name)] : []),
    ...(o.item?.kind === "entitlement" && o.item.id === CHAMPION_ENTITLEMENT ? [tile(pointsIcon(), "", "Daily Training Points")] : []),
    ...(perk?.gifts ? [tile(giftIcon(), String(perk.gifts), `${perk.gifts} Gifts`)] : []),
    ...itemCurrencies(o.item).map(([c, n]) => tile(CURRENCY_ICONS[c](), n.toLocaleString("en-US"), `${n.toLocaleString("en-US")} ${CURRENCIES[c].name}`)),
    ...(vip && price.kind === "money" ? [tile(vipIcon(), `+${price.vip}`, `${price.vip} VIP Points`)] : []),
  ];
  return tiles;
}
const rewardsRow = (tiles: string[]) => (tiles.length ? `<span class="shop-rewards">${tiles.join("")}</span>` : "");

/** `o`'s written effects: on its card (`inline`) run together, or one a
 * line for a long list (`effectLines`); in its details always one a line. A
 * premium or one-time offer with icons above them (`icons`) lists them one
 * a line after "Plus:", so they read as given beside the icons. */
function effectsText(o: ShopOffer, icons: boolean, inline: boolean) {
  const plus = icons && (o.category === "premium" || o.tags.includes("oneTime"));
  const lines = plus || !inline || !!o.effectLines;
  return { lines, html: `${plus ? `<i class="shop-plus">Plus:</i><br>` : ""}${o.effects.join(lines ? "<br>" : " · ")}` };
}

/** What the player is told when an offer can't be bought. */
const REFUSALS: Record<Refusal, string> = {
  locked: "Not unlocked yet.",
  after: "Available once Permanent Ad-Disable and the Special Gold Bundle are purchased.",
  notStarted: "Not on sale yet.",
  expired: "This offer has expired.",
  storeLink: "Available in the store.",
  limit: "Already purchased.",
  owned: "Already yours.",
  unpaid: "The store didn't confirm the purchase.",
  short: "Not enough to buy it.",
};

/** `ms` as a countdown, "03:42:18", with the days before it from a day on
 * ("13d 03:42:18"). */
export function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000)), two = (n: number) => String(n).padStart(2, "0"), days = Math.floor(s / 86_400);
  return `${days ? `${days}d ` : ""}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/** An offer's button: its label, whether it is closed, and the line under it. */
type OfferAction = { label: string; disabled: boolean; why: string };

/** The Shop page: limited offers (once every Premium Offer is bought), the
 * Premium Offers (once Permanent Ad-Disable is owned), then one-time offers not yet owned, then
 * the Gem offers in two columns, then the one-time offers owned. Each card
 * opens its details; its button buys it. Free claims and purchases count
 * on the server's time, asked for at that moment. */
export class ShopPage {
  /** Real-money prices from the server, by sku, once it answers. */
  private prices: Record<string, string> = {};
  private message = "";
  /** A purchase waiting on the server or store: other buttons wait too. */
  private busy = false;

  constructor(
    private ctx: AppContext,
    private server: ShopServer = stubServer,
  ) {
    void server.prices().then((p) => {
      this.prices = p;
      if (el("shop").classList.contains("active")) this.render();
    }).catch(() => {});
  }

  /** The server's time as estimated now, for countdowns and what shows. */
  private get now() {
    const game = this.ctx.game;
    return estimatedServerTime(game.save.shop.clock, game.clock());
  }

  /** The page the Shop was opened from, which Back returns to. */
  private from = "";
  /** Opens the page afresh, without the last visit's message, from page `from`. */
  open(from: string) {
    this.from = from;
    this.message = "";
    this.render();
  }
  /** The offer the next render scrolls to (the Codex's link to it), and
   * the one lit, until when (renders meanwhile keep it lit). */
  private focused: string | null = null;
  private lit: { id: string; until: number } | null = null;
  /** Makes the next opening scroll to offer `id`, lit for a moment. */
  focusOffer(id: string) {
    this.focused = id;
    this.lit = { id, until: Date.now() + 2400 };
  }

  render() {
    const save = this.ctx.game.save;
    const owned = (o: ShopOffer) => (o.category === "special" || o.category === "premium") && soldOut(save, o, this.now);
    const section = (id: CategoryId, offers: ShopOffer[], extra = "") => {
      const c = CATEGORIES[id], locked = unmet(save, c.requires);
      if (locked) return `<section class="shop-section locked"><h3>${controlIcon("lock")} ${c.name}</h3><p class="hint">${requirementText(locked)}</p></section>`;
      return offers.length ? `<section class="shop-section shop-${id} ${extra}"><h3>${c.name}</h3><div class="shop-grid">${offers.map((o) => this.card(o)).join("")}</div>${c.note ? `<p class="shop-note">${c.note}</p>` : ""}</section>` : "";
    };
    const of = (id: CategoryId) => OFFERS.filter((o) => o.category === id);
    const ownedOffers = OFFERS.filter(owned);
    el("shop").innerHTML =
      `<button class="back" id="shop-back">${controlIcon("back")} Back</button><div class="page-title"><h2>Shop</h2></div>` +
      `<p class="shop-message" id="shop-message" aria-live="polite">${this.message}</p>` +
      championBanner(save) +
      (limitedShown(save) ? section("limited", of("limited")) : "") +
      (premiumShown(save) ? this.premium() : "") +
      section("special", of("special").filter((o) => !owned(o))) +
      section("gems", of("gems"), "shop-columns") +
      (ownedOffers.length ? `<section class="shop-section shop-owned"><h3>Owned</h3><div class="shop-grid">${ownedOffers.map((o) => this.card(o)).join("")}</div></section>` : "") +
      this.history();
    this.bind();
    const card = (id: string) => el("shop").querySelector<HTMLElement>(`[data-detail="${id}"]`)?.closest<HTMLElement>(".shop-card");
    if (this.lit && Date.now() < this.lit.until) card(this.lit.id)?.classList.add("shop-focus");
    else this.lit = null;
    if (this.focused) card(this.focused)?.scrollIntoView({ block: "center" });
    this.focused = null;
  }

  /** The Premium Offers: the next not yet bought (the next two for a
   * Champion), or thanks once all are. */
  private premium() {
    const save = this.ctx.game.save, shown = premiumOffers(save, isChampion(save) ? CHAMPION_PREMIUM_SHOWN : 1);
    return `<section class="shop-section shop-premium"><h3>${CATEGORIES.premium.name}</h3>` +
      (shown.length ? `<div class="shop-grid">${shown.map((o) => this.card(o)).join("")}</div>` : `<p class="shop-thanks">Thanks for your support! More offers to come in the future.</p>`) + `</section>`;
  }

  /** What `o` costs now (a discount's price while one runs), with the
   * server's price for a real-money offer. */
  private priceLabel(o: ShopOffer, p = priceOf(this.ctx.game.save, o, this.now)) {
    if (p.kind === "money") return this.prices[p.sku] ?? p.label;
    if (p.kind === "currency") return `${CURRENCY_ICONS[p.currency]()} ${p.amount.toLocaleString("en-US")}`;
    return priceText(p);
  }

  /** The label and state of `o`'s button, and a line under it saying why it
   * waits, if it does. */
  private action(o: ShopOffer): OfferAction {
    if (o.price.kind === "store") return { label: "Go to store", disabled: false, why: "" };
    const why = refusal(this.ctx.game.save, o, this.now, this.ctx.game.free ? "free" : "store");
    if (why) return this.refused(o, why);
    return { label: o.price.kind === "free" ? "Claim" : this.priceLabel(o), disabled: this.busy, why: "" };
  }

  /** A refused offer's button, closed, and the line under it saying why:
   * when one bought for its period comes back, how many were bought, or the
   * currency held. */
  private refused(o: ShopOffer, why: Refusal): OfferAction {
    const save = this.ctx.game.save, now = this.now;
    if (why === "limit" && o.period)
      return { label: o.price.kind === "free" ? "Claimed" : "Purchased", disabled: true, why: `Next in <span data-countdown="again:${o.id}">${countdown(availableAgain(save, o) - now)}</span>` };
    if (why === "limit" || why === "owned") return { label: o.purchaseLimit === 1 ? "Owned" : `Purchased ${timesBought(save, o, now)}/${o.purchaseLimit}`, disabled: true, why: "" };
    // Short of Gems, the offer stays pressable: a press points to the Gem packs.
    if (why === "short" && o.price.kind === "currency")
      return { label: this.priceLabel(o), disabled: o.price.currency !== "gems", why: `You have ${whole(CURRENCIES[o.price.currency].balance(save)).toLocaleString("en-US")} ${CURRENCIES[o.price.currency].name}` };
    return { label: this.priceLabel(o), disabled: true, why: REFUSALS[why] };
  }

  /** Whether `o` is a daily offer free to claim now: its button wears the
   * dot the Shop button does (`shopWaiting`). */
  private waiting(o: ShopOffer) {
    return o.period === 1 && o.price.kind === "free" && !refusal(this.ctx.game.save, o, this.now);
  }

  /** A discount running on `o`: the price before it struck through, how
   * much off, and the time it has left. */
  private discount(o: ShopOffer) {
    const d = discountOn(this.ctx.game.save, o, this.now);
    if (!d || soldOut(this.ctx.game.save, o, this.now)) return "";
    return `<small class="shop-discount"><s>${this.priceLabel(o, o.price)}</s> <b>${d.percent}% off</b> · <span data-countdown="discount:${o.id}">${countdown(d.until - this.now)}</span></small>`;
  }

  /** Sets a discount's countdown, `span` (on a card `offerCard` drew), at `now`. */
  tickCountdown(span: HTMLElement, now: number) {
    const o = offer(span.dataset.countdown!.replace("discount:", ""))!;
    span.textContent = countdown((discountOn(this.ctx.game.save, o, now)?.until ?? now) - now);
  }

  /** Offer `id`'s card as the page shows it, for a dialog to show too. */
  offerCard(id: OfferId) {
    return this.card(offer(id)!);
  }

  private card(o: ShopOffer) {
    const r = RARITIES[o.rarity], a = this.action(o), ends = o.endTime !== undefined && o.endTime > this.now;
    const tiles = rewardTiles(o, priceOf(this.ctx.game.save, o, this.now), isChampion(this.ctx.game.save)), effects = effectsText(o, tiles.length > 0, true);
    return `<article class="shop-card${o.category === "limited" ? " shop-banner" : ""}" style="--rarity: ${r.color}">
      <button class="shop-card-face" data-detail="${o.id}" aria-label="${o.name}: details"><small class="shop-rarity">${r.displayName}</small><b class="shop-name">${o.name}</b>${o.badge ? `<span class="shop-badge">${o.badge}</span>` : ""}${rewardsRow(tiles)}${o.effects.length ? `<span class="shop-effects${effects.lines ? " lines" : ""}">${effects.html}</span>` : ""}${this.discount(o)}${ends ? `<small class="shop-expires">Expires in <span data-countdown="${o.id}">${countdown(o.endTime! - this.now)}</span></small>` : ""}</button>
      <button class="shop-buy${this.waiting(o) ? " notify" : ""}" data-buy="${o.id}" ${a.disabled ? "disabled" : ""}>${a.label}</button>${a.why ? `<small class="shop-why">${a.why}</small>` : ""}</article>`;
  }

  /** The transactions made, newest first: shown in Dev mode only. */
  private history() {
    const save = this.ctx.game.save;
    if (!save.settings.devMode) return "";
    const rows = [...save.shop.history].reverse().map((t) => `<li><small>${new Date(t.at).toISOString().slice(0, 16).replace("T", " ")}</small> ${t.item} · ${t.price}</li>`);
    return `<details class="shop-history"><summary>Purchase history (Dev)</summary><ul>${rows.join("") || "<li>Nothing yet</li>"}</ul></details>`;
  }

  private bind() {
    el("shop-back").onclick = () => this.ctx.navigate(this.from || this.ctx.game.mode);
    document.querySelectorAll<HTMLButtonElement>("[data-detail]").forEach((b) => (b.onclick = () => this.showDetails(offer(b.dataset.detail!)!)));
    document.querySelectorAll<HTMLButtonElement>("[data-buy]").forEach((b) => (b.onclick = () => this.choose(offer(b.dataset.buy!)!)));
    const club = document.getElementById("champion-club");
    if (club) club.onclick = () => showChampionClub(this.ctx.modal, this.ctx.game.save, () => {
      this.ctx.save();
      this.ctx.update();
      this.render();
    });
  }

  /** Once a second while the page shows: the countdowns, or the whole page
   * once an offer's period turns or an offer ends. */
  tick() {
    const save = this.ctx.game.save, now = this.now, periodic = OFFERS.filter((o) => o.period);
    const turned = periodic.some((o) => soldOut(save, o, now) !== !!document.querySelector(`#shop [data-countdown="again:${o.id}"]`));
    const ended = OFFERS.some((o) => o.endTime !== undefined && o.endTime <= now && document.querySelector(`#shop [data-countdown="${o.id}"]`));
    const discounted = OFFERS.some((o) => !discountOn(save, o, now) && document.querySelector(`#shop [data-countdown="discount:${o.id}"]`));
    if (turned || ended || discounted) return this.render();
    document.querySelectorAll<HTMLElement>("#shop [data-countdown]").forEach((span) => {
      const id = span.dataset.countdown!;
      span.textContent = countdown(id.startsWith("again:") ? availableAgain(save, offer(id.slice(6))!) - now
        : id.startsWith("discount:") ? (discountOn(save, offer(id.slice(9))!, now)?.until ?? now) - now
        : offer(id)!.endTime! - now);
    });
  }

  /** The offer in full, without buying it: what it grants, its price, the
   * balance it leaves and its limit. */
  private showDetails(o: ShopOffer) {
    const save = this.ctx.game.save, r = RARITIES[o.rarity], a = this.action(o), modal = this.ctx.modal;
    const lines = [`Quantity: ${o.quantity}`, `Cost: ${this.priceLabel(o)}`], tiles = rewardTiles(o, priceOf(save, o, this.now), isChampion(save));
    if (o.price.kind === "currency") {
      const c = CURRENCIES[o.price.currency];
      lines.push(`After: ${whole(c.balance(save) - o.price.amount).toLocaleString("en-US")} ${c.name}`);
    }
    if (o.purchaseLimit !== null) lines.push(`Purchased ${timesBought(save, o, this.now)}/${o.purchaseLimit}${o.period === 1 ? " today" : o.period ? `, one every ${o.period} days` : ""}`);
    modal.innerHTML = `<small style="color: ${r.color}">${r.displayName.toUpperCase()}</small><h2>${o.name}</h2><p class="shop-guaranteed"><b>Guaranteed</b></p>${rewardsRow(tiles)}${o.effects.length ? `<p class="shop-guaranteed">${effectsText(o, tiles.length > 0, false).html}</p>` : ""}<p>${lines.join("<br>")}</p>${a.why ? `<p class="shop-why">${a.why}</p>` : ""}<div class="dialog-actions"><button id="cancel">Cancel</button><button id="confirm" ${a.disabled ? "disabled" : ""}>${a.label}</button></div>`;
    modal.showModal();
    el("cancel").onclick = () => modal.close();
    el("confirm").onclick = () => {
      modal.close();
      void this.buy(o);
    };
  }

  /** A card's button: an expensive Gem price asks first; the rest buy at once. */
  private choose(o: ShopOffer) {
    const p = o.price;
    if (p.kind === "currency" && p.currency === "gems" && !this.ctx.game.free && this.ctx.game.save.gems < p.amount) {
      this.say("Not enough Gems: buy a Gem pack below.");
      el("shop-message").textContent = this.message;
      return document.querySelector(".shop-gems")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (p.kind === "currency" && p.currency === "gems" && p.amount >= CONFIRM_GEMS && !this.ctx.game.free) return this.showDetails(o);
    void this.buy(o);
  }

  /** Buys `o`: a store link opens the store; a real-money offer goes
   * through the store first (at its price now, a discount's while one
   * runs; Dev free purchases skip it); then the server confirms the time
   * and the game makes the transaction. What was bought rises to the
   * screen's middle, and `after` runs once it is pressed away, or at once
   * when nothing was bought. Returns what the page says of it. */
  async buy(o: ShopOffer, after?: () => void): Promise<string> {
    if (o.price.kind === "store") {
      this.server.openStore(o.price.url);
      after?.();
      return "";
    }
    if (this.busy) {
      after?.();
      return "";
    }
    this.busy = true;
    let shown = false;
    try {
      let paid = false;
      const price = priceOf(this.ctx.game.save, o, this.now);
      if (price.kind === "money" && !this.ctx.game.free) {
        paid = await this.server.purchase(price.sku);
        if (!paid) return this.say("The store isn't open yet.");
      }
      // A store payment is granted even offline: the store has the money.
      const now = (await this.server.time()) ?? (paid ? this.now : null);
      if (now === null) return this.say("Can't reach the server. Try again when you're online.");
      const before = this.ctx.game.save.gifts.owned;
      const refused = this.ctx.game.shop.buy(o.id, now, paid);
      if (!refused) play("shopPurchase");
      this.say(refused ? REFUSALS[refused] : `${o.name}: ${o.price.kind === "free" ? "claimed" : "purchased"}!`);
      this.ctx.update();
      // The gifts it gave, if any, show together after the offer's own reveal.
      const rewards = refused ? [] : offerShown(o);
      const gifts = refused ? null : giftsShown(giftsSince(before, this.ctx.game.save.gifts.owned), "PURCHASED");
      if (gifts) rewards.push(gifts);
      if (rewards.length) revealRewards(rewards, this.ctx.game.save.settings.reduceMotion, after);
      shown = rewards.length > 0;
      return this.message;
    } finally {
      this.busy = false;
      this.render();
      if (!shown) after?.();
    }
  }

  private say(message: string) {
    this.message = message;
    return message;
  }
}
