export function formatUtcDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getDueReminderMeta(req) {
  if (!req || !req.endDate) return null;
  if (!['ACTIVE', 'OVERDUE'].includes(req.status)) return null;

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dueDate = new Date(req.endDate);
  const dueUtc = Date.UTC(
    dueDate.getUTCFullYear(),
    dueDate.getUTCMonth(),
    dueDate.getUTCDate(),
  );
  const diffDays = Math.round((dueUtc - todayUtc) / 86400000);

  if (req.status === 'OVERDUE' || diffDays < 0) {
    return {
      label: 'Overdue — return immediately',
      classes: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Due today',
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (diffDays === 1) {
    return {
      label: 'Upcoming return (due tomorrow)',
      classes: 'bg-blue-50 text-blue-700 border-blue-200',
    };
  }
  return null;
}
