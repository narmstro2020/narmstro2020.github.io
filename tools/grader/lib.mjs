// The grading rules, with no database or network code, so they can be tested on their own.

export function normalizeAnswer(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

// key is one question's answer: { answer: optionNumber } or { accept: [{ text, ci }] }.
// value is what the student handed in: the chosen option number, or the typed text.
export function isRight(key, value) {
  if (value === undefined || value === null || value === '') return false;
  if (typeof key.answer === 'number') return /^\d+$/.test(String(value)) && Number(value) === key.answer;
  const typed = normalizeAnswer(value);
  return (key.accept || []).some((answer) => {
    const want = normalizeAnswer(answer.text);
    return answer.ci ? want.toLowerCase() === typed.toLowerCase() : want === typed;
  });
}

export function scoreAttempt(activity, answers) {
  const marks = activity.key.map((key, i) => isRight(key, (answers || {})[i]));
  return { right: marks.filter(Boolean).length, total: marks.length, marks };
}

const round2 = (n) => Math.round(n * 100) / 100;

// Adds one handed-in attempt to a student's grades. Returns what happened to it.
//   graded            scored and recorded
//   duplicate         that attempt number is already recorded
//   out-of-order      an earlier attempt is missing
//   no-attempts-left  the student has used every attempt
//   unknown-check     there is no knowledge check with that id
export function applySubmission(grades, activity, submission) {
  if (!activity || activity.type !== 'quiz') return 'unknown-check';
  const item = grades.items[activity.id] || (grades.items[activity.id] = { type: 'quiz', attempts: [] });
  const next = item.attempts.length + 1;
  if (submission.attempt < next) return 'duplicate';
  if (next > activity.attempts) return 'no-attempts-left';
  if (submission.attempt > next) return 'out-of-order';
  const score = scoreAttempt(activity, submission.answers);
  item.attempts.push({ n: next, right: score.right, total: score.total, marks: score.marks, t: submission.t || 0 });
  return 'graded';
}

// Records a finished coding lab. Labs are graded on completion, as reported by the student's browser.
export function applyLab(grades, activity, progress) {
  if (!progress || !progress.done) return false;
  const item = grades.items[activity.id] || (grades.items[activity.id] = { type: 'lab' });
  if (item.done) return false;
  item.done = true;
  return true;
}

// Records the teacher's score for a build activity. Returns true if anything changed.
// score is { total, rows, comment, handinT, t } as saved from the site's Hand-ins page.
export function applyScore(grades, activity, score) {
  if (!activity || activity.type !== 'build' || typeof score.total !== 'number') return false;
  const total = round2(Math.max(0, Math.min(activity.points, score.total)));
  const item = grades.items[activity.id] || (grades.items[activity.id] = { type: 'build' });
  if (item.scored === total && item.scoredAt === (score.t || 0)) return false;
  item.scored = total;
  item.scoredAt = score.t || 0;
  item.comment = score.comment || '';
  return true;
}

// Works out the points for every item, and decides whether the answers may be shown yet.
// Run after any change, and whenever the published course changes.
export function settle(grades, activities) {
  for (const [id, item] of Object.entries(grades.items)) {
    const activity = activities[id];
    if (!activity) continue;   // no longer in the course: keep the record as it was
    item.points = activity.points;
    if (item.type === 'lab') {
      item.earned = item.done ? activity.points : null;
      continue;
    }
    if (item.type === 'build') {
      item.earned = typeof item.scored === 'number' ? Math.min(item.scored, activity.points) : null;
      continue;
    }
    if (!item.attempts.length) { item.earned = null; item.reveal = null; continue; }
    const best = Math.max(...item.attempts.map((a) => (a.total ? a.right / a.total : 0)));
    item.earned = round2(activity.points * best);
    const finished = item.attempts.length >= activity.attempts || item.attempts.some((a) => a.right === a.total);
    item.reveal = finished ? activity.key.map((key) => ({ answerText: key.answerText || '', explain: key.explain || '' })) : null;
  }
  return grades;
}

// The grades that Canvas does not have yet: [{ id, assignment, earned }].
export function unsynced(grades, activities) {
  const out = [];
  for (const [id, item] of Object.entries(grades.items)) {
    const activity = activities[id];
    if (!activity || !activity.canvas || typeof item.earned !== 'number') continue;
    if (item.synced === item.earned && item.syncedTo === String(activity.canvas)) continue;
    out.push({ id, assignment: String(activity.canvas), earned: item.earned });
  }
  return out;
}
