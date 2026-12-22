import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

// Exercise the generated preview's actual dispatcher and transaction engine.
const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
function preview(roll=.5,localStorage,DateClass=Date){
  const html=read("dist/world-preview.html");
  const js=html.split('<script type="module">')[1].split("for(const d of defs){")[0];
  const env={crypto,AbortController,structuredClone,Date:DateClass,localStorage,roll,
    Math:Object.assign(Object.create(Math),{random:()=>roll}),setInterval(){},
    window:{addEventListener(event,fn){this[event]=fn;}},
    document:{addEventListener(){},querySelector:()=>({children:[],replaceChildren(){}})}};
  runInNewContext(js.replace("export default {panels};","")+ `
    globalThis.openPanel=async id=>{
      let api;
      panels[id].mount=ctx=>{api=ctx;};
      await select(defs.find(d=>d.id===id));
      return api;
    };
    globalThis.clientForTest=client;globalThis.Harbor=H;globalThis.page=gamePage;
    globalThis.initClient=initClient;globalThis.startGame=startGame;
  `,env);
  return env;
}
test("预览页可连续结算三竿，重试第三竿只入库一次",async()=>{
  const ctx=await preview().openPanel("fishing");
  const s=await ctx.invoke("snapshot");
  for(let i=1;i<=3;i++){
    const cmd={key:"preview-test-"+i,config:s.config,loadout:s.loadout,clicks:[{start:20,angle:30},{start:30,angle:50}]};
    const r=await ctx.invoke("record",[cmd]);
    assert.equal(r.state.catches.length,s.catches.length+i);
    if(i===3)assert.equal((await ctx.invoke("record",[cmd])).duplicate,true);
  }
  assert.equal((await ctx.invoke("snapshot")).catches.length,s.catches.length+3);
  await assert.rejects(ctx.invoke("play",[{op:"cast"}]),/不支持/);
});

test("桌面版钓场不含内联脚本和离线菜单，保留装备、出航与抛竿",()=>{
  const {page}=preview();
  assert.doesNotMatch(page,/<script\b|id="(?:settings|audio|options|inventory|wallet|bag)"/i);
  for(const id of ["gearOpen","action","voyage"])assert.ok(page.includes('id="'+id+'"'));
});

