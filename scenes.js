
// Stable for a quarter hour. Never draw from the fishing random stream.
globalThis.skyFor=function(spot,theme,enabled,now){
  const hour=new Date(now).getHours();
  const phase=!enabled||theme||spot===6?"base":hour<5||hour>=20?"night":hour<8?"dawn":hour<17?"day":"dusk";
  const slot=(Math.floor(now/900000)*7+spot*3)%17;
  const shower=phase!=="base"&&slot<3;
  const effect=theme==="lake2"?"petal":theme==="lake1"||spot===6?"star":
    spot===2?"snow":shower?"rain":phase!=="base"&&spot<2&&slot<6?"leaf":spot>=3?"foam":"";
  return {phase,effect};
};
globalThis.lightArt=function(phase){
  if(phase==="day"||phase==="base")return "";
  const night=phase==="night",mist=phase==="dawn";
  const glow=night?"#beddf4":mist?"#fff8d0":"#ffd980";
  const x=night?805:mist?212:770;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
  return `<svg viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="airLight" x2="0" y2="1">
        <stop stop-color="${night?"#101638":mist?"#85bac9":"#715287"}"/>
        <stop offset=".32" stop-color="${night?"#263d75":mist?"#fff6d4":"#ff9671"}" stop-opacity=".69"/>
        <stop offset=".5" stop-color="${glow}" stop-opacity="${night ? .03 : .28}"/>
        <stop offset="1" stop-color="${night?"#061437":mist?"#4f989f":"#854862"}" stop-opacity=".52"/>
      </linearGradient>
      <radialGradient id="sunLight"><stop stop-color="${glow}" stop-opacity=".85"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
    </defs>
    <path d="M0 0H1000V600H0Z" fill="url(#airLight)"/>
    <g class="skyStars">${night?repeat(67,i=>`<circle cx="${(i*197+21)%1000}" cy="${(i*73+i*i)%169}" r="${i%4*.42+.6}" fill="#fff9dd"/>`):""}</g>
    <ellipse cx="${x}" cy="${night?94:155}" rx="160" ry="135" fill="url(#sunLight)"/>
    <g class="skyClouds" fill="${glow}" opacity="${night ? .09 : mist ? .42 : .24}">${repeat(8,i=>`<path transform="translate(${i*166%1000-90} ${mist?185+i*11:65+i*16})" d="M-35 0Q80-16 130-9T310 0Q230 6-35 0"/>`)}</g>
    <g class="wavelets" stroke="${glow}" stroke-linecap="round">${repeat(31,i=>`<path opacity="${.62-i*.015}" stroke-width="${1.5+i%3}" d="M${x-14+(i*59%15-7)*i*.44} ${278+i*8}h${10+i*17%51}"/>`)}</g>
    </svg><div class="skyDisk"></div>`;
};
// Wide illustrations use the same viewpoint as the original pond.
globalThis.paintWater = function(element,spot){
  if(spot===0){element.replaceChildren();return;}
  if(spot===1){
    const stamp=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
    const reeds=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">
      ${stamp(14,i=>`<g transform="translate(${i*25} 0) rotate(${i*17%31-21}) scale(${.5+(i*23)%61/90})">
        <path d="M0 2Q-5-122 29-205Q14-128 0 2Q-54-121-76-124Q-22-109 0 2" fill="${i%2?"#284355":"#192f4b"}"/>
        <path d="M0 0Q-12-131 4-248" fill="none" stroke="#354355" stroke-width="6"/>
        <path d="M4-238l6-58" stroke="#74435a" stroke-width="14" stroke-linecap="round"/>
        <path d="M0-251l6-46" stroke="#ffa969" stroke-width="4" stroke-linecap="round"/>
      </g>`)}
    </g>`;
    element.innerHTML=`<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#696295"/><stop offset=".56" stop-color="#e38d89"/><stop offset="1" stop-color="#ffdc94"/></linearGradient>
        <linearGradient id="river" x2=".1" y2="1"><stop stop-color="#ffbc85"/><stop offset=".28" stop-color="#c27a82"/><stop offset=".63" stop-color="#586086"/><stop offset="1" stop-color="#1a3854"/></linearGradient>
        <radialGradient id="haze"><stop stop-color="#fff2ab"/><stop offset="1" stop-color="#feab65" stop-opacity="0"/></radialGradient>
      </defs>
      <path fill="url(#dusk)" d="M0 0H1600V459H0Z"/>
      <circle cx="1090" cy="319" r="310" fill="url(#haze)"/><circle cx="1090" cy="319" r="81" fill="#fff1bf"/>
      <g class="skyClouds" fill="#ffdaa3" opacity=".5">${stamp(12,i=>`<path transform="translate(${i*379%1637-125} ${70+i*73%278})" d="M0 0q60-4 84-15t70 2q69 1 152 13z"/>`)}</g>
      <path fill="#ab697c" d="M0 268Q204 188 449 355Q483 312 663 380L782 370 1025 418Q1237 340 1352 364L1600 253V456H0Z"/>
      <path fill="#6d5775" d="M0 272Q190 290 322 367T712 437L985 454H0ZM1600 299Q1412 317 1280 418L1103 454H1600Z"/>
      <g stroke="#554461" fill="none" stroke-width="4" class="skyClouds">${stamp(5,i=>`<path d="M${814+i*54} ${158+(i-2)**2*14}q12-4 21 8q3-12 16-15"/>`)}</g>
      <path fill="url(#river)" d="M0 450H1600V1000H0Z"/>
      <g class="wavelets" stroke-linecap="round">${stamp(100,i=>`<path stroke="${i%3?"#ffce91":"#39334e"}" opacity=".36" stroke-width="${1+i%4}" d="M${i*469%1663} ${455+i*139%544}h${13+i*41%121}"/>`)}
      ${stamp(35,i=>`<path d="M${1036+i*87%98} ${454+i*9}h${10+i*23%79}" stroke="#ffe098" stroke-width="${6-i/7}" opacity="${1-i/39}"/>`)}</g>
      <path fill="#473e60" d="M0 431Q270 427 522 512L213 529 390 558 0 623ZM1600 420Q1444 409 1290 491L1472 494 1354 519 1600 550Z"/>
      ${reeds(1348,484,.48)}${reeds(175,496,.52)}${reeds(1330,1018,.92)}${reeds(1230,1035,.59)}${reeds(0,890,1)}
      <g class="skyStars">${stamp(26,i=>`<circle cx="${i*213%366+1172}" cy="${650+i*67%317}" r="${1+i%4}" fill="#ffed94"/>`)}</g>
    </svg>`;
    return;
  }
  const cold=spot===2,night=spot===6,reef=spot===4;
  const palette={
    2:["#aed3ef","#fff5e3","#a3dadd","#32628b"],
    3:["#54bde1","#ffeba7","#81e0d2","#2179a2"],
    4:["#4bbce5","#fffac8","#64e5d4","#126296"],
    5:["#958ddf","#ffcb88","#ad9cba","#23568b"],
    6:["#162150","#5c66ac","#255d91","#081930"]
  }[spot];
  const [sky,horizon,surface,deep]=palette;
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
  const mountain=(x,y,scale)=>`<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="#7b9db6" d="M-300 380 0 0 343 380Z"/>
    <path fill="#bfdbdf" d="M-300 380 0 0 17 120-52 228-59 380Z"/>
    <path fill="#fffdfa" d="M-131 166 0 0 134 148 55 134 31 186-10 122-60 161-63 120Z"/></g>`;
  const yacht=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">
    <path d="M-73 0h150l-26 23H-44Z" fill="#194964"/><path d="M0-142V2" stroke="#7d5a46" stroke-width="6"/>
    <path d="M-8-135Q-17-77-67-10H-8Z" fill="#fff3cd"/>
    <path d="M10-107Q63-63 63-10H10Z" fill="#fa8650"/>
    <path d="M-80 24H70" stroke="#f3ffdf" stroke-width="6" stroke-linecap="round"/></g>`;
  const rock=night?"#172c56":cold?"#547e85":"#31788b";
  const coral=repeat(13,i=>`<path stroke="${["#fcac81","#da6781","#fbda6b"][i%3]}" stroke-width="18" stroke-linecap="round" fill="none"
    d="M${1140+37*i} 1010v-${45+i*43%105}q-26-13-18-48m19 66q38 6 31-50"/>`);
  element.innerHTML=`<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="air" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${horizon}"/></linearGradient>
    <linearGradient id="seaBg" x2=".1" y2="1"><stop stop-color="${surface}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs>
    <path fill="url(#air)" d="M0 0h1600v470H0Z"/>
    <circle cx="1156" cy="211" r="88" fill="#fff2b5" opacity=".35"/><circle cx="1156" cy="211" r="64" fill="#fff6d3"/>
    <g class="${night?"skyStars":"skyClouds"}">${night?repeat(70,i=>`<circle fill="#ffeabe" cx="${i*137%1599}" cy="${i*53%370}" r="${i%3+1}"/>`):
      repeat(6,i=>`<path transform="translate(${i*311-90} ${i*133%170+160})" fill="#fff8e5" opacity=".72" d="M0 0q11-24 53-22 18-76 98-50 45 5 55 55 45-5 62 17Z"/>`)}</g>
    ${cold?mountain(141,179,1)+mountain(466,90,1.2)+mountain(1300,211,.83)+mountain(1561,126,1):""}
    <path fill="${rock}" d="M0 442V322q68-31 150 15t128 27q57-2 187 80M1600 445V310q-154 78-241 72t-186 62"/>
    <path fill="url(#seaBg)" d="M0 440h1600v560H0Z"/>
    <g class="wavelets">${repeat(125,i=>`<path stroke="${i%4?"#eaffec":"#0e4560"}" opacity=".${i%4+1}" stroke-linecap="round" stroke-width="${2+i%5}" d="M${i*491%1601} ${449+i*139%550}q30 -5 ${15+i*43%96} 0"/>`)}</g>
    ${!cold&&!night?'<g class="boats">'+yacht(475,463,.7)+yacht(1394,565,1.1)+'</g>':""}
    ${spot===3?`<path fill="#f5cd88" d="M1600 700q-31 160-640 300h640Z"/>
      <path fill="#fff4d0" d="M1600 700q-49 136-740 300h100q609-140 640-300"/>
      ${repeat(8,i=>`<ellipse fill="#fff2d0" cx="${1230+i*49}" cy="${i%2?911:963}" rx="18" ry="11"/>`)}`:""}
    ${reef?coral:""}
    <g class="jellies">${night?repeat(6,i=>`<g transform="translate(${1110+92*i} ${590+i*145%355})">
    <path fill="#8df8f2" opacity=".5" d="M-38 0a38 40 0 0 1 76 0z"/>
    <path stroke="#86ecf4" fill="none" stroke-width="5" opacity=".65" d="M-20 0q14 35 0 73m20-73q-14 20 0 82M20 0q12 18 0 55"/></g>`):""}
    </g>
  </svg>`;
};

// Keep seasonal illustrations independent of the selected fishing spot.
globalThis.lakeArt = function lakeArt(theme){
  const repeat=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join("");
  if(theme==="lake1"){
    const lantern=`<ellipse rx="72" ry="52" cy="-17" fill="url(#lampHalo)"/>
      <ellipse rx="39" ry="7" cy="4" fill="#132542" opacity=".65"/>
      <path d="M-34-9L-19 3H19L34-9Z" fill="#ef845c"/>
      <path d="M-17-10L-20-40H20L17-10Z" fill="#ffcb65"/>
      <path d="M-10-10L-12-40H9L8-10Z" fill="#fff6af"/>
      <path d="M-21-40H21M-30-9H30" stroke="#ffae69" stroke-width="4"/>
      <path d="M-16 7H16M-9 15H20M-17 23H7M-3 31H5" stroke="#ffdf89" stroke-width="4" opacity=".8"/>`;
    return `<svg viewBox="0 0 1200 720" preserveAspectRatio="none"><defs>
      <linearGradient id="twilight" x2="0" y2="1"><stop stop-color="#0d183f"/><stop offset=".44" stop-color="#35416d" stop-opacity=".52"/><stop offset="1" stop-color="#052039" stop-opacity=".47"/></linearGradient>
      <radialGradient id="lampHalo"><stop stop-color="#ffdf75" stop-opacity=".95"/><stop offset="1" stop-color="#ffd065" stop-opacity="0"/></radialGradient>
    </defs><path d="M0 0H1200V720H0Z" fill="url(#twilight)"/>
    <g class="skyStars">${repeat(74,i=>`<circle fill="#fff5c7" cx="${i*179%1200}" cy="${i*97%231}" r="${i%4*.55+.7}"/>`)}</g>
    <g class="boats">${[[96,415,.63],[263,378,.42],[879,389,.56],[1094,477,1.15],[996,451,.72],[185,505,.91]].map(([x,y,k])=>`<g transform="translate(${x} ${y}) scale(${k})">${lantern}</g>`).join("")}</g>
    ${repeat(32,i=>`<g transform="translate(${i*277%1200} ${290+i*113%401})"><circle r="16" fill="url(#lampHalo)"/><circle r="3.2" fill="#f8ffad"/></g>`)}</svg>
    <svg class="moon" viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="url(#lampHalo)" opacity=".5"/>
      <path d="M119 48A54 54 0 1 0 151 126A53 53 0 0 1 119 48" fill="#fff6c9"/>
      <path d="M134 62l4 13 12 4-12 4-4 13-4-13-12-4 12-4Z" fill="#ffe586"/></svg>`;
  }
  if(theme!=="lake2")return "";
  const petals=repeat(5,i=>`<path transform="rotate(${72*i})" d="M0 1Q-17-11-6-22L0-18L5-22Q17-13 0 1"/>`);
  const twig=`<path d="M655-18C537 7 500 79 362 91S196 139 38 122Q161 160 301 121T483 90L445 158L525 76Q568 56 655 38" fill="#64384a"/>
    <path d="M382 87Q321 68 272 18M227 126Q181 165 114 184M558 44Q568 123 516 214" fill="none" stroke="#784155" stroke-width="8"/>
    ${repeat(36,i=>`<g transform="translate(${34+i*17} ${120-i*i*.091+(i*39%76)-33}) scale(${1+i%3*.23})" fill="${["#eb779b","#f28eaa","#ffb6c3"][i%3]}">${petals}</g>`)}
    ${[[112,173],[160,154],[273,28],[312,59],[334,75],[514,215],[538,178],[548,145],[550,111],[457,147],...Array.from({length:20},(_,i)=>[54+i*29,121-i*i*.28+i*19%45-19])].map(([x,y],i)=>`<g transform="translate(${x} ${y}) rotate(${i*43}) scale(${.65+i%4*.17})"><g fill="${["#fff5ec","#ffcad3","#ffedf3"][i%3]}">${petals}</g><circle r="6" fill="#fa839d"/><circle r="3" fill="#ffde83"/></g>`).join("")}`;
  return `<svg class="sakura" viewBox="0 0 640 420">${twig}
    <g transform="translate(394 103)"><path stroke="#984654" stroke-width="3" d="M0 0V139"/>
      <g class="windBell"><path d="M-32 121C-33 52 33 52 32 121Z" fill="#fffcf0" fill-opacity=".83" stroke="#dd6a76" stroke-width="4"/>
      <path d="M-26 108Q-7 124 29 99" fill="none" stroke="#e57e89" stroke-width="4"/>
      <circle cy="129" r="8" fill="#d59048"/><path d="M-12 141H12L19 223H-6Z" fill="#e65371"/>
      <g transform="translate(2 175) scale(.45)" fill="#fff1cc">${petals}</g></g></g></svg>
    <svg class="sakura leftSprig" viewBox="0 0 640 420">${twig}</svg>`;
};
