# Capstone C#

The site for Semester 2 of 7253 Software Development Capstone, which follows Ivy Tech's SDEV 240
(Software Development Using C#). It takes the place of the textbook: students read each chapter,
build a C# file one step at a time in Visual Studio, and take the chapter knowledge check.

This folder holds only what is specific to this course: the page and `js/site.js`. The player, the
styles and the build tool are shared with the other courses and live in `../course-player`.

## Run it on your own computer

```
# from the top of the repo
node tools/publish.mjs capstone-spring --dry-run
python3 -m http.server
```

Then open `http://localhost:8000/capstone-csharp/`. Without accounts set up, progress is saved in the browser.

## What is public and what is not

This folder is part of the public `narmstro2020.github.io` repo. It holds the site and the tools.

The course content holds the knowledge check answers, so it is kept out of this repo. It lives in
the private `capstone-7253` repo at `site-content/sem2`. The build writes
`js/course.js`, which `.gitignore` keeps out of this repo as well.

## Four kinds of activity

| Kind | Content file | Graded |
|---|---|---|
| Reading | `*.read.md` | No |
| Coding lab | `*.lab.cs` | Full points for finishing |
| Knowledge check | `*.quiz.md` | Best of two attempts |
| Build it | `*.build.md` | Scored by the teacher against a rubric |

`course.json` in the content folder lists the modules and the order of the activities in each.
The file formats are described in `../course-player/AUTHORING.md`.

## Accounts and grades

Sign-in, enrollment, publishing and grading are described in `../ACCOUNTS.md`.
