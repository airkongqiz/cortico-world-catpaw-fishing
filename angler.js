// The rod pivots on the rest. Its line and float share the same local coordinates.
globalThis.Angler=(()=>{
  const tackle=`
    <g id="pole" stroke-linejoin="round" stroke-linecap="round">
      <path d="M-59 496L142 418Q371 311 530 217" fill="none" stroke="#2f3e41" stroke-width="14"/>
      <path d="M-59 496L142 418Q371 311 530 217" fill="none" stroke="#ffce72" stroke-width="7"/>
      <path d="M-56 495L-6 475M91 438L126 424" stroke="#224c53" stroke-width="24"/>
      <path d="M-54 487l6 15m140-75 8 18M219 371l8 17m112-77 6 14m98-72 7 15" fill="none" stroke="#2f3e41" stroke-width="8"/>
      <circle cx="107" cy="455" r="23" fill="#30888a" stroke="#372845" stroke-width="6"/>
      <circle cx="107" cy="455" r="12" fill="#ffbb66" stroke="#ffedd0" stroke-width="4"/>
      <circle cx="530" cy="217" r="7" fill="#ffe698" stroke="#413150" stroke-width="4"/>
    </g>
    <path id="flyLine" d="M530 217Q549 333 540 383" stroke="#fffee3" stroke-width="3.5" fill="none"/>
    <g id="float" transform="translate(540 452)" stroke="#492541" stroke-width="4">
      <path d="M0-69V-9" stroke-width="6"/><path d="M0-73V-55" stroke="#fff0a0" stroke-width="6"/>
      <path d="M-17-6V-24a17 17 0 1 1 34 0v18Q0 9-17-6" fill="#fff9d4"/>
      <path d="M-17-24a17 17 0 1 1 34 0Z" fill="#ff614d"/>
      <path d="M-9-29l5-5" stroke="#fff" stroke-linecap="round"/>
    </g>
    <g id="splash" transform="translate(540 566)" fill="none" stroke="#e7fffa" stroke-width="5" stroke-linecap="round" opacity="0">
      <path d="M-25-26l-26-36m19 50-40-11m99-1 24-39m-11 49 33-18"/>
      <circle cx="-63" cy="-45" r="4"/><circle cx="22" cy="-76" r="5"/>
    </g>`;
  const dock=`<linearGradient id="wood" x2="0.3" y2="1"><stop stop-color="#ffe39c"/><stop offset="1" stop-color="#d0814a"/></linearGradient>
<path id="plank" d="M-8 0H385l-3 10 16 6 22 48H-12Z" fill="url(#wood)" stroke="#884a39" stroke-width="6"/>
<g id="post" stroke="#764231" stroke-width="6">
<path d="M0 0v132q29 25 64 1V0" fill="#b56c42"/>
<path d="M15 23v62m33-25v60" stroke="#8e553a" stroke-linecap="round"/>
<ellipse cx="32" rx="32" ry="14" fill="#ffd78a"/><ellipse cx="32" rx="16" ry="6" fill="none" stroke="#d78b49" stroke-width="4"/>
</g>
</defs>
<path d="M-12 399L367 393 497 554 495 595 442 615H-5Z" fill="#8a4f3d" stroke="#643c36" stroke-width="8"/>
<use href="#post" transform="translate(322 388) scale(.84)"/>
<use href="#plank" transform="translate(-17 391) scale(1 .75)"/>
<use href="#plank" transform="translate(0 438) scale(1.06 .83)"/>
<use href="#plank" transform="translate(-8 490) scale(1.19 .87)"/>
<use href="#plank" transform="translate(-9 544) scale(1.26 1.06)"/>
<path d="M5 461h54l34-6m126 32 42-13h127M-5 514h92q51 8 129-1t119 3m-87 61 81-9h64M1 559h140l30 4" stroke="#b16940" fill="none" stroke-width="5" stroke-linecap="round"/>
<use href="#post" transform="translate(402 492) scale(1.13)"/>
<path d="M405 518q34 21 65 0m-65 12q34 21 65 0" fill="none" stroke="#ffce7d" stroke-width="9"/>
<!-- Folding rod rest. The two halves meet at the moving rod's pivot. -->
<ellipse cx="247" cy="479" rx="93" ry="16" fill="#703524" opacity=".32"/>
<g stroke-linejoin="round" stroke-linecap="round">
  <path d="M248 387l35 63" stroke="#303d3d" stroke-width="19"/>
  <path d="M247 351v49l-62 77m62-77 57 87" fill="none" stroke="#263d40" stroke-width="23"/>
  <path d="M247 352v47l-62 77m62-77 57 87" fill="none" stroke="#549599" stroke-width="12"/>
  <path d="M242 361v36l-52 66m59-61 41 58" stroke="#b8e2cd" stroke-width="4" fill="none"/>
  <path d="M233 392h28m-80 85 10-12m115 23-9-13" stroke="#243e40" stroke-width="20"/>
  <path d="M233 392h28" stroke="#fcaf4e" stroke-width="8"/>
</g>
<!-- Enamel fishing pail with an arched handle and brass rivets. -->
<g transform="translate(0 63) scale(.94)" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="95" cy="513" rx="83" ry="19" fill="#783e2f" opacity=".36"/>
  <path d="M22 389Q33 481 40 504C45 528 145 527 151 504L168 389Z" fill="#eb7743" stroke="#763c29" stroke-width="6"/>
  <path d="M28 407Q56 433 161 411L150 498Q133 521 99 516Q126 479 122 432L46 424L54 503Q43 506 41 480Z" fill="#bb4d34"/>
  <path d="M31 436Q89 455 161 436L152 486Q95 506 39 486Z" fill="#fff4cf"/>
  <path d="M61 466l2-13 14 10q25-17 46 5-22 22-46 2l-13 9Z" fill="#2c7675"/><circle cx="111" cy="466" r="2.7" fill="white"/>
  <ellipse cx="95" cy="390" rx="77" ry="24" fill="#fff3cb" stroke="#773f30" stroke-width="6"/>
  <ellipse cx="95" cy="390" rx="64" ry="15" fill="#135565"/>
  <path d="M35 395Q78 375 155 395Q100 414 35 395" fill="#67cebf"/>
  <path d="M62 392l17-2m31 5 22-1" stroke="#dbfff1" stroke-width="4"/>
  <path d="M27 418Q19 311 91 310T162 419" stroke="#394448" stroke-width="7" fill="none"/>
  <path d="M66 314Q90 306 115 314" stroke="#2c4344" stroke-width="18" fill="none"/>
  <g fill="#ffd37c" stroke="#74442e" stroke-width="4"><circle cx="27" cy="418" r="8"/><circle cx="162" cy="418" r="8"/></g>
</g>
`;
  function render(){
    const picture=`<defs>${dock}
      <g transform="translate(208 15) scale(.74)">
        <g class="rings" transform="translate(540 566)" fill="none" stroke="#dcfff4" stroke-width="4">
          <ellipse opacity=".64" rx="71" ry="10"/><ellipse class="wave" rx="84" ry="13"/><ellipse class="wave second" rx="84" ry="13"/>
        </g>
        ${tackle}
        <g stroke="#263d40" stroke-linecap="round">
          <path d="M25 448q18 54 53-19" stroke-width="13" fill="none"/>
          <circle cx="50" cy="449" r="15" stroke-width="6" fill="#f8ae50"/>
          <path d="M46 447h8" stroke-width="4"/>
        </g>
      </g>`;
    return `<svg class="fishingRig" viewBox="0 0 700 600" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${picture.replace(/(id="|href="#|url\(#)([A-Za-z]+)/g,"$1pond-$2")}
    </svg>`;
  }
  // Angle around the grip, float position, and strength of the surface splash.
  function pose(phase,ms,clock){
    const pulse=Math.sin(clock*.0034);
    const clamp=n=>Math.min(1,Math.max(0,n));
    const smooth=n=>{const u=clamp(n);return u*u*(3-2*u);};
    if(phase==="waiting"){
      const wind=smooth(ms/300),release=smooth((ms-280)/340),flight=clamp((ms-290)/610);
      const cast=Math.sin(Math.PI*flight),land=smooth((ms-620)/280),settle=smooth((ms-620)/510);
      return [-17*wind+24*release-4*settle,540-88*wind+88*release+75*cast,
        452-103*wind+217*flight-115*cast+land*6*pulse,
        Math.sin(Math.PI*clamp((ms-880)/390))];
    }
    if(phase==="hooked"||phase==="active"||phase==="feedback"){
      const tug=phase==="hooked"?Math.sin(Math.PI*clamp(ms/420)):0;
      const lift=phase==="feedback"?Math.sin(Math.PI*clamp(ms/620)):0;
      return [3+6*tug-10*lift,540+6*pulse,566+25*tug+4*pulse-37*lift,tug];
    }
    return [0,540,452,0];
  }
  function mount(){
    const get=id=>document.getElementById(id);
    get("angler").innerHTML=render();
    const pole=get("pond-pole"),line=get("pond-flyLine"),float=get("pond-float"),spray=get("pond-splash");
    let previous,started,frameTime=-100,from,current=pose("ready",0,0);
    return (phase,t,motion)=>{
      const changed=phase!==previous;
      if(changed){started=t;previous=phase;from=current;}
      if(!changed&&(!motion||t-frameTime<25||(!["waiting","hooked","active","feedback"].includes(phase)&&t-started>520)))return;
      frameTime=t;
      const age=motion?t-started:1500;
      const p=pose(phase,age,motion?t:0);
      const mix=Math.min(1,age/(phase==="result"||phase==="ready"?440:110));
      current=p.map((v,i)=>v+(from[i]-v)*(1-mix)**2);
      const [angle,x,y,splash]=current;
      const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
      // The line tracks the tip even during the backswing.
      const tx=50+480*c+232*s,ty=449+480*s-232*c;
      pole.setAttribute("transform","rotate("+angle+" 50 449)");
      float.setAttribute("transform","translate("+x+" "+y+")");
      line.setAttribute("d","M"+tx+" "+ty+"Q"+((tx+x)/2+18)+" "+((ty+y-69)/2)+" "+x+" "+(y-69));
      spray.setAttribute("opacity",splash);
      spray.setAttribute("transform","translate(540 566) scale("+(.4+splash*.8)+")");
    };
  }
  return {render,pose,mount};
})();
