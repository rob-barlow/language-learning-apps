// The numbers behind "how well does a player know a verb" (decision 0011). They are starting guesses, kept together
// so they can be tuned after a month of real use. test/knowledge.test.js pins how they relate to each other.

// The levels, weakest first. A level is its index here, so levels compare with < and >.
export const LEVELS = ['New', 'Seen', 'Learning', 'Familiar', 'Known', 'Mastered'];
export const [NEW, SEEN, LEARNING, FAMILIAR, KNOWN, MASTERED] = LEVELS.map((_, i) => i);

// What each level counts for in a progress bar (0-100). A block's percentage is the average of its verbs. Known is already
// 100: a path of Known verbs reads 100%, and Mastered adds nothing to the bar.
export const LEVEL_SCORE = [0, 10, 30, 60, 100, 100];

// Evidence tiers: how an answer was given. Multiple choice is the weakest (a guess is right 1 time in 4).
// The two typed tiers are named like the card directions: 'fr-en' types the English for a verb shown in the
// language, 'en-fr' types the verb in the language from the English (the strongest).
export const TIERS = ['choice', 'typed-fr-en', 'typed-en-fr'];

// Mastered needs a typed success this many days after the last one.
export const MASTERED_GAP_DAYS = 21;

// Display-only decay, capped at one step: a verb unseen for this many days *looks* one level lower until answered.
export const DECAY_DAYS = { [KNOWN]: 30, [MASTERED]: 90 };

// How long after the last answer a verb at each level is due again (used by card choice, K8). Each gap must be
// shorter than that level's decay, or a verb would decay before it was ever asked for.
export const DUE_GAP_DAYS = { [SEEN]: 1, [LEARNING]: 1, [FAMILIAR]: 2, [KNOWN]: 21, [MASTERED]: 60 };

// The frontier is the first block of 10 where fewer than this many verbs are Familiar or better (K6).
export const FRONTIER_FAMILIAR_NEEDED = 8;

// A sitting of "Practise next" (K8): about this many verbs, at most this many of them new.
export const SITTING = { verbs: 15, newVerbs: 5 };
