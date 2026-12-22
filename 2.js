/* ===== 云同步 Supabase ===== */
var SB_URL='https://ptfhzijjooruotvycpgw.supabase.co';
var SB_KEY='sb_publishable_kT8IrkwiBUW84YmxKuALjA_xAHhCV3G';
var sb=supabase.createClient(SB_URL,SB_KEY);
var _ways=[];

function num(v){var n=parseFloat(v);return isNaN(n)?0:n}
function today(){var d=new Date(),m=d.getMonth()+1,x=d.getDate();return d.getFullYear()+'-'+(m<10?'0':'')+m+'-'+(x<10?'0':'')+x}

function toRow(w){return{
  legacy_id:w.id,
  cust:w.cust||'',
  cargo:w.goods||'',
  origin:w.from||'',
  destination:w.to||'',
  driver:w.driver||'',
  plate:w.car||'',
  weight:num(w.tons),
  price:num(w.price),
  fee:num(w.fee),
  paid:num(w.paid),
  total:num(w.fee),
  date:w.date||today()
}}

function fromRow(r){return{
  id:r.legacy_id||r.id,
  cust:r.cust||'',
  goods:r.cargo||'',
  from:r.origin||'',
  to:r.destination||'',
  driver:r.driver||'',
  car:r.plate||'',
  tons:num(r.weight),
  price:num(r.price),
  fee:num(r.fee),
  paid:num(r.paid),
  date:r.date||today()
}}

function syncWays(arr){
  if(!arr||!arr.length)return;
  var rows=arr.map(toRow);
  var ids=arr.map(function(w){return String(w.id)});
  sb.from('waybills').upsert(rows,{onConflict:'legacy_id'}).then(function(res){
    if(res.error){console.error('同步失败',res.error);return}
    sb.from('waybills').select('legacy_id').then(function(q){
      if(q.error||!q.data)return;
      var del=q.data.filter(function(x){return x.legacy_id!=null&&ids.indexOf(String(x.legacy_id))<0}).map(function(x){return x.legacy_id});
      if(del.length)sb.from('waybills').delete().in('legacy_id',del);
    });
  });
}

var DB={
  get:function(k,d){
    try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}
  },
  set:function(k,v){
    try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}
    if(k==='ways'){_ways=v;syncWays(v);}
  }
};

function loadWays(cb){
  sb.from('waybills').select('*').order('date',{ascending:false}).then(function(r){
    if(r.error){
      console.error('读取失败',r.error);
      if(cb)cb(false);
      return;
    }
    var rows=r.data||[];
    if(rows.length>0){
      var cloud=rows.map(fromRow).map(normWay);
      _ways=cloud;
      S.ways=cloud;
      try{localStorage.setItem('ways',JSON.stringify(cloud))}catch(e){}
    }
    if(cb)cb(true);
  }).catch(function(e){
    console.error('请求异常',e);
    if(cb)cb(false);
  });
}

var MEMF=['cust','goods','from','to','driver','car'];
var MEMN={cust:'客户',goods:'货物',from:'出发地',to:'目的地',driver:'司机',car:'车辆'};
var TAGMAP={cust:'tag-cust',goods:'tag-goods',from:'tag-from',to:'tag-to',driver:'tag-driver',car:'tag-car'};
var INPMAP={cust:'e-cust',goods:'e-goods',from:'e-from',to:'e-to',driver:'e-driver',car:'e-car'};
var INC=['运费','回扣','补贴','其他收入'];
var EXP=['过路费','油费','维修','保险','保养','过桥费','违章罚款','事故','年检','停车','平台服务','装车费','卸车费','过磅费','货损','车贷','工资','设备','医药','其他'];

function $(id){return document.getElementById(id)}
function fmt(n){n=num(n);return (Math.round(n*100)/100).toFixed(2)}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}

function normMem(m){
  m=(m&&typeof m==='object')?m:{};
  for(var i=0;i<MEMF.length;i++){if(!Array.isArray(m[MEMF[i]]))m[MEMF[i]]=[];}
  return m;
}
function normWay(w){
  w=(w&&typeof w==='object')?w:{};
  if(!w.id)w.id=Date.now()+Math.floor(Math.random()*1000);
  w.cust=w.cust||'';w.goods=w.goods||'';w.from=w.from||'';w.to=w.to||'';
  w.driver=w.driver||'';w.car=w.car||'';
  w.tons=num(w.tons);w.price=num(w.price);
  if(!w.fee&&w.tons&&w.price)w.fee=w.tons*w.price;
  w.fee=num(w.fee);w.paid=num(w.paid);
  w.date=w.date||today();
  return w;
}

var S={
  ways:(DB.get('ways',[])||[]).map(normWay),
  recs:DB.get('recs',[])||[],
  mem:normMem(DB.get('mem',{})),
  accTab:'inc',cat:'运费',amt:'0',editId:''
};
_ways=S.ways;

