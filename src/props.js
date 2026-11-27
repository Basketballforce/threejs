import { createPotionProp } from './props/potionProp.js';
import { createSpellbookProp } from './props/spellbookProp.js';
import { createAstrolabeProp } from './props/astrolabeProp.js';

export function createSanctumProps(scene, workbench, runePage, initialTheme, particleTexture) {
  const potion = createPotionProp(scene, workbench.potionAnchor, initialTheme, particleTexture);
  const book = createSpellbookProp(scene, workbench.bookAnchor, runePage);
  const astrolabe = createAstrolabeProp(scene, workbench.astrolabeAnchor, initialTheme);

  function raycast(raycaster) {
    if (potion.raycast(raycaster)) return 'potion';
    if (book.raycast(raycaster)) return 'book';
    if (astrolabe.raycast(raycaster)) return 'astrolabe';
    return null;
  }

  function applyDrag(propKey, dx, dy) {
    if (propKey === 'book') book.applyDrag(dx);
    else if (propKey === 'astrolabe') astrolabe.applyDrag(dx, dy);
  }

  function setTheme(theme) {
    potion.setTheme(theme);
    astrolabe.setTheme(theme);
  }

  function getAnchorForFocus(focusKey) {
    if (focusKey === 'book') return book.getPosition();
    if (focusKey === 'astrolabe') return astrolabe.getPosition();
    return potion.getPosition();
  }

  function update(delta, elapsed, theme, hoveredProp, activeFocus, draggedProp) {
    potion.update(delta, elapsed, theme, hoveredProp === 'potion');
    book.update(delta, elapsed, hoveredProp === 'book', draggedProp === 'book');
    astrolabe.update(
      delta,
      elapsed,
      theme,
      hoveredProp === 'astrolabe',
      activeFocus === 'astrolabe',
      draggedProp === 'astrolabe'
    );
  }

  return { raycast, applyDrag, setTheme, getAnchorForFocus, update };
}
