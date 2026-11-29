/**
 * MoveStack Foundations - an optional, opinionated starter pack for keeping
 * a strong, mobile, stable and coordinated body. Physical maintenance and
 * consistency, not rehabilitation or a progressive curriculum.
 *
 * Everything here is ordinary MoveStack content once installed: collections,
 * exercises and workouts the user owns and can edit. The pack only adds a
 * `foundation` entry to collection/workout metadata (and `foundationKey` to
 * exercise metadata) so a rerun recognises what it installed.
 *
 * Content is written in MoveStack's own words as general movement guidance.
 * No external source is quoted or attributed and no video links are given.
 *
 * Priorities are product defaults, not scientific rankings - expect to tune
 * them. Bump FOUNDATIONS_VERSION when the content changes; reinstalling only
 * adds what a previous version didn't install (see foundations.service.ts).
 */

export const FOUNDATIONS_PACK = 'foundations';
export const FOUNDATIONS_VERSION = '1.0';

export interface FoundationCollectionDef {
  key: string;
  name: string;
  description: string;
  /** 1-5. Steers recommendations; never inflates coverage. */
  priority: number;
  /** Practice exposures per week that count as covered. */
  weeklyTarget: number;
}

export interface FoundationExerciseDef {
  key: string;
  name: string;
  description: string;
  notes: string;
  /** Collection keys this exercise meaningfully trains (not incidental). */
  collections: string[];
  /** Existing exercise names that are the same exercise, most preferred
   * first. Matched case/punctuation-insensitively; the first that exists
   * in the user's library is reused instead of creating a duplicate. */
  aliases?: string[];
  equipment?: string[];
}

export interface FoundationWorkoutItem {
  exercise: string;
  sets?: number;
  reps?: number;
  durationSeconds?: number;
  restSeconds?: number;
}

export interface FoundationWorkoutDef {
  key: string;
  name: string;
  description: string;
  /** Foundation collections this workout covers when completed. */
  collections: string[];
  exercises: FoundationWorkoutItem[];
}

export const FOUNDATION_COLLECTIONS: FoundationCollectionDef[] = [
  {
    key: 'foot_ankle',
    name: 'Foot & Ankle',
    description:
      'Foot control, ankle mobility and calf strength - the base everything stands on.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'hip_abduction',
    name: 'Hip Abduction',
    description: 'Outer-hip strength for a stable pelvis and knees.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'hip_adduction',
    name: 'Hip Adduction',
    description: 'Inner-thigh strength, often neglected and easily strained.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'hip_rotation',
    name: 'Hip Rotation',
    description: 'Active internal and external rotation through a full range.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'anterior_chain',
    name: 'Anterior Chain',
    description: 'Hip flexor and quadriceps strength.',
    priority: 4,
    weeklyTarget: 1,
  },
  {
    key: 'posterior_chain',
    name: 'Posterior Chain',
    description: 'Glutes, hip extension and hamstrings.',
    priority: 4,
    weeklyTarget: 1,
  },
  {
    key: 'pelvic_control',
    name: 'Pelvic Control',
    description:
      'Knowing and steering where the pelvis is, at rest and in motion.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'abdominal_trunk_strength',
    name: 'Abdominal & Trunk Strength',
    description:
      'Anterior, lateral, rotational and anti-rotational trunk strength.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'breathing_bracing',
    name: 'Breathing & Bracing',
    description:
      'Coordinating breath, abdominal pressure and trunk stability while moving - not relaxation breathwork.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'thoracic_mobility',
    name: 'Thoracic Mobility',
    description: 'Upper-back rotation and extension.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'scapular_control',
    name: 'Scapular Control',
    description: 'Moving and holding the shoulder blades with intent.',
    priority: 5,
    weeklyTarget: 1,
  },
  {
    key: 'shoulder_mobility_rotation',
    name: 'Shoulder Mobility & Rotation',
    description: 'Overhead range and active rotation of the shoulder.',
    priority: 4,
    weeklyTarget: 1,
  },
  {
    key: 'shoulder_strength',
    name: 'Shoulder Strength',
    description:
      'Rounded shoulder strength, with deliberate attention to the side and back of the shoulder.',
    priority: 4,
    weeklyTarget: 1,
  },
  {
    key: 'balance_single_leg',
    name: 'Balance & Single-leg Control',
    description: 'Standing, reaching and lowering on one leg with control.',
    priority: 5,
    weeklyTarget: 1,
  },
];

