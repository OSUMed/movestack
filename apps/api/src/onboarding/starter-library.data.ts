// Generated from the MoveStack Starter Library seed spec (v1.1).
// Educational onboarding seed data only - not a personalized program.
// Regenerate by hand if the source spec changes; do not hand-edit prose here
// without also updating the source spec it was derived from.

export interface StarterLibraryExercise {
  key: string;
  name: string;
  collections: string[];
  category: string;
  description: string;
  coachingNotes: string;
  equipment: string;
  starterDose: string;
  easierVariation: string;
  progression: string;
  sourceUrl: string;
  sourceProvider: string;
  sourceTitle: string;
  sourceScope: string;
  sourceCaveat: string | null;
}

export interface StarterLibraryCollection {
  name: string;
  description: string;
}

export interface StarterGuideLink {
  label: string;
  title: string;
  provider: string;
  url: string;
  description: string;
}

export interface StarterGuide {
  title: string;
  subtitle: string;
  sourceAttribution: string;
  featuredGuide: StarterGuideLink;
  secondaryGuide: StarterGuideLink;
  steps: string[];
  footnote: string;
}

export const STARTER_LIBRARY_COLLECTIONS: StarterLibraryCollection[] = [
  {
    name: 'Starter Set',
    description:
      'Mobility, balance, trunk control, and accessible strengthening.',
  },
  {
    name: 'Workout Set',
    description:
      'Foundational full-body strength and unilateral movement patterns.',
  },
];

