function renderNavbar() {
  const user = Auth.getUser();
  const nav = document.createElement('div');
  nav.className = 'navbar';
  nav.innerHTML = `
    <div class="navbar-inner">
      <a href="dashboard.html" class="brand">📋 TaskBoard</a>
      <div class="nav-links">
        <a href="dashboard.html">Projects</a>
        <div class="bell-wrap">
          <button class="bell-btn" id="bellBtn">🔔<span class="bell-badge" id="bellBadge" style="display:none">0</span></button>
          <div class="notif-dropdown" id="notifDropdown">
            <div class="notif-empty" id="notifLoading">Loading...</div>
          </div>
        </div>
        <span style="color:var(--muted); font-size:13px;">${user ? user.name : ''}</span>
        <button id="logoutBtn">Logout</button>
      </div>
    </div>
  `;
  document.body.prepend(nav);
  document.getElementById('logoutBtn').addEventListener('click', () => Auth.logout());

  initNotifications();
}

async function initNotifications() {
  const bellBtn = document.getElementById('bellBtn');
  const dropdown = document.getElementById('notifDropdown');
  const badge = document.getElementById('bellBadge');

  async function loadNotifications() {
    try {
      const notifications = await apiRequest('/notifications');
      renderNotifications(notifications);
    } catch (err) {
      dropdown.innerHTML = `<div class="notif-empty">Couldn't load notifications.</div>`;
    }
  }

  function renderNotifications(notifications) {
    const unreadCount = notifications.filter((n) => !n.read).length;
    badge.textContent = unreadCount;
    badge.style.display = unreadCount > 0 ? 'block' : 'none';

    if (notifications.length === 0) {
      dropdown.innerHTML = `<div class="notif-empty">No notifications yet.</div>`;
      return;
    }

    dropdown.innerHTML = notifications
      .map(
        (n) => `
      <div class="notif-item ${n.read ? '' : 'unread'}" data-id="${n._id}" data-link="${n.link || ''}">
        <div>${n.message}</div>
        <div class="time">${timeAgo(n.createdAt)}</div>
      </div>
    `
      )
      .join('');

    dropdown.querySelectorAll('.notif-item').forEach((item) => {
      item.addEventListener('click', async () => {
        const id = item.dataset.id;
        const link = item.dataset.link;
        try {
          await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
        } catch {}
        if (link) window.location.href = `board.html?id=${link}`;
      });
    });
  }

  bellBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown.classList.toggle('show');
  });
  document.addEventListener('click', () => dropdown.classList.remove('show'));

  await loadNotifications();

  // Live updates via socket
  const socket = getSocket();
  if (socket) {
    socket.on('notification:new', () => {
      loadNotifications();
      showToast('New notification');
    });
  }
}