// Drive the shipped game scripts with a virtual clock and a minimal DOM.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function pond(host,{now=10000,offline,disconnect=false,motion=false}={}){
  const ctx=offline?null:await host.openPanel("fishing");
  const page=offline?read("dist/catpaw-fishing.html"):host.page;
  let frame,rolls=0;
  const nodes=new Map();
  function get(id){
    if(nodes.has(id))return nodes.get(id);
    const el={
      dataset:{},open:false,style:{setProperty(){}},lastElementChild:{classList:{add(){}}},
      addEventListener(type,fn){this["on_"+type]=fn;},
      querySelector:q=>get(id+q),querySelectorAll:()=>[{},{}],
      attrs:{},setAttribute(k,v){this.attrs[k]=v;},append(){},replaceWith(){},replaceChildren(){},insertAdjacentHTML(){},
      showModal(){assert.equal(this.open,false);this.open=true;},
      close(v){this.open=false;this.returnValue=v;this.onclose?.();}
    };
    nodes.set(id,el);
    return el;
  }
  const env={crypto,structuredClone,window:get("window"),setInterval(){},
    matchMedia:()=>({matches:motion}),
    document:Object.assign(get("doc"),{getElementById:get,querySelector:get,createElement:get,createElementNS:get}),
    Date:class extends Date{static now(){return now;}},requestAnimationFrame(fn){frame=fn;},
    // First random value sets the wait, second determines the hooked species.
    Math:Object.assign(Object.create(Math),{random:()=>++rolls===2?host.roll:.5}),localStorage:offline};
  if(ctx){
    env.saveCast=p=>ctx.memo.set("cast",structuredClone(p));
    env.pondWorld=async(method,input)=>{
      const r=await ctx.invoke(method,[input]);
      if(method==="snapshot")return {...r,progress:ctx.memo.get("cast",null)};
      if(method==="record"&&disconnect){disconnect=false;throw Error("lost response");}
      return r;
    };
  }
  if(ctx){
    runInNewContext(`(${host.initClient})(globalThis);
      (${host.startGame})(globalThis,window,document,requestAnimationFrame);`,env);
  }else for(const [,js] of page.matchAll(/<script>([\s\S]*?)<\/script>/g))runInNewContext(js,env);
  await settle();
  const advance=ms=>{for(let i=0;i<ms;i+=40)frame(now+=Math.min(40,ms-i));};
  const click=()=>get("action").on_click({detail:0});
  const phase=()=>get("game").dataset.phase;
  const reel=async(hit=true)=>{
    for(let i=0;i<2;i++){
      assert.equal(phase(),"active");
      assert.equal(get(".board").hidden,false);
      if(hit)advance(800);
      click();
      advance(720);
    }
    await settle();
  };
  return {ctx,get,click,advance,phase,reel,now:()=>now};
}
test("抛竿时竿线和浮漂一起动，表盘展开时不扣秒且提前点击不算失误",async()=>{
  const p=await pond(preview(.01),{motion:true});
  const {get,advance,click,phase}=p;
  advance(100);
  const initial=get("pond-pole").attrs.transform;
  click();advance(340);
  assert.notEqual(get("pond-pole").attrs.transform,initial);
  assert.doesNotMatch(get("pond-flyLine").attrs.d,/NaN|undefined/);
  const airborne=get("pond-float").attrs.transform;
  advance(720);
  assert.notEqual(get("pond-float").attrs.transform,airborne);
  assert.ok(get("pond-splash").attrs.opacity>0);
  advance(2940);
  assert.equal(phase(),"hooked");
  assert.equal(get("action").disabled,true);
  click();advance(400);
  assert.equal(get("countdown").textContent,"9.6 秒");
  assert.equal(p.ctx.memo.get("cast").clicks.length,0);
  advance(80);
  assert.equal(phase(),"active");
  assert.equal(get("countdown").textContent,"9.6 秒");
  await p.reel();
  assert.equal(get("catchCard").open,true);
  assert.match(get("catchStore").textContent,/已入仓库/);
  assert.equal(get("catchCard").dataset.rare,"false");
  assert.match(get("angler").innerHTML,/pond-pole/);
  assert.doesNotMatch(get("angler").innerHTML,/kitHead|mitten|pawsUp/);
});
test("恢复收线进度时保留指针角度，钓到高稀有度物品触发庆祝",async()=>{
  const host=preview(.99999);
  const p=await pond(host,{motion:true});
  p.click();p.advance(4480);p.advance(440);
  const angle=p.get("needle").attrs.transform;
  const left=p.get("countdown").textContent;
  p.get("window").on_blur();
  const q=await pond(host,{motion:true,now:p.now()});
  q.advance(480);
  assert.equal(q.get("needle").attrs.transform,angle);
  assert.equal(q.get("countdown").textContent,left);
  q.advance(360);q.click();q.advance(720);q.advance(800);q.click();q.advance(720);
  await settle();
  assert.equal(q.get("catchCard").open,true);
  assert.equal(q.get("catchCard").dataset.rare,"true");
  assert.equal(q.get("catchName").textContent,"海王的羽毛笔");
});
test("待机与等待无表盘，咬钩后手动收线，展示真实品种、尺寸和调价后的售价",async()=>{
  const host=preview(),rules=await host.openPanel("rules");
  const s=await rules.invoke("snapshot");
  await rules.invoke("play",[{op:"tune",key:"price-change-1",options:{...s.options,sell:175}}]);
  const {ctx,get,click,advance,phase,reel}=await pond(host);
  assert.equal(phase(),"ready");
  assert.equal(get(".board").hidden,true);
  advance(8000);
  assert.equal(phase(),"ready");
  for(let n=1;n<=3;n++){
    if(n!==2)click();
    advance(2800);click();
    assert.equal(phase(),"waiting");
    assert.equal(get(".board").hidden,true);
    advance(1200);
    await reel();
    assert.equal(phase(),"result");
    assert.equal(get(".board").hidden,true);
    assert.equal(get("catchCard").open,true);
    const state=await ctx.invoke("snapshot"),fish=state.catches[0];
    assert.equal(state.catches.length,s.catches.length+n);
    assert.equal(get("catchName").textContent,fish.name);
    assert.equal(get("catchLatin").textContent,host.Harbor.meta[fish.name].latin);
    assert.equal(get("catchGrade").textContent,"优良");
    assert.equal(get("catchWeight").textContent,fish.grams+" 克");
    assert.equal(get("catchLength").textContent,fish.cm+" 厘米");
    assert.equal(get("catchPrice").textContent,host.Harbor.value(state,fish)+" 金币");
    assert.match(get("catchArt").innerHTML,/portrait/);
    get("doc").on_keydown({code:"Space"});click();
    assert.equal(phase(),"result");
    assert.equal(get("castAgain").textContent,"再抛一竿");
    assert.equal(get("actionspan").textContent,"抛竿");
    get("catchCard").close(n===1?"cast":"close");
    if(n!==1){
      advance(9000);
      assert.equal(phase(),"ready");
      assert.equal(get("summary").hidden,true);
      assert.equal(get("actionspan").textContent,"抛竿");
    }
  }
});
test("简略模式不弹窗，失手后不会自动抛竿",async()=>{
  const host=preview(),rules=await host.openPanel("rules");
  const s=await rules.invoke("snapshot");
  await rules.invoke("play",[{op:"tune",key:"compact-mode-1",config:{...s.config,details:0},options:s.options}]);
  const {get,click,advance,phase,reel}=await pond(host);
  for(const hit of [true,false]){
    click();advance(4000);await reel(hit);
    assert.equal(get("catchCard").open,false);
    assert.equal(get("summary").hidden,false);
    assert.equal(get("summarystrong").textContent,hit?"鲤鱼":"鱼溜走了");
    advance(8000);
    assert.equal(phase(),"result");
  }
});
test("捞到其他物品显示对应插图与简介，出航奖金和售价分开",async()=>{
  const host=preview(.997);
  const ctx=await host.openPanel("fishing");
  await ctx.invoke("play",[{op:"depart",key:"preview-sail-1"}]);
  const {get,click,advance,reel}=await pond(host);
  click();advance(4000);await reel();
  const state=await ctx.invoke("snapshot"),item=state.trips.我.loot[0];
  assert.ok(item.item);
  assert.match(get("catchArt").innerHTML,/portrait trinket/);
  assert.equal(get("catchNote").textContent,host.Harbor.meta[item.name].note);
  assert.equal(get("weightRow").hidden,true);
  assert.equal(get("lengthRow").hidden,true);
  assert.match(get("catchStore").textContent,/船舱.*奖金 4 金/);
  assert.equal(get("catchPrice").textContent,host.Harbor.value(state,item)+" 金币");
});
test("切换页签保留本竿的等待时间，重试丢失的结算响应不会重复发奖",async()=>{
  const host=preview(),p=await pond(host);
  p.click();p.advance(2000);
  const q=await pond(host,{now:p.now(),disconnect:true});
  assert.equal(q.phase(),"waiting");
  q.advance(2000);await q.reel();
  assert.equal(q.phase(),"retry");
  q.click();await settle();
  assert.equal(q.phase(),"result");
  assert.equal(q.get("catchCard").open,true);
  assert.equal((await q.ctx.invoke("snapshot")).catches.length,7);
  assert.equal(q.ctx.memo.get("cast",null),null);
});
test("离线旧存档默认弹详情，可通过齿轮切换并保存简略模式",async()=>{
  const host=preview(),state=host.Harbor.fresh();
  delete state.config.details;
  let saved=JSON.stringify(state);
  const offline={getItem:()=>saved,setItem:(_,v)=>saved=v};
  const p=await pond(host,{offline});
  p.click();p.advance(4000);await p.reel();
  assert.equal(p.get("catchCard").open,true);
  p.get("catchCard").close("close");
  assert.equal(p.phase(),"ready");
  p.get("settings").onclick();
  p.get("details").value="0";
  p.get("options").close("apply");await settle();
  assert.equal(JSON.parse(saved).config.details,0);
  const q=await pond(host,{offline});
  q.click();q.advance(4000);await q.reel();
  assert.equal(q.get("catchCard").open,false);
  assert.equal(JSON.parse(saved).catches.length,2);
});

