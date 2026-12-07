export const BACKUP_VERSION = 7;

export function downloadBackup(data, filename) {
  const content = JSON.stringify({...data,schemaVersion:BACKUP_VERSION}, null, 2);
  const url = URL.createObjectURL(new Blob([content], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
