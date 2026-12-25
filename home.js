/* 홈 화면: 여행 날짜에 따라 준비 · 여행 중 · 마무리로 바뀐다. index.html 의 데이터와 저장 함수를 같이 쓴다 */
var HOME=(function(){
var forced=null,last="",tt=0;
var DO_CATS=["출발 전 확인","서류·통신"];
var IC={plane:'<path d="M3 13l18-8-6 16-3-7z"/><path d="M12 14l9-9"/>',bed:'<path d="M3 18V6M3 15h18v3M21 15v-2a4 4 0 0 0-4-4h-6v6"/><circle cx="7" cy="11" r="1.6"/>'};
function ic(k){return '<span class="hic"><svg viewBox="0 0 24 24" aria-hidden="true">'+IC[k]+'</svg></span>'}
function auto(){
 if(!trip||!trip.start_date||!trip.end_date)return 0;
 var t=nowLocal().ymd;return t<trip.start_date?0:t>trip.end_date?2:1;
}
function phase(){return forced===null?auto():forced}
function dayIdx(){var i=todayIdx();return i<0?0:i}

var PAL=[["#f7c9a8","#fbe6cf","#fff4dc",310,52,"#d79a86","#8f6a78","#5f7f93","#4a4257"],["#7fc0dd","#d8eef2","#fffbe6",80,34,"#8fb6b0","#57857f","#3f86a3","#2f4a58"],["#d9623a","#f6b86a","#ffe9b0",135,62,"#a5505a","#6b3a55","#8a4b5e","#35233f"]];
var BL=[[196,62,20],[219,46,24],[246,70,16],[265,38,14],[282,56,26],[311,74,18],[332,52,22],[357,66,26]];
/* low: 홈이 아닌 화면에 쓰는 낮은 그림. 건물이 잘리지 않게 자르지 않고 줄여서 놓는다 */
function scene(p,low){
 var c=PAL[p],H=low?78:150,g=function(m,t){return low?'<g transform="matrix('+m+')">'+t+'</g>':t},land="1 0 0 .5 0 3",city=".55 0 0 .55 175.5 -2.9",toy=".6 0 0 .6 30 -8.4";
 return '<svg viewBox="0 0 390 '+H+'" aria-hidden="true"><defs><linearGradient id="hsky" x2="0" y2="1"><stop stop-color="'+c[0]+'"/><stop offset="1" stop-color="'+c[1]+'"/></linearGradient></defs><path fill="url(#hsky)" d="M0 0h390v'+H+'H0z"/><circle cx="'+(low&&c[3]>280?245:c[3])+'" cy="'+(low?c[4]*.5+3:c[4])+'" r="'+(low?12:19)+'" fill="'+c[2]+'"/>'+g(land,'<path fill="'+c[5]+'" d="M0 98C50 60 90 62 130 86s90-26 150-8 80 2 110 6v40H0z"/><path fill="'+c[6]+'" d="M0 112c40-30 90-26 130-6s60 8 90 6v20H0z"/>')+g(city,'<g fill="'+c[8]+'">'
 +BL.map(function(q){return '<path d="M'+q[0]+' '+q[1]+'h'+q[2]+'v72h-'+q[2]+'z"/>'}).join("")+'<path d="M269 38l3-24 3 24z"/></g><g fill="'+c[2]+'" opacity=".75">'
 +BL.map(function(q,i){return [0,1,2].map(function(j){return '<path d="M'+(q[0]+4+(i+j)%2*5)+' '+(q[1]+9+j*12)+'h4v5h-4z"/>'}).join("")}).join("")
 +'</g>')+g(land,'<path fill="'+c[7]+'" d="M0 118h390v32H0z"/><path stroke="'+c[1]+'" stroke-width="2" opacity=".55" stroke-linecap="round" d="M30 130h60M130 139h80M240 128h50M310 141h50"/>')
 +g(toy,p===0?'<path fill="#fff" d="M92 44l44-13c6-2 9 3 3 6l-17 7-13 16-6 1 6-14-14 4-6 7-4 1 3-9z"/>':p===1?'<path fill="#fff" d="M70 122h54l-9 12H80z"/><path fill="#c8572a" d="M95 84v34H76z"/><path fill="#fff" d="M99 78v40h22z"/>':'')+'</svg>';
}
function clock(){var m=nowLocal().min;return ("0"+Math.floor(m/60)).slice(-2)+":"+("0"+m%60).slice(-2)}
function allItems(){var r=[];DAYS.forEach(function(d,i){d.items.forEach(function(x){r.push({x:x,i:i})})});return r}

function head(){
 var home=$("home").classList.contains("on"),box=$("scene"),big=$("h-big"),p=phase();
 var k=p+(home?"":"s");
 box.hidden=!trip;big.hidden=!home||!trip;
 if(!trip)return;
 if(box.dataset.p!==k){box.dataset.p=k;box.innerHTML=scene(p,!home)}
 if(!home)return;
 var t=nowLocal().ymd,lab="",val="",i=dayIdx(),d=DAYS[i];
 if(p===0&&trip.start_date){var n=TC.dayDiff(t,trip.start_date);if(n>=0){lab="출발까지";val=n?"D-"+n:"오늘"}}
 if(p===1){lab="현지 시각";val=clock();$("h-title").textContent=(i+1)+"일차";$("h-who").textContent=(trip.start_date?TC.dayLabel(trip.start_date,i):"")+(d&&d.title?" · "+d.title:"");$("h-badge").hidden=true}
 if(p===2){$("h-title").textContent="잘 다녀왔어요";$("h-who").textContent=[trip.title,TC.nightsDays(trip.start_date,trip.end_date)].filter(Boolean).join(" · ");lab="다녀온 곳";val=allItems().filter(function(a){return checks[a.x.id]}).length+"곳"}
 big.innerHTML=val?"<small>"+lab+"</small>"+val:"";
}

function ck(k,on,label,off){return '<button type="button" class="hck" data-h="'+esc(k)+'" aria-pressed="'+!!on+'" aria-label="'+esc(label)+' 완료"'+(off?" disabled":"")+'><i></i></button>'}
function gauge(a){return '<div class="card hgs">'+a.map(function(g){return '<div><span>'+g[0]+'</span><b>'+g[1]+'<small> / '+g[2]+'</small></b><div class="hm"><i style="width:'+(g[2]?Math.round(g[1]/g[2]*100):0)+'%"></i></div></div>'}).join("")+'</div>'}
function card(t,sub,body){return '<div class="card"><h3 class="hh">'+t+(sub?'<span>'+sub+'</span>':'')+'</h3>'+body+'</div>'}
function go(k,t){return '<button type="button" class="ebtn hgo" data-h="'+k+'">'+t+'</button>'}
function empty(t){return '<div class="small" style="margin:0">'+t+'</div>'}
function mine(){return mineIdx()}
function isDo(p){return DO_CATS.indexOf(p.category)>=0}
function stay(){
 var h=trip.header||{},air=!MONEY.has("항공"),bed=!MONEY.has("숙소"),n=DAYS.length,r=function(k,a,b){return a?'<div class="hr">'+ic(k)+'<div><b>'+esc(a)+'</b>'+(b?'<small>'+esc(b)+'</small>':'')+'</div></div>':""};
 var f=function(k,name,old){
  var x=TC.flight(h,k);if(!x)return r("plane",air&&old,[name,h[k+"_note"]].filter(Boolean).join(" · "));
  var i=k==="out"?Math.min(x.d,n-1):n-1-x.d;
  return r("plane",x.line,[name,trip.start_date&&n?TC.dayLabel(trip.start_date,Math.max(0,i)):"",x.no!==x.line&&x.no,x.note].filter(Boolean).join(" · "));
 };
 var b=f("out","가는 편",h.out_flight)+r("bed",bed&&h.hotel,h.checkin?"체크인 / 아웃 "+h.checkin:"")+f("in","오는 편",h.in_flight);
 return b?card("항공 · 숙소","",b):"";
}
function flyRow(f){return '<div class="hr hfly">'+ic("plane")+'<time>'+esc(f.t)+'</time><div><b>'+esc(f.title)+'</b>'+(f.sub?'<small>'+esc(f.sub)+'</small>':'')+'</div></div>'}
/* 일정 담당에게만: 비어 있는 날과 시간이 없는 일정 */
function planCard(){
 if(role.plan<0||role.plan!==mine())return "";
 var r=[];DAYS.forEach(function(d,i){
  if(!d.items.length)r.push([i,"아직 비어 있어요"]);
  else d.items.forEach(function(x){if(TC.toMin(x.t)===null)r.push([i,x.title+" · 시간을 정해 주세요"])});
 });
 return r.length?card("일정 담당이 볼 것",r.length+"개",r.map(function(a){return '<button type="button" class="hr hday" data-h="day:'+a[0]+'"><time>'+(a[0]+1)+'일차</time><div><b>'+esc(a[1])+'</b></div></button>'}).join("")):"";
}
function todoRow(p){
 var both=p.mode==="both",on=prepDone(p,both?mine():0);
 var wait=both?prepWho().filter(function(i){return !prepDone(p,i)}).map(function(i){return members[i]}).join(", "):prepOwner(p);
 return '<div class="hr">'+ck("prep:"+p.id,on,p.title)+'<div><b>'+esc(p.title)+'</b>'+(wait?'<small>'+esc(both?wait+" 남음":wait+" 담당")+'</small>':'')+(p.memo?'<small>'+esc(p.memo)+'</small>':'')+'</div></div>';
}

function prepView(){
 var todo=prepItems.filter(isDo),done=todo.filter(isPrepDone),left=todo.filter(function(p){return done.indexOf(p)<0});
 var full=DAYS.filter(function(d){return d.items.length}).length,n=trip.start_date?TC.dayDiff(nowLocal().ymd,trip.start_date):null;
 var on=prepOn(mine()),h=gauge([["출발 전 할 일",done.length,todo.length],["준비물 전체",prepItems.filter(isPrepDone).length,prepItems.length],["일정 짠 날",full,DAYS.length]])+FARE.card()+planCard();
 var groups=DUE.map(function(g){
  var l=left.filter(function(p){return dueOf(p)===g[0]}),now=n!==null&&n<=g[0];if(!l.length)return"";
  return '<div class="hdue'+(now?" on":"")+'">'+g[1]+(now?" · 지금 할 때":n!==null?" · "+esc(TC.mdLabel(TC.addDays(trip.start_date,-g[0])))+"부터":"")+'</div>'+l.map(todoRow).join("")}).join("");
 if(on)h+=card("할 일",left.length?left.length+"개 남음":(todo.length?"모두 끝":""),
  (groups||empty(!prepReady?"불러오는 중…":todo.length?"출발 전 할 일을 모두 마쳤어요.":"출발 전 할 일이 아직 없어요. 준비물에서 분류를 '출발 전 확인'으로 추가하면 여기에 나와요."))+go("tab:prep","준비물 전체 보기"));
 h+=MONEY.bookCard();
 h+=card("일정","누르면 그날로 이동",DAYS.length?DAYS.map(function(d,i){
  var n=d.items.length,fl=TC.flights(trip.header,DAYS.length).filter(function(f){return f.day===i})[0];
  return '<button type="button" class="hr hday" data-h="day:'+i+'"><time>'+(i+1)+'일차</time><div><b>'+(d.title?esc(d.title):n?esc(d.items[0].title):fl?esc((fl.t?fl.t+" ":"")+fl.title):"아직 비어 있어요")+'</b><small>'+esc(dLabel(d))+(n?" · "+n+"곳":"")+'</small></div></button>'}).join(""):empty("날짜를 정하면 여기에 하루씩 나와요."));
 return h+MONEY.budgetCard()+stay();
}

/* 지금 = 시간이 된 일정 중 마지막 것. 이미 체크했으면 그 뒤의 안 한 일정 */
function nowNext(d,live){
 var its=d.items,m=nowLocal().min,c=-1,j;
 if(live)for(j=0;j<its.length;j++){var q=TC.toMin(its[j].t);if(q!==null&&q<=m)c=j}
 var begun=c>=0;if(c<0)c=0;
 while(c<its.length&&checks[its[c].id])c++;
 var n=c+1;while(n<its.length&&checks[its[n].id])n++;
 var t=its[c]&&TC.toMin(its[c].t);
 return{c:c<its.length?c:-1,n:n<its.length?n:-1,wait:!begun||(t!==null&&t>m)};
}
function tripView(){
 var i=dayIdx(),d=DAYS[i],fl=TC.flights(trip.header,DAYS.length).filter(function(f){return f.day===i}),flyAt=function(j){return fl.filter(function(f){return TC.flightAt(f,d.items)===j}).map(flyRow).join("")},live=todayIdx()===i,off=forced!==null&&auto()!==1;
 if(!d)return card("오늘 일정","",empty("일정이 아직 없어요."));
 var s=nowNext(d,live),c=d.items[s.c],n=d.items[s.n],h="";
 if(d.items.length){
  h+='<div class="card hnow"><h3 class="hh">'+(c?(s.wait?"다음 일정":"지금"):"오늘")+(c?'<span>'+esc(c.t)+'부터</span>':'')+'</h3>';
  if(!c)h+='<strong>오늘 일정 끝</strong>'+(DAYS[i+1]?'<p>내일: '+esc(DAYS[i+1].title||(DAYS[i+1].items[0]||{}).title||"정해 둔 일정 없음")+'</p>':'');
  else{
   h+='<strong>'+esc(c.title)+'</strong>'+(c.desc?'<p>'+esc(c.desc)+'</p>':'')+(c.pin?'<div class="hpin">지도 '+pinLinksHtml(c.pin,"열기")+'</div>':'');
   h+='<div class="hbs"><button type="button" class="ebtn" data-h="ck:'+esc(c.id)+'"'+(off?" disabled":"")+'>다 했어요</button>'+(canEdit&&n?'<button type="button" class="ebtn g" data-h="late"'+(off?" disabled":"")+'>뒤로 30분 미루기</button>':'')+'</div>';
   if(n){
    var mv=TC.moveFor(n.move,c.pin||""),est=mv&&mv.m==="walking"&&c.pin&&n.pin&&c.pin!==n.pin?walkEst(c.pin,n.pin):null;
    var how=mv&&MV_META[mv.m]?MV_META[mv.m][1]+(mv.t?" 약 "+mv.t:est?" 약 "+est.min+"분":""):"";
    h+='<div class="hnx"><div><b>그다음 '+esc(n.t)+' '+esc(n.title)+'</b>'+(how?esc(how):"")+'</div>'+(mv&&c.pin&&n.pin&&c.pin!==n.pin?legLinksHtml(c.pin,n.pin,mv.m):"")+'</div>';
   }
  }
  h+='</div>';
 }
 if(trip.start_date)h+=MONEY.bookCard(TC.addDays(trip.start_date,i));
 var ea=function(a,t){return '<button type="button" class="ebtn" data-ea="'+a+'">'+t+'</button>'};
 h+=card("오늘 일정",d.items.length?d.items.filter(function(x){return checks[x.id]}).length+" / "+d.items.length:"",(d.items.map(function(x,j){
  return flyAt(j)+'<div class="hr'+(checks[x.id]?" dn":"")+(j===s.c?" cur":"")+'">'+ck("ck:"+x.id,checks[x.id],x.title,off)+'<time>'+esc(x.t)+'</time><div><b>'+esc(x.title)+'</b>'+(x.desc?'<small>'+esc(x.desc)+'</small>':'')+'</div></div>'+(editOn&&!checks[x.id]?'<div class="hed">'+itemEditHtml(x,j,d.items.length)+'</div>':'')}).join("")+flyAt(d.items.length)||empty("오늘은 정해 둔 일정이 없어요."))
  +(editOn&&editId==="_new"?eform({t:"12:00"}):"")
  +'<div class="hbs">'+(d.items.length?go("day:"+i,"자세히 보기"):"")+(canEdit?(editOn?ea("add","일정 추가"):"")+ea("on",editOn?"고치기 끝":"고치기"):"")+'</div>');
 h+=MONEY.quickCard();
 if(trip.start_date)h+=PHOTO.card(TC.addDays(trip.start_date,i));
 if(curCountry().code!=="kr"){
  var want=["카드 돼요?","이거 주세요","계산해 주세요","화장실 어디예요?","고맙습니다"],have=[].map.call(document.querySelectorAll("#phcards .ko"),function(e){return e.textContent});
  var ok=want.filter(function(w){return have.indexOf(w)>=0});
  if(ok.length)h+=card("바로 쓰는 말","누르면 크게 보여요",'<div class="hch">'+ok.map(function(w){return '<button type="button" data-h="say:'+w+'">'+w+'</button>'}).join("")+'<button type="button" data-h="tab:phrase">전체 보기</button></div>');
 }
 var hd=trip.header||{};
 if(hd.hotel)h+=card("돌아갈 숙소","",'<div class="hr">'+ic("bed")+'<div><b>'+esc(hd.hotel)+'</b>'+(hd.checkin?'<small>체크인 / 아웃 '+esc(hd.checkin)+'</small>':'')+'</div></div>');
 return h;
}

function afterView(){
 var all=allItems(),dn=all.filter(function(a){return checks[a.x.id]}),miss=all.filter(function(a){return !checks[a.x.id]});
 var days=DAYS.filter(function(d){return d.items.some(function(x){return checks[x.id]})}).length;
 var h=gauge([["다녀온 일정",dn.length,all.length],["다닌 날",days,DAYS.length],["챙긴 준비물",prepItems.filter(isPrepDone).length,prepItems.length]]);
 h+=MONEY.afterCard()+PHOTO.card();
 h+=card("날마다 다녀온 곳","누르면 그날로 이동",DAYS.map(function(d,i){
  var l=d.items.filter(function(x){return checks[x.id]}).map(function(x){return esc(x.title)});
  return '<button type="button" class="hr hday" data-h="day:'+i+'"><time>'+(i+1)+'일차</time><div><b>'+(d.title?esc(d.title):esc(dLabel(d)))+'</b><small>'+(l.length?l.join(" · "):"체크한 일정이 없어요")+'</small></div></button>'}).join("")||empty("일정이 없어요."));
 h+=rateCard(dn);
 if(miss.length)h+=card("체크 안 한 일정",miss.length+"개",'<p class="small" style="margin:0 0 6px">다녀왔으면 눌러 주세요. 남은 곳은 못 간 곳으로 남아요.</p><details class="hdt"'+(openMiss?" open":"")+'><summary data-h="miss">목록 '+(openMiss?"접기":"펼치기")+'</summary>'+miss.map(function(a){return '<div class="hr">'+ck("ck:"+a.x.id,false,a.x.title)+'<div><b>'+esc(a.x.title)+'</b><small>'+(a.i+1)+'일차</small></div></div>'}).join("")+'</details>');
 h+=card("여행 뒤 정리","",'<p class="small" style="margin:0 0 8px">맛집 이름이나 다음에 챙길 것을 메모에 적어 두면 새 여행 때 다시 볼 수 있어요.</p><div class="hbs">'+go("tab:notes","메모 적기")+'</div>')+carryCard(all,miss);
 return h+stay();
}
var openMiss=false,openRate=null;
function rateCard(dn){
 if(!dn.length)return "";
 var ok=function(a){return TC.rateOf(checks,a.x.id)},days=DAYS.map(function(d,i){return dn.filter(function(a){return a.i===i})});
 if(openRate===null)days.some(function(l,i){if(l.length&&!l.every(ok)){openRate=i;return true}});
 return card("다녀온 곳 평가",dn.filter(ok).length+" / "+dn.length+" 평가함",days.map(function(l,i){
  return l.length?'<details class="hdt"'+(openRate===i?" open":"")+'><summary data-h="rday:'+i+'">'+(i+1)+'일차 <span>'+l.filter(ok).length+' / '+l.length+'</span></summary>'+l.map(function(a){
   return '<div class="hrt"><b>'+esc(a.x.title)+'</b><div class="hch" role="group" aria-label="'+esc(a.x.title)+' 평가">'+TC.RATES.map(function(r){return '<button type="button" data-h="rate:'+esc(a.x.id)+':'+r[0]+'" aria-pressed="'+(ok(a)===r[0])+'">'+r[1]+'</button>'}).join("")+'</div></div>'}).join("")+'</details>':""}).join(""));
}
function setRate(v){
 var i=v.lastIndexOf(":"),id=v.slice(0,i),n=+v.slice(i+1),now=TC.rateOf(checks,id);
 TC.RATES.forEach(function(r){var k="rate:"+id+":"+r[0],on=r[0]===n&&now!==n;if(!!checks[k]!==on)setCheck(k,on)});
}
function carryCard(all,miss){
 if(!me||!me.is_admin)return "";
 var g=all.filter(function(a){return TC.rateOf(checks,a.x.id)===3}).length;
 return card("다음 여행으로 넘기기","",'<p class="small" style="margin:0 0 8px">또 갈 곳 '+g+'곳, 못 간 곳 '+miss.length+'곳과 준비물 목록을 골라서 가져갈 수 있어요.</p><a class="ebtn pri hgo" href="admin.html#copy">새 여행 만들기</a>');
}

function render(){
 head();nav();
 var box=$("home");
 if(!box.classList.contains("on")||!trip){if(last){box.innerHTML="";last=""}return}
 if((editId!==null&&editId===shown&&$("ef-n"))||MONEY.typing(box))return;
 var p=phase(),a=auto(),h=(p===a?"":'<div class="tip" style="margin:0 0 10px">미리 보기예요. 실제로는 날짜에 맞춰 자동으로 바뀌어요.</div>')+[prepView,tripView,afterView][p]();
 h+='<div class="hph" role="group" aria-label="단계 보기">'+["준비","여행 중","마무리"].map(function(n,i){return '<button type="button" data-h="phase:'+i+'" aria-pressed="'+(i===p)+'">'+n+(i===a?" (현재)":"")+'</button>'}).join("")+'</div>';
 if(h===last)return;last=h;
 var f=document.activeElement,k=f&&box.contains(f)&&key(f);
 box.innerHTML=h;shown=editId;PHOTO.render();
 if(k)[].some.call(box.querySelectorAll("[data-h],[data-ea],[data-m],[data-p]"),function(e){if(key(e)===k){e.focus({preventScroll:true});return true}});
}
var shown=null;
function key(e){return e.dataset.h||e.dataset.m||e.dataset.p||(e.dataset.ea?e.dataset.ea+"|"+(e.dataset.id||""):"")}
function toast(t,undo){
 var o=$("toast");o.innerHTML="<span>"+esc(t)+"</span>";
 if(undo){var b=document.createElement("button");b.type="button";b.textContent="되돌리기";b.onclick=function(){o.hidden=true;undo()};o.appendChild(b)}
 o.hidden=false;clearTimeout(tt);tt=setTimeout(function(){o.hidden=true},6000);
}
function late(){
 var d=DAYS[dayIdx()],s=nowNext(d,true),old=d.items.slice(s.c+1).filter(function(x){return !checks[x.id]&&TC.toMin(x.t)!==null}).map(function(x){return{id:x.id,t:x.t}});
 if(!old.length)return;
 old.forEach(function(x){sched({a:"set",id:x.id,f:{t:TC.shiftTime(x.t,30)}})});renderDay();
 toast("뒤 일정 "+old.length+"개를 30분 미뤘어요",function(){old.forEach(function(x){sched({a:"set",id:x.id,f:{t:x.t}})});renderDay()});
}
function click(e){
 var q=e.target.closest("[data-ea]");if(q){if(curDay!==dayIdx())switchDay(dayIdx(),0);onEdit(q);return}
 var b=e.target.closest("[data-h]");if(!b)return;
 var i=b.dataset.h.indexOf(":"),a=i<0?b.dataset.h:b.dataset.h.slice(0,i),v=i<0?"":b.dataset.h.slice(i+1);
 if(a==="ck")setCheck(v,!checks[v]);
 else if(a==="prep"){var p=prepItems.filter(function(x){return String(x.id)===v})[0];if(p){var m=p.mode==="both"?mine():0,on=!prepDone(p,m);setPrepDone(p.id,m,on);if(isPrepDone(p))toast(p.title+" 완료",function(){setPrepDone(p.id,m,!on)})}}
 else if(a==="tab")showTab(v,true);
 else if(a==="day"){switchDay(+v,0);showTab("schedule",true)}
 else if(a==="late")late();
 else if(a==="fare"){e.preventDefault();FARE.toggle();render()}
 else if(a==="miss"){e.preventDefault();openMiss=!openMiss;render()}
 else if(a==="rday"){e.preventDefault();openRate=openRate===+v?-1:+v;render()}
 else if(a==="rate")setRate(v);
 else if(a==="phase"){forced=+v===auto()?null:+v;applyHeader();window.scrollTo(0,0)}
 else if(a==="say")[].some.call(document.querySelectorAll("#phcards .phrase"),function(x){if(x.querySelector(".ko").textContent===v){x.click();return true}});
}
/* 아래 메뉴 셋째 칸: 여행 전에는 준비물, 떠난 뒤에는 지출 */
var NAV={prep:["준비물",'<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V5h6v3M8 14l3 3 5-5"/>'],money:["지출",'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M15 15h2"/>']};
function nav(){
 var b=document.querySelectorAll("nav button")[2],k=auto()?"money":"prep";if(!trip||b.dataset.tab===k)return;
 b.dataset.tab=k;b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+NAV[k][1]+'</svg>'+NAV[k][0];
 var on=TABS.filter(function(n){return $(n).classList.contains("on")})[0],hit=document.querySelector('nav [data-tab="'+on+'"]')?on:"more";
 [].forEach.call(document.querySelectorAll("nav button"),function(x){x.setAttribute("aria-selected",x.dataset.tab===hit)});
}
return{isDo:isDo,toast:toast,nav:nav,render:render,head:head,click:click,reset:function(){forced=null;last="";openMiss=false;openRate=null}};
})();
