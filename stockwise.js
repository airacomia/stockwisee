const K = 'hwstore1',
$ = s => document.querySelector(s),
M = n => '₱' + (+n || 0).toLocaleString('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;'
}[c]));

const day = t => new Date(t).toLocaleDateString('en-CA');
const DAY = 864e5;
const now = () => Date.now();

function seed() {
  let r = 7;
  const R = () => (r = (r * 9301 + 49297) % 233280) / 233280;

  const P = [
    ['CEM-001','Portland Cement 40kg','Cement',210,265,'bag',80,30,5,0],
    ['RBR-012','Rebar 12mm x 6m','Steel',310,385,'pc',40,25,4,0],
    ['PNT-020','Latex Paint White 4L','Paint',620,780,'can',18,10,3,1],
    ['TIL-060','Ceramic Tile 60x60','Tiles',95,140,'pc',200,60,6,0],
    ['NAL-004','Common Nails 4in','Hardware',70,95,'kg',9,15,4,1],
    ['PVC-050','PVC Pipe 2in x 3m','Plumbing',130,175,'pc',35,15,3,0],
    ['CBL-215','Electrical Wire 2.0mm','Electrical',1250,1560,'roll',6,8,2,0],
    ['HMR-001','Claw Hammer','Tools',150,225,'pc',0,5,1,1],
    ['SND-025','Sand','Aggregates',900,1200,'cu.m',25,10,2,0]
  ];

  const pr = P.map((p,i) => ({
    id: i+1,
    code: p[0],
    name: p[1],
    cat: p[2],
    cost: p[3],
    price: p[4],
    unit: p[5],
    qty: p[6],
    min: p[7],
    img: ''
  }));

  const sales = [];
  let id = 1;

  for (let d = 13; d >= 0; d--) {
    for (let k = 0; k < 3 + Math.floor(R()*4); k++) {
      const items = [];

      for (let j = 0; j < 1 + Math.floor(R()*3); j++) {
        const x = Math.floor(R()*P.length);
        const w = P[x][9] ? (d > 6 ? 1 : .3) : 1;

        if (R() < w * P[x][8] / 6) {
          const p = pr[x];

          items.push({
            pid: p.id,
            qty: 1 + Math.floor(R()*4),
            price: p.price
          });
        }
      }

      if (items.length) {
        const tt = items.reduce((a,i) => a+i.qty*i.price, 0);

        sales.push({
          id: id++,
          t: now()-d*DAY-R()*5e7,
          items,
          total: tt,
          paid: tt,
          change: 0
        });
      }
    }
  }

  return {
    products: pr,
    moves: [],
    sales,
    suppliers: [
      {
        id: 1,
        name: 'Mindanao Cement Trading',
        contact: 'Aling Rosa',
        phone: '0917 555 0101',
        prods: [1,4,9]
      },
      {
        id: 2,
        name: 'Metro Steel & Hardware',
        contact: 'Mr. Cruz',
        phone: '0928 555 0102',
        prods: [2,5,8]
      }
    ],
    purchases: [
      {t: now()-9*DAY,sid:1,pid:1,qty:100,cost:210}
    ],
    seq: {p:10,s:3}
  };
}

let S = (() => {
  try {
    const s = localStorage.getItem(K);
    if (s) return JSON.parse(s);
  } catch(e) {}

  return seed();
})();

const save = () => {
  try {
    localStorage.setItem(K, JSON.stringify(S));
  } catch(e) {}
};

const prod = id => S.products.find(p => p.id == id) || {
  name: '(deleted)',
  unit: '',
  code: '',
  qty: 0,
  min: 0,
  price: 0,
  cost: 0
};

const sold = (pid,from=0,to=1e15) =>
  S.sales.filter(s => s.t >= from && s.t < to)
    .reduce((a,s) => a+s.items.filter(i => i.pid == pid)
      .reduce((x,i) => x+i.qty,0),0);

const vel = pid => sold(pid,now()-14*DAY)/14;

const status = p => p.qty <= 0
  ? ['Out of stock','er']
  : p.qty <= p.min
    ? ['Low','wa']
    : ['In stock','ok'];

const tag = p => {
  const [s,c] = status(p);
  return `<span class="t ${c}">${s}</span>`;
};

