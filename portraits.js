// Small enamel illustrations for the field guide, tank and landing card.
// Each drawing has a 120 × 80 viewBox. No external fonts or image requests.
globalThis.catchPortrait = (() => {
  const ink="#213c49",gold="#ffc75d",cream="#fff3cc",red="#eb704d",jade="#41baa8";
  const path=(d,fill="none",stroke=ink,w=2)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const dot=(x,y,r,fill,stroke="none",w=1.6)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const spark=(x,y,k=1)=>`<path transform="translate(${x} ${y}) scale(${k})" fill="#fff2ad" stroke="#de903c" stroke-width="1.2" d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10"/>`;
  const icon=(content,kind="")=>`<svg aria-hidden="true" class="portrait ${kind}" viewBox="0 0 120 80" fill="none" stroke="none" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
  const star="M60 20 66 33 81 34 70 44 73 58 60 51 47 58 50 44 39 34 54 33Z";
  const slipper=(flip)=>`<g transform="${flip?'translate(120 0) scale(-1 1)':''}">`+
    path("M28 53Q27 42 63 15C84 0 110 26 86 45L57 68Q33 79 28 53",flip?red:jade)+
    path("M31 48Q67 4 83 18Q98 31 61 57Q38 76 31 48",cream)+
    path("M43 37Q55 22 67 32Q78 42 70 53", "none",ink,10)+path("M43 37Q55 22 67 32Q78 42 70 53","none",flip?gold:jade,6)+dot(66,32,4,cream)+"</g>";
  const objects={
    "左脚拖鞋":slipper(false),"右脚拖鞋":slipper(true),
    "橡皮鸭":path("M58 38C44 28 55 6 73 11Q90 14 88 32L83 42C102 74 26 80 24 37Q43 47 58 38",gold)+
      path("M83 29L100 27Q100 41 84 37",red)+dot(77,23,3,ink)+path("M41 46Q68 35 66 51Q56 66 41 46",cream)+path("M59 20L65 16","none","white",3),
    "迷路的发条蛙":path("M44 43 31 31M31 31Q8 24 22 16Q30 12 31 31Q24 6 39 13Q50 20 31 31",gold)+
      path("M36 56Q35 22 67 25Q99 26 88 57Q102 71 73 65H32Q16 55 36 56","#9bd777")+
      dot(54,26,10,cream,ink)+dot(77,24,10,cream,ink)+dot(55,25,4,ink)+dot(79,23,4,ink)+
      path("M53 45Q66 56 80 42M42 50l8 9-12 5"),
    "漂流瓶":path("M43 31 61 26 75 12 89 25 75 40Q78 53 67 60L52 71Q28 68 27 46Z","#94e2cf")+
      path("M72 13 79 6 95 20 88 27Z","#c77d41")+path("M36 48 59 30 70 43 47 62Z",cream)+path("M45 44l11 12m10-37 17 15","none",red,3)+dot(40,38,3,"white"),
    "潮纹贝壳":path("M49 63 19 37Q12 25 31 24Q29 8 50 15Q59 3 70 15Q91 8 90 25Q109 25 100 39L70 63 73 70H46Z","#ffb09b")+
      path("M31 24 52 60M50 15 57 59M70 15 63 59M90 25 68 60M46 62H74","none","#b35657",2.5)+path("M58 17 60 46M25 32 39 46","none",cream,4),
    "月光珍珠":dot(60,42,28,"#c69fc7",ink,2.3)+dot(57,38,24,"#b1e2e9")+dot(54,34,19,"#feeedf")+dot(48,28,7,"white")+dot(65,51,3,"white")+spark(85,18),
    "沉船金币":dot(60,43,30,"#c86b39",ink,2.5)+dot(60,38,30,gold,ink,2.5)+dot(60,38,23,"#ee9341",cream,2)+path(star,cream,"#ae5c29")+spark(32,22,.8),
    "船长宝箱":path("M22 34Q22 11 42 11H79Q98 12 98 35Z","#b46346")+path("M21 34H99V67H21Z","#87493c")+
      path("M21 44H99M22 64H98M34 17V63M86 17V63","none",gold,6)+dot(45,33,8,gold,ink)+dot(74,32,9,jade,ink)+path("M51 40H69V55H51Z",gold)+dot(60,47,3,ink)+spark(60,20),
    "海王的羽毛笔":path("M32 68Q25 44 48 24L51 34 59 17Q71 10 96 9L84 34 70 38 79 42Q60 61 41 57Z","#8d93e5")+
      path("M25 72Q48 47 82 21M58 39 73 34M46 50 47 39","none",cream,3)+spark(41,22,.85),
    "褪色的船票":'<g transform="rotate(-16 60 40)">'+path("M16 16H104V32Q90 40 104 48V64H16V48Q30 40 16 32Z",cream)+
      path("M75 19v6m0 6v6m0 6v6m0 6v6M82 28h11M82 34h8","none",red)+path("M32 45H63L56 54H41Z",jade)+path("M47 42V23L61 42Z",red)+"</g>",
    "海玻璃":path("M20 43 46 14 80 18 98 50 64 68 30 62Z","#64c4bb")+path("M23 43 47 17 79 20 60 45Z","#b8f0dc","none")+path("M24 44 61 45 95 49 64 65Z","#38989a","none")+path("M34 37 49 22 66 24","none",cream,4),
    "晴雨八音盒":path("M26 36 21 15Q58 3 94 15L88 38Z","#8c69a3")+path("M19 38H96L89 66H27Z",red)+path("M24 45H92M30 61H86","none",gold,4)+path("M47 33V21L65 16V29","none",cream,3)+dot(42,32,5,cream)+dot(60,29,5,cream)+dot(58,52,5,gold,ink),
    "潮汐罗盘":dot(60,10,7,gold,ink)+dot(60,43,29,gold,ink,2.6)+dot(60,43,24,"#225974",ink)+path("M60 21v44M38 43h44","none",cream,1)+path("M43 60 54 37 77 26 66 49Z",cream)+path("M54 37 77 26 66 49Z",red)+dot(60,43,3,gold),
    "人鱼的皇冠":path("M26 60 15 21 42 40 60 11 78 40 105 21 94 60Z",gold)+path("M26 57Q60 49 94 57L93 67Q60 59 27 67Z","#e89a40")+path("M60 29 70 42 60 55 50 42Z",jade)+[15,60,105].map(x=>dot(x,x===60?11:21,5,cream,ink)).join(""),
    "装着极光的灯":path("M40 24Q60-9 80 24M42 18H78L86 25H34Z",gold)+path("M37 25H83L88 61H32Z","#434576")+path("M36 51Q51 23 58 40T84 32L85 44Q68 64 54 50T36 57Z","#61e5be","none")+path("M32 61H88L94 69H26Z",gold)+spark(48,34,.65)+spark(70,50,.65)
  };
  // Body depth, back, fins, markings. Keys stay stable as the collection grows.
  const palette={
    鲫鱼:"18 749f95 e3b265 scales",鲤鱼:"19 db8954 c55232 scales",草鱼:"14 729676 c69b65 scales",
    鳜鱼:"18 9da453 eba755 dots",锦鲤:"18 fff1cc ef7654 koi",金鱼:"21 ff9b38 e95e36 veil",
    白条鱼:"10 7dafcd e6cf78 line",鲈鱼:"15 789895 a9cb86 dots",翘嘴鲌:"11 85a6b0 859d9e line",
    黄鲈:"16 edb939 db6b29 bars",虹鳟:"14 679787 e97e85 blush",溪红点鲑:"14 4c8679 ef8f57 trout",
    湖红点鲑:"13 476e7a 7fa495 trout",白斑狗鱼:"10 859b4e b69948 trout",北极茴鱼:"14 799bae 966baf sail",
    太平洋沙丁鱼:"10 4c96b4 93bfc4 dots",日本鳀:"8 77929d a6c6ba line",鲭鱼:"13 377fa1 425979 wave",
    真鲷:"20 e6887b dc6658 trout",大菱鲆:"22 91744c b39d60 flat",大海马:"16 e9a137 df6834 horse",
    眼斑双锯鱼:"18 ff9037 eb661d clown",蓝倒吊:"20 368add ffdb39 tang",镰鱼:"21 ffe880 32374e pennant",
    皇帝神仙鱼:"21 4070bc fce54a stripes",豹纹鳃棘鲈:"17 f07a58 bb4547 dots",苏眉鱼:"21 46bbaa 208b93 wave",
    长鳍金枪鱼:"13 52839e 475987 tuna",鲣鱼:"14 567e9d 44536c stripes",鲯鳅:"14 54ad81 ffcc38 dots",
    黄鳍金枪鱼:"13 457f9f f7cf35 tuna",剑鱼:"11 447294 345b78 bill",翻车鱼:"23 91a4a4 688589 sun",
    灯笼鱼:"12 665990 6985ae glow",太平洋蝰鱼:"11 415a8e 6e9aa9 fangs",黑叉齿鱼:"16 524862 796482 fangs",
    黑海魔:"21 473653 975873 lamp",大鳍后肛鱼:"15 447584 51b292 dome",皇带鱼:"7 9aaec6 e45643 ribbon",
    麦穗鱼:"10 ac9f71 cfa452 line",泥鳅:"9 a98959 c59953 dots",鲢鱼:"16 7da6a6 a2ada3 scales",
    鳙鱼:"20 77879a ab9978 dots",狮头金鱼:"22 f58749 c94228 lion",青鳉:"8 86ccc5 fdba59 glow",
    棒花鱼:"10 ab9d80 95735b bars",黄颡鱼:"15 d7af4a d88136 whiskers",乌鳢:"11 556653 a49b50 dots",
    青鱼:"14 46636c 648087 scales",蓝鳃太阳鱼:"21 5c9c8c f2a53a bars",湖白鲑:"13 829e9f 92999e line",
    小口黑鲈:"17 9b9650 aa8e42 bars",玻璃梭鲈:"13 91964d e5bf56 wave",湖鲟:"11 516677 758d9c plates",
    太平洋鲱:"12 6996b2 82aaad scales",秋刀鱼:"7 457490 629bac line",竹荚鱼:"12 548a89 e1c458 stripes",
    黑鲷:"20 4e6672 566069 bars",牙鲆:"17 90724c b49668 flat",黄高鳍刺尾鱼:"23 ffd339 f2a737 sail",
    三带双锯鱼:"17 ff7325 432942 clown",长吻镊口鱼:"20 ffda54 ffad1e bill",黑斑叉鼻鲀:"23 95a195 e0be6a dots",
    蓑鲉:"19 d25037 d76440 lionfish",大青鲨:"12 4676a0 37658e shark",双鳍鲳鲹:"13 60a3ae f7cc37 stripes",
    刺鲅:"10 397d98 64a8bf bars",太平洋蓝鳍金枪鱼:"16 2b5876 507e97 tuna",蓝枪鱼:"12 2470ab 27547d bill",
    欧洲银斧鱼:"20 91afc8 507ca6 glow",尖牙鱼:"18 57495d 645567 fangs",宽咽鱼:"13 4b3951 845465 gape",
    深海龙鱼:"9 374060 614a69 glow",矛尾鱼:"17 415775 3c5366 trout"
  };
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
  function fish(name){
    const [depth,back,fin,pattern]=palette[name].split(" ");
    const h=+depth, b="#"+back,c="#"+fin;
    const eye=(x,y)=>dot(x,y,6.1,cream,ink)+dot(x+.8,y,4,ink)+dot(x+2,y-1.8,1.55,"white");
    if(pattern==="horse")return path("M57 21 40 16 49 30 33 35 46 43 35 54 57 53",gold)+
      path("M88 23H76C73 2 43 9 50 28S72 47 62 61C55 72 40 61 50 58Q57 58 54 63C61 55 46 48 41 58C32 79 80 80 77 48Q76 39 66 32L89 30Z",b)+
      path("M55 37Q72 43 71 56M54 43 66 40M59 50 71 47","none",cream,3)+eye(65,21);
    if(pattern==="ribbon")return path("M6 54Q29 74 44 39T99 28L92 40Q63 26 48 51T6 54Z","#cedce8")+
      path("M8 54Q29 70 44 36T93 24M78 20Q72 5 55 8M83 21Q87 6 96 8","none",c,3)+eye(87,29);
    const top=40-h;
    const fork=["tuna","shark","bill"].includes(pattern);
    const fan=["veil","lion"].includes(pattern);
    const body=pattern==="sun"?"M33 35C31 18 55 12 78 18Q101 20 106 40C102 71 27 71 33 35Z":
      pattern==="gape"?"M20 37Q68 36 87 22L105 40Q98 71 67 57L20 42Z":
      pattern==="flat"?"M30 40 63 15Q79 12 106 40Q74 71 61 63Z":
      `M31 36C45 34 48 ${top} 69 ${top}Q95 ${top} 106 40Q96 ${40+h} 67 ${40+h}C48 ${40+h} 44 46 31 44Z`;
    const tail=pattern==="sun"?"M42 25Q22 28 34 40Q22 52 42 55Z":fan?
      "M36 37Q9 7 4 21Q4 33 17 38Q-1 46 6 61Q25 59 36 43Z":fork?
      "M34 38Q19 30 9 13L17 39 9 62Q22 46 34 42Z":
      "M34 36Q19 23 7 24L13 40 7 56Q21 55 34 44Z";
    const dorsal=pattern==="sail"||pattern==="pennant"?"M39 35Q37 10 22 6Q61 5 82 27Z":
      pattern==="sun"?"M54 28 42 4Q62 5 69 23M54 53 45 76Q65 74 69 54":
      pattern==="shark"?"M49 32 53 8Q65 13 72 31Z":
      pattern==="lionfish"?repeat(6,i=>`M${37+i*7} 34l-8 -26 21 21Z`):
      `M42 35Q45 ${top-10} 68 ${top-8}L80 32Z`;
    const fins=path(tail,c)+path("M16 32 26 38M16 48 26 42","none","#fff2c8a8",1.7)+path(dorsal,c)+
      path(`M46 43L38 ${42+h}Q55 ${51+h} 64 49Z`,c);
    let marks="";
    switch(pattern){
      case "bars":case "clown":case "pennant":case "lionfish":
        marks=repeat(pattern==="lionfish"?6:3,i=>{
          const x=44+i*(pattern==="lionfish"?7:16),y=top+(i?2:6);
          const stripe=`M${x} ${y} q-5 ${40-y} 1 ${2*(40-y)}`;
          return pattern==="clown"?path(stripe,"none",ink,11)+path(stripe,"none",cream,7):
            path(stripe,"none",pattern==="lionfish"?cream:"#193748bf",pattern==="pennant"?9:4);
        });break;
      case "koi":marks=path("M38 32Q48 21 58 25T49 45L40 41ZM64 23Q83 20 91 31L74 39Z",red,"none");break;
      case "tang":marks=path("M37 36Q60 17 91 31Q57 27 72 43L51 53Q64 35 37 36","#213659","none");break;
      case "line":case "blush":case "tuna":case "stripes":
        marks=repeat(pattern==="stripes"?4:1,i=>path(`M37 40Q58 ${pattern==="stripes"?23+i*9:36} 82 ${pattern==="stripes"?30+i*6:40}`,"none",pattern==="blush"?"#ff8c9b":pattern==="stripes"?c:cream,pattern==="blush"?5:1.8));break;
      case "dome":marks=path("M60 29Q64 7 90 20Q101 23 106 39H68Z","#90e7cfbb")+dot(74,25,4,"#c6ff90");break;
      case "glow":case "fangs":case "lamp":
        if(pattern==="lamp")marks=path("M64 22Q76 -6 100 11")+dot(101,11,8,"#ffe79066")+dot(101,11,4,"#ffe790");
        marks+=repeat(6,i=>dot(40+i*7,43+Math.sin(i*.56)*h*.44,1.7,"#90ffea"));break;
      case "wave":case "plates":
        marks=repeat(7,i=>path(`M${44+i*6} ${top+6} l-3 5 5 3`,"none",pattern==="wave"?ink:cream,2));break;
      case "lion":marks=dot(75,21,9,red)+dot(87,24,9,red)+dot(93,29,6,red);break;
      case "shark":marks=path("M71 35l-2 8M76 35l-2 8M81 35l-2 8");break;
      case "flat":marks=eye(84,28)+repeat(7,i=>dot(49+i*5,37+i*7%13,2,cream));break;
      case "whiskers":marks=path("M95 44Q120 57 97 62M98 44Q117 39 116 52");break;
      default:
        marks=repeat(13,i=>{
          const x=42+(i*13)%37,y=40+((i*7)%13-7)*h*.085;
          if(pattern==="scales"||fan)return path(`M${x} ${y}q-3 3 1 5`,"none","#fff4bbac",1.45);
          return dot(x,y,i%3===0?2.5:1.6,["trout","flat"].includes(pattern)?cream:"#223c50ad");
        });
    }
    const mouth=["fangs","gape","lamp"].includes(pattern)?path("M80 42 104 41Q98 54 82 51Z",ink)+path("M85 43l3 5 2-5m3 0 3 4 2-4",cream,"none"):
      path("M94 44q3 3 8-1","none",ink,1.7);
    const bill=pattern==="bill"?path("M99 37 119 31 103 42",b):"";
    return fins+path(body,b)+path(`M34 40Q68 ${41+h*.52} 103 40Q91 ${40+h-1} 66 ${40+h-1}Q49 ${38+h} 34 40`,"#fff4c8a0","none")+
      marks+path(`M47 ${top+7} Q63 ${top} 78 ${top+4}`,"none","#ffffff73",2.6)+
      path(`M78 37Q73 44 80 ${40+h*.63}`,"none","#2339468f",1.8)+
      path(fork?"M71 42 42 61Q61 59 74 48":"M71 41Q59 40 51 49Q64 55 73 46",c)+
      path("M65 45l-7 3","none",cream,1.4)+bill+mouth+eye(90,36);
  }
  return f=>Object.hasOwn(objects,f.name)?icon(objects[f.name],"trinket"):icon(fish(f.name));
})();
