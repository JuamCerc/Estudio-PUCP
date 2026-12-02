(function (global) {
  'use strict';

  var currentOptions = null;
  var activeIndex = 0;
  var keydownBound = false;
  var rootBound = false;

  function extractYouTubeId(url) {
    if (typeof url !== 'string') {
      return null;
    }
    var trimmed = url.trim();
    if (!trimmed) {
      return null;
    }

    var parsed;
    try {
      parsed = new URL(trimmed);
    } catch (_err) {
      return null;
    }

    var host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    var candidate = '';

    if (host === 'youtu.be') {
      candidate = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.indexOf('/shorts/') === 0) {
        candidate = parsed.pathname.slice('/shorts/'.length).split('/')[0];
      } else if (parsed.pathname.indexOf('/embed/') === 0) {
        candidate = parsed.pathname.slice('/embed/'.length).split('/')[0];
      } else if (parsed.pathname.indexOf('/live/') === 0) {
        candidate = parsed.pathname.slice('/live/'.length).split('/')[0];
      }
    } else {
      return null;
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getModalRoot() {
    return typeof document !== 'undefined' ? document.getElementById('video-modal-root') : null;
  }

  function showInlineAlert(message) {
    var root = getModalRoot();
    if (!root) {
      return;
    }
    var alertEl = root.querySelector('#video-inline-alert');
    if (!alertEl) {
      return;
    }
    if (!message) {
      alertEl.textContent = '';
      alertEl.hidden = true;
      return;
    }
    alertEl.textContent = message;
    alertEl.hidden = false;
  }

  function closeVideoViewer() {
    var root = getModalRoot();
    if (root) {
      var iframe = root.querySelector('iframe');
      if (iframe) {
        iframe.setAttribute('src', '');
        iframe.src = '';
      }
      root.textContent = '';
      root.classList.remove('is-open');
      root.hidden = true;
    }
    currentOptions = null;
    activeIndex = 0;
  }

  function renderViewer() {
    var root = getModalRoot();
    if (!root || !currentOptions) {
      return;
    }

    var videos = Array.isArray(currentOptions.videos) ? currentOptions.videos : [];
    if (activeIndex >= videos.length) {
      activeIndex = 0;
    }

    var currentVideo = videos[activeIndex] || null;
    var currentId = currentVideo ? extractYouTubeId(currentVideo.url) : null;

    var playerHtml = '';
    if (!currentVideo) {
      playerHtml =
        '<div class="video-empty">' +
          '<p>Aún no hay videos agregados para este tema.</p>' +
        '</div>';
    } else if (!currentId) {
      playerHtml =
        '<div class="video-empty">' +
          '<p>El enlace de este video no es válido.</p>' +
        '</div>';
    } else {
      playerHtml =
        '<div class="video-aspect">' +
          '<iframe' +
            ' id="video-player-iframe"' +
            ' src="https://www.youtube-nocookie.com/embed/' + escapeHtml(currentId) + '?rel=0"' +
            ' title="' + escapeHtml(currentVideo.titulo || 'Video educativo') + '"' +
            ' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"' +
            ' referrerpolicy="strict-origin-when-cross-origin"' +
            ' allowfullscreen' +
          '></iframe>' +
        '</div>';
    }

    var listHtml = videos.length === 0
      ? '<p class="video-list-empty">Sin fuentes registradas.</p>'
      : videos.map(function (v, idx) {
        var isActive = idx === activeIndex ? ' is-active' : '';
        var delBtn = currentOptions.canAdd && typeof currentOptions.onDeleteVideo === 'function'
          ? '<button type="button" class="video-delete-btn" data-video-delete="' + idx + '" aria-label="Eliminar video">✕</button>'
          : '';
        return (
          '<div class="video-source-row' + isActive + '">' +
            '<button type="button" class="video-source-btn" data-video-select="' + idx + '">' +
              '<span class="video-source-title">' + escapeHtml(v.titulo || 'Video sin título') + '</span>' +
              '<span class="video-source-channel">' + escapeHtml(v.fuente || 'YouTube') + '</span>' +
            '</button>' +
            delBtn +
          '</div>'
        );
      }).join('');

    var addFormHtml = '';
    if (currentOptions.canAdd) {
      addFormHtml =
        '<form id="video-add-form" class="video-add-form" novalidate>' +
          '<h3 class="video-section-title">Agregar fuente de YouTube</h3>' +
          '<div class="video-form-grid">' +
            '<input name="url" type="url" class="video-input" placeholder="URL de YouTube (watch, youtu.be, shorts)" required>' +
            '<input name="fuente" type="text" class="video-input" placeholder="Canal o fuente (ej. Academia)" required>' +
            '<input name="titulo" type="text" class="video-input" placeholder="Título del video" required>' +
            '<button type="submit" class="btn-primary">Agregar video</button>' +
          '</div>' +
        '</form>';
    }

    root.innerHTML =
      '<div class="video-backdrop" data-video-close="true"></div>' +
      '<div class="video-dialog" role="dialog" aria-modal="true" aria-labelledby="video-modal-title">' +
        '<header class="video-dialog-header">' +
          '<h2 id="video-modal-title" class="video-dialog-title">' + escapeHtml(currentOptions.contextTitle || 'Videos de estudio') + '</h2>' +
          '<button type="button" id="video-close-btn" class="btn-secondary" data-video-close="true">Cerrar</button>' +
        '</header>' +
        '<p id="video-inline-alert" class="video-inline-alert" role="alert" hidden></p>' +
        '<div class="video-dialog-body">' +
          '<div class="video-stage">' + playerHtml + '</div>' +
          '<aside class="video-sidebar">' +
            '<h3 class="video-section-title">Fuentes disponibles (' + videos.length + ')</h3>' +
            '<div class="video-source-list">' + listHtml + '</div>' +
            addFormHtml +
          '</aside>' +
        '</div>' +
      '</div>';

    root.hidden = false;
    root.classList.add('is-open');

    if (currentVideo && !currentId) {
      showInlineAlert('El enlace guardado no corresponde a un video válido de YouTube.');
    }
  }

  function handleRootClick(event) {
    if (!currentOptions) {
      return;
    }

    if (event.target.closest('[data-video-close]')) {
      closeVideoViewer();
      return;
    }

    var selectBtn = event.target.closest('[data-video-select]');
    if (selectBtn) {
      var idx = Number(selectBtn.getAttribute('data-video-select'));
      if (Number.isInteger(idx) && idx >= 0) {
        activeIndex = idx;
        renderViewer();
      }
      return;
    }

    var deleteBtn = event.target.closest('[data-video-delete]');
    if (deleteBtn && typeof currentOptions.onDeleteVideo === 'function') {
      var delIdx = Number(deleteBtn.getAttribute('data-video-delete'));
      if (Number.isInteger(delIdx) && delIdx >= 0) {
        var updated = currentOptions.onDeleteVideo(delIdx);
        if (Array.isArray(updated)) {
          currentOptions.videos = updated;
        }
        if (activeIndex >= currentOptions.videos.length) {
          activeIndex = Math.max(0, currentOptions.videos.length - 1);
        }
        renderViewer();
      }
    }
  }

  function handleRootSubmit(event) {
    var form = event.target.closest('#video-add-form');
    if (!form || !currentOptions) {
      return;
    }
    event.preventDefault();

    var url = form.elements.url ? form.elements.url.value.trim() : '';
    var fuente = form.elements.fuente ? form.elements.fuente.value.trim() : '';
    var titulo = form.elements.titulo ? form.elements.titulo.value.trim() : '';

    var videoId = extractYouTubeId(url);
    if (!videoId) {
      showInlineAlert('Enlace de YouTube no válido. Usa formatos watch?v=, youtu.be/, shorts/ o embed/.');
      return;
    }

    if (!titulo) {
      showInlineAlert('Ingresa un título para el video.');
      return;
    }

    var entry = {
      titulo: titulo,
      fuente: fuente || 'YouTube',
      url: url
    };

    if (typeof currentOptions.onAddVideo === 'function') {
      var updated = currentOptions.onAddVideo(entry);
      if (Array.isArray(updated)) {
        currentOptions.videos = updated;
      }
    } else {
      currentOptions.videos = (currentOptions.videos || []).concat([entry]);
    }

    activeIndex = Math.max(0, currentOptions.videos.length - 1);
    renderViewer();
  }

  function handleKeydown(event) {
    if (event.key === 'Escape' && currentOptions) {
      closeVideoViewer();
    }
  }

  function bindGlobalListeners() {
    var root = getModalRoot();
    if (root && !rootBound) {
      root.addEventListener('click', handleRootClick);
      root.addEventListener('submit', handleRootSubmit);
      rootBound = true;
    }
    if (typeof document !== 'undefined' && !keydownBound) {
      document.addEventListener('keydown', handleKeydown);
      keydownBound = true;
    }
  }

  function openVideoViewer(options) {
    var opts = options && typeof options === 'object' ? options : {};
    currentOptions = {
      contextTitle: opts.contextTitle || 'Videos de estudio',
      videos: Array.isArray(opts.videos) ? opts.videos.slice() : [],
      canAdd: Boolean(opts.canAdd),
      onAddVideo: typeof opts.onAddVideo === 'function' ? opts.onAddVideo : null,
      onDeleteVideo: typeof opts.onDeleteVideo === 'function' ? opts.onDeleteVideo : null
    };
    activeIndex = 0;
    bindGlobalListeners();
    renderViewer();
  }

  global.extractYouTubeId = extractYouTubeId;
  global.openVideoViewer = openVideoViewer;
  global.closeVideoViewer = closeVideoViewer;
  global.VideoPlayer = {
    extractYouTubeId: extractYouTubeId,
    openVideoViewer: openVideoViewer,
    closeVideoViewer: closeVideoViewer
  };
})(typeof window !== 'undefined' ? window : globalThis);
