// public/js/app.js
// The whole frontend: API helper, router, and every page.
// Escaping with esc() before putting data into HTML prevents XSS.

const CATEGORIES = ['Electronics', 'Documents', 'Wallets & Cards', 'Keys', 'Bags', 'Clothing', 'Accessories', 'Other'];
const $ = (id) => document.getElementById(id);
const $app = $('app');

// ---------- Session (token + user kept in localStorage) ----------
const state = {
  token: localStorage.getItem('token'),
  user: JSON.parse(localStorage.getItem('user') || 'null'),
};
const isAdmin = () => state.user && ['admin', 'super_admin'].includes(state.user.role);

const setSession = ({ token, user }) => {
  state.token = token;
  state.user = user;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
};
const clearSession = () => {
  state.token = state.user = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

// ---------- Helpers ----------
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (d) => new Date(d).toLocaleDateString();
const today = () => new Date().toISOString().slice(0, 10);
const formObj = (form) => Object.fromEntries(new FormData(form));

let toastTimer;
const flash = (msg, type = 'ok') => {
  const t = $('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), 4000);
};
const showError = (e) =>
  flash(e.message + (e.errors ? ': ' + e.errors.map((x) => x.message).join('; ') : ''), 'err');

// Runs an action, shows a success or error message, returns true/false.
const act = async (fn, okMsg) => {
  try { await fn(); flash(okMsg); return true; } catch (e) { showError(e); return false; }
};

// Sends all requests to the API. Pass { body } for JSON or { form } for FormData (uploads).
async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  const res = await fetch(`/api${path}`, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 && state.token) { // expired or invalid token
      clearSession();
      location.hash = '#/login';
    }
    const err = new Error(data.message || 'Request failed');
    err.errors = data.errors;
    throw err;
  }
  return data;
}

// Redirects when the visitor is not allowed on a page. Returns false if redirected.
const guard = (adminOnly = false) => {
  if (!state.user) { location.hash = '#/login'; return false; }
  if (adminOnly && !isAdmin()) { location.hash = '#/'; return false; }
  return true;
};

// ---------- Navigation bar ----------
function renderNav() {
  const u = state.user;
  $('nav').innerHTML = u
    ? `<a href="#/items">Browse</a><a href="#/report/lost">Report Lost</a><a href="#/report/found">Report Found</a>
       <a href="#/my-reports">My Reports</a><a href="#/my-claims">My Claims</a>
       ${isAdmin() ? '<a href="#/admin">Admin</a>' : ''}
       <span class="muted">${esc(u.name)}</span><a href="#" id="logout">Logout</a>`
    : `<a href="#/items">Browse</a><a href="#/login">Login</a><a href="#/register">Register</a>`;

  if (u) {
    $('logout').onclick = (e) => {
      e.preventDefault();
      clearSession();
      location.hash = '#/login';
      router();
    };
  }
}

// ---------- Reusable pieces ----------
const itemCard = (i) => `
  <a class="item" href="#/items/${i._id}">
    ${i.image ? `<img src="/${esc(i.image)}" alt="${esc(i.title)}">` : '<div class="noimg">No image</div>'}
    <div class="body">
      <span class="badge ${i.type}">${i.type}</span> <span class="badge">${esc(i.status)}</span>
      <h3>${esc(i.title)}</h3>
      <div class="muted">${esc(i.category)} · ${esc(i.location)}</div>
      <div class="muted">${fmt(i.date)}</div>
    </div>
  </a>`;

// ---------- Pages ----------
async function home() {
  let recent = '';
  if (state.user) {
    const d = await api('/items?limit=6');
    recent = `<h2>Latest reports</h2><div class="grid">${d.items.map(itemCard).join('')}</div>`;
  }
  $app.innerHTML = `
    <section class="hero">
      <h1>Lost something? Found something?</h1>
      <p class="muted">Report it, browse reports, and help items get back to their owners.</p>
      ${state.user
        ? '<a class="btn" href="#/report/lost">Report lost item</a> <a class="btn alt" href="#/report/found">Report found item</a>'
        : '<a class="btn" href="#/register">Get started</a> <a class="btn alt" href="#/login">Login</a>'}
    </section>${recent}`;
}

function loginPage() {
  $app.innerHTML = `
    <div class="card narrow"><h2>Login</h2>
      <form id="f">
        <label>Email<input name="email" type="email" required></label>
        <label>Password<input name="password" type="password" required></label>
        <button class="btn">Login</button>
      </form>
      <p class="muted">No account? <a href="#/register">Register</a></p>
    </div>`;
  $('f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const d = await api('/auth/login', { method: 'POST', body: formObj(e.target) });
      setSession(d);
      flash(`Welcome back, ${d.user.name}`);
      location.hash = '#/items';
    } catch (err) { showError(err); }
  };
}

