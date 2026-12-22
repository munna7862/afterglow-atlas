const fs=require("node:fs");const path=require("node:path");const root=path.join(__dirname,"..");
const read=f=>fs.readFileSync(path.join(root,"src",f),"utf8");
let html=read("index.html");
for(const [marker,filename] of [["/* CSS */","style.css"],["/* CORE */","core.js"],["/* APP */","app.js"]]) {
 if(!html.includes(marker))throw Error("Missing marker "+marker);
 html=html.replace(marker,()=>read(filename));
}
fs.mkdirSync(path.join(root,"dist"),{recursive:true});fs.writeFileSync(path.join(root,"dist","afterglow-atlas.html"),html);
