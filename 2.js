/* ===== 云同步 Supabase ===== */
var SB_URL='https://ptfhzijjooruotvycpgw.supabase.co';
var SB_KEY='sb_publishable_kT8IrkwiBUW84YmxKuALjA_xAHhCV3G';
var sb=supabase.createClient(SB_URL,SB_KEY);
var _ways=[];

function num(v){v=parseFloat(v);return isNaN(v)?0:v}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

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
  date:w.date||today(),
  images:(w.imgs&&w.imgs.length)?JSON.stringify(w.imgs):null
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
  date:r.date||today(),
  imgs:r.images?JSON.parse(r.images):[]
}}

function syncWays(arr){
  if(!arr||!arr.length)return;
  var rows=arr.map(toRow);
  var ids=arr.map(function(w){return w.id});
  sb.from('waybills').upsert(rows,{onConflict:'legacy_id'}).then(function(res){
    if(res.error){console.error('同步失败',res.error);return}
    sb.from('waybills').select('legacy_id').then(function(q){
      if(q.error||!q.data)return;
      var del=q.data.filter(function(x){return x.legacy_id&&ids.indexOf(x.legacy_id)<0}).map(function(x){return x.legacy_id});
      if(del.length)sb.from('waybills').delete().in('legacy_id',del);
    });
  });
}

var DB={
  get:function(k,d){
    if(k==='ways')return _ways;
    try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}
  },
  set:function(k,v){
    if(k==='ways'){_ways=v;syncWays(v);return}
    try{localStorage.setItem(k,JSON.stringify(v))}catch(e){alert('保存失败')}
  }
};

function loadWays(cb){
  sb.from('waybills').select('*').order('date',{ascending:false}).then(function(r){
    if(r.error){alert('读取失败：'+r.error.message);cb();return}
    _ways=(r.data||[]).map(fromRow);
    S.ways=_ways.map(normWay);
    cb();
  });
}

var MEMF=['cust','goods','from','to','driver','car'];
var MEMN={cust:'客户',goods:'货物',from:'出发地',to:'目的地',driver:'司机',car:'车辆'};
var TAGMAP={cust:'tag-cust',goods:'tag-goods',from:'tag-from',to:'tag-to',driver:'tag-driver',car:'tag-car'};
var INPMAP={cust:'e-cust',goods:'e-goods',from:'e-from',to:'e-to',driver:'e-driver',car:'e-car'};
var INC=['运费','回扣','补贴','其他收入'];
var EXP=['过路费','油费','维修','保险','保养','过桥费','违章罚款','事故','年检','停车','平台服务','装车费','卸车费','过磅费','货损','车贷','工资','设备','医药','其他'];

function $(id){return document.getElementById(id)}
function num(v){var n=parseFloat(v);return isNaN(n)?0:n}
function fmt(n){n=num(n);return (Math.round(n*100)/100).toFixed(2)}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function today(){var d=new Date(),m=d.getMonth()+1,x=d.getDate();return d.getFullYear()+'-'+(m<10?'0':'')+m+'-'+(x<10?'0':'')+x}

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
  if(old){o.paid=old.paid;o.date=old.date;o.received_amount=old.received_amount||0;o.status=old.status||'unpaid';}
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
  for(i=0;i<S.recs.length;i++){if(String(S.recs[i].id)!==String(id))arr.push(S.recs[i])}
  S.recs=arr;
  DB.set('recs',S.recs);
  renderFlow();
}