test("HTML 试玩关页保存，隔天再开按在线时间继续养殖和晾晒",async()=>{
  let now=2e12,raw;
  class Clock extends Date{static now(){return now;}}
  const store={getItem:()=>raw,setItem:(_,v)=>raw=v};
  const host=preview(.5,store,Clock),bag=await host.openPanel("warehouse");
  const first=await bag.invoke("snapshot");
  const [a,b]=first.catches.filter(f=>!f.item);
  await bag.invoke("play",[{op:"dry",no:a.no,confirm:true,key:"test-dry-first"}]);
  await bag.invoke("play",[{op:"put",no:b.no,key:"test-put-into-tank"}]);
  const tank=await host.openPanel("aquarium");
  const fed=await tank.invoke("play",[{op:"feed",no:b.no,key:"test-feed-first"}]);
  const original=fed.state.tank[0].due-now;
  now+=7*60000;
  host.window.pagehide();
  now+=86400000;
  const reopened=await preview(.5,store,Clock).openPanel("snacks");
  const s=await reopened.invoke("snapshot");
  assert.equal(s.drying[0].due-now,23*60000);
  assert.equal(s.tank[0].due-now,original-7*60000);
  assert.equal(s.jars,0);
  now+=23*60000;
  const ready=await reopened.invoke("snapshot");
  assert.equal(ready.jars,host.Harbor.dry(a));
  assert.equal(ready.drying.length,0);
  assert.equal(ready.catches.length,first.catches.length-2);
});

