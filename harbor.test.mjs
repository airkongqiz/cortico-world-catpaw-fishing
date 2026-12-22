import {test} from "node:test";
import assert from "node:assert/strict";
import H from "./world/harbor.cjs";
import R from "./world/rules.cjs";
function game(){
  let s=H.fresh(),n=0,now=1e9;
  const play=(op,args={},who="我",rng=()=>0.01)=>{
    const result=H.run(s,{key:String(++n).padStart(16,"0"),op,...args},who,now,rng);
    s=result.state;
    return result;
  };
  function cast(win=true,actor="我",rng){
    return play("cast",{loadout:s.loadout,config:s.config,
      clicks:[1,2].map(()=>({start:45,angle:win?62:0}))},actor,rng);
  }
  return {play,cast,get s(){return s;},advance:ms=>{now+=ms;return H.mature(s,now);}};
}
test("全钓场、全饵料的概率有效，普通饵不会抽到专属鱼",()=>{
  const o=H.defaults();
  assert.equal(H.entries.length,90);
  for(const [i,place] of R.spots.entries())for(const b of R.baits.keys()){
    const pool=H.pool(o,i,b);
    assert.ok(pool.every(f=>f.name&&f.price>0&&f.weight>0));
    assert.ok(Math.abs(pool.reduce((n,f)=>n+f.weight,0)-100)<1e-8);
    assert.equal(pool.some(f=>f.name===Object.keys(place.odds).find(name=>place.odds[name][0]===0)),b>0);
  }
  assert.throws(()=>H.validateOptions({...o,grades:Array(6).fill(0)}));
  assert.throws(()=>H.validateOptions({...o,weights:{不存在:0}}));
  assert.throws(()=>H.validateOptions({...o,special:101}));
});
test("按编号出售保留图鉴，重复请求与已出售物品不能获利",()=>{
  const g=game(), {fish,key}=g.cast();
  const price=H.value(g.s,fish);
  g.play("sell",{no:fish.no});
  assert.equal(g.s.coins,120+price);
  assert.equal(g.s.book[fish.name].count,1);
  assert.throws(()=>g.play("sell",{no:fish.no}));
  assert.equal(H.run(g.s,{key,op:"cast"}).duplicate,true);
  assert.equal(g.s.catches.length,0);
});
test("小鱼干制作、分享、食用、容量限制和回滚",()=>{
  const g=game();
  g.play("tune",{options:{...g.s.options,jar:1}});
  g.play("dry",{no:g.cast().fish.no});
  const f=g.cast().fish;
  assert.throws(()=>g.play("dry",{no:f.no}));
  assert.equal(g.s.catches.length,1);
  assert.equal(g.s.jars,0);
  assert.throws(()=>g.play("gift"),/晾晒/);
  assert.equal(g.advance(1799999).dried,0);
  assert.throws(()=>g.play("eat"),/晾晒/);
  assert.equal(g.advance(1).dried,1);
  assert.equal(g.advance(1000).dried,0);
  g.play("gift");g.play("dry",{no:f.no});g.advance(1800000);g.play("eat");
  assert.deepEqual(g.s.eaten,{"我":1,AI:1});
  assert.throws(()=>g.play("eat"));
});
test("两条鱼并行晾晒，分别到点装罐，容量设置包含预留份数",()=>{
  const g=game();
  g.play("dry",{no:g.cast().fish.no});
  g.advance(600000);
  g.play("dry",{no:g.cast().fish.no});
  assert.equal(H.reserved(g.s),2);
  assert.throws(()=>g.play("tune",{options:{...g.s.options,jar:1}}),/预留/);
  assert.equal(g.advance(1200000).dried,1);
  assert.equal(H.reserved(g.s),1);
  assert.equal(g.s.jars,1);
  assert.equal(g.advance(600000).dried,1);
  assert.equal(g.s.jars,2);
  assert.equal(H.reserved(g.s),0);
});
test("养殖只结算一次，幼鱼不可复投，满缸预留位置",()=>{
  const g=game();
  for(let i=0;i<2;i++)g.play("put",{no:g.cast().fish.no});
  g.play("feed",{no:1,food:2});
  assert.equal(g.s.tank[0].due-g.s.tank[0].fed,1800000);
  assert.throws(()=>g.play("feed",{no:2}));
  assert.throws(()=>g.play("put",{no:g.cast().fish.no}));
  assert.throws(()=>g.play("take",{no:1}));
  assert.throws(()=>g.play("tune",{options:{...g.s.options,tank:2}}));
  assert.equal(g.advance(1e9).born,1);
  assert.equal(g.advance(1e9).born,0);
  const baby=g.s.tank[2];
  assert.equal(baby.young,true);
  assert.throws(()=>g.play("feed",{no:baby.no}));
  g.play("take",{no:baby.no});
  g.play("sell",{no:baby.no});
  assert.equal(g.s.tank.length,2);
});
test("出航、失手、返航与日常鱼篓隔离",()=>{
  const g=game();g.cast();g.play("depart");
  for(let i=0;i<3;i++)g.cast();
  assert.equal(g.s.catches.length,1);
  const cargo=g.s.trips.我.loot;
  assert.equal(g.cast(false).lost.no,cargo[2].no);
  assert.equal(g.s.trips.我.bonus,cargo[0].tripBonus+cargo[1].tripBonus);
  assert.equal(g.cast(false).lost,undefined);
  g.play("return");
  assert.equal(g.s.catches.length,3);assert.equal(g.s.coins,172);
  assert.throws(()=>g.play("return"));
});
test("满载后要求返航，AI 船舱独立，正确操作每次保底",()=>{
  const g=game();
  g.play("depart");g.play("depart",{},"AI");
  for(let i=0;i<6;i++)assert.ok(g.cast().fish);
  assert.throws(()=>g.cast());assert.equal(g.s.trips.AI.loot.length,0);
  g.play("return");assert.equal(g.s.catches.length,6);
});
test("旧版名称迁移覆盖物品、图鉴、权重、售价和记录，装备保留",()=>{
  const old=H.fresh();
  old.options.prices["猫爪贝壳"]=123;
  old.options.weights["海王的逗猫棒"]=77;
  old.catches.push({id:"old-shell-id",no:1,name:"猫爪贝壳",place:"午后小池塘",player:"我",item:true,grams:0});
  old.book["猫爪贝壳"]={count:2};
  old.trips.AI={loot:[{name:"海王的逗猫棒",item:true}],bonus:4};
  old.owned.push("tin1");
  old.decor.tin="tin1";
  old.history.push({text:"买下蜜桃猫罐。"});
  const s=H.parseSave(JSON.stringify(old));
  assert.equal(s.catches[0].name,"潮纹贝壳");
  assert.equal(H.value(s,s.catches[0]),123);
  assert.equal(s.book.潮纹贝壳.count,2);
  assert.equal(s.trips.AI.loot[0].name,"海王的羽毛笔");
  assert.equal(s.options.weights.海王的羽毛笔,77);
  assert.equal(s.decor.tin,"tin1");
  assert.equal(s.history[0].text,"买下蜜桃粉罐。");
  assert.deepEqual(H.parseSave(JSON.stringify(s)),s);
});
test("其他物品可收藏或出售，不能晒干或养殖",()=>{
  const g=game();
  g.play("tune",{options:{...g.s.options,special:100}});
  const f=g.cast().fish;
  assert.equal(f.item,true);
  for(const op of ["put","dry"])assert.throws(()=>g.play(op,{no:f.no}));
  g.play("sell",{no:f.no});assert.equal(g.s.book[f.name].count,1);
});
test("自定义价格、消耗、解锁、装饰和防止重复购买",()=>{
  const g=game();
  assert.throws(()=>g.play("buy",{sku:"map3"}));
  assert.throws(()=>g.play("equip",{loadout:{spot:6,bait:0,rod:0}}));
  g.play("tune",{options:{...g.s.options,start:10000,costs:{map2:1},prices:{鲫鱼:50}}});
  g.play("buy",{sku:"map2"});assert.equal(g.s.coins,9999);
  for(const sku of ["map3","lake1","jar1","jar2","tank1","tank2","rod2"])g.play("buy",{sku});
  g.play("wear",{sku:"lake1",slot:"lake"});assert.equal(g.s.decor.lake,"lake1");
  assert.equal(H.capacity(g.s,"tank"),12);
  assert.equal(H.capacity(g.s,"jar"),48);
  assert.throws(()=>g.play("buy",{sku:"map2"}));
  g.play("equip",{loadout:{rod:2,bait:2,spot:6}});g.cast(false);
  assert.equal(g.s.stock.bait2,0);assert.equal(g.s.loadout.bait,0);
  assert.ok(g.cast().fish);
});
test("AI 权限、冷却和共享物品归属",()=>{
  const g=game();
  g.cast();assert.throws(()=>g.play("sell",{no:1},"AI"));
  g.cast(true,"AI");assert.throws(()=>g.cast(true,"AI"));
  g.play("tune",{options:{...g.s.options,aiShop:false,aiShare:true}});
  assert.throws(()=>g.play("buy",{sku:"bait1"},"AI"));
  g.play("sell",{no:1},"AI");
  g.play("tune",{options:{...g.s.options,aiPlay:false}});
  assert.throws(()=>g.play("eat",{},"AI"));
  assert.throws(()=>g.play("tune",{options:H.defaults()},"AI"));
});
test("v0.1 存档保留鱼获、装备和图鉴",()=>{
  const s=H.restore({version:1,revision:2,config:H.fresh().config,loadout:{spot:1,rod:2,bait:0},
    catches:[{id:"old",name:"鲫鱼",player:"我",place:"午后小池塘",grams:310,at:new Date().toISOString()}]});
  assert.equal(s.version,2);assert.equal(s.book.鲫鱼.max,310);
  assert.ok(s.owned.includes("rod2"));assert.equal(s.catches[0].no,1);
});

