// Reproducible Monte Carlo check: each entry is net coins per cast if everything is sold.
const R=require("./world/rules.cjs"), H=require("./world/harbor.cjs");
let seed=615;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const s=H.fresh(), runs=10000;
let count=0;
const rows=R.spots.map(({name},i)=>{
  const row={place:name};
  for(const [b,bait] of R.baits.entries()) {
    const group=H.pool(s.options,i,b);
    const item=H.goods.find(g=>g.id==="bait"+b);
    const price=item?H.cost(s,item)/item.qty:0;
    let total=0,ai=0;
    for(let n=0;n<runs;n++){
      const f=R.choose(group,rng);
      const reward=H.value(s,{...f,grams:f.item?0:f.min+Math.floor(rng()*(f.max-f.min+1))});
      total+=reward-price;
      ai+=(R.aiOutcome(s.config.chance,rng)==="caught"?reward:0)-price;
      count++;
    }
    row[bait]=[total/runs,ai/runs].map(x=>x.toFixed(1)).join(" / ");
  }
  return row;
});
console.log("人类全部命中 / AI 成功率 80% · 每竿净金币，日常全部出售");
console.table(rows);
console.log(count+" 组配对样本");
