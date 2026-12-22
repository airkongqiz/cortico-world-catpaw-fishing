import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import def from "./world/index.js";
import {cheers,drawCheer} from "./world/praise.js";
import H from "./world/harbor.cjs";
import R from "./world/rules.cjs";

const fresh = () => mkdtempSync(join(tmpdir(),"catpaw-test-"));
async function run(dataDir=fresh(),pushEvent) {
  const events = [];
  const instance = def.create({dataDir});
  const ui = instance.webUi();
  const invoke = (method,...args) => {
    const op=method==="play"?args[0]?.op:method;
    const panel=({configure:"rules",tune:"rules",put:"warehouse",feed:"aquarium"})[op]??"fishing";
    return ui.invoke(panel,method,args);
  };
  const tools = Object.fromEntries(instance.tools().map(t => [t.name,t.handler]));
  await instance.start({pushEvent: pushEvent ?? ((e,opt) => events.push({e,opt}))});
  const snapshot = () => invoke("snapshot");
  const state = await snapshot();
  const input = {
    key:"a".repeat(36), config:state.config, loadout:state.loadout,
    clicks:[{start:30,angle:30},{start:100,angle:140}]
  };
  return {dataDir,instance,ui,invoke,input,snapshot,events,cast:tools.catpaw_cast,status:tools.catpaw_status};
}

test("八个独立页签共享同一份存档，操作限定在对应面板",async()=>{
  const a=await run();
  try{
    const ids=a.ui.panels.map(p=>p.id);
    assert.deepEqual(ids,["fishing","warehouse","shop","aquarium","snacks","collection","journal","rules"]);
    const {default:client}=await import("./world/webui.js");
    assert.deepEqual(Object.keys(client.panels),ids);
    const request={key:"panel-purchase",op:"buy",sku:"bait1"};
    await assert.rejects(a.ui.invoke("fishing","play",[request]));
    await assert.rejects(a.ui.invoke("collection","play",[request]));
    await a.ui.invoke("shop","play",[request]);
    for(const p of ids)assert.equal((await a.ui.invoke(p,"snapshot")).coins,80);
    const s=await a.snapshot();
    assert.equal(s.config.details,1);
    await a.ui.invoke("rules","play",[{op:"tune",key:"panel-settings",options:s.options,config:{...s.config,goal:1,details:0}}]);
    assert.equal((await a.snapshot()).config.goal,1);
    assert.equal((await a.snapshot()).config.details,0);
  }finally{await a.instance.stop();}
});

test("独立 HTML 与包内鱼池、判定规则同源", () => {
  const file = name => readFileSync(new URL(name,import.meta.url),"utf8");
  assert.equal(file("rules.js"),file("world/rules.cjs"));
  const desc = JSON.parse(file("world/describe.json"));
  assert.deepEqual(desc.tools,def.describe.tools);
  assert.equal(desc.prompts[0].content,file("world/ENV_PROMPT.md"));
});

test("AI 设为零时人类仍然能钓鱼，丢失响应重试不重复发鱼或事件", async () => {
  const {invoke,input,events,cast,snapshot,instance} = await run();
  await invoke("configure",{...input.config,chance:0});
  assert.match(await cast({}),/溜走/);
  const record = () => invoke("record",input);
  const [a,b] = await Promise.all([record(),record()]);
  assert.equal(a.fish.id,b.fish.id);
  assert.equal((await snapshot()).catches.length,1);
  assert.equal(events.length,1);
  assert.equal(events[0].opt.trigger,"piggyback");
  assert.match(events[0].e.text,/自动记录.*用户/);
  await instance.stop();
  await assert.rejects(snapshot(),/启用/);
});

