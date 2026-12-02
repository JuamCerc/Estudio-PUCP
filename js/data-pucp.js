(function (global) {
  'use strict';

  var PUCP_CURSOS = [
    'Álgebra',
    'Trigonometría',
    'Geometría',
    'Aritmética',
    'Estadística',
    'Lectura',
    'Redacción'
  ];

  function createTopic(id, curso, semana, titulo, videos) {
    return {
      id: id,
      curso: curso,
      semana: semana,
      titulo: titulo,
      estado: 'pendiente',
      prioridad: (curso === 'Álgebra' || curso === 'Trigonometría') ? 'alta' : 'media',
      videos: Array.isArray(videos) ? videos : []
    };
  }

  var PUCP_TEMARIO_INICIAL = [
    // Semana 1
    createTopic('pucp-alg-01', 'Álgebra', 1, 'Teoría de exponentes y potenciación', [
      { titulo: 'Leyes de exponentes desde cero', fuente: 'YouTube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }
    ]),
    createTopic('pucp-ari-01', 'Aritmética', 1, 'Números reales, operaciones y divisibilidad'),
    createTopic('pucp-lec-01', 'Lectura', 1, 'Comprensión literal e idea principal'),
    createTopic('pucp-red-01', 'Redacción', 1, 'Acentuación general y diacrítica'),

    // Semana 2
    createTopic('pucp-alg-02', 'Álgebra', 2, 'Expresiones algebraicas, grados y polinomios especiales'),
    createTopic('pucp-trig-01', 'Trigonometría', 2, 'Ángulo trigonométrico y sistemas de medición angular'),
    createTopic('pucp-geo-01', 'Geometría', 2, 'Segmentos, ángulos y rectas paralelas'),
    createTopic('pucp-lec-02', 'Lectura', 2, 'Tema central, título y propósito comunicativo'),

    // Semana 3
    createTopic('pucp-alg-03', 'Álgebra', 3, 'Productos notables y radicales dobles'),
    createTopic('pucp-trig-02', 'Trigonometría', 3, 'Longitud de arco y área de sector circular'),
    createTopic('pucp-ari-02', 'Aritmética', 3, 'Números primos, MCD y MCM'),
    createTopic('pucp-red-02', 'Redacción', 3, 'Uso de signos de puntuación y conectores lógicos'),

    // Semana 4
    createTopic('pucp-alg-04', 'Álgebra', 4, 'Divisiones algebraicas: Horner, Ruffini y teorema del resto'),
    createTopic('pucp-trig-03', 'Trigonometría', 4, 'Razones trigonométricas de ángulos agudos'),
    createTopic('pucp-geo-02', 'Geometría', 4, 'Triángulos: propiedades, líneas notables y congruencia'),
    createTopic('pucp-est-01', 'Estadística', 4, 'Tablas de frecuencias y gráficos estadísticos'),

    // Semana 5
    createTopic('pucp-alg-05', 'Álgebra', 5, 'Factorización de polinomios y fracciones algebraicas'),
    createTopic('pucp-trig-04', 'Trigonometría', 5, 'Ángulos verticales y razones de ángulos notables'),
    createTopic('pucp-ari-03', 'Aritmética', 5, 'Razones, proporciones y magnitudes proporcionales'),
    createTopic('pucp-lec-03', 'Lectura', 5, 'Inferencias, deducciones e implicaciones del texto'),

    // Semana 6
    createTopic('pucp-alg-06', 'Álgebra', 6, 'Ecuaciones lineales, cuadráticas y sistemas de ecuaciones'),
    createTopic('pucp-trig-05', 'Trigonometría', 6, 'Circunferencia trigonométrica y reducción al primer cuadrante'),
    createTopic('pucp-geo-03', 'Geometría', 6, 'Polígonos, cuadriláteros y proporcionalidad de segmentos'),
    createTopic('pucp-red-03', 'Redacción', 6, 'Concordancia nominal, verbal y precisión léxica'),

    // Semana 7
    createTopic('pucp-alg-07', 'Álgebra', 7, 'Inecuaciones lineales, cuadráticas y valor absoluto'),
    createTopic('pucp-trig-06', 'Trigonometría', 7, 'Identidades trigonométricas fundamentales y auxiliares'),
    createTopic('pucp-ari-04', 'Aritmética', 7, 'Regla de tres, porcentajes y aplicaciones comerciales'),
    createTopic('pucp-est-02', 'Estadística', 7, 'Medidas de tendencia central y dispersión'),

    // Semana 8
    createTopic('pucp-alg-08', 'Álgebra', 8, 'Funciones reales: dominio, rango y gráficas'),
    createTopic('pucp-trig-07', 'Trigonometría', 8, 'Ángulos compuestos, dobles y transformaciones'),
    createTopic('pucp-geo-04', 'Geometría', 8, 'Circunferencia, ángulos inscritos y relaciones métricas'),
    createTopic('pucp-lec-04', 'Lectura', 8, 'Argumentación, postura del autor y tono del texto'),

    // Semana 9
    createTopic('pucp-alg-09', 'Álgebra', 9, 'Logaritmos, ecuaciones exponenciales y progresiones'),
    createTopic('pucp-trig-08', 'Trigonometría', 9, 'Ecuaciones trigonométricas y resolución de triángulos'),
    createTopic('pucp-geo-05', 'Geometría', 9, 'Áreas de regiones planas y geometría del espacio'),
    createTopic('pucp-est-03', 'Estadística', 9, 'Análisis combinatorio y probabilidades'),

    // Semana 10
    createTopic('pucp-alg-10', 'Álgebra', 10, 'Repaso integral de Álgebra y resolución de simulacros'),
    createTopic('pucp-trig-09', 'Trigonometría', 10, 'Repaso integral de Trigonometría tipo admisión PUCP'),
    createTopic('pucp-lec-05', 'Lectura', 10, 'Lectura crítica comparada y textos múltiples'),
    createTopic('pucp-red-04', 'Redacción', 10, 'Coherencia, cohesión y plan de redacción')
  ];

  var PUCP_CHECKLIST_INICIAL = [
    { id: 'chk-1', texto: 'Resolver 15 ejercicios de Álgebra o Trigonometría', hecho: false },
    { id: 'chk-2', texto: 'Leer 2 textos tipo PUCP y responder preguntas de inferencia', hecho: false },
    { id: 'chk-3', texto: 'Repasar errores del último simulacro', hecho: false }
  ];

  var PUCP_HORARIO_INICIAL = [
    { id: 'hor-1', dia: 'Lunes', bloque: 'Tarde', materia: 'Álgebra (Prioridad Alta)' },
    { id: 'hor-2', dia: 'Martes', bloque: 'Tarde', materia: 'Trigonometría (Prioridad Alta)' },
    { id: 'hor-3', dia: 'Miércoles', bloque: 'Tarde', materia: 'Lectura y Redacción' },
    { id: 'hor-4', dia: 'Jueves', bloque: 'Tarde', materia: 'Geometría y Aritmética' },
    { id: 'hor-5', dia: 'Viernes', bloque: 'Noche', materia: 'Estadística y repaso semanal' },
    { id: 'hor-6', dia: 'Sábado', bloque: 'Mañana', materia: 'Simulacro cronometrado PUCP' }
  ];

  global.PucpData = {
    CURSOS: PUCP_CURSOS,
    TEMARIO_INICIAL: PUCP_TEMARIO_INICIAL,
    CHECKLIST_INICIAL: PUCP_CHECKLIST_INICIAL,
    HORARIO_INICIAL: PUCP_HORARIO_INICIAL
  };
})(typeof window !== 'undefined' ? window : globalThis);
