/* CCU Kano ELMS — progressive enhancement */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------------- Live dashboard updates ---------------- */
  if ($('[data-live-dashboard]') && window.EventSource) {
    const updates = new EventSource('/events/dashboard');
    let refreshTimer;
    updates.addEventListener('dashboard-update', () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => window.location.reload(), 250);
    });
  }

  /* ---------------- Mobile navigation ---------------- */
  const siteMenu = $('[data-menu-toggle]');
  const siteNav = $('#site-nav');
  if (siteMenu && siteNav) {
    siteMenu.addEventListener('click', () => {
      const open = siteNav.classList.toggle('is-open');
      siteMenu.setAttribute('aria-expanded', String(open));
      siteMenu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    siteNav.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        siteNav.classList.remove('is-open');
        siteMenu.setAttribute('aria-expanded', 'false');
      }
    });
  }

  const sidebar = $('#sidebar');
  const scrim = $('.sidebar-scrim');
  const openBtn = $('[data-sidebar-open]');
  let lastFocus = null;

  function openSidebar() {
    if (!sidebar) return;
    lastFocus = document.activeElement;
    sidebar.classList.add('is-open');
    if (scrim) scrim.hidden = false;
    document.body.style.overflow = 'hidden';
    const first = $('a, button', sidebar);
    if (first) first.focus();
  }
  function closeSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove('is-open');
    if (scrim) scrim.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  if (openBtn) openBtn.addEventListener('click', openSidebar);
  $$('[data-sidebar-close]').forEach((el) => el.addEventListener('click', closeSidebar));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('is-open')) closeSidebar();
  });

  /* ---------------- Flash messages ---------------- */
  $$('[data-flash]').forEach((box) => {
    const dismiss = $('[data-dismiss]', box);
    if (dismiss) dismiss.addEventListener('click', () => box.remove());
    setTimeout(() => {
      box.style.transition = 'opacity .35s, transform .35s';
      box.style.opacity = '0';
      box.style.transform = 'translateY(-6px)';
      setTimeout(() => box.remove(), 400);
    }, 6000);
  });

  /* ---------------- Role tabs (landing) ---------------- */
  const roleTabs = $$('[data-role-tab]');
  if (roleTabs.length) {
    const select = (key) => {
      roleTabs.forEach((tab) => {
        const on = tab.dataset.roleTab === key;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        const panel = document.getElementById('panel-' + tab.dataset.roleTab);
        if (panel) panel.hidden = !on;
      });
    };
    roleTabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab.dataset.roleTab));
      tab.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        let next = i;
        if (e.key === 'ArrowRight') next = (i + 1) % roleTabs.length;
        if (e.key === 'ArrowLeft') next = (i - 1 + roleTabs.length) % roleTabs.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = roleTabs.length - 1;
        roleTabs[next].focus();
        select(roleTabs[next].dataset.roleTab);
      });
    });
  }

  /* ---------------- Login helpers ---------------- */
  $$('[data-demo-email]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const email = $('#email');
      const password = $('#password');
      if (email) { email.value = btn.dataset.demoEmail; email.dispatchEvent(new Event('input')); }
      if (password) password.value = 'demo1234';
      if (email) email.focus();
    });
  });
  const pwToggle = $('[data-toggle-password]');
  if (pwToggle) {
    pwToggle.addEventListener('click', () => {
      const input = $('#password');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      pwToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      pwToggle.innerHTML = show
        ? '<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
        : '<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 10V7a4 4 0 0 1 8 0v3"/><rect x="4" y="10" width="16" height="11" rx="2"/></svg>';
      input.focus();
    });
  }

  /* ---------------- Live filters ---------------- */
  $$('[data-filter-input]').forEach((input) => {
    const key = input.dataset.filterInput;
    const scope = document.querySelector(`[data-filter-list="${key}"]`);
    if (!scope) return;
    const items = $$('[data-filter-text], .course-card', scope);
    const empty = $('[data-filter-empty]', scope.parentElement) || $('[data-filter-empty]', scope);
    const apply = () => {
      const q = input.value.trim().toLowerCase();
      let shown = 0;
      items.forEach((item) => {
        const text = (item.dataset.filterText || item.textContent || '').toLowerCase();
        const match = !q || text.includes(q);
        item.hidden = !match;
        if (match) shown += 1;
      });
      if (empty) empty.hidden = shown > 0;
    };
    input.addEventListener('input', apply);
  });

  /* ---------------- Auto-submit selects & confirms ---------------- */
  $$('[data-auto-submit]').forEach((el) => {
    el.addEventListener('change', () => el.form && el.form.submit());
  });
  $$('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      if (!window.confirm(form.dataset.confirm)) e.preventDefault();
    });
  });
  $$('[data-print]').forEach((btn) => btn.addEventListener('click', () => window.print()));

  /* ---------------- Quiz runner ---------------- */
  const quiz = $('[data-quiz]');
  if (quiz) {
    const form = $('[data-quiz-form]');
    const timerEl = $('[data-timer]');
    const timerValue = $('[data-timer-value]');
    const countEl = $('[data-quiz-count]');
    const progress = $('[data-quiz-progress]');
    const answers = $$('[data-quiz-answer]');
    const total = new Set(answers.map((a) => a.name)).size || 1;
    let remaining = Number(quiz.dataset.duration) || 600;
    let submitted = false;

    const pad = (n) => String(n).padStart(2, '0');
    const render = () => {
      if (timerValue) timerValue.textContent = `${pad(Math.floor(remaining / 60))}:${pad(remaining % 60)}`;
      if (timerEl) timerEl.classList.toggle('is-low', remaining <= 60);
    };
    render();

    const tick = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(tick);
        remaining = 0;
        render();
        if (!submitted) {
          submitted = true;
          form.submit();
        }
        return;
      }
      render();
    }, 1000);

    const updateCount = () => {
      const answered = new Set(answers.filter((a) => a.checked).map((a) => a.name)).size;
      if (countEl) countEl.textContent = `${answered} of ${total} answered`;
      if (progress) progress.style.width = `${Math.round((answered / total) * 100)}%`;
    };
    answers.forEach((a) => a.addEventListener('change', updateCount));
    updateCount();

    if (form) {
      form.addEventListener('submit', () => {
        submitted = true;
        clearInterval(tick);
        $$('button[type="submit"]', form).forEach((b) => {
          b.disabled = true;
          b.textContent = 'Submitting…';
        });
      });
    }
    window.addEventListener('beforeunload', (e) => {
      if (!submitted && remaining > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }
})();
