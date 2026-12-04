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

  function users() {
    return firebase.firestore().collection('users');
  }

  function allowed() {
    return firebase.firestore().collection('allowed');
  }

  function course() {
    return firebase.firestore().collection('course');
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
        .then(function (snapshot) { return snapshot.exists; })
        .catch(function () { return false; });
    },

    // Whether this email is on the class list.
    isAllowed: function (email) {
      return allowed().doc(email.toLowerCase()).get()
        .then(function (snapshot) { return snapshot.exists; })
        .catch(function () { return false; });
    },

    // The class list, as an array of emails. Teachers only.
    listAllowed: function () {
      return allowed().get().then(function (query) {
        return query.docs.map(function (doc) { return doc.id; });
      });
    },

    addAllowed: function (emails) {
      var batch = firebase.firestore().batch();
      emails.forEach(function (email) { batch.set(allowed().doc(email), { added: Date.now() }); });
      return batch.commit();
    },

    removeAllowed: function (email) {
      return allowed().doc(email).delete();
    },

    // The lessons are stored as one "meta" document plus one document per source file.
    // Returns the same object that js/lessons.js defines, or null if nothing is published.
    loadCourse: function () {
      return course().get().then(function (query) {
        var out = null;
        var parts = [];
        query.docs.forEach(function (doc) {
          if (doc.id === 'meta') out = doc.data();
          else parts.push(JSON.parse(doc.data().json));
        });
        if (!out) return null;
        out.lessons = {};
        out.files = {};
        parts.forEach(function (part) {
          out.files[part.fileId] = part.file;
          part.lessons.forEach(function (lesson) { out.lessons[lesson.id] = lesson; });
        });
        return out;
      });
    },

    // Just the summary: which commits the published lessons were built from, and when.
    loadCourseMeta: function () {
      return course().doc('meta').get().then(function (snapshot) {
        return snapshot.exists ? snapshot.data() : null;
      });
    },

    // Replaces the published lessons. Teachers only.
    saveCourse: function (data) {
      return course().get().then(function (query) {
        var batch = firebase.firestore().batch();
        var keep = { meta: true };
        Object.keys(data.files).forEach(function (fileId) {
          var lessons = Object.keys(data.lessons)
            .map(function (id) { return data.lessons[id]; })
            .filter(function (lesson) { return lesson.fileId === fileId; });
          keep['file_' + fileId] = true;
          batch.set(course().doc('file_' + fileId), {
            json: JSON.stringify({ fileId: fileId, file: data.files[fileId], lessons: lessons })
          });
        });
        query.docs.forEach(function (doc) { if (!keep[doc.id]) batch.delete(doc.ref); });
        batch.set(course().doc('meta'), {
          title: data.title || '', sources: data.sources || {}, quests: data.quests, publishedAt: Date.now()
        });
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
