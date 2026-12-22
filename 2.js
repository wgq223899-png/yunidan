/* =========================================================
   货运记账 2.js
   本地优先：所有数据先落手机，云端只是备份
   ========================================================= */

/* ---------- 基础工具 ---------- */
function $(id){return document.getElementById(id)}
function num(v){var n=parseFloat(v);return isNaN(n)?0:n}
function fmt(n){n=num(n);return (Math.round(n*100)/100).toFixed(2)}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function today(){var d=new Date(),m=d.getMonth()+1,x=d.getDate();return d.getFullYear()+'-'+(m<10?'0':'')+m+'-'+(x<10?'0':'')+x}
function setVal(id,v){var e=$(id);if(e)e.value=v}
function setTxt(id,v){var e=$(id);if(e)e.innerText=v}

/* ---------- 常量 ---------- */
var MEMF=['cust','goods','from','to','driver','car'];
var MEMN={cust:'客户',goods:'货物',from:'出发地',to:'目的地',driver:'司机',car:'车辆'};
var TAGMAP={cust:'tag-cust',goods:'tag-goods',from:'tag-from',to:'tag-to',driver:'tag-driver',car:'tag-car'};
var INPMAP={cust:'e-cust',goods:'e-goods',from:'e-from',to:'e-to',driver:'e-driver',car:'e-car'};
var INC=['运费','回扣','补贴','其他收入'];
var EXP=['过路费','油费','维修','保险','保养','过桥费','违章罚款','事故','年检','停车','平台服务','装车费','卸车费','过磅费','货损','车贷','工资','设备','医药','其他'];

/* ---------- 规范化 ---------- */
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
  if(!Array.isArray(w.imgs))w.imgs=[];
  return w;
}

/* ---------- 本地存储：唯一真实来源 ---------- */
function lsGet(key,def){
  try{var v=localStorage.getItem(key);return v?JSON.parse(v):def}catch(e){return def}
}
function lsSet(key,val){
  try{localStorage.setItem(key,JSON.stringify(val));return true}
  catch(e){alert('本地保存失败，手机存储可能满了');return false}
}

/* ---------- 全局状态 ---------- */
var S={
  ways:(lsGet('ways',[])||[]).map(normWay),
  recs:lsGet('recs',[])||[],
  mem:normMem(lsGet('mem',{})),
  accTab:'inc',cat:'运费',amt:'0',editId:''
};
var curImgs=[],MAXIMG=3;

/* ---------- 统一保存入口 ---------- */
function saveWays(){lsSet('ways',S.ways);cloudPush()}
function saveRecs(){lsSet('recs',S.recs)}
function saveMem(){lsSet('mem',S.mem)}

/* =========================================================
   云端（可选）：没登录就完全不联网，不影响任何操作
   ========================================================= */
var SB_URL='https://ptfhzijjooruotvycpgw.supabase.co';
var SB_KEY='sb_publishable_kT8IrkwiBUW84YmxKuALjA_xAHhCV3G';
var sb=null,UID=null,UEMAIL='';
try{
  if(window.supabase&&typeof window.supabase.createClient==='function'){
    sb=window.supabase.createClient(SB_URL,SB_KEY);
  }
}catch(e){sb=null}

function toRow(w){
  return{
    legacy_id:String(w.id),
    user_id:UID,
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
  };
}
function fromRow(r){
  var imgs=[];
  try{imgs=r.images?JSON.parse(r.images):[]}catch(e){imgs=[]}
  return{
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
    imgs:imgs
  };
}

function cloudPush(){
  if(!sb||!UID||!S.ways.length)return;
  try{
    var rows=S.ways.map(toRow);
    sb.from('waybills').upsert(rows,{onConflict:'user_id,legacy_id'})
      .then(function(r){if(r&&r.error)console.warn('云端同步失败：',r.error.message)});
  }catch(e){console.warn(e)}
}

function cloudPull(){
  if(!sb||!UID)return;
  try{
    sb.from('waybills').select('*').eq('user_id',UID).order('date',{ascending:false})
      .then(function(r){
        if(r&&r.error){console.warn('云端读取失败：',r.error.message);return}
        var rows=r.data||[];
        if(!rows.length)return;
        var map={},i;
        for(i=0;i<S.ways.length;i++)map[String(S.ways[i].id)]=S.ways[i];
        for(i=0;i<rows.length;i++){
          var w=normWay(fromRow(rows[i]));
          map[String(w.id)]=w;
        }
        var out=[];
        for(var key in map)out.push(map[key]);
        out.sort(function(a,b){return a.date<b.date?1:(a.date>b.date?-1:0)});
        S.ways=out;
        lsSet('ways',S.ways);
        renderWay();renderMe();
      });
  }catch(e){console.warn(e)}
}

