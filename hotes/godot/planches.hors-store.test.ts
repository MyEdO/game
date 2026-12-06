/**
 * LES PLANCHES ET LEURS ÉTALONS (#3935, `planches.mjs`) : `deposerLesPlanches` écrit chaque planche sous
 * `<sortie>/planches/<nom>.json`, et chaque jeu distinct de réponses communes sous
 * `<sortie>/planches/communes/`. Chaque planche désigne les réponses de son état par leur empreinte. `etalonsSansPlanche` rend les étalons qu'aucune planche ne porte. `coteACote` pose la maquette
 * déclarée, ramenée à la taille de la capture, au-dessus de la capture et de leur fondu, ou dit pourquoi il ne le peut.
 * La vue de base du projet est la vue de référence ramenée à 720 de haut : l'interface s'y dessine comme sur sa maquette
 * à toute fenêtre, plus large en ratio que la maquette ou non. `ecartsAuxValidees` rend les états validés dont le rendu
 * manque ou a changé ; chaque entrée de `cibles/validees.json` porte sa date, son empreinte et le lien de l'accord (#6286).
 */
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { decodePng } from '../../scripts/qc/lib/pngDecode.mjs';
import VUES_RECETTE from '../../scripts/recette/vues-recette.json';
import { encoderPng } from '../../scripts/qc/lib/pngEncode.mjs';
import { coteACote, deposerLesPlanches, ecartsAuxValidees, etalonsSansPlanche, MAQUETTES, MAQUETTES_VALIDEES, VUE_DE_BASE } from './planches.mjs';

const racine = mkdtempSync(join(tmpdir(), 'planches-3935-'));
afterAll(() => rmSync(racine, { recursive: true, force: true }));

const planche = (nom: string, scenario: string, communes: unknown) => ({ nom, titre: nom, parametres: { scenario }, reponses: { demarrer: { ok: true } }, communes });

