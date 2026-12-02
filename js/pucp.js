(function (global) {
  'use strict';

  var DAYS_LIST = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  var BLOCKS_LIST = ['Mañana', 'Tarde', 'Noche'];
  var STATE_CYCLE = ['pendiente', 'en_proceso', 'estudiado'];
  var STATE_LABELS = {
    pendiente: 'Pendiente',
    en_proceso: 'En proceso',
    estudiado: 'Estudiado'
  };

  var uiState = {
    activeSubtab: 'resumen',
    filterCurso: 'Todos',
    filterSemana: 'Todas',
    filterEstado: 'Todos',
    showAddTopic: false
  };

  var boundContainer = null;

  function toIsoDate(dateObj) {
    var y = dateObj.getFullYear();
    var m = String(dateObj.getMonth() + 1).padStart(2, '0');
    var d = String(dateObj.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function getDefaultExamDate(baseDate) {
    var d = baseDate ? new Date(baseDate.getTime()) : new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 75);
    return toIsoDate(d);
  }

  function parseIsoDate(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return null;
    }
    var parts = str.split('-');
    var y = Number(parts[0]);
    var m = Number(parts[1]) - 1;
    var d = Number(parts[2]);
    var dt = new Date(y, m, d);
    if (Number.isNaN(dt.getTime())) {
      return null;
    }
    dt.setHours(0, 0, 0, 0);
    return dt;
  }

  function getDaysRemaining(targetDateStr, nowDate) {
    var target = parseIsoDate(targetDateStr);
    if (!target) {
      target = parseIsoDate(getDefaultExamDate(nowDate));
    }
    var today = nowDate ? new Date(nowDate.getTime()) : new Date();
    today.setHours(0, 0, 0, 0);
    var diffMs = target.getTime() - today.getTime();
    var days = Math.ceil(diffMs / 86400000);
    return Number.isFinite(days) ? days : 0;
  }

  function cloneArray(arr) {
    return JSON.parse(JSON.stringify(Array.isArray(arr) ? arr : []));
  }

  function ensurePucpState() {
    var state = global.AppStore.loadState();
    var data = global.PucpData || {
      CURSOS: ['Álgebra', 'Trigonometría', 'Geometría', 'Aritmética', 'Estadística', 'Lectura', 'Redacción'],
      TEMARIO_INICIAL: [],
      CHECKLIST_INICIAL: [],
      HORARIO_INICIAL: []
    };

    var changed = false;
    if (!state.pucp || typeof state.pucp !== 'object') {
      state.pucp = {};
      changed = true;
    }

    if (!parseIsoDate(state.pucp.examDate)) {
      state.pucp.examDate = getDefaultExamDate();
      changed = true;
    }

    if (!Array.isArray(state.pucp.temario) || state.pucp.temario.length === 0) {
      state.pucp.temario = cloneArray(data.TEMARIO_INICIAL);
      changed = true;
    }

    if (!Array.isArray(state.pucp.horario)) {
      state.pucp.horario = cloneArray(data.HORARIO_INICIAL);
      changed = true;
    }

    if (!Array.isArray(state.pucp.checklist)) {
      state.pucp.checklist = cloneArray(data.CHECKLIST_INICIAL);
      changed = true;
    }

    if (!Array.isArray(state.pucp.simulacros)) {
      state.pucp.simulacros = [];
      changed = true;
    }

    if (changed) {
      global.AppStore.saveState(state);
    }
    return state;
  }

  function computeStats(temario) {
    var list = Array.isArray(temario) ? temario : [];
    var cursos = (global.PucpData && global.PucpData.CURSOS) ? global.PucpData.CURSOS : [];
    var total = list.length;
    var studied = 0;
    var inProgress = 0;

    var byCourseMap = {};
    cursos.forEach(function (c) {
      byCourseMap[c] = { curso: c, total: 0, estudiados: 0, porcentaje: 0 };
    });

    list.forEach(function (t) {
      if (!t || typeof t !== 'object') {
        return;
      }
      if (t.estado === 'estudiado') {
        studied += 1;
      } else if (t.estado === 'en_proceso') {
        inProgress += 1;
      }

      if (t.curso) {
        if (!byCourseMap[t.curso]) {
          byCourseMap[t.curso] = { curso: t.curso, total: 0, estudiados: 0, porcentaje: 0 };
        }
        byCourseMap[t.curso].total += 1;
        if (t.estado === 'estudiado') {
          byCourseMap[t.curso].estudiados += 1;
        }
      }
    });

    var porcentajeGlobal = total > 0 ? Math.round((studied / total) * 100) : 0;
    var porCurso = Object.keys(byCourseMap).map(function (k) {
      var item = byCourseMap[k];
      item.porcentaje = item.total > 0 ? Math.round((item.estudiados / item.total) * 100) : 0;
      return item;
    });

    return {
      total: total,
      estudiados: studied,
      enProceso: inProgress,
      porcentajeGlobal: Number.isFinite(porcentajeGlobal) ? porcentajeGlobal : 0,
      porCurso: porCurso
    };
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function injectScopedStyles() {
    if (typeof document === 'undefined' || document.getElementById('pucp-scoped-styles')) {
      return;
    }
    var style = document.createElement('style');
    style.id = 'pucp-scoped-styles';
    style.textContent = [
      '#view-pucp .pucp-header-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 12px; background: var(--bg-surface); border: 1px solid var(--border-subtle); }',
      '#view-pucp .pucp-countdown { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }',
      '#view-pucp .pucp-days-pill { padding: 6px 12px; border-radius: 999px; background: var(--accent-soft); color: #7cc4ff; font-weight: 700; font-size: 0.9rem; }',
      '#view-pucp .pucp-subtabs { display: flex; flex-wrap: wrap; gap: 8px; }',
      '#view-pucp .pucp-input, #view-pucp .pucp-select { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-input); color: var(--text-primary); min-width: 0; }',
      '#view-pucp .pucp-progress-track { width: 100%; height: 10px; border-radius: 999px; background: var(--bg-surface-elevated); overflow: hidden; border: 1px solid var(--border-subtle); }',
      '#view-pucp .pucp-progress-fill { height: 100%; background: var(--accent-primary); transition: width 0.2s ease; }',
      '#view-pucp .pucp-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; align-items: end; }',
      '#view-pucp .pucp-field { display: flex; flex-direction: column; gap: 4px; }',
      '#view-pucp .pucp-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 0.78rem; color: var(--text-secondary); }',
      '#view-pucp .pucp-badge { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; border: 1px solid var(--border-subtle); background: var(--bg-surface-elevated); }',
      '#view-pucp .pucp-badge.prio-alta { color: #fca5a5; border-color: rgba(248,113,113,0.4); background: rgba(248,113,113,0.12); }',
      '#view-pucp .pucp-badge.estado-estudiado { color: #86efac; border-color: rgba(134,239,172,0.4); background: rgba(34,197,94,0.12); }',
      '#view-pucp .pucp-badge.estado-en_proceso { color: #fde047; border-color: rgba(253,224,71,0.4); background: rgba(234,179,8,0.12); }',
      '#view-pucp .pucp-card-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 6px; }',
      '#view-pucp .pucp-schedule-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }',
      '#view-pucp .pucp-block-row { display: flex; flex-direction: column; gap: 4px; padding: 8px; border-radius: 8px; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); }',
      '#view-pucp .pucp-block-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; font-size: 0.85rem; }',
      '#view-pucp .pucp-inline-form { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }',
      '#view-pucp .pucp-check-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 8px 10px; border-radius: 8px; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); }',
      '#view-pucp .pucp-check-label { display: flex; align-items: flex-start; gap: 8px; cursor: pointer; flex: 1; }',
      '#view-pucp .pucp-check-label.is-done span { text-decoration: line-through; color: var(--text-secondary); }',
      '#view-pucp .pucp-btn-xs { padding: 4px 8px; font-size: 0.78rem; border-radius: 6px; border: 1px solid var(--border-subtle); background: var(--bg-surface); color: var(--text-secondary); }',
      '#view-pucp .pucp-btn-xs:hover { color: var(--text-primary); border-color: var(--text-secondary); }',
      '#view-pucp .pucp-two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 14px; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function renderResumenSection(pucp, stats, daysLeft) {
    var daysText = daysLeft > 0
      ? daysLeft + ' días restantes'
      : (daysLeft === 0 ? '¡Hoy es el examen!' : 'Examen hace ' + Math.abs(daysLeft) + ' días');

    var coursesHtml = stats.porCurso.map(function (c) {
      return (
        '<div class="card">' +
          '<div class="pucp-meta" style="justify-content: space-between;">' +
            '<h3 class="card-title">' + escapeHtml(c.curso) + '</h3>' +
            '<span class="pucp-badge">' + c.porcentaje + '%</span>' +
          '</div>' +
          '<div class="pucp-progress-track">' +
            '<div class="pucp-progress-fill" style="width:' + c.porcentaje + '%"></div>' +
          '</div>' +
          '<p class="pucp-meta">' + c.estudiados + ' de ' + c.total + ' temas estudiados</p>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="card">' +
        '<div class="pucp-meta" style="justify-content: space-between;">' +
          '<h2 class="card-title">Progreso Global PUCP Talento</h2>' +
          '<span class="pucp-days-pill">' + escapeHtml(daysText) + '</span>' +
        '</div>' +
        '<div class="pucp-progress-track">' +
          '<div class="pucp-progress-fill" style="width:' + stats.porcentajeGlobal + '%"></div>' +
        '</div>' +
        '<p class="pucp-meta">' + stats.estudiados + ' de ' + stats.total + ' temas estudiados (' + stats.porcentajeGlobal + '%)</p>' +
        '<div class="pucp-inline-form">' +
          '<div class="pucp-field">' +
            '<label class="field-label" for="pucp-exam-date">Fecha objetivo del examen</label>' +
            '<input id="pucp-exam-date" class="pucp-input" type="date" value="' + escapeHtml(pucp.examDate) + '" data-action="change-exam-date">' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card-grid">' + coursesHtml + '</div>'
    );
  }

  function renderTemarioSection(pucp) {
    var cursos = (global.PucpData && global.PucpData.CURSOS) ? global.PucpData.CURSOS : [];
    var cursoOptions = ['<option value="Todos">Todos los cursos</option>'].concat(
      cursos.map(function (c) {
        var sel = uiState.filterCurso === c ? ' selected' : '';
        return '<option value="' + escapeHtml(c) + '"' + sel + '>' + escapeHtml(c) + '</option>';
      })
    ).join('');

    var semanaOptions = ['<option value="Todas">Todas las semanas</option>'];
    for (var w = 1; w <= 10; w += 1) {
      var selW = String(uiState.filterSemana) === String(w) ? ' selected' : '';
      semanaOptions.push('<option value="' + w + '"' + selW + '>Semana ' + w + '</option>');
    }

    var estadoOptions = [
      { val: 'Todos', label: 'Todos los estados' },
      { val: 'pendiente', label: 'Pendientes' },
      { val: 'en_proceso', label: 'En proceso' },
      { val: 'estudiado', label: 'Estudiados' }
    ].map(function (opt) {
      var selE = uiState.filterEstado === opt.val ? ' selected' : '';
      return '<option value="' + opt.val + '"' + selE + '>' + opt.label + '</option>';
    }).join('');

    var filtered = pucp.temario.filter(function (t) {
      if (uiState.filterCurso !== 'Todos' && t.curso !== uiState.filterCurso) {
        return false;
      }
      if (uiState.filterSemana !== 'Todas' && String(t.semana) !== String(uiState.filterSemana)) {
        return false;
      }
      if (uiState.filterEstado !== 'Todos' && t.estado !== uiState.filterEstado) {
        return false;
      }
      return true;
    });

    var addTopicFormHtml = '';
    if (uiState.showAddTopic) {
      var addCursoOpts = cursos.map(function (c) {
        return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>';
      }).join('');
      var addSemanaOpts = '';
      for (var sw = 1; sw <= 10; sw += 1) {
        addSemanaOpts += '<option value="' + sw + '">Semana ' + sw + '</option>';
      }
      addTopicFormHtml = (
        '<form class="card" data-form="add-topic">' +
          '<h3 class="card-title">Agregar tema personalizado</h3>' +
          '<div class="pucp-filters">' +
            '<div class="pucp-field">' +
              '<label class="field-label" for="new-topic-curso">Curso</label>' +
              '<select id="new-topic-curso" name="curso" class="pucp-select">' + addCursoOpts + '</select>' +
            '</div>' +
            '<div class="pucp-field">' +
              '<label class="field-label" for="new-topic-semana">Semana</label>' +
              '<select id="new-topic-semana" name="semana" class="pucp-select">' + addSemanaOpts + '</select>' +
            '</div>' +
            '<div class="pucp-field">' +
              '<label class="field-label" for="new-topic-titulo">Título del tema</label>' +
              '<input id="new-topic-titulo" name="titulo" type="text" class="pucp-input" placeholder="Ej. Ecuaciones bicuadradas" required>' +
            '</div>' +
            '<button type="submit" class="btn-primary">Guardar tema</button>' +
          '</div>' +
        '</form>'
      );
    }

    var cardsHtml = filtered.length === 0
      ? '<div class="card"><p class="pucp-meta">No hay temas que coincidan con los filtros seleccionados.</p></div>'
      : '<div class="card-grid">' + filtered.map(function (t) {
        var videoCount = Array.isArray(t.videos) ? t.videos.length : 0;
        var estadoLabel = STATE_LABELS[t.estado] || 'Pendiente';
        var prioClass = t.prioridad === 'alta' ? 'prio-alta' : '';
        return (
          '<article class="card">' +
            '<div class="pucp-meta">' +
              '<span class="pucp-badge">' + escapeHtml(t.curso) + '</span>' +
              '<span class="pucp-badge">Sem ' + Number(t.semana || 1) + '</span>' +
              '<span class="pucp-badge ' + prioClass + '">Prioridad ' + escapeHtml(t.prioridad || 'media') + '</span>' +
            '</div>' +
            '<h3 class="card-title">' + escapeHtml(t.titulo) + '</h3>' +
            '<div class="pucp-card-actions">' +
              '<button type="button" class="btn-secondary" data-action="cycle-topic" data-topic-id="' + escapeHtml(t.id) + '">' +
                '<span class="pucp-badge estado-' + escapeHtml(t.estado) + '">' + escapeHtml(estadoLabel) + '</span>' +
              '</button>' +
              '<button type="button" class="btn-secondary" data-open-videos="' + escapeHtml(t.id) + '">Ver videos (' + videoCount + ')</button>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>';

    return (
      '<div class="card">' +
        '<div class="pucp-filters">' +
          '<div class="pucp-field">' +
            '<label class="field-label" for="filter-curso">Curso</label>' +
            '<select id="filter-curso" class="pucp-select" data-filter="curso">' + cursoOptions + '</select>' +
          '</div>' +
          '<div class="pucp-field">' +
            '<label class="field-label" for="filter-semana">Semana</label>' +
            '<select id="filter-semana" class="pucp-select" data-filter="semana">' + semanaOptions.join('') + '</select>' +
          '</div>' +
          '<div class="pucp-field">' +
            '<label class="field-label" for="filter-estado">Estado</label>' +
            '<select id="filter-estado" class="pucp-select" data-filter="estado">' + estadoOptions + '</select>' +
          '</div>' +
          '<button type="button" class="btn-secondary" data-action="toggle-add-topic">' +
            (uiState.showAddTopic ? 'Cerrar formulario' : '+ Agregar tema') +
          '</button>' +
        '</div>' +
      '</div>' +
      addTopicFormHtml +
      cardsHtml
    );
  }

  function renderHorarioSection(pucp) {
    var dayOptions = DAYS_LIST.map(function (d) {
      return '<option value="' + d + '">' + d + '</option>';
    }).join('');
    var blockOptions = BLOCKS_LIST.map(function (b) {
      return '<option value="' + b + '">' + b + '</option>';
    }).join('');

    var daysGrid = DAYS_LIST.map(function (day) {
      var blocksHtml = BLOCKS_LIST.map(function (block) {
        var items = pucp.horario.filter(function (h) {
          return h.dia === day && h.bloque === block;
        });
        var itemsHtml = items.length === 0
          ? '<span class="pucp-meta">Libre</span>'
          : items.map(function (it) {
            return (
              '<div class="pucp-block-item">' +
                '<span>' + escapeHtml(it.materia) + '</span>' +
                '<button type="button" class="pucp-btn-xs" data-action="remove-horario" data-id="' + escapeHtml(it.id) + '" aria-label="Eliminar bloque">✕</button>' +
              '</div>'
            );
          }).join('');

        return (
          '<div class="pucp-block-row">' +
            '<strong style="font-size:0.8rem;color:var(--text-secondary);">' + block + '</strong>' +
            itemsHtml +
          '</div>'
        );
      }).join('');

      return (
        '<div class="card">' +
          '<h3 class="card-title">' + day + '</h3>' +
          blocksHtml +
        '</div>'
      );
    }).join('');

    return (
      '<form class="card" data-form="add-horario">' +
        '<h2 class="card-title">Horario Semanal de Estudio</h2>' +
        '<div class="pucp-filters">' +
          '<div class="pucp-field">' +
            '<label class="field-label" for="hor-dia">Día</label>' +
            '<select id="hor-dia" name="dia" class="pucp-select">' + dayOptions + '</select>' +
          '</div>' +
          '<div class="pucp-field">' +
            '<label class="field-label" for="hor-bloque">Bloque</label>' +
            '<select id="hor-bloque" name="bloque" class="pucp-select">' + blockOptions + '</select>' +
          '</div>' +
          '<div class="pucp-field">' +
            '<label class="field-label" for="hor-materia">Actividad o curso</label>' +
            '<input id="hor-materia" name="materia" type="text" class="pucp-input" placeholder="Ej. Álgebra: Productos notables" required>' +
          '</div>' +
          '<button type="submit" class="btn-primary">Agregar bloque</button>' +
        '</div>' +
      '</form>' +
      '<div class="pucp-schedule-grid">' + daysGrid + '</div>'
    );
  }

  function renderChecklistSection(pucp) {
    var checklistHtml = pucp.checklist.length === 0
      ? '<p class="pucp-meta">No hay tareas diarias registradas.</p>'
      : pucp.checklist.map(function (item) {
        var checked = item.hecho ? ' checked' : '';
        var doneClass = item.hecho ? ' is-done' : '';
        return (
          '<div class="pucp-check-item">' +
            '<label class="pucp-check-label' + doneClass + '">' +
              '<input type="checkbox" data-action="toggle-check" data-id="' + escapeHtml(item.id) + '"' + checked + '>' +
              '<span>' + escapeHtml(item.texto) + '</span>' +
            '</label>' +
            '<button type="button" class="pucp-btn-xs" data-action="remove-check" data-id="' + escapeHtml(item.id) + '" aria-label="Eliminar tarea">✕</button>' +
          '</div>'
        );
      }).join('');

    var simulacrosHtml = pucp.simulacros.length === 0
      ? '<p class="pucp-meta">Aún no has registrado simulacros.</p>'
      : pucp.simulacros.map(function (sim) {
        var lec = Number(sim.lectura) || 0;
        var mat = Number(sim.matematica) || 0;
        var tot = lec + mat;
        return (
          '<div class="pucp-check-item">' +
            '<div>' +
              '<strong>' + escapeHtml(sim.fecha) + '</strong>' +
              '<div class="pucp-meta">Lectura: ' + lec + '/28 · Matemática: ' + mat + '/40 · Total: ' + tot + '/68</div>' +
            '</div>' +
            '<button type="button" class="pucp-btn-xs" data-action="remove-sim" data-id="' + escapeHtml(sim.id) + '" aria-label="Eliminar simulacro">✕</button>' +
          '</div>'
        );
      }).join('');

    var todayStr = toIsoDate(new Date());

    return (
      '<div class="pucp-two-col">' +
        '<div class="card">' +
          '<div class="pucp-meta" style="justify-content: space-between;">' +
            '<h2 class="card-title">Checklist Diario</h2>' +
            '<button type="button" class="pucp-btn-xs" data-action="reset-checklist">Reiniciar día</button>' +
          '</div>' +
          '<form class="pucp-inline-form" data-form="add-check">' +
            '<input name="texto" type="text" class="pucp-input" style="flex:1;" placeholder="Nueva tarea de hoy" required>' +
            '<button type="submit" class="btn-secondary">Agregar</button>' +
          '</form>' +
          checklistHtml +
        '</div>' +
        '<div class="card">' +
          '<h2 class="card-title">Registro de Simulacros</h2>' +
          '<form class="pucp-filters" data-form="add-sim">' +
            '<div class="pucp-field">' +
              '<label class="field-label" for="sim-fecha">Fecha</label>' +
              '<input id="sim-fecha" name="fecha" type="date" class="pucp-input" value="' + todayStr + '" required>' +
            '</div>' +
            '<div class="pucp-field">' +
              '<label class="field-label" for="sim-lec">Lectura (/28)</label>' +
              '<input id="sim-lec" name="lectura" type="number" min="0" max="28" class="pucp-input" placeholder="0-28" required>' +
            '</div>' +
            '<div class="pucp-field">' +
              '<label class="field-label" for="sim-mat">Matemática (/40)</label>' +
              '<input id="sim-mat" name="matematica" type="number" min="0" max="40" class="pucp-input" placeholder="0-40" required>' +
            '</div>' +
            '<button type="submit" class="btn-secondary">Registrar</button>' +
          '</form>' +
          simulacrosHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderPucp() {
    var container = typeof document !== 'undefined' ? document.getElementById('view-pucp') : null;
    if (!container) {
      return;
    }

    var state = ensurePucpState();
    var pucp = state.pucp;
    var stats = computeStats(pucp.temario);
    var daysLeft = getDaysRemaining(pucp.examDate);

    var subtabs = [
      { id: 'resumen', label: 'Resumen' },
      { id: 'temario', label: 'Temario (' + stats.estudiados + '/' + stats.total + ')' },
      { id: 'horario', label: 'Horario' },
      { id: 'checklist', label: 'Checklist y Simulacros' }
    ];

    var subtabsHtml = subtabs.map(function (st) {
      var active = uiState.activeSubtab === st.id ? ' is-active' : '';
      return '<button type="button" class="nav-tab' + active + '" data-subtab="' + st.id + '">' + escapeHtml(st.label) + '</button>';
    }).join('');

    var bodyHtml = '';
    if (uiState.activeSubtab === 'temario') {
      bodyHtml = renderTemarioSection(pucp);
    } else if (uiState.activeSubtab === 'horario') {
      bodyHtml = renderHorarioSection(pucp);
    } else if (uiState.activeSubtab === 'checklist') {
      bodyHtml = renderChecklistSection(pucp);
    } else {
      bodyHtml = renderResumenSection(pucp, stats, daysLeft);
    }

    container.innerHTML =
      '<div class="pucp-header-bar">' +
        '<div class="pucp-countdown">' +
          '<h1 class="card-title">Mi Estudio PUCP</h1>' +
          '<span class="pucp-days-pill">' + daysLeft + ' días</span>' +
          '<span class="pucp-meta">' + stats.estudiados + ' de ' + stats.total + ' estudiados (' + stats.porcentajeGlobal + '%)</span>' +
        '</div>' +
        '<div class="pucp-subtabs" role="tablist" aria-label="Secciones PUCP">' + subtabsHtml + '</div>' +
      '</div>' +
      bodyHtml;
  }

  function handleContainerClick(event) {
    var subtabBtn = event.target.closest('[data-subtab]');
    if (subtabBtn) {
      uiState.activeSubtab = subtabBtn.getAttribute('data-subtab');
      renderPucp();
      return;
    }

    var videoBtn = event.target.closest('[data-open-videos]');
    if (videoBtn && typeof global.openVideoViewer === 'function') {
      var vTopicId = videoBtn.getAttribute('data-open-videos');
      var stVideo = ensurePucpState();
      var targetTopic = stVideo.pucp.temario.find(function (t) { return t.id === vTopicId; });
      if (targetTopic) {
        if (!Array.isArray(targetTopic.videos)) {
          targetTopic.videos = [];
        }
        global.openVideoViewer({
          contextTitle: targetTopic.curso + ' · ' + targetTopic.titulo,
          videos: targetTopic.videos,
          canAdd: true,
          onAddVideo: function (newVideo) {
            var latestState = ensurePucpState();
            var latestTopic = latestState.pucp.temario.find(function (t) { return t.id === vTopicId; });
            if (!latestTopic) {
              return [];
            }
            if (!Array.isArray(latestTopic.videos)) {
              latestTopic.videos = [];
            }
            latestTopic.videos.push(newVideo);
            global.AppStore.saveState(latestState);
            renderPucp();
            return latestTopic.videos.slice();
          },
          onDeleteVideo: function (index) {
            var latestState = ensurePucpState();
            var latestTopic = latestState.pucp.temario.find(function (t) { return t.id === vTopicId; });
            if (!latestTopic || !Array.isArray(latestTopic.videos)) {
              return [];
            }
            latestTopic.videos.splice(index, 1);
            global.AppStore.saveState(latestState);
            renderPucp();
            return latestTopic.videos.slice();
          }
        });
      }
      return;
    }

    var actionEl = event.target.closest('[data-action]');
    if (!actionEl) {
      return;
    }

    var action = actionEl.getAttribute('data-action');
    var state = ensurePucpState();
    var pucp = state.pucp;

    if (action === 'toggle-add-topic') {
      uiState.showAddTopic = !uiState.showAddTopic;
      renderPucp();
      return;
    }

    if (action === 'cycle-topic') {
      var topicId = actionEl.getAttribute('data-topic-id');
      pucp.temario.forEach(function (t) {
        if (t.id === topicId) {
          var idx = STATE_CYCLE.indexOf(t.estado);
          t.estado = STATE_CYCLE[(idx + 1) % STATE_CYCLE.length];
        }
      });
      global.AppStore.saveState(state);
      renderPucp();
      return;
    }

    if (action === 'remove-horario') {
      var horId = actionEl.getAttribute('data-id');
      pucp.horario = pucp.horario.filter(function (h) { return h.id !== horId; });
      global.AppStore.saveState(state);
      renderPucp();
      return;
    }

    if (action === 'remove-check') {
      var chkId = actionEl.getAttribute('data-id');
      pucp.checklist = pucp.checklist.filter(function (c) { return c.id !== chkId; });
      global.AppStore.saveState(state);
      renderPucp();
      return;
    }

    if (action === 'reset-checklist') {
      pucp.checklist.forEach(function (c) { c.hecho = false; });
      global.AppStore.saveState(state);
      renderPucp();
      return;
    }

    if (action === 'remove-sim') {
      var simId = actionEl.getAttribute('data-id');
      pucp.simulacros = pucp.simulacros.filter(function (s) { return s.id !== simId; });
      global.AppStore.saveState(state);
      renderPucp();
    }
  }

  function handleContainerChange(event) {
    var target = event.target;
    if (!target) {
      return;
    }

    var filterType = target.getAttribute('data-filter');
    if (filterType === 'curso') {
      uiState.filterCurso = target.value;
      renderPucp();
      return;
    }
    if (filterType === 'semana') {
      uiState.filterSemana = target.value;
      renderPucp();
      return;
    }
    if (filterType === 'estado') {
      uiState.filterEstado = target.value;
      renderPucp();
      return;
    }

    var action = target.getAttribute('data-action');
    var state = ensurePucpState();
    var pucp = state.pucp;

    if (action === 'change-exam-date') {
      if (parseIsoDate(target.value)) {
        pucp.examDate = target.value;
        global.AppStore.saveState(state);
        renderPucp();
      }
      return;
    }

    if (action === 'toggle-check') {
      var chkId = target.getAttribute('data-id');
      pucp.checklist.forEach(function (c) {
        if (c.id === chkId) {
          c.hecho = Boolean(target.checked);
        }
      });
      global.AppStore.saveState(state);
      renderPucp();
    }
  }

  function handleContainerSubmit(event) {
    var form = event.target.closest('[data-form]');
    if (!form) {
      return;
    }
    event.preventDefault();

    var formType = form.getAttribute('data-form');
    var state = ensurePucpState();
    var pucp = state.pucp;

    if (formType === 'add-topic') {
      var curso = form.elements.curso ? form.elements.curso.value : 'Álgebra';
      var semana = Number(form.elements.semana ? form.elements.semana.value : 1) || 1;
      var titulo = form.elements.titulo ? form.elements.titulo.value.trim() : '';
      if (!titulo) {
        return;
      }
      pucp.temario.push({
        id: 'pucp-custom-' + Date.now(),
        curso: curso,
        semana: Math.min(10, Math.max(1, semana)),
        titulo: titulo,
        estado: 'pendiente',
        prioridad: (curso === 'Álgebra' || curso === 'Trigonometría') ? 'alta' : 'media',
        videos: []
      });
      uiState.showAddTopic = false;
      global.AppStore.saveState(state);
      renderPucp();
      return;
    }

    if (formType === 'add-horario') {
      var dia = form.elements.dia ? form.elements.dia.value : 'Lunes';
      var bloque = form.elements.bloque ? form.elements.bloque.value : 'Tarde';
      var materia = form.elements.materia ? form.elements.materia.value.trim() : '';
      if (!materia) {
        return;
      }
      pucp.horario.push({
        id: 'hor-' + Date.now(),
        dia: dia,
        bloque: bloque,
        materia: materia
      });
      global.AppStore.saveState(state);
      renderPucp();
      return;
    }

    if (formType === 'add-check') {
      var texto = form.elements.texto ? form.elements.texto.value.trim() : '';
      if (!texto) {
        return;
      }
      pucp.checklist.push({
        id: 'chk-' + Date.now(),
        texto: texto,
        hecho: false
      });
      global.AppStore.saveState(state);
      renderPucp();
      return;
    }

    if (formType === 'add-sim') {
      var fecha = form.elements.fecha ? form.elements.fecha.value : toIsoDate(new Date());
      var lec = Math.min(28, Math.max(0, Number(form.elements.lectura ? form.elements.lectura.value : 0) || 0));
      var mat = Math.min(40, Math.max(0, Number(form.elements.matematica ? form.elements.matematica.value : 0) || 0));
      pucp.simulacros.unshift({
        id: 'sim-' + Date.now(),
        fecha: fecha,
        lectura: lec,
        matematica: mat
      });
      global.AppStore.saveState(state);
      renderPucp();
    }
  }

  function initPucpView() {
    injectScopedStyles();
    ensurePucpState();
    var container = typeof document !== 'undefined' ? document.getElementById('view-pucp') : null;
    if (container && boundContainer !== container) {
      container.addEventListener('click', handleContainerClick);
      container.addEventListener('change', handleContainerChange);
      container.addEventListener('submit', handleContainerSubmit);
      boundContainer = container;
    }
    renderPucp();
  }

  global.initPucpView = initPucpView;
  global.PucpModule = {
    initPucpView: initPucpView,
    renderPucp: renderPucp,
    computeStats: computeStats,
    getDaysRemaining: getDaysRemaining,
    getDefaultExamDate: getDefaultExamDate
  };
})(typeof window !== 'undefined' ? window : globalThis);
