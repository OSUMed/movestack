# MoveStack Product Vision

MoveStack is a personal library and practice system for mobility work, functional training movements, and specialized drills. It helps you collect useful movements, practice them consistently, and track progress toward mastery.

**Everything below is future work.** The current codebase is only the technical foundation.

## Exercise library

- Save exercises with name, category, target areas, equipment, and difficulty.
- Organize by mobility, strength, functional training, sport-specific drills, and rehab or prehab.
- Search and filter by body area, goal, or equipment.

## Instagram and YouTube links

- Attach source videos and posts to each exercise.
- Keep the original creator credit and a link back to the source.
- Capture timestamps for the relevant part of a longer video.

## Coaching cues and technique notes

- Key cues ("ribs down", "push the floor away"), common mistakes, and regressions and progressions.
- Personal notes on what worked, what felt off, and adjustments.

## Mobility and functional training

- Treat mobility as a long-term practice, not one-off workouts.
- Group exercises into routines such as a morning hip flow or pre-run activation.

## Practice scheduling and recurring maintenance

- Schedule routines and individual drills.
- Set recurring maintenance work, such as shoulder mobility three times a week.
- Surface what is due and what has been neglected.

## Practice history and progress tracking

- Log sessions: what was practiced, sets, duration, and how it felt.
- View history per exercise and per routine.
- Track measurable progress, such as range of motion, holds, reps, and load.

## Skill acquisition and mastery

- Define skill progressions, such as a progression toward a full pancake or a pistol squat.
- Track stages: learning, practicing, consolidating, mastered.
- Use spaced practice so mastered skills are maintained rather than lost.

## Future LLM and agent capabilities

Built incrementally alongside Ed Donner's AI-Native Software Engineer and AI Agents courses:

- Extract exercise details and cues from a pasted Instagram or YouTube link.
- Ask questions in natural language over your own library and history.
- Suggest routines based on goals, available time, and recent practice.
- A coaching agent that reviews practice history and recommends what to work on next.
- Likely implementation: a separate Python and FastAPI AI service, orchestrated by the NestJS API.
