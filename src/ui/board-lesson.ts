import { play } from "../sound.ts";
import type { BoardLesson, Game } from "../state.ts";
import { el, POINTER_SVG } from "./dom.ts";
import { DEATH_LOOP, drawLoopFrame } from "./death-loop.ts";
import { TRAINER_GEMS } from "../progression/training-jobs.ts";

// The lessons on the board (`game.boardLesson`): a note over the top of the
// board. Inside a run the tutorials' pointing hand shows the card to press
// (STAIRS on the first run, then KEY and DOOR) and, while the hand is stuck,
// End Run flashes slowly; in the forest the hand shows the button to press
// next, the Upgrades tab, Enter, the Research tab (once the Archives skill is
// owned, and the first time training points wait to be spent), the Deck tab, the sign down the path to the
// Delve or, once a first provision is open, the Gear tab, and the Goals
// button while a Goal waits. On floor 4 before Auto-Climb is owned,
// `autoClimbHint` holds the hero and says ending the climb unlocks it.
// Back in the forest after the first climb, `story` tells the world's
// premise (`STORY`) a note at a time, each tap drawing more of the time
// loop's infinity trace in its header, before any other forest lesson.
// The first climb after a Traveler's elixir is bought, `elixir` holds the
// hero and points at the elixir's button, saying each climb carries it.
// Only `story`, `enter`, `autoClimbHint`, `autoClimb` and `elixir` are dismissed by tapping their notes; the others wait
// on what they ask for (`cards` on the Deck page, which takes the lesson on).
// Each hand sits inside what it points at.

/** The provisions lesson's note, on the board and the Upgrades page alike. */
export const PROVISIONS_NOTE = { title: "Provisions unlocked.", text: "Tap the Gear tab to buy provisions with Gold. They're limited-use items you take into every climb. Tap one next to the board when you need it." };

/** The `story` lesson's notes, tapped through one after the other. */
export const STORY = [
  "The young, unprepared adventurer was gifted with the divine Chrono Anchor and can now move their soul backwards in time!",
  "Guide them to make the most of each tower climb to gain inspiration and resources.",
  "Use your gains to upgrade your abilities for future climbs.",
  "Unlock permanent powers and knowledge that stay with you across time in the world.",
];
/** How long each story note's share of the infinity trace takes to draw (ms). */
const STORY_TRACE_MS = 700;
/** The story note showing, kept while the board is left and come back to. */
let storyPage = 0;
/** The last frame of the infinity trace drawn by story note `page`: the
 * trace grows with each note, closing on the last. */
const storyFrame = (page: number) => Math.round(((page + 1) / STORY.length) * (DEATH_LOOP.frames - 1));

/** The story note's header, its text and its count. */
function storyHtml(page: number) {
  const last = page === STORY.length - 1;
  return `<canvas class="story-loop" width="${DEATH_LOOP.width}" height="${DEATH_LOOP.height}" aria-hidden="true"></canvas>` +
    `<p class="story-text">${STORY[page]}</p><small>${last ? "Tap to begin" : "Tap to continue"} · ${page + 1}/${STORY.length}</small>`;
}

/** Draws the trace in `note`'s header from the end of the note before's
 * share to the end of note `page`'s (at once with Reduce Motion). */
function traceStory(note: HTMLElement, page: number, reduceMotion: boolean) {
  const ctx = note.querySelector<HTMLCanvasElement>(".story-loop")?.getContext("2d");
  if (!ctx) return;
  const from = page ? storyFrame(page - 1) : 0, to = storyFrame(page);
  let begin = performance.now();
  const draw = (now: number) => {
    if (!note.isConnected || note.dataset.page !== String(page)) return;
    // The trace waits under a dialog (the death loop's black after the first climb).
    if (document.querySelector("dialog[open]")) begin = now;
    const t = reduceMotion ? 1 : Math.max(0, Math.min(1, (now - begin) / STORY_TRACE_MS));
    drawLoopFrame(ctx, Math.round(from + (to - from) * t));
    if (t < 1) requestAnimationFrame(draw);
  };
  draw(begin);
}

