// Teacher reporting only: never select response_json or submitted_response_json here.
const { practiceStatus } = require('./case-practice.cjs');

async function practiceMetadata(pool, rows, caseId) {
  return rows(pool, `SELECT p.user_id,p.case_version,p.version,p.submitted_at,
      r.review_version,r.action,r.score
    FROM operation_case_practice p JOIN teaching_user u ON u.id=p.user_id
    LEFT JOIN operation_case_practice_review r ON r.user_id=p.user_id AND r.case_id=p.case_id
      AND r.case_version=p.case_version AND r.review_version=(
        SELECT MAX(h.review_version) FROM operation_case_practice_review h
        WHERE h.user_id=p.user_id AND h.case_id=p.case_id AND h.case_version=p.case_version)
    WHERE p.case_id=? AND u.role='student' AND u.active=1
      AND p.case_version=(SELECT MAX(v.case_version) FROM operation_case_practice v
        WHERE v.user_id=p.user_id AND v.case_id=p.case_id)`, [caseId]);
}

function practiceSummary(row) {
  const status = practiceStatus(row, row?.review_version == null ? null : row);
  // A never-submitted learner and a private draft are indistinguishable to the teacher.
  if (status === 'draft') return { status: 'unsubmitted', caseVersion: null, score: null };
  const score = status === 'reviewed' && Number.isInteger(row.score) && row.score >= 0 && row.score <= 100 ? row.score : null;
  return { status, caseVersion: row.case_version, score };
}

function learningOverview(students, includePractice) {
  const total = students.length;
  const reading = { complete: 0, learning: 0, unstarted: 0 };
  for (const row of students) reading[row.status]++;
  const percent = count => total ? Math.round(count*100/total) : null;
  const overview = { total, reading, readingCompletion: percent(reading.complete) };
  if (!includePractice) return overview;

  const counts = { unsubmitted: 0, submitted: 0, returned: 0, reviewed: 0 };
  const bands = [
    { label: '0–59', min: 0, max: 59, count: 0 },
    { label: '60–79', min: 60, max: 79, count: 0 },
    { label: '80–89', min: 80, max: 89, count: 0 },
    { label: '90–100', min: 90, max: 100, count: 0 },
  ];
  let graded = 0, sum = 0;
  for (const row of students) {
    const practice = row.practice;
    counts[practice.status]++;
    if (practice.status !== 'reviewed' || !Number.isInteger(practice.score) || practice.score < 0 || practice.score > 100) continue;
    graded++; sum += practice.score;
    bands.find(band => practice.score >= band.min && practice.score <= band.max).count++;
  }
  // A returned submission counts as having submitted, but not as reviewed/graded.
  overview.practice = {
    counts, submissionRate: percent(total-counts.unsubmitted), graded,
    averageScore: graded ? Math.round(sum*10/graded)/10 : null,
    bands: bands.map(({ label, count }) => ({ label, count })),
  };
  return overview;
}

module.exports = { practiceMetadata, practiceSummary, learningOverview };
