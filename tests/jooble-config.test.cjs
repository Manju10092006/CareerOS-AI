'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const search = require('../api/jobs/search');
const index = require('../api/jobs/index');
const { getTrendingJobs, searchJobs } = require('../server/controllers/jobsController');
function response() {
  return { code: 200, headers: {}, body: null, setHeader(k,v){this.headers[k]=v;},
    status(code){this.code=code;return this;},json(body){this.body=body;return this;} };
}
async function run(handler,req) { const res=response(); await handler(req,res); return res; }
const requests = [
  [search,{method:'POST',body:{query:'developer',location:'India',page:2}}],
  [index,{method:'GET',query:{role:'developer',location:'India',page:2}}],
];
const serverRequests = [
  [getTrendingJobs,{query:{role:'developer',location:'India',page:2}}],
  [searchJobs,{body:{query:'developer',location:'India',page:2}}],
];
const fake = 'synthetic-fixture-not-a-real-key';
test('missing or blank configuration never calls the provider', async () => {
  const original=global.fetch;
  const old=process.env.JOOBLE_API_KEY;
  let calls=0;
  global.fetch=async()=>{calls++;throw Error('unexpected network');};
  try {
    for (const value of [undefined,'   ']) {
      if(value===undefined)delete process.env.JOOBLE_API_KEY; else process.env.JOOBLE_API_KEY=value;
      for(const [h,r] of requests){const res=await run(h,r);assert.equal(res.code,503);assert.equal(res.body.success,false);}
      for(const [h,r] of serverRequests){const res=await run(h,r);assert.equal(res.body.source,'fallback');assert.match(res.body.warning,/unavailable/);}
    }
    assert.equal(calls,0);
  } finally {global.fetch=original;if(old===undefined)delete process.env.JOOBLE_API_KEY;else process.env.JOOBLE_API_KEY=old;}
});
test('configured synthetic provider keeps search and trending response shape', async () => {
  const original=global.fetch,old=process.env.JOOBLE_API_KEY,seen=[];
  process.env.JOOBLE_API_KEY=fake;
  global.fetch=async(url,opts)=>{assert.equal(url,'https://jooble.org/api/'+fake);
    seen.push(JSON.parse(opts.body));
    return {ok:true,json:async()=>({totalCount:1,jobs:[{title:'Synthetic developer',company:'Fixture company',location:'India'}]})};};
  try {
    for(const [h,r] of [...requests,...serverRequests]){const res=await run(h,r);assert.equal(res.code,200);assert.equal(res.body.source,'jooble');assert.equal(res.body.jobs[0].title,'Synthetic developer');}
    assert.equal(seen.length,4); assert.ok(seen.every(x=>x.page===2&&x.keywords==='developer'&&x.location==='India'));
  } finally {global.fetch=original;if(old===undefined)delete process.env.JOOBLE_API_KEY;else process.env.JOOBLE_API_KEY=old;}
});
test('provider failure message stays out of responses and logs',async()=>{
  const original=global.fetch,old=process.env.JOOBLE_API_KEY,origWarn=console.warn, logs=[];
  process.env.JOOBLE_API_KEY=fake; global.fetch=async()=>{throw Error('synthetic upstream diagnostic '+fake);};
  console.warn=(...args)=>logs.push(args.join(' '));
  try {
    for(const [h,r] of requests){const res=await run(h,r); assert.equal(res.code,502); assert.equal(res.body.error,'Unable to fetch live jobs');assert.ok(!JSON.stringify(res.body).includes(fake));}
    for(const [h,r] of serverRequests){const res=await run(h,r);assert.equal(res.body.source,'fallback');assert.ok(!JSON.stringify(res.body).includes(fake));}
    assert.equal(logs.length,2);assert.ok(logs.every(x=>!x.includes(fake)));
  } finally {global.fetch=original;console.warn=origWarn;if(old===undefined)delete process.env.JOOBLE_API_KEY;else process.env.JOOBLE_API_KEY=old;}
});
