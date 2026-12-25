var CACHE="fk-cache-v30";
var PRE=["./","index.html","trip-core.js","phrases.js","fare.js","home.js","money.js","photos.js","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png","favicon.svg","favicon-32.png"];
self.addEventListener("install",function(e){
 e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(PRE.map(function(u){return c.add(u).catch(function(){})}))}).then(function(){return self.skipWaiting()}));
});
self.addEventListener("activate",function(e){
 e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE&&k!=="fk-photos"}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}));
});
function fromCache(req){return caches.match(req).then(function(r){return r||caches.match(req,{ignoreSearch:true})})}
/* 자주 바뀌는 파일(페이지·공용 코드)은 인터넷이 되면 항상 새로 받고, 안 되면(또는 4초 넘게 응답이 없으면) 저장본을 보여준다 */
function networkFirst(req,key){
 return new Promise(function(res){
  var done=false;
  function useCache(){fromCache(key).then(function(r){if(!done){done=true;res(r||fetch(req))}})}
  var t=setTimeout(useCache,4000);
  fetch(req).then(function(r){clearTimeout(t);if(done)return;done=true;if(r&&r.ok){var cp=r.clone();caches.open(CACHE).then(function(c){c.put(key,cp)})}res(r)}).catch(function(){clearTimeout(t);useCache()});
 });
}
self.addEventListener("fetch",function(e){
 var req=e.request,u=new URL(req.url);
 if(req.method!=="GET"||u.origin!==location.origin)return;
 if(/\/(admin|privacy|share)\.html$/.test(u.pathname))return;
 if(req.mode==="navigate"||/\/(index\.html)?$/.test(u.pathname)){e.respondWith(networkFirst(req,"index.html"));return}
 if(/\/trip-core\.js$/.test(u.pathname)){e.respondWith(networkFirst(req,"trip-core.js"));return}
 if(/\/photos\.js$/.test(u.pathname)){e.respondWith(networkFirst(req,"photos.js"));return}
 if(/\/money\.js$/.test(u.pathname)){e.respondWith(networkFirst(req,"money.js"));return}
 if(/\/fare\.js$/.test(u.pathname)){e.respondWith(networkFirst(req,"fare.js"));return}
 if(/\/home\.js$/.test(u.pathname)){e.respondWith(networkFirst(req,"home.js"));return}
 if(/\/phrases\.js$/.test(u.pathname)){e.respondWith(networkFirst(req,"phrases.js"));return}
 e.respondWith(fromCache(req).then(function(r){
  if(r)return r;
  return fetch(req).then(function(n){if(n&&n.ok){var cp=n.clone();caches.open(CACHE).then(function(c){c.put(req,cp)})}return n});
 }));
});