function go(p){
  var ps=document.querySelectorAll('.page');
  for(var i=0;i<ps.length;i++)ps[i].classList.remove('on');
  $(p).classList.add('on');
  var ns=document.querySelectorAll('.nav div');
  for(var j=0;j<ns.length;j++)ns[j].classList.toggle('on',ns[j].getAttribute('data-p')===p);
  window.scrollTo(0,0);
  if(p==='p-way')renderWay();
  if(p==='p-flow')renderFlow();
  if(p==='p-stat')renderStat();
  if(p==='p-me')renderMe();
}

function switchWayTab(t){
  $('tab-way').classList.toggle('on',t==='way');
  $('tab-mem').classList.toggle('on',t==='mem');
  $('way-form').style.display=(t==='way')?'block':'none';
  $('mem-box').style.display=(t==='mem')?'block':'none';
  if(t==='mem')renderMem();
}

function addMem(k,v){
  v=String(v==null?'':v).trim();
  if(!v)return;
  var a=S.mem[k];
  if(a.indexOf(v)<0)a.unshift(v);
  if(a.length>30)a.length=30;
}

function openEdit(id){
  S.editId=id||'';
  var w=null,i;
  if(S.editId){for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){w=S.ways[i];break}}}
  $('m-title').innerText=w?'编辑运单':'新增运单';
  $('m-del').style.display=w?'block':'none';
  $('e-cust').value=w?w.cust:'';
  $('e-goods').value=w?w.goods:'';
  $('e-from').value=w?w.from:'';
  $('e-to').value=w?w.to:'';
  $('e-driver').value=w?w.driver:'';
  $('e-car').value=w?w.car:'';
  $('e-tons').value=w&&w.tons?w.tons:'';
  $('e-price').value=w&&w.price?w.price:'';
  previewFee();
  renderTags();
  $('edit-mask').classList.add('on');
  $('edit-modal').classList.add('on');
}

function closeEdit(){
  $('edit-mask').classList.remove('on');
  $('edit-modal').classList.remove('on');
  S.editId='';
}

function previewFee(){
  var t=num($('e-tons').value),p=num($('e-price').value);
  $('e-fee').innerText='¥'+fmt(t*p);
}

function renderTags(){
  for(var k in TAGMAP){
    var box=$(TAGMAP[k]);
    if(!box)continue;
    var a=S.mem[k]||[],h='';
    for(var i=0;i<a.length;i++){
      h+='<span class="tag" onclick="fillTag(\''+k+'\','+i+')">'+esc(a[i])+'</span>';
    }
    box.innerHTML=h;
  }
}

function fillTag(k,i){
  var v=(S.mem[k]||[])[i];
  if(v==null)return;
  var el=$(INPMAP[k]);
  if(el)el.value=v;
}

function saveEdit(){
  var cust=$('e-cust').value.trim();
  if(!cust){alert('请填客户');return}
  var o={
    id:S.editId||Date.now(),
    cust:cust,
    goods:$('e-goods').value.trim(),
    from:$('e-from').value.trim(),
    to:$('e-to').value.trim(),
    driver:$('e-driver').value.trim(),
    car:$('e-car').value.trim(),
    tons:num($('e-tons').value),
    price:num($('e-price').value),
    date:today(),
    paid:0,
    driver_name:$('e-driver').value.trim(),
    vehicle_id:$('e-car').value||null,
    received_amount:0,
    status:'unpaid'
  };
  o.fee=o.tons*o.price;
  var i,old=null;
  if(S.editId){
    for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){old=S.ways[i];break}}
  }
  if(old){
    o.paid=old.paid;
    o.date=old.date;
    o.received_amount=old.received_amount||0;
    o.status=old.status||'unpaid';
  }
  if(S.editId){
    for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){S.ways[i]=o;break}}
  }else{
    S.ways.unshift(o);
  }
  addMem('cust',o.cust);addMem('goods',o.goods);addMem('from',o.from);
  addMem('to',o.to);addMem('driver',o.driver);addMem('car',o.car);
  DB.set('ways',S.ways);DB.set('mem',S.mem);
  closeEdit();
  renderWay();
}

function delWay(){
  if(!S.editId)return;
  if(!confirm('删除这张运单？'))return;
  var arr=[],i;
  for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)!==String(S.editId))arr.push(S.ways[i])}
  S.ways=arr;
  DB.set('ways',S.ways);
  closeEdit();
  renderWay();
}

function payWay(id){
  var w=null,i;
  for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(id)){w=S.ways[i];break}}
  if(!w)return;
  var left=w.fee-w.paid;
  var s=prompt('本次收款金额（未收 '+fmt(left)+'）',left>0?String(Math.round(left*100)/100):'');
  if(s===null)return;
  var v=num(s);
  if(v<=0){alert('金额无效');return}
  w.paid=Math.round((w.paid+v)*100)/100;
  DB.set('ways',S.ways);
  renderWay();
}

