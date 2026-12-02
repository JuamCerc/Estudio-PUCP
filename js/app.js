(function (global) {
  'use strict';

  var ROLE_TABS = {
    preu: [
      { id: 'pucp', label: 'Mi Estudio PUCP' },
      { id: 'tutor', label: 'Auditar Hermana 4° Sec' }
    ],
    hermana: [
      { id: 'hermana', label: 'Mis Tareas de Hoy' }
    ]
  };

  var VIEW_IDS = {
    pucp: 'view-pucp',
    tutor: 'view-tutor',
    hermana: 'view-hermana'
  };

  var selectedRole = 'preu';
  var initialized = false;
  var els = {};

  function cacheElements() {
    els.loginScreen = document.getElementById('login-screen');
    els.loginForm = document.getElementById('login-form');
    els.roleSelector = document.getElementById('role-selector');
    els.pinInput = document.getElementById('pin-input');
    els.loginError = document.getElementById('login-error');
    els.appShell = document.getElementById('app-shell');
    els.activeUserBadge = document.getElementById('active-user-badge');
    els.appNav = document.getElementById('app-nav');
    els.logoutBtn = document.getElementById('logout-btn');
    els.views = {
      pucp: document.getElementById(VIEW_IDS.pucp),
      tutor: document.getElementById(VIEW_IDS.tutor),
      hermana: document.getElementById(VIEW_IDS.hermana)
    };
  }

  function showLoginError(message) {
    if (!els.loginError) {
      return;
    }
    if (!message) {
      els.loginError.textContent = '';
      els.loginError.hidden = true;
      return;
    }
    els.loginError.textContent = message;
    els.loginError.hidden = false;
  }

  function updateRoleButtons() {
    if (!els.roleSelector) {
      return;
    }
    var buttons = els.roleSelector.querySelectorAll('[data-role]');
    buttons.forEach(function (btn) {
      var isSelected = btn.getAttribute('data-role') === selectedRole;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });
  }

  function hideAllViews() {
    Object.keys(els.views).forEach(function (key) {
      var view = els.views[key];
      if (view) {
        view.hidden = true;
      }
    });
  }

  function renderNav(user) {
    if (!els.appNav) {
      return;
    }
    els.appNav.textContent = '';
    if (!user || !ROLE_TABS[user.role]) {
      return;
    }

    var tabs = ROLE_TABS[user.role];
    tabs.forEach(function (tab) {
      var btn = document.createElement('button');
      var isActive = user.activeTab === tab.id;
      btn.type = 'button';
      btn.className = 'nav-tab' + (isActive ? ' is-active' : '');
      btn.setAttribute('data-tab', tab.id);
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
      btn.textContent = tab.label;
      els.appNav.appendChild(btn);
    });
  }

  function renderActiveView(user) {
    hideAllViews();
    if (!user) {
      return;
    }

    var allowed = user.allowedTabs || [];
    var targetTab = allowed.indexOf(user.activeTab) !== -1 ? user.activeTab : allowed[0];
    var targetView = els.views[targetTab];
    if (targetView) {
      targetView.hidden = false;
      if (targetTab === 'pucp' && typeof global.initPucpView === 'function') {
        global.initPucpView();
      } else if (targetTab === 'tutor' && typeof global.initTutorView === 'function') {
        global.initTutorView();
      } else if (targetTab === 'hermana' && typeof global.initHermanaView === 'function') {
        global.initHermanaView();
      }
    }
  }

  function render() {
    var user = global.AppStore.getCurrentUser();

    if (!user) {
      if (els.appShell) {
        els.appShell.hidden = true;
      }
      if (els.loginScreen) {
        els.loginScreen.hidden = false;
      }
      if (els.appNav) {
        els.appNav.textContent = '';
      }
      if (els.activeUserBadge) {
        els.activeUserBadge.textContent = '';
      }
      hideAllViews();
      updateRoleButtons();
      return;
    }

    if (els.loginScreen) {
      els.loginScreen.hidden = true;
    }
    if (els.appShell) {
      els.appShell.hidden = false;
    }
    if (els.activeUserBadge) {
      els.activeUserBadge.textContent = user.shortLabel;
    }

    renderNav(user);
    renderActiveView(user);
  }

  function handleRoleClick(event) {
    var btn = event.target.closest('[data-role]');
    if (!btn) {
      return;
    }
    var role = btn.getAttribute('data-role');
    if (role !== 'preu' && role !== 'hermana') {
      return;
    }
    selectedRole = role;
    updateRoleButtons();
    showLoginError('');
    if (els.pinInput) {
      els.pinInput.focus();
    }
  }

  function handleLoginSubmit(event) {
    event.preventDefault();
    var pinValue = els.pinInput ? els.pinInput.value : '';
    var result = global.AppStore.loginUser(selectedRole, pinValue);

    if (!result.ok) {
      showLoginError(result.error);
      if (els.pinInput) {
        els.pinInput.select();
        els.pinInput.focus();
      }
      return;
    }

    showLoginError('');
    if (els.pinInput) {
      els.pinInput.value = '';
    }
    render();
  }

  function handleNavClick(event) {
    var tabBtn = event.target.closest('[data-tab]');
    if (!tabBtn) {
      return;
    }
    var tabId = tabBtn.getAttribute('data-tab');
    var updated = global.AppStore.setActiveTab(tabId);
    if (updated) {
      render();
    }
  }

  function handleLogout() {
    global.AppStore.resetSession();
    showLoginError('');
    if (els.pinInput) {
      els.pinInput.value = '';
    }
    render();
  }

  function bindEvents() {
    if (els.roleSelector) {
      els.roleSelector.addEventListener('click', handleRoleClick);
    }
    if (els.loginForm) {
      els.loginForm.addEventListener('submit', handleLoginSubmit);
    }
    if (els.appNav) {
      els.appNav.addEventListener('click', handleNavClick);
    }
    if (els.logoutBtn) {
      els.logoutBtn.addEventListener('click', handleLogout);
    }
  }

  function init() {
    if (initialized) {
      return;
    }
    initialized = true;
    global.AppStore.loadState();
    cacheElements();
    bindEvents();
    render();
  }

  global.App = {
    init: init,
    render: render
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
