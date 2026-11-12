const reportStates = ['pending', 'ready', 'unassigned'];

function filterCourseReport(rows, filters = {}) {
 const search = (filters.search || '').trim().toLocaleLowerCase();
 return rows.filter(row => {
  if (filters.group && row.groupName !== filters.group) return false;
  if (filters.role && !row.roles.includes(filters.role)) return false;
  if (filters.userId && row.userId !== filters.userId) return false;
  if (search && !`${row.name} ${row.username}`.toLocaleLowerCase().includes(search)) return false;
  if (filters.state === 'pending' && row.pending === 0) return false;
  if (filters.state === 'ready' && (row.pending > 0 || row.expected === 0)) return false;
  if (filters.state === 'unassigned' && row.expected !== 0) return false;
  return true;
 });
}

module.exports = { filterCourseReport, reportStates };
