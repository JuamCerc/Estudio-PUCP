(function (global) {
  'use strict';

  var STORAGE_KEY = 'estudio_app_v1';

  var ROLE_CONFIG = {
    preu: {
      role: 'preu',
      label: 'Preuniversitario / Tutor',
      shortLabel: 'Preuniversitario',
      defaultTab: 'pucp',
      allowedTabs: ['pucp', 'tutor']
    },
    hermana: {
      role: 'hermana',
      label: 'Hermana 4° Sec',
      shortLabel: 'Hermana 4° Sec',
      defaultTab: 'hermana',
      allowedTabs: ['hermana']
    }
  };

  function getTodayIso() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function createDefaultSisterTasks() {
    var today = getTodayIso();
    return [
      {
        id: 'sis-1',
        fecha: today,
        curso: 'Matemática 4° Sec',
        titulo: 'Ecuaciones cuadráticas: factorización y fórmula general',
        instrucciones: 'Ver la clase en video y resolver 5 ejercicios en el cuaderno.',
        videos: [
          {
            titulo: 'Ecuaciones cuadráticas desde cero',
            fuente: 'YouTube',
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
          }
        ],
        estado: 'pendiente',
        notaEstudiante: '',
        comentarioTutor: ''
      },
      {
        id: 'sis-2',
        fecha: today,
        curso: 'Comunicación',
        titulo: 'Lectura comprensiva: ideas principales y secundarias',
        instrucciones: 'Subrayar la idea principal de cada párrafo y anotar una conclusión breve.',
        videos: [],
        estado: 'pendiente',
        notaEstudiante: '',
        comentarioTutor: ''
      }
    ];
  }

  function createDefaultState() {
    return {
      version: 1,
      accounts: {
        preu: {
          role: 'preu',
          name: 'Preuniversitario / Tutor',
          pin: '1234'
        },
        hermana: {
          role: 'hermana',
          name: 'Estudiante 4° de Secundaria',
          pin: '4321'
        }
      },
      session: {
        currentRole: null,
        activeTab: null,
        loggedInAt: null
      },
      sisterTasks: createDefaultSisterTasks()
    };
  }

  var memoryState = null;

  function getStorage() {
    try {
      if (typeof global.localStorage !== 'undefined' && global.localStorage !== null) {
        return global.localStorage;
      }
    } catch (_err) {
      return null;
    }
    return null;
  }

  function sanitizeState(raw) {
    var base = createDefaultState();
    if (!raw || typeof raw !== 'object') {
      return base;
    }

    if (raw.accounts && typeof raw.accounts === 'object') {
      ['preu', 'hermana'].forEach(function (roleKey) {
        var incoming = raw.accounts[roleKey];
        if (incoming && typeof incoming === 'object') {
          if (typeof incoming.name === 'string' && incoming.name.trim()) {
            base.accounts[roleKey].name = incoming.name.trim();
          }
          if (typeof incoming.pin === 'string' && incoming.pin.trim()) {
            base.accounts[roleKey].pin = incoming.pin.trim();
          }
        }
      });
    }

    if (raw.session && typeof raw.session === 'object') {
      var role = raw.session.currentRole;
      if (role === 'preu' || role === 'hermana') {
        var config = ROLE_CONFIG[role];
        var tab = raw.session.activeTab;
        base.session.currentRole = role;
        base.session.activeTab = config.allowedTabs.indexOf(tab) !== -1 ? tab : config.defaultTab;
        base.session.loggedInAt = typeof raw.session.loggedInAt === 'string' ? raw.session.loggedInAt : null;
      }
    }

    if (raw.pucp && typeof raw.pucp === 'object') {
      base.pucp = raw.pucp;
    }

    if (Array.isArray(raw.sisterTasks)) {
      base.sisterTasks = raw.sisterTasks;
    }

    return base;
  }

  function loadState() {
    var storage = getStorage();
    if (!storage) {
      memoryState = memoryState ? sanitizeState(memoryState) : createDefaultState();
      return memoryState;
    }

    try {
      var rawText = storage.getItem(STORAGE_KEY);
      if (!rawText) {
        memoryState = createDefaultState();
        storage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
        return memoryState;
      }
      var parsed = JSON.parse(rawText);
      memoryState = sanitizeState(parsed);
      return memoryState;
    } catch (_err) {
      memoryState = createDefaultState();
      return memoryState;
    }
  }

  function saveState(nextState) {
    if (nextState && typeof nextState === 'object') {
      memoryState = sanitizeState(nextState);
    } else if (!memoryState) {
      memoryState = loadState();
    }

    var storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
      } catch (_err) {
        // Ignore storage quota errors in restricted environments.
      }
    }
    return memoryState;
  }

  function getCurrentUser() {
    var state = memoryState || loadState();
    var role = state.session.currentRole;
    if (role !== 'preu' && role !== 'hermana') {
      return null;
    }

    var account = state.accounts[role];
    var config = ROLE_CONFIG[role];
    var activeTab = state.session.activeTab;
    if (config.allowedTabs.indexOf(activeTab) === -1) {
      activeTab = config.defaultTab;
    }

    return {
      role: role,
      name: account ? account.name : config.label,
      shortLabel: config.shortLabel,
      activeTab: activeTab,
      allowedTabs: config.allowedTabs.slice(),
      loggedInAt: state.session.loggedInAt
    };
  }

  function loginUser(role, pin) {
    var state = loadState();
    if (role !== 'preu' && role !== 'hermana') {
      return {
        ok: false,
        error: 'Selecciona un perfil válido para continuar.'
      };
    }

    var normalizedPin = String(pin === undefined || pin === null ? '' : pin).trim();
    if (!normalizedPin) {
      return {
        ok: false,
        error: 'Ingresa tu PIN numérico.'
      };
    }

    if (!/^\d+$/.test(normalizedPin)) {
      return {
        ok: false,
        error: 'El PIN debe contener solo números.'
      };
    }

    var account = state.accounts[role];
    if (!account || account.pin !== normalizedPin) {
      return {
        ok: false,
        error: 'PIN incorrecto. Verifica e intenta nuevamente.'
      };
    }

    var config = ROLE_CONFIG[role];
    state.session.currentRole = role;
    state.session.activeTab = config.defaultTab;
    state.session.loggedInAt = new Date().toISOString();
    saveState(state);

    return {
      ok: true,
      user: getCurrentUser()
    };
  }

  function setActiveTab(tabId) {
    var state = memoryState || loadState();
    var role = state.session.currentRole;
    if (role !== 'preu' && role !== 'hermana') {
      return null;
    }
    var config = ROLE_CONFIG[role];
    if (config.allowedTabs.indexOf(tabId) === -1) {
      return null;
    }
    state.session.activeTab = tabId;
    saveState(state);
    return getCurrentUser();
  }

  function resetSession() {
    var state = memoryState || loadState();
    state.session.currentRole = null;
    state.session.activeTab = null;
    state.session.loggedInAt = null;
    saveState(state);
    return null;
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    loadState: loadState,
    saveState: saveState,
    resetSession: resetSession,
    getCurrentUser: getCurrentUser,
    loginUser: loginUser,
    setActiveTab: setActiveTab
  };

  global.AppStore = api;
  global.loadState = loadState;
  global.saveState = saveState;
  global.resetSession = resetSession;
  global.getCurrentUser = getCurrentUser;
  global.loginUser = loginUser;
})(typeof window !== 'undefined' ? window : globalThis);
