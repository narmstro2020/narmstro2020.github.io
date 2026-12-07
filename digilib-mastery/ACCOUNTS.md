# Accounts, the class list and publishing lessons

> **Out of date in part.** This course now runs on the shared project `walker-cs`. For sign-in,
> teachers, enrollment, assigning, publishing and the rules, see `../ACCOUNTS.md`. What follows
> describes the earlier setup, where this course had a Firebase project of its own.

DigiLib and the robot prototype are private repos, and the lessons contain their source code. So
the public website holds only the site itself. The lessons are stored in Firebase and are sent
only to teachers and to students on the class list, after they sign in.

Accounts use Firebase: Google sign-in, plus a Firestore database that holds the lessons, the
class list and each student's progress. Until `js/firebase-config.js` is filled in, the site only
works on a computer that has the lesson files, and saves progress in the browser.

Sign-in needs the site to be on a web address. It does not work from `index.html` opened as a
file. For local testing run `python3 -m http.server` in this folder and open
`http://localhost:8000`.

## One-time setup (about 10 minutes)

1. Go to <https://console.firebase.google.com>, create a project. Google Analytics is not needed.
2. **Build > Authentication > Get started > Sign-in method > Google > Enable.** Save.
3. **Authentication > Settings > Authorized domains > Add domain.** Add the address the site
   is hosted on, for example `yourname.github.io`. `localhost` is already allowed.
4. **Build > Firestore Database > Create database.** Choose production mode and a US location.
5. **Firestore Database > Rules.** Replace the contents with `firestore.rules` from this folder
   and press Publish.
6. **Project settings (gear icon) > General > Your apps > Web (`</>`).** Register an app. Copy
   the `firebaseConfig` object into `js/firebase-config.js` as `window.FIREBASE_CONFIG = { ... };`
   and delete the `window.FIREBASE_CONFIG = null;` line.
7. Publish the site. A "Sign in with Google" button appears in the top bar.

## Making yourself a teacher

1. Sign in on the site once. Open **Settings** and copy your **Account ID**.
2. In the Firebase console: **Firestore Database > Data > Start collection.** Collection ID
   `teachers`. Document ID: your Account ID. Add any field, for example `name` = your name.
3. Reload the site. A **Class** button appears, showing every student's level, XP, lessons,
   stars and last activity. Select a name for the lesson-by-lesson view.

Add another teacher or mentor the same way.

## Publishing lessons

The public site has no lessons until you publish them. Do this once now, and again whenever the
lessons change.

1. On your own computer, in this folder, build the lessons (see `README.md`) and run
   `python3 -m http.server`.
2. Open `http://localhost:8000`, sign in, and go to the **Class** page.
3. Under **Lessons**, press **Publish lessons to the class**. The page shows which DigiLib and
   robot commits the published lessons were built from.

Students get the new lessons the next time they load the site. Their progress is kept. If a
lesson's steps changed, a student partway through it carries on from the same step number.

## The class list

Only teachers and the emails on the class list can sign in and save progress. Manage the list at
the bottom of the **Class** page: paste emails, one per line, and press **Add to class list**.
Use the address each student signs in to Google with.

Anyone else who signs in sees "This account is not on the class list" and nothing is stored for
them. Removing a student keeps their saved progress but locks them out of it.

The list is enforced by `firestore.rules`, so it cannot be bypassed from the browser. Someone
who is not on it can open the website but gets no lessons.

A student on the list can read the lesson content, which is the source code. Treat the class list
as the list of people allowed to see DigiLib and the robot code.

## How progress is stored

- Each student has one document at `users/<account ID>` with their name, email and progress.
- The rules let a student read and write only their own document. Teachers can read all of them.
  Nobody can make themselves a teacher from the site.
- Progress is also kept in the browser, under a key for that account, so a shared computer does
  not mix two students' progress. When a student signs in on a second computer, the two copies
  are merged and the best of each is kept.
- A student who has been working without an account is asked, on first sign-in, whether to move
  that progress into the account.

## Limits to know about

- A student writes their own progress document, so a determined student could edit their XP with
  the browser's developer tools. The class view is for tracking, not for high-stakes grading.
- Student names and emails are stored in your Firebase project. Check this against your
  district's rules for student data before using it with a class.
- Firebase's free tier is far above what a class uses.
