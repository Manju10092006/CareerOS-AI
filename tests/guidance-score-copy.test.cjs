const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

function render(expression) {
  const ctx = vm.createContext({
    document: { getElementById() {} },
    ReactDOM: { createRoot: () => ({ render() {} }) },
    React: { createElement: (_type, _props, ...children) => children, useState: value => [value, () => {}] },
    window: {}
  });
  vm.runInContext("window = globalThis", ctx);
  for (const name of ["progress.js", "scoring-engine.js", "app.compiled.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../guidance", name), "utf8"), ctx);
  }
  const output = vm.runInContext(expression, ctx);
  return output.flat(Infinity).filter(x => typeof x === "string" || typeof x === "number").join("");
}

test("guidance renders rule points, not percentages or fallback matches", () => {
  const card = render(`CollegeCard({ college: { name: "Fixture", boards: [], streams: [], fee: "Check fees" } })`);
  assert.match(card, /Check fees/);
  assert.doesNotMatch(card, /80|%|guidance points/);
  const scored = render(`CollegeCard({ college: { name: "Fixture", boards: [], streams: [], fee: "Check fees", match: 72 } })`);
  assert.match(scored, /72\/100 guidance points/);
  const stream = render(`StreamResultCard({stream:{...streamById("mpc"),score:72},profile:{},openStream(){}})`);
  assert.match(stream, /72\/100Guidance points/);
  assert.doesNotMatch(stream, /72%/);
});

test("subject ratings are not presented as measured aptitude", () => {
  const output = render(`PsychometricPage({ profile: {academics:{math:4}} })`);
  assert.match(output, /not a personality or aptitude test/);
  assert.match(output, /4\/10Math/);
  assert.match(output, /Not ratedScience/);
  assert.doesNotMatch(output, /Scientific assessment|80-question|7\/10/);
});
