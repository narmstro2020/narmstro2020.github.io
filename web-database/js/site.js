// What makes this course different from Capstone C#. The player itself is shared: it is loaded
// from ../course-player/js/app.js.
//
// Each semester is a course of its own (see ../js/courses.js). The address says which one with
// ?term=fall or ?term=spring. Without it, the page opens the semester for today's date.
(function () {
  var asked = /[?&]term=(fall|spring)\b/.exec(location.search);
  var term = asked ? asked[1] : (new Date().getMonth() >= 6 ? 'fall' : 'spring');
  var label = term === 'fall' ? 'Semester 1' : 'Semester 2';

  window.SITE_CONFIG = {
    name: 'Website and Database Development: ' + label,
    // The id this course's data is stored under on the shared project.
    course: 'web-database-' + term,
    storageKey: 'web-database-' + term + '-v1',
    audience: 'Website and Database Development',
    // Code with no language of its own, such as a hand-in's checks, is read as JavaScript.
    lang: 'js',
    tool: 'your code editor'
  };

  var brand = document.querySelector('.topbar .brand');
  if (brand) brand.insertAdjacentHTML('afterend', '<span class="chip">' + label + '</span>');
})();
