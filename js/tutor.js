(function (global) {
  'use strict';

  var CURSOS_SEC = [
    'Matemática 4° Sec',
    'Comunicación',
    'Ciencia y Tecnología',
    'Historia',
    'Inglés'
  ];

  var ESTADO_LABELS = {
    pendiente: 'Pendiente',
    entregada: 'Por revisar / Entregada',
    aprobada: 'Aprobada',
    corregir: 'Por corregir'
  };

  var uiState = {
    filterFecha: '',
    filterEstado: 'Todos',
    editingId: null,
    formError: '',
    draftVideos: [{ titulo: '', fuente: 'YouTube', url: '' }]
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

  function ensureTutorAccess() {
    var user = global.AppStore.getCurrentUser();
    return Boolean(user && user.role === 'preu');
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
    if (typeof document === 'undefined' || document.getElementById('tutor-scoped-styles')) {
      return;
    }
    var style = document.createElement('style');
    style.id = 'tutor-scoped-styles';
    style.textContent = [
      '#view-tutor .tutor-header-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 12px; background: var(--bg-surface); border: 1px solid var(--border-subtle); }',
      '#view-tutor .tutor-pill { padding: 6px 12px; border-radius: 999px; background: var(--accent-soft); color: #7cc4ff; font-weight: 700; font-size: 0.85rem; }',
      '#view-tutor .tutor-grid-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }',
      '#view-tutor .tutor-field { display: flex; flex-direction: column; gap: 4px; }',
      '#view-tutor .tutor-input, #view-tutor .tutor-select, #view-tutor .tutor-textarea { width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-input); color: var(--text-primary); }',
      '#view-tutor .tutor-textarea { min-height: 68px; resize: vertical; }',
      '#view-tutor .tutor-video-draft { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; padding: 8px; border-radius: 8px; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); align-items: center; }',
      '#view-tutor .tutor-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 0.8rem; color: var(--text-secondary); }',
      '#view-tutor .tutor-badge { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; border: 1px solid var(--border-subtle); background: var(--bg-surface-elevated); }',
      '#view-tutor .tutor-badge.estado-aprobada { color: #86efac; border-color: rgba(134,239,172,0.4); background: rgba(34,197,94,0.12); }',
      '#view-tutor .tutor-badge.estado-entregada { color: #93c5fd; border-color: rgba(147,197,253,0.4); background: rgba(59,130,246,0.14); }',
      '#view-tutor .tutor-badge.estado-corregir { color: #fca5a5; border-color: rgba(248,113,113,0.4); background: rgba(248,113,113,0.12); }',
      '#view-tutor .tutor-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }',
      '#view-tutor .tutor-error { padding: 8px 12px; border-radius: 8px; border: 1px solid var(--danger-border); background: var(--danger-bg); color: var(--danger-text); font-size: 0.85rem; }',
      '#view-tutor .tutor-note-box { padding: 8px 10px; border-radius: 8px; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); font-size: 0.85rem; white-space: normal; overflow-wrap: break-word; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function renderTutor() {
    if (!ensureTutorAccess()) {
      return;
    }
    var container = typeof document !== 'undefined' ? document.getElementById('view-tutor') : null;
    if (!container) {
      return;
    }

    var state = ensureTasksState();
    var tasks = state.sisterTasks;
    var targetDateForProgress = uiState.filterFecha || getTodayIso();
    var dayTasks = tasks.filter(function (t) { return t.fecha === targetDateForProgress; });
    var completedDay = dayTasks.filter(function (t) {
      return t.estado === 'entregada' || t.estado === 'aprobada';
    }).length;

    var editingTask = uiState.editingId
      ? tasks.find(function (t) { return t.id === uiState.editingId; }) || null
      : null;

    var formFecha = editingTask ? editingTask.fecha : getTodayIso();
    var formCurso = editingTask ? editingTask.curso : CURSOS_SEC[0];
    var formTitulo = editingTask ? editingTask.titulo : '';
    var formInstrucciones = editingTask ? editingTask.instrucciones : '';

    var cursoOpts = CURSOS_SEC.map(function (c) {
      var sel = formCurso === c ? ' selected' : '';
      return '<option value="' + escapeHtml(c) + '"' + sel + '>' + escapeHtml(c) + '</option>';
    }).join('');

    var draftVideosHtml = uiState.draftVideos.map(function (dv, idx) {
      var removeBtn = uiState.draftVideos.length > 1
        ? '<button type="button" class="btn-secondary" data-tutor-action="remove-draft-video" data-index="' + idx + '">Quitar</button>'
        : '';
      return (
        '<div class="tutor-video-draft" data-draft-index="' + idx + '">' +
          '<input type="url" class="tutor-input" data-draft-field="url" value="' + escapeHtml(dv.url) + '" placeholder="URL de YouTube (opcional)">' +
          '<input type="text" class="tutor-input" data-draft-field="fuente" value="' + escapeHtml(dv.fuente) + '" placeholder="Canal / fuente">' +
          '<input type="text" class="tutor-input" data-draft-field="titulo" value="' + escapeHtml(dv.titulo) + '" placeholder="Título del video">' +
          removeBtn +
        '</div>'
      );
    }).join('');

    var errorHtml = uiState.formError
      ? '<p class="tutor-error" role="alert">' + escapeHtml(uiState.formError) + '</p>'
      : '';

    var estadoFilterOpts = [
      { val: 'Todos', label: 'Todos los estados' },
      { val: 'pendiente', label: 'Pendientes' },
      { val: 'entregada', label: 'Por revisar / Entregadas' },
      { val: 'aprobada', label: 'Aprobadas' },
      { val: 'corregir', label: 'Por corregir' }
    ].map(function (opt) {
      var sel = uiState.filterEstado === opt.val ? ' selected' : '';
      return '<option value="' + opt.val + '"' + sel + '>' + opt.label + '</option>';
    }).join('');

    var filtered = tasks.filter(function (t) {
      if (uiState.filterFecha && t.fecha !== uiState.filterFecha) {
        return false;
      }
      if (uiState.filterEstado !== 'Todos' && t.estado !== uiState.filterEstado) {
        return false;
      }
      return true;
    });

    var tasksHtml = filtered.length === 0
      ? '<div class="card"><p class="tutor-meta">No hay tareas registradas para los filtros seleccionados.</p></div>'
      : '<div class="card-grid">' + filtered.map(function (t) {
        var videoCount = Array.isArray(t.videos) ? t.videos.length : 0;
        var estadoLabel = ESTADO_LABELS[t.estado] || 'Pendiente';
        var studentNoteHtml = t.notaEstudiante
          ? '<div class="tutor-note-box"><strong>Nota de estudiante:</strong> ' + escapeHtml(t.notaEstudiante) + '</div>'
          : '';
        return (
          '<article class="card" data-task-id="' + escapeHtml(t.id) + '">' +
            '<div class="tutor-meta">' +
              '<span class="tutor-badge">' + escapeHtml(t.curso) + '</span>' +
              '<span class="tutor-badge">' + escapeHtml(t.fecha) + '</span>' +
              '<span class="tutor-badge estado-' + escapeHtml(t.estado) + '">' + escapeHtml(estadoLabel) + '</span>' +
            '</div>' +
            '<h3 class="card-title">' + escapeHtml(t.titulo) + '</h3>' +
            '<p class="tutor-meta" style="color:var(--text-primary);">' + escapeHtml(t.instrucciones) + '</p>' +
            studentNoteHtml +
            '<div class="tutor-field">' +
              '<label class="field-label" for="obs-' + escapeHtml(t.id) + '">Observación del tutor</label>' +
              '<input id="obs-' + escapeHtml(t.id) + '" type="text" class="tutor-input" data-tutor-obs="' + escapeHtml(t.id) + '" value="' + escapeHtml(t.comentarioTutor || '') + '" placeholder="Comentario si requiere corrección">' +
            '</div>' +
            '<div class="tutor-actions">' +
              '<button type="button" class="btn-secondary" data-tutor-action="approve" data-id="' + escapeHtml(t.id) + '">Aprobar</button>' +
              '<button type="button" class="btn-secondary" data-tutor-action="request-fix" data-id="' + escapeHtml(t.id) + '">Pedir corrección</button>' +
              '<button type="button" class="btn-secondary" data-tutor-action="open-videos" data-id="' + escapeHtml(t.id) + '">Ver videos (' + videoCount + ')</button>' +
              '<button type="button" class="btn-secondary" data-tutor-action="edit" data-id="' + escapeHtml(t.id) + '">Editar</button>' +
              '<button type="button" class="btn-secondary" data-tutor-action="delete" data-id="' + escapeHtml(t.id) + '">Eliminar tarea</button>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>';

    container.innerHTML =
      '<div class="tutor-header-bar">' +
        '<div class="tutor-meta">' +
          '<h1 class="card-title">Auditar Hermana 4° Sec</h1>' +
          '<span class="tutor-pill">' + completedDay + ' de ' + dayTasks.length + ' completadas (' + escapeHtml(targetDateForProgress) + ')</span>' +
        '</div>' +
      '</div>' +

      '<form class="card" data-tutor-form="task">' +
        '<div class="tutor-meta" style="justify-content:space-between;">' +
          '<h2 class="card-title">' + (editingTask ? 'Editar tarea escolar' : 'Crear nueva tarea escolar') + '</h2>' +
          (editingTask ? '<button type="button" class="btn-secondary" data-tutor-action="cancel-edit">Cancelar edición</button>' : '') +
        '</div>' +
        errorHtml +
        '<div class="tutor-grid-form">' +
          '<div class="tutor-field">' +
            '<label class="field-label" for="tutor-fecha">Fecha</label>' +
            '<input id="tutor-fecha" name="fecha" type="date" class="tutor-input" value="' + escapeHtml(formFecha) + '" required>' +
          '</div>' +
          '<div class="tutor-field">' +
            '<label class="field-label" for="tutor-curso">Curso (4° Sec)</label>' +
            '<select id="tutor-curso" name="curso" class="tutor-select">' + cursoOpts + '</select>' +
          '</div>' +
          '<div class="tutor-field">' +
            '<label class="field-label" for="tutor-titulo">Título de la tarea</label>' +
            '<input id="tutor-titulo" name="titulo" type="text" class="tutor-input" value="' + escapeHtml(formTitulo) + '" placeholder="Ej. Sistemas de ecuaciones" required>' +
          '</div>' +
        '</div>' +
        '<div class="tutor-field">' +
          '<label class="field-label" for="tutor-instrucciones">Instrucciones breves</label>' +
          '<textarea id="tutor-instrucciones" name="instrucciones" class="tutor-textarea" placeholder="Indica qué debe estudiar o resolver" required>' + escapeHtml(formInstrucciones) + '</textarea>' +
        '</div>' +
        '<div class="tutor-field">' +
          '<div class="tutor-meta" style="justify-content:space-between;">' +
            '<span class="field-label">Videos de YouTube correlacionados</span>' +
            '<button type="button" class="btn-secondary" data-tutor-action="add-draft-video">+ Otro video</button>' +
          '</div>' +
          draftVideosHtml +
        '</div>' +
        '<div>' +
          '<button type="submit" class="btn-primary">' + (editingTask ? 'Guardar cambios' : 'Asignar tarea') + '</button>' +
        '</div>' +
      '</form>' +

      '<div class="card">' +
        '<h2 class="card-title">Panel de Auditoría</h2>' +
        '<div class="tutor-grid-form">' +
          '<div class="tutor-field">' +
            '<label class="field-label" for="tutor-filter-fecha">Filtrar por fecha</label>' +
            '<input id="tutor-filter-fecha" type="date" class="tutor-input" data-tutor-filter="fecha" value="' + escapeHtml(uiState.filterFecha) + '">' +
          '</div>' +
          '<div class="tutor-field">' +
            '<label class="field-label" for="tutor-filter-estado">Filtrar por estado</label>' +
            '<select id="tutor-filter-estado" class="tutor-select" data-tutor-filter="estado">' + estadoFilterOpts + '</select>' +
          '</div>' +
          '<div class="tutor-field" style="justify-content:flex-end;">' +
            '<button type="button" class="btn-secondary" data-tutor-action="clear-filters">Ver todas las fechas</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      tasksHtml;
  }

  function syncDraftVideosFromDom(container) {
    if (!container) {
      return;
    }
    var rows = container.querySelectorAll('[data-draft-index]');
    if (!rows || rows.length === 0) {
      return;
    }
    var next = [];
    rows.forEach(function (row) {
      var urlEl = row.querySelector('[data-draft-field="url"]');
      var fuenteEl = row.querySelector('[data-draft-field="fuente"]');
      var tituloEl = row.querySelector('[data-draft-field="titulo"]');
      next.push({
        url: urlEl ? urlEl.value : '',
        fuente: fuenteEl ? fuenteEl.value : 'YouTube',
        titulo: tituloEl ? tituloEl.value : ''
      });
    });
    uiState.draftVideos = next;
  }

  function handleClick(event) {
    if (!ensureTutorAccess()) {
      return;
    }
    var actionEl = event.target.closest('[data-tutor-action]');
    if (!actionEl) {
      return;
    }

    var action = actionEl.getAttribute('data-tutor-action');
    var container = document.getElementById('view-tutor');
    var state = ensureTasksState();
    var tasks = state.sisterTasks;

    if (action === 'add-draft-video') {
      syncDraftVideosFromDom(container);
      uiState.draftVideos.push({ titulo: '', fuente: 'YouTube', url: '' });
      renderTutor();
      return;
    }

    if (action === 'remove-draft-video') {
      syncDraftVideosFromDom(container);
      var idx = Number(actionEl.getAttribute('data-index'));
      if (uiState.draftVideos.length > 1 && Number.isInteger(idx)) {
        uiState.draftVideos.splice(idx, 1);
      }
      renderTutor();
      return;
    }

    if (action === 'cancel-edit') {
      uiState.editingId = null;
      uiState.formError = '';
      uiState.draftVideos = [{ titulo: '', fuente: 'YouTube', url: '' }];
      renderTutor();
      return;
    }

    if (action === 'clear-filters') {
      uiState.filterFecha = '';
      uiState.filterEstado = 'Todos';
      renderTutor();
      return;
    }

    var taskId = actionEl.getAttribute('data-id');
    var task = tasks.find(function (t) { return t.id === taskId; });
    if (!task) {
      return;
    }

    if (action === 'approve') {
      task.estado = 'aprobada';
      var obsApprove = container ? container.querySelector('[data-tutor-obs="' + taskId + '"]') : null;
      if (obsApprove) {
        task.comentarioTutor = obsApprove.value.trim();
      }
      global.AppStore.saveState(state);
      renderTutor();
      return;
    }

    if (action === 'request-fix') {
      var obsInput = container ? container.querySelector('[data-tutor-obs="' + taskId + '"]') : null;
      var obsText = obsInput ? obsInput.value.trim() : '';
      task.estado = 'corregir';
      task.comentarioTutor = obsText || 'Revisar ejercicios e intentar nuevamente.';
      global.AppStore.saveState(state);
      renderTutor();
      return;
    }

    if (action === 'edit') {
      uiState.editingId = task.id;
      uiState.formError = '';
      uiState.draftVideos = (Array.isArray(task.videos) && task.videos.length > 0)
        ? task.videos.map(function (v) { return { titulo: v.titulo || '', fuente: v.fuente || 'YouTube', url: v.url || '' }; })
        : [{ titulo: '', fuente: 'YouTube', url: '' }];
      renderTutor();
      return;
    }

    if (action === 'delete') {
      state.sisterTasks = tasks.filter(function (t) { return t.id !== taskId; });
      if (uiState.editingId === taskId) {
        uiState.editingId = null;
      }
      global.AppStore.saveState(state);
      renderTutor();
      return;
    }

    if (action === 'open-videos' && typeof global.openVideoViewer === 'function') {
      global.openVideoViewer({
        contextTitle: task.curso + ' · ' + task.titulo,
        videos: Array.isArray(task.videos) ? task.videos : [],
        canAdd: true,
        onAddVideo: function (newVideo) {
          var st = ensureTasksState();
          var target = st.sisterTasks.find(function (t) { return t.id === taskId; });
          if (!target) {
            return [];
          }
          if (!Array.isArray(target.videos)) {
            target.videos = [];
          }
          target.videos.push(newVideo);
          global.AppStore.saveState(st);
          renderTutor();
          return target.videos.slice();
        },
        onDeleteVideo: function (vidIndex) {
          var st = ensureTasksState();
          var target = st.sisterTasks.find(function (t) { return t.id === taskId; });
          if (!target || !Array.isArray(target.videos)) {
            return [];
          }
          target.videos.splice(vidIndex, 1);
          global.AppStore.saveState(st);
          renderTutor();
          return target.videos.slice();
        }
      });
    }
  }

  function handleChange(event) {
    if (!ensureTutorAccess()) {
      return;
    }
    var filter = event.target.getAttribute('data-tutor-filter');
    if (filter === 'fecha') {
      uiState.filterFecha = event.target.value;
      renderTutor();
      return;
    }
    if (filter === 'estado') {
      uiState.filterEstado = event.target.value;
      renderTutor();
    }
  }

  function handleSubmit(event) {
    if (!ensureTutorAccess()) {
      return;
    }
    var form = event.target.closest('[data-tutor-form="task"]');
    if (!form) {
      return;
    }
    event.preventDefault();

    var container = document.getElementById('view-tutor');
    syncDraftVideosFromDom(container);

    var fecha = form.elements.fecha ? form.elements.fecha.value : getTodayIso();
    var curso = form.elements.curso ? form.elements.curso.value : CURSOS_SEC[0];
    var titulo = form.elements.titulo ? form.elements.titulo.value.trim() : '';
    var instrucciones = form.elements.instrucciones ? form.elements.instrucciones.value.trim() : '';

    if (!titulo || !instrucciones) {
      uiState.formError = 'Completa el título y las instrucciones de la tarea.';
      renderTutor();
      return;
    }

    var validatedVideos = [];
    for (var i = 0; i < uiState.draftVideos.length; i += 1) {
      var dv = uiState.draftVideos[i];
      var urlTrim = String(dv.url || '').trim();
      if (!urlTrim) {
        continue;
      }
      if (typeof global.extractYouTubeId === 'function' && !global.extractYouTubeId(urlTrim)) {
        uiState.formError = 'Uno de los enlaces de YouTube no es válido: ' + urlTrim;
        renderTutor();
        return;
      }
      validatedVideos.push({
        titulo: String(dv.titulo || '').trim() || titulo,
        fuente: String(dv.fuente || '').trim() || 'YouTube',
        url: urlTrim
      });
    }

    var state = ensureTasksState();
    if (uiState.editingId) {
      var existing = state.sisterTasks.find(function (t) { return t.id === uiState.editingId; });
      if (existing) {
        existing.fecha = fecha;
        existing.curso = curso;
        existing.titulo = titulo;
        existing.instrucciones = instrucciones;
        existing.videos = validatedVideos;
      }
      uiState.editingId = null;
    } else {
      state.sisterTasks.unshift({
        id: 'sis-' + Date.now(),
        fecha: fecha,
        curso: curso,
        titulo: titulo,
        instrucciones: instrucciones,
        videos: validatedVideos,
        estado: 'pendiente',
        notaEstudiante: '',
        comentarioTutor: ''
      });
    }

    uiState.formError = '';
    uiState.draftVideos = [{ titulo: '', fuente: 'YouTube', url: '' }];
    global.AppStore.saveState(state);
    renderTutor();
  }

  function initTutorView() {
    if (!ensureTutorAccess()) {
      return;
    }
    injectScopedStyles();
    ensureTasksState();
    var container = typeof document !== 'undefined' ? document.getElementById('view-tutor') : null;
    if (container && boundContainer !== container) {
      container.addEventListener('click', handleClick);
      container.addEventListener('change', handleChange);
      container.addEventListener('submit', handleSubmit);
      boundContainer = container;
    }
    renderTutor();
  }

  global.initTutorView = initTutorView;
  global.TutorModule = {
    initTutorView: initTutorView,
    renderTutor: renderTutor
  };
})(typeof window !== 'undefined' ? window : globalThis);
