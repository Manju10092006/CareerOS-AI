const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JOSAA = 'https://josaa.nic.in/or-cr/';

function loadClass12() {
  const dir = path.join(__dirname, '../class-12');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const [, script] = html.match(/<script src="\/class-12\/(app\.compiled\.js)"><\/script>/);
  const slots = new Map();
  let current;
  let cursor;
  let entry;
  const React = {
    useState(initial) {
      const state = slots.get(current);
      const i = cursor++;
      if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial;
      return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }];
    },
    useEffect() {},
    createElement: (type, props, ...children) => ({ type, props: props || {}, children })
  };
  vm.runInNewContext(fs.readFileSync(path.join(dir, script), 'utf8'), {
    React, ReactDOM: { createRoot: () => ({ render(element) { entry = element; } }) },
    document: { getElementById: () => ({}) }
  });
  function render(element) {
    current = element.type;
    cursor = 0;
    if (!slots.has(current)) slots.set(current, []);
    return element.type(element.props);
  }
  const onboarding = render(entry);
  onboarding.props.onComplete({ stream: 'pcm', board: 'cbse', marks: 82, name: 'Fixture Student' });
  const dashboard = () => render(entry);
  const view = id => {
    dashboard().children[0].props.onChange(id);
    return dashboard().children[1].children[1].children[0];
  };
  return { view, render };
}

const walk = function* (value) {
  if (Array.isArray(value)) {
    for (const item of value) yield* walk(item);
  } else if (value && typeof value === 'object') {
    yield value;
    yield* walk(value.children);
  }
};
const words = value => Array.isArray(value) ? value.map(words).join(' ') :
  value && typeof value === 'object' ? words(value.children) :
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';
function officialRanks(panel) {
  const link = [...walk(panel)].find(node => node.type === 'a' && node.props.href === JOSAA);
  assert.ok(link, 'official JoSAA link is present');
  assert.match(words(link), /official JoSAA opening and closing ranks/i);
  assert.equal(link.props.target, '_blank');
  assert.equal(link.props.rel, 'noopener noreferrer');
}

test('Class 12 College Finder browses examples without collecting scores or issuing admission verdicts', () => {
  const { view, render } = loadClass12();
  const finder = view('colleges');
  let rendered = render(finder);
  assert.match(words(rendered), /College Finder/);
  const selects = [...walk(rendered)].filter(node => node.type === 'select');
  assert.equal(selects.length, 2);
  selects[0].props.onChange({ target: { value: 'jee_adv' } });
  rendered = render(finder);
  const nodes = [...walk(rendered)];
  assert.ok(!nodes.some(node => node.type === 'input'), 'no score, rank or category inputs');
  assert.match(words(rendered), /IIT Bombay/);
  assert.doesNotMatch(words(rendered), /\b(?:670|660|Safe Bet|Moderate|Reach)\b/);
  const admissions = nodes.find(node => node.type.name === 'AdmissionsSources');
  const panel = render(admissions);
  officialRanks(panel);
  assert.match(words(panel), /Cutoff comparisons unavailable/);
  assert.match(words(panel), /Past ranks do not guarantee admission/);
  const save = nodes.find(node => node.props['aria-label'] === 'Shortlist IIT Bombay');
  assert.equal(save.props['aria-pressed'], false);
  save.props.onClick();
  assert.equal([...walk(render(finder))].find(node => node.props['aria-label'] === 'Shortlist IIT Bombay').props['aria-pressed'], true);
  nodes.filter(node => node.type === 'select')[0].props.onChange({ target: { value: 'neet' } });
  rendered = render(finder);
  const neetPanel = render([...walk(rendered)].find(node => node.type.name === 'AdmissionsSources'));
  assert.ok(![...walk(neetPanel)].some(node => node.type === 'a' && node.props.href === JOSAA));
  assert.match(words(neetPanel), /NEET.*official website/);
  assert.doesNotMatch(words(rendered), /IIT Bombay/);
  nodes.filter(node => node.type === 'select')[0].props.onChange({ target: { value: 'nda' } });
  assert.match(words(render(finder)), /No college examples are listed for this exam/);
});

test('Class 12 Exam Explorer Cut-offs tab uses the same official source instead of numeric estimates', () => {
  const { view, render } = loadClass12();
  const explorer = view('exams');
  const examCard = [...walk(render(explorer))].find(node =>
    node.props.className?.startsWith('exam-card ') && typeof node.props.onClick === 'function' && /JEE Advanced/.test(words(node)));
  assert.ok(examCard, 'JEE Advanced is selectable');
  examCard.props.onClick();
  const cutoffs = [...walk(render(explorer))].find(node => node.type === 'button' && words(node) === 'Cut-offs');
  assert.ok(cutoffs);
  cutoffs.props.onClick();
  const rendered = render(explorer);
  const admissions = [...walk(rendered)].find(node => node.type.name === 'AdmissionsSources');
  const panel = render(admissions);
  officialRanks(panel);
  assert.doesNotMatch(words(rendered), /Category-wise Cut-offs|Last 2 Years/);
});
