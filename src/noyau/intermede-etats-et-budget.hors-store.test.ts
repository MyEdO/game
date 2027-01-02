/**
 * Les états que l'intermède 5e laisse au héros, et le budget d'Activités que lisent ses rangées (#5277 L2e) : l'accusé de
 * sorcellerie le reste jusqu'à ce qu'il lave son nom, par une Activité qui ne s'offre qu'à lui ; une rangée qui coûte une
 * Activité juge le budget NET du porteur (les retraits du tirage en attente déduits) ; un achat de rangée juge la Bourse
 * du porteur, jamais celle du groupe.
 * L'expert connu du LDB se consulte sans dépenser d'Activité ; celui du CRB coûte son Endeavour.
 * CRB 047 l.47, l.65-69, l.87-89 ; CRB 046 l.87-89 ; LDB 23 l.124 ; CRB 048 l.88
 *
 * Les rangées et les entrées se lisent dans la donnée par leur FORME (ops, champs), jamais par leur id.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { offertASonEdition } from '../data/schemas/catalogue/catalogue';
import { optionDOffice } from '../engine/flowCore';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { withBourseMoney } from '../engine/bourse';
import type { Combatant } from '../engine/types';
import type { Money } from '../engine/money';
import { ACTIVITIES } from '../data';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, jetSansEffet } from './cascade.testkit';
import { confirmerLeTestDuFlow, offreALOp, pratiquer, tirerSansEffet, expertDeTest } from './interlude.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { tableDIntermede, evenementDuJet } from './verdictsDInterlude/tirage';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { testOuvert } from './testDeScene.testkit';

const REGIONAUX = 'evenements-regionaux';
const PERSONNAGE = 'evenements-de-personnage';
type Rangee = ReturnType<typeof evenementDuJet> & { min: number };
type Noeud = NonNullable<Rangee['consequence']>;
type OpDeRangee = Rangee['ops'][number];

const rangee = (tableId: string, forme: (r: Rangee) => boolean): Rangee => {
  const r = (tableDIntermede(tableId).entries as Rangee[]).find(forme);
  if (!r) throw new Error(`${tableId} : aucune rangée de cette forme`);
  return r;
};
function noeuds(f: Noeud | undefined): Noeud[] {
  if (!f) return [];
  switch (f.kind) {
    case 'sequence': return [f, ...f.etapes.flatMap(noeuds)];
    case 'si': return [f, ...noeuds(f.alors), ...noeuds(f.sinon)];
    case 'choix': return [f, ...f.options.flatMap((o) => noeuds(o.flow))];
    case 'test': return [f, ...noeuds(f.reussite), ...noeuds(f.echec)];
    default: return [f];
  }
}
const opsDe = (f: Noeud | undefined): OpDeRangee[] => noeuds(f).flatMap((n) => (n.kind === 'effet' && n.effet.type === 'ops' ? n.effet.ops as unknown as OpDeRangee[] : []));

const heros = (id: string, bourse: Money = { gold: 10, silver: 0, brass: 0 }, progression: '4e' | '5e' = '5e'): Combatant =>
  withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 1, id }), ...(progression === '5e' ? { progression } : {}) }, bourse, idsDeTest);

/** L'intermède de `semaines` ouvert pour `party`, chaque dé de table posé par `des` (par héros, `REG` pour le
 *  régional) ou sur sa rangée sans effet ; les choix tranchés « oui ». */
const REG = '';
function intermede(party: Combatant[], des: Record<string, number>, semaines = 1) {
  const banc: Banc = ouvrirLeBanc({ graine: 11, desFixes: true, etat: { party, screen: 'interlude', bank: [] } });
  banc.actions.ouvrirLInterlude(semaines);
  const objets = (id: string) => (banc.getState().party.find((x) => x.id === id)!.items ?? []).length;
  const objetsAvant = Object.fromEntries(party.map((h) => [h.id, objets(h.id)]));
  const choix: (string | undefined)[] = [];
  draineEtapes(banc.getState, 80, (e) => {
    if (!e.table || e.table.result) return undefined;
    return (e.kind === 'evenementRegional' ? des[REG] : des[e.actorId ?? '']) ?? jetSansEffet(e.table.tableId);
  }, (e) => { choix.push(e.actorId); return 'oui'; });
  return { banc, choix, h: (id: string) => banc.getState().party.find((x) => x.id === id)!, perdus: (id: string) => objetsAvant[id] - objets(id) };
}