function mv(pid,type,qty,note,extra) {
  const p = prod(pid);
  let d = type == 'in' ? qty : type == 'out' ? -qty : qty-p.qty;

  p.qty += d;

  S.moves.unshift({
    t: now(),
    pid,
    type,
    qty: d,
    bal: p.qty,
    note: note || ''
  });
}

function restock() {
  return S.products.map(p => ({
    p,
    v: vel(p.id),
    left: vel(p.id) > 0 ? p.qty/vel(p.id) : 99
  }))
  .filter(x => x.p.qty <= x.p.min || x.left < 7)
  .map(x => ({
    ...x,
    sug: Math.max(1,Math.ceil(x.v*14+x.p.min-x.p.qty)),
    pri: x.p.qty <= 0 || x.left < 3 ? 'High' : 'Medium'
  }))
  .sort((a,b) => (a.pri > b.pri ? -1 : 1) || b.v-a.v);
}

function bars(a) {
  const mx = Math.max(1,...a.map(x => x[1]));

  return `<div class="bars">${a.map(x => `
    <div style="height:${x[1]/mx*100}%"
      title="${esc(x[0])}: ${M(x[1])}">
      <span>${esc(x[0])}</span>
    </div>`).join('')}
  </div>`;
}

function lastDays(n) {
  return [...Array(n)].map((_,i) => {
    const d = day(now()-(n-1-i)*DAY);

    return [
      d.slice(5),
      S.sales.filter(s => day(s.t) == d)
        .reduce((a,s) => a+s.total,0)
    ];
  });
}

const nt = (rows,h) => `
<div class="w">
<table>
<tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>
${rows.join('') || `<tr><td colspan="${h.length}">Nothing to show yet.</td></tr>`}
</table>
</div>`;

const V = {
  dash: 'Dashboard',
  prod: 'Products',
  inv: 'Inventory',
  pos: 'Sales / POS',
  alert: 'Alerts & Restock',
  sup: 'Suppliers',
  ana: 'Demand Analytics',
  rep: 'Reports'
};

let view = 'dash',
fv = {q:'',c:'',s:'',o:'name'},
cart = [],
rt = 'sales-daily';

const R = {}, A = {};



(function injectNavCSS() {
  const css = `
#nav button{position:relative;display:flex;align-items:center;gap:11px;overflow:hidden;isolation:isolate;background:transparent;transition:color .25s ease,transform .2s ease}
#nav button::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:9px;background:linear-gradient(90deg,rgba(157,187,255,.30),rgba(157,187,255,.05));transform:scaleX(0);transform-origin:left;transition:transform .38s cubic-bezier(.2,.8,.2,1)}
#nav button::after{content:"";position:absolute;left:0;top:18%;height:64%;width:3px;border-radius:3px;background:#f5b835;box-shadow:0 0 10px rgba(245,184,53,.7);transform:scaleY(0);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
#nav button:hover,#nav button.on{background:transparent;color:#fff}
#nav button:hover::before,#nav button.on::before{transform:scaleX(1)}
#nav button.on::before{background:linear-gradient(90deg,rgba(157,187,255,.38),rgba(157,187,255,.10));box-shadow:inset 0 0 0 1px rgba(255,255,255,.10)}
#nav button.on::after{transform:scaleY(1)}
#nav button:active{transform:scale(.97)}
#nav .ico{display:grid;place-items:center;width:22px;font-size:15px;transition:transform .3s cubic-bezier(.3,1.6,.5,1),filter .3s ease}
#nav .lbl{transition:transform .3s ease}
#nav button:hover .ico{transform:scale(1.22) rotate(-8deg)}
#nav button:hover .lbl{transform:translateX(4px)}
#nav button.on .ico{filter:drop-shadow(0 0 6px rgba(245,184,53,.85));animation:icoPulse 2.4s ease-in-out infinite}
#nav button.on .lbl{transform:translateX(4px);font-weight:750}
#nav button.intro{animation:navIn .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*60ms)}
@keyframes navIn{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:translateX(0)}}
@keyframes icoPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
@media (prefers-reduced-motion:reduce){#nav button,#nav button::before,#nav button::after,#nav .ico,#nav .lbl{transition:none!important;animation:none!important}}
`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
})();

const IC = {
  dash: '📊', prod: '📦', inv: '🏷️', pos: '🧾',
  alert: '🔔', sup: '🚚', ana: '📈', rep: '📄'
};

