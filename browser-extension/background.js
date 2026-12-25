const ORIGIN='https://deepfake-scanner-safety-center.onrender.com';
function destination(raw){
 if(typeof raw!=='string'||raw.length>2048)return null;
 try{const url=new URL(raw);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;return ORIGIN+'/link-scanner.html#url='+encodeURIComponent(url.href);}catch{return null;}
}
function openCheck(raw){const target=destination(raw);if(target)void chrome.tabs.create({url:target});}
chrome.runtime.onInstalled.addListener(()=>{chrome.contextMenus.removeAll(()=>{chrome.contextMenus.create({id:'dfs-link',title:'Kiểm tra liên kết với Deepfake Scanner',contexts:['link']});chrome.contextMenus.create({id:'dfs-page',title:'Kiểm tra URL trang hiện tại',contexts:['page']});});});
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId==='dfs-link')openCheck(info.linkUrl||'');if(info.menuItemId==='dfs-page')openCheck(info.pageUrl||tab?.url||'');});
chrome.runtime.onMessage.addListener(message=>{if(message?.type==='DFS_OPEN_CHECK')openCheck(message.url||'');});
