/* Module 2 words. Every string is copied from MODULE-2-HANDOFF.md section 3, module-2/canvas-text/ or the ref screenshots.
   Gaps are [ OWNER: ... ] placeholders. "Weight, supported by movement" replaces "discourages the interior hair to move" everywhere (decision 8). */
(function () {
  var C = window.M2_CONFIG;
  var PH = function (owner, what) { return { ph: true, owner: owner, text: '[ ' + owner + ': ' + what + ' ]' }; };

  var TECH = {   // canvas raw-A #14 (Elevation Arc) + #5 (Where each technique lives)
    lines: { name: 'Lines', range: '0°', color: 'var(--lines)', hex: '#EE4B2B', summary: 'The most weight. No movement.',
      def: 'The hair is held down from where it lives 0°. This technique creates the maximum amount of weight and bulk. It has NO interior movement.',
      where: 'Lines happen in the perimeter. Think of a bob — your one-length line.' },
    graduation: { name: 'Graduation', range: 'Less than 90°', color: 'var(--grad)', hex: '#D4A92A', summary: 'Weight, supported by movement.',
      // canvas def trimmed: its last sentence ("It also discourages ...") is dropped by decision 8.
      def: 'The hair is held out from where it lives, less than 90°. This technique creates weight and bulk.',
      where: 'Graduation starts when the hair is held below 90° — around 45°. It happens a little in the interior.' },
    layers: { name: 'Layers', range: '90° – 180°', color: 'var(--layers)', hex: '#7B6CF0', summary: 'No weight. The most movement.',
      def: 'The hair is held out from where it lives 90° or greater. This technique encourages the interior hair to move. It also removes weight and bulk.',
      where: 'Layers live above 90°. At 180° you are definitely layering. Layers happen outside to create the silhouette.' }
  };
  var ZONE = { // diagram zone words (handoff 2.2-2 / 2.1-3); Graduation line per decision 8
    layers: ['Diffused Weight (90º or Greater)', 'Encourages the interior hair to move.'],
    graduation: ['Condensed Weight (Less Than 90º)', 'Weight, supported by movement.']
  };
  var TILT = "The lines aren't stuck on the head. If the head tilts forward, so do these lines. The diagram shows where graduation lives and where layers live.";

  var SHAPES = [['square', '■ Square', 'Square'], ['round', '● Round', 'Round'], ['triangle', '▲ Triangle', 'Triangle']];
  var LAB = { // canvas raw-A #11
    E: { lines: { name: 'Lines', range: '0°', weight: 'Maximum weight & bulk', interior: 'NO interior movement' },
         graduation: { name: 'Graduation', range: 'Less than 90°', weight: 'Condensed weight', interior: 'Weight, supported by movement.' },
         layers: { name: 'Layers', range: '90° or greater', weight: 'Diffused — removes weight', interior: 'Encouraged to move' } },
    STUDY: { square: '3.2 — Square / Cube', round: '3.3 — Round / Sphere', triangle: '3.4 — Triangle / Prism' },
    WHERE: {
      lines: function (s) { return 'A ' + (s === 'triangle' ? 'triangular' : s) + ' line, happening in the perimeter. Think of a bob — your one-length line.'; },
      graduation: function (s) { return s.charAt(0).toUpperCase() + s.slice(1) + ' graduation happens a little in the interior.'; },
      layers: function (s) { return { square: 'Layers happen outside to create the silhouette. For a square, direct the hair up and out.', round: 'Layers happen outside to create the silhouette. For round, direct the hair straight out.', triangle: 'Layers happen outside to create the silhouette. For a triangle, direct the hair straight out to a diagonal line.' }[s]; }
    }
  };

  var Q22 = [{ tag: 'IDENTIFY', prompt: 'The hair is held down from where it lives, at 0°. Which technique is this?', opts: ['Lines', 'Graduation', 'Layers'], a: 0,
    why: 'Lines: held down from where it lives at 0°. The maximum amount of weight and bulk, with NO interior movement.', back: '22-2', backLabel: 'The Elevation Arc' }];
  for (var i = 2; i <= 7; i++) Q22.push({ ph: true, n: i });
  var Q23 = [{ tag: 'SQUARE', prompt: 'The hair is directed out 90° from which plane?', opts: ['Invisible Horizontal Plane', 'Invisible Vertical Plane'], a: 1,
    why: 'These are Vertical Layers. Square Layers are made up of Vertical Layers and Horizontal Layers.', clip: 'Vertical Layers 2D clip (question 1)', back: '23-2', backLabel: 'Plane in. Silhouette out.' }];
  for (var j = 2; j <= 4; j++) Q23.push({ ph: true, n: j });

  window.M2 = {
    PH: PH, TECH: TECH, ZONE: ZONE, TILT: TILT, SHAPES: SHAPES, LAB: LAB, Q22: Q22, Q23: Q23,
    LESSONS: {
      '2.1': { title: C.lesson21Title, screens: ['2.1-01', '2.1-02', '2.1-03', '2.1-04', '2.1-05', '2.1-06'] },
      '2.2': { title: '9 Core Silhouettes', screens: ['2.2-01', '2.2-02', '2.2-03', '2.2-04', '2.2-05', '2.2-06', '2.2-07', '2.2-08', '2.2-09', '2.2-10', '2.2-11'] },
      '2.3': { title: 'Introduction to Layers', screens: ['2.3-00', '2.3-01', '2.3-02', '2.3-03', '2.3-04', '2.3-05', '2.3-06', '2.3-07', '2.3-08'] }
    },
    PATH: {
      brand: 'MAhD', eyebrow: 'MODULE 2', title: '9 Core Silhouettes', line: 'See the cut before you pick up the scissors.',
      rows: [
        { id: '2.1', title: C.lesson21Title, sub: 'Where the design lives · 4 min' },
        { id: '2.2', title: '9 Core Silhouettes', sub: PH('INSTRUCTOR', '2.2 row subtitle') },
        { id: '2.3', title: 'Introduction to Layers', sub: PH('INSTRUCTOR', '2.3 row subtitle') }
      ],
      tabs: ['Learn', 'Review', 'Progress', 'Profile']
    },
    AREAS: [ // 2.1 Observe buttons, order from the wireframe: Fringe, Length / Face Frame, Interior
      { k: 'fringe', label: 'Fringe', color: 'var(--lines)' }, { k: 'length', label: 'Length', color: 'var(--grad)' },
      { k: 'faceframe', label: 'Face Frame', color: 'var(--layers)' }, { k: 'interior', label: 'Interior', color: 'var(--g30)' }
    ],
    RECAP22: [
      'Silhouettes are made up of 3 basic shapes and elevation.',
      'Lines — 0° — the most weight, no movement.',
      'Graduation — below 90° — weight, supported by movement.',
      'Layers — 90° to 180° — no weight, the most movement.',
      'Lines happen in the perimeter, graduation a little in the interior, layers outside to create the silhouette.',
      'The lines are not stuck on the head — if the head tilts forward, so do they.'
    ],
    CHAPTERS: [ // canvas hidden-B #7
      { time: '0:00', title: 'Techniques: Layers', lines: ['In this lesson we will start to break down 3 primary layering techniques: Round, Square and Triangle Layers.'] },
      { time: '0:__', title: 'Round Layers', lines: ['The hair is held out from where it lives 90° or greater.', 'This technique encourages the interior hair to move. It also removes weight and bulk.'] },
      { time: '0:__', title: 'Square Layers', lines: ['Square Layers are made up of Vertical Layers and Horizontal Layers.', 'The hair is directed out 90° from the Invisible Vertical Plane and the Invisible Horizontal Plane.', 'Will encourage the interior hair to move and produce corner.'] },
      { time: '0:__', title: 'Triangle Layers', lines: ['Triangle are made up of Diagonal Shapes around the head.', 'Shorter hair in the Interior Silhouette (crown area): movement and texture. Longer lengths: weight/bulk in the Exterior Silhouette.'] },
      { time: '0:__', title: 'Remember', lines: ['For best results, be proficient in scissor control, comb control, tension, body position and standing position.', 'This is a Technique, NOT A HAIRCUT.'] }
    ],
    EXPLORE23: { // canvas hidden-B #2
      round: { label: 'Round', subs: [['Side', 'Round Layers 2D · side'], ['Back', 'Round Layers 2D · back']],
        lenses: function () { return [
          { label: 'Elevation', q: 'How far is the hair held out?', a: 'The hair is held out from where it lives 90° or greater.' },
          { label: 'Interior', q: 'What happens to the interior hair?', a: 'This technique encourages the interior hair to move.' },
          { label: 'Weight', q: 'What happens to weight?', a: 'It removes weight and bulk.' }]; } },
      square: { label: 'Square', subs: [['Horizontal', 'Horizontal Layers 2D'], ['Vertical', 'Vertical Layers 2D']],
        lenses: function (i) { return [
          { label: 'Plane', q: 'Which plane is the hair directed from?', a: i === 0 ? 'The Invisible Horizontal Plane. Square Layers are made up of Vertical Layers and Horizontal Layers.' : 'The Invisible Vertical Plane. Square Layers are made up of Vertical Layers and Horizontal Layers.' },
          { label: 'Direction', q: 'At what angle is the hair directed?', a: 'The hair is directed out 90° from the Invisible Vertical Plane and the Invisible Horizontal Plane.' },
          { label: 'Silhouette', q: 'What does this produce in the silhouette?', a: 'It produces corner. Corners will be seen as bulk/weight in the design. The corner can be softened with texturing techniques or simply rounding it.' }]; } },
      triangle: { label: 'Triangle', subs: [['Side', 'Prism Layers 2D · side']],
        lenses: function () { return [
          { label: 'Shape', q: 'What is a triangle made of?', a: 'Diagonal Shapes around the head. There are many angles you can use for a design, this is one example.' },
          { label: 'Interior', q: 'What does the shorter hair at the crown do?', a: 'The shorter hair in the Interior Silhouette (crown area) will produce a lot of movement and texture.' },
          { label: 'Exterior', q: 'What do the longer lengths do?', a: 'The longer lengths will create weight/bulk in the Exterior Silhouette.' }]; } }
    },
    RECALL23: [ // canvas hidden-B #6
      { label: 'Round', glyph: '●', to: '2.3-03', title: 'Round Layers', text: 'Held out from where it lives 90° or greater. Interior hair moves; weight and bulk removed.' },
      { label: 'Square', glyph: '■', to: '2.3-04', title: 'Square Layers', text: 'Directed out 90° from the Invisible Vertical and Horizontal Planes. Interior moves; produces corner.' },
      { label: 'Triangle', glyph: '▲', to: '2.3-05', title: 'Triangle Layers', text: 'Diagonal shapes around the head. Be aware of the weight distribution in the design.' }
    ]
  };
})();
/* Canvas text that landed Oct 22, 4:12 PM (canvas-text/2.1-2.2-wireframe.md, 2.3-wireframe.md, 2.1-explore-LGL.md). Word for word. */
(function () {
  var M = window.M2, PH = M.PH;
  var GRAD_SWAP = 'Weight, supported by movement.'; // decision 8 replaces "It also discourages the interior hair to move."
  M.TECH.graduation.def = 'The hair is held out from where it lives, less than 90°. This technique creates weight and bulk. ' + GRAD_SWAP;
  M.LGL = { // 2.1-explore-LGL.md (uses º as in the source)
    lines: { name: 'Lines', hex: '#EE4B2B', text: 'The hair is held down from where it lives 0º. This technique creates the maximum amount of weight and bulk. It has NO interior movement.' },
    graduation: { name: 'Graduation', hex: '#D4A92A', text: 'The hair is held out from where it lives, less than 90º. This technique creates weight and bulk. ' + GRAD_SWAP },
    layers: { name: 'Layers', hex: '#7B6CF0', text: 'The hair is held out, from where it lives, 90º or Greater. This technique encourages the interior hair to move. It also removes weight and bulk.' }
  };
  M.PANEL = { // 2.1·01 area panels
    none: { tag: 'INTERIOR & EXTERIOR', text: 'When designing a haircut, we must consider the interior and the exterior silhouettes.' },
    fringe: { tag: 'EXTERIOR · 1 OF 3', text: 'The fringe is one of the three exterior areas. There are many ways to create a fringe. Most of the time, you\'ll create the fringe with a round or square line technique. The fringe can also be created with graduation.' },
    faceframe: { tag: 'EXTERIOR · 2 OF 3', text: 'The face frame is one of the three exterior areas. Most of the time, you\'ll create the face-frame with a diagonal line technique. The face-frame can also be created with texturizing techniques, such as slide-cutting.' },
    length: { tag: 'EXTERIOR · 3 OF 3', text: 'The length is one of the three exterior areas. Most of the time, you\'ll create the length with a round, square or diagonal line technique. The length can also be created with graduation sometimes.' },
    interior: { tag: 'INTERIOR SILHOUETTE', text: 'Layers and graduation live in the interior silhouette' }
  };
  // Quizzes: wireframe DRAFTS (not marked final), shown inside a dashed INSTRUCTOR frame. Michael approves all quiz copy.
  M.Q21 = [
    { tag: '', prompt: "You're designing a layered haircut. Where is most of the design?", opts: ['Interior', 'Exterior'], a: 0, row: true, diagram: true,
      right: 'Correct', rightWhy: 'Layers and graduation put the majority of the design in the interior.',
      wrong: 'Not quite. Try again.', wrongWhy: 'The exterior is where lines live. Layers and graduation put the majority of the design in the interior.',
      back: '2.1-03', backLabel: 'See Where the design lives again ›' },
    { tag: '', prompt: 'Which is not one of the three exterior areas?', opts: ['Fringe', 'Face Frame', 'Interior', 'Length'], a: 2,
      right: 'Correct', rightWhy: 'The exterior is the fringe, face frame and length. The interior is its own silhouette.', rightDrawing: true,
      wrong: 'Not quite — here is the principle.', wrongWhy: PH('INSTRUCTOR', 'wrong-answer principle for 2.1 question 2 (none in the wireframe)'),
      back: '2.1-01', backLabel: 'See Interior & Exterior Silhouettes again ›' }
  ];
  var ARC = { back: '2.2-02', backLabel: 'Practise: The Elevation Arc ›' }, LAB = { back: '2.2-03', backLabel: 'Practise: Nine-Silhouette Lab ›' };   // m2-c (Proof #33): › like the other links
  function q22(tag, prompt, opts, a, why, area) { var o = { tag: tag, prompt: prompt, opts: opts, a: a, rightWhy: why, wrongWhy: why, right: 'Correct.', wrong: 'Not quite — here is the principle.' }; o.back = area.back; o.backLabel = area.backLabel; return o; }
  M.Q22 = [
    q22('IDENTIFY', 'The hair is held down from where it lives, at 0°. Which technique is this?', ['Lines', 'Graduation', 'Layers'], 0, 'Lines: held down from where it lives at 0°. The maximum amount of weight and bulk, with NO interior movement.', ARC),
    q22('PREDICT', 'A section is held out from where it lives at 45°. What happens to the weight?', ['Diffused — weight and bulk are removed', 'Condensed — weight and bulk are created', 'Unchanged — 45° has no effect on weight'], 1, 'Anything held out less than 90° is Graduation. It creates weight and bulk. ' + GRAD_SWAP, ARC),
    q22('DECIDE', 'Your client wants the interior hair to move and less bulk. Where does your elevation need to be?', ['At 0°', 'Less than 90°', '90° or greater'], 2, 'Layers — 90° or greater — encourage the interior hair to move and remove weight and bulk.', ARC),
    q22('UNDERSTAND', 'A silhouette is made up of which two things?', ['A shape and an elevation', 'A length and a texture', 'A section and a guide'], 0, 'Silhouettes are made up of 3 basic Shapes (Square, Round, Triangle) and Elevation (Lines, Graduation, Layers).', LAB),
    q22('DECIDE', 'You have a Square · Lines silhouette. Which single change gives you Square · Layers?', ['Change the shape to Round', 'Raise the elevation to 90° or greater', 'Lower the elevation to less than 90°'], 1, 'The shape stays Square. Only the elevation moves — from 0° (Lines) to 90° or greater (Layers). One variable, a different silhouette.', LAB),
    q22('UNDERSTAND', 'Where do layers happen?', ['In the perimeter', 'A little in the interior', 'Outside, to create the silhouette'], 2, 'Lines happen in the perimeter. Graduation happens a little in the interior. Layers happen outside to create the silhouette.', LAB),
    q22('PREDICT', 'Your client tilts her head forward. What happens to the elevation lines?', ['They stay where they are', 'They tilt forward with the head', 'They no longer apply'], 1, 'The lines are not stuck on the head. If the head tilts forward, so do these lines.', ARC)
  ];
  M.R22 = { all: 'You can read shape and elevation as separate decisions. That is the foundation for Module 3.', some: 'Revisit the area below, then retake the check. Completion reflects understanding, not time spent.' };
  function q23(tag, prompt, opts, a, why, clip) { return { tag: tag, prompt: prompt, opts: opts, a: a, rightWhy: why, wrongWhy: why, right: 'Right.', wrong: 'Not quite. Here’s the principle.', clip: clip, back: '2.3-02', backLabel: 'See Plane in. Silhouette out. again ›', topic: tag.charAt(0) + tag.slice(1).toLowerCase() }; }
  M.Q23 = [
    q23('SQUARE', 'The hair is directed out 90° from which plane?', ['Invisible Horizontal Plane', 'Invisible Vertical Plane'], 1, 'These are Vertical Layers. Square Layers are made up of Vertical Layers and Horizontal Layers.', 'Vertical Layers 2D clip'),
    q23('ROUND', 'Round Layers: the hair is held out from where it lives…', ['Less than 90°', '90° or greater', '0°, at natural fall'], 1, 'The hair is held out from where it lives 90° or greater. This technique encourages the interior hair to move. It also removes weight and bulk.', 'Round Layers 2D clip'),
    q23('SQUARE', 'In Square Layers, corners will be seen as…', ['Movement and texture', 'Bulk/weight in the design', 'Removed weight'], 1, 'Corners will be seen as bulk/weight in the design. The corner can be softened with texturing techniques or simply rounding it.', 'Horizontal Layers 2D clip'),
    q23('TRIANGLE', 'In this design, where will the shorter hair produce a lot of movement and texture?', ['Interior Silhouette (crown area)', 'Exterior Silhouette'], 0, 'The shorter hair in the Interior Silhouette (crown area) will produce a lot of movement and texture. The longer lengths will create weight/bulk in the Exterior Silhouette.', 'Prism Layers 2D clip')
  ];
  M.REVEAL23 = { // Compass R4 (question then reveal). Answers: transcript / canvas words.
    round: [{ q: PH('INSTRUCTOR', 'question for Round Layers, effect 1'), a: 'This technique encourages the interior hair to move.' }, { q: PH('INSTRUCTOR', 'question for Round Layers, effect 2'), a: 'It also removes weight and bulk.' }],
    square: [{ q: PH('INSTRUCTOR', 'question for Square Layers, result 1'), a: 'Encourages the interior hair to move.' }, { q: PH('INSTRUCTOR', 'question for Square Layers, result 2'), a: 'Produces corner.' }]
  };
  M.CORNERS = 'Corners will be seen as bulk/weight in the design. The corner can be softened with texturing techniques or simply rounding it.';
  M.TRI_NOTE = 'When designing triangles on the head be aware of the weight distribution in the design. When performing diagonals hand and body positions are very important.';
  M.TRI_PTS = { none: ['Notice in this diagram…', 'Tap a point to see what the length does.'], interior: ['1 · Interior Silhouette (crown area)', 'The shorter hair will produce a lot of movement and texture.'], exterior: ['2 · Exterior Silhouette', 'The longer lengths will create weight/bulk.'] };
  M.BARS = { // Compass s1: [segment, fill of that segment]
    '2.1-01': [1, 1], '2.1-02': [2, 1], '2.1-03': [3, 1], '2.1-04': [4, .5], '2.1-05': [4, 1],
    '2.2-01': [1, 1], '2.2-02': [2, .2], '2.2-03': [2, .4], '2.2-04': [2, .6], '2.2-05': [2, .8], '2.2-06': [2, 1], '2.2-07': [3, .5], '2.2-08': [3, 1], '2.2-09': [4, .5], '2.2-10': [4, 1],
    '2.3-01': [1, 1], '2.3-02': [2, 1], '2.3-03': [3, 1 / 3], '2.3-04': [3, 2 / 3], '2.3-05': [3, 1], '2.3-06': [4, .5], '2.3-07': [4, 1]
  };
})();
