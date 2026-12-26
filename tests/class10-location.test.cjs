const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const served = fs.readFileSync(path.join(root, "guidance/app.compiled.js"), "utf8");
const source = fs.readFileSync(path.join(root, "guidance/app.js"), "utf8");
const extract = text => text.slice(text.indexOf("function CityStep("), text.indexOf("function BoardBudgetStep("));
const component = extract(served);
const cities = [
  { id: "hyderabad", name: "Hyderabad", state: "Telangana" },
  { id: "pune", name: "Pune", state: "Maharashtra" },
  { id: "delhi", name: "Delhi", state: "Delhi" }
];

// Execute the actual served City's event handlers with deterministic hook/DOM
// and geolocation fixtures. Never request a browser's actual location.
function fixture(mode = "available") {
  let profile = { city: "hyderabad" };
  let requestCalls = [];
  let updates = [];
  let state = [];
  let cursor = 0;
  let cleanup;
  let ref;
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useLayoutEffect: (effect) => { if (!cleanup) cleanup = effect(); },
  };
  const navigator = mode === "unavailable" ? {} : {
    geolocation: {
      getCurrentPosition(ok, error, options) {
        if (mode === "throw") throw new Error("fixture error");
        requestCalls.push({ ok, error, options });
      }
    }
  };
  const context = {
    React, CITIES: cities, navigator, Icon() {}, CityVisual() {},
    nearestCity: ([lat]) => cities[lat],
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = value; }];
    },
    useRef(initial) { return ref || (ref = { current: initial }); },
  };
  vm.createContext(context);
  vm.runInContext(component, context);

  function walk(value) {
    if (Array.isArray(value)) return value.flatMap(walk);
    if (!value || typeof value !== "object") return [];
    return [value, ...walk(value.children || [])];
  }
  const render = () => {
    cursor = 0;
    return walk(context.CityStep({
      profile, updateProfile: patch => { updates.push(patch.city); profile = { ...profile, ...patch }; },
    }));
  };
  return {
    requests: requestCalls, updates,
    detect: () => render().find(n => n.type === "button" && n.props.className === "btn btn-ghost").props.onClick(),
    choose: id => render().find(n => n.type === "button" && n.props.key === id).props.onClick(),
    status: () => render().find(n => n.type === "p" && n.props.role === "status")?.children[0],
    unmount: () => { if (cleanup) cleanup(); },
    deliver: (i, city) => requestCalls[i].ok({ coords: { latitude: city, longitude: 0 } }),
    reject: (i, code) => requestCalls[i].error({ code }),
  };
}

test("manual city wins over a pending location callback; only city ID is saved", () => {
  const app = fixture();
  app.detect();
  app.choose("pune");
  app.deliver(0, 2);
  assert.deepEqual(app.updates, ["pune"]);
  assert.equal(app.status(), undefined);
});

test("old request cannot overwrite a newer request, even if it finishes last", () => {
  const app = fixture();
  app.detect();
  app.detect();
  app.deliver(1, 1);
  app.deliver(0, 2);
  app.reject(0, 1);
  assert.deepEqual(app.updates, ["pune"]);
  assert.match(app.status(), /Pune/);
});

test("leaving city step (including clearing answers) invalidates pending callbacks", () => {
  const app = fixture();
  app.detect();
  app.unmount();
  app.deliver(0, 2);
  app.reject(0, 1);
  assert.deepEqual(app.updates, []);
});

test("normal location success, explicit permission denial, timeout and synchronous exception", () => {
  const app = fixture();
  app.detect();
  assert.equal(app.requests[0].options.timeout, 10000);
  app.deliver(0, 1);
  assert.deepEqual(app.updates, ["pune"]);
  assert.match(app.status(), /Pune/);
  app.detect();
  app.reject(1, 1);
  assert.match(app.status(), /permission was blocked/);
  app.detect();
  app.reject(2, 3);
  assert.match(app.status(), /could not be detected/);
  for (const mode of ["throw", "unavailable"]) {
    const unavailable = fixture(mode);
    unavailable.detect();
    assert.match(unavailable.status(), /could not be detected|not available/);
    assert.deepEqual(unavailable.updates, []);
  }
});

test("authored and served async handler blocks stay in sync", () => {
  const block = text => {
    const city = extract(text);
    const begin = city.indexOf("  const locationRequest");
    assert.notEqual(begin, -1);
    const end = city.indexOf("\n  return ", begin);
    return city.slice(begin, end).trim();
  };
  assert.equal(block(source), block(served));
});