export const FOUNDATION_EXERCISES: FoundationExerciseDef[] = [
  // Foot & Ankle
  {
    key: 'foot_tripod_awareness',
    name: 'Foot tripod awareness',
    description:
      'Standing with weight spread over the heel, big-toe joint and little-toe joint.',
    notes: 'Feel all three points press evenly without clawing the toes.',
    collections: ['foot_ankle'],
    aliases: ['Tripod foot while squatting — 5 min'],
  },
  {
    key: 'short_foot',
    name: 'Short foot exercise',
    description:
      'Lifting the arch by drawing the ball of the foot toward the heel, toes long.',
    notes: 'Small, slow and controlled; the toes stay relaxed on the floor.',
    collections: ['foot_ankle'],
  },
  {
    key: 'toe_yoga',
    name: 'Toe yoga',
    description:
      'Alternately lifting the big toe while the small toes stay down, then the reverse.',
    notes: 'Keep the foot tripod grounded while the toes move independently.',
    collections: ['foot_ankle'],
    aliases: ['Toe control: big toe, tripod, toe lifts'],
  },
  {
    key: 'knee_to_wall',
    name: 'Knee-to-wall ankle mobility',
    description:
      'Driving the knee forward over the toes toward a wall with the heel down.',
    notes: 'Heel stays flat; move the foot back as range improves.',
    collections: ['foot_ankle'],
    aliases: ['Ankle Rocks'],
  },
  {
    key: 'straight_knee_calf_raise',
    name: 'Straight-knee calf raises',
    description: 'Rising onto the balls of the feet with the knees straight.',
    notes: 'Full height at the top, slow lowering.',
    collections: ['foot_ankle'],
    aliases: ['Standing calf raises', 'Calf Raises'],
  },
  {
    key: 'bent_knee_calf_raise',
    name: 'Bent-knee calf raises',
    description:
      'Calf raises with the knees bent, shifting the work toward the deeper calf muscle.',
    notes: 'Keep the knee angle constant through the whole rep.',
    collections: ['foot_ankle'],
  },

  // Hip Abduction
  {
    key: 'banded_lateral_walk',
    name: 'Banded lateral walks',
    description: 'Side-stepping against a band with a slight squat.',
    notes: 'Keep tension in the band and the pelvis level.',
    collections: ['hip_abduction'],
    aliases: [
      'Slow Banded Crab Walks — Sideways, Forward & Backward',
      'Banded Crab Walks',
    ],
    equipment: ['band'],
  },
  {
    key: 'side_lying_hip_abduction',
    name: 'Side-lying hip abduction',
    description: 'Lifting the top leg while lying on the side.',
    notes: 'Lead with the heel, slightly behind the body; no rolling back.',
    collections: ['hip_abduction'],
  },
  {
    key: 'prone_hip_abduction',
    name: 'Prone hip abduction',
    description: 'Lying face down and sweeping one leg out to the side.',
    notes: 'Hips stay heavy on the floor; move from the side of the hip.',
    collections: ['hip_abduction'],
    aliases: ['Glute Activation - Prone hip abduction'],
  },
  {
    key: 'standing_resisted_abduction',
    name: 'Standing resisted hip abduction',
    description: 'Moving one leg out to the side against a band or cable.',
    notes: 'Stand tall; avoid leaning toward the standing leg.',
    collections: ['hip_abduction'],
    equipment: ['band'],
  },

  // Hip Adduction
  {
    key: 'side_lying_hip_adduction',
    name: 'Side-lying hip adduction',
    description: 'Lifting the bottom leg while the top leg rests forward.',
    notes: 'Small range, steady pace.',
    collections: ['hip_adduction'],
  },
  {
    key: 'copenhagen_plank',
    name: 'Copenhagen plank variations',
    description:
      'A side plank with the top leg supported on a bench, bottom leg free or lifted.',
    notes:
      'Start with the knee supported; extend to the foot as it gets easier.',
    collections: ['hip_adduction'],
    aliases: ['Copenhagen Plank'],
  },
  {
    key: 'standing_resisted_adduction',
    name: 'Standing resisted hip adduction',
    description: 'Drawing one leg across the body against a band or cable.',
    notes: 'Keep the pelvis square and the movement slow.',
    collections: ['hip_adduction'],
    equipment: ['band'],
  },

  // Hip Rotation
  {
    key: 'hip_90_90',
    name: '90/90 hip transitions',
    description:
      'Seated, rotating the knees side to side between two 90-degree positions.',
    notes: 'Sit tall; use support behind you if needed.',
    collections: ['hip_rotation'],
    aliases: ['90/90 Hip Switches'],
  },
  {
    key: 'hip_cars',
    name: 'Hip CARs',
    description:
      'Slow, controlled circles of the hip through its largest range.',
    notes: 'Only the working hip moves; the rest of the body stays still.',
    collections: ['hip_rotation'],
  },
  {
    key: 'active_hip_ir',
    name: 'Active hip internal rotation',
    description: 'Actively turning the thigh inward and holding the end range.',
    notes: 'Use the muscles, not momentum or a hand.',
    collections: ['hip_rotation'],
  },
  {
    key: 'active_hip_er',
    name: 'Active hip external rotation',
    description:
      'Actively turning the thigh outward and holding the end range.',
    notes: 'Use the muscles, not momentum or a hand.',
    collections: ['hip_rotation'],
  },

  // Anterior Chain
  {
    key: 'resisted_psoas_march',
    name: 'Resisted psoas marches',
    description:
      'Lying on the back and driving one knee toward the chest against a band.',
    notes: 'Keep the low back steady as the knee comes up.',
    collections: ['anterior_chain'],
    equipment: ['band'],
  },
  {
    key: 'seated_hip_flexion_lift',
    name: 'Seated hip flexion lifts',
    description:
      'Sitting tall and lifting one knee off the seat without leaning back.',
    notes: 'A small lift done well beats a big lift with compensation.',
    collections: ['anterior_chain'],
  },
  {
    key: 'reverse_nordic',
    name: 'Reverse Nordic curls',
    description: 'Kneeling and leaning the whole body back from the knees.',
    notes: 'Hips stay extended; control the range you can return from.',
    collections: ['anterior_chain'],
  },
  {
    key: 'knee_extension',
    name: 'Knee extensions',
    description:
      'Straightening the knee against resistance from a seated position.',
    notes: 'Pause at the top; lower slowly.',
    collections: ['anterior_chain'],
  },

  // Posterior Chain
  {
    key: 'glute_bridge',
    name: 'Glute bridges',
    description: 'Lifting the hips from the floor while lying on the back.',
    notes: 'Squeeze the glutes at the top without arching the low back.',
    collections: ['posterior_chain'],
    aliases: ['Glute Bridge'],
  },
  {
    key: 'hip_thrust',
    name: 'Hip thrusts',
    description: 'Bridging with the upper back on a bench.',
    notes: 'Chin tucked, ribs down; finish with the glutes.',
    collections: ['posterior_chain'],
    aliases: ['Hip thrusts'],
  },
  {
    key: 'nordic_curl',
    name: 'Nordic curls',
    description:
      'Kneeling with the ankles anchored and lowering the body forward.',
    notes: 'Lower as slowly as you can; use the hands to catch and push back.',
    collections: ['posterior_chain'],
    aliases: ['Nordic Hamstring Curl / Glute Ham Raise'],
  },
  {
    key: 'sliding_hamstring_curl',
    name: 'Sliding hamstring curls',
    description: 'From a bridge, sliding the heels out and back on sliders.',
    notes: 'Keep the hips up the whole time.',
    collections: ['posterior_chain'],
  },
  {
    key: 'romanian_deadlift',
    name: 'Romanian deadlifts',
    description:
      'Hinging at the hips with soft knees, lowering a weight along the legs.',
    notes: 'Push the hips back; keep the back long.',
    collections: ['posterior_chain'],
    aliases: ['Romanian Deadlift', 'Romanian Deadlifts'],
  },

  // Pelvic Control
  {
    key: 'pelvic_tilts',
    name: 'Anterior/posterior pelvic tilts',
    description: 'Rocking the pelvis forward and back while lying or standing.',
    notes: 'Isolate the pelvis; the ribs stay quiet.',
    collections: ['pelvic_control'],
    aliases: ['Ribs-over-pelvis stack + pubic bone up- posterior pelvic tilt'],
  },
  {
    key: 'pelvic_clocks',
    name: 'Pelvic clocks',
    description:
      'Moving the pelvis around an imagined clock face while lying down.',
    notes: 'Smooth and slow; find each hour cleanly.',
    collections: ['pelvic_control'],
  },
  {
    key: 'bird_dog',
    name: 'Controlled bird dogs',
    description:
      'On hands and knees, reaching one arm and the opposite leg long.',
    notes: 'Pelvis stays level - imagine balancing a cup on the low back.',
    collections: ['pelvic_control'],
    aliases: ['Bird Dog'],
  },
  {
    key: 'pelvic_awareness_hip_movement',
    name: 'Pelvic awareness during hip movement',
    description:
      'Moving the hip (marching, leg lowering) while keeping the pelvis still.',
    notes: 'The leg moves; the pelvis does not.',
    collections: ['pelvic_control'],
  },

  // Abdominal & Trunk Strength
  {
    key: 'dead_bug',
    name: 'Dead bugs',
    description:
      'Lying on the back, lowering opposite arm and leg while the trunk stays still.',
    notes: 'Exhale as the limbs lower; keep the low back steady.',
    collections: ['abdominal_trunk_strength', 'breathing_bracing'],
    aliases: ['Deadbugs', 'Dead Bug'],
  },
  {
    key: 'plank_drag',
    name: 'Dumbbell plank drags',
    description:
      'From a plank, dragging a dumbbell under the body side to side.',
    notes: 'Hips square to the floor; widen the feet to make it easier.',
    collections: ['abdominal_trunk_strength'],
    equipment: ['dumbbell'],
  },
  {
    key: 'pallof_press',
    name: 'Pallof press',
    description:
      'Pressing a band or cable straight out from the chest and resisting rotation.',
    notes: 'Stay square; the trunk refuses to turn.',
    collections: ['abdominal_trunk_strength'],
    aliases: ['Pallof Press'],
    equipment: ['band'],
  },
  {
    key: 'side_plank',
    name: 'Side planks',
    description:
      'Holding a straight line on one forearm and the side of the feet.',
    notes: 'Push the floor away; hips stay high.',
    collections: ['abdominal_trunk_strength'],
  },
  {
    key: 'ab_wheel',
    name: 'Ab wheel rollouts',
    description: 'Rolling a wheel forward from the knees and pulling back.',
    notes: 'Only go as far as the low back stays neutral.',
    collections: ['abdominal_trunk_strength'],
  },
  {
    key: 'controlled_trunk_rotation',
    name: 'Controlled trunk rotations',
    description: 'Rotating the trunk against resistance with the hips steady.',
    notes: 'Turn from the ribs, not the arms.',
    collections: ['abdominal_trunk_strength'],
  },
  {
    key: 'suitcase_carry',
    name: 'Suitcase carries',
    description: 'Walking tall while holding a weight in one hand.',
    notes: 'Do not lean toward or away from the weight.',
    collections: ['abdominal_trunk_strength'],
  },
  {
    key: 'reverse_crunch',
    name: 'Reverse crunches',
    description:
      'Curling the pelvis up toward the ribs while lying on the back.',
    notes: 'Slow and curled; no swinging.',
    collections: ['abdominal_trunk_strength'],
  },

  // Breathing & Bracing
  {
    key: 'supine_90_90_breathing',
    name: 'Supine 90/90 breathing',
    description:
      'Lying with hips and knees at 90 degrees, breathing low and wide.',
    notes: 'Full exhale; feel the ribs come down before the next breath.',
    collections: ['breathing_bracing'],
  },
  {
    key: 'crocodile_breathing',
    name: 'Crocodile breathing',
    description:
      'Lying face down and breathing into the back and sides of the trunk.',
    notes: 'Feel the lower back and sides rise against gravity.',
    collections: ['breathing_bracing'],
    aliases: ['Oblique and crocodile breathing — 5 min'],
  },
  {
    key: 'breathing_360',
    name: '360-degree breathing awareness',
    description: 'Breathing into the front, sides and back of the trunk.',
    notes: 'Hands on the lower ribs; feel them widen in every direction.',
    collections: ['breathing_bracing'],
  },
  {
    key: 'abdominal_bracing',
    name: 'Abdominal bracing',
    description: 'Building gentle all-round trunk tension while breathing.',
    notes: 'Brace, then keep breathing behind the brace.',
    collections: ['breathing_bracing'],
  },
  {
    key: 'plank_breathing',
    name: 'Planks with controlled breathing',
    description: 'Holding a plank while taking slow, full breaths.',
    notes: 'The position stays still as the breath moves.',
    collections: ['breathing_bracing'],
  },

  // Thoracic Mobility
  {
    key: 'open_book',
    name: 'Open books',
    description: 'Lying on the side and rotating the top arm and chest open.',
    notes: 'Knees stay stacked; follow the hand with the eyes.',
    collections: ['thoracic_mobility'],
  },
  {
    key: 'kneeling_thoracic_rotation',
    name: 'Kneeling thoracic rotation',
    description:
      'On hands and knees, rotating one elbow up toward the ceiling.',
    notes: 'Sit back toward the heels to keep the turn in the upper back.',
    collections: ['thoracic_mobility'],
    aliases: ['Thoracic Rotations'],
  },
  {
    key: 'thoracic_rotation_knee_press',
    name: 'Thoracic rotation with knee press',
    description:
      'Side-lying rotation while the top knee presses into a block or roller.',
    notes: 'The knee press keeps the low back out of it.',
    collections: ['thoracic_mobility'],
  },
  {
    key: 'roller_thoracic_extension',
    name: 'Foam roller thoracic extensions',
    description: 'Extending the upper back over a foam roller.',
    notes: 'Support the head; move the roller up the spine segment by segment.',
    collections: ['thoracic_mobility'],
  },

  // Scapular Control
  {
    key: 'scapular_cars',
    name: 'Scapular CARs',
    description:
      'Slow circles of the shoulder blades through their full range.',
    notes: 'Arms relaxed; move only the shoulder blades.',
    collections: ['scapular_control'],
  },
  {
    key: 'serratus_wall_slide',
    name: 'Serratus wall slides',
    description: 'Sliding the forearms up a wall while reaching forward.',
    notes: 'Keep pressing gently into the wall the whole way.',
    collections: ['scapular_control'],
  },
  {
    key: 'scapular_pushup',
    name: 'Scapular push-ups',
    description:
      'From a plank, letting the shoulder blades come together and spread.',
    notes: 'Elbows stay straight; the movement is all shoulder blade.',
    collections: ['scapular_control'],
  },
  {
    key: 'prone_tyw',
    name: 'Prone T-Y-W raises',
    description: 'Lying face down, lifting the arms into T, Y and W shapes.',
    notes: 'Thumbs up; lift from the shoulder blades, not the low back.',
    collections: ['scapular_control'],
  },

  // Shoulder Mobility & Rotation
  {
    key: 'arm_bar',
    name: 'Arm bars',
    description:
      'Lying with a light weight held overhead and rolling the body away.',
    notes: 'Keep the arm vertical and the shoulder packed.',
    collections: ['shoulder_mobility_rotation'],
  },
  {
    key: 'prone_snow_angels',
    name: 'Prone snow angels with internal/external rotation',
    description:
      'Lying face down, sweeping the arms from the hips to overhead while rotating.',
    notes: 'Slow and smooth; stop before the shoulders hike up.',
    collections: ['shoulder_mobility_rotation'],
  },
  {
    key: 'half_kneeling_banded_raise',
    name: 'Half-kneeling banded shoulder raises',
    description:
      'Half-kneeling, raising the arms overhead against a light band.',
    notes: 'Ribs stay down as the arms rise.',
    collections: ['shoulder_mobility_rotation'],
    equipment: ['band'],
  },
  {
    key: 'chest_opener',
    name: 'Chest openers',
    description:
      'Opening the front of the chest and shoulders with the arms wide.',
    notes: 'Breathe into the stretch; no forcing.',
    collections: ['shoulder_mobility_rotation'],
  },
  {
    key: 'active_shoulder_rotation',
    name: 'Active shoulder rotation',
    description: 'Controlled rotation of the shoulder through its full range.',
    notes: 'Move slowly and keep the rest of the body still.',
    collections: ['shoulder_mobility_rotation'],
    aliases: ['Shoulder CARS'],
  },

  // Shoulder Strength
  {
    key: 'scaption',
    name: 'Scaption',
    description: 'Raising the arms at a slight forward angle, thumbs up.',
    notes: 'Stop at shoulder height or just above; lower slowly.',
    collections: ['shoulder_strength'],
    aliases: ['Scaption'],
  },
  {
    key: 'lateral_raise',
    name: 'Lateral raises',
    description: 'Raising the arms out to the sides.',
    notes: 'Lead with the elbows; no shrugging.',
    collections: ['shoulder_strength'],
    aliases: ['Lateral Raises'],
  },
  {
    key: 'rear_delt_fly',
    name: 'Rear-delt flyes',
    description: 'Sweeping the arms back with the trunk hinged or on a cable.',
    notes: 'Feel the back of the shoulder; keep it light and controlled.',
    collections: ['shoulder_strength'],
    aliases: ['Rear Delts on Cable machine'],
  },
  {
    key: 'resisted_shoulder_er',
    name: 'Resisted shoulder external rotation',
    description:
      'Rotating the forearm outward against a band, elbow at the side.',
    notes: 'Elbow stays tucked; rotate, don’t swing.',
    collections: ['shoulder_strength'],
    equipment: ['band'],
  },
  {
    key: 'resisted_shoulder_ir',
    name: 'Resisted shoulder internal rotation',
    description:
      'Rotating the forearm inward against a band, elbow at the side.',
    notes: 'Elbow stays tucked; slow both ways.',
    collections: ['shoulder_strength'],
    equipment: ['band'],
  },

  // Balance & Single-leg Control
  {
    key: 'single_leg_stance',
    name: 'Single-leg stance',
    description: 'Standing on one leg with a level pelvis.',
    notes:
      'Keep the foot tripod; progress by closing the eyes or turning the head.',
    collections: ['balance_single_leg'],
  },
  {
    key: 'single_leg_reach',
    name: 'Multidirectional single-leg reaches',
    description:
      'Balancing on one leg while reaching the other foot in several directions.',
    notes: 'The standing knee tracks over the middle toes.',
    collections: ['balance_single_leg'],
  },
  {
    key: 'controlled_step_down',
    name: 'Controlled step-downs',
    description: 'Slowly lowering one foot to the floor from a step.',
    notes: 'Take three seconds down; the knee stays in line.',
    collections: ['balance_single_leg'],
  },
  {
    key: 'supported_single_leg_rdl',
    name: 'Supported single-leg Romanian deadlifts',
    description: 'Hinging on one leg with a light hand support.',
    notes: 'Hips stay square to the floor.',
    collections: ['balance_single_leg'],
    aliases: ['Single-Leg RDL'],
  },
];

