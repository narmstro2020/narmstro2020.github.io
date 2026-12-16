# Course player

The shared player that runs every course page except DigiLib Mastery: `principles-computing`,
`software-cloud`, `software-development`, `web-database` and `capstone-csharp`. A change here
changes all of them. It is not a course and has no page of its own.

- `js/app.js` draws the pages; `js/cloud.js` handles sign-in and the database.
- `js/checker.js` (C#) and `js/checker-indent.js` (Python) check typed code.
- `css/style.css` is also used by the home page.
- `tools/build-course.mjs` turns a content folder into a course. `AUTHORING.md` describes the files.

Each course folder holds its own `index.html` and `js/site.js`.

Tests: `node tools/test-checker.mjs`, `node tools/test-checker-indent.mjs`, and the site's tests in
`../tools/tests`.
