// The lodge shows the very same state used by the model. All actions go through the engine.
globalThis.createLodge = function({state,operate,refresh,simulated,root=document,section=null,signal}) {
  const H=globalThis.Harbor,R=globalThis.PondRules,$=id=>root.getElementById(id);
  const native=section!==null;
  const dialog=$("inventory"), pages=$("pages"),tabs=$("tabs"), notice=$("notice");
  const names=["鱼篓","商店","鱼缸","鱼干罐","图鉴","出航","日记","规则"];
  let page=section??0,filter=section===6?"渔场回忆":"全部",owner="全部",kind="fish",draft,busy=false,noticeTimer,dirty=false;
  let school,bagPage=0;
  const pageSize=24;
  function dispose(){clearTimeout(noticeTimer);school?.stop();}
  signal?.addEventListener("abort",dispose,{once:true});
  function say(text) {
    clearTimeout(noticeTimer);
    notice.textContent=text;
    notice.hidden=!text;
    noticeTimer=setTimeout(()=>notice.hidden=true,4200);
  }
  const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  function btn(action,title,arg="",style=""){
    return `<button class="${style}" data-action="${action}" data-arg="${esc(arg)}">${title}</button>`;
  }
  const art=globalThis.catchPortrait;
  const tile=(f,desc,actions="")=>`<article class="card" style="--tone:${H.meta[f.name].color}">
    <div class="fishArt">${art(f)}</div>
    <div class="info"><strong>${esc(f.nickname?f.nickname+" · "+f.name:f.name)}${f.lockedBy?" · 已收藏":""}${f.young?" · 幼鱼":""}</strong><small>${desc}</small></div>
    ${actions?'<div class="commands">'+actions+'</div>':""}</article>`;
  const subtitle=text=>`<p class="sub">${text}</p>`;
  const empty=text=>`<div class="nothing"><svg><use href="#fish"/></svg>${text}</div>`;
  const grid=list=>'<div class="cards">'+list.join("")+'</div>';
  const chips=choices=>'<div class="chips">'+choices.map(x=>btn("filter",x,x,filter===x?"picked":"")).join("")+'</div>';
  const clock=t=>new Date(t).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
  const who=player=>player==="AI"?"Coo":"我";
  function previewDecor(s,sku){
    if(sku.startsWith("tin"))return '<div class="pantry '+sku+'">'+snackJar(sku,s.jars,H.capacity(s,"jar"))+'<b>小鱼干　'+s.jars+' / '+H.capacity(s,"jar")+'</b></div>';
    if(sku==="aqua1")return '<div class="aquarium aqua1"><div class="sand"></div>'+palace()+'</div>';
    const scene={innerHTML:"",replaceChildren(){}};
    globalThis.paintWater(scene,s.loadout.spot);
    return '<div class="previewLake '+sku+'"><div class="scenery">'+scene.innerHTML+'</div><div class="previewArt">'+globalThis.lakeArt(sku)+'</div></div>';
  }
  function promptFish(title,body,accept,name){
    const modal=dialog.ownerDocument.createElement("dialog");
    modal.className="pondPrompt";
    modal.setAttribute("aria-label",title);
    modal.innerHTML='<form method="dialog"><h3>'+esc(title)+'</h3>'+body+
      (name===undefined?"":'<label>鱼的名字<input maxlength="12" placeholder="留空可清除名字" value="'+esc(name)+'" autofocus></label>')+
      '<div class="bigActions"><button type="button" class="dismiss">'+(accept?"取消":"关闭预览")+'</button>'+
      (accept?'<button class="gold" value="ok">'+accept+'</button>':"")+'</div></form>';
    dialog.append(modal);
    modal.querySelector(".dismiss").onclick=()=>modal.close();
    return new Promise(resolve=>{
      modal.onclose=()=>{
        const result=modal.returnValue==="ok"?(modal.querySelector("input")?.value??true):null;
        modal.remove();resolve(result);
      };
      modal.showModal();
      if(name!==undefined)modal.querySelector("input").select();
    });
  }
  const lockButton=f=>btn(f.lockedBy?"unlock":"lock",f.lockedBy?"取消收藏":"收藏",f.no);
  const provenance=f=>{
    const start=new Date(f.at),days=Math.max(1,1+Math.floor((Date.now()-start)/86400000));
    return who(f.caughtBy??f.player)+(f.young?"养育":"钓获")+" · "+dayText(start)+"<br>相伴第 "+days+" 天"+
      (f.givenBy?" · 来自"+who(f.givenBy)+"的礼物":"");
  };
  function bag(s){
    const owned=s.catches.filter(f=>owner==="全部"||owner===f.player);
    const fish=owned.filter(f=>!f.item),items=owned.filter(f=>f.item);
    const list=kind==="fish"?fish:items;
    const count=Math.ceil(list.length/pageSize);
    bagPage=Math.min(bagPage,Math.max(0,count-1));
    const pager=count>1?'<div class="bagPager">'+(bagPage?btn("turn","上一页",bagPage-1):"")+'<span>第 '+(bagPage+1)+' / '+count+' 页</span>'+(bagPage<count-1?btn("turn","下一页",bagPage+1):"")+'</div>':"";
    const option=(act,key,title,count,on)=>'<button data-action="'+act+'" data-arg="'+key+'" aria-pressed="'+on+'">'+title+'<b>'+count+'</b></button>';
    const owners=["全部","我","AI"].map(key=>option("owner",key,key==="全部"?key:who(key),
      key==="全部"?s.catches.length:s.catches.filter(f=>f.player===key).length,owner===key)).join("");
    const types=option("kind","fish","鱼",fish.length,kind==="fish")+option("kind","item","物品",items.length,kind==="item");
    return '<div class="owners" role="group" aria-label="收获归属">'+owners+'</div>'+
      '<div class="kinds" role="group" aria-label="收获类别">'+types+'</div>'+
      pager+(list.length?grid(list.slice(bagPage*pageSize,(bagPage+1)*pageSize).map(f=>tile(f,
        '<span class="stamp">'+who(f.player)+' · '+esc(f.place)+(f.givenBy?" · 来自"+who(f.givenBy)+"的礼物":"")+'</span><br>'+
        [R.grades[H.meta[f.name].tier],f.item?H.meta[f.name].note:f.grams+" 克"+(f.cm?" · "+f.cm+" 厘米":"")].join(" · ")+
        '<br><time>№ '+f.no+'　'+clock(f.at)+'</time>',
        (f.lockedBy?"":btn("sell","卖 "+H.value(s,f)+" 金",f.no,"gold"))+
        (f.item?"":(f.lockedBy?"":btn("dry","晒 "+H.dry(f)+" 份",f.no))+btn("put","入缸",f.no)+lockButton(f)+
          (!f.lockedBy&&f.player==="我"?btn("giveFish","送给 Coo",f.no):""))))):
        empty((owner==="全部"?"仓库":who(owner)+"的仓库")+"里还没有"+(kind==="fish"?"鱼":"物品")+"。"))+
        pager+subtitle(kind==="fish"?"晾晒需要在线 30 分钟，进度见鱼干罐。出航收获需返航后入库。":"物品可以出售，图鉴会保留发现记录。");
  }
  function shop(s){
    const decorIcon={lake1:"🌙",lake2:"🌸",aqua1:"🐚",tin1:"🍑",tin2:"🌠"};
    const icons={鱼具:"🎣",消耗品:"🪱",航线:"🗺️",升级:"🪸",装饰:"🎨"};
    return subtitle("普通饵无限供应。鱼竿只加宽绿区，星光饵更容易引来珍品。")+
      chips(["全部",...Object.keys(icons)])+grid(H.goods.filter(g=>filter==="全部"||g.group===filter).map(g=>{
        const own=s.owned.includes(g.id),slot=g.id.slice(0,-1),active=s.decor[slot]===g.id;
        const action=!own?btn("buy",H.cost(s,g)+" 金 · 购买",g.id,"gold"):
          g.group==="装饰"?btn("wear",active?"恢复原样":"使用装饰",g.id):"<small>已拥有</small>";
        return `<article class="card"><span class="token">${decorIcon[g.id]??icons[g.group]}</span><div class="info"><strong>${g.name}</strong><small>${g.info}${g.qty?" · 余 "+s.stock[g.id]:""}</small></div><div class="commands">${g.group==="装饰"?btn("preview","预览",g.id):""}${action}</div></article>`;
      }));
  }
  function remaining(due){
    const seconds=Math.max(0,Math.ceil((due-Date.now())/1000));
    return "还需 "+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":");
  }
  const timeLabel=f=>'<span data-due="'+f.due+'">'+remaining(f.due)+'</span>';
  const meter=f=>'<progress aria-label="完成进度" data-start="'+f.fed+'" max="'+(f.due-f.fed)+'" value="'+Math.max(0,Date.now()-f.fed)+'"></progress>';
  function updateTimers(){
    if(page!==2&&page!==3)return;
    for(const node of pages.querySelectorAll("[data-due]"))node.textContent=remaining(+node.dataset.due);
    for(const bar of pages.querySelectorAll("progress[data-start]"))bar.value=Math.max(0,Date.now()-bar.dataset.start);
  }
  function palace(){
    const tower=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">
      <path fill="#ceaff0" d="M-21 0V109H21V0Z"/><path fill="#f5d5e4" d="M-21 0V109H5V0Z"/>
      <path d="M-27 4Q-24-8 0-56Q20-10 27 4Z" fill="#705ead"/>
      <path d="M-22 1L0-51L-6 1Z" fill="#b5a4fe"/>
      <path d="M-26 4H26M-21 44H21" stroke="#ffda94" stroke-width="5"/>
      <circle cy="-53" r="7" fill="url(#nacre)"/>
      <path d="M-7 35V24Q0 8 7 24V35Z" fill="#735691"/><path d="M-4 32V24Q0 16 4 24V32Z" fill="#fff7be"/>
      </g>`;
    const reef=`<path d="M0 0Q-10-29-5-76M-5-34Q-35-42-33-66M-6-55Q13-57 17-80M-5-20Q30-24 31-52M29-35L45-47" fill="none" stroke="#f59da4" stroke-width="10" stroke-linecap="round"/>
      <path fill="#4ea8b1" d="M-12 0Q-74-27-65-66Q-21-43-12 0M16 0Q62-59 63-93Q77-27 16 0"/>`;
    return `<svg class="palace" viewBox="0 0 680 210" aria-hidden="true">
      <defs><radialGradient id="nacre" cx=".34" cy=".28" r=".75"><stop stop-color="#fff"/><stop offset=".46" stop-color="#fff3cd"/><stop offset=".8" stop-color="#deb9ef"/><stop offset="1" stop-color="#9676bc"/></radialGradient></defs>
      <path d="M100 0L235 175H330L171 0M461 0L337 175H365L531 0" fill="#b6faff" opacity=".12"/>
      ${Array.from({length:26},(_,i)=>`<circle cx="${i*139%680}" cy="${(i*97+i*i*7)%166}" r="${2+i%6}" fill="#c5fdff" fill-opacity=".17" stroke="#c8ffff" stroke-opacity=".45"/>`).join("")}
      ${tower(253,110,.74)+tower(424,106,.78)+tower(339,72,1.06)+tower(292,91,.9)+tower(386,91,.9)}
      <path d="M247 186V151H279V139H312V128H368V139H399V151H431V186" fill="#d0b8ea" stroke="#ffdaa5" stroke-width="5"/>
      <path d="M171 193Q262 157 352 178T531 185L469 204H203Z" fill="#d5a7c1"/>
      <g transform="translate(340 181)">
        ${Array.from({length:7},(_,i)=>`<path transform="rotate(${i*19-57})" d="M0 3Q-26-47 0-63Q26-47 0 3" fill="${i%2?"#f6aac4":"#ffd1cd"}" stroke="#fff1d8" stroke-width="2"/>`).join("")}
        <ellipse rx="47" ry="10" fill="#a96798"/><circle cy="-11" r="19" fill="url(#nacre)"/><ellipse cy="6" rx="44" ry="8" fill="#ffd6bb"/>
      </g>
      <g transform="translate(187 193)">${reef}</g><g transform="translate(487 193) scale(-.95 .95)">${reef}</g>
      ${Array.from({length:13},(_,i)=>`<circle cx="${i<7?168+19*i:268+i*20}" cy="${185+i%3*5}" r="${6+i%3*2}" fill="url(#nacre)"/>`).join("")}
      </svg>`;
  }
  function snackJar(theme,count,capacity){
    const peach=theme==="tin1",night=theme==="tin2";
    const lid=night?"#344776":peach?"#e86e84":"#348078",trim=night?"#ffda82":peach?"#ae4761":"#276364";
    // One fish per portion through both normal upgrades. Large custom jars use a bounded pictogram.
    const slots=Math.min(capacity,48), visible=Math.ceil(count*slots/capacity);
    const columns=slots<=12?3:slots<=24?4:6;
    const rows=Math.max(1,Math.ceil(slots/columns)),dx=184/columns,dy=132/rows;
    const scale=Math.min(1.13,dx/55,dy/29);
    const fish=Array.from({length:visible},(_,i)=>{
      const row=Math.floor(i/columns),col=i%columns;
      const x=160+dx*(col-(Math.min(columns,slots-row*columns)-1)/2);
      const y=196-dy*row-Math.min(18,dy/2);
      return `<g class="driedFish" transform="translate(${x} ${y}) rotate(${[-6,5,-3,4][i%4]}) scale(${(col+row)%2?-scale:scale} ${scale})">
        <path d="M-13 0Q4-20 24-1Q9 19-13 2L-24 9Q-20 1-24-9Z" fill="${["#f3a343","#ed8043","#ffbf52"][i%3]}" stroke="#8d482d" stroke-width="1.8"/>
        <path d="M-10 2Q6 7 21 0Q7 15-10 2" fill="#ffebac"/>
        <path d="M-4-5L-6 0M2-6L0 0M8-6Q5-1 9 4" fill="none" stroke="#ad572e" stroke-width="1.6"/>
        <circle cx="15" cy="-2" r="2.1" fill="#552e28"/></g>`;
    }).join("");
    const star=`<path d="M0-12L3-4L12-4L5 2L8 11L0 6L-8 11L-5 2L-12-4L-3-4Z" fill="#ffdb76" stroke="#ffedb6" stroke-width="1.3"/>`;
    const fruit=`<path d="M0-9Q-18-25-23-6Q-24 11 0 21Q24 11 23-6Q18-25 0-9Z" fill="#ff9b91" stroke="#d65867" stroke-width="2"/>
      <path d="M0-9Q9-3 5 8" stroke="#dc6670" fill="none" stroke-width="2"/>
      <path d="M0-10Q-24-8-25-29Q-7-29 0-10Q12-33 26-25Q21-10 0-10" fill="#609772"/>
      <ellipse cx="-13" cy="-5" rx="4" ry="6" fill="#ffdcc2"/>`;
    const garnish=peach?`<path d="M73 41Q18 54 44 122M248 39Q294 56 279 94" fill="none" stroke="#a16650" stroke-width="3"/>
        <g transform="translate(38 117) rotate(16)">${fruit}</g><g transform="translate(280 100) rotate(-18) scale(.83)">${fruit}</g>
        <path d="M160 38Q102 3 121 57L160 42L199 57Q219 3 160 38M160 38L140 54L146 60L160 44L174 60L180 54Z" fill="#f35c72" stroke="#bc415b" stroke-width="2"/>
        <circle cx="160" cy="39" r="9" fill="#fff0ba"/>`:night?`<path d="M76 38Q23 41 35 115M245 38Q303 54 282 144M255 45Q275 65 271 88" fill="none" stroke="#fdd887" stroke-width="2"/>
        <g transform="translate(35 118)">${star}</g><g transform="translate(281 145)">${star}</g><g transform="translate(271 88) scale(.75)">${star}</g>
        <circle cx="160" cy="32" r="25" fill="#253c66" stroke="#ffdf8c" stroke-width="3"/>
        <path d="M164 15A17 17 0 1 0 177 35A16 16 0 0 1 164 15" fill="#ffda72"/><g transform="translate(170 25) scale(.45)">${star}</g>`:"";
    return `<svg class="jarArt" viewBox="0 0 320 260" aria-hidden="true">
      <ellipse cx="160" cy="211" rx="116" ry="12" fill="#45283a" opacity=".18"/>
      <rect x="58" y="38" width="204" height="172" rx="31" fill="#fffcf2" fill-opacity=".64" stroke="#fffef1" stroke-width="5"/>
      <path d="M75 62Q160 69 245 62M74 199Q160 205 246 199" fill="none" stroke="#fff" stroke-width="3" opacity=".65"/>
      ${fish}
      <path d="M66 84V153M66 165V174M254 111V179" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>
      <rect x="65" y="17" width="190" height="32" rx="12" fill="${lid}" stroke="${trim}" stroke-width="3"/>
      ${Array.from({length:17},(_,i)=>`<path d="M${80+i*10} 23V35" stroke="#fff" stroke-width="4" opacity=".27"/>`).join("")}
      <path d="M68 43H252" stroke="${trim}" stroke-width="5"/>
      ${garnish}</svg>`;
  }
  function aquarium(s){
    return `<div class="aquarium ${s.decor.aqua}">
      <div class="sand"></div>${s.decor.aqua==="aqua1"?palace():'<div class="kelp">🌿　🪸　🪨　🌱　🐚　🌿　🪸</div>'}
      ${s.tank.slice(0,16).map(f=>`<div class="swimmer" title="${esc(H.display(f))}" data-no="${f.no}" style="width:${f.young?42:69}px">${art(f)}</div>`).join("")}
      <b>鱼缸　${s.tank.length} / ${H.capacity(s,"tank")}</b></div>`+
      subtitle("浮萍饲料 ×"+s.stock.feed1+"　丰收饲料 ×"+s.stock.feed2+" · 一份养出一尾幼鱼，丰收用时减半。喂食会预留空位。切换页签继续生长，退出后暂停。")+
      (s.tank.length?grid(s.tank.map(f=>tile(f,provenance(f)+"<br>"+who(f.player)+"的鱼 · "+f.grams+" 克 · "+
        (f.due?timeLabel(f):f.young?"幼鱼可取出":"等待投喂"),
        btn("rename",f.nickname?"改名":"取名",f.no)+lockButton(f)+(f.due?meter(f):
        (f.young?"":btn("feed1","浮萍",f.no)+btn("feed2","丰收",f.no))+btn("take","取出",f.no))))):empty("在鱼篓里选择「入缸」，让第一尾鱼住进来。"));
  }
  function jar(s){
    const capacity=H.capacity(s,"jar");
    return `<div class="pantry ${s.decor.tin}">${snackJar(s.decor.tin,s.jars,capacity)}
      <b>小鱼干　${s.jars} / ${capacity}</b></div>`+
      subtitle("每条鱼在线晾晒 30 分钟后自动装罐。分享时 Coo 会直接吃掉一份。")+
      '<div class="bigActions">'+btn("eat","吃一份","","gold")+btn("gift","分享给 Coo")+"</div>"+
      subtitle("累计吃过 · 我 "+s.eaten.我+" 份　Coo "+s.eaten.AI+" 份")+
      (s.drying.length?subtitle("晾晒中 · 已预留 "+H.reserved(s)+" 份空间")+
        grid(s.drying.map(f=>tile(f,f.portions+" 份 · "+timeLabel(f),meter(f)))):"");
  }
  function book(s){
    const choices=["全部","已发现","未发现","物品","淡水","海水","深海"];
    const found=Object.keys(s.book).length;
    return '<div class="bookProgress"><b>已发现 '+found+' / '+H.entries.length+'</b><progress max="'+H.entries.length+'" value="'+found+'" aria-label="图鉴进度"></progress></div>'+
      chips(choices)+grid(H.entries.flatMap(f=>{
        const rec=s.book[f.name],spots=R.spots.filter(p=>Object.hasOwn(p.odds,f.name));
        if(!(filter==="全部"||filter==="已发现"&&rec||filter==="未发现"&&!rec||filter==="物品"&&f.item||spots.some(p=>p.water===filter)))return [];
        return [tile(f,R.grades[f.tier]+" · "+(f.item?"全水域":spots.map(p=>p.name).join("、"))+
          (f.latin?"<br><em>"+f.latin+"</em>":"")+"<br>"+f.note+
          (rec?"<br>发现 "+rec.count+" 次 · 首次 "+clock(rec.first)+(f.item?"":"<br>最大 "+rec.max+" g · 最长 "+rec.longest+" cm"):"<br>尚未发现"))];
      }));
  }
  function voyage(s){
    const actor=simulated()?"AI":"我",t=s.trips[actor];
    return '<div class="tripHead"><b>⛵ '+who(actor)+" · "+H.sailingStatus(s,actor)+"</b>"+
      (t?btn("return","返航入篓","","gold"):s.shoreLeft[actor]?"":btn("depart","开始出航","","gold"))+"</div>"+
      subtitle(H.sailingRule+"你和 Coo 分开计算。")+
      subtitle("可以随时返航，出航期间得到的收获和奖金暂存在船上。每多收一件，单件奖金增加 4 金，偶尔会遇到藏宝瓶。最多装六件。")+
      subtitle("船上有三件起，收线超时或失误超限会掉落最近一件及其奖金。日常鱼篓永远安全。")+
      (t?grid(t.loot.map(f=>tile(f,H.label(f)+" · 奖金 "+f.tripBonus+" 金"))):"")+
      subtitle("另一艘船 · "+H.sailingStatus(s,actor==="我"?"AI":"我"));
  }
  const dayText=at=>new Date(at).toLocaleDateString("zh-CN",{year:"numeric",month:"short",day:"numeric"});
  function journal(s){
    const r=s.records;
    const tabs=chips(["渔场回忆","纪念册","最近动态"]);
    if(filter==="最近动态")return tabs+recent(s);
    if(filter==="纪念册")return tabs+subtitle("这里保留最近 100 条赠鱼、珍贵鱼获和图鉴集齐的回忆。")+
      (r.keepsakes.length?r.keepsakes.map(h=>`<div class="journal"><time>${dayText(h.at)}</time><span>${esc(h.text)}</span></div>`).join(""):empty("送一尾鱼给 Coo，留下一条回忆吧。"));
    const trophies=[["grams","最重的一尾","克"],["cm","最长的一尾","厘米"],[4,"初遇传说",""],[5,"初遇神话",""]].map(([key,title,unit])=>{
      const f=unit?r.best[key]:H.firstOf(s,key);
      return `<article class="trophy"><div><small>${title}</small><strong>${f?esc(f.name):"等你发现"}</strong>
        ${f&&unit?'<b>'+f.value+' '+unit+'</b>':""}
        ${f?.at?'<time>'+(f.actor?who(f.actor)+" · ":"")+dayText(f.at)+'</time>':""}</div>
        ${f?art({name:f.name,color:H.meta[f.name].color}):'<i aria-hidden="true">✧</i>'}</article>`;
    }).join("");
    const stats=[["抛竿次数",p=>p.casts],["成功收获",p=>p.success],["发现鱼种",p=>Object.keys(p.seen).length],
      ["累计赚取",p=>p.earned+" 金"],["分享鱼干",p=>p.snacks+" 份"],["赠送鲜鱼",p=>p.gifts+" 尾"]];
    return tabs+'<div class="trophies">'+trophies+'</div><div class="memoryGrid"><section><h3>我们的足迹</h3>'+
      '<table><thead><tr><th>累计纪录</th><th>我</th><th>Coo</th></tr></thead><tbody>'+
      stats.map(([label,get])=>'<tr><th>'+label+'</th><td>'+get(r.我)+'</td><td>'+get(r.AI)+'</td></tr>').join("")+
      '</tbody></table></section><section><h3>一起集齐的鱼种</h3>'+
      H.lakes.map(p=>{
        const n=p.fish.filter(name=>s.book[name]).length;
        return `<div class="lakeLine"><span>${p.name}</span><progress aria-label="${p.name}" max="${p.fish.length}" value="${n}"></progress><b>${n===p.fish.length?"集齐":n+" / "+p.fish.length}</b></div>`;
      }).join("")+'</section></div>'+
      subtitle("抛竿成功包括鱼和物品。收入只计算出售所得和返航奖金。"+(r.old?"旧图鉴的尺寸和日期已保留。个人鱼种包含可核实的旧鱼获，其他个人统计从升级后开始。":""));
  }
  const recent=s=>s.history.length?s.history.map(h=>{
    const text=h.text.replace(/^AI · /,"Coo · ").replace("给AI分享","给 Coo 分享");
    const mood=h.snack?.split("\n")[1];
    return `<div class="journal"><time>${clock(h.at)}</time><span>${esc(text)}${mood?"<br><small>"+esc(mood)+"</small>":""}</span></div>`;
  }).join(""):empty("这里将记录最近 30 次渔场动态。");
  const noticeModes={
    off:["不通知","你钓到东西、幼鱼出生或分享鱼干时，都不会主动提醒 Coo。Coo 自己玩时仍能看到操作结果。"],
    piggyback:["下次聊天时说（推荐）","等你下次发消息或 Coo 收到其他提醒时，再告诉它你的收获和幼鱼出生的消息。你分享的鱼干会单独送达，不用等聊天。"],
    debounce:["攒一会儿再说","短时间内钓到好几条鱼，会合在一起告诉 Coo。即使没人发消息，也会送达。"],
    flush:["马上告诉它","有新动态就立即送出。如果 Coo 正在回复，会让它先说完。"],
    preempt:["还没开口就先告诉它","如果 Coo 还在想怎么回答，它可以先看新动态，再重新组织回复。已经开始的回复会继续。"],
    interrupt:["打断当前回复","即使 Coo 已经开口，也会尝试让它停下来先看新动态。正在做的事也可能中断。"]
  };
  function tuning(s){
    draft??=structuredClone(s.options);
    const o=draft;
    const number=(name,v,min,max)=>`<input type="number" min="${min}" max="${max}" step="1" data-setting="${name}" value="${v}" required>`;
    const num=(title,k,min,max)=>`<label>${title}${number(k,o[k],min,max)}</label>`;
    const flag=(title,k)=>`<label>${title}<input type="checkbox" data-setting="${k}" ${o[k]?"checked":""}></label>`;
    const group=(title,body,open=false)=>`<details ${open?"open":""}><summary>${title}</summary>${body}</details>`;
    const notify=Object.entries(noticeModes).map(([key,[name]])=>
      `<option value="${key}" ${key===o.notify?"selected":""}>${name}</option>`).join("");
    const choice=(name,title,values)=>'<label>'+title+'<select data-setting="config.'+name+'">'+
      values.map(([value,text])=>'<option value="'+value+'" '+(o.config[name]===value?'selected':'')+'>'+text+'</option>').join("")+'</select></label>';
    if(native)o.config??=structuredClone(s.config);
    return (native?group("收线与抛竿",
      subtitle("鱼越稀有，收线时间越短。指针约能经过绿区 4 至 6 次，调慢指针也会延长倒计时。")+
      choice("details","钓获提示",[[1,"每次弹出详情"],[0,"仅简略提示"]])+
      choice("goal","需要命中",[[1,"1 次"],[2,"2 次"],[3,"3 次"]])+
      choice("allowance","允许失误",[[0,"0 次"],[1,"1 次"],[2,"2 次"]])+
      choice("speed","指针速度",[[2400,"慢速"],[1600,"标准"],[1000,"快速"]])+
      choice("width","基础绿区",[[26,"精准 26°"],[40,"标准 40°"],[56,"宽松 56°"]])+
      '<label>Coo 成功率 %'+number("config.chance",o.config.chance,0,100)+'</label>',true)
      :subtitle("这里的调整对双方生效。AI 成功率和表盘难度在右上角齿轮里。"))+
      group("钓场风景",flag("跟随本地时间切换昼夜和天气","sky")+subtitle("清晨薄雾、傍晚霞光和夜空会随时间变化，偶尔有小雨或落叶。已使用的钓场装饰优先，天气不影响鱼获。"))+
      group("Coo 与事件",flag("允许 Coo 玩游戏","aiPlay")+flag("允许 Coo 花金币购物","aiShop")+flag("允许 Coo 处理我的鱼获","aiShare")+
        num("Coo 抛竿间隔（秒）","aiWait",0,86400)+
        '<label class="notifyChoice">什么时候告诉 Coo 渔场动态？<select data-setting="notify" aria-describedby="notifyHelp">'+notify+'</select></label>'+
        '<p id="notifyHelp" class="sub" aria-live="polite">'+noticeModes[o.notify][1]+'</p>'+
        (native?flag("给 Coo 的夸奖与鱼干心情","praise")+subtitle("默认开启。Coo 钓到鱼或收获幼鱼时会收到一句夸奖，吃小鱼干时会收到一句描写味道和好心情的话。你分享给 Coo 时也一样。关闭后只显示结果。"):""),true)+
      group("经济和养殖",num("开局金币（首笔操作前）","start",0,1000000)+num("鱼获售价倍率 %","sell",0,1000)+num("商店售价倍率 %","buy",0,1000)+
        num("下次投喂生长速度 %","grow",1,10000)+num("鱼缸基础容量","tank",1,25)+num("鱼干罐基础容量","jar",1,5000))+
      group("概率与稀有度",num("其他物品总概率 %","special",0,100)+subtitle("倍率为 100 时保持原样，0 可关闭。每组会自动归一化。")+
        R.grades.map((name,i)=>`<label>${name}倍率 % ${number("grades."+i,o.grades[i],0,1000)}</label>`).join(""))+
      group("鱼类与其他物品",subtitle("右侧依次为出现权重倍率 % 和基础售价。实际售价还受体重及全局倍率影响。")+
        H.entries.map(f=>`<label>${f.name}<span>${number("weights."+f.name,o.weights[f.name]??100,0,10000)} ${number("prices."+f.name,o.prices[f.name]??f.price,0,1000000)}</span></label>`).join(""))+
      group("商店基础价格",H.goods.map(g=>`<label>${g.name}${number("costs."+g.id,o.costs[g.id]??g.price,0,1000000)}</label>`).join(""))+
      '<div class="bigActions sticky">'+btn("default","填入默认值")+btn("apply","保存规则","","gold")+"</div>";
  }
  function render(top=false) {
    const s=state();
    if(!s)return;
    const y=pages.scrollTop;
    $("balance").textContent=s.coins;
    if(!native)for(const [i,b] of [...tabs.children].entries())b.setAttribute("aria-pressed",page===i);
    pages.innerHTML=[bag,shop,aquarium,jar,book,voyage,journal,tuning][page](s);
    if(page===2){
      school??=globalThis.createSchool();
      school.attach(pages.querySelector(".aquarium"));
    }else school?.stop();
    pages.scrollTop=top?0:y;
  }
  function select(n){
    page=n;bagPage=0;filter=n===6?"渔场回忆":"全部";draft=undefined;notice.hidden=true;
    render(true);
    tabs.children[n].scrollIntoView({block:"nearest",inline:"nearest"});
  }
  function open(n=0){
    if(!dialog.open)dialog.showModal();
    select(n);
    refresh();
  }
  if(native){
    if(page===7)pages.addEventListener("input",()=>dirty=true);
    render();
  }else{
    $("inventoryTitle").textContent="渔场小屋";
    dialog.addEventListener("close",()=>school?.stop());
    dialog.querySelector(".close").onclick=()=>dialog.close();
    tabs.innerHTML=names.map((n,i)=>btn("tab",n,i)).join("");
  }
  dialog.addEventListener("change",e=>{
    if(e.target.dataset.setting==="notify"){
      $("notifyHelp").textContent=noticeModes[e.target.value][1];
      dirty=true;
    }
  });
  dialog.addEventListener("click",async e=>{
    const node=e.target.closest("button[data-action]");
    if(!node||busy)return;
    const {action,arg}=node.dataset;
    if(action==="tab")return select(+arg);
    if(action==="turn"){bagPage=+arg;render(true);pages.querySelector(".owners")?.scrollIntoView({block:"nearest"});return;}
    if(["owner","kind"].includes(action))bagPage=0;
    if(action==="owner"){owner=arg;return render(true);}
    if(action==="kind"){kind=arg;return render(true);}
    if(action==="filter"){filter=arg;return render(true);}
    if(action==="default"){draft=H.defaults();if(native)draft.config=H.fresh().config;dirty=true;render(true);say("已填入默认值，保存后生效。");return;}
    if(action==="preview"){
      const g=H.goods.find(g=>g.id===arg);
      return promptFish(g.name+" · 装饰预览",previewDecor(state(),arg)+subtitle("仅预览，不消耗金币，也不会更换现有装饰。"));
    }
    let cmd={op:action};
    if(action==="apply"){
      const next=structuredClone(draft);
      for(const el of pages.querySelectorAll("[data-setting]")){
        if(!el.checkValidity()){
          el.closest("details").open=true;el.focus();el.reportValidity();return;
        }
        const [key,k]=el.dataset.setting.split(".");
        const v=el.type==="checkbox"?el.checked:el.type==="number"||key==="config"?+el.value:el.value;
        if(k!==undefined)next[key][k]=v;else next[key]=v;
      }
      const {config,...options}=next;
      cmd={op:"tune",options,config};
    }else if(action==="wear"){
      const slot=arg.slice(0,-1);
      cmd={op:"wear",slot,sku:state().decor[slot]===arg?"":arg};
    }else if(action==="buy")cmd.sku=arg;
    else if(action.startsWith("feed"))cmd={op:"feed",no:+arg,food:+action.at(-1)};
    else if(arg)cmd.no=+arg;
    if(["lock","unlock"].includes(action))cmd={op:"lock",no:+arg,locked:action==="lock"};
    if(action==="rename"){
      const f=state().tank.find(f=>f.no===cmd.no);
      if(!f)return;
      cmd.nickname=await promptFish("给"+f.name+"取名",subtitle("使用汉字、字母或数字，最多 12 个字。"),"保存名字",f.nickname??"");
      if(cmd.nickname===null)return;
    }
    if(["sell","dry","giveFish"].includes(action)){
      const f=state().catches.find(f=>f.no===cmd.no);
      if(!f)return;
      if(action==="giveFish"||H.precious(f)){
        const verb={giveFish:"送给 Coo",sell:"出售",dry:"晾晒"}[action];
        const tip=action==="giveFish"?"归属将变为 Coo，名字和钓获记录都会保留。":action==="sell"?"出售后无法取回，将获得 "+H.value(state(),f)+" 金币。":"晾晒后无法取回原鱼，将得到 "+H.dry(f)+" 份鱼干。";
        if(!await promptFish(verb+" · "+H.display(f),subtitle("编号 "+f.no+" · "+R.grades[H.meta[f.name].tier]+" · "+f.grams+" 克")+subtitle(tip),"确认"+verb))return;
        cmd.confirm=true;
      }
    }
    try{
      busy=true;node.disabled=true;
      const result=await operate(cmd);
      if(result.error){say(result.error);return;}
      draft=undefined;dirty=false;
      render();
      say(result.message);
    }catch{say("无法确认保存结果，请重新打开当前页面核对。");}
    finally{busy=false;node.disabled=false;}
  });
  return {open,say,dispose,updateTimers,guard:()=>busy?"正在保存，请稍候。":dirty?"游戏设置尚未保存，确认离开吗？":null,updated(){
    if((native||dialog.open) && !busy && page!==7)render();
  }};
};
