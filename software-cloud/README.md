# Software and Cloud

The site for Indiana course 7488, Software and Cloud Foundations.

- Fall: Ivy Tech SVAD 150 (cloud foundations, aligned to AWS Certified Cloud Practitioner).
- Spring: Ivy Tech SDEV 140 (Python, aligned to PCEP) and SVAD 151 (Cloud Practitioner exam prep).

This folder holds only what is specific to this course: the page, `js/site.js` and
`js/firebase-config.js`. The player, the styles, the database rules and the build tool are shared
with the other courses and live in `../course-player`. See `AUTHORING.md` and `ACCOUNTS.md` there.

Build the course into this folder from the private content folder:

    node ../course-player/tools/build-course.mjs --content="/path/to/content" --out="js/course.js"

`js/course.js` holds answer keys and is never committed.
