// What makes DigiLib Mastery different from the other courses. The player itself is shared: it is
// loaded from ../course-player/js/app.js.
window.SITE_CONFIG = {
  name: 'DigiLib Mastery',
  // The id this course's data is stored under on the shared project (see ../js/courses.js).
  course: 'digilib-mastery',
  storageKey: 'digilib-mastery-v1',
  audience: 'FRC 829',
  lang: 'java',
  lessonType: 'walk',     // every lesson is a code walkthrough
  graded: false,          // no points, grades or hand-ins
  numbered: true,
  reportCode: '829',
  words: { item: 'lesson', items: 'lessons', group: 'quest', groups: 'quests' },
  howto: [
    'Read what the next line does, then type it in the box. Mistakes are flagged as you type. Press **Peek** to see the code.',
    'When a step is right it is added to the file on the right. Put the same lines in IntelliJ, by typing along or with the copy button.',
    'Stars: one for finishing a lesson, two for 90% clean steps, three for doing that in Memory mode, where peeking counts as a miss.',
    'Lessons are listed in build order, and **Next up** marks where you are. You can jump to any lesson, but your project only builds once the lessons before it are done.'
  ],
  levels: [
    [0, 'Rookie'], [200, 'Pit Crew'], [500, 'Code Cadet'], [1000, 'Line Writer'],
    [1800, 'Builder'], [3000, 'Driver'], [4500, 'Tuner'], [6500, 'Debugger'],
    [9000, 'Strategist'], [12000, 'Lead Programmer'], [16000, 'Drive Coach'], [21000, 'Digital GOAT']
  ],
  badges: [
    { id: 'first-line', name: 'First Line', how: 'Finish your first typed step.' },
    { id: 'combo-10', name: 'On a Roll', how: '10 clean steps in a row.' },
    { id: 'combo-25', name: 'Locked In', how: '25 clean steps in a row.' },
    { id: 'lines-100', name: '100 Lines', how: 'Type 100 lines of code.' },
    { id: 'lines-500', name: '500 Lines', how: 'Type 500 lines of code.' },
    { id: 'lines-1000', name: '1,000 Lines', how: 'Type 1,000 lines of code.' },
    { id: 'memory', name: 'From Memory', how: 'Earn three stars on a lesson.' }
  ]
};
