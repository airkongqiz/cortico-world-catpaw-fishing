// Coopanion only runs scripts served from its own origin. The frame supplies the
// viewport and markup. All event handlers live in the registered World module.
function mount(ctx) {
  if(ctx.signal.aborted)return;
  const frame=document.createElement("iframe");
  frame.title="悠游渔场";
  frame.setAttribute("sandbox","allow-same-origin allow-forms");
  frame.style.cssText="display:block;width:100%;height:clamp(510px,72vh,820px);border:0;border-radius:16px";
  let locked=false, disposed=false, updates;
  ctx.guardLeave?.(()=>locked?"正在结算这次收获，请稍候。":null);
  const game={
    ...client,
    matchMedia:query=>frame.contentWindow.matchMedia(query),
    saveCast(progress){
      if(disposed)return;
      ctx.memo?.set("cast",structuredClone(progress));
      locked=!!progress?.key;
    },
    async pondWorld(method,payload){
      if(disposed||!["snapshot","record","equip","play"].includes(method)||
        (method==="play"&&!["depart","return"].includes(payload?.op)))throw Error("不支持的操作");
      let timer;
      try{
        const result=await Promise.race([
          ctx.invoke(method,payload===undefined?[]:[payload]),
          new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("连接超时")),10000);})
        ]);
        if(method==="snapshot")return {...result,progress:ctx.memo?.get("cast",null)};
        return result;
      }catch(err){
        locked=false;
        throw err;
      }finally{clearTimeout(timer);}
    }
  };
  frame.addEventListener("load",()=>{
    if(disposed)return;
    const win=frame.contentWindow, doc=frame.contentDocument;
    try{
      startGame(game,win,doc,fn=>win.requestAnimationFrame(fn),win.Option);
      updates=ctx.stream({message(value){
        if(!disposed)win.dispatchEvent(new CustomEvent("catpaw-update",{detail:Number(value)}));
      }});
    }catch(error){
      console.error("悠游渔场启动失败",error);
      const notice=document.createElement("p");
      notice.textContent="钓鱼现场启动失败，请切换页签后重试。";
      frame.replaceWith(notice);
    }
  },{once:true,signal:ctx.signal});
  frame.srcdoc=gamePage;
  function dispose(){
    if(disposed)return;
    disposed=true;
    ctx.signal.removeEventListener("abort",dispose);
    updates?.dispose();
    frame.remove();
  }
  ctx.signal.addEventListener("abort",dispose,{once:true});
  ctx.root.append(frame);
  return {dispose};
}
