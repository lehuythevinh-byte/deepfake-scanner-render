import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('PWA manifest uses a root-scoped standalone install',()=>{
 const manifest=JSON.parse(fs.readFileSync('public/site.webmanifest','utf8'));
 assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.display,'standalone');
 assert.ok(manifest.icons.some(icon=>icon.src==='/favicon.svg'));
});
test('service worker refuses to cache APIs and authorization requests',()=>{
 const sw=fs.readFileSync('public/sw.js','utf8');
 assert.match(sw,/url\.pathname\.startsWith\('\/api\/'\)/);
 assert.match(sw,/req\.headers\.get\('authorization'\)/);
 assert.match(sw,/request-mode-placeholder|req\.mode==='navigate'/);
 assert.match(sw,/offline\.html/);
});
test('extension has a minimal permission set and no content script',()=>{
 const manifest=JSON.parse(fs.readFileSync('browser-extension/manifest.json','utf8'));
 assert.deepEqual([...manifest.permissions].sort(),['activeTab','contextMenus']);
 assert.equal(manifest.manifest_version,3);
 assert.equal('host_permissions' in manifest,false);assert.equal('content_scripts' in manifest,false);
 const background=fs.readFileSync('browser-extension/background.js','utf8');
 assert.match(background,/url\.username\|\|url\.password/);
 assert.match(background,/encodeURIComponent\(url\.href\)/);
});

test('standalone link scanner and extension scripts are valid JavaScript',()=>{
 const html=fs.readFileSync('public/link-scanner.html','utf8');
 const inline=[...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];
 assert.equal(inline.length,1);
 assert.doesNotThrow(()=>new vm.Script(inline[0][1]));
 assert.doesNotThrow(()=>new vm.Script(fs.readFileSync('browser-extension/background.js','utf8')));
 assert.doesNotThrow(()=>new vm.Script(fs.readFileSync('browser-extension/popup.js','utf8')));
});