test("图鉴每项实际可钓，物品占比不变，旧存档保留价格与进度",()=>{
  const reachable=new Set();
  for(const i of R.spots.keys())for(const j of R.baits.keys()){
    const rows=H.pool(H.defaults(),i,j);
    rows.forEach(f=>reachable.add(f.name));
    assert.ok(Math.abs(rows.filter(f=>f.item).reduce((sum,f)=>sum+f.weight,0)-9)<1e-9);
  }
  assert.equal(R.special.length,16);
  assert.equal(Object.keys(R.catalog).length,74);
  assert.deepEqual([...reachable].sort(),H.entries.map(f=>f.name).sort());
  const old=H.fresh();
  delete old.options.praise;
  old.options.prices.鲫鱼=56;
  old.book.鲫鱼={count:3,max:370,longest:25};
  const restored=H.parseSave(JSON.stringify(old));
  assert.equal(restored.options.praise,true);
  assert.equal(restored.options.prices.鲫鱼,56);
  assert.deepEqual(restored.book,old.book);
  assert.throws(()=>H.validateOptions({...old.options,praise:1}));
});

test("旧版设置表单不覆盖主动关闭的夸奖，恢复默认后重新开启",()=>{
  const s=H.fresh();
  assert.equal(s.options.praise,true);
  s.options.praise=false;
  const restored=H.parseSave(JSON.stringify(s));
  assert.equal(restored.options.praise,false);
  const {praise,...legacy}=restored.options;
  const saved=H.run(restored,{op:"tune",key:"older-rules-page",options:legacy}).state;
  assert.equal(saved.options.praise,false);
  const defaults=H.run(saved,{op:"tune",key:"apply-defaults",options:H.defaults()}).state;
  assert.equal(defaults.options.praise,true);
});

