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
function fmt(n){n=num(n);return (Math.round(n*100)/100).toFixed(2)}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}

function normMem(m){m=(m&&typeof m==='object')?m:{};for(var i=0;i<MEMF.length;i++){if(!Array.isArray(m[MEMF[i]]))m[MEMF[i]]=[]}return m}
function normWay(w){w=(w&&typeof w==='object')?w:{};if(!w.id)w.id=Date.now()+Math.floor(Math.random()*1000);w.cust=w.cust||'';w.goods=w.goods||'';w.from=w.from||'';w.to=w.to||'';w.driver=w.driver||'';w.car=w.car||'';w.tons=num(w.tons);w.price=num(w.price);if(!w.fee&&w.tons&&w.price)w.fee=w.tons*w.price;w.paid=num(w.paid);w.fee=num(w.fee);w.date=w.date||today();if(!Array.isArray(w.imgs))w.imgs=[];return w}

var S={ways:(DB.get('ways',[])||[]).map(normWay),recs:DB.get('recs',[])||[],mem:normMem(DB.get('mem',{})),accTab:'inc',cat:'运费',amt:'0',editId:''};

function go(p){var ps=document.querySelectorAll('.page');for(var i=0;i<ps.length;i++)ps[i].classList.remove('on');$(p).classList.add('on');var ns=document.querySelectorAll('.nav div');for(var j=0;j<ns.length;j++)ns[j].classList.toggle('on',ns[j].getAttribute('data-p')==p);window.scrollTo(0,0);if(p==='p-way')renderWay();if(p==='p-flow')renderFlow();if(p==='p-stat')renderStat();if(p==='p-me')renderMe()}

function switchWayTab(t){$('tab-way').classList.toggle('on',t==='way');$('tab-mem').classList.toggle('on',t==='mem');$('way-form').style.display=(t==='way')?'block':'none';$('mem-box').style.display=(t==='mem')?'block':'none';if(t==='mem')renderMem()}

function addMem(k,v){v=String(v==null?'':v).trim();if(!v)return;var a=S.mem[k];if(a.indexOf(v)<0)a.unshift(v);if(a.length>30)a.length=30}

function openEdit(id){S.editId=id||'';var w=null,i;if(S.editId){for(i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){w=S.ways[i];break}}}('m-title').innerText=w?'编辑运单':'新增运单';$('m-del').style.display=w?'block':'none';$('e-cust').value=w?w.cust:'';$('e-goods').value=w?w.goods:'';$('e-from').value=w?w.from:'';$('e-to').value=w?w.to:'';$('e-driver').value=w?w.driver:'';$('e-car').value=w?w.car:'';$('e-tons').value=w?w.tons:'';$('e-price').value=w&&w.price?w.price:'';previewFee();renderTags();$('edit-mask').classList.add('on');$('edit-modal').classList.add('on')}

function saveWay(){var w={cust:$('e-cust').value.trim(),goods:$('e-goods').value.trim(),from:$('e-from').value.trim(),to:$('e-to').value.trim(),driver:$('e-driver').value.trim(),car:$('e-car').value.trim(),tons:num($('e-tons').value),price:num($('e-price').value)};w.fee=w.tons&&w.price?w.tons*w.price:0;w.date=today();w.imgs=[];if(S.editId){for(var i=0;i<S.ways.length;i++){if(String(S.ways[i].id)===String(S.editId)){w.id=S.ways[i].id;w.imgs=S.ways[i].imgs||[];S.ways[i]=w;break}}}else{w.id=Date.now()+Math.floor(Math.random()*1000);S.ways.unshift(w)}addMem('cust',w.cust);addMem('goods',w.goods);addMem('from',w.from);addMem('to',w.to);addMem('driver',w.driver);addMem('car',w.car);DB.set('ways',S.ways);DB.set('mem',S.mem);closeEdit();renderWay();alert('保存成功！')}

function closeEdit(){$('edit-mask').classList.remove('on');$('edit-modal').classList.remove('on');S.editId=''}

function renderWay(){var box=$('way-list');box.innerHTML='';S.ways.forEach(function(w){var div=document.createElement('div');div.className='item';div.innerHTML='<b>'+esc(w.cust)+'</b> <span>'+esc(w.from)+' → '+esc(w.to)+'</span><br>'+esc(w.goods)+' | '+w.tons+'吨 | '+w.fee+'元';div.onclick=function(){openEdit(w.id)};box.appendChild(div)})}

function renderMem(){var box=$('mem-box');box.innerHTML='';Object.keys(S.mem).forEach(function(k){var d=document.createElement('div');d.innerText=k+': '+S.mem[k].join(', ');box.appendChild(d)})}

function renderFlow(){$('flow-list').innerHTML=S.ways.slice(0,10).map(function(w){return '<div class="item">'+w.date+' '+esc(w.cust)+' '+w.fee+'元</div>'}).join('')}

function renderStat(){var total=0,paid=0;S.ways.forEach(function(w){total+=num(w.fee);paid+=num(w.paid)});$('stat-box').innerHTML='总运费: '+total+'元<br>已收: '+paid+'元<br>未收: '+(total-paid)+'元'}

function renderMe(){}

function previewFee(){var t=num($('e-tons').value);var p=num($('e-price').value);$('fee-preview').innerText=(t&&p)?'预计运费: '+(t*p)+'元':''}

function renderTags(){var k='cust';var box=$('tag-box');box.innerHTML='';(S.mem[k]||[]).forEach(function(v){var s=document.createElement('span');s.innerText=v;s.onclick=function(){$('e-'+k).value=v;previewFee()};box.appendChild(s)})}

document.addEventListener('DOMContentLoaded',function(){loadWays(renderWay)});