/* ---------- 登录弹层 ---------- */
function showAuth(){
  if(!sb){alert('云端组件未加载，本地记账照常可用');return}
  if($('auth-mask'))return;
  var m=document.createElement('div');
  m.id='auth-mask';
  m.style.cssText='position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(255,255,255,.98);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;box-sizing:border-box';
  m.innerHTML=
    '<div style="font-size:18px;font-weight:700;margin-bottom:18px;color:#222">登录后云端备份</div>'
    +'<input id="au-email" type="email" placeholder="邮箱" style="width:100%;max-width:320px;padding:13px;margin-bottom:10px;border:1px solid #ddd;border-radius:8px;font-size:15px;box-sizing:border-box">'
    +'<input id="au-pass" type="password" placeholder="密码（至少6位）" style="width:100%;max-width:320px;padding:13px;margin-bottom:16px;border:1px solid #ddd;border-radius:8px;font-size:15px;box-sizing:border-box">'
    +'<button id="au-in" style="width:100%;max-width:320px;padding:13px;margin-bottom:10px;border:none;border-radius:8px;background:#07c160;color:#fff;font-size:16px">登 录</button>'
    +'<button id="au-up" style="width:100%;max-width:320px;padding:13px;border:none;border-radius:8px;background:#eee;color:#333;font-size:16px">注 册</button>'
    +'<div id="au-msg" style="color:#e54545;margin-top:14px;font-size:14px;min-height:20px;text-align:center"></div>'
    +'<div id="au-close" style="color:#888;margin-top:26px;font-size:14px;text-decoration:underline">关闭</div>';
  document.body.appendChild(m);

  function msg(t){setTxt('au-msg',t)}
  function val(id){var e=$(id);return e?e.value.trim():''}

  $('au-in').onclick=function(){
    var em=val('au-email'),pw=val('au-pass');
    if(!em||!pw){msg('请填写邮箱和密码');return}
    msg('登录中…');
    sb.auth.signInWithPassword({email:em,password:pw}).then(function(r){
      if(r.error){msg(r.error.message);return}
      location.reload();
    }).catch(function(){msg('网络错误')});
  };
  $('au-up').onclick=function(){
    var em=val('au-email'),pw=val('au-pass');
    if(!em||!pw){msg('请填写邮箱和密码');return}
    if(pw.length<6){msg('密码至少6位');return}
    msg('注册中…');
    sb.auth.signUp({email:em,password:pw}).then(function(r){
      if(r.error){msg(r.error.message);return}
      if(r.data&&r.data.session)location.reload();
      else msg('注册成功，请点“登录”');
    }).catch(function(){msg('网络错误')});
  };
  $('au-close').onclick=function(){if(m.parentNode)m.parentNode.removeChild(m)};
}

function doLogout(){
  if(!confirm('退出登录？本地数据保留'))return;
  if(!sb){location.reload();return}
  sb.auth.signOut().then(function(){location.reload()}).catch(function(){location.reload()});
}

/* =========================================================
   导航
   ========================================================= */
function go(p){
  var ps=document.querySelectorAll('.page');
  for(var i=0;i<ps.length;i++)ps[i].classList.remove('on');
  var t=$(p);if(t)t.classList.add('on');
  var ns=document.querySelectorAll('.nav div');
  for(var j=0;j<ns.length;j++)ns[j].classList.toggle('on',ns[j].getAttribute('data-p')===p);
  window.scrollTo(0,0);
  if(p==='p-way')renderWay();
  if(p==='p-flow')renderFlow();
  if(p==='p-stat')renderStat();
  if(p==='p-me')renderMe();
}

function switchWayTab(t){
  var a=$('tab-way'),b=$('tab-mem');
  if(a)a.classList.toggle('on',t==='way');
  if(b)b.classList.toggle('on',t==='mem');
  var f=$('way-form'),mb=$('mem-box');
  if(f)f.style.display=(t==='way')?'block':'none';
  if(mb)mb.style.display=(t==='mem')?'block':'none';
  if(t==='mem')renderMem();
}

function addMem(key,v){
  v=String(v==null?'':v).trim();
  if(!v)return;
  var a=S.mem[key];
  if(!a)return;
  if(a.indexOf(v)<0)a.unshift(v);
  if(a.length>30)a.length=30;
}

/* =========================================================
   运单
   ========================================================= */
function openEdit(id){
  S.editId=id||'';
  var w=null,i;
  if(S.editId){
    for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){w=S.ways[i];break}}
  }
  setTxt('m-title',w?'编辑运单':'新增运单');
  var del=$('m-del');if(del)del.style.display=w?'block':'none';
  setVal('e-cust',w?w.cust:'');
  setVal('e-goods',w?w.goods:'');
  setVal('e-from',w?w.from:'');
  setVal('e-to',w?w.to:'');
  setVal('e-driver',w?w.driver:'');
  setVal('e-car',w?w.car:'');
  setVal('e-tons',(w&&w.tons)?w.tons:'');
  setVal('e-price',(w&&w.price)?w.price:'');
  curImgs=(w&&Array.isArray(w.imgs))?w.imgs.slice():[];
  previewFee();
  renderTags();
  renderImgs();
  var mk=$('edit-mask'),md=$('edit-modal');
  if(mk)mk.classList.add('on');
  if(md)md.classList.add('on');
}

function closeEdit(){
  var mk=$('edit-mask'),md=$('edit-modal');
  if(mk)mk.classList.remove('on');
  if(md)md.classList.remove('on');
  S.editId='';
  curImgs=[];
}

