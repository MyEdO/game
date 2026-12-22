/** La file d'écriture de l'Atelier des villes (`ecriture.ts`), `fetch` doublé : l'état suit le geste dans son tour, seuls
 *  les secteurs changés partent, une écriture à la fois ; un refus ne retient que le secteur qu'il nomme, une panne se
 *  rejoue seule, un 409 bloque. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tableTotale } from '../../../src/lib/tableTotale';
import type { EtatDeLEcriture } from '../../../hotes/pions/pageDAtelierDeVille';
import { fileDEcriture } from '../ecriture';

type Envoi = { id: string; secteurs: { apres: string | null; secteur: { id: string } }[]; retires: string[]; attendues: Record<string, number | null> };

/** Les réponses à rendre, dans l'ordre des envois ; `null` coupe le réseau. */
let reponses: ({ statut: number; corps: unknown } | null)[] = [];
let envois: Envoi[] = [];
const etats: EtatDeLEcriture[] = [];
const dernier = (): EtatDeLEcriture | undefined => etats[etats.length - 1];
const secteur = (id: string, n = 0) => ({ id, emprises: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}` })) });
/** Laisse se résoudre les promesses du vol en cours, sans avancer l'horloge. */
const vider = async () => { for (let i = 0; i < 10; i++) await vi.advanceTimersByTimeAsync(0); };

beforeEach(() => {
  vi.useFakeTimers();
  reponses = [];
  envois = [];
  etats.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (_chemin: string, init: { body: string }) => {
    envois.push(JSON.parse(init.body));
    const r = reponses.shift();
    if (r === undefined) throw new Error('envoi sans réponse prévue');
    if (r === null) throw new TypeError('réseau coupé');
    return { status: r.statut, json: async () => r.corps };
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Une file ouverte sur les secteurs `base`, dont l'état est relevé dans `etats`. */
function ouvrir(...base: { id: string }[]) {
  const file = fileDEcriture('bourg', Object.fromEntries(base.map((s, i) => [s.id, i + 1])));
  file.ouvrir(base);
  file.suivre((e) => etats.push(e));
  return file;
}
const ok = (...ids: string[]) => ({ statut: 200, corps: { empreintes: tableTotale(ids, () => 100) } });

describe('file d’écriture de l’Atelier des villes', () => {
  it('un geste rend l’état `en-cours` dans son tour, avant tout envoi ; après le 200, `a-jour`', async () => {
    const s1 = secteur('s1'), s2 = secteur('s2');
    const file = ouvrir(s1, s2);
    expect(dernier()?.ecriture).toBe('a-jour');
    const s1b = secteur('s1', 1);
    file.geste([s1b, s2]);
    expect([dernier()?.ecriture, envois.length]).toEqual(['en-cours', 0]);
    reponses = [ok('s1')];
    file.envoyer();
    await vider();
    expect(envois).toEqual([{ id: 'bourg', secteurs: [{ apres: null, secteur: s1b }], retires: [], attendues: { s1: 1 } }]);
    expect(dernier()?.ecriture).toBe('a-jour');
  });

  it('un secteur neuf part après le secteur qui le précède, un secteur absent part en retrait, chacun avec son empreinte attendue', async () => {
    const s1 = secteur('s1'), s2 = secteur('s2');
    const file = ouvrir(s1, s2);
    const s3 = secteur('s3', 1);
    file.geste([s1, s3]);
    reponses = [ok('s3')];
    file.envoyer();
    await vider();
    expect(envois[0]).toEqual({ id: 'bourg', secteurs: [{ apres: 's1', secteur: s3 }], retires: ['s2'], attendues: { s3: null, s2: 2 } });
    expect(dernier()?.ecriture).toBe('a-jour');
  });

  it('un geste pendant le vol part dans l’écriture suivante, sans geste de plus', async () => {
    const s1 = secteur('s1'), s2 = secteur('s2');
    const file = ouvrir(s1, s2);
    const s1b = secteur('s1', 1), s2b = secteur('s2', 1);
    file.geste([s1b, s2]);
    reponses = [ok('s1'), ok('s2')];
    file.envoyer();
    file.geste([s1b, s2b]);
    file.envoyer();
    expect(envois.length).toBe(1);
    await vider();
    await vider();
    expect(envois.map((e) => e.secteurs.map((s) => s.secteur))).toEqual([[s1b], [s2b]]);
    expect(envois[1].attendues).toEqual({ s2: 2 });
    expect(dernier()?.ecriture).toBe('a-jour');
  });

  it('un 422 d’id en double qui nomme s2 : s1 repart sans geste et passe, s2 reste refusé jusqu’à un geste qui le touche', async () => {
    const s1 = secteur('s1'), s2 = secteur('s2');
    const file = ouvrir(s1, s2);
    const s1b = secteur('s1', 1), s2b = secteur('s2', 1);
    file.geste([s1b, s2b]);
    reponses = [{ statut: 422, corps: { raison: 'id x déjà dans le secteur s3', secteur: 's2' } }, ok('s1')];
    file.envoyer();
    await vider();
    await vider();
    expect(envois.map((e) => e.secteurs.map((s) => s.secteur.id))).toEqual([['s1', 's2'], ['s1']]);
    expect(dernier()).toEqual({ ecriture: 'echec', texte: expect.stringContaining('id x déjà dans le secteur s3') });
    file.envoyer();
    await vider();
    expect(envois.length).toBe(2);
    const s2c = secteur('s2', 2);
    file.geste([s1b, s2c]);
    expect(dernier()?.ecriture).toBe('en-cours');
    reponses = [ok('s2')];
    file.envoyer();
    await vider();
    expect([envois[2].secteurs.map((s) => s.secteur), dernier()?.ecriture]).toEqual([[s2c], 'a-jour']);
  });

  it('après un 404, un secteur changé pendant le vol part sans geste suivant', async () => {
    const s1 = secteur('s1');
    const file = ouvrir(s1);
    const s1b = secteur('s1', 1), s1c = secteur('s1', 2);
    file.geste([s1b]);
    reponses = [{ statut: 404, corps: {} }, ok('s1')];
    file.envoyer();
    file.geste([s1c]);
    await vider();
    await vider();
    expect([envois.map((e) => e.secteurs[0].secteur), dernier()?.ecriture]).toEqual([[s1b, s1c], 'a-jour']);
  });

  it('une panne se rejoue seule après 2 s, jusqu’au 200 ; un 409 bloque tout envoi et demande de recharger', async () => {
    const s1 = secteur('s1');
    const file = ouvrir(s1);
    file.geste([secteur('s1', 1)]);
    reponses = [null, ok('s1')];
    file.envoyer();
    await vider();
    expect(dernier()).toEqual({ ecriture: 'echec', texte: expect.stringContaining('serveur injoignable') });
    vi.advanceTimersByTime(2000);
    await vider();
    expect([envois.length, dernier()?.ecriture]).toEqual([2, 'a-jour']);
    file.geste([secteur('s1', 2)]);
    reponses = [{ statut: 409, corps: { raison: 'Ville modifiée ailleurs, secteurs s1 : rechargez', secteurs: ['s1'] } }];
    file.envoyer();
    await vider();
    file.geste([secteur('s1', 3)]);
    file.envoyer();
    await vider();
    expect([envois.length, dernier()]).toEqual([3, { ecriture: 'echec', texte: expect.stringContaining('Ville modifiée ailleurs : rechargez') }]);
  });
});
