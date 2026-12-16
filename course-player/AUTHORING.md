# Writing course content

Every content file has an `id`. `course.json` lists those ids, module by module, in the order
students see them. After any change, run `node tools/build-course.mjs --content=...`. The build
stops and names the file and line if something is wrong.

## Readings: `name.read.md`

```
---
id: m1-ch01-read
title: Chapter 1: A First Program Using C#
intro: One or two sentences shown at the top of the first page.
---

## Page title

A paragraph. Use `code`, **bold** and [links](https://example.com).
Code that has a backtick in it goes between double backticks: `` `Hi ${name}` ``.

- A list item
1. A numbered item

> A note in a highlighted box.

| Column | Column |
|---|---|
| cell | cell |

    ```cs
    Console.WriteLine("C# code, highlighted");
    ```

    ```output
    Plain text, such as what a program prints
    ```

?? A practice question, asked after the page.
( ) A wrong answer
(x) The right answer
! Shown once the student gets it right.
```

Each `## ` heading starts a new page. Practice questions are not graded.

## Questions

A question starts with `?? `. It can include a code block before the answers.

- Multiple choice: one line per option, `( )` for wrong and `(x)` for the one right answer.
- Typed answer: one or more `= answer` lines. Any of them is accepted. Spacing is ignored.
  Use `=i answer` to ignore capital letters as well.
- `! ` lines are the explanation.

Two more kinds work in readings only (a knowledge check cannot use them):

```
?? Put the steps in the order a programmer does them.
>> Understand the problem
>> Plan the logic
>> Write the code
! The plan comes before the code.

?? Match each flowchart symbol to its job.
<> Parallelogram :: Input or output
<> Rectangle :: A processing step
<> Diamond :: A decision
```

- Put in order: write the `>> ` lines in the right order. The site shuffles them, and the student
  moves each one up or down. At least three lines, all different.
- Matching: `<> left :: right`. The student picks the right-hand side for each left-hand item from
  a menu. At least three pairs, and every right-hand side different.

## Step through code

In a reading, a `trace` block lets the student run code one line at a time and watch the
variables change. Write the language after the word `trace` (`py`, `gd`, `cs`, `js`), or leave it off
for pseudocode.

    ```trace py
    score = 50 :: score = 50
    bonus = 25 :: score = 50; bonus = 25
    score = score + bonus :: score = 75; bonus = 25 :: The right side is worked out first.
    ```

- Each line is `code :: variables :: note`. The note is optional.
- The variables are everything in memory after that line has run, written `name = value` with
  `;` between them. Write `-` when there are none yet.
- The site marks each value that is new or has changed since the line before.
- You write the values yourself. The site does not run the code, so check them by hand.

## Knowledge checks: `name.quiz.md`

```
---
id: m1-ch01-check
title: Chapter 1 Knowledge Check: A First Program Using C#
points: 8
category: Quizzes
attempts: 2
---

Optional introduction.

?? First question
( ) ...
(x) ...
! Explanation, shown after the last attempt.
```

The grade is `points` times the share of questions right on the best attempt.

## C# labs: `name.lab.cs`

A lab is a real C# file with `//:` lines added. Students type each step in Visual Studio. After
the last step that adds code, the site asks them to paste the whole file and checks it against
the finished code. Spacing, blank lines and comments do not count.

```
//:file id=m1-ch01-lab project=ProfileCard path=Program.cs points=5
//:part Chapter 1 Lab: Profile Card
//:intro Shown before the first step.
//: Explains the next step. The code below it is what the student types.
//:hint Optional hint for that step.
using System;
//: This step is shown to copy in, not typed.
//:given
// A comment line
```

- A lab whose `path` is `Program.cs` opens with a standard "set up your starter project" step,
  written by the site from the `project` name. Do not write your own. Add `starter=no` to the
  `//:file` line for a lab that carries on in a project the student already has.
- `//:check` steps placed after the last code step are shown after the file has been checked, so
  put "run it" and "make it yours" there.
- `//:` starts a step. Its code runs until the next `//:` line.
- `//:recall` under a step's explanation hides its code. The student writes it from the
  explanation, so the explanation has to pin down every name and value. Use it for a step that
  repeats something the student has already typed. Looking at the code costs a star.
- `//:task` adds a "Your turn" task after the typed steps. No code is given. Follow it with the
  checks the student's pasted work has to pass:
  - `//:need What the student sees :: code the file must contain` (matched whatever the spacing)
  - `//:expect Which run to do :: text the pasted output must contain`
- `//:given` marks a step the student copies in. Steps that are only comments are always given.
- `//:check` is a checkpoint with no code.
- A second `//:part` line splits a long file into two labs. Points go on the last part.
- `points=` is what finishing the lab is worth. The category is Applied Learning Activities
  unless `category=Some_Name` says otherwise (underscores for spaces).

