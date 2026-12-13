#include "BridgePage.h"

#include "WsServer.h"

std::string bridgePage(const std::string& sites) {
  return R"(<!doctype html><html><head><meta charset="utf-8"><title>audiovibe Send</title>
<style>html,body{margin:0;height:100%;background:#111;color:#ddd;font:13px system-ui,sans-serif}
body{display:flex;align-items:center;justify-content:center;gap:8px}
#d{width:8px;height:8px;border-radius:50%;background:#555}#d.on{background:#3c3}</style></head>
<body><span id="d"></span>audiovibe Send<script>
const SITES=)" + sites + R"(,FIRST=)" + std::to_string(kFirstPort) + R"(,LAST=)" + std::to_string(kLastPort) + R"(;
let site=null;const socks={};const dot=document.getElementById('d');
addEventListener('message',e=>{if(!SITES.includes(e.origin)||!e.data||e.data.av!=='hello')return;
site=e.origin;if(window.opener)window.opener.postMessage({av:'ready'},site);scan();});
function lit(){dot.className=Object.values(socks).some(s=>s.readyState===1)?'on':'';}
function state(p,open){const o=window.opener;if(site&&o)o.postMessage({av:'daw',port:p,state:open?'open':'close'},site);}
function scan(){for(let p=FIRST;p<=LAST;p++){if(socks[p])continue;const w=new WebSocket('ws://127.0.0.1:'+p);
w.binaryType='arraybuffer';socks[p]=w;w.onopen=()=>{lit();state(p,true);};
w.onclose=()=>{const was=w.readyState===3&&w.__open;delete socks[p];lit();if(was)state(p,false);};
w.addEventListener('open',()=>{w.__open=true;});
w.onmessage=m=>{const o=window.opener;if(!site||!o)return;const d=m.data;
o.postMessage({av:'daw',port:p,data:d},site,d instanceof ArrayBuffer?[d]:[]);};}}
setInterval(()=>{const o=window.opener;if(!o||o.closed){window.close();return;}if(site)scan();},2000);
</script></body></html>)";
}
