import {load} from './storage/store.mjs';

export function applyTheme(dark) {
  document.body.classList.toggle('dark', Boolean(dark));
  const root = document.documentElement;
  root.classList.toggle('dark', Boolean(dark));
  const palette = getComputedStyle(root);
  document.querySelector('meta[name="theme-color"]').content =
    palette.getPropertyValue(dark ? '--bg' : '--sun').trim();
}

// The privacy notice is a separate document, including when opened offline.
if (document.body.hasAttribute('data-privacy')) {
  async function restoreTheme() {
    try {
      const {settings} = await load();
      applyTheme(settings.dark);
    } catch {
      // The notice stays readable even when local storage is blocked.
    }
  }
  restoreTheme();
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreTheme();
  });
}