test("双方同时收鱼，设置、钓场和每条鱼的归属在重启后保留", async () => {
  const a = await run();
  const messages = [];
  let closed = false;
  a.ui.stream("fishing",{send:m=>messages.push(m),close:()=>{closed=true;},onClose(){}});
  await a.invoke("configure",{...a.input.config,chance:100});
  await a.invoke("equip",{rod:0,bait:1,spot:1});
  const call = {callId:"example",role:"main",round:7};
  const [result] = await Promise.all([
    a.cast({spot:"暮色芦苇湾",bait:"特调鱼饵"},call),a.invoke("record",a.input)
  ]);
  assert.equal(await a.cast({},call),result);
  assert.equal(a.events.length,1);
  assert.match(await a.status(),/用户在午后小池塘/);
  assert.match(await a.status(),/你在暮色芦苇湾/);
  const state = await a.snapshot();
  assert.deepEqual(state.catches.map(f=>f.player),["我","AI"]);
  assert.equal(messages.at(-1),String(state.revision));
  await a.instance.stop();
  assert.ok(closed);
  const b = await run(a.dataDir);
  assert.deepEqual(await b.snapshot(),state);
  assert.match(b.instance.envPromptVars()["catpaw.basket"],/共 2 件/);
  await b.invoke("record",a.input);
  assert.equal(b.events.length,0);
  await b.instance.stop();
});

test("未命中、错误设置、已取消调用都不会写入鱼篓", async () => {
  const w = await run();
  await assert.rejects(w.invoke("record",{...w.input,clicks:[{start:20,angle:19}]}));
  await assert.rejects(w.invoke("configure",{...w.input.config,chance:101}));
  await assert.rejects(w.invoke("configure",{...w.input.config,details:2}));
  await assert.rejects(w.invoke("equip",{...w.input.loadout,rod:4}));
  await assert.rejects(w.cast({},{signal:AbortSignal.abort()}));
  assert.equal((await w.cast({bait:"错误饵料"})).failed,true);
  assert.equal((await w.snapshot()).revision,0);
  await w.instance.stop();
});

test("断开通知不影响真实入篓", async () => {
  const w = await run(fresh(),async () => { throw new Error("offline"); });
  await w.invoke("record",w.input);
  await w.instance.stop();
  const restarted = await run(w.dataDir);
  assert.equal((await restarted.snapshot()).catches.length,1);
  await restarted.instance.stop();
});

test("写入失败保留旧状态，重试成功后只入篓一次", async () => {
  const dataDir=fresh();
  const w=await run(dataDir);
  const tmp=join(dataDir,def.id,"pond.json.tmp");
  mkdirSync(tmp,{recursive:true});
  await assert.rejects(w.invoke("record",w.input));
  assert.equal((await w.snapshot()).catches.length,0);
  assert.equal(w.events.length,0);
  const {rmdirSync}=await import("node:fs");
  rmdirSync(tmp);
  await w.invoke("record",w.input);
  assert.equal((await w.snapshot()).catches.length,1);
  await w.instance.stop();
});

test("损坏或版本未知的存档不被静默覆盖", async () => {
  const dir=fresh();
  mkdirSync(join(dir,def.id));
  const path=join(dir,def.id,"pond.json");
  for (const contents of ["{",JSON.stringify({version:99})]) {
    writeFileSync(path,contents);
    await assert.rejects(run(dir));
    assert.equal(readFileSync(path,"utf8"),contents);
  }
});

