// Every course on this site. Each semester of a course is a course of its own here, with its own
// enrollment, assigned work and grades. To add one, add a line, give its page the same id in
// SITE_CONFIG.course, and publish its content. Nothing else on the site needs to change.
//
//   id      the name its data is stored under (courses/<id>). Never change it once students have started.
//   term    'fall' (semester 1), 'spring' (semester 2) or 'year'. The home page groups courses by it.
//   path    its page. Two semesters can share one page folder, told apart by ?term= in the address.
//   shared  true when the course's page uses the shared project, so enrollment is set on the home page.
window.TERMS = [
  { id: 'fall', name: 'Semester 1 (Fall)', short: 'Fall' },
  { id: 'spring', name: 'Semester 2 (Spring)', short: 'Spring' },
  { id: 'year', name: 'All year', short: 'All year' }
];

window.COURSES = [
  { id: 'principles-fall', term: 'fall', code: '7183', name: 'Principles of Computing', path: 'principles-computing/?term=fall', shared: true },
  { id: 'software-cloud-fall', term: 'fall', code: '7488', name: 'Software and Cloud Foundations', path: 'software-cloud/?term=fall', shared: true },
  { id: 'principles-spring', term: 'spring', code: '7183', name: 'Principles of Computing', path: 'principles-computing/?term=spring', shared: true },
  { id: 'software-cloud-spring', term: 'spring', code: '7488', name: 'Software and Cloud Foundations', path: 'software-cloud/?term=spring', shared: true },
  { id: 'software-development-spring', term: 'spring', code: '7184', name: 'Software Development', path: 'software-development/?term=spring', shared: true },
  { id: 'web-database-spring', term: 'spring', code: '7185', name: 'Website and Database Development', path: 'web-database/?term=spring', shared: true },
  { id: 'capstone-spring', term: 'spring', code: '7253', name: 'Software Development Capstone: C#', path: 'capstone-csharp/', shared: true },
  { id: 'digilib-mastery', term: 'year', code: 'FRC 829', name: 'DigiLib Mastery', path: 'digilib-mastery/', shared: true }
];