function renderStat(){
  var wsum=0,paid=0,inc=0,exp=0,i;
  var carMap={};
  for(i=0;i<S.ways.length;i++){
    var w=S.ways[i];
    wsum+=w.fee;paid+=w.paid;
    var cn=(w.car||'').trim()||'未填车牌';
    if(!carMap[cn])carMap[cn]={fee:0,paid:0,n:0};
    carMap[cn].fee+=w.fee;
    carMap[cn].paid+=w.paid;
    carMap[cn].n++;
  }
  for(i=0;i<S.recs.length;i++){
    if(S.recs[i].type==='收入')inc+=S.recs[i].amt;else exp+=S.recs[i].amt;
  }
  $('s-w').innerText=fmt(wsum);
  $('s-i').innerText=fmt(inc);
  $('s-e').innerText=fmt(exp);
  var net=paid+inc-exp;
  var carHtml='';
  for(var cp in carMap){
    var c=carMap[cp];
    carHtml+='<div class="kv"><span>'+esc(cp)+'（'+c.n+'笔）</span><b>总额 '+fmt(c.fee)+' / 已收 '+fmt(c.paid)+'</b></div>';
  }
  $('stat-detail').innerHTML=
    '<div class="kv"><span>运单笔数</span><b>'+S.ways.length+'</b></div>'
    +'<div class="kv"><span>运单总额</span><b>'+fmt(wsum)+'</b></div>'
    +'<div class="kv"><span>已收运费</span><b class="g">'+fmt(paid)+'</b></div>'
    +'<div class="kv"><span>未收运费</span><b class="rd">'+fmt(wsum-paid)+'</b></div>'
    +'<div class="kv"><span>记账收入</span><b class="g">'+fmt(inc)+'</b></div>'
    +'<div class="kv"><span>记账支出</span><b class="rd">'+fmt(exp)+'</b></div>'
    +'<div class="kv"><span>净额（已收+记账收入−支出）</span><b class="'+(net>=0?'g':'rd')+'">'+fmt(net)+'</b></div>'
    +'<div style="font-weight:600;margin:16px 0 6px">按车牌统计</div>'
    +(carHtml||'<div class="empty" style="padding:8px 0">暂无车牌数据</div>');
}

function renderMe(){
  var n=0,i;
  for(i=0;i<MEMF.length;i++)n+=(S.mem[MEMF[i]]||[]).length;
  $('me-box').innerHTML=
    '<div class="kv"><span>运单数</span><b>'+S.ways.length+'</b></div>'
    +'<div class="kv"><span>记账数</span><b>'+S.recs.length+'</b></div>'
    +'<div class="kv"><span>记忆条数</span><b>'+n+'</b></div>';
}

function exportData(){
  var d={ways:S.ways,recs:S.recs,mem:S.mem};
  var b=new Blob([JSON.stringify(d,null,2)],{type:'application/json'});
  var a=document.createElement('a');
  a.href=URL.createObjectURL(b);
  a.download='货运数据_'+today()+'.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function importData(e){
  var f=e.target.files&&e.target.files[0];
  if(!f)return;
  var rd=new FileReader();
  rd.onload=function(){
    try{
      var d=JSON.parse(rd.result);
      if(!d||typeof d!=='object')throw new Error('bad');
      if(!confirm('导入会覆盖现有数据，确定？'))return;
      S.ways=(d.ways||[]).map(normWay);
      S.recs=d.recs||[];
      S.mem=normMem(d.mem||{});
      DB.set('ways',S.ways);DB.set('recs',S.recs);DB.set('mem',S.mem);
      renderWay();renderMe();
      alert('导入成功');
    }catch(err){alert('文件格式不对')}
  };
  rd.readAsText(f);
  e.target.value='';
}

function clearAll(){
  if(!confirm('确定清空所有数据？不可恢复'))return;
  localStorage.removeItem('ways');
  localStorage.removeItem('recs');
  localStorage.removeItem('mem');
  location.reload();
}

function initKb(){
  document.body.addEventListener('focusin',function(e){
    if(e.target.tagName==='INPUT'){
      setTimeout(function(){
        e.target.scrollIntoView({behavior:'smooth',block:'center'});
        var kh=$('kbhide');if(kh)kh.classList.add('on');
      },300);
    }
  });
  document.body.addEventListener('focusout',function(){
    setTimeout(function(){var kh=$('kbhide');if(kh)kh.classList.remove('on')},200);
  });
}

function hideKb(){
  if(document.activeElement)document.activeElement.blur();
  var kh=$('kbhide');if(kh)kh.classList.remove('on');
}

function boot(){
  renderWay();
  renderCats();
  renderFlow();
  renderMe();
  initKb();
  loadWays(function(){
    renderWay();
    renderFlow();
    renderStat();
    renderMe();
  });
}
/* ===== 票据上传 ===== */
var curImgs=[],MAXIMG=3;