test("收线超时算失手，消耗一份饵，丢失响应也不会重复扣除",async()=>{
  const host=preview(.01),ctx=await host.openPanel("fishing");
  const initial=await ctx.invoke("snapshot");
  await ctx.invoke("equip",[{spot:0,rod:0,bait:1}]);
  const p=await pond(host,{disconnect:true});
  p.click();p.advance(4000);
  assert.equal(p.get("countdown").textContent,"9.6 秒");
  p.advance(9600);
  assert.equal(p.phase(),"active");
  p.advance(40);await settle();
  assert.equal(p.phase(),"retry");
  p.click();await settle();
  assert.equal(p.phase(),"result");
  assert.match(p.get("summaryspan").textContent,/收线超时/);
  const after=await p.ctx.invoke("snapshot");
  assert.equal(after.stock.bait1,initial.stock.bait1-1);
  assert.equal(after.catches.length,initial.catches.length);
  assert.match(after.history[0].text,/收线超时/);
});

test("命中不会重置倒计时，反馈、失焦和切页不扣时，回到本竿仍会超时",async()=>{
  const host=preview(.01),p=await pond(host);
  p.click();p.advance(4000);p.advance(840);p.click();
  const left=p.get("countdown").textContent;
  assert.equal(left,"8.8 秒");
  p.advance(680);
  assert.equal(p.get("countdown").textContent,left);
  p.get("window").on_blur();p.advance(20000);
  assert.equal(p.get("countdown").textContent,left);
  const back=await pond(host,{now:p.now()});
  assert.equal(back.get("countdown").textContent,left);
  back.advance(8900);await settle();
  assert.equal(back.phase(),"result");
  assert.match(back.get("summaryspan").textContent,/超时.*1\/2/);
});

test("咬钩时抽定神话鱼，三次命中模式即使先错过一次也来得及，结算不再重抽",async()=>{
  const host=preview(.5),ctx=await host.openPanel("rules");
  const s=await ctx.invoke("snapshot");
  await ctx.invoke("play",[{op:"tune",key:"mythical-hook-1",
    options:{...s.options,special:0,costs:{map2:1,map3:1}},config:{...s.config,goal:3}}]);
  const store=await host.openPanel("shop");
  for(const sku of ["map2","map3"]){
    const r=await store.invoke("play",[{op:"buy",sku,key:"unlock-for-test-"+sku}]);
    assert.ok(!r.error);
  }
  const field=await host.openPanel("fishing");
  await field.invoke("equip",[{spot:6,rod:0,bait:2}]);
  host.roll=.99;
  const p=await pond(host);
  p.click();p.advance(4000);
  assert.equal(p.get("countdown").textContent,"7.2 秒");
  assert.equal(p.ctx.memo.get("cast").hook,"皇带鱼");
  p.advance(1600);
  for(let i=0;i<3;i++){
    p.advance(800);p.click();p.advance(720);
  }
  await settle();
  assert.equal(p.get("catchName").textContent,"皇带鱼");
  assert.equal(p.get("catchGrade").textContent,"神话");
});

