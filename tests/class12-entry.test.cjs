const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('the shipped Class 12 entry opens its local dashboard directly with the completed profile', () => {
  const dir = path.join(__dirname, '../class-12');
  const page = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const [, script] = page.match(/<script src="\/class-12\/(app\.compiled\.js)"><\/script>/);
  let entry;
  let confirmReset = false;
  let cursor = 0;
  const slots = [];
  const React = {
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i], value => { slots[i] = typeof value === "function" ? value(slots[i]) : value; }];
    },
    useEffect() {},
    createElement: (type, props, ...children) => ({ type, props, children })
  };
  const root = {};
  const ReactDOM = { createRoot(node) {
    assert.equal(node, root);
    return { render(element) { entry = element; } };
  } };
  vm.runInNewContext(fs.readFileSync(path.join(dir, script), 'utf8'), {
    React, ReactDOM, window: { confirm: () => confirmReset }, document: { getElementById(id) { assert.equal(id, 'root'); return root; } }
  });
  const first = entry.type();
  assert.equal(first.type.name, 'Onboarding');
  const profile = { stream: 'pcm', board: 'cbse' };
  first.props.onComplete(profile);
  cursor = 0;
  const next = entry.type();
  assert.equal(next.props.className, 'app-shell');
  assert.equal(next.children[0].type.name, 'Sidebar');
  assert.equal(next.children[0].props.profile, profile);
  const render = () => { cursor = 0; return entry.type(); };
  next.children[0].props.onChange('tests');
  render().children[1].children[1].children[0].props.onTestComplete({ score: 99 });
  next.children[0].props.onChange('progress');
  const progress = render();
  assert.equal(progress.children[1].children[1].children[0].props.testHistory.length, 1);
  progress.children[1].children[0].props.onReset();
  assert.equal(render().children[0].props.profile, profile);
  assert.equal(render().children[0].props.active, 'progress');
  assert.equal(render().children[1].children[1].children[0].props.testHistory.length, 1);

  confirmReset = true;
  progress.children[1].children[0].props.onReset();
  const restarted = render();
  assert.equal(restarted.type.name, 'Onboarding');
  const second = { stream: 'pcb', name: 'Second synthetic profile' };
  restarted.props.onComplete(second);
  const secondHome = render();
  assert.equal(secondHome.children[0].props.active, 'home');
  assert.equal(secondHome.children[0].props.profile, second);
  assert.equal(secondHome.children[1].children[1].children[0].props.testHistory.length, 0);
});