function registerPage() {
  $app.innerHTML = `
    <div class="card narrow"><h2>Create account</h2>
      <form id="f">
        <label>Name<input name="name" required minlength="2" maxlength="50"></label>
        <label>Email<input name="email" type="email" required></label>
        <label>Password (min 6 characters)<input name="password" type="password" required minlength="6"></label>
        <button class="btn">Register</button>
      </form>
      <p class="muted">Already registered? <a href="#/login">Login</a></p>
    </div>`;
  $('f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const d = await api('/auth/register', { method: 'POST', body: formObj(e.target) });
      setSession(d);
      flash('Account created');
      location.hash = '#/items';
    } catch (err) { showError(err); }
  };
}

async function itemsPage() {
  if (!guard()) return;
  $app.innerHTML = `
    <h2>Browse items</h2>
    <form id="f" class="filters">
      <input name="search" placeholder="Search title">
      <select name="type"><option value="">All types</option><option value="lost">Lost</option><option value="found">Found</option></select>
      <select name="category"><option value="">All categories</option>${CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
      <input name="location" placeholder="Location">
      <select name="status"><option value="">Any status</option><option>Open</option><option>Claimed</option><option>Resolved</option></select>
      <button class="btn">Filter</button>
    </form>
    <div id="list"></div>`;

  const load = async (page = 1) => {
    const q = new URLSearchParams({ page, limit: 9 });
    new FormData($('f')).forEach((v, k) => { if (v) q.set(k, v); });
    const d = await api(`/items?${q}`);
    $('list').innerHTML =
      (d.items.length ? `<div class="grid">${d.items.map(itemCard).join('')}</div>` : '<p class="muted">No items match your filters.</p>') +
      `<div class="pager">
         <button class="btn small" id="prev" ${page <= 1 ? 'disabled' : ''}>Previous</button>
         <span>Page ${d.page} of ${Math.max(d.pages, 1)} (${d.total} items)</span>
         <button class="btn small" id="next" ${page >= d.pages ? 'disabled' : ''}>Next</button>
       </div>`;
    $('prev').onclick = () => load(page - 1).catch(showError);
    $('next').onclick = () => load(page + 1).catch(showError);
  };
  $('f').onsubmit = (e) => { e.preventDefault(); load(1).catch(showError); };
  await load(1);
}

async function itemPage(id) {
  if (!guard()) return;
  const { item } = await api(`/items/${id}`);
  const mine = item.user && item.user._id === state.user._id;
  const canManage = mine || isAdmin();
  const canClaim = item.type === 'found' && item.status === 'Open' && !mine;

  $app.innerHTML = `
    <div class="card">
      ${item.image ? `<img class="detail-img" src="/${esc(item.image)}" alt="${esc(item.title)}">` : ''}
      <span class="badge ${item.type}">${item.type}</span> <span class="badge">${esc(item.status)}</span>
      <h2>${esc(item.title)}</h2>
      <p>${esc(item.description)}</p>
      <p class="muted">${esc(item.category)} · ${esc(item.location)} · ${fmt(item.date)}<br>
        Reported by ${esc(item.user ? item.user.name : 'unknown')}</p>
      ${canManage ? `<div class="actions">
        <a class="btn small alt" href="#/edit/${item._id}">Edit</a>
        ${item.status === 'Open' ? '<button class="btn small alt" id="resolve">Mark as resolved</button>' : ''}
        ${item.status === 'Resolved' ? '<button class="btn small alt" id="reopen">Reopen</button>' : ''}
        <button class="btn small danger" id="del">Delete</button></div>` : ''}
    </div>
    ${canClaim ? `<div class="card"><h3>Is this yours?</h3>
      <form id="claim"><label>Describe how you can prove it is yours
        <textarea name="message" required minlength="10" maxlength="500"></textarea></label>
        <button class="btn">Submit claim</button></form></div>` : ''}`;

  const setStatus = (status) => async () => {
    if (await act(() => api(`/items/${id}`, { method: 'PATCH', body: { status } }), 'Status updated')) itemPage(id);
  };
  if ($('resolve')) $('resolve').onclick = setStatus('Resolved');
  if ($('reopen')) $('reopen').onclick = setStatus('Open');
  if ($('del')) {
    $('del').onclick = async () => {
      if (!confirm('Delete this report permanently?')) return;
      if (await act(() => api(`/items/${id}`, { method: 'DELETE' }), 'Item deleted')) location.hash = '#/my-reports';
    };
  }
  if ($('claim')) {
    $('claim').onsubmit = async (e) => {
      e.preventDefault();
      const message = e.target.message.value;
      if (await act(() => api('/claims', { method: 'POST', body: { itemId: id, message } }), 'Claim submitted'))
        location.hash = '#/my-claims';
    };
  }
}