const s = (exercise: string, sets: number, reps: number, restSeconds = 45) => ({
  exercise,
  sets,
  reps,
  restSeconds,
});
const t = (
  exercise: string,
  sets: number,
  durationSeconds: number,
  restSeconds = 30,
) => ({ exercise, sets, durationSeconds, restSeconds });

export const FOUNDATION_WORKOUTS: FoundationWorkoutDef[] = [
  {
    key: 'foot_ankle_foundations',
    name: 'Foot & Ankle Foundations',
    description: 'Foot control, ankle range and calf strength.',
    collections: ['foot_ankle'],
    exercises: [
      t('foot_tripod_awareness', 1, 60),
      s('toe_yoga', 2, 10),
      s('knee_to_wall', 2, 10),
      s('straight_knee_calf_raise', 3, 12),
      s('bent_knee_calf_raise', 2, 12),
    ],
  },
  {
    key: 'hip_abductor_strength',
    name: 'Hip Abductor Strength',
    description: 'Outer-hip strength, standing and lying.',
    collections: ['hip_abduction'],
    exercises: [
      s('side_lying_hip_abduction', 2, 12),
      s('banded_lateral_walk', 2, 10),
      s('standing_resisted_abduction', 2, 12),
    ],
  },
  {
    key: 'hip_adductor_strength',
    name: 'Hip Adductor Strength',
    description: 'Inner-thigh strength from easy to demanding.',
    collections: ['hip_adduction'],
    exercises: [
      s('side_lying_hip_adduction', 2, 12),
      s('standing_resisted_adduction', 2, 12),
      t('copenhagen_plank', 3, 20),
    ],
  },
  {
    key: 'hip_rotational_mobility',
    name: 'Hip Rotational Mobility',
    description: 'Active rotation through the full hip range.',
    collections: ['hip_rotation'],
    exercises: [
      s('hip_cars', 2, 5),
      s('hip_90_90', 2, 8),
      s('active_hip_ir', 2, 8),
      s('active_hip_er', 2, 8),
    ],
  },
  {
    key: 'anterior_chain_foundations',
    name: 'Anterior Chain Foundations',
    description: 'Hip flexor and quadriceps strength.',
    collections: ['anterior_chain'],
    exercises: [
      s('resisted_psoas_march', 2, 10),
      s('seated_hip_flexion_lift', 2, 8),
      s('knee_extension', 3, 12),
      s('reverse_nordic', 2, 6, 60),
    ],
  },
  {
    key: 'posterior_chain_foundations',
    name: 'Posterior Chain Foundations',
    description: 'Glutes, hip extension and hamstrings.',
    collections: ['posterior_chain'],
    exercises: [
      s('glute_bridge', 2, 12),
      s('romanian_deadlift', 3, 10, 60),
      s('sliding_hamstring_curl', 2, 10),
      s('nordic_curl', 2, 5, 90),
    ],
  },
  {
    key: 'pelvic_control_practice',
    name: 'Pelvic Control',
    description:
      'Finding and steering the pelvis, then holding it while moving.',
    collections: ['pelvic_control'],
    exercises: [
      s('pelvic_tilts', 2, 10),
      s('pelvic_clocks', 1, 8),
      s('pelvic_awareness_hip_movement', 2, 8),
      s('bird_dog', 2, 8),
    ],
  },
  {
    key: 'trunk_strength_stability',
    name: 'Trunk Strength & Stability',
    description: 'Anterior, lateral and anti-rotational trunk strength.',
    collections: ['abdominal_trunk_strength'],
    exercises: [
      s('dead_bug', 2, 8),
      s('pallof_press', 2, 10),
      t('side_plank', 2, 30),
      {
        exercise: 'suitcase_carry',
        sets: 2,
        durationSeconds: 40,
        restSeconds: 45,
      },
    ],
  },
  {
    key: 'breathing_bracing_practice',
    name: 'Breathing & Bracing Practice',
    description: 'Breath and trunk pressure, first still, then under load.',
    collections: ['breathing_bracing'],
    exercises: [
      t('supine_90_90_breathing', 1, 90),
      t('breathing_360', 1, 60),
      s('abdominal_bracing', 2, 5),
      s('dead_bug', 2, 6),
      t('plank_breathing', 2, 30),
    ],
  },
  {
    key: 'thoracic_mobility_practice',
    name: 'Thoracic Mobility',
    description: 'Upper-back rotation and extension.',
    collections: ['thoracic_mobility'],
    exercises: [
      s('open_book', 2, 8),
      s('kneeling_thoracic_rotation', 2, 8),
      s('thoracic_rotation_knee_press', 2, 6),
      t('roller_thoracic_extension', 1, 60),
    ],
  },
  {
    key: 'scapular_foundations',
    name: 'Scapular Foundations',
    description: 'Shoulder blade control in several directions.',
    collections: ['scapular_control'],
    exercises: [
      s('scapular_cars', 2, 5),
      s('scapular_pushup', 2, 10),
      s('serratus_wall_slide', 2, 10),
      s('prone_tyw', 2, 6),
    ],
  },
  {
    key: 'shoulder_mobility_practice',
    name: 'Shoulder Mobility',
    description: 'Overhead range and active rotation.',
    collections: ['shoulder_mobility_rotation'],
    exercises: [
      s('active_shoulder_rotation', 2, 5),
      s('prone_snow_angels', 2, 6),
      s('half_kneeling_banded_raise', 2, 10),
      t('chest_opener', 1, 45),
    ],
  },
  {
    key: 'shoulder_strength_practice',
    name: 'Shoulder Strength',
    description: 'Side and back of the shoulder, plus rotator strength.',
    collections: ['shoulder_strength'],
    exercises: [
      s('scaption', 2, 12),
      s('lateral_raise', 3, 12),
      s('rear_delt_fly', 3, 12),
      s('resisted_shoulder_er', 2, 12),
      s('resisted_shoulder_ir', 2, 12),
    ],
  },
  {
    key: 'balance_stability',
    name: 'Balance & Stability',
    description: 'Standing, reaching and lowering on one leg.',
    collections: ['balance_single_leg'],
    exercises: [
      t('single_leg_stance', 2, 30),
      s('single_leg_reach', 2, 6),
      s('controlled_step_down', 2, 8),
      s('supported_single_leg_rdl', 2, 8),
    ],
  },
  // Not Foundation collections of their own: their exercises count toward
  // the collections they belong to. Built from the exercises the owner
  // already practises for groin maintenance (reused via aliases); dosage
  // is a general, editable starting point - not a rehab prescription.
  {
    key: 'hip_pelvis_warmup',
    name: 'Hip & Pelvis — Warm-up',
    description:
      'A short preparation for activity: hip movement, pelvic awareness and muscle wake-up.',
    collections: ['hip_rotation', 'pelvic_control', 'hip_abduction'],
    exercises: [
      s('hip_cars', 1, 5, 15),
      s('hip_90_90', 1, 8, 15),
      s('pelvic_tilts', 1, 10, 15),
      s('banded_lateral_walk', 1, 10, 30),
    ],
  },
  {
    key: 'hip_pelvis_maintenance',
    name: 'Hip & Pelvis — Maintenance',
    description:
      'Adductor strength, hip stability, pelvic control and single-leg control.',
    collections: [
      'hip_adduction',
      'hip_abduction',
      'pelvic_control',
      'balance_single_leg',
    ],
    exercises: [
      t('copenhagen_plank', 3, 20, 45),
      s('prone_hip_abduction', 2, 12),
      s('pelvic_tilts', 2, 10),
      s('controlled_step_down', 2, 8),
    ],
  },
];
