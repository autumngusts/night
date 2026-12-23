// ============================================================================
// toushou 滿分男 規則 2 多裝置連線檢查：3 台裝置、全部擴張、3 題整局，走 Firebase Local Emulator。
// 驗證：目標數字只出現在爆料者的裝置、評分與下注可同時送出、只有主持人能結束心理戰、三台 state 一致。
// 前置與執行：同 multi_device_check.js（emulator 要開 database,auth），node tools/toushou_check/manfen2_multi_check.js
// TOUSHOU_SCALE=100：改跑 100 分制，並確認別人送出時，還沒送出的數字不會被清掉。
// 備註：自己的上一筆交易還沒回來時 dispatch 會忽略點擊，所以每次點擊前等 250ms。
// ============================================================================
"use strict";
var pw=require(require.resolve("playwright", { paths: [require("path").join(__dirname, "..", "midnight_check")] })),assert=require("assert"),errs=[];
var H=process.env.TOUSHOU_SCALE==="100";
var D=[];(async function(){var b=await pw.chromium.launch();
 for(var i=0;i<3;i++){var c=await b.newContext({viewport:{width:375,height:800}});await c.addInitScript(function(){sessionStorage.setItem("pritestRtdbEmulator","1");localStorage.setItem("pritest-lang","zh");});var p=await c.newPage();p.setDefaultTimeout(12000);p.on("dialog",function(d){d.accept();});p.on("pageerror",function(e){errs.push(String(e));});D.push(p);}
 var A=D[0],ck=async function(p,s){await p.waitForSelector(s,{state:"attached"});await p.waitForTimeout(250);await p.dispatchEvent(s,"click");},st=function(p){return p.evaluate(function(){return window.PriTestToushou._debugState();});};
 async function until(p,f,a){return p.waitForFunction(f,a,{timeout:12000});}
 await A.goto((process.env.TOUSHOU_BASE || "http://localhost:8941/toushou/index.html"));await A.selectOption("#ts-game-mode","manfen");await ck(A,'[data-preset="all"]');if(H)await ck(A,'[data-scale="100"]');
 await A.fill("#ts-player-count","3");await A.dispatchEvent("#ts-player-count","change");await A.click("#ts-online");await ck(A,"#ts-btn-start");
 await A.waitForSelector("#ts-room-url",{state:"attached"});var url=await A.inputValue("#ts-room-url");
 await D[1].goto(url);await D[2].goto(url);
 for(i=0;i<3;i++){await D[i].waitForSelector('.ts-btn-claim[data-player="p'+i+'"]',{state:"attached"});await ck(D[i],'.ts-btn-claim[data-player="p'+i+'"]');}
 await until(A,function(){var r=window.PriTestToushou._debugRoom();return r.seats.p0&&r.seats.p1&&r.seats.p2;});
 for(var r=0;r<3;r++){
  await ck(A,"#ts-btn-start-betting");for(i=0;i<3;i++)await until(D[i],function(){var s=window.PriTestToushou._debugState();return s.phase==="mf_expose";});
  var s=await st(A),bl=Number(s.current.blamerId.slice(1));
  await D[bl].waitForSelector("#ts-m2-goal");for(i=0;i<3;i++)if(i!==bl)assert.strictEqual(await D[i].locator("#ts-m2-goal").count(),0,"goal leaked to other device");
  await D[bl].fill("#ts-news-text","線上爆料");await ck(D[bl],"#ts-btn-release");
  // 兩位評分者同時送出
  if(H){var rs=[0,1,2].filter(function(k){return k!==bl;}),vs=[];
   for(var k of rs){await D[k].waitForSelector("#ts-m2-num");vs.push(String(Number(await D[k].getAttribute("#ts-m2-slider","min"))+3));}
   await D[rs[1]].fill("#ts-m2-num",vs[1]);await D[rs[0]].fill("#ts-m2-num",vs[0]);await ck(D[rs[0]],"#ts-btn-m2-rate");
   await until(D[rs[1]],function(){return Object.keys(window.PriTestToushou._debugState().current.ratings).length===1;});await D[rs[1]].waitForTimeout(150);
   assert.strictEqual(await D[rs[1]].inputValue("#ts-m2-num"),vs[1],"pick kept after a remote update");await ck(D[rs[1]],"#ts-btn-m2-rate");
  } else await Promise.all([0,1,2].filter(function(k){return k!==bl;}).map(async function(k){await D[k].waitForSelector(".ts-m2-rate");await ck(D[k],".ts-m2-rate:not([disabled]) >> nth=1");await ck(D[k],"#ts-btn-m2-rate");}));
  await A.waitForSelector("#ts-btn-mf-end-mind");assert.strictEqual(await D[1].locator("#ts-btn-mf-end-mind").count(),0,"only host ends mind phase");
  await ck(A,"#ts-btn-mf-end-mind");
  await Promise.all([0,1,2].map(async function(k){await D[k].waitForSelector("#ts-bet-amount");if(k!==bl)await D[k].fill("#ts-bet-predict",(H?"4"+k+".5":"4."+k));await ck(D[k],"#ts-btn-confirm-bet");}));
  for(i=0;i<3;i++)await until(D[i],function(){return window.PriTestToushou._debugState().phase==="settle";});
  var js=await Promise.all(D.map(async function(p){return JSON.stringify(await st(p));}));assert.ok(js[0]===js[1]&&js[1]===js[2],"states equal");
  await ck(A,"#ts-btn-next-target");for(i=0;i<3;i++)await until(D[i],function(){return window.PriTestToushou._debugState().phase!=="settle";});
 }
 for(i=0;i<3;i++){await D[i].waitForSelector("#ts-m2-standings");assert.strictEqual((await st(D[i])).history.length,3);}
 assert.deepStrictEqual(errs,[]);console.log("manfen2_multi_check passed");await b.close();})().catch(async function(e){console.log("manfen2_multi_check FAIL",e.stack,errs);for(var p of D)console.log(await p.evaluate(function(){var s=window.PriTestToushou._debugState();return JSON.stringify([s&&s.phase,s&&s.targetIndex,s&&s.current&&s.current.ratings,s&&s.current&&s.current.bets])+document.getElementById("ts-app").innerText.slice(-500);}));process.exit(1);});