let navBuilt = false;

function go(v) {
  view = v;

  const first = !navBuilt;   // stagger animation only on first load
  navBuilt = true;

  $('#nav').innerHTML =
    Object.entries(V).map(([k,n],i) => `
      <button class="${k == view ? 'on' : ''}${first ? ' intro' : ''}"
        style="--i:${i}" onclick="go('${k}')">
        <span class="ico">${IC[k]}</span>
        <span class="lbl">${n}</span>
      </button>`
    ).join('');

  $('#app').innerHTML = `<h2>${V[v]}</h2>` + R[v]();

  (A[v] || (() => {}))();
}


R.dash = () => {
  const t = S.products;
  const td = S.sales.filter(s => day(s.t) == day(now()));
  const top = [...t].sort((a,b) => sold(b.id)-sold(a.id)).slice(0,5);

  return `
  <div class="g">
    <div class="c">
      <div class="k">Total products</div>
      <div class="v">${t.length}</div>
    </div>

    <div class="c">
      <div class="k">Available stock (units)</div>
      <div class="v">${t.reduce((a,p) => a+p.qty,0).toLocaleString()}</div>
    </div>

    <div class="c">
      <div class="k">Low-stock items</div>
      <div class="v wa">${t.filter(p => p.qty <= p.min).length}</div>
    </div>

    <div class="c">
      <div class="k">Daily sales (today)</div>
      <div class="v">${M(td.reduce((a,s) => a+s.total,0))}</div>
      <div class="k">${td.length} transactions</div>
    </div>
  </div>

  <div class="g2">
    <div class="c">
      <h3>Sales, last 7 days</h3>
      ${bars(lastDays(7))}
    </div>

    <div class="c">
      <h3>Best-selling products</h3>
      ${nt(top.map(p =>
        `<tr><td>${esc(p.name)}</td><td class="r">${sold(p.id)} ${p.unit}</td></tr>`
      ),['Product','Sold'])}
    </div>
  </div>`;
};


const cats = () => [...new Set(S.products.map(p => p.cat))].sort();

R.prod = () => `
<div class="tb noprint">
  <input id="q" placeholder="Search name or code"
    oninput="fv.q=this.value;pt()" value="${esc(fv.q)}">

  <select onchange="fv.c=this.value;pt()">
    <option value="">All categories</option>
    ${cats().map(c => `<option ${fv.c==c?'selected':''}>${esc(c)}</option>`).join('')}
  </select>

  <select onchange="fv.s=this.value;pt()">
    <option value="">Any stock</option>
    <option value="in">In stock</option>
    <option value="low">Low</option>
    <option value="out">Out of stock</option>
  </select>

  <select onchange="fv.o=this.value;pt()">
    <option value="name">Sort: name</option>
    <option value="qa">Quantity: low to high</option>
    <option value="qd">Quantity: high to low</option>
    <option value="sd">Most sold</option>
  </select>

  <button class="b" onclick="pform()">Add product</button>
</div>

<div class="c" id="pt"></div>`;

A.prod = () => pt();

function pt() {
  let l = S.products.filter(p =>
    (!fv.q || (p.name+p.code).toLowerCase().includes(fv.q.toLowerCase())) &&
    (!fv.c || p.cat == fv.c) &&
    (!fv.s ||
      (fv.s == 'out' ? p.qty <= 0 :
      fv.s == 'low' ? p.qty > 0 && p.qty <= p.min :
      p.qty > p.min))
  );

  const o = {
    name: (a,b) => a.name.localeCompare(b.name),
    qa: (a,b) => a.qty-b.qty,
    qd: (a,b) => b.qty-a.qty,
    sd: (a,b) => sold(b.id)-sold(a.id)
  }[fv.o];

  l.sort(o);

  $('#pt').innerHTML = nt(l.map(p => `
    <tr>
      <td>${p.img ? `<img class="im" src="${p.img}" alt="">` : '<div class="im"></div>'}</td>
      <td>${esc(p.code)}</td>
      <td>${esc(p.name)}</td>
      <td>${esc(p.cat)}</td>
      <td class="r">${M(p.cost)}</td>
      <td class="r">${M(p.price)}</td>
      <td class="r">${p.qty} ${esc(p.unit)}</td>
      <td>${tag(p)}</td>
      <td class="r">${sold(p.id)}</td>
      <td>
        <button class="b s sm" onclick="pform(${p.id})">Edit</button>
        <button class="b d sm" onclick="pdel(${p.id})">Delete</button>
      </td>
    </tr>`),
    ['','Code','Name','Category','Cost','Price','Stock','Status','Sold','']
  );
}

