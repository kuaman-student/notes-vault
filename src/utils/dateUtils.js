// High-precision timestamp extractor supporting Firestore Timestamps, ISO strings, and epoch numbers
export function getNoteTimestamp(note) {
  if (!note) return 0;

  const tryExtract = (val) => {
    if (!val) return 0;
    if (typeof val === 'string') {
      const parsed = Date.parse(val);
      if (!Number.isNaN(parsed)) return parsed;
    }
    if (val.toDate && typeof val.toDate === 'function') {
      return val.toDate().getTime();
    }
    if (typeof val.seconds === 'number') {
      return val.seconds * 1000;
    }
    return 0;
  };

  return (
    tryExtract(note.updatedAt) ||
    tryExtract(note.cloudSyncedAt) ||
    tryExtract(note.createdAt) ||
    (typeof note.timestamp === 'number' ? note.timestamp : 0) ||
    tryExtract(note.lastUpdated) ||
    (() => {
      if (note.id && typeof note.id === 'string') {
        const match = note.id.match(/\d{10,13}/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (!Number.isNaN(num) && num > 1000000000) {
            return num < 10000000000 ? num * 1000 : num;
          }
        }
      }
      return 0;
    })()
  );
}

export function formatNoteTimeAgo(note, referenceNowMs = Date.now()) {
  const ts = getNoteTimestamp(note);
  if (!ts) return note?.lastUpdated || 'Recently';

  const diffMs = referenceNowMs - ts;
  if (diffMs < 0) return 'Just now';
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  });
}

export function formatDateSafe(ts) {
  if (!ts) return 'Recent';
  try {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return 'Recent';
  }
}
