import { existsSync, mkdirSync, statSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import rules from "./rules.cjs";
import panels from "./panels.cjs";
import {drawCheer} from "./praise.js";

const id = "catpaw-fishing";
const label = "悠游渔场";
const spotNames = rules.spots.map(s => s.name);
import H from "./harbor.cjs";
const prompt = {
  key: "worlds." + id + ".envPrompt", title: label+" · 环境提示词",
  description: "钓场、共享鱼篓和自主游玩说明。", role: "envPrompt",
  path: fileURLToPath(new URL("./ENV_PROMPT.md",import.meta.url)),
  vars: [{ name: "catpaw.basket", description: "鱼篓数量与最近一次收获" }]
};
const specs = [
  {
    name:"catpaw_status",description:"查看鱼篓、钓场、商店、鱼缸、鱼干罐与晾晒进度、图鉴、船舱、纪录与回忆。库存可用 offset 翻页。",
    parameters:{type:"object",additionalProperties:false,properties:{
      page:{type:"string",enum:["鱼篓","钓场","商店","鱼缸","鱼干罐","图鉴","出航","近况","纪录","回忆"]},
      offset:{type:"integer",minimum:0}
    }},tags:["read"],summary:{zh:"查看渔场和物品编号。",en:"Check the fishery and inventory."}
  },
  {
    name:"catpaw_cast",description:"抛一竿，默认在午后小池塘用免费饵。高级饵每竿消耗一份。出航中要返航才入篓。带回收获后，岸钓成功三次才能再次出航。请先读本竿回执，再决定下一步。",
    parameters:{type:"object",additionalProperties:false,properties:{
      spot:{type:"string",enum:spotNames},bait:{type:"string",enum:rules.baits}
    }},tags:["write"],summary:{zh:"抛竿收鱼。",en:"Cast a line."}
  },
  {
    name:"catpaw_play",description:"按编号赠鱼、为鱼缸里的鱼取名、收藏、处理鱼获、购买、养殖、吃或分享鱼干、出航或返航。编号与商品名从 catpaw_status 获取。吃鱼干是自己吃，分享是给用户吃。每批只做一个动作，等回执再做下一个。",
    parameters:{type:"object",additionalProperties:false,required:["action"],properties:{
      action:{type:"string",enum:["出售","晒干","入缸","取出","喂食","购买","装饰","吃鱼干","分享","出航","返航","赠鱼","取名","收藏","取消收藏"]},
      no:{type:"integer",description:"鱼获编号，赠鱼、取名、收藏、取消收藏、出售、晒干、入缸、取出、喂食时填"},
      nickname:{type:"string",description:"取名时填写，最多12个字，空字符串可清除名字"},
      confirm:{type:"boolean",description:"出售或晒干稀有、具名或受赠的鱼前先征得用户同意，得到确认时才填 true"},
      item:{type:"string",description:"购买、装饰时填写商品名，喂食时可填浮萍饲料或丰收饲料"}
    }},tags:["write"],summary:{zh:"经营渔场和出航。",en:"Manage the fishery and expeditions."}
  }
];
const events = [
  {type:"catpaw.catch",description:{zh:"用户钓鱼或分享鱼干。",en:"A catch or shared snack."}},
  {type:"catpaw.gift",description:{zh:"用户将一尾鱼赠给 Coo。",en:"A fish gifted to Coo."}},
  {type:"catpaw.birth",description:{zh:"投喂后有幼鱼出生。",en:"New fry in the aquarium."}}
];
const operations={"赠鱼":"giveFish","取名":"rename","收藏":"lock","取消收藏":"lock","出售":"sell","晒干":"dry","入缸":"put","取出":"take","喂食":"feed","购买":"buy",
  "装饰":"wear","吃鱼干":"eat","分享":"gift","出航":"depart","返航":"return"};
function overview(s) {
  return "共享鱼篓共 "+s.catches.length+" 件 · "+s.coins+" 金币 · 鱼干 "+s.jars+"/"+H.capacity(s,"jar")+
    (s.drying.length?"（另有 "+H.reserved(s)+" 份晾晒中）":"")+
    " · 鱼缸 "+s.tank.length+"/"+H.capacity(s,"tank")+"。你的状态："+H.sailingStatus(s,"AI")+"。";
}
function castReceipt(s,{fish,bonus,lost}) {
  const trip=s.trips.AI;
  const wait=s.options.aiWait;
  const again=wait?" "+wait+" 秒后可以再抛一竿。":"";
  if(!fish){
    const loss=lost?" 浪花卷走了"+lost.name+"（#"+lost.no+"），对应的奖金也丢了。":"";
    return "哎呀，鱼溜走了！"+loss+again;
  }
  const grade=rules.grades[H.meta[fish.name].tier];
  const title=fish.item?"捞到了"+fish.name:"钓到了一尾"+fish.name;
  const details=fish.item?grade+"物品":fish.grams+" 克，体长 "+fish.cm+" 厘米，"+grade+"品质";
  const summary="你在"+fish.place+title+"（#"+fish.no+"）！"+details+"，可卖 "+H.value(s,fish)+" 金币。";
  if(!trip)return summary+" 已收入共享鱼篓。"+(s.shoreLeft.AI?H.sailingStatus(s,"AI")+"。":"")+again;
  const treasure=bonus>trip.loot.length*4?"（含藏宝瓶 20 金）":"";
  const cargo=" 已放入船舱，本竿奖金 "+bonus+" 金"+treasure+"。"+H.tripInfo(trip)+"。";
  return summary+cargo+(trip.loot.length===6?"船舱已满，请先返航。":"返航后入库。"+again);
}
function status(s,{page="鱼篓",offset=0}={}) {
  const traits=f=>(f.nickname?"「"+f.nickname+"」":"")+(f.lockedBy?" · 已收藏":"")+(f.givenBy?" · 来自"+(f.givenBy==="AI"?"你":"用户")+"的礼物":"");
  const line=f=>"#"+f.no+" 归"+(f.player==="AI"?"你":"用户")+"所有，"+((f.caughtBy??f.player)==="AI"?"你":"用户")+
    (f.young?"养出的幼鱼":("在"+f.place+(f.item?"捞到了":"钓到了")))+H.label(f)+traits(f)+"，可卖 "+H.value(s,f)+" 金";
  const items=(list,fn)=>list.slice(offset,offset+10).map(fn).join("\n")+
    (list.length>offset+10?"\n下一页 offset="+(offset+10):"");
  const info=overview(s)+"\n";
  if(page==="纪录"){
    const r=s.records;
    return info+(r.old?"旧图鉴已保留，次数、收入与赠礼从升级后起算。\n":"")+
      ["我","AI"].map(k=>{
        const p=r[k];
        return (k==="AI"?"你":"用户")+"抛竿 "+p.casts+"，成功 "+p.success+"，发现 "+Object.keys(p.seen).length+" 种鱼，收入 "+p.earned+" 金，分享鱼干 "+p.snacks+" 份，赠鱼 "+p.gifts+" 尾。";
      }).join("\n")+"\n"+["grams","cm"].map((k,i)=>{
        const best=r.best[k];
        return (i?"最长":"最重")+(best?best.name+" "+best.value+(i?" 厘米":" 克")+(best.actor?(best.actor==="AI"?"（你）":"（用户）"):""):"暂无");
      }).join(" · ")+"\n"+[4,5].map(t=>{
        const f=H.firstOf(s,t);
        return rules.grades[t]+"首获 "+(f?f.name+" "+new Date(f.at).toLocaleDateString("zh-CN"):"暂无");
      }).join(" · ");
  }
  if(page==="回忆")return info+items(s.records.keepsakes,h=>new Date(h.at).toLocaleDateString("zh-CN")+" "+h.text.replace(/^你/,"用户"));
  if(page==="钓场")return info+rules.spots.map((spot,i)=>spot.name+(H.unlocked(s,i)?"":"（未解锁）")+" · "+Object.keys(spot.odds).join("、")).join("\n")+
    "\n普通鱼饵免费，特调鱼饵剩 "+s.stock.bait1+"，星光鱼饵剩 "+s.stock.bait2+"，高级饵可引来专属鱼种。成功率 "+s.config.chance+"%。";
  if(page==="商店")return info+items(H.goods,g=>g.name+" · "+(s.owned.includes(g.id)?"已购":H.cost(s,g)+" 金")+" · "+g.info);
  if(page==="鱼干罐")return info+items(s.drying,f=>f.name+" · "+f.portions+" 份，还需在线 "+Math.ceil((f.due-Date.now())/60000)+" 分钟");
  if(page==="鱼缸")return info+"浮萍饲料 "+s.stock.feed1+" · 丰收饲料 "+s.stock.feed2+"\n"+
    items(s.tank,f=>"#"+f.no+" "+f.name+traits(f)+"（"+(f.player==="AI"?"你":"用户")+"）"+(f.due?"还需 "+Math.max(0,Math.ceil((f.due-Date.now())/60000))+" 分钟":f.young?"幼鱼，可取出":"可投喂"));
  if(page==="出航")return info+(s.trips.AI?.loot.map(line).join("\n")||"船舱空空。")+"\n用户："+H.sailingStatus(s,"我");
  if(page==="近况")return info+items(s.history,h=>h.snack??h.text.replace(/^你 · /,"用户 · "));
  if(page==="图鉴")return info+"发现 "+Object.keys(s.book).length+"/"+H.entries.length+"\n"+items(H.entries,f=>f.name+" "+rules.grades[f.tier]+" ×"+(s.book[f.name]?.count||0));
  return info+items(s.catches,line);
}

export default {
  id,label,defaults:()=>({enabled:false}),describe:{tools:specs,events},
  create(ctx) {
    const folder=join(ctx.dataDir,id),file=join(folder,"pond.json");
    const clients=new Set(), calls=new Map();
    let state=H.fresh(),host,timer,clockError=false;
    function active(){if(!host)throw new Error("请先启用"+label+"。");}
    let lastBackup;
    function backupBeforeSave(){
      if(!existsSync(file))return;
      const day=Math.floor(Date.now()/86400000);
      if(lastBackup===day)return;
      const dest=join(folder,"pond.backup-"+day%7+".json");
      try{
        if(!existsSync(dest)||Math.floor(statSync(dest).mtimeMs/86400000)!==day){
          const previous=readFileSync(file,"utf8");
          H.parseSave(previous);
          writeFileSync(dest+".tmp",previous,"utf8");
          renameSync(dest+".tmp",dest);
        }
        lastBackup=day;
      }catch{host?.log?.warn("未能保存渔场每日备份，请检查存储空间。");}
    }
    function writeSave(next) {
      active();
      mkdirSync(folder,{recursive:true});
      backupBeforeSave();
      writeFileSync(file+".tmp",JSON.stringify(H.freeze(next)),"utf8");
      renameSync(file+".tmp",file);
    }
    function commit(next) {
      writeSave(next);
      state=next;
      for(const socket of clients){
        try{socket.send(String(next.revision));}catch{clients.delete(socket);}
      }
    }
    const previousCheer={};
    function cheer(kind){
      if(!state.options.praise)return "";
      previousCheer[kind]=drawCheer(kind,previousCheer[kind]);
      return "\n"+previousCheer[kind];
    }
    function snackStock(s){
      return " 鱼干罐现有 "+s.jars+"/"+H.capacity(s,"jar")+" 份，晾晒中 "+H.reserved(s)+" 份。";
    }
    function snackReceipt(s,shared){
      return (shared?"用户分享给你一份小鱼干。":"")+"你吃掉了一份小鱼干。"+snackStock(s)+cheer("snack");
    }
    function notify(type,body,sharedSnack=false) {
      // A deliberate gift can start a batch on its own, without interrupting an active turn.
      const setting=state.options.notify;
      const trigger=sharedSnack&&setting==="piggyback"?"debounce":setting;
      if(trigger==="off")return;
      const fail=()=>host?.log?.warn("渔场数据已保存，动态投递失败。");
      try{
        Promise.resolve(host.pushEvent({type,ts:new Date().toISOString(),source:id,origin:"external",
          text:sharedSnack?body:"【"+label+"自动记录】"+body},{trigger})).catch(fail);
      }catch{fail();}
    }
    function born(count) {
      if(count)notify("catpaw.birth","鱼缸新增 "+count+" 尾幼鱼。");
    }
    function tick(checkpoint=false) {
      active();
      const now=Date.now();
      if(!H.due(state,now)){
        if(checkpoint&&H.pending(state))writeSave(state);
        return;
      }
      const next=structuredClone(state),result=H.mature(next,now);
      if(result.born||result.dried){next.revision++;commit(next);born(result.born);}
    }
    function act(cmd,actor) {
      active();
      const result=H.run(state,cmd,actor);
      if(!result.duplicate) {
        const shared=actor==="我"&&cmd.op==="gift";
        if(shared||(actor==="AI"&&cmd.op==="eat")){
          // Draw once so the delivery, journal and subsequent status lookups agree.
          result.state.history[0].snack=snackReceipt(result.state,shared);
        }
        commit(result.state);
        born(result.born);
        if(actor==="我"&&result.fish)notify("catpaw.catch","用户"+result.message.replaceAll("打破 Coo 的","打破你的"));
        if(actor==="我"&&cmd.op==="giveFish")notify("catpaw.gift","用户"+result.message.replace(/送给了 Coo。$/,"送给了你。")+"已放进你的仓库。");
        if(shared)notify("catpaw.catch",state.history[0].snack,true);
      }
      return result;
    }
    function perform(args,call,kind) {
      active();
      call?.signal?.throwIfAborted();
      const token=call?.callId?JSON.stringify([call.role,call.round,call.callId]):null;
      if(token&&calls.has(token))return calls.get(token);
      let cmd;
      if(kind==="cast"){
        const spot=args.spot===undefined?0:spotNames.indexOf(args.spot);
        const bait=args.bait===undefined?0:rules.baits.indexOf(args.bait);
        cmd={op:"cast",loadout:{spot,bait,rod:0}};
      }else{
        const op=Object.hasOwn(operations,args.action)?operations[args.action]:null;
        if(!op)return {text:"未知操作。",failed:true};
        const item=H.goods.find(g=>g.name===args.item);
        if(op==="feed"&&args.item&&!["feed1","feed2"].includes(item?.id))return {text:"未知饲料。",failed:true};
        cmd={op,no:args.no,confirm:args.confirm,nickname:args.nickname,locked:args.action==="收藏",food:item?.id==="feed2"?2:1,sku:item?.id,slot:item?.id.slice(0,-1)};
      }
      let result;
      try{
        const young=cmd.op==="take"&&state.tank.find(f=>f.no===cmd.no&&f.young);
        const out=act({...cmd,key:randomUUID()},"AI");
        result=out.message;
        if(cmd.op==="cast")result=castReceipt(state,out)+(out.marks.length?" "+out.marks.join(" · ").replaceAll("对方","用户"):"");
        else if(young)result="你收获了一尾"+young.name+"幼鱼（#"+young.no+"），已收入共享鱼篓。";
        else if(cmd.op==="eat")result=state.history[0].snack;
        else if(cmd.op==="dry"||cmd.op==="gift")result+=snackStock(state);
        // Keep one receipt per operation, including on retries.
        if(out.fish&&!out.fish.item)result+=cheer("catch");
        else if(young)result+=cheer("fry");
      }catch(e){result={text:e.code?"存档失败，本次没有结算。":e.message,failed:true};}
      if(token){
        calls.set(token,result);
        if(calls.size>128)calls.delete(calls.keys().next().value);
      }
      return result;
    }
    return {
      id,
      async start(api){
        state=existsSync(file)?H.parseSave(readFileSync(file,"utf8")):H.fresh();
        host=api;
        tick();
        timer=setInterval(()=>{
          try{tick(true);clockError=false;}catch{if(!clockError)host?.log?.warn("渔场计时保存失败，稍后重试。");clockError=true;}
        },30000);
        timer.unref?.();
      },
      async stop(){
        clearInterval(timer);
        try{if(host)tick(true);}
        finally{
          host=undefined;calls.clear();
          for(const socket of clients)socket.close();
          clients.clear();
        }
      },
      envPromptVars(){
        const o=state.options;
        return {"catpaw.basket":overview(state)+(o.aiPlay?("你可以游玩。"+(o.aiShop?"允许购物。":"暂停购物。")+
          (o.aiShare?"可处理双方鱼获。":"只处理自己钓的鱼。")):"用户已暂停 AI 游玩。")};
      },
      tools(){
        const handlers=[
          async args=>{tick();return status(state,args);},
          async (args={},call)=>perform(args,call,"cast"),
          async (args={},call)=>perform(args,call,"play")
        ];
        return specs.map(({summary,...spec},i)=>({...spec,handler:handlers[i],...(i?{barrierAfter:true}:{})}));
      },
      webUi(){
        return {
          label,promptDocs:[prompt],
          panels:panels.map(({id,title})=>({id,title,getMethods:["snapshot"]})),
          async invoke(panel,method,args=[]){
            active();
            const def=panels.find(p=>p.id===panel);
            if(!def)throw new Error("未知面板。");
            const [input]=args;
            if(method==="snapshot"){tick();return state;}
            if(!def.actions.includes(method==="play"?input?.op:method))throw new Error("当前页签不支持此操作。");
            if(method==="play"){
              if(["record","equip","configure"].includes(input?.op))throw new Error("不支持的操作。");
              try{return act(input,"我");}
              catch(e){if(e.code)throw e; return {error:e.message,state};}
            }
            if(method==="record")return act({...input,op:"cast"},"我");
            if(method==="configure")return act({op:method,config:input,key:randomUUID()},"我").state;
            if(method==="equip")return act({op:method,loadout:input,key:randomUUID()},"我").state;
            throw new Error("未知操作。");
          },
          stream(panel,socket){
            if(!host||!panels.some(p=>p.id===panel))return socket.close();
            clients.add(socket);
            socket.onClose(()=>clients.delete(socket));
            socket.send(String(state.revision));
          }
        };
      }
    };
  }
};