let tmpImg = '';

function pform(id) {
  const p = id ? prod(id) : {
    code:'',
    name:'',
    cat:'',
    cost:'',
    price:'',
    unit:'pc',
    min:5,
    qty:0
  };

  tmpImg = p.img || '';

  openM(`
  <h3>${id ? 'Edit' : 'Add'} product</h3>

  <div class="f">
    <label>Product name
      <input id="f1" value="${esc(p.name)}">
    </label>

    <label>Product code
      <input id="f2" value="${esc(p.code)}">
    </label>

    <label>Category
      <input id="f3" list="cl" value="${esc(p.cat)}">
      <datalist id="cl">
        ${cats().map(c => `<option>${esc(c)}</option>`).join('')}
      </datalist>
    </label>

    <label>Cost price
      <input id="f4" type="number" min="0" step="0.01" value="${p.cost}">
    </label>

    <label>Selling price
      <input id="f5" type="number" min="0" step="0.01" value="${p.price}">
    </label>

    <label>Unit of measurement (pc, kg, bag, m...)
      <input id="f6" value="${esc(p.unit)}">
    </label>

    <label>Minimum stock level
      <input id="f7" type="number" min="0" value="${p.min}">
    </label>

    ${id ? '' : `<label>Opening stock
      <input id="f8" type="number" min="0" value="0">
    </label>`}

    <label>Product image
      <input type="file" accept="image/*" onchange="pimg(this)">
    </label>

    <div class="tb">
      <button class="b" onclick="psave(${id || 0})">Save product</button>
      <button class="b s" onclick="closeM()">Cancel</button>
    </div>
  </div>`);
}

function pimg(el) {
  const f = el.files[0];
  if (!f) return;

  const r = new FileReader();

  r.onload = () => {
    const i = new Image();

    i.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      c.getContext('2d').drawImage(i,0,0,96,96);
      tmpImg = c.toDataURL('image/jpeg',.7);
    };

    i.src = r.result;
  };

  r.readAsDataURL(f);
}

function psave(id) {
  const g = n => $('#f'+n).value.trim();
  const name = g(1), code = g(2);

  if (!name || !code || g(5) === '')
    return alert('Enter a product name, code and selling price.');

  if (S.products.some(p => p.code == code && p.id != id))
    return alert('That product code is already used.');

  const d = {
    name,
    code,
    cat: g(3) || 'General',
    cost: +g(4) || 0,
    price: +g(5),
    unit: g(6) || 'pc',
    min: +g(7) || 0,
    img: tmpImg
  };

  if (id) {
    Object.assign(prod(id),d);
  } else {
    const p = {id:S.seq.p++,qty:0,...d};
    S.products.push(p);

    const q = +($('#f8')?.value) || 0;
    if (q) mv(p.id,'in',q,'Opening stock');
  }

  save();
  closeM();
  go(view);
}

function pdel(id) {
  if (confirm('Delete this product? Past sales records stay.')) {
    S.products = S.products.filter(p => p.id != id);
    save();
    go('prod');
  }
}

function openM(h) {
  $('#m').innerHTML = h;
  $('#m').showModal();
}

function closeM() {
  $('#m').close();
}


const opts = sel => S.products.map(p =>
  `<option value="${p.id}" ${sel==p.id?'selected':''}>${esc(p.code)} - ${esc(p.name)} (${p.qty})</option>`
).join('');

