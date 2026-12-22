import {copyFileSync, readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import "./build-panel.cjs";

const root = fileURLToPath(new URL(".",import.meta.url));
const dir = join(root,"world");
copyFileSync(join(root,"rules.js"),join(dir,"rules.cjs"));
copyFileSync(join(root,"harbor.js"),join(dir,"harbor.cjs"));
copyFileSync(join(root,"dist/webui.js"),join(dir,"webui.js"));
const {default:def} = await import("./world/index.js");
const docs = def.create({dataDir:dir}).webUi().promptDocs;
const prompts = docs.map(({key,title,role,path}) => ({key,title,role,content:readFileSync(path,"utf8")}));
writeFileSync(join(dir,"describe.json"),JSON.stringify({...def.describe,prompts},null,2)+"\n");
console.log("World package:",dir);
