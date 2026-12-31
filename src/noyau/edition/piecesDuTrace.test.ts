import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import { creerEmprise } from '../monde/bati/tracerEmprise';
import type { Emprise } from '../monde/scene';
import { empriseNeuve } from './formulaireDEmprise';
import { interieurDuTrace } from './interieurDuTrace';
import { TRAINS_DE_VIE, type TrainDeVieId } from '../monde/batiment/trainsDeVie';
import { cloisonnerLesNiveaux } from './piecesDuTrace';

const catalogue = catalogueDuProcessus();
const repere = { origineDuReleve: { x: 100, z: 200 }, metresPerTile: 2 };
/** Une maison de 11 m sur 8, de trois niveaux, sa porte sur le côté bas. */
const tracee = creerEmprise('maison', [{ x: 0, y: 0 }, { x: 5.5, y: 0 }, { x: 5.5, y: 4 }, { x: 0, y: 4 }], repere, empriseNeuve(catalogue));
const PORTE = { type: 'porteDeFacade', modele: 'cintree', cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
const maison = (ajouts: unknown[] = [PORTE]) => ({ ...tracee, batisseur: { ...tracee.batisseur!, floors: 3, story: 3, h: 9.2 }, ajouts }) as Emprise;
const VIDE: Batiment = { id: 'maison', emprises: ['maison'] };
const dedans = (e: Emprise, b: Batiment) => interieurDuTrace([e], b, { emprises: [e], decors: [] }, repere, catalogue);
const cloisonner = (e: Emprise, train: TrainDeVieId, b = VIDE) => cloisonnerLesNiveaux([e], b, { emprises: [e], decors: [] }, repere, catalogue, train);

describe('cloisonnerLesNiveaux', () => {
  it.each(Object.keys(TRAINS_DE_VIE) as TrainDeVieId[])('découpe chaque niveau au train de vie « %s » en pièces qu’on atteint toutes', (train) => {
    const e = maison(), b = cloisonner(e, train)!, avant = new Set(dedans(e, VIDE).signalements);
    for (const niveau of [0, 1, 2]) expect(b.pieces!.filter((p) => p.niveau === niveau).length).toBeGreaterThan(0);
    expect(dedans(e, b).signalements.filter((s) => !avant.has(s))).toEqual([]);
    expect(new Set([...b.pieces!, ...b.passages!].map((p) => p.id)).size).toBe(b.pieces!.length + b.passages!.length);
  });

  it('entasse les pièces de la misère à des hauteurs différentes, et garde de plain-pied celles de l’aisance', () => {
    const [misere, aise] = (['misere', 'aise'] as const).map((train) => cloisonner(maison(), train)!.pieces!);
    expect(new Set(misere.map((p) => p.releveM ?? 0)).size).toBeGreaterThan(2);
    expect(aise.every((p) => !p.releveM)).toBe(true);
    expect(misere.length).toBeGreaterThan(aise.length);
  });

  it('met au niveau de sa porte la pièce d’un palier surélevé, et la sépare de celle de la rue', () => {
    const palier = { type: 'passerelle', cote: 0, x: -2, sureleveM: 1, portee: 1.25, largeurM: 1.3, escalier: 'gauche', palier: true, graine: 3, niveau: 0 };
    const e = maison([PORTE, palier]), b = cloisonner(e, 'misere')!, avant = new Set(dedans(e, VIDE).signalements);
    expect(b.pieces!.filter((p) => p.niveau === 0).some((p) => (p.releveM ?? 0) > 0.6)).toBe(true);
    expect(dedans(e, b).signalements.filter((s) => !avant.has(s))).toEqual([]);
  });

  it('ne touche pas à un niveau qui a ses pièces', () => {
    const e = maison(), b = cloisonner(e, 'misere')!;
    expect(cloisonner(e, 'misere', b)).toBeUndefined();
  });

  it('mène l’escalier d’une maison étroite au large de son étage, jamais au recoin que sa trémie y ferme', () => {
    const etroite = creerEmprise('maison', [{ x: 0, y: 0 }, { x: 2.13, y: 0 }, { x: 2.13, y: 3.6 }, { x: 0, y: 3.6 }], repere, empriseNeuve(catalogue));
    const e = { ...etroite, batisseur: { ...etroite.batisseur!, genre: 'dawi', floors: 2, story: 2.35, h: 5.02, rise: 1.39 },
      ajouts: [{ ...PORTE, cote: 0, largeurM: 1.31, hauteurM: 1.82 }, { ...PORTE, x: 0.6, largeurM: 1.24, hauteurM: 1.82 }] } as Emprise;
    const b = cloisonner(e, 'nain')!;
    expect(b.passages!.filter((p) => p.type === 'volee')).toHaveLength(1);
    expect(dedans(e, b).signalements).toEqual([]);
  });
});
