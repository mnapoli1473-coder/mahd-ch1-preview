
/* MAhD learning app: Haircut by Design Fundamentals, Chapter 1 content.
 * Every teaching line here is copied word for word from the approved plans:
 *   /workspace/fundamentals-videos/LESSON-1.1-ONE-PAGE-PLAN.md (FINAL LESSON 1.1 FLOW)
 *   /workspace/fundamentals-videos/LESSON-1.2-ONE-PAGE-PLAN.md
 *   /workspace/fundamentals-videos/LESSON-1.3-ONE-PAGE-PLAN.md
 *   /workspace/fundamentals-videos/CHAPTER-1-TEST-PLAN.md
 * plus Michael's approvals relayed on 2026-10-08 (end lines, pass screen, Q7 answers),
 * plus Michael's round-1 changes (ch1-e), word for word: /workspace/ch1-feedback/CHANGES-ROUND-1-APPROVED.md
 * (1.1 intro; 1.2 intro, vertical-line text, hero, last screen). 1.3 and the test are unchanged.
 * Do not edit wording here without Glass / Michael approval.
 * Anything still missing is a visible GLASS placeholder (bracketed, starting with "GLASS:").
 */
(function () {
  'use strict';

  var HERO_LINE = "All the lines we cut, all the angles we're cutting, are relevant to these lines or planes.";

  // Q7 right answer kept in ONE constant (Michael confirmed 2026-10-08; plan file updated).
  var Q7_RIGHT = 'It moves with the head and stays 90 degrees out from the plane.';

  window.MAHD_CONTENT = {
    courseName: 'Haircut by Design Fundamentals',
    chapter: { label: 'Chapter 1', title: 'The Head', accentWord: 'Head' },

    // Lesson-plan titles (Kajabi titles differ slightly; see BUILD-NOTES open questions).
    lessons: {
      '1.1': { num: '1.1', title: 'Bones of the Head' },
      '1.2': { num: '1.2', title: 'Invisible Lines' },
      '1.3': { num: '1.3', title: 'Invisible Planes' },
      'test': { num: '', title: 'Chapter 1 Test' },
      // 21-b: Lesson 2.1. Title exactly "Mapping a Haircut" (Michael)
      '2.1': { num: '2.1', title: 'Mapping a Haircut' }
    },

    module2: { label: 'Module 2', title: '9 Core Silhouettes' },

    l11: {
      warmupLabel: "Let's see what you already know",
      warmup: [
        { zone: 'crown', line: 'Tap the Crown.' },
        { zone: 'occipital', line: 'Tap the Occipital.' },
        { zone: 'nape', line: 'Tap the Nape.' }
      ],
      // ch1-e, round 1 change 1 (approved 2026-10-09)
      intro: "Knowing the bones of the head is an important step when designing a haircut. Later we'll work in specific zones, so it's important to learn where each one is.",
      // Order is locked: Frontal, Top, Crown, Occipital, Nape, Parietal Ridge. Names only.
      zones: [
        { zone: 'frontal', name: 'Frontal' },
        { zone: 'top', name: 'Top' },
        { zone: 'crown', name: 'Crown' },
        { zone: 'occipital', name: 'Occipital' },
        { zone: 'nape', name: 'Nape' },
        { zone: 'parietal', name: 'Parietal Ridge' }
      ],
      end: 'Now you know the bones of the head. Next: invisible lines.'
    },

    // ch1-e, round 1 changes 2-6 (approved 2026-10-09). The Floor vs Head screen is removed (change 4).
    l12: {
      intro: "When designing a haircut, it's important to imagine invisible vertical and horizontal lines on the head. Pretend they are cemented onto the head, so if the client moves their head forward or side to side, the invisible vertical and horizontal lines will follow the head.",
      vertical: "Imagine an invisible vertical line that runs through the head, and pretend it's cemented to the head.",
      hero: "All the angles we're cutting are relevant to these invisible lines or planes.",
      end: "Key takeaway: the invisible vertical line is cemented to the head. All the angles we're cutting are relevant to these invisible lines or planes. Next: invisible planes."
    },

    l13: {
      intro: 'Now we also have invisible planes.',   // ch1-j (Michael): the old extra words are gone from every 1.3 screen that shows this sentence
      // ch1-i (Michael round 3): the planes screen; four new screens
      planes: 'Now we also have invisible planes.',
      vOut: '90\u00B0 out from the Invisible Vertical Plane',
      hUp: '90\u00B0 up from the Invisible Horizontal Plane',
      hDown: '90\u00B0 down from the Invisible Horizontal Plane',
      keyPoint: 'Visualize these planes and lines, so when we build the haircut, we have a reference point of a starting point.',
      hero: HERO_LINE,
      end: 'Time to test what you know.'
    },

    // 21-a: Lesson 2.1, every line word for word from /workspace/fundamentals-videos/LESSON-2.1-ONE-PAGE-PLAN.md (approved by Michael 2026-10-10)
    l21: {
      ideas: [
        'Red means silhouette. It shows the shape and where you cut your design line.',
        'Blue means sectioning and the direction of the hair section.',
        'Four words to know: shape, vertical section, design line, sub-section.',
        'Every haircut has an interior and a perimeter. Layers and graduation live in the interior. Lines live in the fringe, face frame and length.'
      ],
      // box names are the chart's own names (video), lines are the approved roadmap lines, in order
      roadmap: [
        { name: 'Silhouette', line: 'Start here. Your silhouette is elevation and shape.' },
        { name: 'Elevation', line: 'Layers, graduation or line.' },
        { name: 'Shape', line: 'Square, circle or triangle. Combine and reshape them to suit your client.' },
        { name: 'Sectioning', line: 'Vertical, horizontal or diagonal.' },
        { name: 'Direction', line: 'On base, forward directed or backward directed.' },
        { name: 'Length', line: 'From the scalp to the silhouette design line.' },
        { name: 'Cutting Technique', line: 'Scissor or razor.' },
        { name: 'Optional', line: 'Texturizing, finishing and styling.' }
      ],
      hero: 'Layers, graduation and lines are not haircuts. They are your ingredients. Always start with your roadmap: the silhouette first.',
      // labels of the interior / perimeter drawing and the elevation labels (the chart's own words)
      draw: { fringe: 'Fringe', interior: 'Interior', faceFrame: 'Face Frame', length: 'Length' },
      elevation: ['Layers', 'Graduation', 'Line']
    },

    test: {
      label: 'Chapter 1 Test',
      passBig: '100 percent.',
      passSmall: "You've got your starting point. Every angle you direct the hair is relevant to these lines and planes.",
      retrySmall: "Almost there. Let's try the ones you missed.",
      questions: [
        { id: 'q1', kind: 'pick', visual: 'bones',
          q: 'What should you think about when designing the top?',
          right: 'How the top connects with the front, sides, and crown.',
          // Wrong options: 1.1z2 prototype, word for word. CONFIRMED by Glass 2026-10-08.
          wrong: ["How quickly the client's hair grows.",
                  'How much product the client uses.'] },
        { id: 'q2', kind: 'pick', visual: 'bones',
          q: 'What should you look at around the crown before cutting?',
          right: 'How the hair changes direction and how that affects the shape of the haircut.',
          wrong: ['How many hairs grow from each follicle.',
                  "How dark or light the client's hair is."] },
        { id: 'q3', kind: 'pick', visual: 'bones',
          q: "Why can't you treat the occipital area the same on every client?",
          right: 'Because it can stick out more on one person and be flatter on another.',
          wrong: ['Because everyone has a different hair color.',
                  'Because the hair always grows longer at the back.'] },
        { id: 'q4', kind: 'pick', visual: 'bones',
          q: 'What should you look at before designing the perimeter?',
          right: 'The growth patterns and the shape of the neck and nape.',
          // Wrong options: 1.1z2 lines 3778 and 3780 (confirmed by Glass 2026-10-08).
          wrong: ["The client's hair color and texture.",
                  'How much hair the client has on top.'] },
        { id: 'q5', kind: 'pick', visual: 'bones',
          q: 'Why is it important to look at the parietal area?',
          right: 'It helps you know where the head is widest and how the shape moves around it.',
          wrong: ['It tells you which side of the head grows hair faster.',
                  'It shows you how the hair will look after it is colored.'] },
        { id: 'q6', kind: 'yesno', visual: 'poleline',
          q: 'Is the line 90 degrees out from the head?',
          // 1.3y slide 1 (head upright in profile, line 90 degrees out from the head): correct = Yes.
          // Michael decided via Glass, 2026-10-08 (build ch1-c). Slide 2 is no longer used.
          rightYes: true },
        { id: 'q7', kind: 'pick', visual: 'planes',
          q: "If the head moves, what happens to the hair that's directed 90 degrees out from a plane?",
          right: Q7_RIGHT,
          // Approved by Michael 2026-10-08, word for word.
          wrong: ["It stays where it was. The head moves, but the hair doesn't.",
                  'It stays parallel to the floor.'] }
      ]
    },

    // UX copy (Compass / Slick drafts, not teaching content).
    ui: {
      start: 'Start',
      continue: 'Continue',
      resume: 'Resume',
      next: 'Next',
      done: 'Done',
      yes: 'Yes',
      no: 'No',
      tryAgain: 'Try again',
      backToPath: 'Back to path',
      loading: 'Loading head\u2026',
      error3d: "The 3D head didn't load. Your place is saved.",
      opensAfter: 'Opens after ',
      exitLabel: 'Exit and save your place'
    }
  };
})();

