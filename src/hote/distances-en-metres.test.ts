/** Une distance se dit en mètres sur un plan sans cases, en cases sinon : les refus et le journal d'une scène au déplacement
 *  libre. LDB 15 l.12 ; MyEdO/game#7456 */
import { describe, expect, it } from 'vitest';
import { echelleDuFait } from '../geometry/grid';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import { distanceEnMots, echelleDe, humanizeRefus, humanizeSansObjet } from '../noyau/index';
import { humanizeCondition } from '../noyau/codex/mots/conditions';
import { redigerLEntree } from './journal';

const VILLE = echelleDuFait({ metresPerTile: 2, deplacement: 'libre' });
const GRILLE = echelleDuFait({ metresPerTile: 2 });
const ODO = { id: 'odo', label: 'Odo' };
const qui = dataLabel(ODO.label);
const course = (cases: number, plan: typeof VILLE): EntreeDuJournal => ({ sorte: 'geste', acteur: { id: ODO.id, nom: qui }, geste: { verbe: 'courir', cases, ...plan } });

describe('une distance de règle en mots', () => {
  it('en mètres au décimètre sur un plan sans cases, en cases sur une grille', () => {
    const ville = echelleDe({ metresPerTile: 2, deplacement: 'libre' });
    expect([3, 3.75, 0.5, 4.02].map((n) => distanceEnMots(n, ville))).toEqual(['6 m', '7,5 m', '1 m', '8 m']);
    expect([distanceEnMots(1, 2), distanceEnMots(3)]).toEqual(['1 case', '3 cases']);
  });

  it.each([
    ['le sort hors de portée', (p): RaisonDuRefus => ({ motif: 'sortHorsDePortee', sort: { id: 'flechette' }, portee: 12, ...p }), '(24 m)', '(12 cases)'],
    ['la zone hors de portée', (p): RaisonDuRefus => ({ motif: 'zoneHorsDePortee', sort: { id: 'flechette' }, portee: 2.25, ...p }), '(4,5 m)', '(2,25 cases)'],
    ['le Mouvement qui manque', (p): RaisonDuRefus => ({ motif: 'mouvementInsuffisant', qui, cout: 2, geste: 'grimper', ...p }), '(4 m)', '(2 cases)'],
  ] satisfies [string, (p: typeof VILLE) => RaisonDuRefus, string, string][])('%s', (_, refus, enVille, surGrille) => {
    expect(humanizeRefus(refus(VILLE))).toContain(enVille);
    expect(humanizeRefus(refus(GRILLE))).toContain(surGrille);
  });

  it('la Course au journal', () => {
    expect(redigerLEntree(course(9.3, VILLE))).toBe('Odo court : 18,6 m.');
    expect(redigerLEntree(course(9, GRILLE))).toBe('Odo court : 9 cases.');
  });

  it('aucun refus de lieu ne nomme de case, ni l’invocation sans place en ville', () => {
    const lieux = ['caseSansChemin', 'caseNonVoisine', 'horsDePas', 'sautHorsDeLaCaseDuGroupe', 'aucunSautVersLaCase', 'formationBloquee'] as const;
    for (const motif of lieux) expect(humanizeRefus({ motif }), motif).not.toMatch(/case/);
    expect([humanizeRefus({ motif: 'arriveeOccupee', qui }), humanizeRefus({ motif: 'autreEtage', etage: 1 })].join()).not.toMatch(/case/);
    expect(humanizeSansObjet({ motif: 'invocationSansCase', ...VILLE }, qui)).toBe('Odo ne trouve aucune place libre pour son invocation.');
  });

  it('au Codex, la distance à l’ennemi le plus proche', () => {
    expect(humanizeCondition({ kind: 'nearestFoe', op: '<=', value: 3 }, [])).toContain('6 m');
  });
});
