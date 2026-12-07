// What makes this course different from Capstone C#. The player itself is shared: it is loaded
// from ../capstone-csharp/js/app.js.
//
// Each semester is a course of its own (see ../js/courses.js). The address says which one with
// ?term=fall or ?term=spring. Without it, the page opens the semester for today's date.
(function () {
  var asked = /[?&]term=(fall|spring)\b/.exec(location.search);
  var term = asked ? asked[1] : (new Date().getMonth() >= 6 ? 'fall' : 'spring');
  var label = term === 'fall' ? 'Semester 1' : 'Semester 2';

  window.SITE_CONFIG = {
    name: 'Principles of Computing: ' + label,
    // The id this course's data is stored under on the shared project.
    course: 'principles-' + term,
    storageKey: 'principles-computing-' + term + '-v1',
    audience: 'Principles of Computing',
    tool: 'your code editor'
  };

  var brand = document.querySelector('.topbar .brand');
  if (brand) brand.insertAdjacentHTML('afterend', '<span class="chip">' + label + '</span>');
})();