describe('They’re a Witch! — accusé jusqu’à laver son nom (CRB 047 l.87-89)', () => {
  const r = rangee(PERSONNAGE, (x) => x.ops.some((o) => o.op === 'effetDurable'));
  const effet = r.ops.find((o): o is Extract<OpDeRangee, { op: 'effetDurable' }> => o.op === 'effetDurable')!.effet;
  const laver = ACTIVITIES.find((a) => offreALOp(a, 'leverLEffetDurable') && a.when?.kind === 'effetDurable' && a.when.id === effet)!;
  const accuse = (h: Combatant) => (h.activeEffects ?? []).filter((e) => e.effectId === effet);

  it('la rangée laisse l’accusation sur le seul porteur, sans échéance', () => {
    const { h } = intermede([heros('A'), heros('B')], { A: r.min });
    expect(accuse(h('A')).map((e) => e.duration)).toEqual([{ scale: 'permanent' }]);
    expect(accuse(h('B'))).toEqual([]);
  });

  it('laver son nom : un Test de Charme Difficile (CRB 116 l.17-31), que seul l’accusé pratique ; l’autre reçoit le refus', () => {
    expect(laver.flow).toMatchObject({ kind: 'test', test: { skill: { id: 'charme' }, difficulty: 'complexe' } });
    const { banc } = intermede([heros('A'), heros('B')], { A: r.min });
    expect(refusDeLActivite(banc.getState(), 'A', laver)).toBeNull();
    expect(refusDeLActivite(banc.getState(), 'B', laver)).toEqual({ motif: 'accesReserve', texte: laver.refus!.texte });
    pratiquer(banc.getState, 'B', laver.id);
    expect(testOuvert(banc.getState())).toBeNull();
    pratiquer(banc.getState, 'A', laver.id);
    expect(testOuvert(banc.getState())?.actorId).toBe('A');
  });

  it('la réussite lève l’accusation de l’accusé ; l’échec la laisse', () => {
    for (const [success, reste] of [[true, 0], [false, 1]] as const) {
      const { banc, h } = intermede([heros('A')], { A: r.min }, 2);
      pratiquer(banc.getState, 'A', laver.id);
      confirmerLeTestDuFlow(banc, success, success ? 1 : -2);
      expect(accuse(h('A')), String(success)).toHaveLength(reste);
    }
  });

  it('survit à la sauvegarde et à l’aventure, puis la réussite ferme aussi la composition déjà affichée', () => {
    const { banc } = intermede([heros('A')], { A: r.min }, 2);
    banc.actions.fenetreValider('interlude');
    expect(banc.getState().interlude).toBeNull();

    const recharge = ouvrirLeBanc({ graine: 11 });
    chargerSurLeBanc(recharge, sauverLeBanc(banc));
    recharge.actions.ouvrirLInterlude(2);
    tirerSansEffet(recharge.getState);

    pratiquer(recharge.getState, 'A', laver.id);
    confirmerLeTestDuFlow(recharge, true, 1);
    expect(accuse(recharge.getState().party[0])).toEqual([]);

    const avant = recharge.getState().interlude!.perHero.A.left;
    recharge.actions.fenetreChoisir('interlude', 'pratiquer', true, 'A');
    expect(testOuvert(recharge.getState())).toBeNull();
    expect(recharge.getState().interlude!.perHero.A.left).toBe(avant);
  });
});

