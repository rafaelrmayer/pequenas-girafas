export const BACKUP_VERSION = 7;
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_BOOKS = 200;

export function serializeBackup(data) {
  const {events, phraseEvents, settings, storyDraft, storyLibrary, activeStoryId} = data;
  const backup = {events, phraseEvents, settings, storyDraft, storyLibrary, activeStoryId};
  for (const field of ['events', 'phraseEvents']) {
    if (Array.isArray(backup[field])) {
      backup[field] = backup[field].map(({roundId, ...event}) => event);
    }
  }
  return JSON.stringify({...backup, schemaVersion: BACKUP_VERSION});
}

export function downloadBackup(data, filename) {
  const content = serializeBackup(data);
  const file = new Blob([content], {type:'application/json'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return file.size <= MAX_IMPORT_BYTES && (data.storyLibrary?.length ?? 0) <= MAX_IMPORT_BOOKS;
}
