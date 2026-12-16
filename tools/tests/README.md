# Site tests

Checks the security rules and the pages against local Firebase emulators. Nothing here touches the
live project, and every person in the tests is invented.

    cd tools/tests
    npm install          # once
    npm test             # everything, about two minutes
    npm test -- rules    # only the files whose name contains "rules"

Needs the Firebase command line tool, Java and Google Chrome. Screenshots go to `output/`, which is
not committed.

| File | Checks |
|---|---|
| `rules.test.mjs` | Who can read and write courses, enrollment, hand-ins and grades |
| `calendar-rules.test.mjs` | Who can read and change a course calendar |
| `records-rules.test.mjs` | Only the owner can open the private records area |
| `pages.test.mjs` | Every page of the site opens with its scripts and styles |
| `calendar-and-read.test.mjs` | The Calendar page and the teacher's "Read it all" |
| `student-view.test.mjs` | Assigning work, and the teacher's Student view |
| `grading.test.mjs` | Handing in a knowledge check and the grading job |
| `records-page.test.mjs` | The private records page; skipped without the `pathway-planning` folder |

The page tests build the real courses, so they need the private content folders listed in
`tools/publish.local.json`. `calendar-and-read` expects Principles spring to have 24 activities in
two modules, so update its numbers when Module 3 is added.

**Run `npm test -- rules` before every `firebase deploy --only firestore:rules`.**
