# Capstone C#

The site for Semester 2 of 7253 Software Development Capstone, which follows Ivy Tech's SDEV 240
(Software Development Using C#). It takes the place of the textbook: students read each chapter,
build a C# file one step at a time in Visual Studio, and take the chapter knowledge check.

It is built on the same engine as `../digilib-mastery`.

## Run it on your own computer

```
node tools/build-course.mjs --content="/path/to/site-content"
python3 -m http.server
```

Then open `http://localhost:8000`. Without accounts set up, progress is saved in the browser.

## What is public and what is not

This folder is part of the public `narmstro2020.github.io` repo. It holds the site and the tools.

The course content holds the knowledge check answers, so it is kept out of this repo. It lives in
the private planning repo at `4_Capstone/03_Semester 2/site-content`. The build writes
`js/course.js`, which `.gitignore` keeps out of this repo as well.

## Four kinds of activity

| Kind | Content file | Graded |
|---|---|---|
| Reading | `*.read.md` | No |
| Coding lab | `*.lab.cs` | Full points for finishing |
| Knowledge check | `*.quiz.md` | Best of two attempts |
| Build it | `*.build.md` | Scored by the teacher against a rubric |

`course.json` in the content folder lists the modules and the order of the activities in each.
The file formats are described in `AUTHORING.md`.

## Accounts and grades

Sign-in, the class list, publishing and grading are described in `ACCOUNTS.md`. Knowledge checks
are scored by a job in the private planning repo, not by the browser, and that job also sends
site grades to Canvas.

## Tests

```
node tools/test-checker.mjs
```