function renderWay(){
  var box=$('way-list');
  if(!box)return;
  if(!S.ways.length){box.innerHTML='<div class="empty">暂无运单</div>';return}
  var h='';
  for(var i=0;i<S.ways.length;i++){
    var w=S.ways[i];
    var route=(w.from||'—')+' → '+(w.to||'—');
    var left=w.fee-w.paid;
    h+='<div style="padding:10px 0;border-bottom:1px solid var(--line)">'
      +'<div class="fl" style="border:none;padding:0">'
      +'<div class="l"><b>'+esc(w.cust||'(未填客户)')+'</b><span>'+esc(route)+' · '+w.date+'</span></div>'
      +'<div class="r g">+'+fmt(w.fee)+'</div></div>'
      +'<div class="kv" style="border:none;padding:4px 0"><span>'+fmt(w.tons)+' 吨 × '+fmt(w.price)+' 元/吨</span>'
      +'<b>已收 '+fmt(w.paid)+(left>0?'　<span class="rd">未收 '+fmt(left)+'</span>':'')+'</b></div>'
      +'<div style="display:flex;gap:8px;margin-top:6px">'
      +'<button class="btn" style="margin:0;padding:7px;font-size:13px" onclick="openEdit('+w.id+')">编辑</button>'
      +'<button class="btn btn-clear" style="margin:0;padding:7px;font-size:13px" onclick="payWay('+w.id+')">收款</button>'
      +'</div></div>';
  }
  box.innerHTML=h;
}

function renderMem(){
  var h='';
  for(var i=0;i<MEMF.length;i++){
    var k=MEMF[i],a=S.mem[k]||[];
    h+='<div style="font-weight:600;margin:12px 0 6px">'+MEMN[k]+'</div>';
    if(!a.length){h+='<div class="empty" style="padding:8px 0">暂无</div>';continue}
    for(var j=0;j<a.length;j++){
      h+='<span class="chip">'+esc(a[j])+' <em style="font-style:normal;color:var(--red)" onclick="delMem(\''+k+'\','+j+')">×</em></span>';
    }
  }
  $('mem-list').innerHTML=h;
}

function delMem(k,i){
  if(!confirm('删除这条记忆？'))return;
  S.mem[k].splice(i,1);
  DB.set('mem',S.mem);
  renderMem();
}

function accTab(t){
  S.accTab=t;
  $('ac-inc').classList.toggle('on',t==='inc');
  $('ac-exp').classList.toggle('on',t==='exp');
  S.cat=(t==='inc'?INC[0]:EXP[0]);
  renderCats();
}

function renderCats(){
  var arr=S.accTab==='inc'?INC:EXP,h='';
  for(var i=0;i<arr.length;i++){
    h+='<div class="'+(arr[i]===S.cat?'on':'')+'" onclick="pickCat(\''+arr[i]+'\')">'+arr[i]+'</div>';
  }
  $('cats').innerHTML=h;
}

function pickCat(c){S.cat=c;renderCats()}

function k(v){
  if(v==='C'){S.amt='0'}
  else if(v==='←'){S.amt=S.amt.length>1?S.amt.slice(0,-1):'0'}
  else if(v==='+'){try{S.amt=String(eval(S.amt))}catch(e){S.amt='0'}}
  else{
    if(S.amt==='0'&&v!=='.'){S.amt=(v==='00')?'0':v}
    else{S.amt+=v}
  }
  $('amt-show').innerText=S.amt;
}

function saveAcc(){
  var a=0;
  try{a=Math.abs(eval(S.amt))}catch(e){a=0}
  if(a<=0){alert('金额无效');return}
  S.recs.unshift({id:Date.now(),type:S.accTab==='inc'?'收入':'支出',cat:S.cat,amt:a,date:today()});
  DB.set('recs',S.recs);
  S.amt='0';
  $('amt-show').innerText='0.00';
  go('p-flow');
}

function renderFlow(){
  var all=[],i;
  for(i=0;i<S.ways.length;i++){
    var w=S.ways[i];
    all.push({date:w.date,txt:'运单·'+(w.cust||'未填'),type:'收入',amt:w.fee,kind:'way'});
  }
  for(i=0;i<S.recs.length;i++){
    var r=S.recs[i];
    all.push({date:r.date,txt:r.cat,type:r.type,amt:r.amt,kind:'rec',id:r.id});
  }
  all.sort(function(a,b){return a.date<b.date?1:(a.date>b.date?-1:0)});
  var box=$('flow-list');
  if(!box)return;
  if(!all.length){box.innerHTML='<div class="empty">暂无流水</div>';return}
  var h='';
  for(var m=0;m<all.length;m++){
    var x=all[m];
    h+='<div class="fl"><div class="l"><b>'+esc(x.txt)+'</b><span>'+x.date+'</span></div>'
      +'<div class="r '+(x.type==='收入'?'g':'rd')+'">'+(x.type==='收入'?'+':'-')+fmt(x.amt)
      +(x.kind==='rec'?'<small onclick="delRec('+x.id+')" style="color:var(--red)">删除</small>':'')
      +'</div></div>';
  }
  box.innerHTML=h;
}

function delRec(id){
  if(!confirm('删除这条记账？'))return;
  var arr=[],i;
  for(i=0;i<S.recs.length;i++){if(String(S.recs[i].id)!==
