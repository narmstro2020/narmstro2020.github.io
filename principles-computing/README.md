# Principles of Computing

The site for Indiana course 7183, Principles of Computing.

- Ivy Tech INFM 109 (Informatics Fundamentals) and SDEV 120 (Computing Logic).
- Godot game projects run through both, so each topic is put to use in something students build.

This folder holds only what is specific to this course: the page, `js/site.js` and
`js/firebase-config.js`. The player, the styles, the database rules and the build tool are shared
with the other courses and live in `../course-player`. See `AUTHORING.md` and `ACCOUNTS.md` there.

Build the course into this folder from the private content folder:

    node ../course-player/tools/build-course.mjs --content="/path/to/content" --out="js/course.js"

`js/course.js` holds answer keys and is never committed.
