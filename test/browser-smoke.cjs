// Optional browser smoke. Set PLAYWRIGHT_MODULE and CHROMIUM_PATH for an existing local installation.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");const path=require("node:path");const fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try {
  const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
  const errors=[],network=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  await page.goto(pathToFileURL(path.resolve("dist/afterglow-atlas.html")).href);
  assert.equal(await page.locator(".cell").count(),144);
  await page.locator("#blank").click();assert.equal(await page.locator(".dot").count(),0);
  await page.locator('[data-step="0"][data-lane="0"]').click();assert.equal(await page.locator(".dot").count(),1);
  await page.locator('[data-step="4"][data-lane="2"]').click();assert.equal(await page.locator(".dot").count(),2);
  await page.locator("#selected").selectOption("s1");await page.locator("#target").selectOption("s2");await page.locator("#link").click();assert.match(await page.locator("#edges").innerText(),/s1 → s2/);
  await page.locator("#step").click();await page.locator("#rewind").click();await page.locator("#play").click();await page.waitForTimeout(400);await page.locator("#play").click();
  assert.match(await page.locator("#play").innerText(),/Play/);
  await page.locator("#seed").fill("sunrise");await page.locator("#generate").click();assert.equal(await page.locator(".dot").count(),10);
  await page.locator("#undo").click();assert.equal(await page.locator(".dot").count(),2);
  const download=page.waitForEvent("download");await page.locator("#save").click();const d=await download;assert.equal(d.suggestedFilename(),"afterglow-atlas.json");
  const json=await fs.promises.readFile(await d.path(),"utf8");assert.equal(JSON.parse(json).stars.length,2);
  await page.locator("#blank").click();
  await page.locator("#file").setInputFiles({name:"atlas.json",mimeType:"application/json",buffer:Buffer.from(json)});
  await page.waitForFunction(()=>document.querySelectorAll(".dot").length===2);
  await page.locator("#file").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from("{}")});
  await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Unsupported"));
  assert.equal(await page.locator(".dot").count(),2);await page.reload();assert.equal(await page.locator(".dot").count(),2);
  await page.screenshot({path:"/tmp/afterglow-desktop.png"});
  await page.setViewportSize({width:375,height:812});
  const layout=await page.evaluate(()=>({viewport:window.innerWidth,document:document.documentElement.scrollWidth,
    offenders:[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.right>window.innerWidth+1 && !e.closest(".sky-scroll");}).map(e=>({tag:e.tagName,id:e.id,classes:String(e.className),right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width})).slice(0,30)}));
  assert.ok(layout.document<=layout.viewport,JSON.stringify(layout));
  await page.screenshot({path:"/tmp/afterglow-mobile.png"});
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log("PASS: offline file, editing, playback controls, export/import, undo, persistence, responsive width; no page errors or network requests.");
 } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
