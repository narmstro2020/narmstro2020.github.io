# Accounts, the class list, publishing and grades

> **Out of date in part.** This course now runs on the shared project `walker-cs`. For sign-in,
> teachers, enrollment, assigning, publishing and the rules, see `../ACCOUNTS.md`. What follows
> describes the earlier setup, where this course had a Firebase project of its own.

The public website holds only the site itself. The course content, the class list, each
student's progress and the grades live in a Firebase project: Google sign-in plus a Firestore
database. The free Firebase plan is enough.

Until `js/firebase-config.js` is filled in, the site only works on a computer that has the course
content, and saves progress in the browser.

Sign-in needs the site to be on a web address. For local testing run `python3 -m http.server` in
this folder and open `http://localhost:8000`.

## One-time setup (about 15 minutes)

1. Go to <https://console.firebase.google.com> and create a project for this course. Google
   Analytics is not needed.
2. **Build > Authentication > Get started > Sign-in method > Google > Enable.** Save.
3. **Authentication > Settings > Authorized domains > Add domain.** Add `narmstro2020.github.io`.
   `localhost` is already allowed.
4. **Build > Firestore Database > Create database.** Choose production mode and a US location.
5. **Firestore Database > Rules.** Replace the contents with `firestore.rules` from this folder
   and press Publish.
6. **Project settings (gear icon) > General > Your apps > Web (`</>`).** Register an app. Copy
   the `firebaseConfig` object into `js/firebase-config.js` as `window.FIREBASE_CONFIG = { ... };`
   in place of the `window.FIREBASE_CONFIG = null;` line. These values are not secret.
7. Commit and push. A "Sign in with Google" button appears in the top bar.

## Making yourself a teacher

1. Sign in on the site once. Open **Settings** and copy your **Account ID**.
2. In the Firebase console: **Firestore Database > Data > Start collection.** Collection ID
   `teachers`. Document ID: your Account ID. Add any field, for example `name` = your name.
3. Reload the site. A **Class** button appears.

## Publishing the course

The public site has no content until you publish it. Do this whenever the content changes.

1. On your own computer, build the course (see `README.md`) and run `python3 -m http.server`.
2. Open `http://localhost:8000`, sign in, and go to the **Class** page.
3. Under **Course content**, press **Publish to the class**.

Publishing splits the course in two. Students get the readings, labs and knowledge check
questions. The knowledge check answers go to a separate place that only teachers and the grading
job can read, so they never reach a student's browser.

Students get the new content the next time they load the site. Their progress is kept.

## The class list

Only teachers and the emails on the class list can sign in. Manage the list at the bottom of the
**Class** page. Use the address each student signs in to Google with, and make sure it matches
their email or login in Canvas, because grades are matched to Canvas by email.

## How grading works

- **Knowledge checks.** The student presses Submit and the attempt is handed in. It cannot be
  changed afterwards. The grading job scores it, usually within 15 minutes, and the score appears
  on the site. The answers are shown only after the last attempt.
- **Coding labs.** Full points when the lab is finished: the student's pasted file matches and
  any "Your turn" task passes its checks.
- **Build it activities.** The student hands the work in on the site. Open **Class > Hand-ins to
  score**, read it, and give each rubric row its points. The student sees the score and your
  comment the next time they load the page. A student can hand in again, and the page marks it
  as needing a new score.
- **The final project and the Unity project** are handed in and graded in Canvas.

The grading job is in the private planning repo, at `4_Capstone/03_Semester 2/grader`. Its README
covers the Canvas settings.

### Giving the grading job access

1. Firebase console: **Project settings > Service accounts > Generate new private key.** A file
   downloads. It is a password for the whole database: keep it out of every repo and delete the
   download when you are done.
2. On GitHub, open the planning repo: **Settings > Secrets and variables > Actions > New
   repository secret.** Name it `CAPSTONE_FIREBASE_SERVICE_ACCOUNT` and paste in the whole
   contents of the file.

## What is stored where

| Collection | What | Who can read | Who can write |
|---|---|---|---|
| `course` | Content without answers | The class | Teachers |
| `keys` | Knowledge check answers | Teachers | Teachers |
| `users` | Each student's progress, as their browser reports it | That student, teachers | That student |
| `submissions` | Knowledge check attempts as handed in | That student, teachers | That student, once |
| `handins` | Build it work as handed in | That student, teachers | That student |
| `scores` | Your rubric scores and comments | That student, teachers | Teachers |
| `grades` | Official scores | That student, teachers | The grading job only |
| `allowed` | The class list | Teachers | Teachers |
| `teachers` | Teacher accounts | That teacher | Nobody, from the site |

## When the rules file changes

`firestore.rules` gained the `handins` and `scores` sections when Build it activities were added.
If your project was set up before that, paste the file into **Firestore Database > Rules** again
and press Publish. Until you do, students cannot hand in and the Hand-ins page cannot load.

## Limits to know about

- The site cannot run C#. It checks what a student pastes: that a lab file matches, that required
  pieces of code are present, and that pasted output contains the expected text. It cannot tell
  whether the output really came from that code. Your rubric score is the real check.

- Lab completion and XP come from the student's browser, so a determined student could fake
  them. Knowledge check scores cannot be faked this way.
- Student names and emails are stored in your Firebase project. Check this against your
  district's rules for student data before using it with a class.
