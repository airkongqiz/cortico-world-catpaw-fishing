(() => {
  "use strict";
  const rules = globalThis.PondRules;
  const $ = id => document.getElementById(id);
  const read = () => Object.fromEntries(["goal","allowance","speed","width","chance","details"].map(id => [id, +$(id).value]));
  let config;
  const equipment = ["spot","rod","bait"];
  let loadout = {spot:0,rod:0,bait:0};
  let mode = "human", phase, round, target, angle, elapsed, lastFrame, then, biteAt;
  let hook,limit,usedMs=0,lastCheckpoint=0,timedOut=false;
  let audio, sound = false;
  const world = globalThis.pondWorld, H=globalThis.Harbor;
  const storageKey="catpaw-fishing-v2";
  const makeId=()=>Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,"0")).join("");
  let state, clicks=[], revision=-1, retry, local, volatile=false;
  const lodge=world?null:createLodge({state:()=>state,operate,refresh,simulated:()=>mode==="ai"});
  function persist(next){
    if(!volatile){
      try{localStorage.setItem(storageKey,JSON.stringify(H.freeze(next)));}
      catch{volatile=true;$("home").title="浏览器存储不可用，请保留本页。";}
    }
    local=next;
  }
  // Offline preview uses a separate local save. It never talks to the installed World.
  async function call(method,input) {
    if(world)return world(method,input);
    if(!local) {
      let raw;
      try{raw=localStorage.getItem(storageKey);}catch{volatile=true;}
      local=raw?H.parseSave(raw):H.fresh();
    }
    if(method==="snapshot"){
      const now=Date.now();
      if(H.due(local,now)){
        const next=structuredClone(local);
        H.mature(next,now);
        next.revision++;persist(next);
      }
      return local;
    }
    const cmd=method==="record"?{...input,op:"cast"}:method==="equip"?{op:"equip",loadout:input,key:makeId()}:
      method==="configure"?{op:"configure",config:input,key:makeId()}:input;
    const actor=mode==="ai"&&["depart","return","cast"].includes(cmd.op)?"AI":"我";
    try {
      // Manual simulated casts have no model cooldown.
      const source=actor==="AI"&&cmd.op==="cast"?{...local,lastAI:0}:local;
      const result=H.run(source,cmd,actor);
      persist(result.state);
      return ["equip","configure"].includes(method)?local:result;
    }catch(e){return {error:e.message,state:local};}
  }
  async function operate(cmd) {
    const result=await call("play",{...cmd,key:makeId()});
    accept(result.state);
    return result;
  }
  function scene(){
    const game=$("game"),spot=loadout.spot;
    if(game.dataset.spot!==String(spot))globalThis.paintWater(document.querySelector(".scenery"),spot);
    game.dataset.spot=spot;game.dataset.theme=state.decor.lake;
    $("locationName").textContent=rules.spots[spot].name;
    const {phase:light,effect}=globalThis.skyFor(spot,state.decor.lake,state.options.sky,Date.now());
    if(game.dataset.light!==light){
      game.dataset.light=light;
      $("lighting").innerHTML=globalThis.lightArt(light);
    }
    const weather=$("weather");
    if(weather.dataset.theme!==state.decor.lake){
      $("season").innerHTML=globalThis.lakeArt(state.decor.lake);
      weather.dataset.theme=state.decor.lake;
    }
    if(weather.dataset.effect===effect)return;
    $("weather").dataset.effect=effect;
    $("weather").replaceChildren();
    if(effect)for(let i=0;i<26;i++){
      const dot=document.createElement("span");
      dot.className=effect;dot.style.left=((i*37)%108-7)+"%";
      if(effect==="foam")dot.style.top=(48+i*13%50)+"%";
      dot.style.animationDelay=-(i*2.7)+"s";dot.style.animationDuration=(effect==="rain"?1+i%7*.09:6+i%9)+"s";
      $("weather").append(dot);
    }
  }
  function castLabel(again=false){
    if(state.trips[mode==="human"?"我":"AI"]?.loot.length===6)return "返航入库";
    return again?"再抛一竿":mode==="human"?"抛竿":"试钓一竿";
  }
  function voyage(){
    const actor=mode==="human"?"我":"AI",t=state.trips[actor],left=state.shoreLeft[actor];
    $("voyage").hidden=!world&&!t&&!left;
    $("voyage").textContent=t?H.tripInfo(t)+" ›":left?"出航 · 岸钓 "+(H.shoreGoal-left)+"/"+H.shoreGoal:"出航";
    $("voyage").title=H.sailingStatus(state,actor);
    if(phase==="result"||phase==="ready")$("action").querySelector("span").textContent=
      castLabel();
  }
  const board = document.querySelector(".board");
  const summary = $("summary");
  let background = false;
  const card = $("catchCard");
  const motion=globalThis.matchMedia?.("(prefers-reduced-motion: no-preference)");
  const animateAngler=globalThis.Angler.mount();
  const dialogs = [$("tackle"), card, $("boat")];
  const controls = ["gearOpen","voyage"];
  if(!world){
    dialogs.push($("options"),$("inventory"));
    controls.push("human","ai","settings","home","wallet","bag");
  }
  const paused = () => background || document.hidden || dialogs.some(dialog => dialog.open);
  const icon = '<svg aria-hidden="true"><use href="#fish"/></svg>';

  function point(deg, radius) {
    const a = deg * Math.PI / 180;
    return [210 - radius * Math.cos(a), 207 - radius * Math.sin(a)].join(" ");
  }
  for (let deg=0; deg<=180; deg+=5) {
    const major = deg % 15 === 0;
    const path = document.createElementNS("http://www.w3.org/2000/svg","path");
    path.setAttribute("d","M" + point(deg,major ? 132 : 137) + "L" + point(deg,144));
    path.setAttribute("stroke-width",major ? 3 : 1.3);
    path.setAttribute("opacity",major ? 0.9 : 0.58);
    $("ticks").append(path);
  }
  function tone(note, delay=0) {
    if (!sound || !audio) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + delay;
    osc.frequency.value = note;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.09,t+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.25);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t+.26);
  }
  function setPhase(next, message, label, hint) {
    phase = next;
    $("game").dataset.phase = next;
    board.hidden = !["hooked","active","feedback"].includes(next);
    if(next!=="result")summary.hidden=true;
    elapsed = 0;
    lastFrame = null;
    $("message").textContent = message;
    $("action").querySelector("span").textContent = label;
    // Prevent a mode change or settings reset from losing a pending reward.
    const locked = ["hooked","feedback","waiting","saving"].includes(next);
    $("action").disabled = locked;
    for (const id of controls) $(id).disabled = locked || next === "retry";

    $("hint").textContent = hint;
    board.style.cursor = $("action").disabled ? "default" : "pointer";
  }
  function showSummary(title, detail, color="#ffd48e") {
    summary.hidden = false;
    summary.querySelector("svg").style.color = color;
    summary.querySelector("strong").textContent = title;
    summary.querySelector("span").textContent = detail;
  }
  function showCatch(fish,destination,marks){
    $("catchMarks").textContent=marks.some(m=>m.includes("纪录"))?"✦ 新纪录！ "+marks.join(" · "):marks.join(" · ");
    const d=H.meta[fish.name];
    $("catchPlace").textContent=fish.place+" · "+fish.bait;
    $("catchArt").innerHTML=globalThis.catchPortrait(fish);
    card.style.setProperty("--grade",d.color);
    $("catchName").textContent=fish.name;
    $("catchLatin").textContent=d.latin||"物品";
    $("catchNote").textContent=d.note;
    $("weightRow").hidden=$("lengthRow").hidden=!!fish.item;
    $("catchWeight").textContent=fish.item?"":fish.grams+" 克";
    $("catchLength").textContent=fish.item?"":fish.cm+" 厘米";
    $("catchGrade").textContent=rules.grades[d.tier];
    $("catchPrice").textContent=H.value(state,fish)+" 金币";
    $("catchStore").textContent=destination;
    card.dataset.rare=String(d.tier>=2);
    $("castAgain").textContent=castLabel(true);
    card.returnValue="";
    card.showModal();
    card.querySelector(".catchActions button")?.focus?.({preventScroll:true});
  }
  card.onclose=()=>{
    if(phase!=="result")return;
    reset();
    if(card.returnValue==="cast")act();
  };
  function score() {
    const human = mode === "human";
    $("hits").textContent = human ? "命中" : "AI 试钓";
    if (human) {
      for (let i=0; i<round.goal; i++) {
        $("hits").insertAdjacentHTML("beforeend",icon);
        if (i >= round.hits) $("hits").lastElementChild.classList.add("empty");
      }
    }
    $("lives").textContent = human
      ? round.misses>round.allowance?"失手":round.misses===round.allowance?"不能再失误":"可失误 "+(round.allowance-round.misses)+" 次"
      : "成功率 " + config.chance + "%";
  }
  function draw(sweep=elapsed) {
    angle = rules.angleAt(sweep,config.speed,(round.hits+round.misses)%2 === 1);
    $("needle").setAttribute("transform","rotate(" + angle + " 210 207)");
  }
  function showTime(){
    const left=Math.max(0,limit-usedMs);
    const label=(Math.ceil(left/100)/10).toFixed(1)+" 秒";
    if($("countdown").textContent!==label)$("countdown").textContent=label;
    $("timeBar").style.transform="scaleX("+left/limit+")";
    $("score").dataset.low=String(left<=config.speed*1.5);
  }
  function checkpoint(key,sweep=phase==="active"?elapsed:0){
    lastCheckpoint=usedMs;
    globalThis.saveCast?.({stage:"active",clicks,config,loadout,hook,usedMs,timedOut,key,
      target:phase==="active"||phase==="hooked"?target:undefined,sweep});
  }
  function bite(savedTarget,sweep=0) {
    hook??=rules.choose(H.pool(state.options,loadout.spot,loadout.bait)).name;
    limit=rules.reelLimit(config,H.meta[hook].tier);
    target = savedTarget??rules.zone(rules.zoneWidth(config.width,loadout.rod));
    $("target").setAttribute("d","M" + point(target.start,169) + "A169 169 0 0 1 " + point(target.end,169));
    const start=()=>{
      setPhase("active",round.hits + round.misses ? "稳住，再来一次！" : "鱼咬钩啦！","收线","指针进入绿色区时，点击收线");
      elapsed=sweep;
      draw();showTime();
      checkpoint();
    };
    if(motion?.matches&&board.hidden){
      // The clock and input only start after the dial has settled.
      setPhase("hooked","鱼咬钩啦！","准备收线","指针进入绿色区时，点击收线");
      draw(sweep);showTime();
      checkpoint(undefined,sweep);
      then=start;
    }else start();
    tone(660);
  }
  function accept(next){
    if(!next||next.revision<revision)return;
    revision=next.revision;
    state=next;
    if(!world){
      $("count").textContent=state.catches.length;
      $("cash").textContent=state.coins;
    }
    if(volatile)$("home").textContent="小屋 · 临时存档";
    scene();voyage();lodge?.updated();
  }
  async function save(method,input,done) {
    setPhase("saving","同步渔场中…","请稍候","正在连接共享鱼篓");
    let result;
    try {result=await call(method,input);}
    catch {
      retry=()=>save(method,input,done);
      setPhase("retry","暂时没能同步","重试",world?"请确认渔场已启用，留在本页可重试":"无法读取本地存档，原始内容未覆盖");
      return;
    }
    retry=null;
    accept(result.state??result);
    if(result.error){
      if(method==="record")globalThis.saveCast?.(null);
      showSummary("暂时无法操作","请查看下方提示");
      setPhase("result","稍等一下",castLabel(),result.error);
      return;
    }
    done(result);
  }
  function finish(key=makeId()){
    const human=mode==="human";
    save("record",{key,clicks,config,loadout,hook,usedMs,timedOut},result=>{
      globalThis.saveCast?.(null);
      const fish=result.fish,t=state.trips[human?"我":"AI"];
      if(fish){
        const d=H.meta[fish.name];
        const destination=t?"已入船舱 · 返航可得本竿奖金 "+result.bonus+" 金":"已入"+(world?"仓库":"鱼篓");
        showSummary(fish.name,rules.grades[d.tier]+(fish.item?" · 其他":" · "+fish.grams+" 克"),fish.color);
        setPhase("result",fish.item?"捞到宝贝了！":human?"钓上来啦！":"AI 钓到了！",
          castLabel(),
          t?destination:fish.item?d.note:destination+" · "+fish.cm+" cm · 可卖 "+H.value(state,fish)+" 金");
        if(state.config.details!==0)showCatch(fish,destination,result.marks??[]);
        else if(result.marks?.length)$("hint").textContent=result.marks.join(" · ");
        tone(659);tone(784,.09);tone(988,.18);
      }else{
        showSummary("鱼溜走了",timedOut?"收线超时 · 命中 "+round.hits+"/"+round.goal:human?"失误次数已用尽":"这次没有钓到鱼","#8aaeb2");
        setPhase("result","下次再来！",castLabel(),result.lost?"浪花卷走了"+result.lost.name:human?"看准绿区，按空格也能收线":"本次试钓未命中");
        tone(330);tone(247,.13);
      }
    });
  }
  function prepare(){
    config=state.config;
    loadout=state.loadout;
    clicks=[];
    hook=undefined;usedMs=0;timedOut=false;
    scene();voyage();
    round=rules.newRound(config.goal,config.allowance);score();
  }
  function reset(){
    prepare();
    globalThis.saveCast?.(null);
    if(mode==="human")setPhase("ready","来钓一竿吧！","抛竿",rules.rods[loadout.rod].name+" · "+rules.baits[loadout.bait]);
    else setPhase("ready","轮到 AI 了","试钓一竿","模拟收获会保存在本地，不调用模型");
    voyage();
  }
  function resume(snapshot){
    const p=snapshot.progress;
    if(!world||!p||!H.validGear(p.loadout)||!H.validConfig(p.config)||!Array.isArray(p.clicks))return reset();
    config=p.config;loadout=p.loadout;clicks=p.clicks;
    hook=p.hook;usedMs=p.usedMs??0;timedOut=!!p.timedOut;
    round=rules.newRound(config.goal,config.allowance);
    for(const c of clicks)round=rules.reel(round,{start:c.start,end:c.start+rules.zoneWidth(config.width,loadout.rod)},c.angle);
    scene();score();
    if(p.key)return finish(p.key);
    if(!clicks.length&&!hook){
      // Before a bite, the selected gear may have changed on another tab.
      const same=JSON.stringify(config)===JSON.stringify(state.config)&&JSON.stringify(loadout)===JSON.stringify(state.loadout);
      if(!same)return reset();
      if(p.stage==="waiting"&&Number.isFinite(p.biteAt))return waitForBite(p.biteAt);
      if(p.stage!=="active")return reset();
    }
    bite(p.target,p.sweep);
  }
  function waitForBite(at){
    biteAt=at;
    setPhase("waiting","抛竿啦！","等待咬钩…","等浮漂一动，就可以收线了");
    globalThis.saveCast?.({stage:"waiting",clicks,config,loadout,biteAt});
  }
  function act() {
    if (paused()) return;
    if (phase === "retry") return retry();
    if (!["ready","result","active"].includes(phase))return;
    if (state?.trips[mode==="human"?"我":"AI"]?.loot.length===6) return openBoat();
    if (phase !== "active"){
      prepare();
      waitForBite(Date.now()+3000+Math.floor(Math.random()*2000));
      tone(440);
      return;
    }
    // Use the angle of the displayed frame, even when the next frame is late.
    clicks.push({start:target.start,angle});
    round = rules.reel(round, target, angle);
    score();
    const done = round.outcome !== "playing";
    const message = round.hit ? "命中了！" : "偏了一点！";
    $("game").dataset.hit=String(round.hit);
    setPhase("feedback",message,round.hit ? "命中" : "错过",done ? "正在收竿…" : round.hit ? "还差 " + (round.goal-round.hits) + " 次命中" : "还有机会，注意绿色区域");
    tone(round.hit ? 880 : 247);
    const key=done?makeId():undefined;
    checkpoint(key);
    then = () => done ? finish(key) : bite();
  }
  let skyMinute=-1;
  function frame(t) {
    if (paused()) lastFrame = null;
    else {
      // Clamp long frames so a suspended window cannot skip across the green zone.
      const delta=lastFrame===null?0:Math.min(50,Math.max(t-lastFrame,0));
      elapsed+=delta;
      lastFrame = t;
      if (phase === "active"){
        usedMs=Math.min(limit,usedMs+delta);
        draw();showTime();
        if(usedMs>=limit){
          timedOut=true;
          const key=makeId();
          checkpoint(key);
          finish(key);
        }else if(usedMs-lastCheckpoint>=200)checkpoint();
      }
      else if (phase === "hooked" && elapsed >= 420) then();
      else if (phase === "feedback" && elapsed >= 620) then();
      else if (phase === "waiting" && Date.now()>=biteAt) mode==="human"?bite():finish();
      const minute=Math.floor(Date.now()/60000);
      if(state&&skyMinute!==minute){skyMinute=minute;scene();}
      animateAngler(phase,t,!!motion?.matches);
    }
    requestAnimationFrame(frame);
  }
  function press(e) {
    if (!e.isPrimary || e.button !== 0) return;
    // A pointer can return to the field before the frame receives focus.
    if (background && e.isTrusted) {background=false;lastFrame=null;}
    act();
  }
  board.addEventListener("pointerdown",e=>{if(phase==="active")press(e);});
  $("action").addEventListener("pointerdown",press);
  $("action").addEventListener("click",e => { if (e.detail === 0) act(); });
  document.addEventListener("keydown",e => {
    if (e.code !== "Space" || paused() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.matches("button:focus-visible") && e.target !== $("action")) return;
    e.preventDefault();
    if (!e.repeat) act();
  });
  document.addEventListener("visibilitychange",() => { lastFrame = null; });
  window.addEventListener("blur",() => { background = true; lastFrame = null; if(phase==="active")checkpoint(); });
  window.addEventListener("focus",() => { background = false; lastFrame = null; });
  // Pointer users can use space immediately after closing a panel or changing mode.
  document.addEventListener("click",e => {
    if (e.detail > 0 && !paused() && document.activeElement.matches("header button, .mode button, #home, #voyage"))
      document.activeElement.blur();
  });
  for (const dialog of dialogs) dialog.addEventListener("close",() => {
    lastFrame = null;
    if (document.activeElement.matches("header button, #home, #voyage")) document.activeElement.blur();
  });
  function bindOfflineMenu(){
    for (const id of ["human","ai"]) {
      $(id).addEventListener("click",() => {
        if (mode === id) return;
        mode = id;
        $("human").setAttribute("aria-pressed",mode === "human");
        $("ai").setAttribute("aria-pressed",mode === "ai");
        reset();
      });
    }
    $("audio").onclick = () => {
      if (!audio) audio = new AudioContext();
      audio.resume();
      sound = !sound;
      $("audio").querySelector("use").setAttribute("href",sound ? "#soundOn" : "#soundOff");
      $("audio").setAttribute("aria-label",sound ? "关闭音效" : "开启音效");
      tone(784);
    };
    const updateChance = () => { document.querySelector("output").value = $("chance").value + "%"; };
    $("chance").oninput = updateChance;
    $("settings").onclick = () => {
      for (const [key,val] of Object.entries(state.config)) $(key).value = val;
      updateChance();
      $("options").returnValue = "";
      $("options").showModal();
    };
    $("options").onclose = () => {
      if ($("options").returnValue === "apply") {
        save("configure",read(),reset);
      }
    };
    $("advanced").onclick=()=>{$("options").close("");lodge.open(7);};
    $("getGear").onclick=()=>{$("tackle").close("");lodge.open(1);};
    $("bag").onclick=()=>lodge.open(0);
    $("wallet").onclick=()=>lodge.open(1);
    $("home").onclick=()=>lodge.open(0);
  }
  const selection = () => Object.fromEntries(equipment.map(id => [id,+$(id).value]));
  function preview(){
    const {spot,rod,bait}=selection(),place=rules.spots[spot];
    const width=rules.zoneWidth(state.config.width,rod);
    $("rodInfo").textContent=place.water+" · "+place.region+" · 绿区 "+width+"° · "+(world?"Coo":"AI")+" 成功率 "+state.config.chance+"%";
    $("pool").replaceChildren();
    const pool=H.pool(state.options,spot,bait);
    const extra=pool.filter(f=>f.item).reduce((sum,f)=>sum+f.weight,0);
    for(const fish of [...pool.filter(f=>!f.item),...(extra?[{name:"物品",weight:extra,color:"#ef8959"}]:[])]){
      const row=document.createElement("div");
      row.innerHTML=icon;
      row.firstChild.style.color=fish.color;
      const value=document.createElement("b");
      value.textContent=(fish.weight<.01?"<0.01":+fish.weight.toFixed(2))+"%";
      row.append(fish.name,value);$("pool").append(row);
    }
    const reason=!H.unlocked(state,spot)?"请先解锁航线":rod&&!state.owned.includes("rod"+rod)?"请先购买鱼竿":bait&&!state.stock["bait"+bait]?"饵料不足":"";
    const done=$("tackle").querySelector(".done");
    done.textContent=reason||"换好装备";
    done.disabled=!!reason;
  }
  for(const id of equipment)$(id).onchange=preview;
  $("gearOpen").onclick=()=>{
    for(const [id,items] of Object.entries({spot:rules.spots,rod:rules.rods,bait:rules.baits})){
      $(id).replaceChildren();
      items.forEach((item,i)=>{
        const suffix=id==="bait"?(i?" × "+state.stock["bait"+i]:" · 无限"):id==="rod"?
          (i&&!state.owned.includes("rod"+i)?" · 未购":" +"+item.bonus+"°"):
          H.unlocked(state,i)?"":" · 未解锁";
        $(id).add(new Option((item.name??item)+suffix,i));
      });
      $(id).value=state.loadout[id];
    }
    preview();
    $("tackle").returnValue="";
    $("tackle").showModal();
  };
  $("tackle").querySelector(".close").onclick=()=>$("tackle").close();
  $("tackle").onclose=()=>{
    if($("tackle").returnValue==="apply")save("equip",selection(),reset);
  };
  const boat=$("boat");
  function openBoat(){
    if(!world)return lodge.open(5);
    const t=state.trips.我,left=state.shoreLeft.我;
    $("boatTitle").textContent=t?"本次出航":left?"准备下一次出航":"出航";
    $("boatTip").textContent=t?H.tripInfo(t):left?H.sailingStatus(state,"我")+"。失手不影响进度。":
      "每件收获都有额外金币，最多装 6 件。随时返航，收获和奖金一起入库。";
    $("boatRules").textContent=left?"你和 Coo 各自准备，出航不会消耗对方的进度。":
      "船上有 3 件或更多时，失手会丢掉最近一件和它的奖金。"+H.sailingRule;
    $("cargo").replaceChildren();
    for(const f of t?.loot??[]){
      const row=document.createElement("div");
      row.className="entry";
      row.textContent=H.label(f)+"　+"+f.tripBonus+" 金";
      $("cargo").append(row);
    }
    $("sail").textContent=t?"返航入库":left?"回岸边钓鱼":"开始出航";
    $("sail").value=t?"return":left?"close":"depart";
    boat.returnValue="";
    boat.showModal();
  }
  $("voyage").onclick=openBoat;
  async function refresh(){
    try{accept(await call("snapshot"));}
    catch{if(lodge && $("inventory").open)lodge.say("暂时无法更新，显示上次同步的鱼获");}
  }
  if(world){
    $("getGear").replaceWith(Object.assign(document.createElement("p"),{textContent:"未拥有的装备和通行证可在「商店」页购买。"}));
    boat.onclose=async()=>{
      const op=boat.returnValue;
      if(op!=="depart"&&op!=="return")return;
      $("voyage").disabled=true;
      try {
        const r=await operate({op});
        $("hint").textContent=r.error||r.message;
      }catch{$("hint").textContent="请重新查看船舱，确认出航状态。";}
      finally{$("voyage").disabled=false;}
    };
    window.addEventListener("catpaw-update",e=>{if(e.detail>revision)refresh();});
  }else{
    bindOfflineMenu();
    const checkpoint=()=>{if(local&&H.pending(local))persist(local);};
    window.addEventListener("pagehide",checkpoint);
    window.addEventListener("pageshow",e=>{if(e.persisted)location.reload();});
    document.addEventListener("visibilitychange",()=>{if(document.hidden)checkpoint();});
    setInterval(checkpoint,15000);
    window.addEventListener("storage",e=>{
      if(e.key===storageKey&&e.newValue){
        try{local=H.parseSave(e.newValue);accept(local);}catch{}
      }
    });
  }
  if(!world)setInterval(()=>{
    if(!state||!H.pending(state))return;
    if(H.due(state))void refresh();
    else if($("inventory").open)lodge.updateTimers();
  },1000);
  save("snapshot",undefined,resume);
  requestAnimationFrame(frame);
})();
