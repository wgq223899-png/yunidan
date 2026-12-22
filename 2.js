// 完整版 2.js 代码
var MEMF = ['cust','goods','from','to','driver','car','tons','price','fee','paid','date','imgs'];

function normMem(m){
  m = (m && typeof m === 'object') ? m : {};
  for(var i=0; i<MEMF.length; i++){
    if(!Array.isArray(m[MEMF[i]])) m[MEMF[i]] = [];
  }
  return m;
}

function normWay(w){
  w = (w && typeof w === 'object') ? w : {};
  if(!w.id) w.id = Date.now() + Math.floor(Math.random()*1000);
  w.cust = w.cust || '';
  w.goods = w.goods || '';
  w.from = w.from || '';
  w.to = w.to || '';
  w.driver = w.driver || '';
  w.car = w.car || '';
  w.tons = num(w.tons);
  w.price = num(w.price);
  if(!w.fee && w.tons && w.price) w.fee = w.tons * w.price;
  w.paid = num(w.paid);
  w.fee = num(w.fee);
  w.date = w.date || today();
  if(!Array.isArray(w.imgs)) w.imgs = [];
  return w;
}

var S = {
  ways: (DB.get('ways', []) || []).map(normWay),
  recs: DB.get('recs', []) || [],
  mem: normMem(DB.get('mem', {})),
  accTab: 'inc',
  cat: '运费',
  amt: '0',
  editId: ''
};

function go(p){
  var ps = document.querySelectorAll('.page');
  for(var i=0; i<ps.length; i++) ps[i].classList.remove('on');
  $(p).classList.add('on');
  var ns = document.querySelectorAll('.nav div');
  for(var j=0; j<ns.length; j++) ns[j].classList.toggle('on', ns[j].getAttribute('data-p') == p);
  window.scrollTo(0,0);
  if(p === 'p-way') renderWay();
  if(p === 'p-flow') renderFlow();
  if(p === 'p-stat') renderStat();
  if(p === 'p-me') renderMe();
}

function switchWayTab(t){
  $('tab-way').classList.toggle('on', t === 'way');
  $('tab-mem').classList.toggle('on', t === 'mem');
  $('way-form').style.display = (t === 'way') ? 'block' : 'none';
  $('mem-box').style.display = (t === 'mem') ? 'block' : 'none';
  if(t === 'mem') renderMem();
}

function addMem(k, v){
  v = String(v == null ? '' : v).trim();
  if(!v) return;
  var a = S.mem[k];
  if(a.indexOf(v) < 0) a.unshift(v);
  if(a.length > 30) a.length = 30;
}

function openEdit(id){
  S.editId = id || '';
  var w = null, i;
  if(S.editId) {
    for(i=0; i<S.ways.length; i++){
      if(String(S.ways[i].id) === String(S.editId)){
        w = S.ways[i];
        break;
      }
    }
  }
  $('m-title').innerText = w ? '编辑运单' : '新增运单';
  $('m-del').style.display = w ? 'block' : 'none';
  $('e-cust').value = w ? w.cust : '';
  $('e-goods').value = w ? w.goods : '';
  $('e-from').value = w ? w.from : '';
  $('e-to').value = w ? w.to : '';
  $('e-driver').value = w ? w.driver : '';
  $('e-car').value = w ? w.car : '';
  $('e-tons').value = w ? w.tons : '';
  $('e-price').value = w && w.price ? w.price : '';
  previewFee();
  renderTags();
  $('edit-mask').classList.add('on');
  $('edit-modal').classList.add('on');
}

function saveWay(){
  var w = {
    cust: $('e-cust').value.trim(),
    goods: $('e-goods').value.trim(),
    from: $('e-from').value.trim(),
    to: $('e-to').value.trim(),
    driver: $('e-driver').value.trim(),
    car: $('e-car').value.trim(),
    tons: num($('e-tons').value),
    price: num($('e-price').value)
  };
  w.fee = w.tons && w.price ? w.tons * w.price : 0;
  w.date = today();
  w.imgs = [];
  
  if(S.editId){
    for(var i=0; i<S.ways.length; i++){
      if(String(S.ways[i].id) === String(S.editId)){
        w.id = S.ways[i].id;
        w.imgs = S.ways[i].imgs || [];
        S.ways[i] = w;
        break;
      }
    }
  } else {
    w.id = Date.now() + Math.floor(Math.random()*1000);
    S.ways.unshift(w);
  }
  
  addMem('cust', w.cust);
  addMem('goods', w.goods);
  addMem('from', w.from);
  addMem('to', w.to);
  addMem('driver', w.driver);
  addMem('car', w.car);
  
  DB.set('ways', S.ways);
  DB.set('mem', S.mem);
  
  closeEdit();
  renderWay();
  alert('保存成功！');
}

function closeEdit(){
  $('edit-mask').classList.remove('on');
  $('edit-modal').classList.remove('on');
  S.editId = '';
}

function renderWay(){
  var box = $('way-list');
  box.innerHTML = '';
  S.ways.forEach(function(w){
    var div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = '<b>'+w.cust+'</b> <span>'+w.from+' → '+w.to+'</span><br>'+w.goods+' | '+w.tons+'吨 | '+w.fee+'元';
    div.onclick = function(){ openEdit(w.id); };
    box.appendChild(div);
  });
}

function renderMem(){
  var box = $('mem-box');
  box.innerHTML = '';
  // 简单渲染记忆列表
  Object.keys(S.mem).forEach(function(k){
    var d = document.createElement('div');
    d.innerText = k + ': ' + S.mem[k].join(', ');
    box.appendChild(d);
  });
}

function renderFlow(){
  $('flow-list').innerHTML = S.ways.slice(0, 10).map(function(w){
    return '<div class="item">'+w.date+' '+w.cust+' '+w.fee+'元</div>';
  }).join('');
}

function renderStat(){
  var total = 0, paid = 0;
  S.ways.forEach(function(w){
    total += num(w.fee);
    paid += num(w.paid);
  });
  $('stat-box').innerHTML = '总运费: '+total+'元<br>已收: '+paid+'元<br>未收: '+(total-paid)+'元';
}

function renderMe(){
  // 个人页渲染逻辑
}

function previewFee(){
  var t = num($('e-tons').value);
  var p = num($('e-price').value);
  $('fee-preview').innerText = (t && p) ? '预计运费: '+(t*p)+'元' : '';
}

function renderTags(){
  // 渲染输入提示标签
  var k = 'cust'; // 默认渲染客户标签
  var box = $('tag-box');
  box.innerHTML = '';
  (S.mem[k] || []).forEach(function(v){
    var s = document.createElement('span');
    s.innerText = v;
    s.onclick = function(){
      $('e-'+k).value = v;
      previewFee();
    };
    box.appendChild(s);
  });
}

function num(v){ return parseFloat(v) || 0; }
function today(){ return new Date().toISOString().slice(0,10); }

// 简易选择器
function $(id){ return document.getElementById(id); }

// 初始化
document.addEventListener('DOMContentLoaded', function(){
  renderWay();
});
