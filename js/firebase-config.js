// The shared Firebase project, walker-cs, which handles sign-in for every course and stores each
// course's content, enrollment, progress and grades. Every course page on the shared project
// loads this one file.
//
// These values identify the project. They are not secret and are safe to commit.
// What protects the data is firestore.rules at the top of this repo.

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyD1Y7eBJe4-xIeG90kID1NHfkqv1YRqVfk",
  authDomain: "walker-cs.firebaseapp.com",
  projectId: "walker-cs",
  storageBucket: "walker-cs.firebasestorage.app",
  messagingSenderId: "898794398424",
  appId: "1:898794398424:web:d6d9ee729d291871a7edad"
};