export const STARTER_LIBRARY_EXERCISES: StarterLibraryExercise[] = [
  {
    key: 'starter-01',
    name: '90/90 Hip Rotations',
    collections: ['Starter Set'],
    category: 'Hip rotation mobility',
    description:
      'Sit with both knees bent around 90 degrees, rotate your knees to the opposite side while staying tall and move within a comfortable range.',
    coachingNotes:
      'Move from your hips; use your hands for support rather than forcing the position.',
    equipment: 'Floor or cushion',
    starterDose: '1–2 sets of 5–8 controlled switches each direction.',
    easierVariation: 'Support hands behind you or sit on a cushion.',
    progression:
      'Pause at each end position and gradually use less hand support.',
    sourceUrl: 'https://e3rehab.com/how-to-improve-your-hip-range-of-motion/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Hip Range of Motion — includes 90/90 practice',
    sourceScope: 'exercise-related guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-02',
    name: 'Knee-to-Wall Ankle Rocks',
    collections: ['Starter Set'],
    category: 'Ankle dorsiflexion mobility',
    description:
      'In a staggered stance with the front foot flat, move the knee forward over the toes toward a wall; return smoothly.',
    coachingNotes: 'Keep your heel heavy and work through a tolerable range.',
    equipment: 'Wall',
    starterDose: '1–2 sets of 8–12 repetitions per side.',
    easierVariation: 'Reduce distance from the wall and use hand support.',
    progression: 'Increase range or add a brief pause near end range.',
    sourceUrl: 'https://e3rehab.com/ankle-dorsiflexion/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Improving Ankle Dorsiflexion',
    sourceScope: 'exercise-related guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-03',
    name: 'Open Book Thoracic Rotations',
    collections: ['Starter Set'],
    category: 'Upper back rotational mobility',
    description:
      'Lie on your side with hips and knees bent, reach the top arm across your body, and rotate your upper back open toward the other side.',
    coachingNotes:
      'Let your upper back rotate; keep the movement comfortable rather than pulling on the shoulder.',
    equipment: 'Mat or floor',
    starterDose: '1–2 sets of 6–10 slow repetitions per side.',
    easierVariation: 'Place a pillow under the head and shorten the rotation.',
    progression: 'Pause briefly at a comfortable end position.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/exercise-library/',
    sourceProvider: 'ACE',
    sourceTitle: 'Exercise Library — browse mobility exercises',
    sourceScope: 'general exercise library',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-04',
    name: 'Wall Slides',
    collections: ['Starter Set'],
    category: 'Shoulder elevation and control',
    description:
      'Stand facing a wall with forearms or hands against it; slide arms upward as comfortably as possible and return.',
    coachingNotes: 'Reach upward smoothly without forcing a painful position.',
    equipment: 'Wall',
    starterDose: '1–2 sets of 8–12 repetitions.',
    easierVariation: 'Reduce the height and stay closer to the wall.',
    progression:
      'Increase comfortable range or add light band resistance when appropriate.',
    sourceUrl: 'https://e3rehab.com/shoulder-range-of-motion/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Improving Shoulder Range of Motion',
    sourceScope: 'exercise-related guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-05',
    name: 'Band Shoulder External Rotation',
    collections: ['Starter Set'],
    category: 'Rotator cuff strengthening',
    description:
      'With your elbow bent at 90 degrees near your side, rotate your forearm outward against light band tension, then return under control.',
    coachingNotes:
      'Keep your upper arm relatively still; work in a comfortable range.',
    equipment: 'Light resistance band',
    starterDose: '2 sets of 8–15 repetitions per side.',
    easierVariation:
      'Use lighter resistance or an isometric hold against a wall.',
    progression:
      'Gradually increase resistance or move to a supported elevated-arm variation.',
    sourceUrl: 'https://e3rehab.com/rotator-cuff-exercises/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Rotator Cuff Exercises',
    sourceScope: 'exercise-related guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-06',
    name: 'Tripod Foot Balance',
    collections: ['Starter Set'],
    category: 'Foot awareness and balance',
    description:
      'Stand with weight distributed across heel, base of big toe, and base of little toe; hold steady, then try brief single-leg balances.',
    coachingNotes:
      'Keep all three contact points grounded without clawing the toes.',
    equipment: 'Floor, optional chair',
    starterDose: '2–3 bouts of 20–30 seconds per side.',
    easierVariation: 'Hold a chair or keep both feet grounded.',
    progression: 'Reduce hand support or add controlled reaches.',
    sourceUrl: 'https://e3rehab.com/how-to-improve-balance/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Improve Balance, Strength and Prevent Falls',
    sourceScope: 'related balance guide',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-07',
    name: 'Single-Leg Balance',
    collections: ['Starter Set'],
    category: 'Balance and lower-limb control',
    description:
      'Stand on one leg with a soft knee and tall posture; balance while keeping the pelvis and foot controlled.',
    coachingNotes:
      'Choose a challenge that is difficult enough to practice but safe enough to repeat.',
    equipment: 'Floor, optional chair',
    starterDose: '2–3 holds of 20–40 seconds per side.',
    easierVariation: 'Use fingertips on a wall or chair.',
    progression: 'Add head turns, gentle reaches, or a controlled knee drive.',
    sourceUrl: 'https://e3rehab.com/how-to-improve-balance/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Improve Balance, Strength and Prevent Falls',
    sourceScope: 'related balance guide',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-08',
    name: 'Dead Bug',
    collections: ['Starter Set'],
    category: 'Trunk control and anti-extension',
    description:
      'Lie on your back with knees and hips bent; slowly lower an opposite arm and leg, return, and alternate sides.',
    coachingNotes:
      'Only lower as far as you can control without an unwanted change in trunk position.',
    equipment: 'Mat',
    starterDose: '2 sets of 6–10 repetitions per side.',
    easierVariation: 'Move only the arms or alternate heel taps.',
    progression: 'Straighten the leg farther or add light external resistance.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/exercise-library/body-part/abs/rectus-abdominus(abs)/',
    sourceProvider: 'ACE',
    sourceTitle: 'Exercise Library — Core',
    sourceScope: 'general exercise library',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-09',
    name: 'Bird Dog',
    collections: ['Starter Set'],
    category: 'Trunk stability and coordination',
    description:
      'From hands and knees, reach one arm and the opposite leg outward, pause, return, and switch sides.',
    coachingNotes:
      'Reach long and keep the pelvis reasonably steady rather than lifting the leg high.',
    equipment: 'Mat',
    starterDose: '2 sets of 6–8 controlled repetitions per side.',
    easierVariation: 'Move only one limb at a time.',
    progression: 'Add longer holds or a light resistance band.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/blog/6594/ace-s-kick-start-workout-a-week-by-week-3-month-exercise-program/',
    sourceProvider: 'ACE',
    sourceTitle: 'Kick-Start Workout — Bird Dog',
    sourceScope: 'exercise-related guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-10',
    name: 'Glute Bridge',
    collections: ['Starter Set'],
    category: 'Hip extension strengthening',
    description:
      'Lie on your back with knees bent and feet planted; lift the hips by extending through the hips, then lower slowly.',
    coachingNotes:
      'Aim for comfortable hip extension without forcing your back into a large arch.',
    equipment: 'Mat',
    starterDose: '2 sets of 8–15 repetitions.',
    easierVariation: 'Use a smaller range or an isometric hold.',
    progression: 'Add load or progress toward single-leg bridges.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/blog/6594/ace-s-kick-start-workout-a-week-by-week-3-month-exercise-program/',
    sourceProvider: 'ACE',
    sourceTitle: 'Kick-Start Workout — Glute Bridge',
    sourceScope: 'exercise-related guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-11',
    name: 'Squat to Chair',
    collections: ['Workout Set'],
    category: 'Squat pattern and lower-body strength',
    description:
      'Stand in front of a chair, bend at hips and knees to lightly touch the seat, then stand tall.',
    coachingNotes:
      'Use the chair as a depth guide; keep pressure through your feet.',
    equipment: 'Chair, optional dumbbell',
    starterDose: '2–3 sets of 6–12 repetitions.',
    easierVariation: 'Use a higher chair or light hand support.',
    progression: 'Lower the chair height or hold a dumbbell at the chest.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/exercise-library/equipment/no-equipment/',
    sourceProvider: 'ACE',
    sourceTitle: 'Exercise Library — Bodyweight Squat',
    sourceScope: 'related exercise library',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-12',
    name: 'Romanian Deadlift',
    collections: ['Workout Set'],
    category: 'Hip hinge and posterior-chain strength',
    description:
      'With soft knees, push the hips back as the weights travel near the legs, then return to standing by extending the hips.',
    coachingNotes:
      'Find the hinge at your hips; choose a range you can control.',
    equipment: 'Dumbbells or kettlebell',
    starterDose: '2–3 sets of 6–12 repetitions.',
    easierVariation: 'Practice an unloaded hinge with hands on hips.',
    progression: 'Increase load or use a slower lowering phase.',
    sourceUrl: 'https://e3rehab.com/how-to-perform-romanian-deadlifts-rdls/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'How to Perform Romanian Deadlifts',
    sourceScope: 'specific exercise guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-13',
    name: 'Split Squat',
    collections: ['Workout Set'],
    category: 'Single-leg biased squat strength',
    description:
      'Take a staggered stance, lower vertically by bending both knees, then stand without changing your foot positions.',
    coachingNotes:
      'Keep your balance first; adjust stance width and depth to your comfort.',
    equipment: 'Floor, optional support or weights',
    starterDose: '2 sets of 6–10 repetitions per side.',
    easierVariation: 'Hold a support or use a shallower range.',
    progression: 'Increase depth or add dumbbells.',
    sourceUrl: 'https://e3rehab.com/how-to-perform-split-squats/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'How to Perform Split Squats',
    sourceScope: 'specific exercise guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-14',
    name: 'Step-Up',
    collections: ['Workout Set'],
    category: 'Single-leg strength and control',
    description:
      'Step one foot onto a stable platform, rise onto it, then step down slowly and repeat before switching sides.',
    coachingNotes:
      'Choose a step height that lets you drive through the working leg with control.',
    equipment: 'Low stable step',
    starterDose: '2 sets of 6–10 repetitions per side.',
    easierVariation: 'Use a lower step or hand support.',
    progression: 'Increase height modestly or add dumbbells.',
    sourceUrl: 'https://e3rehab.com/how-to-improve-balance/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Improve Balance, Strength and Prevent Falls',
    sourceScope: 'related functional-strength guide',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-15',
    name: 'Supported Single-Leg RDL',
    collections: ['Workout Set'],
    category: 'Balance and unilateral hip hinge',
    description:
      'Stand on one leg while lightly holding a support; hinge at the hip as the free leg reaches backward, then return upright.',
    coachingNotes:
      'Keep the movement a hip hinge rather than twisting the pelvis.',
    equipment: 'Wall or chair, optional dumbbell',
    starterDose: '2 sets of 6–10 repetitions per side.',
    easierVariation: 'Use more hand support or touch the free toes behind you.',
    progression: 'Use less support or add a light weight.',
    sourceUrl: 'https://e3rehab.com/cai/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Chronic Ankle Instability — Supported Single-Leg RDL',
    sourceScope: 'exercise progression in rehab guide',
    sourceCaveat: null,
  },
  {
    key: 'starter-16',
    name: 'Standing Calf Raise',
    collections: ['Workout Set'],
    category: 'Calf and ankle strength',
    description:
      'Rise onto the balls of your feet and lower your heels slowly with control.',
    coachingNotes: 'Use your full comfortable range rather than bouncing.',
    equipment: 'Floor, optional step or wall',
    starterDose: '2–3 sets of 10–15 repetitions.',
    easierVariation: 'Use both legs with hand support.',
    progression: 'Progress to single-leg raises or add load.',
    sourceUrl: 'https://e3rehab.com/how-to-improve-balance/',
    sourceProvider: 'E3 Rehab',
    sourceTitle: 'Improve Balance, Strength and Prevent Falls',
    sourceScope: 'related strength guide',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-17',
    name: 'Incline Push-Up',
    collections: ['Workout Set'],
    category: 'Horizontal push strength',
    description:
      'Place hands on a stable elevated surface, lower your chest toward it, then push away to return.',
    coachingNotes:
      'Keep a comfortable body line and control the lowering phase.',
    equipment: 'Stable counter or bench',
    starterDose: '2–3 sets of 6–12 repetitions.',
    easierVariation: 'Use a higher surface.',
    progression: 'Gradually lower the surface or progress to floor push-ups.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/exercise-library/equipment/no-equipment/',
    sourceProvider: 'ACE',
    sourceTitle: 'Exercise Library — Push-up Variations',
    sourceScope: 'related exercise library',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-18',
    name: 'Resistance-Band Row',
    collections: ['Workout Set'],
    category: 'Horizontal pull and upper-back strength',
    description:
      'Pull a securely anchored band toward your ribcage, then extend the arms under control.',
    coachingNotes:
      'Move through your shoulder and elbow, without jerking the trunk.',
    equipment: 'Resistance band and secure anchor',
    starterDose: '2–3 sets of 8–15 repetitions.',
    easierVariation: 'Use a lighter band or shorten range.',
    progression: 'Use a stronger band or a cable/dumbbell row.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/exercise-library/',
    sourceProvider: 'ACE',
    sourceTitle: 'Exercise Library — Pulling Exercises',
    sourceScope: 'general exercise library',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-19',
    name: 'Dumbbell Overhead Press',
    collections: ['Workout Set'],
    category: 'Vertical push strength',
    description:
      'From shoulder height, press dumbbells overhead through a comfortable path, then lower slowly.',
    coachingNotes:
      'Keep control of the ribs and press only as high as comfortable.',
    equipment: 'Light dumbbells',
    starterDose: '2 sets of 6–12 repetitions.',
    easierVariation: 'Press one arm at a time or use lighter weights.',
    progression:
      'Progress load gradually or use a standing version if starting seated.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/exercise-library/',
    sourceProvider: 'ACE',
    sourceTitle: 'Exercise Library — Shoulder Exercises',
    sourceScope: 'general exercise library',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
  {
    key: 'starter-20',
    name: 'Suitcase Carry',
    collections: ['Workout Set'],
    category: 'Grip and anti-side-bend trunk strength',
    description:
      'Stand tall holding a weight in one hand; walk steadily, then switch sides.',
    coachingNotes:
      'Stay tall and resist leaning toward or away from the weight.',
    equipment: 'One dumbbell or kettlebell',
    starterDose: '2–3 carries of 20–40 seconds per side.',
    easierVariation: 'Use a lighter load or shorter walk.',
    progression: 'Increase load or distance while retaining control.',
    sourceUrl:
      'https://www.acefitness.org/resources/everyone/exercise-library/',
    sourceProvider: 'ACE',
    sourceTitle: 'Exercise Library — Loaded Carries',
    sourceScope: 'general exercise library',
    sourceCaveat:
      'This link contains a broader movement or exercise-library resource, not necessarily an exact tutorial for this variation.',
  },
];

export const STARTER_GUIDE: StarterGuide = {
  title: 'Your Starter Guide',
  subtitle: 'Learn a movement, try it, and build your own routine.',
  sourceAttribution: 'Educational resources from E3 Rehab and ACE',
  featuredGuide: {
    label: 'Explore the movement guide',
    title: 'How to Improve Balance, Strength, and Prevent Falls',
    provider: 'E3 Rehab',
    url: 'https://e3rehab.com/how-to-improve-balance/',
    description:
      'Approachable explanations and exercise demonstrations to help you get moving.',
  },
  secondaryGuide: {
    label: 'Browse exercise tutorials',
    title: 'ACE Exercise Library',
    provider: 'ACE',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/',
    description: 'Browse step-by-step exercise guidance and photos.',
  },
  steps: [
    'Pick 2–4 exercises from Starter Set or Workout Set.',
    'Open an exercise to read its coaching cues and optional source guide.',
    'Add exercises to Today or Focus Basket and try them.',
    'Set your own weekly practice targets when ready.',
  ],
  footnote:
    'Sample general exercises, not a personalized rehabilitation program. Practice history starts empty.',
};
