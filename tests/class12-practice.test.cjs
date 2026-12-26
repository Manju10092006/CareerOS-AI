const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(profile) {
  const dir = path.join(__dirname, '../class-12');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const [, script] = html.match(/<script src="\/class-12\/(app\.compiled\.js)"><\/script>/);
  const slots = new Map();
  let current, cursor, entry;
  const React = {
    useState(initial) {
      const state = slots.get(current);
      const i = cursor++;
      if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial;
      return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }];
    },
    useRef(initial) {
      const state = slots.get(current), i = cursor++;
      if (!(i in state)) state[i] = { current: initial };
      return state[i];
    },
    useEffect() {},
    createElement: (type, props, ...children) => ({ type, props: props || {}, children })
  };
  // Keep the bank in its exact order for deterministic checks of question identity.
  const math = Object.create(Math);
  math.random = () => 0.999999;
  const context = vm.createContext({
    React, Math: math, ReactDOM: { createRoot: () => ({ render(element) { entry = element; } }) },
    document: { getElementById: () => ({}) }, window: { confirm: () => true }
  });
  const source = fs.readFileSync(path.join(dir, script), 'utf8');
  assert.doesNotMatch(source, /function estimatePercentile|Percentile \(est\.\)/);
  vm.runInContext(source, context);
  const bank = vm.runInContext('QB', context);
  const render = element => {
    current = element.type;
    cursor = 0;
    if (!slots.has(current)) slots.set(current, []);
    return element.type(element.props);
  };
  render(entry).props.onComplete(profile);
  const dashboard = () => render(entry);
  const view = id => {
    dashboard().children[0].props.onChange(id);
    return dashboard().children[1].children[1].children[0];
  };
  return { render, view, dashboard, bank };
}

function* walk(value) {
  if (Array.isArray(value)) {
    for (const item of value) yield* walk(item);
  } else if (value && typeof value === 'object') {
    yield value; yield* walk(value.children);
  }
}
function words(value) {
  if (Array.isArray(value)) return value.map(words).join(' ').replace(/\s+/g, ' ').trim();
  if (value && typeof value === 'object') return words(value.children);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}
const nodes = (tree, type) => [...walk(tree)].filter(node => node.type === type);
const button = (tree, label) => nodes(tree, 'button').find(node => words(node) === label);
const selectValues = select => nodes(select, 'option').map(n => n.props.value);

test('PCB, Commerce and Arts start in the available exam and subject, never JEE fallback', () => {
  for (const [stream, expected, subject] of [['pcb','neet','biology'],['commerce','clat','legal'],['arts','clat','legal']]) {
    const app = load({ stream, name: 'Synthetic Student', marks: 80 });
    const view = app.view('tests');
    let panel = app.render(view);
    const selects = nodes(panel, 'select');
    assert.equal(selects[0].props.value, expected);
    assert.equal(selects[1].props.value, subject);
    assert.ok(!selectValues(selects[0]).includes('jee_main'));
    assert.deepEqual(selectValues(selects[1]), Object.keys(app.bank[expected]));
    // Synthetic malformed selection events cannot activate an unavailable bank.
    selects[0].props.onChange({ target: { value:'unsupported-exam' } });
    selects[1].props.onChange({ target: { value:'unsupported-subject' } });
    panel = app.render(view);
    assert.equal(nodes(panel,'select')[0].props.value,expected);
    assert.equal(nodes(panel,'select')[1].props.value,subject);
    const qCount=app.bank[expected][subject].length;
    for(const name of ['Quick Practice','Extended Practice','Largest Set']) {
      const tile=nodes(panel,'button').find(n=>words(n).startsWith(name));
      assert.match(words(tile),new RegExp(Math.min(qCount, name==='Quick Practice'?10:name==='Extended Practice'?20:30)+' available Qs'));
    }
    button(panel,'Start Test').props.onClick();
    const running=app.render(view);
    assert.match(words(running),new RegExp('Question 1 of '+Math.min(qCount,10)));
    assert.ok(words(running).includes(app.bank[expected][subject][0].q));
    assert.ok(!words(running).includes(app.bank.jee_main.physics[0].q));
  }
});

