# EdHorizon Open Toolkit

Version 0.1.0 (initial preview). Three independent, dependency-free JavaScript modules inspired by problems in educational software at EdHorizon. These are newly written implementations, not copies of the production platform. They can be used independently and do not require EdHorizon accounts or services.

| Module | Purpose |
| --- | --- |
| [HorizonSchedule](schedule/index.mjs) | Local wall-clock to UTC conversion, weekly recurrence, DST ambiguity handling, and interval conflicts |
| [Horizon RLS Check](rls-check/index.mjs) | Read-only row visibility test matrix for Supabase/PostgreSQL-style applications |
| [Horizon Learning](learning/index.mjs) | Weighted multiple-choice assessment scoring and simple flashcard review scheduling |

## Run

Node.js 22+ is required. No installation or external service is needed. From this directory:

```sh
npm test
```

All examples use fictional data. Modules are ES modules; use direct imports from this directory. The package is not published to npm.

## Scheduling

```js
import { weeklySessions, localTime, findConflicts } from './schedule/index.mjs';

const sessions = weeklySessions({
  date: '2026-03-01', time: '09:00', zone: 'America/New_York',
  count: 4, durationMinutes: 45
});
console.log(sessions.map(s => localTime(s.start, 'Asia/Kolkata')));
console.log(findConflicts(sessions));
```

Input uses ISO dates and 24-hour local times, with IANA zone identifiers. Weekly recurrences preserve the specified local wall time rather than a fixed UTC hour. Nonexistent DST times are rejected; repeated times are rejected unless the caller chooses 'earlier' or 'later'. Intervals are half-open, so back-to-back sessions do not conflict. Duration is elapsed time, not wall-clock time. Offset resolution uses the host Intl database and samples around each date; this preview targets modern civil time zones, not exhaustive historical transitions. No persistence or scheduling optimisation is included.

## Row visibility checks

```js
import { checkVisibility, assertVisibility } from './rls-check/index.mjs';

const cases = [
  {name:'learner A', identity:'learner-a', resource:'lessons', expectedIds:['demo-a']},
  {name:'anonymous', identity:'anonymous', resource:'lessons', expectedIds:[]}
];
const report = await checkVisibility(cases, async ({identity}) =>
  identity === 'learner-a' ? ['demo-a'] : []
);
assertVisibility(report);
```

The example is a simulated query. In a real disposable Supabase test project, inject a query that selects fixture IDs using the **actual session/JWT of each test identity**, not a service-role key. Ensure complete results through pagination, throw on any API errors including permission errors, and seed fixtures separately. Never test using real student data or production credentials. The library treats query errors as failures, detects unexpected and missing rows, and returns counts rather than row identifiers. It does not configure policies, test writes, authenticate users, or prove that an entire database is secure.

## Learning assessment

```js
import { publicQuiz, gradeQuiz, nextReview } from './learning/index.mjs';

const questions = [{id:'q1',prompt:'2 + 2?',options:['4','5'],correctIndex:0,points:2}];
console.log(publicQuiz(questions)); // answer key omitted
console.log(gradeQuiz(questions,{q1:0})); // 2/2
console.log(nextReview({intervalDays:2,streak:1},'good','2026-12-19'));
```

Keep full questions and grading on a trusted server for real assessments. The review algorithm is a simple heuristic with four ratings ('again', 'hard', 'good', 'easy'), not a validated learning model. No accounts, personal data or storage are required.

## Project status and contribution

Initial preview: no independent adoption, npm downloads, live Supabase tests, or EdHorizon production integration are claimed. See [CONTRIBUTING.md](CONTRIBUTING.md) for running tests and suggesting fixes, [SECURITY.md](SECURITY.md) for safe reporting and [CHANGELOG.md](CHANGELOG.md) for changes.

## Licensing

MIT applies **only to files in this toolkit directory**, not to the existing EdHorizon platform or its assets. See [LICENSE](LICENSE).