function renderImgs(){
  var box=$('img-box');if(!box)return;
  var h='';
  for(var i=0;i<curImgs.length;i++){
    h+='<div style="position:relative"><img src="'+curImgs[i]+'" onclick="viewImg('+i+')">'
      +'<span onclick="delImg('+i+')" style="position:absolute;top:-6px;right:-6px;width:20px;height:20px;line-height:19px;text-align:center;border-radius:50%;background:var(--red);color:#fff;font-size:13px">×</span></div>';
  }
  if(curImgs.length<MAXIMG)h+='<div class="imgadd" onclick="pickImgClick()">＋</div>';
  box.innerHTML=h;
}
function pickImgClick(){var f=$('img-file');if(f)f.click()}
function delImg(i){curImgs.splice(i,1);renderImgs()}
function viewImg(i){
  var u=curImgs[i];if(!u)return;
  var d=document.createElement('div');
  d.style.cssText='position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.9);z-index:999;display:flex;align-items:center;justify-content:center';
  d.innerHTML='<img src="'+u+'" style="max-width:96%;max-height:92%">';
  d.onclick=function(){document.body.removeChild(d)};
  document.body.appendChild(d);
}

function pickImgs(e){
  var fs=e.target.files;
  if(!fs||!fs.length)return;
  var room=MAXIMG-curImgs.length;
  if(room<=0){alert('最多'+MAXIMG+'张');e.target.value='';return}
  var list=[],i;
  for(i=0;i<fs.length&&list.length<room;i++)list.push(fs[i]);
  e.target.value='';
  var idx=0;
  (function next(){
    if(idx>=list.length){renderImgs();return}
    shrink(list[idx++],function(u){if(u)curImgs.push(u);next()});
  })();
}

function shrink(file,cb){
  var rd=new FileReader();
  rd.onload=function(){
    var img=new Image();
    img.onload=function(){
      try{
        var mw=760,w=img.width,h=img.height;
        if(w>mw){h=Math.round(h*mw/w);w=mw}
        var c=document.createElement('canvas');
        c.width=w;c.height=h;
        c.getContext('2d').drawImage(img,0,0,w,h);
        cb(c.toDataURL('image/jpeg',0.62));
      }catch(err){cb(null)}
    };
    img.onerror=function(){cb(null)};
    img.src=rd.result;
  };
  rd.onerror=function(){cb(null)};
  rd.readAsDataURL(file);
}
var _openEdit=window.openEdit;
window.openEdit=function(id){
  _openEdit(id);
  var w=null,i;
  if(id){for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(id)){w=S.ways[i];break}}}
  curImgs=(w&&Array.isArray(w.imgs))?w.imgs.slice():[];
  renderImgs();
};

var _saveEdit=window.saveEdit;
window.saveEdit=function(){
  var cust=$('e-cust').value.trim();
  if(!cust){alert('请填客户');return}
  var editing=!!S.editId,tid=S.editId,before=S.ways.length;
  _saveEdit();
  var w=null,i;
  if(editing){
    for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(tid)){w=S.ways[i];break}}
  }else if(S.ways.length>before){w=S.ways[0]}
  if(w){w.imgs=curImgs.slice();DB.set('ways',S.ways);renderWay();}
};

var _renderWay=window.renderWay;
window.renderWay=function(){
  _renderWay();
  var box=$('way-list');if(!box)return;
  var kids=box.children;
  for(var i=0;i<S.ways.length&&i<kids.length;i++){
    var n=(S.ways[i].imgs||[]).length;
    if(!n)continue;
    var item=kids[i];
    var old=item.querySelector('.img-tag');
    if(old)old.remove();
    var moneyEl=item.querySelector('.money, [class*="money"]');
    var tagHtml='<span class="img-tag" style="color:#28a745;font-size:12px;margin-left:6px;">📎'+n+'</span>';
    if(moneyEl){
      moneyEl.insertAdjacentHTML('afterend', tagHtml);
    }else{
      item.insertAdjacentHTML('beforeend', tagHtml);
    }
  }
};
setTimeout(renderWay, 500);
