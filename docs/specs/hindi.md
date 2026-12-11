# Hindi

Status: in progress. Data source chosen: a hand-picked list (`tools/verb-data/hi.txt`, 100 verbs so far, built by
`build_hi.py`). Build order steps 1 to 5 are done (data, config and marking, site scripts, API). Not yet deployed, and the data has not been
checked by a native speaker.

A fourth site, Hindi, taught from English like the others, but Hindi is written in Devanagari, which most learners
cannot type or read yet. So every Hindi verb has a romanised form, and the player can type either.

## Agreed

- **Show both, type either.** Each verb is always shown as `करना (karnā)`. The player may type the Devanagari or the
  romanisation. No "script" setting: simpler, and the romanisation is a crutch that stays visible.
- **Romanisation** is learner-friendly with long vowels marked (`karnā`, `honā`, `sunnā`). Typing without the marks
  (`karna`) is accepted; like a missing French accent it counts as "nearly" (full points).
- **First version is meaning questions only** (Hindi to English, English to Hindi, typed or multiple choice, and the
  same modes in 1v1). Conjugation is a second step: see "Later".
- One codebase, a separate site and Worker, like fr/it/es (`VITE_LANG=hi`, `wrangler.hi.jsonc`, `dev:hi`, `build:hi`).

## Data

Each verb gains one field: `roman` (the infinitive romanised). The examples gain `example_roman`.

```js
{ rank: 1, verb: 'होना', roman: 'honā', english: 'to be, to become',
  example: 'वह डॉक्टर है।', example_roman: 'vah doktar hai.', example_en: 'He is a doctor.', ... }
```

`verb` stays the Devanagari infinitive, so ids, piles, the API and 1v1 keep working unchanged. `roman` is display
and marking only; the API never sees it.

Open: **where the verb list and meanings come from.** Needs a Hindi frequency source, verified meanings, and
romanisation (by a transliteration library such as `indic-transliteration`, then hand-checked, since schwa deletion
makes it unreliable: `करना` is `karnā`, not `karanā`). Tatoeba has Hindi-English sentence pairs (fewer than
Spanish or Italian, so some verbs may need hand-written examples). Probably fewer than 1000 good verbs, so the
`tiers` may stop at 500. None of it will be checked by a native speaker unless the owner arranges that; say so in
the footer as the other languages do.

## What changes in the code

- `src/languages/hi/` with `index.js`, `meta.js`, `verbs.js`, `extra-answers.js` (empty to start), and the data
  tooling under `tools/verb-data/`.
- **Showing a verb**: one helper, `verbLabel(verb)`, returns `करना (karnā)` when there is a `roman` and the plain
  verb otherwise. Used by the card, the multiple choice options, the piles panel, the feedback box and the 1v1
  race, so the other languages are untouched.
- **Marking English to Hindi**: accept the Devanagari or the romanisation (with or without long-vowel marks,
  accents stripped by `language.strip`). Hindi to English is unchanged. Typo forgiveness (decision 0010) applies to
  both scripts; the 5-letter minimum counts letters in the script typed.
- **Devanagari normalisation**: ignore the differences that are spelling variants for learners (a dot under a
  letter, `ं` against `ँ`) the way accents are ignored; counted as "nearly".
- **Typing**: the player needs a Hindi keyboard to type Devanagari; the romanised route needs none. No on-screen
  keyboard in the first version.
- **API (separate repo)**: add `hi` to the list of languages (piles, answers, scoreboard, 1v1 pools). Check any
  validation that assumes Latin letters in a verb.
- **Tests**: the data test in `test/languages.test.js` gains `hi`; new tests for romanisation marking (with and
  without macrons, near-miss pairs that must not pass) like `test/typos.test.js`.

## Build order

1. Choose and verify the data source (a short spike with a sample of 50 verbs). Decide the tier sizes.
2. Data pipeline and `src/languages/hi/`; the data test passes.
3. `verbLabel` and the marking for both scripts, with tests. Check the three existing sites are unchanged.
4. The site scripts and Worker config; try it by hand.
5. API: the new language code, then 1v1.
6. Footer credits and docs; remove Hindi from the backlog.

## Later

- **Conjugation**: Hindi verbs inflect for gender and number (`karta`, `karti`, `karte`) and use `hona` forms
  (`karta hai`, `kiya`, `karega`). It needs its own tense and person model, so it is a separate spec.
- An on-screen Devanagari keyboard, for phones and for anyone without a Hindi keyboard.
- Nouns and other word types come with the general "other word types" item.