R.inv = () => `
<div class="c" style="margin-bottom:14px">
  <h3>Record stock movement</h3>

  <div class="tb">
    <select id="i1">${opts(window.pre)}</select>

    <select id="i2" onchange="$('#i5').style.display=this.value=='in'?'':'none'">
      <option value="in">Stock In (new delivery)</option>
      <option value="out">Stock Out (reduce)</option>
      <option value="adj">Adjustment (set actual count)</option>
    </select>

    <input id="i3" type="number" min="0" placeholder="Quantity" value="${window.preq || ''}">

    <select id="i5">
      <option value="">Supplier (optional)</option>
      ${S.suppliers.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}
    </select>

    <input id="i4" placeholder="Note">

    <button class="b" onclick="irec()">Save movement</button>
  </div>
</div>

<div class="c">
  <h3>Inventory movement history</h3>

  ${nt(S.moves.slice(0,100).map(m => `
    <tr>
      <td>${new Date(m.t).toLocaleString()}</td>
      <td>${esc(prod(m.pid).name)}</td>
      <td>${m.type=='in'?'Stock In':m.type=='out'?'Stock Out':'Adjustment'}</td>
      <td class="r ${m.qty<0?'er':'ok'}">${m.qty>0?'+':''}${m.qty}</td>
      <td class="r">${m.bal}</td>
      <td>${esc(m.note)}</td>
    </tr>`),
    ['Date','Product','Type','Change','Balance','Note']
  )}
</div>`;

function irec() {
  const pid = +$('#i1').value;
  const t = $('#i2').value;
  const q = +$('#i3').value;

  if (!pid || isNaN(q) || $('#i3').value === '' || q < 0)
    return alert('Enter a valid quantity.');

  if (t == 'out' && q > prod(pid).qty)
    return alert('Not enough stock for that removal.');

  const sid = +$('#i5').value;

  mv(pid,t,q,$('#i4').value ||
    (t=='in' && sid ? 'Restock from '+S.suppliers.find(s => s.id == sid).name : ''));

  if (t == 'in' && sid) {
    S.purchases.unshift({
      t:now(),
      sid,
      pid,
      qty:q,
      cost:prod(pid).cost
    });
  }

  window.pre = window.preq = 0;
  save();
  go('inv');
}

function toStock(pid,q) {
  window.pre = pid;
  window.preq = q;
  go('inv');
}

/* SALES / POS */

R.pos = () => `
<div class="g2">
  <div class="c">
    <div class="tb">
      <input id="ps" placeholder="Search product or code" oninput="ppl()" style="flex:1">
    </div>

    <div class="pl" id="pl"></div>
  </div>

  <div class="c" id="cart"></div>
</div>`;

A.pos = () => {
  ppl();
  pc();
};

function ppl() {
  const q = ($('#ps').value || '').toLowerCase();

  $('#pl').innerHTML = S.products
    .filter(p => (p.name+p.code).toLowerCase().includes(q))
    .map(p => `
      <button ${p.qty<=0?'disabled style="opacity:.5"':''} onclick="cadd(${p.id})">
        <b>${esc(p.name)}</b><br>
        <span class="k">${esc(p.code)} | ${p.qty} ${esc(p.unit)}</span><br>
        ${M(p.price)}
      </button>`
    ).join('') || 'No products match.';
}

function cadd(id) {
  const i = cart.find(c => c.id == id);

  if (i) {
    if (i.q < prod(id).qty) i.q++;
  } else {
    cart.push({id,q:1});
  }

  pc();
}

const ctot = () => cart.reduce((a,c) => a+c.q*prod(c.id).price,0);

function pc() {
  const t = ctot();

  $('#cart').innerHTML = `
    <h3>Current sale</h3>

    ${nt(cart.map((c,i) => {
      const p = prod(c.id);

      return `<tr>
        <td>${esc(p.name)}</td>

        <td>
          <input type="number" min="1" max="${p.qty}" value="${c.q}"
            style="width:64px" onchange="cset(${i},this.value)">
        </td>

        <td class="r">${M(c.q*p.price)}</td>

        <td>
          <button class="b d sm" onclick="cart.splice(${i},1);pc()">x</button>
        </td>
      </tr>`;
    }),['Item','Qty','Amount',''])}

    <p class="v">Total ${M(t)}</p>

    <div class="tb">
      <input id="cash" type="number" min="0" step="0.01"
        placeholder="Cash received" oninput="cch()">

      <b id="chg">Change: ${M(0)}</b>
    </div>

    <button class="b" onclick="pay()" ${cart.length?'':'disabled'}>
      Complete sale and print receipt
    </button>`;
}

function cset(i,v) {
  const c = cart[i], mx = prod(c.id).qty;
  c.q = Math.max(1,Math.min(mx,+v || 1));
  pc();
}

function cch() {
  const c = +$('#cash').value-ctot();
  $('#chg').textContent = 'Change: '+M(c>0?c:0);
}

