import {normalizeStory} from './model.mjs';

import {BACKUP_VERSION, MAX_IMPORT_BYTES, MAX_IMPORT_BOOKS} from '../storage/backup.mjs';

export function storiesFromBackup(backup, config) {
  if (!Number.isInteger(backup?.schemaVersion) || backup.schemaVersion < 1 || backup.schemaVersion > BACKUP_VERSION) {
    throw new Error('Escolha uma cópia local compatível do Pequenas Girafas.');
  }
  const library = backup.storyLibrary === undefined
    ? (backup.storyDraft ? [{title:'Minha primeira história',draft:backup.storyDraft}] : [])
    : backup.storyLibrary;
  if (!Array.isArray(library)) throw new Error('A biblioteca da cópia está inválida.');

  if (library.length > MAX_IMPORT_BOOKS) {
    throw new Error('A cópia tem mais de 200 livros. Baixe cada livro separadamente no dispositivo de origem.');
  }

  return library.map((story, index) => {
    const title = typeof story?.title === 'string' ? story.title.trim() : '';
    const draft = normalizeStory(story?.draft, config);
    if (!title || title.length > 80 || !draft?.pages.length ||
        (story.draft.coverPage !== undefined && story.draft.coverPage !== draft.coverPage) ||
        story.draft.pages.some((page, i) => {
          if (page.art === undefined) return false;
          const normalized = draft.pages[i].art ?? [];
          return !Array.isArray(page.art) || page.art.length !== normalized.length ||
            page.art.some((mark, j) => mark.kind === 'stroke' && mark.points.length !== normalized[j].points.length);
        })) {
      throw new Error(`Não foi possível abrir o livro ${index+1} desta cópia. Nenhum livro foi importado.`);
    }
    return {title,draft};
  });
}

export function setupStoryImport({config, importBooks}) {
  const el = id => document.getElementById(id);
  const input = el('story-import-file');
  const preview = el('story-import-preview');
  const titles = el('story-import-titles');
  const status = el('story-import-status');
  const confirm = el('story-import-confirm');
  const cancel = el('story-import-cancel');
  let pending = [];
  let selection = 0;

  function reset() {
    selection++;
    pending = [];
    input.value = '';
    titles.replaceChildren();
    preview.hidden = true;
    status.textContent = '';
  }

  const group = el('adult-backup');
  const picker = el('import-books');
  group.addEventListener('toggle', () => { if (!group.open) reset(); });
  picker.addEventListener('toggle', () => { if (!picker.open) reset(); });
  input.addEventListener('change', async () => {
    const [file] = input.files;
    reset();
    if (!file) return;
    const current = selection;
    status.textContent = 'Lendo a cópia neste dispositivo…';
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        throw new Error('O arquivo ultrapassa 10 MiB. Baixe cada livro separadamente no dispositivo de origem.');
      }
      const content = await file.text();
      if (current !== selection) return;
      let backup;
      try { backup = JSON.parse(content); }
      catch { throw new Error('O arquivo não é uma cópia JSON válida.'); }
      pending = storiesFromBackup(backup, config);
      if (!pending.length) {
        status.textContent = 'Esta cópia não contém livros salvos.';
        return;
      }
      titles.replaceChildren(...pending.map(({title}) => {
        const item = document.createElement('li');
        item.textContent = title;
        return item;
      }));
      preview.hidden = false;
      status.textContent = `${pending.length} livro(s) na cópia. Confira os títulos antes de importar.`;
      confirm.focus();
    } catch (error) {
      if (current === selection) status.textContent = error.message || 'Não foi possível ler o arquivo.';
    }
  });
  cancel.addEventListener('click', () => { reset();input.focus(); });
  confirm.addEventListener('click', async () => {
    if (!pending.length || confirm.disabled) return;
    input.disabled = confirm.disabled = cancel.disabled = true;
    try {
      const added = await importBooks(pending);
      reset();
      status.textContent = added
        ? `${added} livro(s) adicionado(s) à sua biblioteca.`
        : 'Esses livros já estão na sua biblioteca.';
    } catch (error) {
      status.textContent = error.message || 'Não foi possível importar. Tente novamente.';
    } finally {
      input.disabled = confirm.disabled = cancel.disabled = false;
      (preview.hidden ? input : confirm).focus();
    }
  });
  return {reset};
}
