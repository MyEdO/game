/**
 * LE SERVICE DE FICHIERS DE L'HÔTE GODOT (`statique.mjs`, #3951) : `ecouter` transforme toute levée ou tout rejet de son
 * traiteur, flux de `rendre` compris, en 500 et sa raison, et le serveur sert la requête suivante.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ecouter, rendre } from './statique.mjs';

const racine = mkdtempSync(join(tmpdir(), 'statique-5573-'));
let serveur: { url: string; fermer: () => void };

beforeAll(async () => {
  writeFileSync(join(racine, 'present.txt'), 'present');
  serveur = await ecouter((_req, res, rel) => {
    if (rel === 'leve') throw new Error('traiter a levé');
    if (rel === 'rejette') return Promise.reject(new Error('traiter a rejeté'));
    // Un en-tête que `writeHead` refuse : une levée une fois le fichier ouvert, sur le flux de `rendre`.
    if (rel === 'flux-qui-leve') return rendre(res, racine, 'present.txt', { 'X-Raison': 'a\nb' });
    return rendre(res, racine, rel);
  });
});
afterAll(() => {
  serveur.fermer();
  rmSync(racine, { recursive: true, force: true });
});

const lire = async (rel: string) => {
  const r = await fetch(`${serveur.url}${rel}`, { signal: AbortSignal.timeout(5000) });
  return [r.status, await r.text()];
};

describe('statique', () => {
  it.each([['lève', 'leve', 'traiter a levé'], ['rejette', 'rejette', 'traiter a rejeté']])('un traiteur qui %s rend 500 et sa raison, et le serveur sert la suivante', async (_, rel, raison) => {
    expect(await lire(rel)).toEqual([500, raison]);
    expect(await lire('present.txt')).toEqual([200, 'present']);
  });

  it('une levée sur le flux d’un fichier ouvert rend 500 et sa raison, et le serveur sert la suivante', async () => {
    expect(await lire('flux-qui-leve')).toEqual([500, expect.stringContaining('X-Raison')]);
    expect(await lire('present.txt')).toEqual([200, 'present']);
  });
});