function previewFee(){
  var t=num($('e-tons')?$('e-tons').value:''),p=num($('e-price')?$('e-price').value:'');
  setTxt('e-fee','¥'+fmt(t*p));
}

function renderTags(){
  for(var key in TAGMAP){
    var box=$(TAGMAP[key]);
    if(!box)continue;
    var a=S.mem[key]||[],h='';
    for(var i=0;i<a.length;i++){
      h+='<span class="tag" onclick="fillTag(\''+key+'\','+i+')">'+esc(a[i])+'</span>';
    }
    box.innerHTML=h;
  }
}

function fillTag(key,i){
  var v=(S.mem[key]||[])[i];
  if(v==null)return;
  var el=$(INPMAP[key]);
  if(el)el.value=v;
}

function saveEdit(){
  var cust=$('e-cust')?$('e-cust').value.trim():'';
  if(!cust){alert('请填客户');return}
  var o={
    id:S.editId||Date.now(),
    cust:cust,
    goods:$('e-goods')?$('e-goods').value.trim():'',
    from:$('e-from')?$('e-from').value.trim():'',
    to:$('e-to')?$('e-to').value.trim():'',
    driver:$('e-driver')?$('e-driver').value.trim():'',
    car:$('e-car')?$('e-car').value.trim():'',
    tons:num($('e-tons')?$('e-tons').value:''),
    price:num($('e-price')?$('e-price').value:''),
    date:today(),
    paid:0,
    imgs:curImgs.slice()
  };
  o.fee=o.tons*o.price;

  var i,old=null;
  if(S.editId){
    for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){old=S.ways[i];break}}
  }
  if(old){
    o.paid=old.paid;
    o.date=old.date;
  }

  if(S.editId){
    for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){S.ways[i]=o;break}}
  }else{
    S.ways.unshift(o);
  }

  addMem('cust',o.cust);addMem('goods',o.goods);addMem('from',o.from);
  addMem('to',o.to);addMem('driver',o.driver);addMem('car',o.car);

  saveWays();
  saveMem();
  closeEdit();
  renderWay();
}

function delWay(){
  if(!S.editId)return;
  if(!confirm('删除这张运单？'))return;
  var arr=[],i;
  for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)!==String(S.editId))arr.push(S.ways[i])}
  S.ways=arr;
  saveWays();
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
  saveWays();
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
    var n=(w.imgs||[]).length;
    var wid=JSON.stringify(String(w.id));
    h+='<div style="padding:10px 0;border-bottom:1px solid var(--line)">'
      +'<div class="fl" style="border:none;padding:0">'
      +'<div class="l"><b>'+esc(w.cust||'(未填客户)')+'</b><span>'+esc(route)+' · '+w.date+'</span></div>'
      +'<div class="r g">+'+fmt(w.fee)+(n?'<span style="font-size:12px;color:#28a745;margin-left:6px">📎'+n+'</span>':'')+'</div></div>'
      +'<div class="kv" style="border:none;padding:4px 0"><span>'+fmt(w.tons)+' 吨 × '+fmt(w.price)+' 元/吨</span>'
      +'<b>已收 '+fmt(w.paid)+(left>0?'　<span class="rd">未收 '+fmt(left)+'</span>':'')+'</b></div>'
      +'<div style="display:flex;gap:8px;margin-top:6px">'
      +'<button class="btn" style="margin:0;padding:7px;font-size:13px" onclick="openEdit('+wid+')">编辑</button>'
      +'<button class="btn btn-clear" style="margin:0;padding:7px;font-size:13px" onclick="payWay('+wid+')">收款</button>'
      +'</div></div>';
  }
  box.innerHTML=h;
}

/* =========================================================
   票据
   ========================================================= */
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
  d.onclick=function(){if(d.parentNode)d.parentNode.removeChild(d)};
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

/* =========================================================
   记忆
   ========================================================= */
function renderMem(){
  var h='';
  for(var i=0;i<MEMF.length;i++){
    var key=MEMF[i],a=S.mem[key]||[];
    h+='<div style="font-weight:600;margin:12px 0 6px">'+MEMN[key]+'</div>';
    if(!a.length){h+='<div class="empty" style="padding:8px 0">暂无</div>';continue}
    for(var j=0;j<a.length;j++){
      h+='<span class="chip">'+esc(a[j])+' <em style="font-style:normal;color:var(--red)" onclick="delMem(\''+key+'\','+j+')">×</em></span>';
    }
  }
  var ml=$('mem-list');if(ml)ml.innerHTML=h;
}
function delMem(key,i){
  if(!confirm('删除这条记忆？'))return;
  S.mem[key].splice(i,1);
  saveMem();
  renderMem();
}

/* =========================================================
   记账
   ========================================================= */
function accTab(t){
  S.accTab=t;
  var a=$('ac-inc'),b=$('ac-exp');
  if(a)a.classList.toggle('on',t==='inc');
  if(b)b.classList.toggle('on',t==='exp');
  S.cat=(t==='inc'?INC[0]:EXP[0]);
  renderCats();
}

function render
