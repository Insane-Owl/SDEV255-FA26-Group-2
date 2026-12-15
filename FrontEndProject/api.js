/* =====================================================================
   api.js  (NEW FILE) - shared helpers used by every page.
   Load it BEFORE the page's own script:  <script src="api.js"></script>

   What lives here:
     1. API_BASE          - where the backend lives
     2. Session           - saves/reads the JWT token + user in localStorage
     3. apiFetch()        - fetch wrapper that adds "Authorization: Bearer <token>"
     4. requireRole()     - page guard (kicks out logged-out users / wrong role)
     5. Cart              - the student "shopping cart" (stored in localStorage)
     6. small UI helpers  - esc(), toast(), courseInfoHTML()
   ===================================================================== */

// NOTE: change this to match where your backend runs.
// If the backend also serves these HTML files, you can just use '/api'.
const API_BASE = 'https://sdev255-fa26-group-2.onrender.com/api';

/* ---------- 2. Session (token + user) ---------- */
const Session = {
  get token() { return localStorage.getItem('token'); },
  get user() {
    try { return JSON.parse(localStorage.getItem('user')); }
    catch { return null; }
  },
  // data = { id, username, role, token } (what login/signup return)
  save(data) {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify({
      id: data.id,
      username: data.username,
      role: data.role
    }));
  },
  clear() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
};

/* ---------- 3. apiFetch ---------- */
// Usage: const courses = await apiFetch('/courses');
//        await apiFetch('/courses', { method: 'POST', body: JSON.stringify({...}) });
// Throws an Error with a readable message if anything goes wrong.
async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (Session.token) headers['Authorization'] = 'Bearer ' + Session.token;

  let res;
  try {
    res = await fetch(API_BASE + path, { ...options, headers });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  // Some responses (like DELETE) may have an empty body
  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); }
    catch { data = { message: text }; }
  }

  if (!res.ok) {
    // Expired/invalid token on a protected page -> back to login
    if (res.status === 401 && Session.token && path !== '/users/login') {
      Session.clear();
      window.location.href = 'index.html';
    }
    throw new Error((data && (data.message || data.error)) || `Request failed (${res.status})`);
  }
  return data;
}

/* ---------- 4. Page guard + logout ---------- */
// Call at the top of a protected page. Returns the user, or null (and redirects).
function requireRole(role) {
  const user = Session.user;
  if (!Session.token || !user) {
    window.location.href = 'index.html';
    return null;
  }
  if (user.role !== role) {
    // Logged in, but on the wrong portal -> send them to their own
    window.location.href = user.role === 'teacher' ? 'teacher.html' : 'student.html';
    return null;
  }
  return user;
}

function logout() {
  Session.clear();
  window.location.href = 'index.html';
}

// Any link with class="logout-link" logs the user out
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.logout-link').forEach(link => {
    link.addEventListener('click', (e) => { e.preventDefault(); logout(); });
  });
  updateCartBadge();
});

/* ---------- 5. Shopping cart (students) ---------- */
// The cart only exists in the browser until the student clicks "Register".
// Registering sends each course to POST /api/users/schedule/:courseId.
// Cart is saved per-user so two students on one computer don't share a cart.
function courseId(c) { return c._id || c.id; }

const Cart = {
  _key() { return 'cart_' + ((Session.user && Session.user.id) || 'guest'); },
  get() {
    try { return JSON.parse(localStorage.getItem(Cart._key())) || []; }
    catch { return []; }
  },
  set(items) {
    localStorage.setItem(Cart._key(), JSON.stringify(items));
    updateCartBadge();
  },
  has(id) { return Cart.get().some(c => courseId(c) === id); },
  add(course) {
    if (!Cart.has(courseId(course))) Cart.set([...Cart.get(), course]);
  },
  remove(id) { Cart.set(Cart.get().filter(c => courseId(c) !== id)); }
};

function updateCartBadge() {
  const el = document.getElementById('cartCount');
  if (el) el.textContent = Cart.get().length;
}

/* ---------- 6. UI helpers ---------- */
// Escape text before putting it in innerHTML (course data comes from the DB,
// so never trust it - this stops HTML/script injection).
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

// Small pop-up message (replaces alert())
function toast(message, type = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// The backend might return a plain array or wrap it - handle both
function normalizeList(data) {
  if (Array.isArray(data)) return data;
  return (data && (data.courses || data.schedule)) || [];
}

// The top half of a course card (same markup on every page)
function courseInfoHTML(c) {
  return `
    <div>
      <div class="course-code">${esc(c.course_code)}</div>
      <h2 class="course-title">${esc(c.title)}</h2>
      <p class="course-desc">${esc(c.description)}</p>
    </div>
    <div class="course-meta">
      <span class="badge subject-badge">${esc(c.subject_area)}</span>
      <span class="badge credits-badge">${esc(c.credits)} Credits</span>
    </div>`;
}

// Debounce so we don't hit the server on every single keystroke
function debounce(fn, ms = 300) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
