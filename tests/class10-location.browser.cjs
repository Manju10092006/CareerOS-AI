// Optional offline actual Chromium regression of the full Class10 guidance flow.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

(async () => {
  const root = path.resolve(__dirname, "../guidance");
  const react = process.env.CAREER_REACT_UMD, reactDom = process.env.CAREER_REACT_DOM_UMD;
  const executablePath = process.env.CAREER_CHROMIUM;
  assert.ok(react && reactDom && executablePath, "set local React UMD and Chromium paths");
  const assets = {
    "/guidance/": ["index.html", "text/html; charset=utf-8"],
    "/guidance/styles.css": ["styles.css", "text/css; charset=utf-8"],
    "/guidance/progress.js": ["progress.js", "application/javascript; charset=utf-8"],
    "/guidance/scoring-engine.js": ["scoring-engine.js", "application/javascript; charset=utf-8"],
    "/guidance/app.compiled.js": ["app.compiled.js", "application/javascript; charset=utf-8"],
    "/guidance/assets/cities/hyderabad.png": ["assets/cities/hyderabad.png", "image/png"],
    "/guidance/assets/cities/pune.png": ["assets/cities/pune.png", "image/png"],
  };
  const server = http.createServer((req, res) => {
    const asset = assets[req.url];
    if (!asset) { res.statusCode = 404; res.end(); return; }
    res.setHeader("Content-Type", asset[1]);
    res.end(fs.readFileSync(path.join(root, asset[0])));
  });
  await new Promise((resolve,reject) => {server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  let browser;
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    browser = await chromium.launch({executablePath,args:["--no-sandbox","--disable-dev-shm-usage"]});
    const page = await browser.newPage({viewport:{width:390,height:844}});
    const errors = [];
    page.on("pageerror", error => errors.push(String(error)));
    await page.addInitScript(() => {
      window.__requests = [];
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: { getCurrentPosition(ok, error, options) { window.__requests.push({ok,error,options}); } }
      });
    });
    await page.route("**/*", route => {
      const url=route.request().url();
      if (url.startsWith(origin+"/")) return route.continue();
      if (url==="https://unpkg.com/react@18/umd/react.development.js")
        return route.fulfill({contentType:"application/javascript",body:fs.readFileSync(react)});
      if (url==="https://unpkg.com/react-dom@18/umd/react-dom.development.js")
        return route.fulfill({contentType:"application/javascript",body:fs.readFileSync(reactDom)});
      return route.abort();
    });
    await page.goto(origin+"/guidance/");
    await page.getByPlaceholder("Your name").fill("Synthetic Fixture");
    await page.getByRole("button",{name:/I am a Student/}).click();
    await page.getByRole("button",{name:"Continue to City"}).click();
    const detect=page.getByRole("button",{name:"Detect my location"});
    await detect.click();
    await page.getByRole("status").filter({hasText:"Detecting nearest supported city"}).waitFor();
    await page.locator(".option-card").filter({has:page.getByRole("heading",{name:"Pune",exact:true})}).click();
    await page.evaluate(()=>window.__requests[0].ok({coords:{latitude:28.61,longitude:77.21}}));
    assert.ok((await page.locator(".option-card.selected").innerText()).includes("Pune"));
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("careeros10ProgressV2")).profile.city==="pune");
    await detect.click();
    await detect.click();
    await page.evaluate(()=>{
      window.__requests[2].ok({coords:{latitude:17.38,longitude:78.48}});
      window.__requests[1].ok({coords:{latitude:28.61,longitude:77.21}});
    });
    await page.getByRole("status").filter({hasText:"Detected nearest supported city: Hyderabad"}).waitFor();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("careeros10ProgressV2")).profile.city==="hyderabad");
    await detect.click();
    page.once("dialog", dialog=>dialog.accept());
    await page.getByRole("button",{name:"Clear this browser’s answers"}).click();
    await page.getByPlaceholder("Your name").waitFor();
    await page.evaluate(()=>window.__requests[3].ok({coords:{latitude:28.61,longitude:77.21}}));
    // Allow any queued React effects to settle before checking both keys.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.getByPlaceholder("Your name").inputValue(),"");
    assert.deepEqual(await page.evaluate(()=>[
      localStorage.getItem("careeros10ProgressV2"),
      localStorage.getItem("careeros10Profile")
    ]),[null,null]);
    assert.deepEqual(errors,[]);
    console.log("PASS: real Class10 mobile Chromium, manual/latest city wins, clear stays clear after late location callback; synthetic coordinates and no external traffic");
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
