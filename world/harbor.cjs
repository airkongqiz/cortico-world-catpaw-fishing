// One transaction engine for offline play, the World panel and the model's tools.
(function(R){
  "use strict";
  const goods = [
    ["rod1","轻巧竿",320,"绿区加宽 12°","鱼具"],
    ["rod2","大师竿",1450,"绿区加宽 24°","鱼具"],
    ["bait1","特调鱼饵",40,"5 份 · 解锁专属鱼种","消耗品",5],
    ["bait2","星光鱼饵",115,"5 份 · 更容易遇见珍品","消耗品",5],
    ["feed1","浮萍饲料",16,"4 份 · 每份养一尾","消耗品",4],
    ["feed2","丰收饲料",40,"4 份 · 时间减半","消耗品",4],
    ["map2","山海通行证",480,"解锁镜湖、珊瑚花园","航线"],
    ["map3","远洋通行证",1650,"解锁外海、海沟","航线"],
    ["tank1","宽景鱼缸",430,"鱼缸容量翻倍，生长快 25%","升级"],
    ["tank2","海洋馆",1520,"鱼缸容量四倍，生长快 60%","升级"],
    ["jar1","双层罐",170,"鱼干容量翻倍","升级"],
    ["jar2","大肚罐",650,"鱼干容量四倍","升级"],
    ["lake1","流萤之夜",520,"钓场 · 弯月、河灯与流萤","装饰"],
    ["lake2","樱花来信",800,"钓场 · 樱花枝与风铃","装饰"],
    ["aqua1","珍珠宫殿",390,"鱼缸 · 贝壳、珍珠与海底城堡","装饰"],
    ["tin1","蜜桃粉罐",280,"鱼干罐 · 桃枝与蝴蝶结","装饰"],
    ["tin2","午夜星罐",780,"鱼干罐 · 金月与星链","装饰"]
  ].map(([id,name,price,info,group,qty])=>({id,name,price,info,group,qty}));
  const entries = [...Object.values(R.catalog),...R.special];
  const meta = Object.fromEntries(entries.map(f=>[f.name,f]));
  const defaultPraise = true;
  const defaults = () => ({
    start:120, special:9, sell:100, buy:100, grow:100, tank:3, jar:12,
    sky:true,praise:defaultPraise,aiPlay:true,aiShop:true,aiShare:false,aiWait:30,notify:"piggyback",
    grades:[100,100,100,100,100,100], weights:{}, prices:{}, costs:{}
  });
  const shoreGoal=3;
  const newShoreCounts=()=>({"我":0,AI:0});
  function newRecords(old=false){
    const player=()=>({casts:0,success:0,earned:0,snacks:0,gifts:0,seen:{},grams:0,cm:0});
    return {old,我:player(),AI:player(),best:{},completed:{},keepsakes:[]};
  }
  const measures=[["grams","max","最重"],["cm","longest","最长"]];
  const lakes=R.spots.map(p=>({name:p.name,fish:Object.keys(p.odds)}));
  const complete=(s,p)=>p.fish.every(name=>s.book[name]);
  const display=f=>f.nickname?f.name+"「"+f.nickname+"」":f.name;
  const precious=f=>!f.item&&(meta[f.name].tier>=2||!!f.nickname||!!f.givenBy);
  function remember(s,text,at){
    s.records.keepsakes.unshift({text,at});
    s.records.keepsakes.length=Math.min(100,s.records.keepsakes.length);
  }
  function restoreRecords(s){
    if(s.records!==undefined){
      const r=s.records;
      check(r&&r.best&&r.completed&&Array.isArray(r.keepsakes)&&["我","AI"].every(k=>
        r[k]?.seen&&["casts","success","earned","snacks","gifts","grams","cm"].every(n=>int(r[k][n],0,Number.MAX_SAFE_INTEGER))),
        "渔场纪录无法读取，已保留原始存档。");
      return s;
    }
    // The old collection preserves global sizes and first dates, but not every cast or owner.
    const r=s.records=newRecords(true);
    for(const [name,entry] of Object.entries(s.book)){
      if(!Object.hasOwn(R.catalog,name))continue;
      for(const [unit,field] of measures){
        if(entry[field]>(r.best[unit]?.value||0))r.best[unit]={name,value:entry[field]};
      }
    }
    for(const {fish:f} of [...s.receipts].reverse()){
      if(!f||f.item||!s.book[f.name]||!["我","AI"].includes(f.player))continue;
      const p=r[f.player];
      p.seen[f.name]??=f.at;
      for(const [unit] of measures){
        p[unit]=Math.max(p[unit],f[unit]||0);
        const best=r.best[unit];
        if(best?.name===f.name&&best.value===f[unit]&&!best.actor)Object.assign(best,{actor:f.player,at:f.at});
      }
    }
    for(const p of lakes)if(complete(s,p))r.completed[p.name]=true;
    return s;
  }
  function noteCatch(s,f,now){
    if(f.item)return [];
    const r=s.records,actor=f.player,p=r[actor],other=actor==="我"?"AI":"我";
    const marks=[],who=actor==="我"?"你":"Coo";
    if(!p.seen[f.name]){
      p.seen[f.name]=f.at;
      marks.push("首次发现"+f.name);
    }
    for(const [unit,,title] of measures){
      const best=r.best[unit];
      if(f[unit]>(best?.value||0)){
        r.best[unit]={name:f.name,value:f[unit],at:f.at,actor};
        if(best)marks.push((best.actor===other?"打破"+(other==="AI"?" Coo ":"对方")+"的":"全场")+title+"纪录");
      }
      p[unit]=Math.max(p[unit],f[unit]);
    }
    for(const lake of lakes){
      if(!r.completed[lake.name]&&lake.fish.includes(f.name)&&complete(s,lake)){
        r.completed[lake.name]=f.at;
        const line="一起集齐了「"+lake.name+"」的全部鱼种！";
        marks.push(line);
        remember(s,line,now);
      }
    }
    if(meta[f.name].tier>=4&&s.book[f.name].count===1)remember(s,who+"首次钓到了"+R.grades[meta[f.name].tier]+"鱼 · "+f.name,now);
    return marks;
  }
  function firstOf(s,tier){
    return Object.entries(s.book).filter(([name,d])=>R.catalog[name]?.tier===tier&&Number.isFinite(Date.parse(d.first)))
      .map(([name,d])=>({name,at:d.first})).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))[0];
  }
  const fresh = () => ({
    version:2, revision:0, config:{goal:2,allowance:1,speed:1600,width:40,chance:80,details:1},
    loadout:{spot:0,rod:0,bait:0}, options:defaults(), coins:120, seq:0, catches:[],
    book:{}, tank:[], drying:[], jars:0, eaten:{"我":0,AI:0}, trips:{"我":null,AI:null},shoreLeft:newShoreCounts(),
    stock:{bait1:5,bait2:1,feed1:4,feed2:1}, owned:[], decor:{lake:"",tin:"",aqua:""},
    records:newRecords(), receipts:[], history:[], lastAI:0
  });
  function check(ok,message){if(!ok) throw new Error(message);}
  const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  function validateOptions(o) {
    check(o && int(o.start,0,1000000) && int(o.special,0,100) && int(o.sell,0,1000) &&
      int(o.buy,0,1000) && int(o.grow,1,10000) && int(o.tank,1,25) && int(o.jar,1,5000) &&
      int(o.aiWait,0,86400) && ["off","piggyback","debounce","flush","preempt","interrupt"].includes(o.notify)
      && [o.aiPlay,o.aiShare,o.aiShop].every(x=>typeof x==="boolean")
      && (o.sky===undefined||typeof o.sky==="boolean") && (o.praise===undefined||typeof o.praise==="boolean"),"设置超出可用范围。");
    check(Array.isArray(o.grades)&&o.grades.length===6&&o.grades.every(x=>int(x,0,1000)),"稀有度倍率须在 0 到 1000 之间。");
    for(const [key,source,max] of [["weights",entries,10000],["prices",entries,1000000],["costs",goods,1000000]]) {
      check(o[key] && !Array.isArray(o[key]) && typeof o[key]==="object" &&
        Object.entries(o[key]).every(([k,v])=>source.some(f=>(f.id??f.name)===k)&&int(v,0,max)),"请检查价格或种类权重。");
    }
    for (const i of R.spots.keys()) for (const b of R.baits.keys()) {
      const p=pool(o,i,b);
      check(o.special===0||p.some(f=>f.item),"请为至少一件其他物品保留权重，或将其他物品的总概率设为零。");
      check(o.special===100||p.some(f=>!f.item),"「"+R.spots[i].name+"」用"+R.baits[b]+"没有可钓的鱼，请恢复至少一种权重。");
    }
  }
  function validConfig(c) {
    return c && [1,2,3].includes(c.goal) && [0,1,2].includes(c.allowance) &&
      [1000,1600,2400].includes(c.speed) && [26,40,56].includes(c.width) && int(c.chance,0,100) &&
      (c.details===undefined||int(c.details,0,1));
  }
  function readConfig(c) {
    check(validConfig(c),"钓鱼设置超出范围。");
    const {goal,allowance,speed,width,chance,details=1}=c;
    return {goal,allowance,speed,width,chance,details};
  }
  function validGear(g){
    return g && int(g.spot,0,R.spots.length-1)&&int(g.bait,0,R.baits.length-1)&&int(g.rod,0,R.rods.length-1);
  }
  function register(s,f) {
    const rec=s.book[f.name]??={count:0,max:0,longest:0,first:f.at};
    rec.count++;
    rec.max=Math.max(rec.max,f.grams);
    rec.longest=Math.max(rec.longest,f.cm||0);
  }
  // A save freezes running jobs. Rebase only their clocks, never journal times or AI cooldowns.
  const pending=s=>s.drying.length>0||s.tank.some(f=>f.due);
  const due=(s,now=Date.now())=>s.drying.some(f=>f.due<=now)||s.tank.some(f=>f.due&&f.due<=now);
  const freeze=(s,now=Date.now())=>pending(s)?{...s,pausedAt:now}:s;
  // Legacy display names are also keys in the collection, prices and drop weights.
  function parseSave(raw){
    return restore(JSON.parse(raw.replaceAll("猫爪贝壳","潮纹贝壳")
      .replaceAll("海王的逗猫棒","海王的羽毛笔").replaceAll("蜜桃猫罐","蜜桃粉罐")));
  }
  function restore(data,now=Date.now()) {
    check(data && [1,2].includes(data.version) && int(data.revision,0,Number.MAX_SAFE_INTEGER) &&
      validConfig(data.config)&&validGear(data.loadout)&&Array.isArray(data.catches)&&
      data.catches.every(f=>f && typeof f.id==="string" && ["我","AI"].includes(f.player) &&
      Object.hasOwn(meta,f.name)&&typeof f.place==="string"&&int(f.grams,0,1000000)),"存档损坏或版本不兼容，原文件已保留。");
    check(data.shoreLeft===undefined||["我","AI"].every(p=>int(data.shoreLeft?.[p],0,shoreGoal)),"岸钓进度异常，原始内容未覆盖。");
    if(data.version===1){
      const s={...fresh(),...data,options:{...defaults(),...data.options},config:readConfig(data.config),version:2};
      for(const f of [...s.catches].reverse()){ f.no=++s.seq; register(s,f); }
      if(s.loadout.rod) s.owned.push("rod"+s.loadout.rod);
      delete s.records;
      return restoreRecords(s);
    }
    validateOptions(data.options);
    check(Array.isArray(data.tank)&&Array.isArray(data.receipts)&&Array.isArray(data.owned)&&
      int(data.coins,0,Number.MAX_SAFE_INTEGER)&&int(data.jars,0,Number.MAX_SAFE_INTEGER)&&
      data.stock && data.trips && data.book && data.decor && data.eaten && Array.isArray(data.history) &&
      int(data.seq,0,Number.MAX_SAFE_INTEGER) && data.tank.every(f=>Object.hasOwn(R.catalog,f.name)) &&
      ["我","AI"].every(p=>data.trips[p]===null||Array.isArray(data.trips[p]?.loot)),"存档内容缺失，已停止写入。");
    const {pausedAt,...rest}=data;
    const s={shoreLeft:newShoreCounts(),...rest,options:{sky:true,praise:defaultPraise,...rest.options},config:readConfig(data.config),drying:data.drying??[]};
    check(Array.isArray(s.drying)&&s.drying.every(f=>Object.hasOwn(R.catalog,f.name)&&
      int(f.portions,1,12)&&Number.isFinite(f.due)&&f.due-f.fed===DRY_MS)&&
      s.jars+reserved(s)<=capacity(s,"jar"),"鱼干存档异常，原始内容未覆盖。");
    if(pending(s)){
      // Older saves have no checkpoint. Use the last recorded activity as the best known online time.
      const stopped=pausedAt??s.history[0]?.at??now;
      check(Number.isFinite(stopped),"无法读取存档计时。");
      const resume=f=>{
        if(!f.due)return f;
        const gap=now-Math.max(stopped,f.fed);
        return {...f,fed:f.fed+gap,due:f.due+gap};
      };
      s.tank=s.tank.map(resume);
      s.drying=s.drying.map(resume);
    }
    return restoreRecords(s);
  }
  function pool(o,spot,bait) {
    const list=[];
    function group(rows,share) {
      const weights=rows.map(f=>f.weight*(o.weights[f.name]??100)*o.grades[f.tier]);
      const total=weights.reduce((a,b)=>a+b,0);
      rows.forEach((f,i)=>{ if(share && weights[i]) list.push({...f,weight:share*weights[i]/total}); });
    }
    group(R.fishPool(spot,bait),100-o.special);
    group(R.special,o.special);
    const sum=list.reduce((n,f)=>n+f.weight,0);
    for(const f of list) f.weight=f.weight*100/sum;
    return list;
  }
  function cost(s,g){return Math.round((s.options.costs[g.id]??g.price)*s.options.buy/100);}
  function value(s,f){
    const data=meta[f.name];
    const size=f.item?1:0.85+0.30*Math.min(1,Math.max(0,(f.grams-data.min)/(data.max-data.min)));
    return Math.round((s.options.prices[f.name]??data.price)*size*s.options.sell/100*(f.young?0.55:1));
  }
  function unlocked(s,i){const lv=R.spots[i].level;return lv===1||s.owned.includes("map"+lv);}
  const rank=(s,key)=>s.owned.includes(key+"2")?2:s.owned.includes(key+"1")?1:0;
  const capacity=(s,key)=>s.options[key]*2**rank(s,key);
  const dry=f=>f.young?1:meta[f.name].dry;
  const DRY_MS=30*60000;
  const reserved=s=>s.drying.reduce((n,f)=>n+f.portions,0);
  const label=f=>f.name+(f.item?"":" · "+f.grams+" 克");
  function risk(trip){return !!trip && trip.loot.length>=3;}
  function journal(s,text,now) {
    s.history.unshift({text,at:now});
    s.history.length=Math.min(30,s.history.length);
  }
  function duration(s,f,food) {
    return Math.round((1+meta[f.name].tier)*3600000*100/s.options.grow/[1,1.25,1.6][rank(s,"tank")]/(food===2?2:1));
  }
  function mature(s,now) {
    let count=0;
    for(const f of [...s.tank]){
      if(!f.due||f.due>now||s.tank.length>=capacity(s,"tank"))continue;
      const d=meta[f.name];
      const no=++s.seq;
      s.tank.push({name:f.name,color:d.color,player:f.player,grams:d.min,cm:Math.round(d.length*.3),
        place:"鱼缸繁殖",at:new Date(now).toISOString(),no,id:"young-"+no,young:true});
      delete f.due; delete f.fed;
      f.grams=Math.min(d.max,Math.round(f.grams*1.09));
      f.cm=Math.min(d.length,Math.round((f.cm||d.length*.6)*1.04));
      count++;
    }
    if(count)journal(s,"鱼缸里多了 "+count+" 尾小鱼。",now);
    const before=s.jars;
    s.drying=s.drying.filter(f=>{
      if(f.due>now)return true;
      s.jars+=f.portions;
      return false;
    });
    const dried=s.jars-before;
    if(dried)journal(s,dried+" 份小鱼干晒好了，已放进鱼干罐。",now);
    return {born:count,dried};
  }
  function checkReel({clicks,config,loadout,timedOut,usedMs},hook) {
    check(validConfig(config)&&validGear(loadout)&&Array.isArray(clicks)&&clicks.length<=config.goal+config.allowance,"无效的收线记录。");
    let round=R.newRound(config.goal,config.allowance);
    for(const click of clicks) {
      check(round.outcome==="playing"&&int(click?.start,12,168)&&Number.isFinite(click.angle)&&
        click.angle>=0&&click.angle<=180,"无效的点击记录。");
      const end=click.start+R.zoneWidth(config.width,loadout.rod);
      check(end<=168,"无效的绿区。");
      round=R.reel(round,{start:click.start,end},click.angle);
    }
    if(timedOut){
      check(hook&&round.outcome==="playing"&&usedMs===R.reelLimit(config,hook.tier),"收线时间记录无效。");
      return false;
    }
    if(hook)check(Number.isFinite(usedMs)&&usedMs>=0&&usedMs<R.reelLimit(config,hook.tier),"收线时间记录无效。");
    check(round.outcome!=="playing","还没有完成收线。");
    return round.outcome==="caught";
  }
  function draw(s,actor,spot,bait,id,now,rng,hook) {
    const row=hook??R.choose(pool(s.options,spot,bait),rng);
    const fish={id,no:++s.seq,name:row.name,player:actor,color:row.color,place:R.spots[spot].name,
      at:new Date(now).toISOString(),bait:R.baits[bait],grams:0};
    if(row.item)fish.item=true;
    else {
      const size=rng();
      fish.grams=row.min+Math.floor(size*(row.max-row.min+1));
      fish.cm=Math.max(1,Math.round(row.length*(.35+.65*Math.cbrt(size))));
    }
    register(s,fish);
    return fish;
  }
  function tripInfo(t) {
    if(!t)return "日常垂钓，直接入篓";
    return "出航 "+t.loot.length+"/6 · 奖励 "+t.bonus+" 金"+(risk(t)?" · 再失手损失最近一件":" · 暂无损失风险");
  }
  function sailingStatus(s,actor){
    if(s.trips[actor])return tripInfo(s.trips[actor]);
    const left=s.shoreLeft[actor];
    return left?"岸边再钓到 "+left+" 件就能出航，鱼和物品都算":"岸钓收获直接入库，随时可出航";
  }
  const sailingRule="带回收获后，在岸边钓到 "+shoreGoal+" 件就能再次出航。鱼和物品都算，空船返航不用等。";
  // Callers commit the returned copy only after the save succeeds.
  function run(state,cmd,actor="我",now=Date.now(),rng=Math.random) {
    const ai=actor==="AI", key=cmd.key;
    check(ai||actor==="我","未知玩家。");
    check(typeof key==="string"&&/^[a-z0-9-]{12,80}$/i.test(key),"无效的操作编号。");
    const old=state.receipts.find(r=>r.key===key);
    if(old)return {...old,state,duplicate:true};
    const s=structuredClone(state);
    const {born,dried}=mature(s,now);
    const op=cmd.op, t=s.trips[actor], o=s.options;
    const can=f=>!ai||f.player==="AI"||o.aiShare;
    if(ai){
      check(o.aiPlay,"用户暂停了 AI 游玩。");
      check(!["configure","equip","tune","reset"].includes(op),"这项设置只能由用户修改。");
    }
    let message="", fish, lost, bonus=0,marks=[];
    const byNo=list=>{
      const index=list.findIndex(f=>f.no===cmd.no);
      check(index>=0,"没有这件收获，可能已经处理过了。");
      check(can(list[index]),"用户仅允许你处理自己钓到的鱼。");
      if(op==="dry"||op==="sell"){
        const f=list[index];
        check(!f.lockedBy,"已收藏，不能出售或晾晒。");
        check(!precious(f)||cmd.confirm===true,"这尾鱼很珍贵。请先确认，再决定是否继续。");
      }
      return list.splice(index,1)[0];
    };
    switch(op) {
      case "configure":{
        s.config=readConfig(cmd.config);
        message="已应用钓鱼设置";break;
      }
      case "tune":{
        validateOptions(cmd.options);
        if(cmd.config!==undefined)s.config=readConfig(cmd.config);
        // A settings form opened before the switch existed must preserve a saved opt-out.
        s.options={...structuredClone(cmd.options),sky:cmd.options.sky??o.sky??true,praise:cmd.options.praise??o.praise??defaultPraise};
        check(capacity(s,"tank")>=s.tank.length+s.tank.filter(f=>f.due).length&&capacity(s,"jar")>=s.jars+reserved(s),"新容量小于已有库存或预留位置，请先腾出空间。");
        if(s.seq===0 && !s.history.length && s.owned.length===0 && s.coins===o.start) s.coins=s.options.start;
        message="渔场规则已保存";break;
      }
      case "equip":{
        const g=cmd.loadout;
        check(validGear(g),"未知钓具。");
        check(!g.rod||s.owned.includes("rod"+g.rod),"请先在商店购买这根鱼竿。");
        check(unlocked(s,g.spot),"请先在商店解锁航线。");
        check(!g.bait||s.stock["bait"+g.bait]>0,"饵料不足，请购买或使用普通饵。");
        s.loadout={rod:g.rod,spot:g.spot,bait:g.bait};message="装备已更换";break;
      }
      case "depart":{
        check(!t,"已经在出航中。");
        check(!s.shoreLeft[actor],sailingStatus(s,actor)+"。");
        s.trips[actor]={loot:[],bonus:0};message="已出航，随时返航可保住全部战利品。";break;
      }
      case "return":{
        check(t,"还没有出航。");
        s.catches.unshift(...t.loot.slice().reverse());
        s.records[actor].earned+=t.bonus;s.coins+=t.bonus;s.trips[actor]=null;
        if(t.loot.length)s.shoreLeft[actor]=shoreGoal;
        message="已带回 "+t.loot.length+" 件收获，获得 "+t.bonus+" 金币。"+sailingStatus(s,actor)+"。";break;
      }
      case "cast":{
        const g=cmd.loadout;
        check(validGear(g)&&unlocked(s,g.spot),"钓场尚未解锁或钓具无效。");
        check(ai||!g.rod||s.owned.includes("rod"+g.rod),"请先购买鱼竿。");
        check(!t||t.loot.length<6,"船舱已满，请先返航。");
        if(ai) {
          const wait=Math.ceil((s.lastAI+o.aiWait*1000-now)/1000);
          check(!s.lastAI||wait<=0,"刚抛过竿，"+wait+" 秒后再来。");
          s.lastAI=now;
        }
        let bait=g.bait;
        if(bait && !s.stock["bait"+bait]) {
          check(!ai,"饵料不足，可以改用普通鱼饵。");
          bait=0;
        }
        if(bait) {
          s.stock["bait"+bait]--;
          if(!s.stock["bait"+bait] && s.loadout.bait===bait)s.loadout.bait=0;
        }
        // A manual bite has already drawn its species. Keep that catch through retries.
        let hook;
        if(!ai&&cmd.hook!==undefined){
          // A change to drop weights during a cast applies to the next bite.
          hook=[...R.fishPool(g.spot,g.bait),...R.special].find(f=>f.name===cmd.hook);
          check(hook,"本竿的鱼种已不在钓场中。");
        }
        const won=ai?R.aiOutcome(s.config.chance,rng)==="caught":checkReel(cmd,hook);
        s.records[actor].casts++;
        if(!won){
          if(risk(t)){
            lost=t.loot.pop();
            t.bonus=Math.max(0,t.bonus-(lost.tripBonus??12));
          }
          message=(!ai&&cmd.timedOut?"收线超时，":"")+"鱼溜走了"+(lost?"，落水一件"+lost.name+"。":"。");
        } else {
          fish=draw(s,actor,g.spot,bait,key,now,rng,hook);
          s.records[actor].success++;
          marks=noteCatch(s,fish,now);
          message="在"+fish.place+"钓到了"+label(fish);
          if(t){
            t.loot.push(fish);
            bonus=t.loot.length*4;
            if(rng()<.18){bonus+=20;message+="，发现藏宝瓶 +20 金";}
            fish.tripBonus=bonus;t.bonus+=bonus;message+="。"+tripInfo(t);
          }else {
            s.catches.unshift(fish);
            message+="，已收入共享鱼篓。";
            if(s.shoreLeft[actor]>0)s.shoreLeft[actor]--;
          }
        }
        break;
      }
      case "lock": case "rename": case "giveFish":{
        const f=(op==="rename"?s.tank:op==="giveFish"?s.catches:[...s.catches,...s.tank]).find(f=>f.no===cmd.no);
        check(f&&!f.item,"请确认鱼的编号和所在位置。");
        check(!ai||f.player===actor,"只能操作自己的鱼。");
        if(op==="lock"){
          check(typeof cmd.locked==="boolean","请选择收藏或取消收藏。");
          check(!ai||f.lockedBy!=="我","请保留用户的收藏。");
          if(cmd.locked)f.lockedBy=actor;else delete f.lockedBy;
          message=(cmd.locked?"已收藏":"已取消收藏")+display(f)+"。";
        }else if(op==="rename"){
          const name=typeof cmd.nickname==="string"?cmd.nickname.trim():null;
          check(name!==null&&/^[\p{L}\p{N}·ー ]{0,12}$/u.test(name),"请用 1 到 12 个汉字、字母或数字取名，留空可清除。");
          if(name)f.nickname=name;else delete f.nickname;
          message=name?"给"+f.name+"取名为「"+name+"」。":"清除了"+f.name+"的名字。";
        }else{
          check(f.player===actor,"只能赠送自己的鱼。");
          check(!f.lockedBy,"收藏中的鱼需要先取消收藏。");
          f.caughtBy??=actor;
          f.givenBy=actor;f.givenAt=now;f.player=ai?"我":"AI";
          s.records[actor].gifts++;
          message="把"+display(f)+"（#"+f.no+"）送给了"+(ai?"用户":" Coo")+"。";
          remember(s,(ai?"Coo":"你")+message,now);
        }
        break;
      }
      case "sell":{
        const f=byNo(s.catches),price=value(s,f);
        s.records[actor].earned+=price;s.coins+=price;message="售出"+f.name+"，获得 "+price+" 金币。";break;
      }
      case "dry":{
        const f=byNo(s.catches);
        check(!f.item,"只有鱼类才能做成鱼干。");
        const n=dry(f);
        check(n+s.jars+reserved(s)<=capacity(s,"jar"),"罐子装不下，晾晒中的鱼也会预留位置。");
        s.drying.push({name:f.name,no:f.no,player:f.player,fed:now,due:now+DRY_MS,portions:n});
        message="开始晾晒"+f.name+"，在线 30 分钟后自动装罐 "+n+" 份。";break;
      }
      case "eat": case "gift":{
        check(s.jars>0,s.drying.length?"鱼干还在晾晒，晒好才能吃或分享。":"鱼干罐空了。");
        s.jars--;
        const who=op==="eat"?actor:ai?"我":"AI";
        s.eaten[who]++;
        if(op==="gift")s.records[actor].snacks++;
        message=op==="eat"?"吃掉了一份小鱼干。":ai?"给用户分享了一份小鱼干。":"给 Coo 分享了一份小鱼干，已经吃掉啦！";break;
      }
      case "put":{
        const f=byNo(s.catches);
        check(!f.item,"只能放入鱼类。");
        check(s.tank.length+s.tank.filter(x=>x.due).length<capacity(s,"tank"),"鱼缸已满或已为幼鱼预留空位。");
        s.tank.push(f);message=f.name+"住进了鱼缸。";break;
      }
      case "take":{
        const f=byNo(s.tank);
        check(!f.due,"正在繁殖，完成后再取出。");
        s.catches.unshift(f);message=f.name+"回到了鱼篓。";break;
      }
      case "feed":{
        const f=s.tank.find(x=>x.no===cmd.no);
        check(f&&can(f),"这尾鱼不在缸内或不属于你。");
        check(!f.young&&!f.due,"幼鱼或已经喂过的鱼不能再次投喂。");
        check(s.tank.length+s.tank.filter(x=>x.due).length<capacity(s,"tank"),"请先为幼鱼留出一个空位。");
        const food=cmd.food??1;
        check(int(food,1,2)&&s.stock["feed"+food]>0,"请先购买饲料。");
        s.stock["feed"+food]--;f.fed=now;f.due=now+duration(s,f,food);
        message="投喂了"+f.name+"，再在线约 "+Math.ceil((f.due-now)/60000)+" 分钟会有一尾幼鱼。";break;
      }
      case "buy":{
        check(!ai||o.aiShop,"用户暂停了 AI 购物。");
        const g=goods.find(g=>g.id===cmd.sku);
        check(g,"未知商品。");
        check(g.qty||!s.owned.includes(g.id),"已经拥有了。");
        if(["jar2","tank2","map3"].includes(g.id))check(s.owned.includes({jar2:"jar1",tank2:"tank1",map3:"map2"}[g.id]),"请先购买上一级。");
        const price=cost(s,g);
        check(s.coins>=price,"金币不足，还差 "+(price-s.coins)+" 金币。");
        s.coins-=price;
        if(g.qty)s.stock[g.id]+=g.qty;
        else s.owned.push(g.id);
        message="买下"+g.name+"，花费 "+price+" 金币。";break;
      }
      case "wear":{
        const slot=cmd.slot;
        check(["lake","tin","aqua"].includes(slot)&&
          (cmd.sku===""||s.owned.includes(cmd.sku)&&cmd.sku.startsWith(slot)),"还没有这件装饰。");
        s.decor[slot]=cmd.sku;message="装饰已更换。";break;
      }
      default: throw new Error("未知操作。");
    }
    if(marks.length)message+=" "+marks.join(" · ");
    if(!["configure","equip","tune"].includes(op))journal(s,(ai?"AI":"你")+" · "+message,now);
    const result={key,message,marks,...(fish?{fish}:{}),...(lost?{lost}:{}),bonus};
    s.receipts.unshift(result);s.receipts.length=Math.min(128,s.receipts.length);
    s.revision++;
    return {...result,state:s,born,dried};
  }
  const api={display,precious,firstOf,lakes,fresh,restore,parseSave,goods,defaults,meta,entries,run,mature,pool,cost,value,unlocked,
    capacity,dry,reserved,pending,due,freeze,label,risk,tripInfo,sailingStatus,sailingRule,shoreGoal,duration,validGear,validConfig,validateOptions};
  if(typeof module==="object"&&module.exports)module.exports=api;else globalThis.Harbor=api;
})(typeof module==="object"&&module.exports?require("./rules.cjs"):globalThis.PondRules);
