// Accounts and saved progress, using Firebase (Google sign-in + Firestore).
// Does nothing unless js/firebase-config.js has a config, so the site still works without it.
(function () {
  'use strict';

  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var config = window.FIREBASE_CONFIG;

  function loadScript(name) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = SDK + name;
      script.onload = resolve;
      script.onerror = function () { reject(new Error('Could not load ' + name)); };
      document.head.appendChild(script);
    });
  }

  // On the shared project every course keeps its data under courses/<course id>, and the page says
  // which course it is with SITE_CONFIG.course. A course still on a project of its own has no
  // course id, and its collections sit at the top level as they always have.
  // Read when it is needed, not when this file loads: js/site.js is loaded after this file.
  function courseId() {
    return (window.SITE_CONFIG || {}).course || '';
  }

  function col(name) {
    var db = firebase.firestore();
    return courseId() ? db.collection('courses').doc(courseId()).collection(name) : db.collection(name);
  }

  function users() {
    return col('users');
  }

  // Top-level class list of a course on its own project.
  function allowed() {
    return firebase.firestore().collection('allowed');
  }

  // Shared project: one document per student, named by email, listing the courses they are in.
  function students() {
    return firebase.firestore().collection('students');
  }

  function course() {
    return col(courseId() ? 'content' : 'course');
  }

  window.Cloud = {
    configured: !!config,

    // Loads Firebase, then calls onUser with {uid, name, email} or null whenever sign-in changes.
    init: function (onUser) {
      if (!config) return Promise.resolve();
      return loadScript('firebase-app-compat.js')
        .then(function () {
          return Promise.all([loadScript('firebase-auth-compat.js'), loadScript('firebase-firestore-compat.js')]);
        })
        .then(function () {
          firebase.initializeApp(config);
          // A test page can point at the local emulators: ?emulator=1 on localhost only.
          if (location.hostname === 'localhost' && /[?&]emulator=1/.test(location.search)) {
            firebase.auth().useEmulator('http://localhost:9099');
            firebase.firestore().useEmulator('localhost', 8085);
          }
          firebase.auth().onAuthStateChanged(function (user) {
            onUser(user ? { uid: user.uid, name: user.displayName || '', email: user.email || '' } : null);
          });
        });
    },

    signIn: function () {
      return firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
    },

    signOut: function () {
      return firebase.auth().signOut();
    },

    // The saved record for one student, or null if they have never saved.
    load: function (uid) {
      return users().doc(uid).get().then(function (snapshot) {
        return snapshot.exists ? snapshot.data() : null;
      });
    },

    save: function (uid, record) {
      return users().doc(uid).set(record);
    },

    // Teachers are the accounts with a document in the "teachers" collection (see ACCOUNTS.md).
    isTeacher: function (uid) {
      return firebase.firestore().collection('teachers').doc(uid).get()
        .then(function (snapshot) {
          if (!snapshot.exists) return false;
          if (!courseId()) return true;
          // On the shared project a teacher has every course (all: true) or a list of them.
          var data = snapshot.data();
          return data.all === true || (Array.isArray(data.courses) && data.courses.indexOf(courseId()) !== -1);
        })
        .catch(function () { return false; });
    },

    // Whether this email is on the class list.
    isAllowed: function (email) {
      if (courseId()) {
        return students().doc(email.toLowerCase()).get()
          .then(function (snapshot) {
            return snapshot.exists && Array.isArray(snapshot.data().courses) && snapshot.data().courses.indexOf(courseId()) !== -1;
          })
          .catch(function () { return false; });
      }
      return allowed().doc(email.toLowerCase()).get()
        .then(function (snapshot) { return snapshot.exists; })
        .catch(function () { return false; });
    },

    // The class list, as an array of emails. Teachers only.
    listAllowed: function () {
      if (courseId()) {
        return students().where('courses', 'array-contains', courseId()).get().then(function (query) {
          return query.docs.map(function (doc) { return doc.id; });
        });
      }
      return allowed().get().then(function (query) {
        return query.docs.map(function (doc) { return doc.id; });
      });
    },

    addAllowed: function (emails) {
      var batch = firebase.firestore().batch();
      emails.forEach(function (email) {
        if (courseId()) batch.set(students().doc(email), { courses: firebase.firestore.FieldValue.arrayUnion(courseId()) }, { merge: true });
        else batch.set(allowed().doc(email), { added: Date.now() });
      });
      return batch.commit();
    },

    removeAllowed: function (email) {
      if (courseId()) return students().doc(email).update({ courses: firebase.firestore.FieldValue.arrayRemove(courseId()) });
      return allowed().doc(email).delete();
    },

    // The course is stored as one "meta" document, one document per activity and one per lab file.
    // Returns the same object that js/course.js defines, or null if nothing is published.
    // On the shared project a student is sent only the activities that have been assigned
    // (the rules refuse the rest), so a quest can list ids that are not in "lessons".
    loadCourse: function (asTeacher) {
      var wanted = courseId() && !asTeacher ? course().where('open', '==', true) : course();
      return wanted.get().then(function (query) {
        var out = null;
        var lessons = {};
        var files = {};
        query.docs.forEach(function (doc) {
          if (doc.id === 'meta') out = doc.data();
          else if (doc.id.indexOf('a_') === 0) { var lesson = JSON.parse(doc.data().json); lessons[lesson.id] = lesson; }
          else if (doc.id.indexOf('f_') === 0) {
            // DigiLib lessons published before December 2026 wrapped each file with its id.
            var file = JSON.parse(doc.data().json);
            files[doc.id.slice(2)] = file.fileId && file.file ? file.file : file;
          }
        });
        if (!out) return null;
        out.lessons = lessons;
        out.files = files;
        return out;
      });
    },

    // The student calendar, as { md, publishedAt }, or null when the course has none. It is one
    // document of its own, so everyone in the course can read it whether or not any work is
    // assigned. Only courses on the shared project have one.
    loadCalendar: function () {
      if (!courseId()) return Promise.resolve(null);
      return col('calendar').doc('student').get().then(function (snapshot) {
        var data = snapshot.exists ? snapshot.data() : null;
        return data && typeof data.md === 'string' && data.md.trim() !== '' ? data : null;
      });
    },

    // The knowledge check answers, by activity id: [{ answer or accept, answerText, explain }].
    // Teachers only (see firestore.rules). The teacher's read-through uses it.
    loadKey: function () {
      return col('keys').doc('course').get().then(function (snapshot) {
        var out = {};
        if (!snapshot.exists) return out;
        (JSON.parse(snapshot.data().json).activities || []).forEach(function (activity) { out[activity.id] = activity.key || []; });
        return out;
      });
    },

    // Just the summary: when the published course was built and published.
    loadCourseMeta: function () {
      return course().doc('meta').get().then(function (snapshot) {
        return snapshot.exists ? snapshot.data() : null;
      });
    },

    // Turns a built course (what js/course.js defines) into the documents that get stored.
    // Students get the knowledge checks without their answers. The answers go in a separate
    // "key" document that only teachers and the grading job can read.
    // "follow" names the files that are kept back until one of their lessons is assigned: the
    // source files of code walkthroughs. A course with nothing but walkthroughs has no key.
    // The publish command (tools/publish.mjs) calls this too, so there is one copy of the logic.
    courseDocs: function (data) {
      var graded = [];
      var follow = {};
      var onlyWalks = Object.keys(data.lessons).length > 0;
      var docs = {};
      Object.keys(data.lessons).forEach(function (id) {
        var lesson = data.lessons[id];
        var published = lesson;
        if (lesson.type === 'quiz') {
          published = Object.assign({}, lesson, {
            remote: true,
            steps: lesson.steps.map(function (step) {
              return step.options ? { kind: 'ask', q: step.q, options: step.options } : { kind: 'ask', q: step.q };
            })
          });
        }
        docs['a_' + id] = { json: JSON.stringify(published) };
        if (lesson.type === 'walk') (follow['f_' + lesson.fileId] = follow['f_' + lesson.fileId] || []).push('a_' + id);
        else onlyWalks = false;
        if (lesson.points) {
          graded.push({
            id: id, type: lesson.type, title: lesson.title, points: lesson.points, category: lesson.category,
            attempts: lesson.attempts || 0, canvas: lesson.canvas || '',
            key: lesson.type !== 'quiz' ? [] : lesson.steps.map(function (step) {
              return step.options
                ? { answer: step.answer, answerText: step.options[step.answer], explain: step.explain || '' }
                : { accept: step.accept, answerText: step.accept[0].text, explain: step.explain || '' };
            })
          });
        }
      });
      Object.keys(data.files).forEach(function (fileId) {
        docs['f_' + fileId] = { json: JSON.stringify(data.files[fileId]) };
      });
      docs.meta = {
        title: data.title || '', categories: data.categories || [], builtAt: data.builtAt || '',
        quests: data.quests, publishedAt: Date.now()
      };
      if (data.sources) docs.meta.sources = data.sources;
      return { docs: docs, follow: follow, key: onlyWalks ? null : { json: JSON.stringify({ activities: graded }), publishedAt: Date.now() } };
    },

    // Which activities are assigned, as { activity id: true or false }. Teachers only.
    // Returns null for a course on its own project, where everything published is assigned.
    listAssigned: function () {
      if (!courseId()) return Promise.resolve(null);
      return course().get().then(function (query) {
        var out = {};
        query.docs.forEach(function (doc) {
          if (doc.id.indexOf('a_') === 0) out[doc.id.slice(2)] = doc.data().open === true;
        });
        return out;
      });
    },

    // Assigns activities to the class, or takes them back. Teachers only. fileOpen is
    // { file id: true or false } for the files that follow those activities (see courseDocs).
    setAssigned: function (ids, open, fileOpen) {
      var batch = firebase.firestore().batch();
      ids.forEach(function (id) { batch.update(course().doc('a_' + id), { open: open }); });
      Object.keys(fileOpen || {}).forEach(function (fileId) { batch.update(course().doc('f_' + fileId), { open: fileOpen[fileId] }); });
      return batch.commit();
    },

    // Replaces the published course. Teachers only.
    // On the shared project an activity that was already assigned stays assigned, and a new one
    // waits until the teacher assigns it on the Class page.
    saveCourse: function (data) {
      var built = window.Cloud.courseDocs(data);
      var docs = built.docs;
      return course().get().then(function (query) {
        if (courseId()) {
          var wasOpen = {};
          query.docs.forEach(function (doc) { wasOpen[doc.id] = doc.data().open === true; });
          Object.keys(docs).forEach(function (docId) {
            if (docId.indexOf('a_') === 0) docs[docId].open = wasOpen[docId] === true;
          });
          Object.keys(docs).forEach(function (docId) {
            if (docId.indexOf('a_') === 0) return;
            docs[docId].open = built.follow[docId] ? built.follow[docId].some(function (id) { return docs[id].open; }) : true;
          });
        }
        var batch = firebase.firestore().batch();
        Object.keys(docs).forEach(function (docId) { batch.set(course().doc(docId), docs[docId]); });
        query.docs.forEach(function (doc) { if (!docs[doc.id]) batch.delete(doc.ref); });
        if (built.key) batch.set(col('keys').doc('course'), built.key);
        return batch.commit();
      });
    },

    // Hands in one attempt at a knowledge check. The grading job scores it later.
    // It can be written once and never changed (see firestore.rules).
    submitAttempt: function (user, quizId, attempt, answers) {
      var id = user.uid + '__' + quizId + '__' + attempt;
      return col('submissions').doc(id).set({
        uid: user.uid, email: user.email, quiz: quizId, attempt: attempt, answers: answers, t: Date.now(), graded: false
      });
    },

    // Hands in a build activity. Handing in again replaces the earlier work.
    // Resolves with the time recorded on the hand-in.
    handIn: function (user, activityId, fields, auto) {
      var t = Date.now();
      return col('handins').doc(user.uid + '__' + activityId).set({
        uid: user.uid, email: user.email, activity: activityId, fields: fields, auto: auto, t: t
      }).then(function () { return t; });
    },

    // The teacher's scores for one student's build activities, by activity id.
    loadScores: function (uid) {
      return col('scores').where('uid', '==', uid).get().then(function (query) {
        var out = {};
        query.docs.forEach(function (doc) { out[doc.data().activity] = doc.data(); });
        return out;
      });
    },

    // Every hand-in. Teachers only.
    listHandins: function () {
      return col('handins').get().then(function (query) {
        return query.docs.map(function (doc) { return doc.data(); });
      });
    },

    // Every score, by "<account ID>__<activity id>". Teachers only.
    listScores: function () {
      return col('scores').get().then(function (query) {
        var out = {};
        query.docs.forEach(function (doc) { out[doc.id] = doc.data(); });
        return out;
      });
    },

    // Records a teacher's score for one student's build activity.
    saveScore: function (uid, activityId, score) {
      return col('scores').doc(uid + '__' + activityId).set({
        uid: uid, activity: activityId, rows: score.rows, total: score.total,
        comment: score.comment || '', handinT: score.handinT || 0, t: Date.now()
      });
    },

    // The grades the grading job has recorded for one student, or null if there are none yet.
    loadGrades: function (uid) {
      return col('grades').doc(uid).get().then(function (snapshot) {
        return snapshot.exists ? snapshot.data() : null;
      });
    },

    // Every student's recorded grades, by account ID. Teachers only.
    listGrades: function () {
      return col('grades').get().then(function (query) {
        var out = {};
        query.docs.forEach(function (doc) { out[doc.id] = doc.data(); });
        return out;
      });
    },

    // Every student's record. The security rules only allow this for teachers.
    listStudents: function () {
      return users().get().then(function (query) {
        return query.docs.map(function (doc) { return doc.data(); });
      });
    }
  };
})();
