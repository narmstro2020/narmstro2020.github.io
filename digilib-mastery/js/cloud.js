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

  // This course lives on the shared project with the other courses: its data sits under
  // courses/digilib-mastery, and who is enrolled is set on the site's home page (see ../js/courses.js).
  var COURSE_ID = 'digilib-mastery';

  function col(name) {
    return firebase.firestore().collection('courses').doc(COURSE_ID).collection(name);
  }

  function users() {
    return col('users');
  }

  // One document per student, named by email, listing the courses they are in.
  function students() {
    return firebase.firestore().collection('students');
  }

  function course() {
    return col('content');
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

    // A teacher has a document in "teachers" that covers every course (all: true) or lists this one.
    isTeacher: function (uid) {
      return firebase.firestore().collection('teachers').doc(uid).get()
        .then(function (snapshot) {
          if (!snapshot.exists) return false;
          var data = snapshot.data();
          return data.all === true || (Array.isArray(data.courses) && data.courses.indexOf(COURSE_ID) !== -1);
        })
        .catch(function () { return false; });
    },

    // Whether this email is on the class list.
    isAllowed: function (email) {
      return students().doc(email.toLowerCase()).get()
        .then(function (snapshot) {
          return snapshot.exists && Array.isArray(snapshot.data().courses) && snapshot.data().courses.indexOf(COURSE_ID) !== -1;
        })
        .catch(function () { return false; });
    },

    // The class list, as an array of emails. Teachers only.
    listAllowed: function () {
      return students().where('courses', 'array-contains', COURSE_ID).get().then(function (query) {
        return query.docs.map(function (doc) { return doc.id; });
      });
    },

    addAllowed: function (emails) {
      var batch = firebase.firestore().batch();
      emails.forEach(function (email) {
        batch.set(students().doc(email), { courses: firebase.firestore.FieldValue.arrayUnion(COURSE_ID) }, { merge: true });
      });
      return batch.commit();
    },

    removeAllowed: function (email) {
      return students().doc(email).update({ courses: firebase.firestore.FieldValue.arrayRemove(COURSE_ID) });
    },

    // The lessons are stored as one "meta" document, one document per lesson (a_<id>) and one per
    // source file (f_<id>). Returns the same object that js/lessons.js defines, or null if nothing
    // is published. A student is sent only the lessons that have been assigned, and their files.
    loadCourse: function (asTeacher) {
      var wanted = asTeacher ? course() : course().where('open', '==', true);
      return wanted.get().then(function (query) {
        var out = null;
        var lessons = {};
        var files = {};
        query.docs.forEach(function (doc) {
          if (doc.id === 'meta') out = doc.data();
          else if (doc.id.indexOf('a_') === 0) { var lesson = JSON.parse(doc.data().json); lessons[lesson.id] = lesson; }
          else if (doc.id.indexOf('f_') === 0) { var part = JSON.parse(doc.data().json); files[part.fileId] = part.file; }
        });
        if (!out) return null;
        out.lessons = lessons;
        out.files = files;
        return out;
      });
    },

    // Just the summary: which commits the published lessons were built from, and when.
    loadCourseMeta: function () {
      return course().doc('meta').get().then(function (snapshot) {
        return snapshot.exists ? snapshot.data() : null;
      });
    },

    // Turns the built lessons (what js/lessons.js defines) into the documents that get stored.
    // "follow" says which lessons each file belongs to: a file is sent to students once any of
    // its lessons is assigned. The publish command (../tools/publish.mjs) calls this too.
    courseDocs: function (data) {
      var docs = {};
      var follow = {};
      Object.keys(data.files).forEach(function (fileId) {
        docs['f_' + fileId] = { json: JSON.stringify({ fileId: fileId, file: data.files[fileId] }) };
        follow['f_' + fileId] = [];
      });
      Object.keys(data.lessons).forEach(function (id) {
        var lesson = data.lessons[id];
        docs['a_' + id] = { json: JSON.stringify(lesson) };
        if (follow['f_' + lesson.fileId]) follow['f_' + lesson.fileId].push('a_' + id);
      });
      docs.meta = { title: data.title || '', sources: data.sources || {}, quests: data.quests, publishedAt: Date.now() };
      return { docs: docs, key: null, follow: follow };
    },

    // Which lessons are assigned, as { lesson id: true or false }. Teachers only.
    listAssigned: function () {
      return course().get().then(function (query) {
        var out = {};
        query.docs.forEach(function (doc) {
          if (doc.id.indexOf('a_') === 0) out[doc.id.slice(2)] = doc.data().open === true;
        });
        return out;
      });
    },

    // Assigns lessons to the class, or takes them back. fileOpen is { file id: true or false } for
    // the files those lessons belong to: whether any of the file's lessons is still assigned.
    setAssigned: function (ids, open, fileOpen) {
      var batch = firebase.firestore().batch();
      ids.forEach(function (id) { batch.update(course().doc('a_' + id), { open: open }); });
      Object.keys(fileOpen).forEach(function (fileId) { batch.update(course().doc('f_' + fileId), { open: fileOpen[fileId] }); });
      return batch.commit();
    },

    // Replaces the published lessons. Teachers only. A lesson that was already assigned stays
    // assigned, and a new one waits until the teacher assigns it on the Class page.
    saveCourse: function (data) {
      var built = window.Cloud.courseDocs(data);
      var docs = built.docs;
      return course().get().then(function (query) {
        var wasOpen = {};
        query.docs.forEach(function (doc) { wasOpen[doc.id] = doc.data().open === true; });
        Object.keys(docs).forEach(function (docId) {
          if (docId.indexOf('a_') === 0) docs[docId].open = wasOpen[docId] === true;
        });
        Object.keys(docs).forEach(function (docId) {
          if (docId.indexOf('a_') === 0) return;
          docs[docId].open = built.follow[docId] ? built.follow[docId].some(function (id) { return docs[id].open; }) : true;
        });
        var batch = firebase.firestore().batch();
        Object.keys(docs).forEach(function (docId) { batch.set(course().doc(docId), docs[docId]); });
        query.docs.forEach(function (doc) { if (!docs[doc.id]) batch.delete(doc.ref); });
        return batch.commit();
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
