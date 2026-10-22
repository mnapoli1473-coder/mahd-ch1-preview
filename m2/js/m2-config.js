/* MAhD Module 2 (build m2-d). Every default that waits on Michael lives here, so it is one edit to change. */
window.M2_CONFIG = {
  build: 'm2-d',
  storeKey: 'mahd.m2.v1',              // Module 2's own save. Never touches mahd.ch1.v1.
  lesson21Title: 'Mapping A Haircut',  // OPEN: "Mapping A Haircut" / "Mapping a Haircut" / ... (handoff s8 #3)
  locks: 'open',                       // 'open' = all three open for testing; 'sequential' = Streak option A (2.2 after 2.1, 2.3 after 2.2)
  completeGoesTo: { '2.1': 'path', '2.2': 'path', '2.3': 'path' }, // 'path' or a screen id, e.g. '22-1' (OPEN #7, #30)
  wrongShowsRight: false,              // m2-b: Compass A04 — a first miss never shows the right answer
  missesBeforeAnswer: 2,               // Compass A04 (default, pending Michael): the 2nd miss shows the right answer + CONTINUE; no 3rd try
  wrongHint: 'Not quite — here is the principle.', // Compass R2/A04 hint line, used on every Module 2 quiz miss
  firstMissLine: '',                   // m2-d (Proof N2): 1st-miss panel heading. '' = none. The canvas copy has no standalone 'Not quite.' (only 'Not quite. Try again.' / 'Not quite. Here’s the principle.'), so none is shown
  allowRetry: true,                    // a first miss can be retried once
  sound: false,                        // no sound (The Don confirmed: none)
  transitions: 'instant',              // instant screen changes until Glide's motion file lands
  recap22NeedsCheck: true,             // Streak Q6 default: six ticks AND the knowledge check
  observe23NeedsAll: false,            // Streak Q7 default: Continue works before all 5 chapters
  scoreCounts: 'firstTry',             // Streak s5: X/Y = right on the first tap
  elevationDiagram: 'book',            // 'book' = Glass droppedImage-63 (clean, no 'discourages' text) | 'schematic' = m2-a SVG redraw
  squareModels: 'book',                // Glass pick, pending Michael: 'book' (90FromVerticalBACK / 90FromHorizontalTOP) | 'ch1' (Michael's a/b/c, not copied in -> placeholder)
  outFromTheHead: 'light',             // m2-c (Glass 5:27 PM): 'light' = OutFromTheHead_light.glb (30,166 tris) | 'original' (86,608 tris, kept on disk, not loaded)
  spin3d: true,                        // m2-c: every 3D head turns slowly by itself (Chapter 1 1.1 rule); first touch stops it for good on that view; Reduce Motion = none
  resetParam: 'reset'                  // ?reset=1 clears mahd.m2.v1 only
};
/* Motion (GLIDE-MODULE-2-MOTION.md). Only CONFIRMED items are built; PROPOSED / OPEN timings stay instant (0). */
window.M2_MOTION = {
  screenOut: 300, screenIn: 300,          // CH1-D, approved
  reducedScreen: 150, reducedFade: 150,    // Reduce Motion: nothing auto-plays, fades 150 ms
  sweep: { passes: 3, hold: 400, travel: 3100, settle: 1100, rest: 45 },  // A1, 12,000 ms total
  slide: 450,                              // A2 buttons / zone taps
  a3Return: 3000,                          // A3 return 3 s after the 4th different tap
  confetti: 2400,                          // A6, played once, then rest
  a3Fade: 0, a4Fade: 0, a5Swap: 0, a9Tick: 0  // proposed timings: instant until OK'd
};
