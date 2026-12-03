import { test } from "node:test";
import assert from "node:assert/strict";
import { currencyHelp } from "../src/ui/currency-help.ts";
import { defaults } from "../src/save/save.ts";

test("the currency help tells the slower rates only once the player has climbed past them", () => {
  const save = defaults();
  const lines = (tree: "inspiration" | "breakthrough") => currencyHelp(save, tree).body;
  assert.doesNotMatch(lines("inspiration"), /Past floor/);
  assert.match(lines("inspiration"), /earns \+1 bonus Inspiration, once per set in each tower/);
  save.tower.tierRecords["2"] = { best: 100, reached: 100 };
  assert.match(lines("inspiration"), /Past floor 100, every 10 floors earns \+1 Inspiration/);
  assert.doesNotMatch(lines("inspiration"), /Past floor 1,000/);
  save.tower.best = 1000;
  assert.match(lines("inspiration"), /Past floor 1,000, every 100 floors earns \+1 Inspiration, up to floor 10,000/);
});

test("the Breakthrough help says a point comes from each Tower Goal claimed, and none from premium rewards", () => {
  const help = currencyHelp(defaults(), "breakthrough");
  assert.equal(help.title, "Earning Breakthrough Points");
  assert.match(help.body, /You get \+1 for each Goal reward you claim/);
  assert.match(help.body, /Premium rewards pay no Breakthrough points/);
  assert.doesNotMatch(help.body, /depth/i);
});
