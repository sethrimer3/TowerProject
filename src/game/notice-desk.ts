import { levelForXp } from "../progression/xp.ts";
import type { SkillDesk } from "./skill-desk.ts";
import type { NoticeTree } from "../save/shape.ts";
import { deckCards, type CardId } from "../cards/cards.ts";
import { nextAscension, readyToAscend, totalCardLevels } from "../cards/levels.ts";
import { equipmentWaiting } from "../equipment/inventory.ts";
import { goalCheck, goalsWaiting } from "../goals.ts";
import { provisionsOpen, trainingWaiting } from "../progression/loadout.ts";
import { arcanaOpen } from "../arcana/arcana.ts";
import { estimatedServerTime } from "../shop/clock.ts";
import { OFFERS } from "../shop/offers.ts";
import { refusal } from "../shop/transactions.ts";
import { skillAvailable, TREES } from "../progression/skill-trees.ts";
import { UPGRADES } from "../progression/upgrades.ts";
import type { DeskHost } from "./desk.ts";
import type { EventDesk } from "./event-desk.ts";
import type { MailDesk } from "./mail-desk.ts";
import type { MissionDesk } from "./mission-desk.ts";
import type { ResearchDesk } from "./research-desk.ts";
import type { TournamentDesk } from "./tournament-desk.ts";
import type { ArcanaDesk } from "./arcana-desk.ts";
import { codexNews } from "../codex/codex.ts";

/** Where a Notice can show: the tabs (`upgrades`, `gear`, `research`,
 * `deck`, `shop`), the forest's Goals button, the run's Research button,
 * the menu's Codex button (`codex`) and the hamburger (`run-menu`), and the tabs inside pages (the
 * Inspiration and Breakthrough trees', the Research page's Training tab and the
 * Gear page's Equipment and Arcana tabs). */
export type NoticeSpot =
  | "upgrades" | "gear" | "research" | "deck" | "shop" | "goals" | "run-research" | "codex" | "run-menu"
  | "inspiration" | "breakthrough" | "training" | "equipment" | "arcana";

/** What the player can be shown, clearing the Notices it answers: a page
 * opened, or a tab inside one. */
export type NoticeView = "upgrades" | "gear" | "equipment" | "research" | "training" | "deck" | "inspiration" | "breakthrough" | "goals" | "arcana";

/** What the Notices read from the game besides the save: the desks that
 * keep their own Notices, the Archives, and whether a skill can be bought. */
export interface NoticeHost extends DeskHost {
  readonly research: Pick<ResearchDesk, "idle" | "events">;
  readonly missions: Pick<MissionDesk, "waiting">;
  readonly events: Pick<EventDesk, "waiting" | "unlocked">;
  readonly tournament: Pick<TournamentDesk, "waiting" | "unlocked">;
  readonly arcana: Pick<ArcanaDesk, "held">;
  readonly mail: Pick<MailDesk, "recent" | "unread">;
  readonly skills: Pick<SkillDesk, "canBuy">;
}

/** The Notices (the game's `notices`): whether each tab and button wears
 * its dot, and showing the player a page or tab, which clears the dots it
 * answers until the next thing new. The only writer of what has been seen
 * (`save.seen`, `treeNotices`, `equipment.seen`, and the Upgrades and Gear
 * tabs' first visits in `save.tutorials`). The Missions, Events, Mail and
 * Tournament desks keep their own (`waiting`), read here for the hamburger. */
export class NoticeDesk {
  constructor(private host: NoticeHost) {}

  private get save() {
    return this.host.save;
  }

  /** Whether `spot` wears its dot now. */
  waiting(spot: NoticeSpot): boolean {
    const save = this.save, host = this.host;
    switch (spot) {
      case "upgrades": return this.firstInspiration || this.tree("inspiration") || this.tree("breakthrough") || this.upgradePoints() > 0;
      case "gear": return this.firstGear || equipmentWaiting(save) || this.firstArcana;
      // The Archives lesson's dot waits until the Research page is opened.
      case "research": return trainingWaiting(save) || (!!save.upgrades.trainers && !save.tutorials.trainerGift) || (!!save.upgrades.archives && !save.tutorials.research && !save.tutorials.archives);
      case "deck": {
        // A new Deck lesson waits behind the tab until it is done, as does a
        // card not yet shown or a card level gained since the page last showed.
        const { deck, addCard } = save.tutorials;
        return !deck || (!!save.upgrades.buildout && !addCard) || this.newCard || this.cardLevelNews;
      }
      case "shop": {
        const now = estimatedServerTime(save.shop.clock, host.clock());
        return OFFERS.some((o) => o.period === 1 && !refusal(save, o, now));
      }
      case "goals": return goalsWaiting(save);
      case "run-research": return !host.run.outside && this.researchNews;
      // The Codex's dots: a category opened and not yet shown, a hint not yet read.
      case "codex": return codexNews({ save, inside: !host.run.outside, tournament: host.tournament.unlocked, events: host.events.unlocked, held: host.arcana.held.map((h) => h.id) });
      // The hamburger wears the dots of the buttons folded away in its menu:
      // Missions and the Codex always; inside a run Research, the Tournament's
      // and Events'; in the forest Mail.
      case "run-menu": return host.missions.waiting || this.waiting("codex") || (host.run.outside
        ? host.mail.recent.length > 0 && host.mail.unread
        : this.waiting("run-research") || host.tournament.waiting || host.events.waiting);
      case "inspiration": case "breakthrough": return this.tree(spot);
      case "training": return trainingWaiting(save) && levelForXp(save.xp) > save.seen.training;
      case "equipment": return equipmentWaiting(save);
      case "arcana": return this.firstArcana;
    }
  }

