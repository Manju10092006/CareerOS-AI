// Optional actual Chromium check of the shipped local React practice component.
// Requires a writable browser scratch/profile and local React 18 UMD fixtures.
// No external CDN, provider, student data or live deployment is contacted.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

(async () => {
  const root=path.resolve(__dirname,'../class-12');
  const react=process.env.CAREER_REACT_UMD,reactDom=process.env.CAREER_REACT_DOM_UMD;
  const executablePath=process.env.CAREER_CHROMIUM;
  assert.ok(react&&reactDom&&executablePath,'set CAREER_REACT_UMD, CAREER_REACT_DOM_UMD, CAREER_CHROMIUM');
  const assets={
    '/class-12/':['index.html','text/html; charset=utf-8'],
    '/class-12/app.compiled.js':['app.compiled.js','application/javascript; charset=utf-8'],
    '/class-12/styles.css':['styles.css','text/css; charset=utf-8'],
  };
  const server=http.createServer((req,res)=>{
    const asset=assets[req.url];
    if(!asset){res.statusCode=404;res.end();return;}
    res.setHeader('Content-Type',asset[1]);res.end(fs.readFileSync(path.join(root,asset[0])));
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  let br;
  try {
    const origin='http://127.0.0.1:'+server.address().port;
    br=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await br.newPage({viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.addInitScript(()=>{Math.random=()=>0.999999;});
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/'))return route.continue();
      if(url==='https://unpkg.com/react@18/umd/react.production.min.js')
        return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(react)});
      if(url==='https://unpkg.com/react-dom@18/umd/react-dom.production.min.js')
        return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(reactDom)});
      // Tailwind/GSAP/network fonts aren't needed for this functional test. The
      // checked-in GSAP fallback handles blocked scripts; no layout claim.
      return route.abort();
    });
    await page.goto(origin+'/class-12/');
    await page.waitForFunction(()=>typeof MockTests==='function'&&typeof ReactDOM!=='undefined');
    // Exercise the real component from the loaded artifact without creating or
    // storing a real profile. Existing mounted entry remains untouched/hidden.
    await page.evaluate(()=>{
      const fixture=document.createElement('div');fixture.id='practice-fixture';
      document.getElementById('root').style.display='none';
      document.body.append(fixture);
      ReactDOM.createRoot(fixture).render(React.createElement(MockTests,{
        profile:{stream:'commerce',name:'Synthetic Fixture'},
        onTestComplete:(result)=>{window.__practiceResult=result;}
      }));
    });
    const fixture=page.locator('#practice-fixture');
    assert.equal(await fixture.getByRole('combobox').nth(0).inputValue(),'clat');
    assert.equal(await fixture.getByRole('combobox').nth(1).inputValue(),'legal');
    assert.deepEqual(await fixture.getByRole('combobox').nth(0).locator('option').evaluateAll(n=>n.map(x=>x.value)),['clat']);
    const expected=await page.evaluate(()=>({count:QB.clat.legal.length,first:QB.clat.legal[0].ans,second:QB.clat.legal[1].ans}));
    await fixture.getByRole('button',{name:'Start Test',exact:true}).click();
    await fixture.getByText('Question 1 of '+expected.count,{exact:true}).waitFor();
    await fixture.getByRole('button',{name:'Show Solution',exact:true}).click();
    await fixture.getByRole('button',{name:'Hide Solution (assisted)',exact:true}).click();
    await fixture.locator('.opt-btn').nth(expected.first).click();
    await fixture.getByRole('button',{name:'Next',exact:true}).click();
    await fixture.locator('.opt-btn').nth(expected.second).click();
    await fixture.getByRole('button',{name:'Submit Test',exact:true}).click();
    await fixture.getByText('Assisted (0 pts)',{exact:true}).waitFor();
    await fixture.getByText('Assisted (not scored)',{exact:false}).waitFor();
    const result=await page.evaluate(()=>window.__practiceResult);
    assert.equal(result.exam,'clat');assert.equal(result.subject,'legal');
    assert.equal(result.assisted,1);assert.equal(result.correct,1);assert.equal(result.score,4);
    assert.equal(result.total,expected.count*4);
    assert.equal(result.unattempted,expected.count-2);
    assert.equal(await fixture.getByText('Percentile (est.)',{exact:true}).count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: actual React/Chromium commerce practice, assisted score, no percentile, no external traffic');
  } finally {
    if(br)await br.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