// Used for both "report" (item is undefined) and "edit" (item is the existing item).
function formPage(type, item) {
  const edit = Boolean(item);
  const v = item || {};
  $app.innerHTML = `
    <div class="card narrow"><h2>${edit ? 'Edit report' : `Report a ${type} item`}</h2>
      <form id="f">
        <label>Title<input name="title" required minlength="3" maxlength="100" value="${esc(v.title)}"></label>
        <label>Description<textarea name="description" required minlength="10" maxlength="1000">${esc(v.description)}</textarea></label>
        <label>Category<select name="category">${CATEGORIES.map((c) => `<option ${c === v.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label>Location<input name="location" required maxlength="150" value="${esc(v.location)}"></label>
        <label>Date<input name="date" type="date" required max="${today()}" value="${v.date ? v.date.slice(0, 10) : ''}"></label>
        <label>${edit ? 'Replace image (optional)' : 'Image (optional)'} · JPEG, PNG or WebP, max 2 MB
          <input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label>
        <button class="btn">${edit ? 'Save changes' : 'Submit report'}</button>
      </form>
    </div>`;

  $('f').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (!fd.get('image').size) fd.delete('image'); // no file chosen
    if (!edit) fd.append('type', type);
    const ok = await act(
      () => api(edit ? `/items/${item._id}` : '/items', { method: edit ? 'PATCH' : 'POST', form: fd }),
      edit ? 'Report updated' : 'Report submitted'
    );
    if (ok) location.hash = edit ? `#/items/${item._id}` : '#/my-reports';
  };
}

async function editPage(id) {
  if (!guard()) return;
  const { item } = await api(`/items/${id}`);
  formPage(item.type, item);
}

async function myReportsPage() {
  if (!guard()) return;
  const d = await api('/items/my-items?limit=50');
  $app.innerHTML = `<h2>My reports</h2>` + (d.items.length
    ? `<div class="scroll"><table><thead><tr><th>Title</th><th>Type</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody>
       ${d.items.map((i) => `<tr>
         <td><a href="#/items/${i._id}">${esc(i.title)}</a></td>
         <td><span class="badge ${i.type}">${i.type}</span></td>
         <td>${esc(i.status)}</td><td>${fmt(i.date)}</td>
         <td><div class="actions" style="margin:0">
           <a class="btn small alt" href="#/edit/${i._id}">Edit</a>
           <button class="btn small danger" data-del="${i._id}">Delete</button></div></td></tr>`).join('')}
       </tbody></table></div>`
    : '<p class="muted">You have no reports yet. <a href="#/report/lost">Report a lost item</a> or <a href="#/report/found">a found item</a>.</p>');

  document.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Delete this report permanently?')) return;
      if (await act(() => api(`/items/${b.dataset.del}`, { method: 'DELETE' }), 'Item deleted')) myReportsPage();
    };
  });
}

async function myClaimsPage() {
  if (!guard()) return;
  const d = await api('/claims/my-claims');
  $app.innerHTML = `<h2>My claims</h2>` + (d.claims.length
    ? `<div class="scroll"><table><thead><tr><th>Item</th><th>My message</th><th>Status</th><th>Sent</th></tr></thead><tbody>
       ${d.claims.map((c) => `<tr>
         <td>${c.item ? `<a href="#/items/${c.item._id}">${esc(c.item.title)}</a>` : 'Deleted item'}</td>
         <td>${esc(c.message)}</td>
         <td><span class="badge ${c.status}">${c.status}</span></td><td>${fmt(c.createdAt)}</td></tr>`).join('')}
       </tbody></table></div>`
    : '<p class="muted">You have not submitted any claims. Open a found item to claim it.</p>');
}

// ---------- Admin dashboard ----------
async function statsView(panel) {
  const { stats: s } = await api('/admin/stats');
  const card = (label, n) => `<div class="stat"><b>${n}</b>${label}</div>`;
  panel.innerHTML = `<div class="stats">
    ${card('Users', s.users.total)}${card('Items', s.items.total)}
    ${card('Lost', s.items.byType.lost)}${card('Found', s.items.byType.found)}
    ${card('Open items', s.items.byStatus.Open)}${card('Claimed items', s.items.byStatus.Claimed)}
    ${card('Pending claims', s.claims.byStatus.pending)}${card('Approved claims', s.claims.byStatus.approved)}</div>`;
}

