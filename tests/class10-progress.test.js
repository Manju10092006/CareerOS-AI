const assert = require("node:assert/strict");
const test = require("node:test");
const {
  canProceed, loadProgress, saveProgress, STORAGE_KEY, LEGACY_KEY
} = require("../guidance/progress.js");

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
}

const completeProfile = {
  name: "Synthetic Student", role: "student", city: "hyderabad",
  board: "state", budget: "mid", interests: ["ai"], goals: ["engineer"]
};

test("initial assessment has no prefilled name and is not complete", () => {
  const loaded = loadProgress(memoryStorage());
  assert.equal(loaded.step, 0);
  assert.equal(loaded.completed, false);
  assert.equal(loaded.profile.name, "");
  assert.equal(canProceed({ ...loaded.profile, name: "   ", role: "student" }, 0), false);
});

test("partial answers and current phase survive reload without opening results", () => {
  const storage = memoryStorage();
  assert.equal(saveProgress(storage, { profile: { ...completeProfile, interests: [] }, step: 3 }), true);
  const loaded = loadProgress(storage);
  assert.equal(loaded.step, 3);
  assert.equal(loaded.completed, false);
  assert.equal(loaded.profile.board, "state");
  assert.equal(canProceed(loaded.profile, loaded.step), false);
});

test("a previous unversioned profile is recovered as an editable draft, not results", () => {
  const loaded = loadProgress(memoryStorage({ [LEGACY_KEY]: JSON.stringify(completeProfile) }));
  assert.equal(loaded.profile.name, completeProfile.name);
  assert.equal(loaded.step, 0);
  assert.equal(loaded.completed, false);
});

test("completed results require both all core answers and the completion flag", () => {
  const storage = memoryStorage();
  saveProgress(storage, { profile: completeProfile, step: 4, completed: true });
  assert.equal(loadProgress(storage).completed, true);
  saveProgress(storage, { profile: completeProfile, step: 4, completed: false });
  assert.equal(loadProgress(storage).completed, false);
  storage.setItem(STORAGE_KEY, JSON.stringify({ profile: { ...completeProfile, goals: [] }, step: 4, completed: true }));
  assert.equal(loadProgress(storage).completed, false);
  assert.equal(loadProgress(storage).step, 3);
});

test("invalid saved JSON and inaccessible storage do not crash guidance", () => {
  assert.equal(loadProgress(memoryStorage({ [STORAGE_KEY]: "{oops" })).step, 0);
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(loadProgress(blocked).completed, false);
  assert.equal(saveProgress(blocked, { profile: completeProfile, step: 4 }), false);
  assert.equal(saveProgress(null, {}), false);
});

test("clear removes both versions without touching unrelated storage", () => {
  const { clearProgress } = require("../guidance/progress.js");
  const data = new Map([[STORAGE_KEY, "{}"], [LEGACY_KEY, JSON.stringify(completeProfile)], ["unrelated", "keep"]]);
  const storage = { removeItem: key => data.delete(key), getItem: key => data.get(key) ?? null };
  assert.equal(clearProgress(storage), true);
  assert.deepEqual([...data], [["unrelated", "keep"]]);
  assert.equal(loadProgress(storage).profile.name, "");
});

test("clear reports partial denial and still attempts both removals", () => {
  const { clearProgress } = require("../guidance/progress.js");
  const attempted = [];
  const storage = {
    removeItem(key) { attempted.push(key); if (key === LEGACY_KEY) throw new Error("denied"); },
    getItem() { return null; }
  };
  assert.equal(clearProgress(storage), false);
  assert.deepEqual(attempted, [LEGACY_KEY, STORAGE_KEY]);
  assert.equal(clearProgress(null), false);
});