## Python and GDScript labs: `name.lab.py` and `name.lab.gd`

These are typed on the site, not in the editor. The student types each step in a box, the site
checks it while they type, and the finished steps build up the file in the panel on the right.
A `#:check` step then tells them to copy the file into PyCharm or Godot and run it.

The format is the same as a C# lab, with `#:` in place of `//:`:

```
#:file id=m2-lives-lab project=TowerDefense path=main.py points=5
#:part Lives
#:intro Shown before the first step.
#: Store the number of lives.
lives = 3
#: Check the lives. The second line is inside the `if`, so it is indented.
#:hint Press Tab to indent.
if lives > 0:
    print("alive")
#:check Copy the file into `main.py` in PyCharm and press Run. You should see `alive`.
```

- Spaces inside a line and comments never count as mistakes. New lines and indentation do.
- Indent with four spaces in a `.py` file and with tabs in a `.gd` file, the way each editor does.
  The student may use either; the site only checks how deep each line is.
- A step is checked from its first line, so it cannot end further left than it starts. End the
  step where the indentation moves back out, and start a new one. The build stops if it does not.
- `#:recall` hides the code behind "Write this one yourself". Showing it counts as a missed step.
- `#:given`, `#:check`, `#:task`, `#:need` and `#:expect` work as they do in C# labs.
- There is no paste-in check at the end, and no starter project step. Put any setup in the first
  `#:check`, or in a reading before the lab.
- Stars: three when nine typed steps in ten are right the first time, two for seven in ten.
- One course can mix C#, Python and GDScript labs. Each lab is checked by its own language's
  checker, and a code sample in a reading is colored by the language on its ``` line (`cs`, `py`
  or `gd`).

## JavaScript labs: `name.lab.js`

Typed on the site like a Python lab, then run in a browser. Directive lines start with `//:`, as in
a C# lab. Indentation and line breaks are not checked. Text must use the same kind of quotation mark
as the step shows.

A JavaScript lab needs a page to run in. Put it straight after a `//:check` line. The student gets
the page with a Copy button:

```
//:check Make a file named `hello.html`, copy this page into it and save.
//:page hello.html
//:line <body>
//:line   <script src="hello.js"></script>
//:line </body>
```

Samples in a reading can be marked `js` or `html`, and a trace can be `trace js`.

## Pictures

In a reading, a knowledge check or a build activity, on a line of its own:

```
![What the picture shows](godot-new-project.png "What to capture")
```

In a lab, under a step's explanation or straight after a `#:check` line:

```
#:img lives-run.png :: What the picture shows :: What to capture
```

- The file goes in the course's `img` folder in the site repo, next to its `js` folder. Pictures
  are public, so never put an answer in one.
- "What the picture shows" is read out to students who cannot see it, and is the caption.
- "What to capture" is the instruction for whoever takes the screenshot: which window, what is
  open in it, and what to circle. It is required until the file exists.
- Until the file is in the `img` folder, the site shows a dashed box with the file name and that
  instruction. The build lists every picture still to add. Adding the file needs no rebuild.
- File names: letters, numbers and dashes, ending in `.png`, `.jpg`, `.svg`, `.gif` or `.webp`.

## Build it activities: `name.build.md`

Work the student plans and writes alone, hands in on the site, and you score against a rubric on
the Hand-ins page.

```
---
id: m1-shipping
title: Programming Exercise: Shipping Calculator
points: 20
category: Programming Exercises
intro: Shown at the top.
---

## What the program must do

The instructions, written like a reading page.

@field plan text Your plan. Write the pseudocode.
@field code code Your `Program.cs` file.
@need code A constant named `RushFee` :: const double RushFee
@field run1 output Test run 1. Run the program with weight `1.5`.
@expect run1 Shipping for Book: $4.50

@rubric 4 The plan covers the inputs, the decisions and the output
@rubric 16 ...
```

- `@field name kind label` is one box the student fills in. `kind` is `text` (a written answer),
  `code` (a pasted file) or `output` (pasted console output).
- `@need field label :: code` and `@expect field text` are automatic checks on that box. The
  student can run them before handing in, and you see the results when you score. They do not
  block a hand-in and they do not set the grade.
- `@rubric points text` is one row you score. The rows must add up to `points`.
- For a Canvas grade, add `canvas: 123456` to the block at the top.

## Sending a grade to Canvas

Give a graded activity the number of its Canvas assignment (the number at the end of the
assignment's web address), and the grading job sends each student's grade there.

- Knowledge check: add `canvas: 123456` to the block at the top of the file.
- Coding lab: add `canvas=123456` to the `//:file` line.
