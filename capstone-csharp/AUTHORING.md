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

## Coding labs: `name.lab.cs`

A lab is a real C# file with `//:` lines added.

```
//:file id=m1-ch01-lab project=ProfileCard path=Program.cs points=5
//:part Chapter 1 Lab: Profile Card
//:intro Shown before the first step.
//:check A checkpoint: something to do in Visual Studio. No code.
//: Explains the next step. The code below it is what the student types.
//:hint Optional hint for that step.
using System;
//: This step is shown to copy in, not typed.
//:given
// A comment line
```

- `//:` starts a step. Its code runs until the next `//:` line.
- `//:given` marks a step the student copies in. Steps that are only comments are always given.
- `//:check` is a checkpoint with no code.
- A second `//:part` line splits a long file into two labs. Points go on the last part.
- `points=` is what finishing the lab is worth. The category is Applied Learning Activities
  unless `category=Some_Name` says otherwise (underscores for spaces).

## Sending a grade to Canvas

Give a graded activity the number of its Canvas assignment (the number at the end of the
assignment's web address), and the grading job sends each student's grade there.

- Knowledge check: add `canvas: 123456` to the block at the top of the file.
- Coding lab: add `canvas=123456` to the `//:file` line.