function pay() {
  const t = ctot(), cash = +$('#cash').value;

  if (cash < t)
    return alert('Cash received is less than the total.');

  const items = cart.map(c => ({
    pid:c.id,
    qty:c.q,
    price:prod(c.id).price
  }));

  const id = S.seq.s++;

  items.forEach(i => mv(i.pid,'out',i.qty,'Sale #'+id));

  const s = {
    id,
    t:now(),
    items,
    total:t,
    paid:cash,
    change:cash-t
  };

  S.sales.push(s);
  cart = [];
  save();

  openM(`
    <div class="rc">
      <h3 style="text-align:center">RECEIPT #${id}</h3>
      <p style="text-align:center">${new Date(s.t).toLocaleString()}</p>

      ${items.map(i => `
        <div>
          <span>${esc(prod(i.pid).name)} x${i.qty}</span>
          <span>${M(i.qty*i.price)}</span>
        </div>`).join('')}

      <hr>

      <div><b>TOTAL</b><b>${M(t)}</b></div>
      <div><span>Cash</span><span>${M(cash)}</span></div>
      <div><span>Change</span><span>${M(cash-t)}</span></div>

      <p style="text-align:center">Thank you!</p>
    </div>

    <div class="tb noprint">
      <button class="b" onclick="window.print()">Print</button>
      <button class="b s" onclick="closeM()">Close</button>
    </div>
  `);

  go('pos');
}

/* LOW-STOCK ALERTS AND RESTOCK */

const rtable = l => nt(l.map(x => `
<tr>
  <td>${esc(x.p.name)}</td>
  <td class="r">${x.p.qty} ${esc(x.p.unit)}</td>
  <td class="r">${x.v.toFixed(1)}/day</td>
  <td class="r">${x.left>=99?'-':Math.round(x.left)+' days'}</td>
  <td class="r"><b>${x.sug}</b></td>
  <td><span class="t ${x.pri=='High'?'er':'wa'}">${x.pri}</span></td>
  <td><button class="b sm" onclick="toStock(${x.p.id},${x.sug})">Stock in</button></td>
</tr>`),
['Product','Current stock','Sales rate','Stock lasts','Suggested order','Priority','']);

R.alert = () => {
  const o = S.products.filter(p => p.qty <= 0);
  const l = S.products.filter(p => p.qty > 0 && p.qty <= p.min);

  return `
  <div class="g2">
    <div class="c">
      <h3 class="er">Out of stock (${o.length})</h3>
      ${nt(o.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.code)}</td></tr>`),['Product','Code'])}
    </div>

    <div class="c">
      <h3 class="wa">Running low (${l.length})</h3>
      ${nt(l.map(p => `<tr><td>${esc(p.name)}</td><td class="r">${p.qty} / min ${p.min}</td></tr>`),['Product','Stock'])}
    </div>
  </div>

  <div class="c" style="margin-bottom:14px">
    <h3>Minimum stock levels</h3>

    ${nt(S.products.map(p => `
      <tr>
        <td>${esc(p.name)}</td>
        <td>${tag(p)}</td>
        <td>
          <input type="number" min="0" value="${p.min}" style="width:80px"
            onchange="prod(${p.id}).min=+this.value||0;save()">
          ${esc(p.unit)}
        </td>
      </tr>`),['Product','Status','Minimum level'])}
  </div>

  <div class="c">
    <h3>Restock recommendations (based on the last 14 days of sales)</h3>
    ${rtable(restock())}
  </div>`;
};

/* SUPPLIERS */

R.sup = () => `
<div class="tb">
  <button class="b" onclick="sform()">Add supplier</button>
</div>

<div class="g2">
  ${S.suppliers.map(s => `
    <div class="c">
      <h3>${esc(s.name)}</h3>
      <div class="k">${esc(s.contact)} | ${esc(s.phone)}</div>
      <p>Supplies: ${s.prods.map(i => esc(prod(i).name)).join(', ') || '-'}</p>

      <button class="b s sm" onclick="sform(${s.id})">Update</button>

      <button class="b d sm"
        onclick="if(confirm('Delete supplier?')){S.suppliers=S.suppliers.filter(x=>x.id!=${s.id});save();go('sup')}">
        Delete
      </button>
    </div>`).join('')}
</div>