describe('deposerLesPlanches', () => {
  it('partage les réponses identiques et garde les réponses distinctes des planches du même scénario', () => {
    const sortie = join(racine, 'export');
    const dossier = join(sortie, 'planches');
    mkdirSync(dossier, { recursive: true });
    writeFileSync(join(dossier, 'ancienne.json'), '{}');
    deposerLesPlanches(sortie, [planche('a', 'dome', { m: 1 }), planche('b', 'dome', { m: 1 }), planche('c', 'dome', { m: 2 })]);
    expect(listerDossier(dossier)).toEqual(['a.json', 'b.json', 'c.json', 'communes']);
    const lire = (chemin: string) => JSON.parse(readFileSync(join(dossier, chemin), 'utf8'));
    const a = lire('a.json');
    const b = lire('b.json');
    const c = lire('c.json');
    expect(a).toEqual({ nom: 'a', titre: 'a', parametres: { scenario: 'dome' }, reponses: { demarrer: { ok: true } }, communes: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(a.communes).toBe(b.communes);
    expect(a.communes).not.toBe(c.communes);
    expect(lire(`communes/${a.communes}.json`)).toEqual({ m: 1 });
    expect(lire(`communes/${c.communes}.json`)).toEqual({ m: 2 });
    expect(listerDossier(join(dossier, 'communes'))).toHaveLength(2);
  });
});

describe('etalonsSansPlanche', () => {
  it('rend les étalons qu’aucune planche ne porte, jamais valides.json', () => {
    expect(etalonsSansPlanche(['a.png', 'renommee.png', 'valides.json'], ['a', 'b'])).toEqual(['renommee.png']);
  });
});


describe('coteACote', () => {
  const uni = (w: number, h: number, [r, v, b]: number[]) => encoderPng({ w, h, data: Buffer.from(Array.from({ length: w * h }, () => [r, v, b, 255]).flat()) });
  const capture = uni(3, 2, [0, 100, 200]);
  const maquette = uni(6, 4, [200, 100, 0]);
  const chemin = join(racine, 'maquette.png');
  writeFileSync(chemin, maquette);
  const declaree = (autre: Partial<{ chemin: string; sha256: string; facteur: number }> = {}) => ({
    p: { chemin, sha256: createHash('sha256').update(maquette).digest('hex'), facteur: 2, date: '2026-11-13', ...autre },
  });

  it('rend la maquette ramenée à la capture, la capture, puis leur fondu, de la largeur de la capture et trois fois sa hauteur', () => {
    const cote = coteACote('p', capture, declaree());
    if (!cote || !('image' in cote)) throw new Error(`image attendue : ${JSON.stringify(cote)}`);
    const { w, h, data } = decodePng(cote.image);
    expect([w, h]).toEqual([3, 6]);
    const pixel = (y: number) => [...data.subarray(y * w * 4, y * w * 4 + 3)];
    expect([pixel(0), pixel(2), pixel(4)]).toEqual([[200, 100, 0], [0, 100, 200], [100, 100, 100]]);
  });

  it('rend un avis, pas une image, pour une maquette absente, d’une autre empreinte, d’un autre format ou d’une autre taille', () => {
    expect(coteACote('p', capture, declaree({ chemin: join(racine, 'absente.png') }))).toEqual({ avis: expect.stringContaining('absente de ce poste') });
    expect(coteACote('p', capture, declaree({ sha256: '0'.repeat(64) }))).toEqual({ avis: expect.stringContaining(`${'0'.repeat(64)} validée`) });
    expect(coteACote('p', capture, declaree({ chemin: join(racine, 'maquette.jpg') }))).toEqual({ avis: expect.stringContaining('format non lu') });
    expect(coteACote('p', capture, declaree({ facteur: 1.5 }))).toEqual({ avis: expect.stringContaining('fois 1.5 attendue') });
  });

  it('ne rend rien pour une planche sans maquette', () => {
    expect(coteACote('autre', capture, declaree())).toBeNull();
  });

  it('chaque maquette déclarée est au dépôt, à l’empreinte validée', () => {
    const declarees: Record<string, { chemin: string; sha256: string }> = JSON.parse(readFileSync(MAQUETTES, 'utf8'));
    const lues = Object.fromEntries(Object.entries(declarees).map(([nom, { chemin }]) => [nom, createHash('sha256').update(readFileSync(resolve(dirname(MAQUETTES), chemin))).digest('hex')]));
    expect(lues).toEqual(Object.fromEntries(Object.entries(declarees).map(([nom, { sha256 }]) => [nom, sha256])));
  });
});

describe('la vue de base du projet', () => {
  it('est la vue de référence ramenée à 720 de haut, sa hauteur bornant encore l’échelle à la vue de référence', () => {
    const hauteur = 720;
    const reference = VUES_RECETTE.find((v) => v.nom === 'bureau')!;
    expect(VUE_DE_BASE).toEqual({ largeur: Math.floor((reference.largeur * hauteur) / reference.hauteur), hauteur });
  });
});

describe('maquettes validées (#6286)', () => {
  const validees = { 'a-x': { empreinte: 'e1' }, 'a-y': { empreinte: 'e2' }, 'b-z': { empreinte: 'e3' } };
  it('rend les états dont le rendu manque ou diffère, seulement eux', () => {
    const rendus: Record<string, string> = { 'a-x': 'e1', 'a-y': 'autre' };
    expect(ecartsAuxValidees(validees, (nom: string) => rendus[nom])).toEqual(['a-y', 'b-z']);
    expect(ecartsAuxValidees(validees, (nom: string) => validees[nom as keyof typeof validees].empreinte)).toEqual([]);
  });
  it('chaque état validé porte sa date, son empreinte et le lien daté de l’accord de Clément', () => {
    const registre = JSON.parse(readFileSync(MAQUETTES_VALIDEES, 'utf8')) as Record<string, Record<string, string>>;
    for (const [nom, v] of Object.entries(registre)) {
      expect(Object.keys(v).sort(), nom).toEqual(['accord', 'date', 'empreinte']);
      expect(v.date, nom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(v.empreinte, nom).toMatch(/^[0-9a-f]{64}$/);
      expect(v.accord, nom).toMatch(/^https:\/\/github\.com\/MyEdO\/game\/(issues|pull)\/\d+#issuecomment-\d+$/);
    }
  });
});
