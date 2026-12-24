var TC=(function(){
var SB_URL="https://fzbmzennyfttttnfwzuv.supabase.co";
var SB_KEY="sb_publishable_5HzB2N1DflTxUl2Al5GmvA_w22FnvHu";
var SK="fk_sess";
var DOW=["일","월","화","수","목","금","토"];
var COUNTRY={
 jp:{cur:{code:"JPY",name:"엔",per:100},code:"jp",name:"일본",tz:"Asia/Tokyo",lang:"ja",voice:"ja-JP",phraseTab:"⛩️ 일본어",langName:"일본어",osmLang:"ko,ja",cc:"jp"},
 kr:{cur:{code:"KRW",name:"원",per:1},code:"kr",name:"국내",tz:"Asia/Seoul",lang:"ko",voice:"ko-KR",phraseTab:"",langName:"한국어",osmLang:"ko",cc:"kr"},
 th:{cur:{code:"THB",name:"바트",per:1},code:"th",name:"태국",tz:"Asia/Bangkok",lang:"th",voice:"th-TH",phraseTab:"🛕 태국어",langName:"태국어",osmLang:"ko,th",cc:"th"},
 vn:{cur:{code:"VND",name:"동",per:100},code:"vn",name:"베트남",tz:"Asia/Ho_Chi_Minh",lang:"vi",voice:"vi-VN",phraseTab:"🍜 베트남어",langName:"베트남어",osmLang:"ko,vi",cc:"vn"}
};
var COUNTRY_ORDER=["jp","kr","th","vn"];
function country(h){
 var c=h&&h.country;
 return COUNTRY[c]||COUNTRY.jp;
}

function normalizeSchedule(s){
 var o={};Object.keys(s).forEach(function(k){if(["PINS","SUBMAP","ALT","MOVES"].indexOf(k)<0)o[k]=s[k]});
 o.DAYS=(s.DAYS||[]).map(function(d,di){
  var nd={};Object.keys(d).forEach(function(k){nd[k]=d[k]});
  nd.items=(d.items||[]).map(function(it,j){
   if(!Array.isArray(it)){var c={};Object.keys(it).forEach(function(k){c[k]=it[k]});if(!c.id)c.id="n"+di+"-"+j+"-"+Math.random().toString(36).slice(2,6);if(!c.lk)c.lk="L"+c.id;if(!c.tags)c.tags=[];return c}
   var g=function(m){var x=s[m]&&s[m][di];return x&&(x[j]!==undefined?x[j]:x[String(j)])};
   var n={id:"d"+d.n+"-"+j,lk:"i"+di+"-"+j,t:it[0],title:it[1],desc:it[2]||"",tags:it[3]||[]};
   if(it[4]&&it[4].length)n.link=it[4];
   if(it[5]&&it[5].length)n.cafes=it[5];
   if(g("PINS"))n.pin=g("PINS");
   if(g("SUBMAP"))n.sub=g("SUBMAP");
   if(g("ALT"))n.alt=g("ALT");
   if(g("MOVES"))n.move=g("MOVES");
   return n;
  });
  return nd;
 });
 o.PL=o.PL||{};o.ROUTES=o.ROUTES||[];o.FOODK=o.FOODK||{};o.COORDS=o.COORDS||{};
 o.v=2;
 return o;
}

function getSess(){try{return JSON.parse(localStorage.getItem(SK)||"null")}catch(e){return null}}
function setSess(s){try{if(s)localStorage.setItem(SK,JSON.stringify(s));else localStorage.removeItem(SK)}catch(e){}}
function mkErr(msg,p){var e=new Error(msg);Object.keys(p||{}).forEach(function(k){e[k]=p[k]});return e}
function toSess(d,email){return{access_token:d.access_token,refresh_token:d.refresh_token,expires_at:Math.floor(Date.now()/1000)+(d.expires_in||3600),email:String(d.user&&d.user.email||email||"").toLowerCase()}}
function authPost(grant,body){
 return fetch(SB_URL+"/auth/v1/token?grant_type="+grant,{method:"POST",headers:{apikey:SB_KEY,"Content-Type":"application/json"},body:JSON.stringify(body)})
  .catch(function(){throw mkErr("인터넷 연결을 확인하세요",{net:true})});
}
function login(email,pw){
 return authPost("password",{email:email,password:pw}).then(function(r){
  return r.json().then(function(d){
   if(!r.ok)throw mkErr(d.error_description||d.msg||"이메일 또는 비밀번호를 확인하세요",{auth:true,status:r.status});
   var s=toSess(d,email);setSess(s);return s;
  });
 });
}
var refreshing=null;
function refresh(){
 if(refreshing)return refreshing;
 var s=getSess();
 if(!s||!s.refresh_token)return Promise.reject(mkErr("로그인이 필요해요",{auth:true}));
 refreshing=authPost("refresh_token",{refresh_token:s.refresh_token}).then(function(r){
  if(!r.ok)throw mkErr("세션이 만료됐어요",{auth:r.status<500&&r.status!==429,status:r.status});
  return r.json().then(function(d){var n=toSess(d,s.email);setSess(n);return n});
 }).then(function(n){refreshing=null;return n},function(e){refreshing=null;throw e});
 return refreshing;
}
function token(force){
 var s=getSess();
 if(!s)return Promise.reject(mkErr("로그인이 필요해요",{auth:true}));
 if(!force&&s.expires_at&&Date.now()/1000<s.expires_at-60)return Promise.resolve(s.access_token);
 return refresh().then(function(n){return n.access_token});
}
function logout(){
 setSess(null);
 try{if(typeof caches!=="undefined")caches.delete("fk-photos")}catch(e){}
 ["fk_cache","fk_photo_on","fk_secret","fk_me","fk_trip","fk_pick","fk_admin_sess"].forEach(function(k){try{localStorage.removeItem(k)}catch(e){}});
 try{Object.keys(localStorage).forEach(function(k){if(k.indexOf("fk_day")===0)localStorage.removeItem(k)})}catch(e){}
}
function api(path,opt,retried){
 opt=opt||{};
 return token(!!retried).then(function(tok){
  var o={method:opt.method||"GET",body:opt.body,headers:Object.assign({apikey:SB_KEY,"Content-Type":"application/json",Authorization:"Bearer "+tok},opt.headers||{})};
  return fetch(SB_URL+"/rest/v1/"+path,o).catch(function(){throw mkErr("인터넷 연결을 확인하세요",{net:true})});
 }).then(function(r){
  if(r.status===401&&!retried)return api(path,opt,true);
  if(!r.ok)return r.text().then(function(t){throw mkErr("HTTP "+r.status+(t?": "+t:""),{status:r.status,auth:r.status===401})});
  if(r.status===204)return null;
  return r.text().then(function(t){return t?JSON.parse(t):null});
 });
}
function fn(name,body){
 return token().then(function(tok){
  return fetch(SB_URL+"/functions/v1/"+name,{method:"POST",headers:{apikey:SB_KEY,"Content-Type":"application/json",Authorization:"Bearer "+tok},body:JSON.stringify(body)});
 });
}

/* 일정 고치기: 같은 변경을 두 번 적용해도 결과가 같게(다시 보내도 안전하게) 값은 모두 "바뀐 뒤의 값"으로 적는다 */
function dayPins(d){return d.items.map(function(x){return x.pin||""}).filter(Boolean)}
function markMoves(d){
 var last="";
 d.items.forEach(function(x){
  if(x.move&&(x.move.t||x.move.d)&&x.move.f===undefined)x.move.f=last;
  if(x.pin)last=x.pin;
 });
}
function moveFor(mv,prev){
 if(!mv||mv.f===undefined||mv.f===(prev||""))return mv;
 return{m:mv.m,t:"",d:""};
}
function syncRoute(s,di,before){
 var r=s.ROUTES[di],after=dayPins(s.DAYS[di]);if(!r||!r.s)return;
 var inB=r.s.filter(function(k){return before.indexOf(k)>=0});
 if(before.length===after.length&&inB.join("|")===before.join("|")){
  var n=0;r.s=r.s.map(function(k){return before.indexOf(k)>=0?after[n++]:k});
 }else r.s=r.s.filter(function(k){return before.indexOf(k)<0||after.indexOf(k)>=0});
}
function toMin(t){var m=/^(\d{1,2}):(\d{2})$/.exec(t||"");return m?+m[1]*60+ +m[2]:null}
function shiftTime(t,n){var m=toMin(t);if(m===null)return t;m=Math.min(1439,Math.max(0,m+n));return pad(Math.floor(m/60))+":"+pad(m%60)}
function applySched(s,op){
 var di=-1,j=-1;
 if(op.id)s.DAYS.forEach(function(d,i){d.items.forEach(function(x,k){if(x.id===op.id){di=i;j=k}})});
 if(op.a==="set"){
  if(j>=0)Object.keys(op.f).forEach(function(k){s.DAYS[di].items[j][k]=op.f[k]});
 }else if(op.a==="del"){
  if(j<0)return s;
  var b=dayPins(s.DAYS[di]);markMoves(s.DAYS[di]);
  s.DAYS[di].items.splice(j,1);syncRoute(s,di,b);
 }else if(op.a==="add"){
  var d=s.DAYS[op.di];if(!d||d.items.some(function(x){return x.id===op.item.id}))return s;
  var t=toMin(op.item.t),at=d.items.length;
  if(t!==null)for(var i=0;i<d.items.length;i++){var u=toMin(d.items[i].t);if(u!==null&&u>t){at=i;break}}
  markMoves(d);d.items.splice(at,0,JSON.parse(JSON.stringify(op.item)));
 }else if(op.a==="order"){
  var dd=s.DAYS[op.di];if(!dd)return s;
  var bf=dayPins(dd),by={};markMoves(dd);
  dd.items.forEach(function(x){by[x.id]=x});
  var ids=op.ids.filter(function(x){return by[x]}),n=0;
  dd.items=dd.items.map(function(x){return ids.indexOf(x.id)>=0?by[ids[n++]]:x});
  syncRoute(s,op.di,bf);
 }
 return s;
}

/* 저장 대기열: 바꾼 내용을 먼저 폰에 적어 두고 차례대로 보낸다. 인터넷이 끊기면 남겨 뒀다가 다시 보낸다 */
var Q=(function(){
 var running=null;
 function key(){var s=getSess();return s?"fk_q_"+s.email:null}
 function ops(){var k=key();if(!k)return [];try{return JSON.parse(localStorage.getItem(k)||"[]")||[]}catch(e){return []}}
 function put(a){var k=key();if(!k)return;try{if(a.length)localStorage.setItem(k,JSON.stringify(a));else localStorage.removeItem(k)}catch(e){}}
 function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
 function push(op){
  var a=ops();op.u=uid();
  if(op.k)for(var i=a.length-1;i>=0&&!a[i].bar;i--){
   if(a[i].k!==op.k)continue;
   op.b=Object.assign({},a[i].b,op.b);a.splice(i,1);break;
  }
  a.push(op);put(a);
 }
 function drop(us){put(ops().filter(function(o){return us.indexOf(o.u)<0}))}
 function send(o){return api(o.p,{method:o.m,headers:{Prefer:o.pf||"return=minimal"},body:o.b===undefined?undefined:JSON.stringify(o.b)})}
 function sendSched(list){
  var id=list[0].sched,tries=0,last=null;
  function go(){
   return api("fk_trips?select=id,schedule,updated_at&id=eq."+encodeURIComponent(id)).then(function(r){
    var row=r&&r[0];if(!row)throw mkErr("여행을 찾지 못했어요",{status:404});
    if(tries&&row.updated_at===last)throw mkErr("일정을 고칠 권한이 없어요",{status:403});
    if(++tries>5)throw mkErr("다른 분이 계속 고치고 있어요",{status:503});
    last=row.updated_at;
    var s=normalizeSchedule(row.schedule||{});list.forEach(function(o){applySched(s,o.o)});
    var by=(getSess()||{}).email||"",now=new Date().toISOString();
    return (list[0].rpc
     ?api("rpc/fk_save_schedule",{method:"POST",body:JSON.stringify({p_trip:id,p_schedule:s,p_expected:row.updated_at})})
     :api("fk_trips?id=eq."+encodeURIComponent(id)+"&updated_at=eq."+encodeURIComponent(row.updated_at),{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({schedule:s,updated_by:by,updated_at:now})})
    ).then(function(x){return x&&x.length?x[0]:go()});
   });
  }
  return go();
 }
 function keepable(e){return !e.status||e.auth||e.net||e.status===401||e.status===408||e.status===429||e.status>=500}
 function step(h){
  var a=ops();if(!a.length)return Promise.resolve();
  var o=a[0],list=[o];
  if(o.sched)for(var i=1;i<a.length&&a[i].sched===o.sched;i++)list.push(a[i]);
  var us=list.map(function(x){return x.u});
  return (o.sched?sendSched(list):send(o)).then(function(r){
   drop(us);
   if(o.ins&&r&&r[0])put(JSON.parse(JSON.stringify(ops()).split(String(o.ins)).join(String(r[0].id))));
   if(o.sched)h.sched&&h.sched(r);else h.done&&h.done(o,r);
  },function(e){
   if(keepable(e))throw e;
   drop(us);h.drop&&h.drop(o,e);
  }).then(function(){return step(h)});
 }
 function flush(h){
  if(running)return running;
  if(!ops().length)return Promise.resolve();
  var go=function(){return step(h||{})};
  running=(typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request("fk_q",{ifAvailable:true},function(l){return l?go():undefined}):go())
   .then(function(){running=null},function(e){running=null;throw e});
  return running;
 }
 return{ops:ops,size:function(){return ops().length},push:push,flush:flush,clear:function(){put([])}};
})();

function pad(n){return (n<10?"0":"")+n}
function ymdParts(s){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||"");return m?{y:+m[1],m:+m[2],d:+m[3]}:null}
function addDays(ymd,n){var p=ymdParts(ymd);if(!p)return "";var t=new Date(Date.UTC(p.y,p.m-1,p.d+n));return t.getUTCFullYear()+"-"+pad(t.getUTCMonth()+1)+"-"+pad(t.getUTCDate())}
function dayDiff(a,b){var x=ymdParts(a),y=ymdParts(b);if(!x||!y)return NaN;return Math.round((Date.UTC(y.y,y.m-1,y.d)-Date.UTC(x.y,x.m-1,x.d))/86400000)}
function dow(ymd){var p=ymdParts(ymd);return p?DOW[new Date(Date.UTC(p.y,p.m-1,p.d)).getUTCDay()]:""}
function mdLabel(ymd){var p=ymdParts(ymd);return p?p.m+"/"+p.d+" ("+dow(ymd)+")":""}
function fmtRange(a,b){var p=ymdParts(a),q=ymdParts(b);if(!p)return "";var s=p.y+"."+pad(p.m)+"."+pad(p.d)+"("+dow(a)+")";if(q)s+=" ~ "+(q.y!==p.y?q.y+".":"")+pad(q.m)+"."+pad(q.d)+"("+dow(b)+")";return s}
function nowIn(tz){
 var p={};
 new Intl.DateTimeFormat("en-GB",{timeZone:tz||"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value});
 return{ymd:p.year+"-"+p.month+"-"+p.day,min:(+p.hour)*60+(+p.minute)};
}
function nightsDays(a,b){var n=dayDiff(a,b);if(isNaN(n)||n<0)return "";return n===0?"당일":n+"박 "+(n+1)+"일"}
/* 멤버 역할: header.roles = {off:[준비물 안 챙기는 멤버 번호], plan:일정 담당 번호, money:총무 번호}. 번호는 members 순서 */
function roles(h,n){
 var r=(h&&h.roles)||{},ok=function(i){return typeof i==="number"&&i>=0&&i<n};
 var off=(Array.isArray(r.off)?r.off:[]).filter(ok);
 return{off:off.length>=n?[]:off,plan:ok(r.plan)?r.plan:-1,money:ok(r.money)?r.money:-1};
}
/* 새 여행 기본값: 복사하는 여행에 같은 이름이 있으면 그 설정, 없으면 해외는 앞의 두 명만 준비물을 챙긴다 */
function defaultRoles(country,mem,src){
 var sm=(src&&src.members)||[],sr=roles(src&&src.header,sm.length),at=function(i){return i<0?-1:mem.indexOf(sm[i])};
 var off=[];mem.forEach(function(n,i){var j=sm.indexOf(n);if(j>=0?sr.off.indexOf(j)>=0:country!=="kr"&&i>=2)off.push(i)});
 return{off:off.length>=mem.length?[]:off,plan:at(sr.plan),money:at(sr.money)};
}
/* 정산: 낸 돈에서 각자 몫을 빼고, 같은 묶음(grp 번호가 같은 사람)은 합친 뒤 보낼 돈을 정한다. 몫은 사람 수대로 */
function settle(list,grp,n){
 var bal={},who={};
 function un(i){var g=+(grp||[])[i]||0,k=g?"g"+g:"m"+i;if(!who[k]){who[k]=[];bal[k]=0}if(who[k].indexOf(i)<0)who[k].push(i);return k}
 for(var i=0;i<n;i++)un(i);
 list.forEach(function(x){
  var sh=x.share&&x.share.length?x.share:[x.payer];
  bal[un(x.payer)]+=x.amount;sh.forEach(function(j){bal[un(j)]-=x.amount/sh.length});
 });
 var ks=Object.keys(bal),out=[];
 for(var t=0;t<ks.length;t++){
  ks.sort(function(a,b){return bal[a]-bal[b]});
  var a=ks[0],b=ks[ks.length-1],v=Math.min(-bal[a],bal[b]);
  if(!(v>=0.5))break;
  out.push({from:who[a],to:who[b],v:Math.round(v)});bal[a]+=v;bal[b]-=v;
 }
 return out;
}
/* 국내 여행에는 필요 없는 기본 준비물 */
function skipDomestic(t){return /여권|입국|eSIM|로밍|변환 플러그/.test(t)}
function dayLabel(start,i){return mdLabel(addDays(start,i))}
var KNUM={"한":1,"두":2,"세":3,"네":4,"다섯":5,"여섯":6,"일곱":7,"여덟":8,"아홉":9,"열":10};
function migrateHeader(h){
 var o={};Object.keys(h||{}).forEach(function(k){o[k]=h[k]});
 if(o.badge_city===undefined&&typeof o.badge==="string")o.badge_city=o.badge.replace(/\s*(\d+박\s*\d+일|당일)\s*$/,"").trim();
 if(o.people===undefined&&typeof o.who==="string"){var m=/(\d+)\s*(명|사람)/.exec(o.who)||/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(명|사람)/.exec(o.who);if(m)o.people=KNUM[m[1]]||+m[1]}
 delete o.badge;delete o.who;
 return o;
}
function headerView(h,t){
 var x=migrateHeader(h),s=t&&t.start_date,e=t&&t.end_date,p=+x.people||0;
 return{badge:[x.badge_city||"",s&&e?nightsDays(s,e):""].filter(Boolean).join(" "),who:(s?fmtRange(s,e):"")+(p?(s?" · ":"")+p+"명":"")};
}
function tripDays(t){var n=dayDiff(t.start_date,t.end_date);return isNaN(n)?0:n+1}
/* 항공편: header.fly_out·fly_in = {no,from,dep,to,arr,nx:다음 날 도착,d:타는 날}. d 는 가는 편이면 첫날부터, 오는 편이면 마지막 날부터 센 날 수. 시간은 모두 현지 시각 */
function flight(h,k){
 var f=(h&&h["fly_"+k])||{};if(!(f.no||f.from||f.to||f.dep||f.arr))return null;
 var j=function(a,s){return a.filter(Boolean).join(s)},plus=f.nx?" (+1일)":"";
 return{no:f.no||"",dep:f.dep||"",arr:f.arr||"",nx:!!f.nx,d:+f.d||0,note:(h[k+"_note"]||""),name:k==="out"?"가는 편":"오는 편",
  way:j([f.from,f.to]," → ")||f.no||(k==="out"?"가는 비행기":"오는 비행기"),
  line:j([j([f.from,f.dep]," "),f.to||f.arr?j([f.to,f.arr]," ")+(f.arr?plus:""):""]," → ")||f.no,to:f.to||"",
  land:f.arr?f.arr+" 도착"+plus:""};
}
/* 날짜별로 보여 줄 비행기 줄. 저장된 일정과 섞지 않는다 */
function flights(h,n){
 var r=[];
 ["out","in"].forEach(function(k){
  var f=flight(h,k);if(!f||!n)return;
  var i=k==="out"?Math.min(f.d,n-1):Math.max(0,n-1-f.d),sub=function(a){return a.filter(Boolean).join(" · ")};
  r.push({k:k,day:i,t:f.dep,title:f.way,sub:sub([f.land,f.no!==f.way&&f.no,f.note])});
  if(f.nx&&f.arr&&i+1<n)r.push({k:k,day:i+1,t:f.arr,title:(f.to?f.to+" ":"")+"도착",sub:sub([f.name,f.no]),land:true});
 });
 return r;
}
/* 하루 일정 사이에 비행기 줄이 들어갈 자리(그 번호의 일정 앞). 시간이 없으면 가는 편은 맨 앞, 오는 편은 맨 뒤 */
function flightAt(f,items){
 var t=toMin(f.t);if(t===null)return f.k==="out"?0:items.length;
 for(var i=0;i<items.length;i++){var u=toMin(items[i].t);if(u!==null&&u>t)return i}
 return items.length;
}
/* 처음 열 여행: 여행 중 → 가장 가까운 다음 여행 → 가장 최근에 다녀온 여행 */
function pickTrip(trips,today){
 if(!trips.length)return null;
 var cur=trips.filter(function(t){return t.start_date&&t.end_date&&t.start_date<=today&&today<=t.end_date});
 if(cur.length)return cur[0];
 var next=trips.filter(function(t){return t.start_date&&t.start_date>today}).sort(function(a,b){return a.start_date<b.start_date?-1:a.start_date>b.start_date?1:0});
 if(next.length)return next[0];
 return trips.slice().sort(function(a,b){return String(b.start_date||"").localeCompare(String(a.start_date||""))})[0];
}
/* 직접 고른 여행(pick={id,ymd})은 그날은 그대로, 다음 날부터는 여행 중인 것이 없고 아직 안 끝났을 때만 이어서 연다 */
function startTrip(trips,today,pick){
 var p=pick&&trips.filter(function(t){return t.id===pick.id})[0],d=pickTrip(trips,today);
 if(!p||pick.ymd===today)return p||d;
 return d&&d.start_date&&d.start_date<=today&&d.end_date>=today||String(p.end_date||p.start_date||"")<today?d:p;
}
/* 다녀온 곳 평가는 fk_checks 에 "rate:일정번호:값" 으로 저장한다 */
var RATES=[[3,"또 갈래요"],[2,"보통"],[1,"한 번이면 충분"]];
function rateOf(checks,id){for(var i=0;i<RATES.length;i++)if(checks["rate:"+id+":"+RATES[i][0]])return RATES[i][0];return 0}
/* 지난 일정에서 고른 곳만 담은 새 일정. 날과 시간은 그대로, 새 여행이 더 짧으면 마지막 날로 모은다 */
function pickSchedule(s,ids,n,start){
 var o=emptySchedule(start,n);o.PL=s.PL;o.FOODK=s.FOODK;o.COORDS=s.COORDS;
 s.DAYS.forEach(function(d,i){
  var k=Math.min(i,n-1);
  if(s.ROUTES[i]&&i<n)o.ROUTES[i].m=s.ROUTES[i].m;
  d.items.forEach(function(x){
   if(ids.indexOf(x.id)<0)return;
   var c=JSON.parse(JSON.stringify(x));delete c.move;
   c.tags=(c.tags||[]).filter(function(t){return t.indexOf("예약 완료")!==0});
   o.DAYS[k].items.push(c);
  });
 });
 o.DAYS.forEach(function(d,i){
  d.items=d.items.map(function(x,j){var t=toMin(x.t);return{x:x,j:j,t:t===null?9999:t}}).sort(function(a,b){return a.t-b.t||a.j-b.j}).map(function(a){return a.x});
  d.items.forEach(function(x){if(x.pin&&s.PL[x.pin]&&o.ROUTES[i].s.indexOf(x.pin)<0)o.ROUTES[i].s.push(x.pin)});
 });
 return o;
}
function emptyDay(i,start){return{n:i+1,wx:"",sub:"",date:mdLabel(addDays(start,i)),title:"",items:[]}}
function emptySchedule(start,count){
 var d=[],r=[];for(var i=0;i<count;i++){d.push(emptyDay(i,start));r.push({m:"walking",s:[]})}
 return{DAYS:d,PL:{},ROUTES:r,FOODK:{},COORDS:{},v:2};
}
return{Q:Q,applySched:applySched,moveFor:moveFor,shiftTime:shiftTime,toMin:toMin,SB_URL:SB_URL,SB_KEY:SB_KEY,COUNTRY:COUNTRY,COUNTRY_ORDER:COUNTRY_ORDER,country:country,normalizeSchedule:normalizeSchedule,getSess:getSess,login:login,logout:logout,token:token,api:api,fn:fn,
 ymdParts:ymdParts,flight:flight,flights:flights,flightAt:flightAt,addDays:addDays,dayDiff:dayDiff,dow:dow,mdLabel:mdLabel,fmtRange:fmtRange,nowIn:nowIn,tripDays:tripDays,pickTrip:pickTrip,startTrip:startTrip,emptyDay:emptyDay,emptySchedule:emptySchedule,nightsDays:nightsDays,dayLabel:dayLabel,RATES:RATES,rateOf:rateOf,pickSchedule:pickSchedule,settle:settle,roles:roles,defaultRoles:defaultRoles,skipDomestic:skipDomestic,migrateHeader:migrateHeader,headerView:headerView};
})();
if(typeof module!=="undefined")module.exports=TC;
