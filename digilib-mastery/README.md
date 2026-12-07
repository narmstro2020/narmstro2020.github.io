# DigiLib Mastery

A website that walks FRC 829 students through DigiLib and the 2027 robot code one Java line at a
time. Students type each line in the browser, get it checked as they type, and then put the same
line into their IntelliJ project.

## Run it

On a computer that has the lesson files: build the lessons (below), run `python3 -m http.server`
in this folder and open `http://localhost:8000`.

## What is public and what is not

DigiLib and the robot prototype are private, and the lessons contain their source. So the site
and the lessons are kept apart:

- This folder is part of the public `narmstro2020.github.io` repo and is served by GitHub Pages
  at `https://narmstro2020.github.io/digilib-mastery/`. It has the site, the tools and the docs.
- The annotated lesson files are in their own private repo, `digilib-mastery-lessons`. Clone it
  next to the `narmstro2020.github.io` folder, not inside it, the same way the course sites keep
  their content repos.
- The build writes `js/lessons.js`, which `.gitignore` keeps out of this repo.

Keep the DigiLib and robot repos outside the `narmstro2020.github.io` folder, so private source
is never sitting inside a public repo.

On the public site, students sign in with Google and the lessons are loaded from Firebase, only
for accounts on the class list. A teacher publishes the lessons from their own computer. Setup
and publishing are in `ACCOUNTS.md`.

## How it plays

- The map lists quests in build order: a DigiLib package first, then the robot code that uses it.
  Every lesson is open. A student who jumps ahead is told which earlier lessons their project
  needs before it will build.
- Each lesson is one file, or one part of a long file. Each step is one line or a few lines.
- The checker compares Java tokens, so spacing, line breaks and comments never count as mistakes.
  It points at the first wrong token and says what kind of mistake it is.
- Finished steps build up the file in the right-hand panel, with copy buttons.
- Import blocks are copy-only. Checkpoints tell students when to build.
- Stars per lesson: one for finishing, two for 90% clean steps, three for 90% clean in Memory
  mode (the code hides once typing starts). A step is clean if the student never pressed Enter on
  a wrong or unfinished answer, never peeked and never used "Fill it in".
- XP, levels, combo and badges are in `js/app.js` under "Game rules".

## Progress and accounts

Without accounts, progress is saved in the browser's local storage, per computer. Students use
**Progress report** to copy a text summary to hand in, and **Settings** to move a save to another
computer. The check code on the report catches casual edits only.

With accounts turned on, students sign in with Google, progress follows them between computers,
and teacher accounts get a **Class** page showing everyone's progress. Setup is in `ACCOUNTS.md`.

## Lessons

Lessons are the real source files with `//:` annotation lines added. See `AUTHORING.md` in the
lessons repo.

After changing a lesson, or after DigiLib or the robot repo changes, rebuild from this folder:

```
node tools/build-lessons.mjs --content="../../digilib-mastery-lessons" --DigiLib="/path/to/DigiLib" --Robot="/path/to/FRC-2027-alpha8-Proto"
```

`--content` is the lessons repo. `--DigiLib` and `--Robot` are optional: with them the build also
checks every lesson against the real source file. Leave them off to build without that check.

The build fails and names the first differing line if a lesson no longer matches the real file.
To start a lesson for a new file:

```
node tools/build-lessons.mjs --content="../../digilib-mastery-lessons" --new DigiLib src/main/java/org/frc829/digilib/control/Foo.java dl-foo --DigiLib="/path/to/DigiLib"
```

Then add it to a quest in `campaign.json` in the lessons repo.

## Tests

```
node tools/test-checker.mjs
```