test('PCMB can switch between real engineering, medical and law banks and see actual subject counts',()=>{
  const app=load({stream:'pcmb',name:'Fixture',marks:75}), view=app.view('tests');
  let panel=app.render(view);
  assert.deepEqual(selectValues(nodes(panel,'select')[0]),['jee_main','neet','clat']);
  for (const exam of ['clat','neet','jee_main']) {
    nodes(panel,'select')[0].props.onChange({target:{value:exam}});
    panel=app.render(view);
    const selects=nodes(panel,'select');
    assert.equal(selects[0].props.value,exam);
    assert.deepEqual(selectValues(selects[1]),Object.keys(app.bank[exam]));
    const total=Object.values(app.bank[exam]).reduce((n,pool)=>n+pool.length,0);
    assert.ok(words(panel).includes(total+' questions'));
  }
  assert.match(words(panel),/not official exams, full mocks or chapter coverage/);
  assert.doesNotMatch(words(panel),/All tests saved|Every question has a timer/);
});

test('absence of a bank is explicit, not a hidden default',()=>{
  const app=load({stream:'unrecognized',name:'Fixture'}),panel=app.render(app.view('tests'));
  assert.match(words(panel),/Local practice unavailable/);
  assert.equal(button(panel,'Start Test'),undefined);
  assert.equal(nodes(panel,'select').length,0);
});

test('solution-assisted question contributes no points; unaided correct/wrong/skipped remain exact and duplicate submit ignored',()=>{
  const app=load({stream:'pcm',name:'Fixture',marks:80}), view=app.view('tests');
  const pool=app.bank.jee_main.physics;
  let panel=app.render(view);
  button(panel,'Start Test').props.onClick();
  panel=app.render(view);
  button(panel,'Show Solution').props.onClick();
  panel=app.render(view);
  button(panel,'Hide Solution (assisted)').props.onClick();
  panel=app.render(view);
  const choose=(tree,index)=>nodes(tree,'button').filter(n=>n.props.className?.startsWith('opt-btn'))[index].props.onClick();
  choose(panel,pool[0].ans);
  panel=app.render(view);
  button(panel,'Next').props.onClick();
  panel=app.render(view); choose(panel,pool[1].ans);
  panel=app.render(view); button(panel,'Next').props.onClick();
  panel=app.render(view); choose(panel,(pool[2].ans+1)%pool[2].opts.length);
  panel=app.render(view);
  const submit=button(panel,'Submit Test');
  submit.props.onClick();submit.props.onClick();
  const result=app.render(view);
  assert.match(words(result),/Assisted \(0 pts\)/);
  assert.match(words(result),/Assisted \(not scored\)/);
  assert.match(words(result),/local practice points, not exam marks or admission predictions/i);
  assert.doesNotMatch(words(result),/Percentile \(est\.\)/);
  const progress=app.view('progress');
  assert.equal(progress.props.testHistory.length,1);
  const row=progress.props.testHistory[0], count=Math.min(pool.length,10);
  assert.equal(row.exam,'jee_main');assert.equal(row.subject,'physics');
  assert.equal(row.correct,1);assert.equal(row.wrong,1);assert.equal(row.assisted,1);
  assert.equal(row.unattempted,count-3);
  assert.equal(row.score,3);assert.equal(row.total,count*4);
  assert.equal(row.percentage,3/(count*4)*100);
  const tracker=app.render(progress);
  assert.match(words(tracker),/Unassisted Correct \/ All/);
  assert.match(words(tracker),new RegExp(Math.round(100/count)+'%'));
  assert.equal(app.dashboard().children[0].props.profile.stream,'pcm');
  // Existing clear/restart semantics must still remove local profile/history.
  app.dashboard().children[1].children[0].props.onReset();
  const onboarding=app.dashboard();
  assert.equal(onboarding.type.name,'Onboarding');
  onboarding.props.onComplete({stream:'commerce',name:'Second Synthetic'});
  assert.equal(app.view('progress').props.testHistory.length,0);
});

test('all-skipped set is zero practice points, no fabricated percentile',()=>{
  const app=load({stream:'arts',name:'Fixture'}),view=app.view('tests');
  let panel=app.render(view);button(panel,'Start Test').props.onClick();
  panel=app.render(view);button(panel,'Submit Test').props.onClick();
  const result=app.render(view),row=app.view('progress').props.testHistory[0];
  assert.equal(row.score,0);assert.equal(row.percentage,0);assert.equal(row.assisted,0);
  assert.equal(row.unattempted,app.bank.clat.legal.length);
  assert.doesNotMatch(words(result),/Percentile \(est\.\)/);
});
