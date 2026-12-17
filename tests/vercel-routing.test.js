const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const configuration = require("../vercel.json");

test("CareerOS Vercel aliases retain their explicit static HTML destinations", () => {
  assert.equal(configuration.cleanUrls, false);
  assert.equal(configuration.trailingSlash, false);
  const rewrites = new Map(configuration.rewrites.map(({ source, destination }) => [source, destination]));
  assert.equal(rewrites.get("/guidance"), "/guidance/index.html");
  assert.equal(rewrites.get("/class-12"), "/class-12/index.html");
  assert.equal(rewrites.get("/graduate/dashboard"), "/client/src/pages/dashboard/index.html");
  for (const destination of rewrites.values()) {
    assert.ok(destination.endsWith(".html"), destination);
    assert.ok(fs.statSync(path.join(__dirname, "..", destination)).isFile(), destination);
  }
});
