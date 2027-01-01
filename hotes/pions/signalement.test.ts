// @vitest-environment jsdom
/** La fenêtre d'un signalement (MyEdO/game#7765) : son geste l'ouvre sur la page, qu'elle tient inerte ; le fichier
 *  enregistré, comme le texte copié, se relit avec le message, les traces de la page et ce que retient son fil de fond ; un partage refusé enregistre, un
 *  partage abandonné laisse la fenêtre ; Échap la ferme et rend le focus. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { lireLeSignalement } from '../../src/hote/signalement';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { dessinsSansPartie } from './page';
import { installerLeSignalement, SIGNALER, tenirLeFond } from './signalement';

poserLEcranDeJsdom();
const $ = <E extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<E>(sel);
let enregistre: Blob | null = null;

beforeEach(() => {
  enregistre = null;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  URL.createObjectURL = (b) => { enregistre = b as Blob; return 'blob:'; };
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  document.body.innerHTML = `<main><button type="button" data-geste="${SIGNALER}">Signaler</button></main>`;
  installerLeSignalement(dessinsSansPartie());
  const bouton = $(`[data-geste="${SIGNALER}"]`)!;
  bouton.focus();
  bouton.click();
});
afterEach(() => {
  $('[data-signalement="fermer"]')?.click();
  Reflect.deleteProperty(navigator, 'canShare');
  Reflect.deleteProperty(navigator, 'share');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  tenirLeFond(null);
});

const partager = (share: () => Promise<void>) => Object.assign(navigator, { canShare: () => true, share });
const envoyer = async () => {
  $('[data-signalement="envoyer"]')!.click();
  await new Promise((fait) => { setTimeout(fait); });
};

it('le fichier enregistré se relit avec son message et ce que retient le fil de fond', async () => {
  $('[data-signalement="fermer"]')!.click();
  tenirLeFond({ erreurs: [{ message: 'le tour a levé', source: null, pile: null }], console: [], parties: [] });
  localStorage.setItem('court', 'oui');
  localStorage.setItem('long', 'x'.repeat(5000));
  console.warn('une alerte', { tour: 3 });
  $(`[data-geste="${SIGNALER}"]`)!.click();
  $<HTMLTextAreaElement>('.signalement textarea')!.value = '  Le tour ne finit pas. ';
  $('[data-signalement="enregistrer"]')!.click();
  const s = await lireLeSignalement(await enregistre!.text());
  expect([s.message, s.erreurs.map((e) => e.message)]).toEqual(['Le tour ne finit pas.', ['le tour a levé']]);
  expect(s.pressions[s.pressions.length - 1]).toMatchObject({ texte: 'Signaler', attributs: { 'data-geste': SIGNALER } });
  expect(s.console[s.console.length - 1]).toMatchObject({ niveau: 'warn', texte: 'une alerte {"tour":3}' });
  expect(s.document).toContain('<main');
  expect(s.stockage).toMatchObject({ court: 'oui', long: 5000 });
  await vi.waitFor(() => expect($('.signalement [role="status"]')!.textContent).toContain('enregistré'));
});

it('un clic porté au document, sans pièce visée, ne lève rien', () => {
  const levees: unknown[] = [], retenir = (e: ErrorEvent) => { levees.push(e.message); };
  window.addEventListener('error', retenir);
  document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  window.removeEventListener('error', retenir);
  expect(levees).toEqual([]);
});

it('hébergée par claude.ai, la fenêtre ne propose que la copie, dont le texte se relit', async () => {
  $('[data-signalement="fermer"]')!.click();
  vi.stubGlobal('claude', { use: async () => null });
  const copies: Record<string, Blob>[] = [];
  vi.stubGlobal('ClipboardItem', class { constructor(contenu: Record<string, Blob>) { copies.push(contenu); } });
  Object.defineProperty(navigator, 'clipboard', { value: { write: async () => {} }, configurable: true });
  $(`[data-geste="${SIGNALER}"]`)!.click();
  expect([$('[data-signalement="envoyer"]'), $('[data-signalement="enregistrer"]')]).toEqual([null, null]);
  await vi.waitFor(() => expect($('[data-signalement="copier"]')).not.toBeNull(), { timeout: 5_000 });
  $<HTMLTextAreaElement>('.signalement textarea')!.value = 'Le tour ne finit pas.';
  $('[data-signalement="copier"]')!.click();
  await vi.waitFor(() => expect($('.signalement [role="status"]')!.textContent).toContain('copié'));
  const s = await lireLeSignalement(await copies[0]['text/plain'].text());
  expect([s.message, s.image, s.document]).toEqual(['Le tour ne finit pas.', null, null]);
  Object.assign(navigator.clipboard, { write: () => Promise.reject(new DOMException('', 'NotAllowedError')) });
  $('[data-signalement="copier"]')!.click();
  await vi.waitFor(() => expect($('.signalement [role="alert"]')?.textContent).toContain('refuse la copie'));
  Reflect.deleteProperty(navigator, 'clipboard');
});

it('la page derrière la fenêtre est inerte, et Échap la rend avec le focus', () => {
  expect($('main')!.inert).toBe(true);
  $('.signalement textarea')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect($('.signalement')).toBeNull();
  expect([$('main')!.inert, document.activeElement === $(`[data-geste="${SIGNALER}"]`)]).toEqual([false, true]);
});

it('un partage fait ferme la fenêtre, un partage abandonné la garde, un partage refusé enregistre', async () => {
  partager(() => Promise.reject(new DOMException('', 'AbortError')));
  await envoyer();
  expect([$('.signalement') !== null, enregistre]).toEqual([true, null]);
  partager(() => Promise.reject(new DOMException('', 'NotAllowedError')));
  await envoyer();
  expect(enregistre).not.toBeNull();
  partager(() => Promise.resolve());
  await envoyer();
  expect($('.signalement')).toBeNull();
});

it('un navigateur qui ne prend pas l’image le dit et en fait choisir une', async () => {
  await vi.waitFor(() => expect($('.signalement [role="alert"]')?.textContent).toContain('image'));
  expect($('[data-signalement="image"]')!.textContent).toContain('Choisir');
});
