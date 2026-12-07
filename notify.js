const NK = 'stockwise_notify';
const NW = {
  cfg: (() => {
    const base = {url:'', key:'', to:'', auto:false, last:{}};
    try { return Object.assign(base, JSON.parse(localStorage.getItem(NK)) || {}); }
    catch (e) { return base; }
  })(),
  busy: false
};

NW.saveCfg = () => { try { localStorage.setItem(NK, JSON.stringify(NW.cfg)); } catch (e) {} };



NW.send = async (to, subject, html) => {
  if (!NW.cfg.url) throw new Error('Paste your Apps Script Web App URL first.');
  if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(NW.cfg.url))
    throw new Error('The URL should look like https://script.google.com/macros/s/.../exec');
  if (!NW.cfg.key) throw new Error('Enter the secret key (same as KEY in your script).');


  await fetch(NW.cfg.url, {
    method: 'POST',
    mode: 'no-cors',
    headers: {'Content-Type': 'text/plain'},
    body: JSON.stringify({key: NW.cfg.key, to, subject, html})
  });
};


NW.alertHtml = items => `
<div style="font-family:Arial,sans-serif;max-width:640px">
  <h2 style="color:#0b2260;margin:0 0 6px">StockWise stock alert</h2>
  <p style="color:#555;margin:0 0 14px">${new Date().toLocaleString()}</p>
  <table style="border-collapse:collapse;width:100%;font-size:13px">
    <tr style="background:#f1f5fc;text-align:left">
      <th style="padding:8px">Product</th><th style="padding:8px">Code</th>
      <th style="padding:8px">Stock</th><th style="padding:8px">Minimum</th>
      <th style="padding:8px">Status</th>
    </tr>
    ${items.map(p => {
      const st = status(p)[0];
      const col = p.qty <= 0 ? '#ad392e' : '#986008';
      return `<tr>
        <td style="padding:8px;border-bottom:1px solid #e7ecf6">${esc(p.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #e7ecf6">${esc(p.code)}</td>
        <td style="padding:8px;border-bottom:1px solid #e7ecf6">${p.qty} ${esc(p.unit)}</td>
        <td style="padding:8px;border-bottom:1px solid #e7ecf6">${p.min}</td>
        <td style="padding:8px;border-bottom:1px solid #e7ecf6;color:${col};font-weight:bold">${st}</td>
      </tr>`;
    }).join('')}
  </table>
  <p style="color:#555;font-size:12px;margin-top:14px">Sent automatically by StockWise - Hardware Store Manager.</p>
</div>`;

const lowItems = () => S.products.filter(p => p.qty <= p.min);

NW.sendReport = async () => {
  if (!NW.cfg.to) throw new Error('Enter the Gmail address that should receive alerts.');
  const items = lowItems();
  if (!items.length) throw new Error('No low-stock items right now. Nothing to report.');

  await NW.send(NW.cfg.to,
    `StockWise: ${items.length} item(s) low or out of stock`,
    NW.alertHtml(items));

  items.forEach(p => NW.cfg.last[p.id] = status(p)[0]);
  NW.saveCfg();
  return items.length;
};

NW.check = async () => {
  if (!NW.cfg.auto || !NW.cfg.to || !NW.cfg.url || !NW.cfg.key || NW.busy) return;
  if (sessionStorage.getItem('stockwise_login') !== 'true') return;

  const fresh = [];
  S.products.forEach(p => {
    const st = status(p)[0];
    if (st === 'In stock') { delete NW.cfg.last[p.id]; return; }
    if (NW.cfg.last[p.id] !== st) fresh.push(p);
  });
  NW.saveCfg();

  if (!fresh.length) return;

  NW.busy = true;
  try {
    await NW.send(NW.cfg.to,
      `StockWise: ${fresh.length} new stock alert(s)`,
      NW.alertHtml(fresh));
    fresh.forEach(p => NW.cfg.last[p.id] = status(p)[0]);
    NW.saveCfg();
    NW.toast('Stock alert emailed to ' + NW.cfg.to);
  } catch (e) {
    NW.toast('Email alert failed: ' + e.message, true);
  }
  NW.busy = false;
};


NW.toast = (msg, bad) => {
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.cssText =
    'position:fixed;right:18px;bottom:18px;z-index:9999;max-width:340px;padding:12px 16px;' +
    'border-radius:10px;color:#fff;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.25);' +
    'background:' + (bad ? '#a53c2c' : '#0b2260');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4500);
};


V.notif = 'Notifications';
IC.notif = '✉️';

R.notif = () => `
<div class="c">
  <h3>Gmail alert settings</h3>
  <div class="f">
    <label>Apps Script Web App URL
      <input id="n1" value="${esc(NW.cfg.url)}" placeholder="https://script.google.com/macros/s/.../exec">
    </label>

    <label>Secret key (same as KEY in your script)
      <input id="n4" type="password" value="${esc(NW.cfg.key)}" placeholder="stockwise-secret-123">
    </label>

    <label>Send alerts to (Gmail address)
      <input id="n2" type="email" value="${esc(NW.cfg.to)}" placeholder="owner@gmail.com">
    </label>

    <label style="display:flex;align-items:center;gap:9px;grid-template-columns:none">
      <input id="n3" type="checkbox" style="width:auto;min-height:auto" ${NW.cfg.auto ? 'checked' : ''}>
      Automatically email me when a product becomes Low or Out of stock
    </label>

    <div class="tb">
      <button class="b" onclick="nsave()">Save settings</button>
      <button class="b s" onclick="ntest()">Send test email</button>
      <button class="b s" onclick="nreport()">Send low-stock report now (${lowItems().length})</button>
    </div>
    <p id="nmsg" class="k"></p>
  </div>
</div>

<div class="c">
  <h3>One-time setup</h3>
  <ol class="k" style="line-height:1.8;padding-left:18px;margin:0">
    <li>Go to <b>script.google.com</b> and sign in with the Gmail that will send the alerts.</li>
    <li>Create a <b>New project</b> and paste the StockWise Apps Script code.</li>
    <li>Click <b>Deploy &rarr; New deployment &rarr; Web app</b>.</li>
    <li>Set <b>Execute as: Me</b> and <b>Who has access: Anyone</b>, then deploy and authorize.</li>
    <li>Copy the <b>Web app URL</b> (ends in /exec) and paste it above, with the same secret key.</li>
  </ol>
</div>`;

const nmsg = (t, bad) => {
  const e = document.getElementById('nmsg');
  if (e) { e.textContent = t; e.style.color = bad ? '#bd3d32' : '#287345'; }
};

function nread() {
  NW.cfg.url = $('#n1').value.trim();
  NW.cfg.key = $('#n4').value.trim();
  NW.cfg.to = $('#n2').value.trim();
  NW.cfg.auto = $('#n3').checked;
  NW.saveCfg();
}

function nsave() {
  nread();
  nmsg('Settings saved.');
}

async function ntest() {
  nread();
  try {
    nmsg('Sending...');
    if (!NW.cfg.to) throw new Error('Enter the Gmail address that should receive alerts.');
    await NW.send(NW.cfg.to, 'StockWise test email',
      '<p>Your StockWise Gmail notifications are working. &#9989;</p>');
    nmsg('Request sent to ' + NW.cfg.to + '. Check your inbox (and Spam) in a few seconds.');
  } catch (e) {
    nmsg('Failed: ' + e.message, true);
  }
}

async function nreport() {
  nread();
  try {
    nmsg('Sending...');
    const n = await NW.sendReport();
    nmsg('Report with ' + n + ' item(s) sent to ' + NW.cfg.to + '.');
  } catch (e) {
    nmsg('Failed: ' + e.message, true);
  }
}



(function () {
  const baseGo = go;
  go = function (v) {
    baseGo(v);
    NW.check();
  };
  go(view);   
})();