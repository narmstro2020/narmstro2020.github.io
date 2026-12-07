# Grader

A small job that makes the site's grades official, for every course on the shared project.
Each run, for each published course:

1. scores the knowledge check attempts students have handed in,
2. records the coding labs they have finished,
3. records the scores you have given to Build it activities on the Hand-ins page,
4. writes the results where students can read them but not change them,
5. sends any grade Canvas does not have yet to its Canvas assignment.

It can run as often as you like. An attempt is scored once and a grade is sent once. The log
never names a student. This repo is public, so its run logs on GitHub are public too.

## Why it exists

The site runs in the student's browser, so anything the browser scores can be read or changed by
a determined student. Here the browser only hands in answers. The answer key stays in a part of
the database students cannot read, and this job does the scoring.

## Run it by hand

From this folder, on the computer where you ran `firebase login`:

    npm install          (the first time)
    node grade.mjs                     every course
    node grade.mjs capstone-spring     one course

Until the timer below is set up, knowledge checks are scored only when you run this.

## Run it on a timer

GitHub runs it every 15 minutes in school hours (`.github/workflows/grader.yml`) once it has a
key to the database. In this repo on GitHub, under Settings > Secrets and variables > Actions:

| Kind | Name | What it is |
|---|---|---|
| Secret | `FIREBASE_SERVICE_ACCOUNT` | The whole contents of a service account key file |
| Secret | `CANVAS_TOKEN` | A Canvas access token from your own Canvas account |
| Variable | `CANVAS_BASE_URL` | Your Canvas address, such as `https://yourschool.instructure.com` |
| Variable | `CANVAS_COURSES` | Which Canvas course each site course sends to: `{"capstone-spring": "12345"}` |

To make the key: Firebase console > walker-cs > Project settings > Service accounts > Generate
new private key. Paste the file's contents into the secret, then delete the file. Never commit it.

Without the first secret the job does nothing. Without the Canvas settings it grades but sends
nothing to Canvas. A course that is not listed in `CANVAS_COURSES` is graded and not sent.

## Linking an activity to a Canvas assignment

Create the assignment in Canvas with the same points as the activity, then copy the number at the
end of its web address into the content file:

- Knowledge check (`*.quiz.md`) or Build it activity (`*.build.md`): add a line `canvas: 123456`
  to the block at the top.
- Coding lab: add `canvas=123456` to the file line at the top.

Publish the course again. The next run sends every grade for that activity.

Students are matched by email: the address they sign in to the site with must be their email or
login in the Canvas course. The log reports how many students could not be matched.

## Tests

    node test-lib.mjs

## Limits to know about

- Coding labs are graded on completion, and the student's browser reports the completion. A
  determined student could mark a lab finished without typing it.
- The Canvas calls have been tested against a stand-in server, not a real Canvas. Check the
  first real grades by eye.
- Timed jobs on GitHub can start late, sometimes by several minutes, and GitHub pauses them in a
  repo that has had no commits for 60 days.
