import type { Game } from "../state.ts";
import type { ConfirmPrompt } from "./dialogs.ts";
import type { AdGrant, AdOffer } from "./ads-watch.ts";

/** Every page. Tower and Delve both show the board (the tab bar's one
 * mode button, `board`, opens the active mode's). */
export type Tab = "tower" | "delve" | "deck" | "gear" | "upgrades" | "research" | "settings" | "shop" | "goals" | "tournament" | "missions" | "events" | "relics" | "shrines" | "codex";
export const isBoard = (id: string): id is "tower" | "delve" => id === "tower" || id === "delve";

/** The game as pages see it: its state to read (a page may change a setting
 * or a purchase in the save, never swap the save, run or mode), and the
 * commands that change the rest: its own, and those of its desks (Training,
 * skills, the Shop, themes, the Archives, the Deck, Gear and Equipment). */
export type PageGame = Readonly<Pick<Game, "mode" | "run" | "world" | "save" | "fallen" | "fights" | "handStuck" | "stepRules" | "enemyGold" | "chestGold" | "free" | "maxSpeed" | "stepsPerSecond" | "canBeginTournament" | "delveOpen" | "sparksLeft" | "trainingView" | "archivesLesson" | "trainingLesson" | "introSkill" | "introBought" | "storyWaits" | "provisionsLesson" | "arcanaLesson" | "arcana" | "crit">> &
  Pick<
    Game,
    | "acceptDefeat" | "stuckReport" | "cardText" | "tapHtml" | "retry" | "retryHeight" | "eraseAll" | "replaceSave" | "finish" | "setDevMode" | "setAccessAll"
    | "claimGoal" | "warp" | "clock" | "toDelveForest" | "finishArchivesLesson" | "finishTrainingLesson" | "reshapeForest"
    | "training" | "skills" | "shop" | "ads" | "themes" | "research" | "deck" | "cards" | "badges" | "gear" | "equipment" | "forge" | "tournament" | "mail" | "missions" | "events" | "familiars" | "shrine" | "notices" | "catacombs"
  >;

/** What pages and dialogs need from the app around them. */
export interface AppContext {
  readonly game: PageGame;
  /** The one shared dialog element. */
  readonly modal: HTMLDialogElement;
  /** Persists the save, reporting unavailable storage in the status line. */
  save(): void;
  /** The returned hero's tile center in viewport pixels. */
  returnPoint?(): { x: number; y: number };
  /** Refreshes the HUD from game state (and saves, and shows the defeat dialog while the hero lies fallen). */
  update(): void;
  /** Re-renders the current page. */
  renderPage(): void;
  navigate(tab: string): void;
  /** Shows a confirm dialog that runs `action` if the player confirms. */
  confirm(prompt: ConfirmPrompt, action: () => void): void;
  /** Shows the welcome's choice of hero avatar, as a new profile does. */
  welcomeHero?(): void;
  /** An ad button pressed: the Ads Watch dialog offers `shown`, and `grant`
   * pays it once the ad is watched; with Ad-Disable owned, `grant` pays at
   * once (ui/ads-watch.ts). */
  watchAd(shown: AdOffer, grant: AdGrant): void;
}