<div class="c">
  <h3>Purchase and restocking history</h3>

  ${nt(S.purchases.map(p => `
    <tr>
      <td>${new Date(p.t).toLocaleDateString()}</td>
      <td>${esc((S.suppliers.find(s => s.id == p.sid) || {name:'(deleted)'}).name)}</td>
      <td>${esc(prod(p.pid).name)}</td>
      <td class="r">${p.qty}</td>
      <td class="r">${M(p.qty*p.cost)}</td>
    </tr>`),['Date','Supplier','Product','Qty','Cost'])}

  <p class="k">New purchases are logged when you record Stock In with a supplier in Inventory.</p>
</div>`;

function sform(id) {
  const s = id ? S.suppliers.find(x => x.id == id) : {
    name:'',
    contact:'',
    phone:'',
    prods:[]
  };

  openM(`
  <h3>${id ? 'Update' : 'Add'} supplier</h3>

  <div class="f">
    <label>Supplier name
      <input id="s1" value="${esc(s.name)}">
    </label>

    <label>Contact person
      <input id="s2" value="${esc(s.contact)}">
    </label>

    <label>Phone or email
      <input id="s3" value="${esc(s.phone)}">
    </label>

    <label>Products supplied
      <select id="s4" multiple size="6">
        ${S.products.map(p => `
          <option value="${p.id}" ${s.prods.includes(p.id)?'selected':''}>
            ${esc(p.name)}
          </option>`).join('')}
      </select>
    </label>

    <div class="tb">
      <button class="b" onclick="ssave(${id || 0})">Save supplier</button>
      <button class="b s" onclick="closeM()">Cancel</button>
    </div>
  </div>`);
}

function ssave(id) {
  const n = $('#s1').value.trim();

  if (!n)
    return alert('Enter a supplier name.');

  const d = {
    name:n,
    contact:$('#s2').value,
    phone:$('#s3').value,
    prods:[...$('#s4').selectedOptions].map(o => +o.value)
  };

  if (id)
    Object.assign(S.suppliers.find(x => x.id == id),d);
  else
    S.suppliers.push({id:now(),...d});

  save();
  closeM();
  go('sup');
}

function anaRows() {
  const a = now()-7*DAY, b = now()-14*DAY;

  return S.products.map(p => ({
    p,
    u:sold(p.id,b),
    l:sold(p.id,a),
    pv:sold(p.id,b,a),
    t:sold(p.id,a)
  }));
}

R.ana = () => {
  const x = anaRows()
    .map(r => ({...r,tot:sold(r.p.id,now()-14*DAY)}))
    .sort((a,b) => b.tot-a.tot);

  const n = Math.ceil(x.length/3);
  const dec = x.filter(r => r.pv > 0 && r.t < r.pv*.7);

  const list = l => nt(l.map(r => `
    <tr>
      <td>${esc(r.p.name)}</td>
      <td class="r">${r.tot} ${esc(r.p.unit)}</td>
    </tr>`),['Product','Sold (14 days)']);

  return `
  <div class="g2">
    <div class="c">
      <h3 class="ok">Fast-moving (best sellers)</h3>
      ${list(x.slice(0,n))}
    </div>

    <div class="c">
      <h3 class="wa">Slow-moving</h3>
      ${list(x.slice(-n).reverse())}
    </div>
  </div>

  <div class="g2">
    <div class="c">
      <h3>Sales trend, 14 days</h3>
      ${bars(lastDays(14))}
    </div>

    <div class="c">
      <h3 class="er">Declining sales (last 7 days vs previous 7)</h3>

      ${nt(dec.map(r => `
        <tr>
          <td>${esc(r.p.name)}</td>
          <td class="r">${r.pv} to ${r.t}</td>
          <td class="r er">${Math.round((r.t-r.pv)/r.pv*100)}%</td>
        </tr>`),['Product','Units','Change'])}
    </div>
  </div>

  <div class="c">
    <h3>Demand-based restocking suggestions</h3>
    ${rtable(restock())}
  </div>`;
};

/* REPORTS */

function periodKey(t,p) {
  const d = new Date(t);

  if (p == 'monthly')
    return day(t).slice(0,7);

  if (p == 'weekly') {
    d.setDate(d.getDate()-((d.getDay()+6)%7));
    return 'Week of '+day(d);
  }

  return day(t);
}

function rep() {
  const [k,p] = rt.split('-');

  if (k == 'sales') {
    const m = {};

    S.sales.forEach(s => {
      const g = periodKey(s.t,p);
      m[g] = m[g] || [0,0];
      m[g][0]++;
      m[g][1] += s.total;
    });

    return {
      h:['Period','Transactions','Sales'],
      r:Object.entries(m).sort().reverse()
        .map(([a,b]) => [a,b[0],b[1].toFixed(2)])
    };
  }

  if (k == 'inventory') {
    return {
      h:['Code','Product','Category','Stock','Unit','Cost value','Retail value','Status'],
      r:S.products.map(p => [
        p.code,
        p.name,
        p.cat,
        p.qty,
        p.unit,
        (p.qty*p.cost).toFixed(2),
        (p.qty*p.price).toFixed(2),
        status(p)[0]
      ])
    };
  }

  if (k == 'moves') {
    return {
      h:['Date','Product','Type','Change','Balance','Note'],
      r:S.moves.map(m => [
        new Date(m.t).toLocaleString(),
        prod(m.pid).name,
        m.type,
        m.qty,
        m.bal,
        m.note
      ])
    };
  }

  if (k == 'best') {
    return {
      h:['Product','Units sold','Revenue'],
      r:[...S.products]
        .map(p => [
          p.name,
          sold(p.id),
          S.sales.reduce((a,s) =>
            a+s.items.filter(i => i.pid == p.id)
              .reduce((x,i) => x+i.qty*i.price,0),0
          ).toFixed(2)
        ])
        .sort((a,b) => b[1]-a[1])
    };
  }

  return {
    h:['Product','Stock','Minimum','Status'],
    r:S.products.filter(p => p.qty <= p.min)
      .map(p => [p.name,p.qty,p.min,status(p)[0]])
  };
}

R.rep = () => `
<div class="tb noprint">
  <select onchange="rt=this.value;go('rep')">
    ${[
      ['sales-daily','Daily sales'],
      ['sales-weekly','Weekly sales'],
      ['sales-monthly','Monthly sales'],
      ['inventory','Inventory report'],
      ['moves','Stock movement report'],
      ['best','Best-selling products'],
      ['low','Low-stock report']
    ].map(([v,n]) => `
      <option value="${v}" ${rt==v?'selected':''}>${n}</option>`
    ).join('')}
  </select>

  <button class="b" onclick="csv()">Export to Excel (CSV)</button>
  <button class="b s" onclick="window.print()">Save as PDF / Print</button>
