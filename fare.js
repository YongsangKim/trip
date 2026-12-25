/* 항공권 가격 추이: 매일 아침 서버가 받아 둔 직항 왕복 최저가(fk_fare)를 준비 홈에 그린다 */
var fares=[];
var FARE=(function(){
function conf(){var f=trip&&trip.header&&trip.header.fare;return f&&f.from&&f.to&&trip.start_date&&trip.end_date?f:null}
function won(v){return Math.round(v).toLocaleString("ko-KR")+"원"}
function md(ymd){return TC.mdLabel(ymd)}
function n(){return +conf().n||1}
function rows(){
 return fares.filter(function(r){return r.out_date===trip.start_date&&r.in_date===trip.end_date&&+r.n===n()}).sort(function(a,b){return a.day<b.day?-1:1});
}
/* 그래프와 한 줄 안내는 마지막 기록부터 90일만. 기록과 지금까지 최저는 전체를 쓴다 */
function recent(ok){return ok.filter(function(r){return TC.dayDiff(r.day,ok[ok.length-1].day)<=90})}
/* 지금 가격이 최근 3개월 최저~최고 사이 어디쯤인지. 앞으로 오를지 내릴지는 말하지 않는다 */
function level(rc){
 if(rc.length<2)return "";
 var z=rc[rc.length-1],v=rc.map(function(r){return r.price}),lo=Math.min.apply(null,v),hi=Math.max.apply(null,v),long=TC.dayDiff(rc[0].day,z.day)>=60,p=(z.price-lo)/(hi-lo),at=long?"최근 3개월 중 ":"지금까지 기록 중 ";
 var t=hi-lo<lo*.01?(long?"최근 3개월 동안":"지금까지")+" 거의 그대로예요":z.price===lo?at+"가장 낮아요":z.price===hi?at+"가장 높아요":at+(p<1/3?"낮은 편이에요":p>2/3?"높은 편이에요":"중간쯤이에요");
 return '<div class="flv"><b>'+t+'</b>'+(hi-lo>=lo*.01&&z.price>lo?'<span>최저보다 '+won(z.price-lo)+' 비싸요</span>':'')+'</div>';
}
function pull(){
 if(!conf())return Promise.resolve();
 var id=trip.id;
 return api("fk_fare?select=*&order=day.asc&"+tq()).then(function(r){
  if(!trip||trip.id!==id)return;fares=r||[];
 }).catch(function(e){if(e&&(e.auth||e.net))throw e});
}
var W=326,H=158,L=4,R=10,T=26,B=24;
function pts(ok){
 var lo=Math.min.apply(null,ok.map(function(r){return r.price})),hi=Math.max.apply(null,ok.map(function(r){return r.price})),span=TC.dayDiff(ok[0].day,ok[ok.length-1].day)||1;
 return ok.map(function(r){return{x:+(L+R+(W-L-2*R)*TC.dayDiff(ok[0].day,r.day)/span).toFixed(1),y:+(hi===lo?(T+H-B)/2:T+(H-T-B)*(hi-r.price)/(hi-lo)).toFixed(1),r:r}});
}
function chart(ok,cut){
 if(ok.length<2)return '<div class="small" style="margin:8px 0">하루 더 모이면 그래프가 나와요.</div>';
 var p=pts(ok),z=p[p.length-1],lo=Math.min.apply(null,ok.map(function(r){return r.price})),hi=Math.max.apply(null,ok.map(function(r){return r.price}));
 var line=function(y,v,up){return '<path class="fg" d="M0 '+y+'H'+W+'"/><text x="0" y="'+(up?y-6:y+15)+'">'+v+'</text>'};
 return '<div class="fc"><div class="ftip" hidden></div><svg viewBox="0 0 '+W+' '+(H+14)+'" role="img" aria-label="'+esc(md(ok[0].day)+"부터 "+md(z.r.day)+"까지 가격 변화. 가장 쌀 때 "+won(lo)+", 가장 비쌀 때 "+won(hi))+'">'
  +(hi===lo?"":line(T,(cut?"3개월 ":"")+"최고 "+won(hi),true)+line(H-B,(cut?"3개월 ":"")+"최저 "+won(lo),false))
  +'<path class="fx" d="M0 0V0"/><path class="fl" d="M'+p.map(function(q){return q.x+" "+q.y}).join("L")+'"/><circle class="fd" cx="'+z.x+'" cy="'+z.y+'" r="5"/>'
  +'<text x="0" y="'+(H+10)+'">'+esc(md(ok[0].day))+'</text><text x="'+W+'" y="'+(H+10)+'" text-anchor="end">'+esc(md(z.r.day))+'</text></svg></div>';
}
function diff(ok){
 if(ok.length<2)return "";
 var a=ok[ok.length-2],z=ok[ok.length-1],d=z.price-a.price,w=TC.dayDiff(a.day,z.day)===1?"전날":md(a.day);
 return '<b class="fdf'+(d<0?" dn":"")+'">'+w+(d?"보다 "+won(Math.abs(d))+(d<0?" 내렸어요 ▼":" 올랐어요 ▲"):"과 같아요")+'</b>';
}
/* note 가 past 인 줄은 구글의 지난 1인 가격에 사람 수를 곱해 채운 것 */
function past(ok){
 var l=ok.filter(function(r){return r.note==="past"}),e=l[l.length-1];
 return e?'<div class="small" style="margin:0 0 8px">'+esc(md(e.day)+"까지는 구글에 남은 직항 1인 가격으로 계산했어요.")+'</div>':"";
}
/* 경유 한 편: 정해 둔 항공사에서 오가는 편 모두 대기가 짧은 조합 */
var CITY={SGN:"호찌민",HAN:"하노이",DAD:"다낭",SIN:"싱가포르",HKG:"홍콩",BKK:"방콕",DMK:"방콕",TPE:"타이베이",KUL:"쿠알라룸푸르"};
function hm(m){var h=Math.floor(m/60);return [h?h+"시간":"",m%60?m%60+"분":""].filter(Boolean).join(" ")}
function leg(name,x){return '<small>'+esc(name+" "+x.dep+" → "+x.arr+(x.nx?" (+"+x.nx+"일)":""))+'</small><small>'+esc((CITY[x.at]||x.at)+" 대기 "+hm(x.wait)+" · 총 "+hm(x.total))+'</small>'}
function via(all,z){
 if(!conf().via)return "";
 var l=all.filter(function(r){return r.via}),c=l[l.length-1],v=c&&c.via,p=l.slice(0,-1).filter(function(r){return r.via.p}).pop();
 if(!v)return "";
 if(!v.p)return '<div class="hdue">경유 한 편</div><div class="small" style="margin:4px 0 10px">'+esc(md(c.day)+": 갈아타는 시간이 짧은 편이 없어요.")+'</div>';
 var d=z.day===c.day?z.price-v.p:0,e=p?v.p-p.via.p:0;
 return '<div class="hdue">경유 한 편'+(z.day===c.day?"":" · "+esc(md(c.day)))+'</div><div class="hr"><div><b>'+esc(v.a)+'</b>'+leg("가는 편",v.out)+leg("오는 편",v.in)+'</div><strong>'+won(v.p)+'</strong></div>'
  +'<div class="small" style="margin:0 0 10px">'+[d?"직항보다 "+won(Math.abs(d))+(d>0?" 싸요":" 비싸요"):"",p?(TC.dayDiff(p.day,c.day)===1?"전날":md(p.day))+(e?"보다 "+won(Math.abs(e))+(e<0?" 내렸어요 ▼":" 올랐어요 ▲"):"과 같아요"):""].filter(Boolean).join(" · ")+'</div>';
}
function card(){
 var f=conf();if(!f)return "";
 var all=rows(),ok=all.filter(function(r){return r.price}),z=ok[ok.length-1],last=all[all.length-1],h='<div class="card" id="fare"><h3 class="hh">항공권 가격<span>직항 왕복 · '+n()+'명</span></h3>';
 h+='<div class="small" style="margin:-4px 0 8px">'+esc(f.from+" ↔ "+f.to+" · "+TC.fmtRange(trip.start_date,trip.end_date))+'</div>';
 if(!z)h+='<div class="small" style="margin:0">'+esc(last&&last.note?last.note+". 매일 아침 다시 확인해요.":"아직 기록이 없어요. 매일 아침 가격을 받아 여기에 쌓아요.")+'</div>';
 else{
  var rc=recent(ok),lo=ok.reduce(function(a,r){return r.price<=a.price?r:a});
  h+='<div class="mbig">'+won(z.price)+(n()>1?' <small style="white-space:nowrap">1인 '+won(z.price/n())+'</small>':'')+'</div>'+diff(ok)
   +'<div class="small" style="margin:2px 0 0">'+esc(md(z.day)+" 확인"+(ok.length>1?" · 지금까지 최저 "+won(lo.price)+" · "+md(lo.day):""))+'</div>'
   +(last!==z&&last.note?'<div class="small" style="margin:2px 0 0">'+esc(md(last.day)+": "+last.note)+'</div>':'')+level(rc)+chart(rc,rc.length<ok.length)+past(rc);
  if((z.offers||[]).length)h+=z.offers.slice(0,4).map(function(o){return '<div class="hr"><div><b>'+esc(o.a||"항공사")+'</b><small>가는 편 '+esc([o.no,o.dep&&o.arr?o.dep+" → "+o.arr:""].filter(Boolean).join(" · "))+'</small></div><strong>'+won(o.p)+'</strong></div>'}).join("");
  h+=via(all,z);
 }
 var q="Flights from "+f.from+" to "+f.to+" on "+trip.start_date+" through "+trip.end_date+" nonstop "+n()+" adults";
 return h+'<a class="ebtn hgo" href="https://www.google.com/travel/flights?hl=ko&curr=KRW&q='+encodeURIComponent(q)+'" target="_blank" rel="noopener">구글 항공권에서 확인</a><div class="small">실제 결제 가격과 다를 수 있어요. 예약 전에 다시 확인하세요.</div></div>';
}
/* 그래프를 누르거나 문지르면 그날 가격을 보여 준다 */
function move(e){
 var c=e.target.closest&&e.target.closest("#fare .fc");if(!c||!conf())return;
 var s=c.querySelector("svg"),b=s.getBoundingClientRect(),x=(e.clientX-b.left)*W/b.width,p=pts(recent(rows().filter(function(r){return r.price})));
 var q=p.reduce(function(a,o){return Math.abs(o.x-x)<Math.abs(a.x-x)?o:a}),t=c.querySelector(".ftip");
 c.querySelector(".fx").setAttribute("d","M"+q.x+" "+T+"V"+(H-B));
 t.hidden=false;t.textContent=md(q.r.day)+" "+won(q.r.price);
 t.style.left=Math.max(0,Math.min(b.width-t.offsetWidth,q.x*b.width/W-t.offsetWidth/2))+"px";
}
function hide(e){
 var c=document.querySelector("#fare .fc");if(!c||(e.target.closest&&e.target.closest(".fc")===c&&e.type!=="pointerout"))return;
 if(e.type==="pointerout"&&(e.pointerType!=="mouse"||c.contains(e.relatedTarget)))return;
 c.querySelector(".ftip").hidden=true;c.querySelector(".fx").setAttribute("d","M0 0V0");
}
document.addEventListener("pointermove",move);document.addEventListener("pointerdown",function(e){hide(e);move(e)});document.addEventListener("pointerout",hide);
return{card:card,pull:pull,load:function(d){fares=d&&d.fares||[]}};
})();
