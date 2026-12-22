// The host creates and disposes a separate panel for each of these entries.
module.exports = [
  ["fishing","钓鱼现场",-1,["record","equip","depart","return"]],
  ["warehouse","仓库",0,["sell","dry","put","giveFish","lock"]],
  ["shop","商店",1,["buy","wear"]],
  ["aquarium","鱼缸",2,["take","feed","rename","lock"]],
  ["snacks","鱼干罐",3,["eat","gift"]],
  ["collection","图鉴",4,[]],
  ["journal","日记",6,[]],
  ["rules","游戏设置",7,["tune","configure"]]
].map(([id,title,section,actions])=>({id,title,section,actions}));
