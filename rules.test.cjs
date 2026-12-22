const { test } = require("node:test");
const assert = require("node:assert/strict");
const {angleAt, zone, newRound, reel, aiOutcome, reward} = require("./rules.js");

test("六档倒计时逐级缩短，任意速度和绿区均可在错过一次后完成三击",()=>{
  const {reelLimit}=require("./rules.js");
  for(const speed of [1000,1600,2400])for(const goal of [1,2,3]){
    let previous=Infinity;
    for(let tier=0;tier<6;tier++){
      const limit=reelLimit({speed,goal},tier);
      assert.ok(limit<previous&&limit>=4*speed&&limit<=6*speed);
      previous=limit;
      // Skip the first pass. Even aiming for the farthest possible centre on
      // every remaining sweep, near-edge targets leave time for all hits.
      const latest=speed*(1+goal*(168-26/2)/180);
      assert.ok(latest<limit);
    }
  }
});

test("指针反向、往返和长时间等待", () => {
  for (const speed of [1000,1600,2400]) {
    for (const n of [0,1,31,1000]) {
      const t = n * 2 * speed;
      assert.equal(angleAt(t,speed),0);
      assert.equal(angleAt(t+speed,speed),180);
      assert.equal(angleAt(t+speed/2,speed),90);
      assert.equal(angleAt(t+speed,speed,true),0);
    }
  }
});

test("所有可选色块都可到达，左右边界都判命中", () => {
  for (const width of [26,40,56]) {
    for (let i=0; i<=1000; i++) {
      const target = zone(width, () => i/1001);
      assert.ok(target.start >= 12 && target.end <= 168);
      for (const deg of [target.start,target.end,(target.start+target.end)/2]) {
        assert.equal(reel(newRound(1,0),target,deg).outcome,"caught");
      }
      for (const deg of [target.start-.001,target.end+.001]) {
        assert.equal(reel(newRound(1,0),target,deg).outcome,"escaped");
      }
    }
  }
});

test("人类只看点击，允许的失误不抵消命中，结算后不能改变结果", () => {
  const target = {start:30,end:80};
  for (const goal of [1,2,3]) for (const allowance of [0,1,2]) {
    let state = newRound(goal,allowance);
    for (let i=1; i<goal; i++) state = reel(state,target,31);
    for (let i=0; i<allowance; i++) state = reel(state,target,0);
    assert.equal(state.outcome,"playing");
    const win = reel(state,target,60);
    const loss = reel(state,target,100);
    assert.equal(win.outcome,"caught");
    assert.equal(loss.outcome,"escaped");
    assert.equal(reel(win,target,0),win);
    assert.equal(reel(loss,target,50),loss);
  }
});

test("AI 概率边界和 80% 示例", () => {
  let wins = 0;
  for (let i=0; i<10000; i++) {
    const roll = () => i/10000;
    assert.equal(aiOutcome(0,roll),"escaped");
    assert.equal(aiOutcome(100,roll),"caught");
    if (aiOutcome(80,roll) === "caught") wins++;
  }
  assert.equal(wins,8000);
});

test("成功后鱼池无空奖", () => {
  const names = new Set();
  for (let i=0; i<10000; i++) {
    const fish = reward(() => i/10000);
    assert.ok(fish.name && fish.grams > 0);
    names.add(fish.name);
  }
  assert.equal(names.size,9);
});

test("三档鱼竿只增加绿区角度，所有难度都保留两侧空白", () => {
  const {rods,zoneWidth} = require("./rules.js");
  assert.deepEqual(rods.map((_,i) => zoneWidth(40,i)),[40,52,64]);
  for (const base of [26,40,56]) for (const i of rods.keys()) {
    const width = zoneWidth(base,i);
    for (const pos of [0,0.5,0.99999]) {
      const area = zone(width,() => pos);
      assert.equal(area.end - area.start,width);
      assert.ok(area.start >= 12 && area.end <= 168);
    }
  }
});

test("各钓场和饵料组合的实抽分布与展示百分比完全一致", () => {
  const {spots,baits,fishPool} = require("./rules.js");
  for (const spot of spots.keys()) for (const bait of baits.keys()) {
    const pool = fishPool(spot,bait);
    assert.equal(pool.reduce((sum,f) => sum + f.weight,0),100);
    const actual = {};
    for (let i=0; i<10000; i++) {
      const fish = reward(() => (i+0.5)/10000,spot,bait);
      actual[fish.name] = (actual[fish.name] || 0) + 1;
    }
    assert.deepEqual(actual,Object.fromEntries(pool.map(f => [f.name,f.weight*100])));
  }
  assert.equal(fishPool(0,0).find(f => f.name === "锦鲤").weight,3);
  assert.equal(fishPool(0,1).find(f => f.name === "锦鲤").weight,8);
  for (const [spot,extra] of ["金鱼","翘嘴鲌"].entries()) {
    assert.equal(fishPool(spot,0).some(f=>f.name===extra),false);
    assert.equal(fishPool(spot,1).some(f=>f.name===extra),true);
  }
});