test("带货返航后岸钓三件，失手不扣进度，空船可直接再出发",()=>{
  const g=game();
  g.play("depart");g.play("return");g.play("depart");
  g.cast();g.play("return");
  const cash=g.s.coins;
  assert.throws(()=>g.play("depart"),/再钓到 3 件/);
  g.play("tune",{options:{...g.s.options,special:100}});
  const first=g.cast();
  assert.ok(first.fish.item);
  assert.equal(g.s.shoreLeft.我,2);
  assert.ok(g.play("cast",{key:first.key}).duplicate);
  g.cast(false);
  assert.equal(g.s.shoreLeft.我,2);
  g.play("depart",{},"AI");
  g.cast(true,"AI");
  g.play("return",{},"AI");
  assert.deepEqual(g.s.shoreLeft,{"我":2,AI:3});
  g.play("tune",{options:{...g.s.options,special:0}});
  g.cast();
  assert.throws(()=>g.play("depart"),/再钓到 1 件/);
  g.cast();g.play("depart");
  assert.deepEqual(g.s.shoreLeft,{"我":0,AI:3});
  assert.equal(g.s.coins,cash+24);
});
test("旧存档首航可用，在途船舱保留，岸钓次数随存档恢复",()=>{
  const g=game();
  const old=structuredClone(g.s);
  delete old.shoreLeft;
  assert.deepEqual(H.restore(old).shoreLeft,{"我":0,AI:0});
  g.play("depart");g.cast();
  const sailing=structuredClone(g.s);
  delete sailing.shoreLeft;
  const trip=H.restore(sailing);
  assert.deepEqual(trip.trips,g.s.trips);
  const landed=H.run(trip,{op:"return",key:"old-save-return"}).state;
  const resumed=H.parseSave(JSON.stringify(landed));
  assert.throws(()=>H.run(resumed,{op:"depart",key:"old-save-depart"}),/再钓到 3 件/);
  assert.throws(()=>H.restore({...resumed,shoreLeft:{我:-1,AI:1}}),/岸钓进度/);
});

