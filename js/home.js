// The site's home page: sign in once, see the courses you are enrolled in, and open one.
// The account that runs the site also gets the enrollment table, where each student is ticked
// into the courses they take.
(function () {
  'use strict';

  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var COURSES = window.COURSES || [];
  var TERMS = window.TERMS || [];
  var SHARED = COURSES.filter(function (course) { return course.shared; });

  function termShort(course) {
    var term = TERMS.filter(function (t) { return t.id === course.term; })[0];
    return term ? term.short : '';
  }
  var home = document.getElementById('home');
  var accountButton = document.getElementById('account');
  var user = null;
  var teacher = null;     // the signed-in account's teachers document, or null
  var mine = [];          // course ids the signed-in student is enrolled in
  var students = null;    // admin only: [{ email, courses, name }]
  var filter = '';
  var state = 'loading';  // loading, out, in or error

  function esc(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(text, kind) {
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast-' + kind : '');
    el.textContent = text;
    document.getElementById('toasts').appendChild(el);
    setTimeout(function () { el.remove(); }, 4000);
  }

  function loadScript(name) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = SDK + name;
      script.onload = resolve;
      script.onerror = function () { reject(new Error('Could not load ' + name)); };
      document.head.appendChild(script);
    });
  }

  function db() {
    return firebase.firestore();
  }

  function isAdmin() {
    return !!teacher && teacher.all === true;
  }

  function teaches(id) {
    return !!teacher && (teacher.all === true || (teacher.courses || []).indexOf(id) !== -1);
  }

  function cardHtml(course, note) {
    return '<a class="card" href="' + esc(course.path) + '">' +
      '<div class="card-top"><span class="chip">' + esc(course.code) + '</span>' + (note ? '<span>' + esc(note) + '</span>' : '') + '</div>' +
      '<div class="card-title">' + esc(course.name) + '</div></a>';
  }

  // ---------- What everyone sees ----------

  function render() {
    accountButton.hidden = state === 'loading' || state === 'error';
    accountButton.textContent = user ? 'Sign out' : 'Sign in with Google';

    var html = '<h1>Walker Career Center Computer Science</h1>';
    if (state === 'loading') {
      home.innerHTML = html + '<p class="muted">Loading…</p>';
      return;
    }
    if (state === 'error') {
      home.innerHTML = html + '<p>Could not reach the sign-in service. Check the internet connection and reload the page.</p>';
      return;
    }
    if (!user) {
      html += '<p>Sign in with your school Google account to open your courses.</p>' +
        '<div class="actions"><button type="button" class="btn primary" id="sign-in">Sign in with Google</button></div>';
    } else {
      var open = SHARED.filter(function (course) { return teaches(course.id) || mine.indexOf(course.id) !== -1; });
      html += '<p class="muted">Signed in as ' + esc(user.displayName || user.email) + '.</p><h2>Your courses</h2>';
      html += open.length
        ? TERMS.map(function (term) {
          var inTerm = open.filter(function (course) { return course.term === term.id; });
          return inTerm.length ? '<h3>' + esc(term.name) + '</h3><div class="courses">' +
            inTerm.map(function (course) { return cardHtml(course, teaches(course.id) ? 'Teacher' : ''); }).join('') + '</div>' : '';
        }).join('')
        : '<p>You are not enrolled in a course here yet. Ask your teacher to add <strong>' + esc(user.email) + '</strong>.</p>';
    }

    var separate = COURSES.filter(function (course) { return !course.shared; });
    if (separate.length) {
      html += '<h2>Other course sites</h2><p class="muted">These courses still have their own sign-in.</p>' +
        '<div class="courses">' + separate.map(function (course) { return cardHtml(course, ''); }).join('') + '</div>';
    }

    if (user && isAdmin()) html += adminHtml();
    if (user) html += '<p class="idline muted">Account ID: <code>' + esc(user.uid) + '</code></p>';
    home.innerHTML = html;

    var signIn = document.getElementById('sign-in');
    if (signIn) signIn.addEventListener('click', doSignIn);
    if (user && isAdmin() && students) bindAdmin();
  }

  // ---------- Enrollment (the account that runs the site) ----------

  function adminHtml() {
    // The form waits for the list, so a redraw never wipes out addresses that are being typed.
    if (!students) return '<h2>Enrollment</h2><p class="muted">Loading the students…</p>';
    var html = '<h2>Enrollment</h2>' +
      '<p class="muted">Tick the courses each student takes. A change is saved as soon as you make it, and the student sees the course the next time they load the site.</p>' +
      '<div class="addbox"><label for="add-emails"><strong>Add students</strong></label>' +
      '<textarea id="add-emails" rows="3" spellcheck="false" placeholder="School email addresses, one per line or separated by commas"></textarea>' +
      '<div class="row">' + SHARED.map(function (course) {
        return '<label><input type="checkbox" class="add-course" value="' + esc(course.id) + '"> ' + esc(course.code + ' ' + termShort(course)) + ' <span class="muted">' + esc(course.name) + '</span></label>';
      }).join('') + '<button type="button" class="btn primary" id="add-students">Add</button></div></div>';


    var shown = students.filter(function (student) { return student.email.indexOf(filter) !== -1; });
    html += '<div class="row" style="margin-bottom:10px"><label for="filter">Find</label>' +
      '<input id="filter" type="search" value="' + esc(filter) + '" placeholder="part of an email" style="padding:6px 8px;border:1px solid var(--border);border-radius:8px;font:inherit;background:var(--surface);color:var(--text)">' +
      '<span class="muted">' + shown.length + ' of ' + students.length + ' student' + (students.length === 1 ? '' : 's') + '</span></div>';
    if (!students.length) return html + '<p>No students yet. Add some above.</p>';

    html += '<div class="tablewrap"><table class="doc enroll"><thead><tr><th scope="col">Student</th>' +
      SHARED.map(function (course) {
        var count = students.filter(function (student) { return student.courses.indexOf(course.id) !== -1; }).length;
        return '<th scope="col">' + esc(course.code) + ' · ' + esc(termShort(course)) + '<br><span class="muted" style="font-weight:400">' + esc(course.name) + ' (' + count + ')</span></th>';
      }).join('') + '<th scope="col"><span class="visually-hidden">Remove</span></th></tr></thead><tbody>' +
      shown.map(function (student) {
        return '<tr data-email="' + esc(student.email) + '"><td>' + esc(student.email) + '</td>' +
          SHARED.map(function (course) {
            return '<td><input type="checkbox" class="enrolled" value="' + esc(course.id) + '" aria-label="' + esc(student.email + ' in ' + course.name + ', ' + termShort(course)) + '"' +
              (student.courses.indexOf(course.id) !== -1 ? ' checked' : '') + '></td>';
          }).join('') +
          '<td><button type="button" class="btn small remove">Remove</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    return html;
  }

  function loadStudents() {
    return db().collection('students').get().then(function (query) {
      students = query.docs.map(function (doc) {
        return { email: doc.id, courses: doc.data().courses || [], name: doc.data().name || '' };
      }).sort(function (a, b) { return a.email < b.email ? -1 : 1; });
    });
  }

  function findStudent(email) {
    return students.filter(function (student) { return student.email === email; })[0];
  }

  function bindAdmin() {
    document.getElementById('add-students').addEventListener('click', function () {
      var emails = document.getElementById('add-emails').value.split(/[\s,;]+/)
        .map(function (email) { return email.trim().toLowerCase(); })
        .filter(function (email) { return email !== ''; });
      var bad = emails.filter(function (email) { return !/^[^@\s\/]+@[^@\s\/]+\.[^@\s\/]+$/.test(email); });
      var ids = Array.prototype.map.call(document.querySelectorAll('.add-course:checked'), function (box) { return box.value; });
      if (!emails.length) { toast('Type at least one email address.', 'bad'); return; }
      if (bad.length) { toast('Not an email address: ' + bad[0], 'bad'); return; }
      if (!ids.length) { toast('Tick at least one course for these students.', 'bad'); return; }
      var batch = db().batch();
      emails.forEach(function (email) {
        batch.set(db().collection('students').doc(email), { courses: firebase.firestore.FieldValue.arrayUnion.apply(null, ids) }, { merge: true });
      });
      batch.commit().then(loadStudents).then(function () {
        toast('Added ' + emails.length + ' student' + (emails.length === 1 ? '' : 's') + '.');
        render();
      }).catch(function () { toast('Could not add the students. Reload and try again.', 'bad'); });
    });

    var find = document.getElementById('filter');
    if (find) {
      find.addEventListener('input', function () {
        filter = find.value.trim().toLowerCase();
        render();
        var again = document.getElementById('filter');
        again.focus();
        again.setSelectionRange(again.value.length, again.value.length);
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll('.enroll tbody tr'), function (row) {
      var email = row.getAttribute('data-email');
      Array.prototype.forEach.call(row.querySelectorAll('.enrolled'), function (box) {
        box.addEventListener('change', function () {
          var student = findStudent(email);
          var next = student.courses.filter(function (id) { return id !== box.value; });
          if (box.checked) next.push(box.value);
          row.classList.add('saving');
          db().collection('students').doc(email).set({ courses: next }, { merge: true }).then(function () {
            student.courses = next;
            render();
          }).catch(function () {
            toast('Could not save that change. Reload and try again.', 'bad');
            render();
          });
        });
      });
      row.querySelector('.remove').addEventListener('click', function () {
        if (!confirm('Remove ' + email + ' from every course? Their saved work is kept, but they cannot sign in to it until you add them again.')) return;
        db().collection('students').doc(email).delete().then(loadStudents).then(render)
          .catch(function () { toast('Could not remove the student. Reload and try again.', 'bad'); });
      });
    });
  }

  // ---------- Signing in ----------

  function doSignIn() {
    firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(function (error) {
      if (error && error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
        toast('Sign-in did not finish. Try again.', 'bad');
      }
    });
  }

  function onUser(next) {
    user = next;
    teacher = null;
    mine = [];
    students = null;
    if (!user) { state = 'out'; render(); return; }
    state = 'loading';
    render();
    var signedIn = user;
    Promise.all([
      db().collection('teachers').doc(user.uid).get().then(function (doc) { return doc.exists ? doc.data() : null; }).catch(function () { return null; }),
      db().collection('students').doc((user.email || '').toLowerCase()).get().then(function (doc) { return doc.exists ? doc.data().courses || [] : []; }).catch(function () { return []; })
    ]).then(function (answers) {
      if (user !== signedIn) return;
      teacher = answers[0];
      mine = answers[1];
      state = 'in';
      render();
      if (isAdmin()) {
        return loadStudents().catch(function () { students = []; toast('Could not load the students. Reload the page.', 'bad'); })
          .then(function () { if (user === signedIn) render(); });
      }
    });
  }

  accountButton.addEventListener('click', function () {
    if (user) firebase.auth().signOut();
    else doSignIn();
  });

  render();
  if (!window.FIREBASE_CONFIG) { state = 'error'; render(); return; }
  loadScript('firebase-app-compat.js')
    .then(function () { return Promise.all([loadScript('firebase-auth-compat.js'), loadScript('firebase-firestore-compat.js')]); })
    .then(function () {
      firebase.initializeApp(window.FIREBASE_CONFIG);
      // A test page can point at the local emulators: ?emulator=1 on localhost only.
      if (location.hostname === 'localhost' && /[?&]emulator=1/.test(location.search)) {
        firebase.auth().useEmulator('http://localhost:9099');
        firebase.firestore().useEmulator('localhost', 8085);
      }
      firebase.auth().onAuthStateChanged(onUser);
    })
    .catch(function () { state = 'error'; render(); });
})();
