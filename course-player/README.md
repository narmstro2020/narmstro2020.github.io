# Course player

The shared player that runs every course page: `principles-computing`, `software-cloud`,
`software-development`, `web-database`, `capstone-csharp` and `digilib-mastery`. A change here
changes all of them. It is not a course and has no page of its own.

- `js/app.js` draws the pages; `js/cloud.js` handles sign-in and the database.
- `js/checker.js` (C#, Java and JavaScript) and `js/checker-indent.js` (Python) check typed code.
- `css/style.css` is also used by the home page.
- `tools/build-course.mjs` turns a content folder into a course. `AUTHORING.md` describes the files.
- `tools/build-walkthrough.mjs` does the same for DigiLib Mastery, whose lessons are annotated source
  files. Its format is described in `AUTHORING.md` in the private `digilib-mastery-lessons` repo.

Each course folder holds its own `index.html` and `js/site.js`.

## Settings in `js/site.js`

`window.SITE_CONFIG` holds what makes a course different. Only `course` is required.

| Setting | What it does |
| --- | --- |
| `course` | The id its data is stored under. Never change it once students have started |
| `storageKey` | Where progress is kept in the browser. Never change it once students have started |
| `name`, `audience` | The course's name, and who the sign-in page says it is for |
| `tool` | The program students paste code from |
| `lang` | The language of code that does not say: `cs`, `java`, `js`, `py` or `gd` |
| `words` | What activities and modules are called: `item`, `items`, `group`, `groups` |
| `graded` | `false` hides points, grades and hand-ins |
| `numbered` | `true` numbers the modules on the map |
| `levels`, `badges`, `howto` | The ranks, the badges and the "How it works" list |
| `lessonType` | The type of a lesson published without one |
| `reportCode` | Mixed into the progress report's check code |

Tests: `node tools/test-checker.mjs`, `node tools/test-checker-java.mjs`,
`node tools/test-checker-js.mjs`, `node tools/test-checker-indent.mjs`, and the site's tests in
`../tools/tests`.
