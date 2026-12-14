import {relatedWords} from '../ai/semantic-expansion/graph.mjs';
import {speak, stop} from '../accessibility/speech.mjs';

const commonCards = ['Eu', 'vejo', 'quero', 'gosto de', 'um', 'uma', 'o', 'a', 'no', 'na', 'e']
  .map(text => ({text}));

export function setupFreePhrase({catalog, entries, settings, useInStory}) {
  const theme = document.getElementById('free-phrase-theme');
  const bank = document.getElementById('free-phrase-bank');
  const slots = document.getElementById('free-phrase-slots');
  const empty = document.getElementById('free-phrase-empty');
  const listen = document.getElementById('free-phrase-listen');
  const send = document.getElementById('free-phrase-story');
  const undo = document.getElementById('free-phrase-undo');
  const status = document.getElementById('free-phrase-status');
  const ideas = document.getElementById('free-phrase-ideas');
  const ideaStatus = document.getElementById('free-phrase-idea-status');
  const ideaBank = document.getElementById('free-phrase-idea-bank');
  const selected = [];

  function showCard(node, card) {
    node.classList.add('free-phrase-card');
    if (card.image) {
      const image = document.createElement('img');
      image.src = card.image;
      image.alt = '';
      node.append(image);
    }
    node.append(card.text.toLocaleLowerCase('pt-BR'));
  }

  function drawPhrase() {
    slots.replaceChildren(...selected.map(card => {
      const item = document.createElement('li');
      showCard(item, card);
      return item;
    }));
    empty.hidden = selected.length > 0;
    listen.disabled = undo.disabled = send.disabled = selected.length === 0;
  }

  function announce(message) {
    status.textContent = message;
  }

  function cardButton(card, afterAdd) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'soft';
    showCard(button, card);
    button.addEventListener('click', () => {
      stop();
      selected.push(card);
      drawPhrase();
      drawIdeas();
      announce(`${card.text.toLocaleLowerCase('pt-BR')} · cartão ${selected.length}.`);
      afterAdd?.();
    });
    return button;
  }

  function drawIdeas() {
    if (!ideas.open) return;
    const anchor = selected.findLast(card => card.image);
    const matches = anchor
      ? relatedWords(catalog, anchor.id).filter(card => card.direct && card.image).slice(0, 3)
      : [];
    ideaBank.replaceChildren(...matches.map(card =>
      cardButton(card, () => ideas.querySelector('summary').focus())
    ));
    if (!anchor) {
      ideaStatus.textContent = 'Adicione uma figura à sua frase para ver ideias.';
    } else {
      const word = anchor.text.toLocaleLowerCase('pt-BR');
      ideaStatus.textContent = matches.length
        ? `Figuras relacionadas a ${word}.`
        : `Ainda não temos ideias para ${word}.`;
    }
  }

  function drawBank() {
    const words = catalog.words.filter(word => word.themeId === theme.value);
    bank.replaceChildren(...[...commonCards, ...words].map(card => cardButton(card)));
  }

  theme.replaceChildren(...catalog.themes.map(item => new Option(item.label, item.id)));
  theme.addEventListener('change', drawBank);
  ideas.addEventListener('toggle', drawIdeas);
  undo.addEventListener('click', () => {
    stop();
    const card = selected.pop();
    drawPhrase();
    drawIdeas();
    announce(`Retirado: ${card.text.toLocaleLowerCase('pt-BR')}.`);
    if (!selected.length) bank.querySelector('button')?.focus();
  });
  function phraseText() {
    const text = selected.map(card => card.text.toLocaleLowerCase('pt-BR')).join(' ');
    return text[0].toLocaleUpperCase('pt-BR') + text.slice(1) + '.';
  }

  send.addEventListener('click', () => {
    const feedback = useInStory(phraseText());
    if (feedback) announce(feedback);
  });
  listen.addEventListener('click', () => {
    const text = phraseText();
    const recorded = entries.find(entry => entry.wordId && entry.text.toLocaleLowerCase('pt-BR') + '.' === text.toLocaleLowerCase('pt-BR'));
    const source = recorded ? `/assets/audio/${recorded.id}.mp3` : undefined;
    speak(text, settings().volume, announce, source);
  });
  drawBank();
  drawPhrase();
  return {
    refresh: drawPhrase,
    reset() {
      selected.length = 0;
      ideas.open = false;
      theme.selectedIndex = 0;
      drawBank();
      drawPhrase();
      announce('');
    }
  };
}
