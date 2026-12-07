# Accounts, enrollment, assigning and publishing

Every course on this site shares one Firebase project, `walker-cs`: one Google sign-in, one
database, and hosting at https://walker-cs.web.app. This file replaces the setup sections of the
older `ACCOUNTS.md` files inside the course folders.

## Where things are stored

| Path | What it holds | Who can change it |
| --- | --- | --- |
| `teachers/<account ID>` | Who teaches. `all: true` for every course, or `courses: [ids]` | Only by hand in the Firebase console |
| `students/<email>` | Which courses a student is in: `courses: [ids]` | An admin (any course), or a course's teacher (their own course) |
| `courses/<id>/content` | The published course. Each activity has `open`: whether it is assigned | That course's teachers |
| `courses/<id>/keys` | Knowledge check answers. Students can never read these | That course's teachers |
| `courses/<id>/users` | Each student's saved progress | That student |
| `courses/<id>/submissions`, `handins` | Work handed in | That student, once |
| `courses/<id>/grades`, `scores` | Official scores | The grading job, and teachers |

The rules are in `firestore.rules`. Deploy them with `firebase deploy --only firestore:rules`.

## Making an account a teacher

1. Sign in at https://walker-cs.web.app and copy the Account ID at the bottom of the page.
2. In the Firebase console, open Firestore and add a document to `teachers` with that ID.
3. Give it `all` (boolean) `true` to run the whole site, or `courses` (array) listing course ids.

## Semesters

Each semester of a course is a course of its own, with its own id, enrollment, assigned work and
grades: `principles-fall` and `principles-spring`, for example. Both use the same page folder, and
the address says which one: `principles-computing/?term=spring`. The home page groups a student's
courses by semester.

## Enrolling students

On the home page, an admin pastes school email addresses under Enrollment and ticks the courses
each student takes. A student who signs in sees only those courses.

## Assigning work

Publishing does not show anything to students. On a course's Class page, under Assign work, tick
each activity (or a whole module) when the class should get it. Every course has this, DigiLib
Mastery included. Publishing again keeps what was already assigned.

## Publishing

    node tools/publish.mjs <course id>          build and publish the content, e.g. principles-spring
    node tools/publish.mjs <course id> --site   also deploy pages and pictures
    node tools/publish.mjs --site               only deploy the site

Course ids are in `js/courses.js`. Where each course's content is on this computer is in
`tools/publish.local.json`, which is not committed. It signs in with `firebase login`.

## Grading

Knowledge checks are scored by the grading job in `tools/grader`, never by the student's
browser. Its README covers running it by hand, the timer on GitHub, and sending grades to Canvas.

## Adding a course

1. Add it to `js/courses.js` with a new id.
2. Give it a folder with an `index.html` and a `js/site.js` that sets `course` to that id
   (copy `principles-computing/`, whose `site.js` handles two semesters).
3. Add its content folder to `tools/publish.local.json`, then publish.
