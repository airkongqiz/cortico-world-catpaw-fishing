// The aquarium is visual only. Coordinates are fractions of usable water,
// so a resize or an inventory refresh won't send everyone back to the edge.
globalThis.createSchool = function(random=Math.random) {
  const between=(a,b)=>a+(b-a)*random();
  const ease=t=>t*t*(3-2*t);
  let fish=new Map(),frame,last,observer,resize,media,visible;
  function plan(f,first=false){
    const dir=f.x<.18?1:f.x>.82?-1:random()<.58?f.dir:-f.dir;
    const reach=dir>0?1-f.x:f.x;
    const dx=dir*Math.min(reach*between(.55,.98),between(70,310)/f.width);
    const y=between(.02,.98);
    f.fromX=f.x; f.fromY=f.y;
    f.toX=f.x+dx; f.toY=y;
    f.seconds=Math.max(1.6,Math.hypot(dx*f.width,(y-f.y)*f.height)/between(24,68));
    f.pause=random()<.32?between(.35,1.65):0;
    f.elapsed=first?between(.05,.8)*f.seconds:0;
    f.turn=dir!==f.dir&&!first;
    f.dir=dir;
  }
  function draw(f,dt){
    if(!f.seconds)plan(f,true);
    f.elapsed+=dt;
    if(f.elapsed>=f.seconds+f.pause){
      f.x=f.toX; f.y=f.toY;
      plan(f);
    }
    const t=Math.min(1,f.elapsed/f.seconds),u=ease(t);
    f.x=f.fromX+(f.toX-f.fromX)*u;
    f.y=f.fromY+(f.toY-f.fromY)*u;
    const bend=Math.sin(t*Math.PI);
    const turn=f.turn?2*ease(Math.min(1,f.elapsed/.36))-1:1;
    const tilt=(f.toY-f.fromY)*18*bend;
    const x=8+f.x*f.width;
    // Dive gently under the capacity badge near the right wall.
    const depth=36*ease(Math.max(0,1-(1-f.x)*f.width/185));
    const y=8+depth+f.y*(f.height-depth);
    f.el.style.transform="translate("+x.toFixed(2)+"px,"+y.toFixed(2)+"px) scaleX("+
      (turn*f.dir).toFixed(3)+") rotate("+tilt.toFixed(2)+"deg)";
  }
  function tick(now){
    const dt=last==null?0:Math.min(.08,(now-last)/1000);
    last=now;
    for(const f of fish.values())draw(f,dt);
    frame=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(frame);
    last=null;
    if(visible&&!document.hidden&&!media.matches)frame=requestAnimationFrame(tick);
  }
  function stop(){
    if(!media)return;
    visible=false;
    schedule();
    media.removeEventListener("change",schedule);
    document.removeEventListener("visibilitychange",schedule);
    observer.disconnect();
    resize.disconnect();
    media=null;
  }
  function attach(tank){
    stop();
    const nodes=tank.querySelectorAll(".swimmer");
    const next=new Map();
    nodes.forEach((el,i)=>{
      const id=el.dataset.no;
      const f=fish.get(id)??{x:(i+between(.2,.8))/nodes.length,y:between(.05,.95),dir:random()<.5?1:-1};
      f.el=el;
      next.set(id,f);
    });
    fish=next;
    if(!fish.size)return;
    function measure(){
      const w=tank.clientWidth,h=tank.clientHeight;
      if(!w||!h)return;
      for(const f of fish.values()){
        const size=parseFloat(f.el.style.width);
        f.width=Math.max(1,w-size-16);
        f.height=Math.max(1,h-size*2/3-48);
        draw(f,0);
      }
    }
    measure();
    media=window.matchMedia("(prefers-reduced-motion: reduce)");
    media.addEventListener("change",schedule);
    document.addEventListener("visibilitychange",schedule);
    resize=new ResizeObserver(measure);
    resize.observe(tank);
    observer=new IntersectionObserver(entries=>{
      const entry=entries.at(-1);
      if(entry.target!==tank||!media)return;
      visible=entry.isIntersecting;
      schedule();
    });
    observer.observe(tank);
  }
  return {attach,stop};
};