test("全部 90 款插画可独立渲染，仓库两级筛选互不覆盖",()=>{
  const host=preview(),H=host.Harbor,s=H.fresh(),els={};
  const getElementById=id=>els[id]??={addEventListener(type,cb){this[type]=cb;}};
  const root={getElementById};
  const drawings=H.entries.map(f=>host.clientForTest.catchPortrait(f));
  assert.equal(new Set(drawings).size,90);
  for(const drawing of drawings){
    assert.match(drawing,/^<svg/);
    assert.doesNotMatch(drawing,/undefined|NaN|<script/);
  }
  s.catches=["鲤鱼","青鱼","潮汐罗盘","海玻璃"].map((name,i)=>({...H.meta[name],player:i%2?"AI":"我",no:i+1,grams:105,place:"小池塘",at:new Date().toISOString()}));
  host.clientForTest.createLodge({root,section:0,state:()=>s});
  const pick=(action,arg)=>els.inventory.click({target:{closest:()=>({dataset:{action,arg}})}});
  const shown=()=>Array.from(els.pages.innerHTML.matchAll(/<strong>(.*?)<\/strong>/g),m=>m[1]);
  assert.deepEqual(shown(),["鲤鱼","青鱼"]);
  pick("owner","AI");assert.deepEqual(shown(),["青鱼"]);
  pick("kind","item");assert.deepEqual(shown(),["海玻璃"]);
  assert.doesNotMatch(els.pages.innerHTML,/data-action="dry"|data-action="put"/);
  pick("owner","我");assert.deepEqual(shown(),["潮汐罗盘"]);
  pick("owner","全部");assert.deepEqual(shown(),["潮汐罗盘","海玻璃"]);
});

test("鱼缸独立变速和转向，刷新保留位置，离屏和关闭时停止动画",()=>{
  const host=preview();
  let seed=2026;
  const school=host.clientForTest.createSchool(()=>((seed=seed*16807%2147483647)/2147483647));
  const nodes=[1,2,3].map(no=>({dataset:{no},style:{width:no===3?"42px":"69px"}}));
  const tank={clientWidth:640,clientHeight:188,querySelectorAll:()=>nodes};
  const frames=new Map();
  let observe,serial=0;
  host.window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  host.document.removeEventListener=()=>{};
  host.requestAnimationFrame=cb=>{frames.set(++serial,cb);return serial;};
  host.cancelAnimationFrame=id=>frames.delete(id);
  host.ResizeObserver=class{observe(){}disconnect(){}};
  host.IntersectionObserver=class{
    constructor(cb){observe=isIntersecting=>cb([{target:tank,isIntersecting}]);}
    observe(){observe(true);}
    disconnect(){}
  };
  school.attach(tank);
  const directions=nodes.map(()=>new Set()),speeds=new Set();
  let lastX;
  for(let time=0;time<60000;time+=50){
    assert.equal(frames.size,1);
    const [id,callback]=frames.entries().next().value;
    frames.delete(id);callback(time);
    nodes.forEach(({style},i)=>{
      const [x,y,scale]=style.transform.match(/-?[\d.]+/g).map(Number);
      assert.ok(x>=8&&x<=tank.clientWidth-parseFloat(style.width)-8);
      assert.ok(y>=8&&y<=tank.clientHeight-parseFloat(style.width)*2/3-40);
      directions[i].add(Math.sign(scale));
      if(i===0){
        if(lastX!==undefined)speeds.add(Math.round(Math.abs(x-lastX)*20));
        lastX=x;
      }
    });
  }
  assert.ok(speeds.size>10&&speeds.has(0));
  for(const d of directions)assert.ok(d.has(-1)&&d.has(1));
  const before=nodes.map(n=>n.style.transform);
  school.attach(tank);
  assert.deepEqual(nodes.map(n=>n.style.transform),before);
  observe(false);assert.equal(frames.size,0);
  observe(true);assert.equal(frames.size,1);
  school.stop();assert.equal(frames.size,0);
});

