import {pageNarration} from './model.mjs';
import {paintArt} from './art.mjs';

function element(tag, text) {
 const node = document.createElement(tag);
 if (text) node.textContent = text;
 return node;
}

function illustration(word) {
 const img = element('img');
 img.src = word.image;
 img.alt = word.text;
 return img;
}

function appendIllustration(sheet, page, config) {
 const pictures = element('div');
 pictures.className = 'book-pictures';
 const character = config.characters.find(item => item.id === page.characterId);
 const scene = config.scenes.find(item => item.id === page.sceneId);
 pictures.append(illustration(character), illustration(scene));
 sheet.append(pictures);

 if (!page.art?.length) return;
 const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
 drawing.setAttribute('viewBox', '0 0 480 300');
 drawing.setAttribute('class', 'story-art');
 drawing.setAttribute('role', 'img');
 drawing.setAttribute('aria-label', 'Desenho e figuras da página');
 paintArt(drawing, page.art, config.figures);
 sheet.append(drawing);
}

export function renderBookCover(cover, {title, page, config, heading = 'h1'}) {
 cover.replaceChildren(element(heading, title), element('p', 'Pequenas Girafas'));
 if (page) appendIllustration(cover, page, config);
}

export async function printBook({title, pages, coverPage, config, display, verify}) {
 await verify();
 const book = element('article');
 book.id = 'story-book-print';
 book.hidden = true;

 const cover = element('section');
 cover.className = 'book-cover';
 renderBookCover(cover, {title, page:pages[coverPage], config});
 book.append(cover);

 const stickerImages = new Map();
 for (const [index, page] of pages.entries()) {
  const sheet = element('section');
  sheet.append(element('h2', 'Página ' + (index + 1)));
  appendIllustration(sheet, page, config);
  for (const mark of page.art ?? []) {
   if (mark.kind === 'figure' && !stickerImages.has(mark.id)) {
    stickerImages.set(mark.id, illustration(config.figures.find(item => item.id === mark.id)));
   }
  }

  const phrase = pageNarration(page, config);
  if (phrase) sheet.append(element('p', display(phrase.text)));
  book.append(sheet);
 }

 function cleanup() {
  window.removeEventListener('afterprint', cleanup);
  document.body.classList.remove('printing-book');
  book.remove();
 }

 document.body.append(book);
 try {
  await Promise.all([...book.querySelectorAll('img'), ...stickerImages.values()].map(img => img.decode()));
  await verify();
  document.body.classList.add('printing-book');
  window.addEventListener('afterprint', cleanup, {once: true});
  window.print();
 } catch (error) {
  cleanup();
  throw error;
 }
}