  /** Records that the player was shown `view`, clearing the dots it
   * answers; whether that changed what has been seen. */
  shown(view: NoticeView): boolean {
    const save = this.save, seen = save.seen;
    switch (view) {
      case "upgrades": return this.firstInspiration && (save.tutorials.upgrades = true);
      case "gear": return this.firstGear && (save.tutorials.gear = true);
      case "equipment": return !save.equipment.seen && (save.equipment.seen = true);
      // Opening the Goals page ends the forest's lesson leading there.
      case "goals": return !save.tutorials.goals && (save.tutorials.goals = true);
      case "arcana": return !save.tutorials.arcana && (save.tutorials.arcana = true);
      case "research": {
        // Opening the Research page leads the Archives lesson on to its note there.
        if (save.upgrades.archives) save.tutorials.research = true;
        const level = levelForXp(save.xp), archives = this.host.research.events;
        const changed = seen.level !== level || seen.archives !== archives;
        seen.level = level;
        seen.archives = archives;
        return changed;
      }
      case "training": {
        const level = levelForXp(save.xp), changed = seen.training !== level;
        seen.training = level;
        return changed;
      }
      case "deck": {
        const cards = deckCards(save.upgrades, save.goals), levels = totalCardLevels(save);
        const changed = cards.length !== seen.cards.length || cards.some((id) => !seen.cards.includes(id)) || levels !== seen.cardLevels;
        seen.cards = cards;
        seen.cardLevels = levels;
        return changed;
      }
      case "inspiration": case "breakthrough": {
        const changed = save.treeNotices[view];
        save.treeNotices[view] = false;
        return changed;
      }
    }
  }

  /** The number the Deck tab's dot shows while it shows: the deck's cards
   * the Deck page hasn't shown since they were earned, and the cards ready
   * to ascend, with the skill that lets them and the Rubies and Gems to pay for it. */
  deckCount(): number {
    const save = this.save, cards = deckCards(save.upgrades, save.goals);
    const ascends = (id: CardId) => {
      const next = nextAscension(save, id);
      return !!next && save.upgrades[next.skill] > 0 && readyToAscend(save, id) && save.rubies >= next.rubies && save.gems >= next.gems;
    };
    return cards.filter((id) => !save.seen.cards.includes(id)).length + cards.filter(ascends).length;
  }

  /** The number the Upgrades tab's dot shows in the forest: the Inspiration
   * and Breakthrough held, each while its tree has a skill left to learn
   * (none inside a run, nor once every open skill is mastered). */
  upgradePoints(): number {
    if (!this.host.run.outside) return 0;
    const save = this.save, goals = goalCheck(save);
    const toLearn = (tree: NoticeTree) => TREES.find((t) => t.id === tree)!.nodes.some((n) =>
      skillAvailable(n.id, save.upgrades, goals) && save.upgrades[n.id] < UPGRADES.find((u) => u.id === n.id)!.max);
    const held = (toLearn("inspiration") ? save.tower.inspiration : 0) + (toLearn("breakthrough") ? save.breakthrough : 0);
    return Math.max(0, Math.floor(held));
  }

  /** Whether card `id` wears NEW on the Deck page: in the deck, and not yet
   * met there. */
  isNew(id: CardId): boolean {
    return !this.save.seen.met.includes(id);
  }

  /** Records that the player met card `id` on the Deck page (pressed it
   * for its details, moved it, put it in the hand or gave it a badge),
   * taking its NEW away; whether that changed what has been seen. */
  met(id: CardId): boolean {
    if (!this.isNew(id)) return false;
    this.save.seen.met.push(id);
    return true;
  }

  /** A card has levelled up since the Deck page last showed. */
  private get cardLevelNews() {
    return !!this.save.upgrades.combatStance && totalCardLevels(this.save) > this.save.seen.cardLevels;
  }

  /** The first Inspiration has been earned (so the run that paid it has
   * ended by the time the tabs show) and the Upgrades page hasn't been
   * opened since. */
  private get firstInspiration() {
    return !this.save.tutorials.upgrades && this.save.tower.inspiration > 0;
  }

  /** A provision is open and the Gear page hasn't been opened since. */
  private get firstGear() {
    return !this.save.tutorials.gear && provisionsOpen(this.save);
  }

  /** Arcana has opened and its tab hasn't shown since. */
  private get firstArcana() {
    return !this.save.tutorials.arcana && arcanaOpen(this.save);
  }

  /** In the forest, after a run that earned `tree`'s currency (Inspiration
   * from the Tower, Breakthrough from the Delve), while a skill in it can be
   * bought (so never while the tree is locked), until that tree shows. */
  private tree(tree: NoticeTree) {
    return this.save.treeNotices[tree] && !!this.host.run.outside &&
      TREES.find((t) => t.id === tree)!.nodes.some((n) => this.host.skills.canBuy(n.id));
  }

  /** The deck holds a card (from a skill, a Goal or anywhere else) the
   * Deck page hasn't shown since it was earned. */
  private get newCard() {
    return !!this.save.upgrades.combatStance && deckCards(this.save.upgrades, this.save.goals).some((id) => !this.save.seen.cards.includes(id));
  }

  /** Training points can be spent and the hero has levelled up since the
   * Research page was last shown, or an archivist stands idle and research
   * has completed (or an archivist been hired) since. */
  private get researchNews() {
    const save = this.save, seen = save.seen, research = this.host.research;
    return (trainingWaiting(save) && levelForXp(save.xp) > seen.level) || (research.idle && research.events > seen.archives);
  }
}