test("鱼干罐逐份画鱼，空罐清空，超大容量限制绘图数量并保留读数",()=>{
  const host=preview(),state=host.Harbor.fresh(),pages={};
  const root={getElementById:id=>id==="pages"?pages:{addEventListener(){}}};
  const view=host.clientForTest.createLodge({state:()=>state,section:3,root});
  for(const [cap,count,drawn] of [[12,0,0],[12,1,1],[12,12,12],[24,20,20],[48,48,48],[5000,2500,24],[5000,5000,48],[12,0,0]]){
    state.options.jar=cap;
    state.jars=count;
    view.updated();
    assert.equal(pages.innerHTML.match(/class="driedFish"/g)?.length??0,drawn);
    assert.ok(pages.innerHTML.includes(count+" / "+cap));
  }
});

test("出航按钮显示返航后的岸钓进度，点说明不重复出航，满三件恢复入口",async()=>{
  const host=preview(),p=await pond(host);
  const sail=async value=>{
    p.get("voyage").onclick();
    assert.equal(p.get("sail").value,value);
    p.get("boat").close(value);await settle();
  };
  await sail("depart");
  p.click();p.advance(4000);await p.reel();p.get("catchCard").close("close");
  await sail("return");
  assert.match(p.get("voyage").textContent,/0\/3/);
  await sail("close");
  assert.equal((await p.ctx.invoke("snapshot")).trips.我,null);
  for(let n=1;n<=3;n++){
    p.click();p.advance(4000);await p.reel();p.get("catchCard").close("close");
    assert.equal(p.get("voyage").textContent,n===3?"出航":"出航 · 岸钓 "+n+"/3");
  }
  await sail("depart");
  assert.ok((await p.ctx.invoke("snapshot")).trips.我);
});

test("四时段和天气仅随本地时钟变化，装饰优先，关闭后恢复原景",()=>{
  const c=preview().clientForTest;
  const sky=(h,theme="",enabled=true,spot=0)=>c.skyFor(spot,theme,enabled,new Date(2026,5,10,h).getTime());
  assert.deepEqual([5,8,17,20,0].map(h=>sky(h).phase),["dawn","day","dusk","night","night"]);
  assert.equal(sky(5,"lake2").effect,"petal");
  assert.equal(sky(18,"lake1").phase,"base");
  assert.equal(sky(23,"",false).phase,"base");
  assert.equal(sky(12,"",true,6).effect,"star");
  const effects=new Set(Array.from({length:17},(_,i)=>c.skyFor(0,"",true,i*900000).effect));
  assert.ok(effects.has("rain")&&effects.has("leaf"));
});
test("千件仓库按页显示，切换归属回首页",()=>{
  const host=preview(),s=host.Harbor.fresh(),pages={};
  const dialog={addEventListener(k,f){this[k]=f;}};
  const root={getElementById:id=>id==="pages"?pages:id==="inventory"?dialog:{}};
  s.catches=Array.from({length:1000},(_,i)=>({name:"鲫鱼",no:i+1,grams:500,player:"我",at:new Date(0).toISOString(),place:"池塘"}));
  const view=host.clientForTest.createLodge({state:()=>s,section:0,root});
  assert.equal(pages.innerHTML.match(/class="card"/g).length,24);
  assert.match(pages.innerHTML,/第 1 \/ 42 页/);
  const click=(action,arg)=>dialog.click({target:{closest:()=>({dataset:{action,arg}})}});
  pages.querySelector=()=>null;click("turn","41");
  assert.equal(pages.innerHTML.match(/class="card"/g).length,16);
  click("owner","我");assert.match(pages.innerHTML,/第 1 \/ 42 页/);
  view.updated();
});

test("刷新全场最高纪录时详情显示新纪录，收竿后不重复结算",async()=>{
  const host=preview(),s=host.Harbor.fresh();
  s.records.best.grams={name:"鲫鱼",value:120,actor:"AI"};
  s.records.best.cm={name:"鲫鱼",value:12,actor:"AI"};
  let saved=JSON.stringify(s);
  const p=await pond(host,{offline:{getItem:()=>saved,setItem:(_,v)=>saved=v}});
  p.click();p.advance(4100);await p.reel();
  assert.match(p.get("catchMarks").textContent,/新纪录.*打破 Coo 的最重纪录/);
  p.get("catchCard").close("close");
  assert.equal(JSON.parse(saved).records.我.casts,1);
});
