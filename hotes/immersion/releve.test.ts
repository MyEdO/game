import { afterEach, expect, it, vi } from 'vitest';
import { ecrireLeReleveServi } from '../../src/noyau/monde/bati/releve';
import { lireAuReleve, lireLeBatiServi } from './releve';

const adresse = 'ville/releve/bati.bin';
const premier = String.raw`{"nom":"Échoppe,\n\"à l’étage\"","hauteur":1e999}`;
const second = String.raw`{"nom":"Quai\\nord","fond":-1e999}`;
const bati = ecrireLeReleveServi(13, [premier, second], []);
const deplie = (texte: string) => new Response(texte, { headers: { 'X-Deplie': '1' } });
const continuer = async () => {};

afterEach(() => { vi.restoreAllMocks(); });

it.each([bati, `{"empreinte":13,"morceaux":[${premier}]}`, ecrireLeReleveServi(13, [])])('relit le bâti déplié à l’identique (cas %#)', async (texte) => {
  const demander = vi.spyOn(globalThis, 'fetch').mockResolvedValue(deplie(texte));
  const { signal } = new AbortController();
  expect(await lireLeBatiServi(adresse, signal, continuer)).toEqual(JSON.parse(texte));
  expect(demander).toHaveBeenCalledWith(adresse, { signal, cache: 'no-cache' });
});

it('relit aussi les morceaux du fichier gzip', async () => {
  const flux = new Response(bati).body!.pipeThrough(new CompressionStream('gzip'));
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(flux));
  expect(await lireLeBatiServi(adresse, new AbortController().signal, continuer)).toEqual(JSON.parse(bati));
});

it('distingue une absence du relevé d’une erreur de lecture', async () => {
  const demander = vi.spyOn(globalThis, 'fetch');
  const { signal } = new AbortController();
  demander.mockResolvedValue(new Response(null, { status: 404 }));
  expect(await lireLeBatiServi(adresse, signal, continuer)).toBeUndefined();
  expect(await lireAuReleve('ville/eau.json', signal)).toBeUndefined();
  demander.mockResolvedValue(new Response(null, { status: 503 }));
  await expect(lireLeBatiServi(adresse, signal, continuer)).rejects.toThrow('503');
});

it('ne lit pas le corps livré par le sac après la fermeture de la visite', async () => {
  const visite = new AbortController(), reponse = deplie(bati);
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    visite.abort();
    return reponse;
  });
  await expect(lireLeBatiServi(adresse, visite.signal, continuer)).rejects.toMatchObject({ name: 'AbortError' });
  expect(reponse.bodyUsed).toBe(false);
});

it('abandonne entre deux morceaux avant de lire celui qui est mal formé', async () => {
  const visite = new AbortController();
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(deplie(bati.replace(second, '{')));
  let pauses = 0;
  await expect(lireLeBatiServi(adresse, visite.signal, async () => {
    if (++pauses === 2) visite.abort(new Error('visite terminée'));
    visite.signal.throwIfAborted();
  })).rejects.toThrow('visite terminée');
  expect(pauses).toBe(2);
});

it.each([bati.replace(',\n', 'x\n'), bati.replace(second, '{'), bati + '!'])('refuse un relevé de syntaxe invalide (cas %#)', async (texte) => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(deplie(texte));
  await expect(lireLeBatiServi(adresse, new AbortController().signal, continuer)).rejects.toThrow(SyntaxError);
});
