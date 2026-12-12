// The first-run question, "How often does your team ship today?", and the goal each answer
// sets: one level up the DORA deployment-frequency scale (shared/src/doraLevels.js), or
// staying Elite. `dots` is how the tile draws it: more dots, more deploys.
export const GOALS = Object.freeze([
  {
    id: 'daily',
    label: 'Daily',
    hint: 'or more',
    dots: 12,
    goal: 'keep shipping daily',
    why: 'That is already the Elite line for deployment frequency.',
  },
  {
    id: 'weekly',
    label: 'Weekly',
    hint: 'a few times a week',
    dots: 4,
    goal: 'ship daily',
    why: 'That is the Elite line for deployment frequency.',
  },
  {
    id: 'monthly',
    label: 'Monthly',
    hint: 'or so',
    dots: 1,
    goal: 'ship every week',
    why: 'That is the High line for deployment frequency.',
  },
  {
    id: 'rarely',
    label: 'Rarely',
    hint: 'less than monthly',
    dots: 0,
    goal: 'ship every month',
    why: 'That is the Medium line, and the first step up.',
  },
]);
