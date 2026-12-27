/**
 * Les rangées de l'intermède 5e jouées par leurs ops (#5277 L2d) : le dieu de la procession tiré UNE fois, par un dé du
 * MONDE à la porte, l'Avantage aux seuls dévots (CRB 046 l.9) ; la maladie du CRB contractée par la porte de contagion
 * (CRB 046 l.93, CRB 039 l.49-57).
 *
 * Les rangées se lisent dans la donnée par leur FORME (leurs ops), jamais par leur id ni leur rang.
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { withBourseMoney } from '../engine/bourse';
import type { Combatant } from '../engine/types';
import { findDiseaseById } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bibliothequeDe, composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { tableDIntermede, evenementDuJet } from './verdictsDInterlude/tirage';
import { modalOwnerOf } from './modalArbiter';
import { canFixDie } from './netOwnership';
import { WORLD_STEP_OWNER } from './pendings/cascade';

const REGIONAUX = 'evenements-regionaux';
const PERSONNAGE = 'evenements-de-personnage';
type Rangee = ReturnType<typeof evenementDuJet>;
type OpDeRangee = Rangee['ops'][number];

const rangee = (tableId: string, forme: (r: Rangee) => boolean): Rangee & { min: number } => {
  const r = (tableDIntermede(tableId).entries as (Rangee & { min: number })[]).find(forme);
  if (!r) throw new Error(`${tableId} : aucune rangée de cette forme`);
  return r;
};
const opDe = <K extends OpDeRangee['op']>(r: Rangee, op: K) => r.ops.find((o): o is Extract<OpDeRangee, { op: K }> => o.op === op)!;
const calme = (tableId: string) => rangee(tableId, (r) => r.ops.length === 0 && !r.consequence).min;

/** Un héros 5e de carrière Soldat, voué à `dieu` par sa Prière (Béni) s'il en a un. */
function heros(id: string, dieu?: string): Combatant {
  const h = withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 1, id }), progression: '5e' as const }, { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  if (dieu) h.talents = [...h.talents, { talentId: 'beni', spec: dieu, times: 1 }];
  return h;
}

/** L'interlude ouvert pour `party`, la régionale posée sur `regionale`, chaque héros sur une rangée sans effet, les dés
 *  du monde posés par `deDuMonde` ; rend le banc, les étapes jouées et, pour chaque dé du monde, le propriétaire de sa
 *  fenêtre et si le siège local peut le poser. */
function intermede(party: Combatant[], regionale: number, deDuMonde?: number) {
  const banc = ouvrirLeBanc({ graine: 11, desFixes: true, etat: { party, screen: 'interlude', bank: [] } });
  banc.actions.ouvrirLInterlude(1);
  const proprietaires: { proprietaire: ReturnType<typeof modalOwnerOf>; posable: boolean }[] = [];
  const etapes = draineEtapes(banc.getState, 80, (e) => {
    if (e.table && !e.table.result) return e.kind === 'evenementRegional' ? regionale : calme(PERSONNAGE);
    if (e.kind === 'operationsDuMondeDe') {
      proprietaires.push({ proprietaire: modalOwnerOf(banc.getState() as never), posable: canFixDie(banc.getState(), WORLD_STEP_OWNER) });
      return deDuMonde;
    }
    return undefined;
  });
  return { banc, etapes, proprietaires, h: (id: string) => banc.getState().party.find((x) => x.id === id)! };
}

describe('Grand Procession — le dieu tiré une fois à la porte, l’Avantage aux dévots (CRB 046 l.9)', () => {
  const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'tirageDeDivinite'));
  const tirage = opDe(r, 'tirageDeDivinite');
  const [premier, second] = tirage.dieux;

  it('un seul dé du monde pour le groupe, à l’étendue de la liste des dieux ; seul le dévot du dieu tiré reçoit les ops', () => {
    const { banc, etapes, proprietaires, h } = intermede([heros('A', premier), heros('B', second), heros('C')], r.min, 1);
    const des = etapes.filter((e) => e.kind === 'operationsDuMondeDe');
    expect(des, 'le dieu se tire UNE fois pour la période').toHaveLength(1);
    expect(proprietaires, 'le dé appartient au monde, que le siège local tient').toEqual([{ proprietaire: WORLD_STEP_OWNER, posable: true }]);
    expect(des[0].de?.spec).toEqual({ n: 1, sides: tirage.dieux.length });
    const jetons = (id: string) => (h(id).activeEffects ?? []).filter((e) => e.reverseToken);
    expect(jetons('A').map((e) => e.reverseToken?.sens)).toEqual(tirage.ops.filter((o) => o.op === 'grantReverseToken').map((o) => o.sens));
    expect(jetons('B')).toEqual([]);
    expect(jetons('C')).toEqual([]);
    const entrees = banc.getState().journal;
    expect(entrees).toContainEqual(expect.objectContaining({
      sorte: 'donnee', cible: { category: 'effectTableRows', id: r.id },
      detail: { nature: 'evenementRegional', jet: r.min, libelle: r.label },
    }));
    expect(entrees).toContainEqual(expect.objectContaining({
      sorte: 'donnee', cible: { category: 'gods', id: premier }, detail: { nature: 'diviniteTiree', devots: ['A'] },
    }));
  });

  it('le dé posé choisit le dieu : posé sur le second, c’est son dévot qui reçoit l’Avantage', () => {
    const { h } = intermede([heros('A', premier), heros('B', second)], r.min, 2);
    expect((h('A').activeEffects ?? []).filter((e) => e.reverseToken)).toEqual([]);
    expect((h('B').activeEffects ?? []).filter((e) => e.reverseToken)).toHaveLength(1);
  });
});

describe('Malicious Malady — la maladie du CRB, par la porte de contagion (CRB 046 l.93)', () => {
  const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'exposeDisease'));
  const maladie = findDiseaseById(opDe(r, 'exposeDisease').disease.id)!;

  it('la rangée expose à une maladie que le CRB republie, lue sous le cœur 5e dans sa forme du CRB (CRB 039 l.53)', () => {
    const sous5e = composer(bibliothequeDe(catalogueDuProcessus()), { ...catalogueDuProcessus().composition, coeur: '5e' });
    expect(entreeDe('maladies', maladie.id, sous5e)?.source?.book).toBe('core-rulebook-5e');
  });

  it('chaque héros 5e passe le Test de Contraction de la maladie, à sa Difficulté', () => {
    const { etapes } = intermede([heros('A'), heros('B')], r.min);
    const bandes = etapes.filter((e) => e.meta?.disease === maladie.id);
    expect(bandes.length, 'une bande de Contraction').toBeGreaterThanOrEqual(1);
    const tests = bandes.flatMap((b) => b.participants ?? []);
    expect(tests.map((p) => p.id).sort()).toEqual(['A', 'B']);
    expect(tests.every((p) => p.difficulty === maladie.contractDifficulty)).toBe(true);
  });
});