describe('budget net : une rangée qui coûte une Activité juge ce qui reste au porteur après les retraits du tirage (CRB 046 l.87-89, CRB 047 l.65-69)', () => {
  const soupcon = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'activitesDIntermede' && o.delta < 0) && x.ops.some((o) => o.op === 'revenusInterdits'));
  const saisie = rangee(PERSONNAGE, (x) => noeuds(x.consequence).some((n) => n.kind === 'choix' && opsDe(optionDOffice(n.options).flow).some((o) => o.op === 'objetPerdu')));

  it('une semaine, Under Suspicion en attente : la saisie n’offre pas l’Endeavour, l’objet est perdu', () => {
    const { perdus, choix } = intermede([heros('A')], { [REG]: soupcon.min, A: saisie.min });
    expect(choix).toEqual([]);
    expect(perdus('A')).toBe(1);
  });

  it('témoin : sans le retrait régional, l’Endeavour s’offre au porteur et le paie', () => {
    const { banc, perdus, choix } = intermede([heros('A')], { A: saisie.min });
    expect(choix).toEqual(['A']);
    expect(perdus('A')).toBe(0);
    expect(banc.getState().interlude!.perHero.A.left).toBe(0);
  });

  const disculpation = rangee(PERSONNAGE, (x) => opsDe(x.consequence).some((o) => o.op === 'activitesDuGroupe'));
  const supplement = rangee(PERSONNAGE, (x) => x.ops.some((o) => o.op === 'activitesDIntermede' && o.delta > 0));
  const elfe = (id: string): Combatant => ({ ...heros(id), species: 'hauts-elfes' });

  it('la dépense de groupe ne compte pas les créneaux réservés avant les dés des elfes', () => {
    const { banc, choix } = intermede([heros('A'), elfe('B'), elfe('C')], { A: disculpation.min });
    expect(choix).toEqual([]);
    expect(banc.getState().interlude!.perHero.A.left).toBe(1);
  });

  it('la dépense du groupe peut consommer les seuls créneaux accordés par les dés', () => {
    const { banc, choix } = intermede([elfe('A'), elfe('B'), elfe('C'), elfe('D')], {
      A: supplement.min, B: supplement.min, C: supplement.min, D: disculpation.min,
    });
    expect(choix).toEqual(['D']);
    expect(Object.values(banc.getState().interlude!.perHero).map((st) => st.left)).toEqual([0, 0, 0, 0]);
  });
});

describe('achat de rangée : la Bourse du porteur, jamais celle du groupe (CRB 047 l.47)', () => {
  const r = rangee(PERSONNAGE, (x) => x.consequence?.kind === 'choix' && x.consequence.options[0].price?.payeur === 'heros');

  it('héros à bourse vide dans un groupe riche : l’achat ne lui est pas offert', () => {
    const { choix } = intermede([heros('A', { gold: 0, silver: 0, brass: 0 }), heros('B', { gold: 50, silver: 0, brass: 0 })], { A: r.min });
    expect(choix).toEqual([]);
  });

  it('témoin : solvable, l’achat lui est offert', () => {
    const { choix } = intermede([heros('A'), heros('B')], { A: r.min });
    expect(choix).toEqual(['A']);
  });
});

describe('l’expert connu : sans Activité au LDB, pour son Endeavour au CRB (LDB 23 l.124, CRB 048 l.88)', () => {
  const consulter = (edition: '4e' | '5e') => ACTIVITIES.find((a) => offreALOp(a, 'expertTrouve') && !a.blocked && offertASonEdition(a, edition, catalogueDuProcessus()))!;

  it('héros 4e qui connaît son expert : la consultation ne coûte aucune Activité ; héros 5e : une', () => {
    for (const [edition, cout] of [['4e', 0], ['5e', 1]] as const) {
      const { banc } = intermede([{ ...heros('A', undefined, edition), expertConnu: expertDeTest() }], {}, 2);
      pratiquer(banc.getState, 'A', consulter(edition).id);
      expect(2 - banc.getState().interlude!.perHero.A.left, edition).toBe(cout);
    }
  });
});
