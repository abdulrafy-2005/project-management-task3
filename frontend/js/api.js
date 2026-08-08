const API_BASE = 'http://localhost:5001/api';

const Auth = {
  getToken() { return localStorage.getItem('pm_token'); },
  setSession(token, user) {
    localStorage.setItem('pm_token', token);
    localStorage.setItem('pm_user', JSON.stringify(user));
  },
  getUser() {
    const raw = localStorage.getItem('pm_user');
    return raw ? JSON.parse(raw) : null;
  },
  logout() {
    localStorage.removeItem('pm_token');
    localStorage.removeItem('pm_user');
    window.location.href = 'login.html';
  },
  requireAuth() {
    if (!this.getToken()) window.location.href = 'login.html';
  },
};

async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = Auth.getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data;
  try { data = await res.json(); } catch { data = null; }

  if (!res.ok) {
    throw new Error((data && data.message) || 'Something went wrong. Please try again.');
  }
  return data;
}

function initials(name) {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

function avatarHtml(user, size = '') {
  const cls = `avatar ${size}`.trim();
  return `<div class="${cls}" title="${user ? user.name : ''}">${initials(user ? user.name : '')}</div>`;
}

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function formatDueDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date(new Date().toDateString());
}

function showToast(message) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2800);
}
