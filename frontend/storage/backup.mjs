export const BACKUP_VERSION = 7;

export function serializeBackup(data) {
  const {learningGeneration, ...backup} = data;
  for (const field of ['events', 'phraseEvents']) {
    if (Array.isArray(backup[field])) {
      backup[field] = backup[field].map(({roundId, ...event}) => event);
    }
  }
  return JSON.stringify({...backup, schemaVersion: BACKUP_VERSION}, null, 2);
}

export function downloadBackup(data, filename) {
  const content = serializeBackup(data);
  const url = URL.createObjectURL(new Blob([content], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
