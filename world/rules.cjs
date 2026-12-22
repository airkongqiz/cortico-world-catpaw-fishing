// Angle is measured clockwise from the left edge, from 0 to 180 degrees.
(function () {
  "use strict";
  function angleAt(elapsedMs, sweepMs, fromRight = false) {
    const phase = elapsedMs / sweepMs % 2;
    const degrees = 180 * (1 - Math.abs(phase - 1));
    return fromRight ? 180 - degrees : degrees;
  }

  function zone(width, rng = Math.random) {
    const start = Math.round(12 + rng() * (156 - width));
    return { start, end: start + width };
  }

  function newRound(goal, allowance) {
    return { hits: 0, misses: 0, goal, allowance, outcome: "playing" };
  }

  // Budget in one-way sweeps. Three-hit mode gets a little more room on rare catches.
  function reelLimit(config,tier) {
    return Math.round(config.speed*(6-tier*(config.goal===3 ? 0.3 : 0.4)));
  }

  // Input is judged against the needle on the displayed frame.
  function reel(round, target, displayedAngle) {
    if (round.outcome !== "playing") return round;
    const hit = displayedAngle >= target.start && displayedAngle <= target.end;
    const hits = round.hits + Number(hit);
    const misses = round.misses + Number(!hit);
    const outcome = hits >= round.goal ? "caught"
      : misses > round.allowance ? "escaped" : "playing";
    return { ...round, hits, misses, hit, outcome };
  }

  function aiOutcome(percent, rng = Math.random) {
    return rng() * 100 < percent ? "caught" : "escaped";
  }

  const rods = [
    {name:"小竹竿",bonus:0}, {name:"轻巧竿",bonus:12}, {name:"大师竿",bonus:24}
  ];
  const baits = ["普通鱼饵","特调鱼饵","星光鱼饵"];
  const grades = ["普通","优良","稀有","史诗","传说","神话"];
  const colors = ["#86aeb4","#68ab7d","#529bd1","#b786e0","#f5a746","#ee7075"];
  // Names and habitat are natural-history references. Game weights and size ranges are fictional.
  const catalog = {};
  function species(name,latin,tier,min,max,length,note) {
    catalog[name] = {name,latin,tier,min,max,length,note,color:colors[tier],
      price:[16,29,58,110,225,480][tier], dry:[1,2,3,5,8,12][tier]};
  }
  species("鲫鱼","Carassius auratus",0,120,540,30,"芦根下的小常客，最先咬钩的往往是它。");
  species("鲤鱼","Cyprinus carpio",1,520,2800,70,"嘴角有短须，贴着池底寻找食物。");
  species("草鱼","Ctenopharyngodon idella",1,800,3700,85,"喜欢水草的东亚淡水鱼。");
  species("鳜鱼","Siniperca chuatsi",2,400,1800,50,"斑驳的外衣像一张水草织成的网。");
  species("锦鲤","Cyprinus carpio · 观赏品系",4,720,2400,60,"池塘里游动的花纹，每一尾都有自己的图案。");
  species("金鱼","Carassius auratus · 观赏品系",3,30,240,22,"一朵带着扇尾的小红云。");
  species("白条鱼","Hemiculter leucisculus",0,30,160,20,"银白的身影像水面一闪而过的光。");
  species("鲈鱼","Lateolabrax maculatus",2,430,2100,55,"河口和近岸都有它的踪迹。");
  species("翘嘴鲌","Culter alburnus",4,530,3500,80,"下颌上翘，像在等一场落虫雨。");
  species("黄鲈","Perca flavescens",0,130,580,33,"北美湖泊里穿竖条纹的小鱼。");
  species("虹鳟","Oncorhynchus mykiss",1,420,2300,53,"身体两侧有一抹玫瑰色。");
  species("溪红点鲑","Salvelinus fontinalis",2,210,1400,42,"偏爱冷凉清澈的溪流。");
  species("湖红点鲑","Salvelinus namaycush",3,1200,6800,92,"北美深冷湖水中的巡游者。");
  species("白斑狗鱼","Esox lucius",4,1500,9200,110,"细长身体适合从水草间突然冲出。");
  species("北极茴鱼","Thymallus arcticus",5,420,1700,48,"高高的背鳍像一面彩帆。");
  species("太平洋沙丁鱼","Sardinops sagax",0,60,180,25,"鱼群转弯时像一张银色绸带。");
  species("日本鳀","Engraulis japonicus",0,8,35,14,"成群活动的细小海鱼。");
  species("鲭鱼","Scomber japonicus",1,260,780,40,"背上有一排深色波纹。");
  species("真鲷","Pagrus major",2,500,3100,61,"粉红鳞片在浅水里格外显眼。");
  species("大菱鲆","Scophthalmus maximus",3,900,4600,65,"伏在海床上，轮廓像块菱形小石头。");
  species("大海马","Hippocampus kuda",4,8,30,17,"卷起尾巴就能攀住水草。");
  species("眼斑双锯鱼","Amphiprion ocellaris",1,10,45,11,"住在海葵里的小丑鱼。");
  species("蓝倒吊","Paracanthurus hepatus",1,80,450,30,"鲜蓝身体配上醒目的黄尾巴。");
  species("镰鱼","Zanclus cornutus",2,80,360,22,"拖着长长的背鳍，像一条飘带。");
  species("皇帝神仙鱼","Pomacanthus imperator",3,210,890,38,"幼鱼和成鱼的条纹截然不同。");
  species("豹纹鳃棘鲈","Plectropomus leopardus",4,620,3600,69,"也叫东星斑，身上布满亮色小点。");
  species("苏眉鱼","Cheilinus undulatus",5,3200,30000,140,"隆起的额头是大个子的标志。");
  species("长鳍金枪鱼","Thunnus alalunga",1,3500,18000,107,"长长的胸鳍在海中展开。");
  species("鲣鱼","Katsuwonus pelamis",1,1500,8000,76,"腹部有几条醒目的深色纵纹。");
  species("鲯鳅","Coryphaena hippurus",2,2600,15800,130,"身披蓝、金和绿色的远洋游鱼。");
  species("黄鳍金枪鱼","Thunnus albacares",3,8000,57000,165,"黄色的长鳍划过海面。");
  species("剑鱼","Xiphias gladius",4,16000,122000,270,"长而扁的上颌像一柄剑。");
  species("翻车鱼","Mola mola",5,45000,315000,190,"从侧面看，仿佛一轮巨大的海上月亮。");
  species("灯笼鱼","Myctophum punctatum",1,5,35,11,"身侧排列着微小的发光器。");
  species("太平洋蝰鱼","Chauliodus macouni",2,55,240,31,"细长獠牙让它看上去有点严肃。");
  species("黑叉齿鱼","Chiasmodon niger",2,35,210,23,"小小的身体拥有能伸展的胃。");
  species("黑海魔","Melanocetus johnsonii",3,40,260,16,"在黑暗里举着自己的小钓竿。");
  species("大鳍后肛鱼","Macropinna microstoma",4,20,105,15,"透明的头罩里藏着能转动的管状眼。");
  species("皇带鱼","Regalecus glesne",5,9500,95000,470,"长长的银色身体像一条海底缎带。");
  species("麦穗鱼","Pseudorasbora parva",0,4,24,10,"在岸边绕着麦秆打转，小得能躲进倒影里。");
  species("泥鳅","Misgurnus anguillicaudatus",1,20,110,22,"刚看清它的胡须，它就把自己藏进了泥里。");
  species("鲢鱼","Hypophthalmichthys molitrix",1,640,3500,77,"银亮的鱼身一侧，仿佛粘了几片碎银。");
  species("鳙鱼","Hypophthalmichthys nobilis",2,1500,7200,90,"鱼头占了好大一截，转身却很灵活。");
  species("狮头金鱼","Carassius auratus · 狮头品系",3,28,180,18,"头上那团绒球像一顶刚织好的红帽子。");

  species("青鳉","Oryzias latipes",0,1,3,4,"从芦苇缝里望去，只有两颗眼睛亮晶晶。");
  species("棒花鱼","Abbottina rivularis",0,8,55,14,"小小的斑点和河床上的砂砾几乎一个颜色。");
  species("黄颡鱼","Tachysurus fulvidraco",1,90,470,31,"一身黄黑云纹，几根长须探着路。");
  species("乌鳢","Channa argus",2,520,2700,66,"藏在水草下，露出一双警觉的眼睛。");
  species("青鱼","Mylopharyngodon piceus",2,1900,8900,94,"螺壳咔嚓一响，芦苇湾的大个子来吃晚饭了。");

  species("蓝鳃太阳鱼","Lepomis macrochirus",0,85,340,23,"鳃盖边留着一粒深蓝的墨印。");
  species("湖白鲑","Coregonus clupeaformis",1,650,3600,64,"像一片从雪峰上飘进湖里的银叶。");
  species("小口黑鲈","Micropterus dolomieu",2,410,1900,48,"古铜色的背从石缝中闪过，水面随即开了花。");
  species("玻璃梭鲈","Sander vitreus",3,800,4400,76,"暮色越浓，那双大眼睛越亮。");
  species("湖鲟","Acipenser fulvescens",4,5900,39000,158,"五列骨板排得整齐，像一艘穿盔甲的船。");

  species("太平洋鲱","Clupea pallasii",0,90,370,33,"游过码头时，像一把银勺划过浅滩。");
  species("秋刀鱼","Cololabis saira",0,70,190,35,"银蓝细长，仿佛秋天落进了海里。");
  species("竹荚鱼","Trachurus japonicus",1,120,620,38,"尾巴旁的小硬鳞像一列通往远方的路标。");
  species("黑鲷","Acanthopagrus schlegelii",2,440,2350,54,"潮水刚涨，就来礁石旁找贝壳。");
  species("牙鲆","Paralichthys olivaceus",3,720,4700,82,"两只眼睛挨在一边，正从沙里打量你。");

  species("黄高鳍刺尾鱼","Zebrasoma flavescens",1,55,260,19,"一片金黄的小帆，穿梭在珊瑚枝之间。");
  species("三带双锯鱼","Amphiprion percula",1,12,42,10,"三条白腰带，配上浓浓的黑色镶边。");
  species("长吻镊口鱼","Forcipiger longirostris",2,80,300,22,"长嘴伸进礁石缝，像一支小镊子。");
  species("黑斑叉鼻鲀","Arothron nigropunctatus",3,230,970,32,"圆脸挂着几滴墨点，神情十分无辜。");
  species("蓑鲉","Pterois volitans",4,360,1100,38,"红白相间的长鳍张开，像一场海底烟花。");

  species("大青鲨","Prionace glauca",1,8700,39000,166,"修长的胸鳍掠过波峰，海面留下一道蓝影。");
  species("双鳍鲳鲹","Elagatis bipinnulata",1,900,4600,83,"蓝金细带从眼边一直跑到尾尖。");
  species("刺鲅","Acanthocybium solandri",2,3900,23100,148,"背上的竖纹在疾游时连成一片。");
  species("太平洋蓝鳍金枪鱼","Thunnus orientalis",3,19000,133000,221,"一身深蓝，像从夜里游来的一颗流星。");
  species("蓝枪鱼","Makaira nigricans",4,28000,185000,320,"尖长的吻在浪花里挑出一道月牙。");

  species("欧洲银斧鱼","Argyropelecus hemigymnus",1,2,10,5,"小斧头似的银色身体，把微光借给了海底。");
  species("尖牙鱼","Anoplogaster cornuta",2,38,160,16,"嘴巴闭上了，牙齿还在外面站岗。");
  species("宽咽鱼","Eurypharynx pelecanoides",2,200,980,78,"嘴像一张兜网，尾巴却细得像一根线。");
  species("深海龙鱼","Idiacanthus antrostomus",3,50,360,44,"细长的黑影下，亮着一盏小小的灯。");
  species("矛尾鱼","Latimeria chalumnae",4,17000,78000,175,"厚厚的鳍慢慢摆动，像在海底散步。");

  const treasures = [
    ["左脚拖鞋",0,4,26,"右脚的那只还在度假。"],
    ["橡皮鸭",1,14,21,"捏一下会坚持自己是海鸥。"],
    ["漂流瓶",2,39,16,"小纸条写着「今天也要记得吃饭」。"],
    ["潮纹贝壳",2,44,15,"壳上的四道波纹，像一层层退去的潮水。"],
    ["月光珍珠",3,93,10,"藏在衣兜里也像有一盏小夜灯。"],
    ["沉船金币",3,135,8,"背面刻着一条打哈欠的鱼。"],
    ["船长宝箱",4,285,3,"里面全是鱼形巧克力和几颗宝石。"],
    ["海王的羽毛笔",5,580,1,"据说海王每签一次名，海面就会掀起一阵浪花。"]
  ];
  const discoveries = [
    ["右脚拖鞋","左脚托我捎句话，假期该结束啦。"],
    ["迷路的发条蛙","拧了三圈，朝着岸边蹦了一步。"],
    ["褪色的船票","目的地那一栏，写着明天。"],
    ["海玻璃","一片瓶底被浪花磨成了薄荷糖。"],
    ["晴雨八音盒","每逢下雨，里面就传出一小段晴天。"],
    ["潮汐罗盘","指针只会指向最近的一家鱼干铺。"],
    ["人鱼的皇冠","冠顶卡了一小片薯片，看来刚办过宴会。"],
    ["装着极光的灯","轻轻摇晃，瓶子里就会迎来漫长的极夜。"]
  ];
  const special = treasures.flatMap(([name,tier,price,weight,note],i)=>{
    const [other,story]=discoveries[i];
    return [[other,tier,price,weight*.4,story],[name,tier,price,weight*.6,note]];
  }).map(([name,tier,price,weight,note]) => ({name,tier,price,weight,note,color:colors[tier],item:true}));
  const spots = [];
  function spot(name,water,region,level,fish,base,rich) {
    const star=level===1?[14,17,19,19,16,15]:level===2?[19,20,23,21,12,5]:[12,16,24,23,17,8];
    const odds = {};
    fish.split(" ").forEach((f,i) => {odds[f]=[base[i],rich[i],star[i]];});
    spots.push({name,water,region,level,odds});
  }
  spot("午后小池塘","淡水","东亚园池",1,"鲫鱼 鲤鱼 草鱼 鳜鱼 锦鲤 金鱼",[40,29,18,10,3,0],[30,24,18,15,8,5]);
  spot("暮色芦苇湾","淡水","江河入海口",1,"白条鱼 鲫鱼 鲤鱼 鲈鱼 鳜鱼 翘嘴鲌",[36,27,19,14,4,0],[25,20,19,21,9,6]);
  const base=[42,31,18,7,2,0], rich=[29,24,22,16,7,2];
  spot("松雪镜湖","淡水","北美冷水湖",2,"黄鲈 虹鳟 溪红点鲑 湖红点鲑 白斑狗鱼 北极茴鱼",base,rich);
  spot("贝壳浅滩","海水","温带海岸",1,"太平洋沙丁鱼 日本鳀 鲭鱼 真鲷 大菱鲆 大海马",[33,27,22,14,4,0],[24,20,23,19,10,4]);
  spot("珊瑚花园","海水","印太珊瑚礁",2,"眼斑双锯鱼 蓝倒吊 镰鱼 皇帝神仙鱼 豹纹鳃棘鲈 苏眉鱼",base,rich);
  const ocean=[32,27,22,14,5,0], oceanRich=[21,21,22,20,12,4];
  spot("信风外海","海水","大洋表层",3,"长鳍金枪鱼 鲣鱼 鲯鳅 黄鳍金枪鱼 剑鱼 翻车鱼",ocean,oceanRich);
  spot("星灯海沟","深海","微光带与深水区",3,"灯笼鱼 太平洋蝰鱼 黑叉齿鱼 黑海魔 大鳍后肛鱼 皇带鱼",ocean,oceanRich);
  // Split each matched slot within its original grade and bait. Keep the
  // pond's koi and each other spot's bait-exclusive fish at their old rates.
  const additions=[
    ["麦穗鱼","泥鳅","鲢鱼","鳙鱼",null,"狮头金鱼"],
    ["青鳉","棒花鱼","黄颡鱼","乌鳢","青鱼"],
    ["蓝鳃太阳鱼","湖白鲑","小口黑鲈","玻璃梭鲈","湖鲟"],
    ["太平洋鲱","秋刀鱼","竹荚鱼","黑鲷","牙鲆"],
    ["黄高鳍刺尾鱼","三带双锯鱼","长吻镊口鱼","黑斑叉鼻鲀","蓑鲉"],
    ["大青鲨","双鳍鲳鲹","刺鲅","太平洋蓝鳍金枪鱼","蓝枪鱼"],
    ["欧洲银斧鱼","尖牙鱼","宽咽鱼","深海龙鱼","矛尾鱼"]
  ];
  spots.forEach((place,i)=>{
    const odds={};
    Object.entries(place.odds).forEach(([name,weights],j)=>{
      const extra=additions[i][j];
      if(!extra){odds[name]=weights;return;}
      if(catalog[name].tier!==catalog[extra].tier)throw Error("鱼池稀有度不匹配 "+extra);
      odds[name]=weights.map(n=>Math.ceil(n*.6));
      odds[extra]=weights.map((n,k)=>n-odds[name][k]);
    });
    place.odds=odds;
  });
  function fishPool(spot,bait) {
    return Object.entries(spots[spot].odds).map(([name,weights]) => ({
      ...catalog[name],weight:weights[bait]
    })).filter(f=>f.weight>0);
  }
  function zoneWidth(base,rod) { return base + rods[rod].bonus; }
  function choose(pool,rng=Math.random) {
    let x = rng()*pool.reduce((sum,row)=>sum+row.weight,0);
    return pool.find(row=>(x-=row.weight)<0) || pool.at(-1);
  }
  function reward(rng=Math.random,spot=0,bait=0) {
    const f=choose(fishPool(spot,bait),rng);
    return {name:f.name,color:f.color,grams:f.min+Math.floor((f.max-f.min+1)*rng())};
  }
  const api = { angleAt, zone, newRound, reelLimit, reel, aiOutcome, reward, choose,
    spots, rods, baits, zoneWidth, fishPool, grades, catalog, special, colors };
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.PondRules = api;
})();