</div>

<div class="c">
  ${(() => {
    const d = rep();

    return nt(d.r.map(r => `
      <tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>
    `),d.h);
  })()}
</div>`;

function csv() {
  const d = rep();
  const q = c => '"' + String(c).replace(/"/g,'""') + '"';
  const t = [d.h,...d.r].map(r => r.map(q).join(',')).join('\n');

  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff'+t],{type:'text/csv'}));
    a.download = rt+'.csv';
    a.click();
  } catch(e) {}

  try {
    navigator.clipboard.writeText(t);
    alert('CSV copied to clipboard. Paste it into Excel if the download did not start.');
  } catch(e) {}
}

const loginForm = $('#loginForm');
const loginPage = $('#loginPage');
const mainLayout = $('#mainLayout');

loginForm.addEventListener('submit', function(event) {
  event.preventDefault();

  const username = $('#loginUsername').value.trim();
  const password = $('#loginPassword').value;

  if (username === 'admin' && password === 'stockwise123') {
    sessionStorage.setItem('stockwise_login','true');

    $('#loginError').textContent = '';

    loginPage.classList.add('hidden');
    mainLayout.classList.remove('hidden');

  } else {
    $('#loginError').textContent =
      'Incorrect username or password. Please try again.';
  }
});

function logout() {
  sessionStorage.removeItem('stockwise_login');

  mainLayout.classList.add('hidden');
  loginPage.classList.remove('hidden');

  loginForm.reset();
  $('#loginError').textContent = '';
}

go('dash');

if (sessionStorage.getItem('stockwise_login') === 'true') {
  loginPage.classList.add('hidden');
  mainLayout.classList.remove('hidden');
} else {
  loginPage.classList.remove('hidden');
  mainLayout.classList.add('hidden');
}