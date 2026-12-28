// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { choisirUnFichier, choisirUnePlanche, enregistrerLeFichier, estUnePlanche } from './fichier';

const champ = () => document.querySelector<HTMLInputElement>('input[data-fichier]')!;
function choisir(type: string) {
  const fichier = new File(['abc'], 'planche', { type });
  const el = champ();
  Object.defineProperty(el, 'files', { value: [fichier] });
  el.dispatchEvent(new Event('change'));
}

afterEach(() => {
  vi.unstubAllGlobals();
  champ()?.remove();
});

it('le pont reçoit le contenu en base64 et le type déclaré, même hors image', async () => {
  const rendu = vi.fn();
  choisirUnFichier('application/json', rendu);
  expect(champ().accept).toBe('application/json');
  choisir('application/json');
  await vi.waitFor(() => expect(rendu).toHaveBeenCalledWith('YWJj', 'application/json'));
  expect(champ()).toBeNull();
});

it('le choix annulé termine le chargement, la fermeture de l’éditeur ne rappelle pas le jeu', () => {
  const rendu = vi.fn();
  choisirUnePlanche(rendu);
  champ().dispatchEvent(new Event('cancel'));
  expect(champ()).toBeNull();
  expect(rendu).toHaveBeenCalledWith(null);
  const vie = new AbortController();
  choisirUnePlanche(rendu, vie.signal);
  vie.abort();
  expect(champ()).toBeNull();
  expect(rendu).toHaveBeenCalledTimes(1);
});

it('la planche vient du décodage, jamais de la seule extension du fichier', async () => {
  const rendu = vi.fn();
  choisirUnePlanche(rendu);
  expect(champ().accept).toBe('image/png,image/jpeg,image/webp');
  choisir('image/svg+xml');
  await vi.waitFor(() => expect(rendu).toHaveBeenCalledWith(null));
  expect(estUnePlanche('https://exemple.org/plan.png')).toBe(false);
  expect(estUnePlanche('data:image/png;base64,YWJj" onload="')).toBe(false);
  vi.stubGlobal('Image', class {
    onerror!: () => void;
    set src(_url: string) { this.onerror(); }
  });
  choisirUnePlanche(rendu);
  choisir('image/png');
  await vi.waitFor(() => expect(rendu).toHaveBeenNthCalledWith(2, null));
});

it('une page hébergée ne dit enregistré que le fichier que son hôte a pris', async () => {
  const lien = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const sous = (use: () => Promise<unknown>) => { vi.stubGlobal('claude', { use }); return enregistrerLeFichier('partie.json', new Blob(['{}'])); };
  const pris: string[] = [];
  expect(await sous(async () => null), 'un visiteur').toBe(false);
  expect(await sous(async () => ({ save: () => Promise.reject(new Error('refusé')) })), 'un refus').toBe(false);
  expect(await sous(async () => ({ save: async ({ filename }: { filename: string }) => { pris.push(filename); } }))).toBe(true);
  expect([pris, lien.mock.calls.length]).toEqual([['partie.json'], 0]);
  lien.mockRestore();
  vi.unstubAllGlobals();
});