const NOTES: Record<Exclude<BoardLesson, "story">, { greeting?: string; title: string; text?: string }> = {
  climb: { greeting: "Welcome, adventurer!", title: "Tap the Stairs card to climb.", text: "Each card in your hand sends the hero toward what it names. Climb the Tower to gain Inspiration, XP and resources." },
  keys: { title: "Tap Key and Door to collect keys and open doors.", text: "Key heads for the closest key, and Door for a door your keys open, or a Wooden Door your HP can break down." },
  autoClimbHint: { title: "You can end the climb now to unlock Auto-Climb.", text: "End the climb from the menu, then spend an Inspiration point on Auto-Climb on the Inspiration tree. Your hand then plays by itself." },
  autoClimb: { title: "Auto-Climb moves the hero for you.", text: "The hero heads for the target of the first card in your hand with an open path to it. You can still tap a card to prioritize its target." },
  stuck: { title: "No card can take you further.", text: "The Inspiration this climb earned unlocks new abilities to climb higher. Tap End Climb, then spend your points on the Inspiration tree." },
  enemy: { title: "An enemy blocks the way.", text: "Unlock the Enemy card on the Inspiration tree to fight it. Tap End Climb to go spend your Inspiration." },
  upgrades: { title: "Spend your Inspiration.", text: "Open Upgrades: the Inspiration tree's skills give you new abilities." },
  enter: { title: "Tap Enter to start climbing the tower." },
  research: { title: "Research unlocked.", text: "Tap the Research tab to open the Research menu." },
  trainingPoints: { title: "Training points to spend.", text: "After levelling up, you can spend points to increase your stats. Tap the Research tab to train." },
  trainers: { title: "Trainers unlocked.", text: "Tap the Research tab to hire your first trainer." },
  hire: { title: "Hire your first trainer.", text: `Tap the Research tab to hire a trainer for ${TRAINER_GEMS[0]} Gems.` },
  delve: { title: "The Delve is open: follow the path down and enter its cave." },
  goals: { title: "Tower Goals are ready to claim.", text: "Every ten floors climbed pays a Goal reward. Tap Goals to claim yours." },
  provisions: PROVISIONS_NOTE,
  arcana: { title: "Spend Arcanite to obtain and upgrade Arcana - mighty spells that unlock new powers." },
  elixir: { title: "You have 1 elixir to use each climb.", text: "Tap it to restore your HP." },
};
/** The elixir lesson's title, by the elixirs each climb carries. */
const elixirTitle = (owned: number) => owned === 1 ? NOTES.elixir.title : `You have ${owned} elixirs to use each climb.`;

/** What each lesson's pointing hands point at, and from where (the
 * pointer's class): the hand cards from above, Enter from below, the tabs
 * (the Tower tab's `back`, from the Upgrades page, and the Gear tab's
 * `provisions` there too) and the forest's sign from above. */
function targets(lesson: BoardLesson | "back"): HTMLElement[] {
  const card = (id: string) => document.querySelector<HTMLElement>(`#hand .hand-card[data-card="${id}"]`);
  const tab = (id: string) => document.querySelector<HTMLElement>(`nav [data-tab="${id}"]`);
  const found = {
    story: [], climb: [card("stairs")], keys: [card("key"), card("door")], autoClimbHint: [], autoClimb: [], stuck: [], enemy: [],
    upgrades: [tab("upgrades")], enter: [el("enter-run")], research: [tab("research")], trainers: [tab("research")], hire: [tab("research")], trainingPoints: [tab("research")], cards: [tab("deck")], goals: [el("section-pick")], delve: [el("forest-sign")], provisions: [tab("gear")], arcana: [tab("gear")], back: [tab("board")], elixir: [el("heal-stat")],
  }[lesson] as (HTMLElement | null)[];
  return found.filter((t): t is HTMLElement => !!t);
}

/** Whether the hand on the Tower tab, back to the entrance after a first
 * skill is bought on the Upgrades page, has been answered: set once the
 * Tower tab is pressed, cleared by the next first skill bought. */
let backAnswered = false;
/** A first skill was just bought (Door & Key, then Enemy): the hand points
 * at the Tower tab until it is pressed. */
let backAfterBuy = false;
export function pointBack() {
  backAfterBuy = true;
  backAnswered = false;
}
/** The Tower tab was pressed: the hand pointing back at it goes. */
export function towerTabPressed() {
  backAfterBuy = false;
  backAnswered = true;
}

/** Shows the waiting lesson's note (and its hands) while the board shows,
 * and removes them otherwise; on the Upgrades page (`onUpgrades`), once a
 * first skill is bought, a hand points at the Tower tab, back to the
 * entrance, until that tab is pressed (`pointBack`, `towerTabPressed`), and once a first provision is open, at the Gear tab (the page
 * writes the note). `dismissed` runs after a tap on a note that dismisses.
 * Whatever holds the player is held to afterwards (`holdLesson`). */
export function renderBoardLesson(game: Game, onBoard: boolean, dismissed: () => void, onUpgrades = false) {
  drawLesson(game, onBoard, dismissed, onUpgrades);
  holdLesson();
}

/** Leaves only what the waiting lesson asks for to press: the story's
 * note, what the open page marks `data-lesson-hold` (the trainers lesson's
 * Claim, then the first trainer's button), or the tabs while a forest
 * lesson leads to one (`holdTabs`). A page that redraws what is held calls
 * it again, since new elements aren't held yet. */
