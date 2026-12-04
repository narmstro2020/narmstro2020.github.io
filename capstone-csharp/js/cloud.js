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

    // The course is stored as one "meta" document, one document per activity and one per lab file.
    // Returns the same object that js/course.js defines, or null if nothing is published.
    loadCourse: function () {
      return course().get().then(function (query) {
        var out = null;
        var lessons = {};
        var files = {};
        query.docs.forEach(function (doc) {
          if (doc.id === 'meta') out = doc.data();
          else if (doc.id.indexOf('a_') === 0) { var lesson = JSON.parse(doc.data().json); lessons[lesson.id] = lesson; }
          else if (doc.id.indexOf('f_') === 0) files[doc.id.slice(2)] = JSON.parse(doc.data().json);
        });
        if (!out) return null;
        out.lessons = lessons;
        out.files = files;
        return out;
      });
    },

    // Just the summary: when the published course was built and published.
    loadCourseMeta: function () {
      return course().doc('meta').get().then(function (snapshot) {
        return snapshot.exists ? snapshot.data() : null;
      });
    },

    // Replaces the published course. Teachers only.
    // Students get the knowledge checks without their answers. The answers go in a separate
    // document that only teachers and the grading job can read.
    saveCourse: function (data) {
      var graded = [];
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
      return course().get().then(function (query) {
        var batch = firebase.firestore().batch();
        Object.keys(docs).forEach(function (docId) { batch.set(course().doc(docId), docs[docId]); });
        query.docs.forEach(function (doc) { if (!docs[doc.id]) batch.delete(doc.ref); });
        batch.set(firebase.firestore().collection('keys').doc('course'), {
          json: JSON.stringify({ activities: graded }), publishedAt: Date.now()
        });
        return batch.commit();
      });
    },

    // Hands in one attempt at a knowledge check. The grading job scores it later.
    // It can be written once and never changed (see firestore.rules).
    submitAttempt: function (user, quizId, attempt, answers) {
      var id = user.uid + '__' + quizId + '__' + attempt;
      return firebase.firestore().collection('submissions').doc(id).set({
        uid: user.uid, email: user.email, quiz: quizId, attempt: attempt, answers: answers, t: Date.now(), graded: false
      });
    },

    // Hands in a build activity. Handing in again replaces the earlier work.
    // Resolves with the time recorded on the hand-in.
    handIn: function (user, activityId, fields, auto) {
      var t = Date.now();
      return firebase.firestore().collection('handins').doc(user.uid + '__' + activityId).set({
        uid: user.uid, email: user.email, activity: activityId, fields: fields, auto: auto, t: t
      }).then(function () { return t; });
    },

    // The teacher's scores for one student's build activities, by activity id.
    loadScores: function (uid) {
      return firebase.firestore().collection('scores').where('uid', '==', uid).get().then(function (query) {
        var out = {};
        query.docs.forEach(function (doc) { out[doc.data().activity] = doc.data(); });
        return out;
      });
    },

    // Every hand-in. Teachers only.
    listHandins: function () {
      return firebase.firestore().collection('handins').get().then(function (query) {
        return query.docs.map(function (doc) { return doc.data(); });
      });
    },

    // Every score, by "<account ID>__<activity id>". Teachers only.
    listScores: function () {
      return firebase.firestore().collection('scores').get().then(function (query) {
        var out = {};
        query.docs.forEach(function (doc) { out[doc.id] = doc.data(); });
        return out;
      });
    },

    // Records a teacher's score for one student's build activity.
    saveScore: function (uid, activityId, score) {
      return firebase.firestore().collection('scores').doc(uid + '__' + activityId).set({
        uid: uid, activity: activityId, rows: score.rows, total: score.total,
        comment: score.comment || '', handinT: score.handinT || 0, t: Date.now()
      });
    },

    // The grades the grading job has recorded for one student, or null if there are none yet.
    loadGrades: function (uid) {
      return firebase.firestore().collection('grades').doc(uid).get().then(function (snapshot) {
        return snapshot.exists ? snapshot.data() : null;
      });
    },

    // Every student's recorded grades, by account ID. Teachers only.
    listGrades: function () {
      return firebase.firestore().collection('grades').get().then(function (query) {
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
