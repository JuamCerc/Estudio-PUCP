(function (global) {
  'use strict';

  var ESTADO_LABELS = {
    pendiente: 'Pendiente',
    entregada: 'Entregada (por revisar)',
    aprobada: 'Aprobada',
    corregir: 'Por corregir'
  };

  var uiState = {
    activeSection: 'hoy'
  };

  var boundContainer = null;

  function getTodayIso() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ensureHermanaAccess() {
    var user = global.AppStore.getCurrentUser();
    return Boolean(user && user.role === 'hermana');
  }

  function ensureTasksState() {
    var state = global.AppStore.loadState();
    if (!Array.isArray(state.sisterTasks)) {
      state.sisterTasks = [];
      global.AppStore.saveState(state);
    }
    return state;
  }

  function injectScopedStyles() {
    if (typeof document === 'undefined' || document.getElementById('hermana-scoped-styles')) {
      return;
    }
    var style = document.createElement('style');
    style.id = 'hermana-scoped-styles';
    style.textContent = [
      '#view-hermana .hermana-header-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 12px; background: var(--bg-surface); border: 1px solid var(--border-subtle); }',
      '#view-hermana .hermana-pill { padding: 6px 12px; border-radius: 999px; background: var(--accent-soft); color: #7cc4ff; font-weight: 700; font-size: 0.85rem; }',
      '#view-hermana .hermana-tabs { display: flex; flex-wrap: wrap; gap: 8px; }',
      '#view-hermana .hermana-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 0.8rem; color: var(--text-secondary); }',
      '#view-hermana .hermana-badge { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; border: 1px solid var(--border-subtle); background: var(--bg-surface-elevated); }',
      '#view-hermana .hermana-badge.estado-aprobada { color: #86efac; border-color: rgba(134,239,172,0.4); background: rgba(34,197,94,0.12); }',
      '#view-hermana .hermana-badge.estado-entregada { color: #93c5fd; border-color: rgba(147,197,253,0.4); background: rgba(59,130,246,0.14); }',
      '#view-hermana .hermana-badge.estado-corregir { color: #fca5a5; border-color: rgba(248,113,113,0.4); background: rgba(248,113,113,0.12); }',
      '#view-hermana .hermana-tutor-alert { padding: 10px 12px; border-radius: 8px; border: 1px solid var(--danger-border); background: var(--danger-bg); color: var(--danger-text); font-size: 0.86rem; white-space: normal; overflow-wrap: break-word; }',
      '#view-hermana .hermana-sources { display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; border-radius: 8px; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); font-size: 0.82rem; }',
      '#view-hermana .hermana-input { width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-input); color: var(--text-primary); }',
      '#view-hermana .hermana-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 6px; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function renderTaskCard(task) {
    var videos = Array.isArray(task.videos) ? task.videos : [];
    var estadoLabel = ESTADO_LABELS[task.estado] || 'Pendiente';

    var tutorCommentHtml = '';
    if (task.estado === 'corregir' || task.comentarioTutor) {
      var boxClass = task.estado === 'corregir' ? 'hermana-tutor-alert' : 'hermana-sources';
      tutorCommentHtml =
        '<div class="' + boxClass + '">' +
          '<strong>Comentario del tutor:</strong> ' + escapeHtml(task.comentarioTutor || 'Revisar y volver a entregar.') +
        '</div>';
    }

    var sourcesHtml = '';
    if (videos.length > 0) {
      sourcesHtml =
        '<div class="hermana-sources">' +
          '<strong style="color:var(--text-secondary);">Fuentes de estudio:</strong>' +
          videos.map(function (v) {
            return '<span>• ' + escapeHtml(v.titulo || 'Clase en video') + ' (' + escapeHtml(v.fuente || 'YouTube') + ')</span>';
          }).join('') +
        '</div>';
    }

    var canDeliver = task.estado === 'pendiente' || task.estado === 'corregir';
    var deliveryFormHtml = canDeliver
      ? '<form data-hermana-deliver="' + escapeHtml(task.id) + '" style="display:flex;flex-direction:column;gap:8px;">' +
          '<input name="notaEstudiante" type="text" class="hermana-input" value="' + escapeHtml(task.notaEstudiante || '') + '" placeholder="¿Qué aprendí o qué duda tengo? (opcional)">' +
          '<div class="hermana-actions">' +
            '<button type="button" class="btn-secondary" data-hermana-video="' + escapeHtml(task.id) + '">Ver clase en video (' + videos.length + ')</button>' +
            '<button type="submit" class="btn-primary" style="width:auto;">Marcar como completada</button>' +
          '</div>' +
        '</form>'
      : '<div class="hermana-actions">' +
          '<button type="button" class="btn-secondary" data-hermana-video="' + escapeHtml(task.id) + '">Ver clase en video (' + videos.length + ')</button>' +
        '</div>';

    return (
      '<article class="card">' +
        '<div class="hermana-meta">' +
          '<span class="hermana-badge">' + escapeHtml(task.curso) + '</span>' +
          '<span class="hermana-badge">' + escapeHtml(task.fecha) + '</span>' +
          '<span class="hermana-badge estado-' + escapeHtml(task.estado) + '">' + escapeHtml(estadoLabel) + '</span>' +
        '</div>' +
        '<h2 class="card-title">' + escapeHtml(task.titulo) + '</h2>' +
        '<p class="hermana-meta" style="color:var(--text-primary);">' + escapeHtml(task.instrucciones) + '</p>' +
        tutorCommentHtml +
        sourcesHtml +
        deliveryFormHtml +
      '</article>'
    );
  }

  function renderHermana() {
    if (!ensureHermanaAccess()) {
      return;
    }
    var container = typeof document !== 'undefined' ? document.getElementById('view-hermana') : null;
    if (!container) {
      return;
    }

    var state = ensureTasksState();
    var tasks = state.sisterTasks;
    var today = getTodayIso();

    var todayTasks = tasks.filter(function (t) { return t.fecha === today; });
    var completedToday = todayTasks.filter(function (t) {
      return t.estado === 'entregada' || t.estado === 'aprobada';
    }).length;

    var pendingOrFix = tasks.filter(function (t) {
      var isPastUnfinished = t.fecha < today && t.estado !== 'aprobada' && t.estado !== 'entregada';
      return t.estado === 'corregir' || isPastUnfinished;
    });

    var listToRender = uiState.activeSection === 'pendientes' ? pendingOrFix : todayTasks;
    var emptyText = uiState.activeSection === 'pendientes'
      ? 'No tienes tareas atrasadas ni observaciones por corregir.'
      : 'No hay tareas asignadas para hoy.';

    var cardsHtml = listToRender.length === 0
      ? '<div class="card"><p class="hermana-meta">' + emptyText + '</p></div>'
      : '<div class="card-grid">' + listToRender.map(renderTaskCard).join('') + '</div>';

    container.innerHTML =
      '<div class="hermana-header-bar">' +
        '<div class="hermana-meta">' +
          '<h1 class="card-title">Mis Tareas de Hoy · 4° Sec</h1>' +
          '<span class="hermana-pill">' + completedToday + ' de ' + todayTasks.length + ' completadas hoy</span>' +
        '</div>' +
        '<div class="hermana-tabs" role="tablist" aria-label="Vistas de tareas">' +
          '<button type="button" class="nav-tab' + (uiState.activeSection === 'hoy' ? ' is-active' : '') + '" data-hermana-tab="hoy">Hoy (' + todayTasks.length + ')</button>' +
          '<button type="button" class="nav-tab' + (uiState.activeSection === 'pendientes' ? ' is-active' : '') + '" data-hermana-tab="pendientes">Pendientes / Por corregir (' + pendingOrFix.length + ')</button>' +
        '</div>' +
      '</div>' +
      cardsHtml;
  }

  function handleClick(event) {
    if (!ensureHermanaAccess()) {
      return;
    }

    var tabBtn = event.target.closest('[data-hermana-tab]');
    if (tabBtn) {
      uiState.activeSection = tabBtn.getAttribute('data-hermana-tab') === 'pendientes' ? 'pendientes' : 'hoy';
      renderHermana();
      return;
    }

    var videoBtn = event.target.closest('[data-hermana-video]');
    if (videoBtn && typeof global.openVideoViewer === 'function') {
      var taskId = videoBtn.getAttribute('data-hermana-video');
      var state = ensureTasksState();
      var task = state.sisterTasks.find(function (t) { return t.id === taskId; });
      if (task) {
        global.openVideoViewer({
          contextTitle: task.curso + ' · ' + task.titulo,
          videos: Array.isArray(task.videos) ? task.videos : [],
          canAdd: false
        });
      }
    }
  }

  function handleSubmit(event) {
    if (!ensureHermanaAccess()) {
      return;
    }
    var form = event.target.closest('[data-hermana-deliver]');
    if (!form) {
      return;
    }
    event.preventDefault();

    var taskId = form.getAttribute('data-hermana-deliver');
    var state = ensureTasksState();
    var task = state.sisterTasks.find(function (t) { return t.id === taskId; });
    if (!task) {
      return;
    }

    var noteEl = form.elements.notaEstudiante;
    task.notaEstudiante = noteEl ? noteEl.value.trim() : '';
    task.estado = 'entregada';
    global.AppStore.saveState(state);
    renderHermana();
  }

  function initHermanaView() {
    if (!ensureHermanaAccess()) {
      return;
    }
    injectScopedStyles();
    ensureTasksState();
    var container = typeof document !== 'undefined' ? document.getElementById('view-hermana') : null;
    if (container && boundContainer !== container) {
      container.addEventListener('click', handleClick);
      container.addEventListener('submit', handleSubmit);
      boundContainer = container;
    }
    renderHermana();
  }

  global.initHermanaView = initHermanaView;
  global.HermanaModule = {
    initHermanaView: initHermanaView,
    renderHermana: renderHermana
  };
})(typeof window !== 'undefined' ? window : globalThis);