export function holdLesson() {
  holdAround(document.querySelector<HTMLElement>("#board-frame > .story-tip")
    ?? document.querySelector<HTMLElement>(".page.active [data-lesson-hold]")
    ?? (tabsHeld ? document.querySelector<HTMLElement>(".shell > nav") : null));
}
/** Whether a forest lesson leaves only the tab bar to press. */
let tabsHeld = false;
export function holdTabs(on: boolean) {
  tabsHeld = on;
  holdLesson();
}

/** What `holdAround` made inert, given back when the hold ends or moves. */
let held: HTMLElement[] = [];
/** Makes everything in the shell inert but `keep` and what holds it: each
 * sibling of `keep` and of each of its ancestors up to `.shell`, so only
 * `keep` takes presses and keys (the dialogs, outside the shell, still
 * do); null ends the hold. */
function holdAround(keep: HTMLElement | null) {
  for (const part of held) part.inert = false;
  held = [];
  for (let node: HTMLElement | null = keep; node?.parentElement && !node.classList.contains("shell"); node = node.parentElement)
    for (const sibling of node.parentElement.children)
      if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
        sibling.inert = true;
        held.push(sibling);
      }
}

function drawLesson(game: Game, onBoard: boolean, dismissed: () => void, onUpgrades: boolean) {
  const lesson = onBoard ? game.boardLesson : null, frame = el("board-frame");
  // The Catacomb screen's lessons are its own (catacomb-view.ts).
  let note = frame.querySelector<HTMLElement>(".board-tip:not(.catacomb-lesson)");
  if (note && note.dataset.lesson !== lesson) {
    note.remove();
    note = null;
  }
  // While the hand is stuck, End Run flashes until it is pressed.
  el("stuck-end-run").classList.toggle("lesson-flash", lesson === "stuck" || lesson === "enemy");
  const pointsBack = !backAnswered && (backAfterBuy || !!game.introBought);
  const back = !onUpgrades ? null : pointsBack ? "back" : game.provisionsLesson ? "provisions" : null, shown = lesson ?? back;
  const wanted = lesson ? targets(lesson) : back ? targets(back) : [];
  document.querySelectorAll<HTMLElement>(".forest-pointer").forEach((p) => {
    if (p.dataset.lesson !== shown || !wanted.includes(p.parentElement!)) p.remove();
  });
  for (const target of wanted) {
    if (target.querySelector(":scope > .forest-pointer")) continue;
    target.insertAdjacentHTML("beforeend", `<span class="forest-pointer ${shown}${game.save.settings.reduceMotion ? " still" : ""}" data-lesson="${shown}">${POINTER_SVG}</span>`);
  }
  if (!lesson) return;
  if (!note && lesson === "story") {
    const reduceMotion = game.save.settings.reduceMotion;
    // The story begins the game; picked up part way through, it only goes on.
    if (storyPage === 0) play("tutorialStart");
    frame.insertAdjacentHTML("beforeend", `<button type="button" class="board-tip dismissable story-tip" data-lesson="story" data-page="${storyPage}" aria-live="polite">${storyHtml(storyPage)}</button>`);
    const story = frame.querySelector<HTMLElement>(".board-tip")!;
    // The only thing left to press: Enter and Space go on from the keyboard too.
    story.focus({ preventScroll: true });
    traceStory(story, storyPage, reduceMotion);
    story.onclick = () => {
      if (storyPage < STORY.length - 1) {
        story.dataset.page = String(++storyPage);
        story.innerHTML = storyHtml(storyPage);
        return traceStory(story, storyPage, reduceMotion);
      }
      if (game.dismissLesson()) dismissed();
    };
    return;
  }
  if (!note && lesson !== "story") {
    const { greeting, text } = NOTES[lesson], title = lesson === "elixir" ? elixirTitle(game.save.provisions.heal) : NOTES[lesson].title, body = `${greeting ? `<b>${greeting}</b>` : ""}<b>${title}</b>${text ? `<p>${text}</p>` : ""}`;
    frame.insertAdjacentHTML("beforeend", lesson !== "enter" && lesson !== "autoClimb" && lesson !== "autoClimbHint" && lesson !== "elixir"
      ? `<div class="board-tip" role="status" data-lesson="${lesson}">${body}</div>`
      : `<button type="button" class="board-tip dismissable" data-lesson="${lesson}">${body}<small>Tap to dismiss</small></button>`);
    note = frame.querySelector<HTMLElement>(".board-tip:not(.catacomb-lesson)")!;
    note.onclick = () => {
      if (game.dismissLesson()) dismissed();
    };
  }
}