## Spike findings (romanisation)

Tried `indic-transliteration` (Devanagari to IAST) on 33 common verbs. It is Sanskrit-style, so it keeps every inherent
"a": `करना` becomes `karanā`, `देखना` `dekhanā`. Also `पढ़ना` becomes `par̤hanā` (should be `paṛhnā`), `हँसना` `ha~sanā`,
and `बंद` `baṃda`. For **infinitives** a small rule fixes it: delete the inherent "a" just before the final `nā`
(`karanā` to `karnā`, `sunanā` to `sunnā`, `samajhanā` to `samajhnā`), and map `r̤` to `ṛ` and `~` to a tilde.
All 33 came out right with that rule. **Example sentences** need real schwa deletion across whole sentences, which the
library does not do, so `example_roman` either needs a different tool or hand checking.

## Spike findings (sentences)

From Tatoeba's official export (`downloads.tatoeba.org/exports/per_language/`, Hindi sentences, Hindi-English links and
the English sentences): **16,479 Hindi sentences, 13,776 Hindi-English pairs**. That is enough for the top few hundred
verbs, far less than Spanish or Italian, so the high ranks will have thin examples and the last tiers may stay small.

- **Finding verbs by their infinitive does not work**: only 175 word types in the corpus end in `ना`, and many of those
  are not verbs (`अपना`, `कितना`, `बिना`, `योजना`). Verbs appear almost always as conjugated forms.
- **Finding them by stem plus endings is too noisy**: tried on 33 verbs. It finds examples for all of them (for the
  common ones, hundreds), but the auxiliaries and light verbs (`होना`, `करना`, `रहना`, `चाहना`) match nearly every
  sentence, irregular forms (`गया`, `किया`, `दिया`, `लिया`) need lists, and stems collide (`आना` against other words
  starting `आ`). It is not good enough to rank verbs or to choose an example that really shows the verb.
- **So the pipeline needs a Hindi lemmatizer.** `stanza` has one (trained on the Hindi treebank), but its model
  comes from a separate download (Hugging Face), so decide before fetching. The alternative is a hand-picked list of
  the ~300 most useful verbs (written by hand or by an AI assistant, like the other languages' meanings) with examples
  chosen from the corpus by hand and the stem matcher as a helper.
- **Example quality is uneven**: crowd-sourced, with typos (`नहीं को सकता`) and many with `है`/`रहना` as the only verb.
  Same advice as the other languages: choose examples by length and cleanliness, and have a person read them.
- No Hindi frequency list yet: the corpus counts (with a lemmatizer) would be the ranking, as for the others.

## Built so far (step 3)

- `verbLabel` and `verbForms` in `src/lib/text.js`; the card, the options, the feedback, the piles and the 1v1 review
  use them. The Conjugation mode (quiz and 1v1) is left out when a language has no tenses.
- Typing without marks is "near": `karna` for `karnā`. The one catch is **`nikalnā` (निकलना) and `nikālnā` (निकालना)**,
  which are the same once the long-vowel mark is dropped, so either is accepted for both. `test/hindi.test.js` lists
  such pairs so a new one is noticed.
- `test/hindi.test.js` covers the data, the label, both scripts, the dot and nasal variants, and the options. Hindi is
  not yet in the shared language loops (`test/languages.test.js` and others), because the scoreboard test there expects
  every language to have a site address; it joins them in step 4.

## Built so far (steps 4 and 5)

- Site: `dev:hi` (8793), `build:hi`, `wrangler.hi.jsonc` (Worker `hindi-learning-app`, `hi.robdev.uk`), in `build:all`,
  `dev:all -- hi`, the scoreboard tabs and the home page.
- API (`languages-api`): `hi` in `LANGS`; `VERB_COUNT` and `CONJUGATION_LANGS` in `config.js`. A 1v1 for a language only
  gets bands it has verbs for (Hindi: just 1-100), and answers, reports and matches in conjugation mode are refused for a
  language without conjugation. The 1v1 setup lists only the language's own bands. `VERB_COUNT.hi` must match the number
  of verbs; a test here checks it.
- `hi.robdev.uk` is added to `ALLOWED_HOSTS` in the API's and the sign-in service's `wrangler.jsonc`.
- **Deploy order**: the API and the sign-in service first (their `ALLOWED_HOSTS`), then the sites. No migration.
  Hindi 1v1 has only been tested by unit tests, not in a browser against a running API.