test("双人统计、纪录易主、个人首次及重试只记一次",()=>{
  const g=game();
  g.play("tune",{options:{...g.s.options,special:0,aiWait:0}});
  const ai=g.cast(true,"AI",()=>.01);
  assert.match(ai.message,/首次发现/);
  const catchBig=g.cast(true,"我",()=>.5);
  assert.match(catchBig.message,/打破 Coo 的最重纪录/);
  assert.equal(g.s.records.best.grams.value,catchBig.fish.grams);
  assert.equal(g.s.records.best.cm.actor,"我");
  assert.equal(g.play("cast",{key:catchBig.key}).duplicate,true);
  g.cast(false);g.cast(true,"AI",()=>.01);
  assert.equal(g.s.records.我.casts,2);assert.equal(g.s.records.我.success,1);
  assert.equal(g.s.records.AI.casts,2);assert.equal(Object.keys(g.s.records.AI.seen).length,1);
  const price=H.value(g.s,catchBig.fish);
  g.play("sell",{no:catchBig.fish.no,confirm:true});g.play("buy",{sku:"bait1"});
  assert.equal(g.s.records.我.earned,price);
  g.play("depart");g.cast();assert.equal(g.s.records.我.earned,price);
  const bonus=g.s.trips.我.bonus;g.play("return");
  assert.equal(g.s.records.我.earned,price+bonus);
  g.s.jars=2;g.play("gift");g.play("gift",{},"AI");
  assert.equal(g.s.records.我.snacks,1);assert.equal(g.s.records.AI.snacks,1);
});
test("图鉴集齐只庆祝一次，传说和神话首获跨存档保留",()=>{
  const g=game(),spot=H.lakes[0];
  function hook(name,n=0){
    return g.play("cast",{hook:name,usedMs:200,config:g.s.config,loadout:{spot:n,bait:2,rod:0},
      clicks:[{start:20,angle:30},{start:30,angle:40}]});
  }
  g.s.stock.bait2=40;
  for(const name of spot.fish)hook(name);
  assert.equal(g.s.records.keepsakes.filter(h=>h.text.includes("集齐")).length,1);
  assert.doesNotMatch(hook(spot.fish[0]).message,/集齐|首次发现/);
  g.s.owned.push("map2");hook("北极茴鱼",2);
  const s=H.parseSave(JSON.stringify(g.s));
  assert.equal(H.firstOf(s,4).name,"锦鲤");
  assert.equal(H.firstOf(s,5).name,"北极茴鱼");
  assert.ok(s.records.completed[spot.name]);
});
test("赠鱼变更归属但保留原钓获者和名字，收藏与确认保护生效",()=>{
  const g=game();
  g.play("tune",{options:{...g.s.options,aiShare:true}});
  g.cast();g.play("put",{no:1});
  assert.throws(()=>g.play("rename",{no:1,nickname:"<x>"}));
  assert.throws(()=>g.play("rename",{no:1,nickname:"错"},"AI"));
  g.play("rename",{no:1,nickname:"元宝"});g.play("lock",{no:1,locked:true});
  g.play("take",{no:1});
  for(const op of ["sell","dry","giveFish"])assert.throws(()=>g.play(op,{no:1,confirm:true}),/收藏/);
  assert.throws(()=>g.play("lock",{no:1,locked:false},"AI"));
  g.play("lock",{no:1,locked:false});
  for(const op of ["sell","dry"])assert.throws(()=>g.play(op,{no:1}),/确认/);
  const gift=g.play("giveFish",{no:1});
  assert.equal(g.s.catches[0].player,"AI");
  assert.throws(()=>g.play("giveFish",{no:1}));
  g.play("giveFish",{no:1,key:gift.key});
  assert.equal(g.s.records.我.gifts,1);
  g.play("giveFish",{no:1},"AI");
  const f=g.s.catches[0];
  assert.equal(f.player,"我");assert.equal(f.caughtBy,"我");assert.equal(f.nickname,"元宝");
  assert.equal(g.s.records.AI.gifts,1);assert.equal(g.s.records.AI.success,0);
  assert.equal(g.s.records.keepsakes.length,2);
  g.play("dry",{no:1,confirm:true});assert.equal(g.s.drying.length,1);
});
test("升级沿用旧图鉴，未知的抛竿与收入不推算，拒绝损坏的统计",()=>{
  const g=game();g.cast();
  const old=structuredClone(g.s);delete old.records;delete old.options.sky;
  old.book.锦鲤={count:1,max:1900,longest:48,first:"2024-02-04T05:00:00Z"};
  const s=H.parseSave(JSON.stringify(old));
  assert.equal(s.records.old,true);assert.equal(s.records.我.casts,0);
  assert.equal(s.records.best.grams.value,1900);assert.equal(s.records.best.grams.actor,undefined);
  assert.equal(s.options.sky,true);
  assert.deepEqual(H.parseSave(JSON.stringify(s)),s);
  s.records.AI.success=-1;assert.throws(()=>H.restore(s),/纪录/);
});