async function usersView(panel) {
  const d = await api('/admin/users?limit=50');
  const me = state.user;
  const isSuper = me.role === 'super_admin';
  panel.innerHTML = `<div class="scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody>
    ${d.users.map((u) => {
      const self = u._id === me._id;
      const canRole = isSuper && !self && u.role !== 'super_admin';
      const canDelete = !self && u.role !== 'super_admin' && (u.role !== 'admin' || isSuper);
      const to = u.role === 'admin' ? 'user' : 'admin';
      return `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><span class="badge">${esc(u.role)}</span></td>
        <td><div class="actions" style="margin:0">
          ${canRole ? `<button class="btn small alt" data-role="${u._id}" data-to="${to}">Make ${to}</button>` : ''}
          ${canDelete ? `<button class="btn small danger" data-del="${u._id}">Delete</button>` : ''}</div></td></tr>`;
    }).join('')}</tbody></table></div>
    <p class="muted">Showing ${d.count} of ${d.total} users.</p>`;

  panel.querySelectorAll('[data-role]').forEach((b) => {
    b.onclick = async () => {
      const body = { role: b.dataset.to };
      if (await act(() => api(`/admin/users/${b.dataset.role}/role`, { method: 'PATCH', body }), 'Role updated')) usersView(panel);
    };
  });
  panel.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Delete this user and all of their reports and claims?')) return;
      if (await act(() => api(`/admin/users/${b.dataset.del}`, { method: 'DELETE' }), 'User deleted')) usersView(panel);
    };
  });
}

async function claimsView(panel) {
  panel.innerHTML = `<select id="cf" style="max-width:200px;margin-bottom:12px">
    <option value="">All claims</option><option>pending</option><option>approved</option><option>rejected</option></select>
    <div id="cl"></div>`;

  const load = async () => {
    const status = $('cf').value;
    const d = await api(`/claims?limit=50${status ? `&status=${status}` : ''}`);
    $('cl').innerHTML = d.claims.length
      ? `<div class="scroll"><table><thead><tr><th>Item</th><th>Claimant</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>
         ${d.claims.map((c) => `<tr>
           <td>${c.item ? `<a href="#/items/${c.item._id}">${esc(c.item.title)}</a>` : '-'}</td>
           <td>${esc(c.claimant ? c.claimant.name : '-')}</td>
           <td>${esc(c.message)}</td>
           <td><span class="badge ${c.status}">${c.status}</span></td>
           <td>${c.status === 'pending' ? `<div class="actions" style="margin:0">
             <button class="btn small" data-claim="${c._id}" data-s="approved">Approve</button>
             <button class="btn small danger" data-claim="${c._id}" data-s="rejected">Reject</button></div>` : ''}</td></tr>`).join('')}
         </tbody></table></div>`
      : '<p class="muted">No claims found.</p>';

    $('cl').querySelectorAll('[data-claim]').forEach((b) => {
      b.onclick = async () => {
        const body = { status: b.dataset.s };
        if (await act(() => api(`/claims/${b.dataset.claim}/status`, { method: 'PATCH', body }), `Claim ${b.dataset.s}`)) load().catch(showError);
      };
    });
  };
  $('cf').onchange = () => load().catch(showError);
  await load();
}

async function adminPage() {
  if (!guard(true)) return;
  $app.innerHTML = `<h2>Admin dashboard</h2>
    <div class="tabs">
      <button class="btn small" data-tab="stats">Overview</button>
      <button class="btn small" data-tab="users">Users</button>
      <button class="btn small" data-tab="claims">Claims</button>
    </div><div id="panel"></div>`;
  const views = { stats: statsView, users: usersView, claims: claimsView };
  const show = (name) => views[name]($('panel')).catch(showError);
  document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => show(b.dataset.tab)));
  await show('stats');
}

// ---------- Router ----------
const routes = [
  [/^#\/?$/, home],
  [/^#\/login$/, loginPage],
  [/^#\/register$/, registerPage],
  [/^#\/items$/, itemsPage],
  [/^#\/items\/([a-f0-9]{24})$/i, itemPage],
  [/^#\/report\/(lost|found)$/, (type) => guard() && formPage(type)],
  [/^#\/edit\/([a-f0-9]{24})$/i, editPage],
  [/^#\/my-reports$/, myReportsPage],
  [/^#\/my-claims$/, myClaimsPage],
  [/^#\/admin$/, adminPage],
];

async function router() {
  renderNav();
  const hash = location.hash || '#/';
  for (const [pattern, page] of routes) {
    const match = hash.match(pattern);
    if (match) {
      try { await page(...match.slice(1)); }
      catch (e) { $app.innerHTML = `<div class="card"><b>Error:</b> ${esc(e.message)}</div>`; }
      return;
    }
  }
  $app.innerHTML = '<div class="card">Page not found. <a href="#/">Go home</a></div>';
}

window.addEventListener('hashchange', router);

// Start: refresh the user from the server (so role changes show up), then draw the page.
(async () => {
  if (state.token) {
    try {
      const d = await api('/auth/me');
      state.user = d.user;
      localStorage.setItem('user', JSON.stringify(d.user));
    } catch (e) { /* api() already cleared an invalid session */ }
  }
  router();
})();