test("AI 工具独立出航、按编号处理、共享鱼干，重复购买回执不扣第二次",async t=>{
  let now=Date.now();
  t.mock.method(Date,"now",()=>now);
  const a=await run(),tools=a.instance.tools(),play=tools[2].handler;
  try {
    const state=await a.snapshot();
    await a.invoke("play",{key:"settings-first",op:"tune",options:{...state.options,special:0,aiWait:0}});
    await a.invoke("configure",{...state.config,chance:100});
    const call={callId:"buy-1",role:"main",round:1};
    await play({action:"购买",item:"特调鱼饵"},call);
    await play({action:"出航"});
    await play({action:"购买",item:"特调鱼饵"},call);
    assert.equal((await a.snapshot()).coins,80);
    await a.cast({});
    assert.match(await a.status({page:"出航"}),/编号|#1/);
    assert.equal((await a.snapshot()).catches.length,0);
    await play({action:"返航"});
    await play({action:"晒干",no:1,confirm:true});
    assert.match(await a.status({page:"鱼干罐"}),/还需在线 30 分钟/);
    assert.equal((await play({action:"分享"})).failed,true);
    now+=1800000;
    const shared=await play({action:"分享"});
    assert.match(shared,/给用户分享/);
    assertCheer(shared);
    assert.equal((await a.snapshot()).eaten.AI,0);
    assert.equal((await a.snapshot()).eaten.我,1);
    assert.equal(a.events.length,0);
  }finally{await a.instance.stop();}
});

test("World 关闭一天后恢复两种任务，按剩余时间结算且只通知一次",async t=>{
  let now=Date.now();
  t.mock.method(Date,"now",()=>now);
  const a=await run();
  const state=await a.snapshot();
  await a.invoke("play",{key:"settings-birth",op:"tune",options:{...state.options,special:0,notify:"debounce"}});
  await a.invoke("record",a.input);
  await a.invoke("play",{key:"enter-the-tank",op:"put",no:1});
  await a.invoke("play",{key:"please-feed-me",op:"feed",no:1});
  await a.invoke("record",{...a.input,key:"second-fishing"});
  await a.ui.invoke("warehouse","play",[{op:"dry",key:"dry-the-second",no:2,confirm:true}]);
  const total=(await a.snapshot()).tank[0].due-now;
  now+=600000;
  await a.instance.stop();
  now+=86400000;
  const b=await run(a.dataDir);
  const restored=await b.snapshot();
  assert.equal(restored.tank[0].due-now,total-600000);
  assert.equal(restored.drying[0].due-now,1200000);
  assert.equal(b.events.length,0);
  now+=1200000;
  assert.ok((await b.snapshot()).jars>0);
  now+=total-1800000;
  assert.equal((await b.snapshot()).tank.length,2);
  assert.equal(b.events.length,1);
  assert.equal(b.events[0].e.type,"catpaw.birth");
  assert.equal(b.events[0].opt.trigger,"debounce");
  await b.instance.stop();
  const c=await run(a.dataDir);
  assert.equal(c.events.length,0);
  await c.instance.stop();
});

function assertCheer(result,group){
  assert.doesNotMatch(result,/自动夸奖|自动记录|渔场|系统提示/);
  const found=Object.values(cheers).flat().filter(line=>result.includes(line));
  assert.equal(found.length,group?1:0,result);
  if(group)assert.ok(cheers[group].includes(found[0]));
}

test("Coo 夸奖随成功回执返回，默认开启、重试不重抽、失败无夸奖、无额外事件",async t=>{

  const all=Object.values(cheers).flat();
  assert.equal(new Set(all).size,60);
  for(const k of Object.keys(cheers))assert.notEqual(drawCheer(k,cheers[k][0],()=>0),cheers[k][0]);
  let now=Date.now();
  t.mock.method(Date,"now",()=>now);
  const w=await run(),play=w.instance.tools()[2].handler;
  try{
    const initial=await w.snapshot();
    assert.equal(initial.options.praise,true);
    const options={...initial.options,aiWait:0,special:0,notify:"off"};
    const tune=(key,praise,extra={})=>w.invoke("play",{key,op:"tune",options:{...options,praise,...extra},config:{...initial.config,chance:100}});
    await tune("praise-default",false);
    assertCheer(await w.cast({}));
    await tune("praise-enabled",true);
    const call={callId:"praise-once",role:"main",round:3};
    const landed=await w.cast({},call);
    assertCheer(landed,"catch");
    const state=await w.snapshot(),fish=state.catches[0];
    for(const fact of [fish.name,"#2",fish.grams+" 克",fish.cm+" 厘米",R.grades[H.meta[fish.name].tier],H.value(state,fish)+" 金币"])assert.ok(landed.includes(fact));
    assert.equal(await w.cast({},call),landed);
    assert.equal((await w.snapshot()).catches.length,2);
    const dry=await play({action:"晒干",no:1,confirm:true});
    assert.match(dry,/30 分钟.*鱼干罐现有 0\/12.*晾晒中/);
    assertCheer(dry);
    assert.equal((await play({action:"吃鱼干"})).failed,true);
    now+=1800000;
    const snackCall={...call,callId:"eat-once"};
    const ate=await play({action:"吃鱼干"},snackCall);
    assert.equal(await play({action:"吃鱼干"},snackCall),ate);
    assert.equal((await w.snapshot()).eaten.AI,1);
    assert.equal(w.events.length,0);
    assert.match(ate,/吃掉.*鱼干罐现有/);
    assertCheer(ate,"snack");
    assert.ok((await w.status({page:"近况"})).includes(ate));
    await play({action:"入缸",no:2});await play({action:"喂食",no:2});
    now+=7*3600000;
    assertCheer(await play({action:"取出",no:2}));
    const fry=await play({action:"取出",no:3});
    assert.match(fry,/幼鱼.*#3/);
    assertCheer(fry,"fry");
    await tune("praise-item-only",true,{special:100,notify:"debounce"});
    assertCheer(await w.cast({}));
    await w.invoke("configure",{...initial.config,chance:0});
    assertCheer(await w.cast({}));
    await tune("praise-no-event",true,{notify:"interrupt"});
    assertCheer(await w.cast({}),"catch");
    await tune("praise-disabled",false);
    assertCheer(await w.cast({}));
    assert.deepEqual(w.events,[]);
  }finally{await w.instance.stop();}
});

test("分享直接发送一次完整食用回执，关闭后不加心情，重启保留选择",async t=>{
  let now=Date.now();
  t.mock.method(Date,"now",()=>now);
  const w=await run();
  try{
    const s=await w.snapshot();
    await w.invoke("play",{key:"ordinary-fish-only",op:"tune",options:{...s.options,special:0}});
    for(let i=1;i<=2;i++){
      await w.invoke("record",{...w.input,key:"snack-original-"+i,hook:"鲫鱼",usedMs:1000});
      await w.ui.invoke("warehouse","play",[{op:"dry",no:i,key:"dry-original-"+i}]);
    }
    now+=1800000;
    assert.equal((await w.snapshot()).jars,2);
    const gift=key=>w.ui.invoke("snacks","play",[{op:"gift",key}]);
    await gift("gift-one-snack");
    await gift("gift-one-snack");
    assert.equal(w.events.length,3);
    assertCheer(w.events.at(-1).e.text,"snack");
    assert.equal(w.events.at(-1).e.type,"catpaw.catch");
    assert.equal(w.events.at(-1).opt.trigger,"debounce");
    assert.match(w.events.at(-1).e.text,/^用户分享给你一份小鱼干。你吃掉了一份小鱼干。 鱼干罐现有 1\/12 份，晾晒中 0 份。\n/);
    assert.ok((await w.status({page:"近况"})).includes(w.events.at(-1).e.text));
    await w.invoke("play",{key:"turn-cheers-off",op:"tune",options:{...s.options,praise:false}});
    await gift("gift-another-snack");
    assert.equal(w.events.length,4);
    assertCheer(w.events.at(-1).e.text);
    assert.equal((await w.snapshot()).eaten.AI,2);
  }finally{await w.instance.stop();}
  const b=await run(w.dataDir);
  try{assert.equal((await b.snapshot()).options.praise,false);}
  finally{await b.instance.stop();}
});

test("失败、冷却、物品和出航回执如实反映收获与损失",async()=>{
  const w=await run(),play=w.instance.tools()[2].handler;
  try{
    const s=await w.snapshot();
    await w.invoke("configure",{...s.config,chance:0});
    const miss=await w.cast({});
    assert.match(miss,/鱼溜走了.*30 秒/);
    assert.doesNotMatch(miss,/你鱼/);
    assertCheer(miss);
    assert.equal((await w.cast({})).failed,true);
    await w.invoke("play",{op:"tune",key:"tune-trip-odds",options:{...s.options,special:100,aiWait:0},config:{...s.config,chance:100}});
    const item=await w.cast({});
    assert.match(item,/捞到了.*物品.*金币/);
    assert.doesNotMatch(item,/厘米| 克|再抛/);
    assertCheer(item);
    await play({action:"出航"});
    await w.invoke("play",{op:"tune",key:"tune-trip-fish",options:{...s.options,special:0,aiWait:0}});
    for(let i=0;i<3;i++){
      const receipt=await w.cast({});
      assert.match(receipt,/船舱.*奖金.*返航/);
      assert.doesNotMatch(receipt,/已收入共享/);
      assertCheer(receipt,"catch");
    }
    const last=(await w.snapshot()).trips.AI.loot.at(-1);
    await w.invoke("configure",{...s.config,chance:0});
    const lost=await w.cast({});
    assert.ok(lost.includes(last.name)&&lost.includes("#"+last.no));
    assert.doesNotMatch(lost,/你鱼|再抛/);
    assertCheer(lost);
    await w.invoke("configure",{...s.config,chance:100});
    for(let i=0;i<3;i++)await w.cast({});
    assert.match(await w.cast({}),/船舱已满/);
    await play({action:"返航"});
    assert.equal((await w.snapshot()).catches.length,7);
  }finally{await w.instance.stop();}
});

test("分享与主动吃共用回执，按设置投递，日记重启后仍可查，失败不重复消费",async()=>{
  const dir=fresh(),seed=H.fresh();
  seed.jars=4;
  mkdirSync(join(dir,def.id));
  writeFileSync(join(dir,def.id,"pond.json"),JSON.stringify(seed));
  const w=await run(dir);
  const gift=key=>w.ui.invoke("snacks","play",[{op:"gift",key}]);
  const tune=notify=>w.invoke("play",{op:"tune",options:{...seed.options,notify},key:"set-notify-"+notify});
  let shared;
  try{
    const ate=await w.instance.tools()[2].handler({action:"吃鱼干"});
    assert.equal(w.events.length,0);
    await gift("first-gift-receipt");
    shared=w.events[0].e.text;
    const body=text=>text.split("\n")[0].replace(/现有 \d+/,"现有 N");
    assert.equal(body(shared),"用户分享给你一份小鱼干。"+body(ate));
    assertCheer(shared,"snack");
    assert.notEqual(shared.split("\n")[1],ate.split("\n")[1]);
    await tune("flush");
    await gift("second-gift-receipt");
    assert.equal(w.events.at(-1).opt.trigger,"flush");
    await tune("off");
    await gift("silent-gift-receipt");
    assert.ok((await gift("empty-gift-receipt")).error);
    assert.equal(w.events.length,2);
    assert.equal((await w.snapshot()).eaten.AI,4);
  }finally{await w.instance.stop();}
  const b=await run(dir);
  try{assert.ok((await b.status({page:"近况"})).includes(shared));}
  finally{await b.instance.stop();}
});

test("Coo 从工具回执和状态看到自己的岸钓进度，玩家进度独立",async()=>{
  const w=await run(),play=w.instance.tools()[2].handler;
  try{
    const s=await w.snapshot();
    await w.invoke("play",{op:"tune",key:"sailing-settings",options:{...s.options,aiWait:0},config:{...s.config,chance:100}});
    await play({action:"出航"});await w.cast({});
    assert.match(await play({action:"返航"}),/再钓到 3 件/);
    assert.equal((await play({action:"出航"})).failed,true);
    assert.match(await w.cast({}),/再钓到 2 件/);
    assert.match(await w.status({page:"出航"}),/再钓到 2 件.*[\s\S]*用户：.*随时可出航/);
    await w.cast({});await w.cast({});
    assert.match(await play({action:"出航"}),/已出航/);
  }finally{await w.instance.stop();}
});

test("Coo 取名、收藏、赠鱼与用户回赠只结算一次，回忆重启可查",async()=>{
  const w=await run(),play=w.instance.tools()[2].handler;
  try{
    const s=await w.snapshot();
    await w.invoke("play",{op:"tune",key:"test-gift-turn",options:{...s.options,aiWait:0,special:0},config:{...s.config,chance:100}});
    assert.match(await w.cast({}),/首次发现/);
    await play({action:"入缸",no:1});
    await play({action:"取名",no:1,nickname:"松果"});
    assert.match(await w.status({page:"鱼缸"}),/松果/);
    await play({action:"收藏",no:1});await play({action:"取出",no:1});
    assert.equal((await play({action:"赠鱼",no:1})).failed,true);
    await play({action:"取消收藏",no:1});
    const call={role:"main",round:1,callId:"first-fish-gift"};
    const gift=await play({action:"赠鱼",no:1},call);
    assert.match(gift,/松果.*送给了用户/);
    assert.equal(await play({action:"赠鱼",no:1},call),gift);
    assert.equal((await w.snapshot()).catches[0].player,"我");
    assert.equal(w.events.length,0);
    const give=()=>w.ui.invoke("warehouse","play",[{op:"giveFish",no:1,key:"return-fish-gift"}]);
    await give();await give();
    assert.equal(w.events.length,1);assert.equal(w.events[0].e.type,"catpaw.gift");
    assert.match(w.events[0].e.text,/用户.*松果.*送给了你/);
    assert.match(await w.status({page:"纪录"}),/赠鱼 1 尾/);
    assert.match(await w.status({page:"鱼篓"}),/归你所有.*松果/);
  }finally{await w.instance.stop();}
  const b=await run(w.dataDir);
  try{
    assert.match(await b.status({page:"回忆"}),/松果/);
    assert.equal((await b.snapshot()).records.keepsakes.filter(h=>h.text.includes("送给了")).length,2);
  }finally{await b.instance.stop();}
});
test("首次写入前备份已验证的旧档，一天内不覆盖，备份可加载",async()=>{
  const dir=fresh(),folder=join(dir,def.id),path=join(folder,"pond.json");
  mkdirSync(folder);
  const old=H.fresh();delete old.records;
  writeFileSync(path,JSON.stringify(old));
  const w=await run(dir);
  try{
    await w.invoke("record",w.input);
    await w.invoke("record",{...w.input,key:"backup-second"});
    const backup=readFileSync(join(folder,"pond.backup-"+Math.floor(Date.now()/86400000)%7+".json"),"utf8");
    assert.equal(backup,JSON.stringify(old));
    assert.equal(H.parseSave(backup).revision,0);
    assert.equal(H.parseSave(readFileSync(path,"utf8")).revision,2);
  }finally{await w.instance.stop();}
});

test("用户刷新 Coo 纪录时只发一条动态，重试不重复发送",async()=>{
  const dir=fresh(),s=H.fresh();
  s.records.best.grams={name:"鲫鱼",value:120,actor:"AI"};
  mkdirSync(join(dir,def.id));writeFileSync(join(dir,def.id,"pond.json"),JSON.stringify(s));
  const w=await run(dir);
  try{
    const cmd={...w.input,hook:"草鱼",usedMs:500};
    await w.invoke("record",cmd);await w.invoke("record",cmd);
    assert.equal(w.events.length,1);assert.match(w.events[0].e.text,/打破你的最重纪录/);
    assert.equal((await w.snapshot()).records.我.success,1);
  }finally{await w.instance.stop();}
});
