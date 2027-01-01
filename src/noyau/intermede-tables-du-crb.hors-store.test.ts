/**
 * Les tables d'événements de l'intermède 5e et les rangées à Test et à choix (#5277 L2b). Le régional se tire UNE fois,
 * en étape de cascade sans acteur avant celles des héros, et ne vise que les héros dont le modèle porte sa table
 * (CRB 044 l.21-22, CRB 046 l.5) ; chaque héros tire la table de son modèle (CRB 047 l.5, LDB 22 l.5). Une rangée porte
 * sa conséquence dans la grammaire `Flow` (Test, choix, nœud `si` jugé sur le porteur), jouée par `runFlow`.
 *
 * Les dés se lisent dans la donnée par la FORME de la rangée (ses ops, sa conséquence), jamais par son id ni son rang :
 * chaque sonde vaut pour toute rangée de cette forme.
 */
import { optionDOffice } from '../engine/flowCore';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { setRule, resetRule } from '../engine/policy';
import { createHero } from '../engine/character';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { formatMoney, fromBrass, toBrass, toMoney } from '../engine/money';
import { actorStatus } from '../engine/social';
import { customTrapping } from '../engine/items/don';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetLePlusPrecieux, prixListeDeLObjet } from '../engine/items/inventaire';
import { activityById } from '../engine/activities';
import { estOpDIntermede } from '../engine/famillesDOps';
import { sourceDeRangee, type ActiveEffect, type Combatant } from '../engine/types';
import type { ItemInstance } from '../engine/types';
import { resolveStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { nomDe } from '../engine/nom';
import { newDraft, withSpecies, withCareer } from './creation/tiragesDuBrouillon';
import { buildHero } from './creation/choixDuBrouillon';
import { brouillonAuxJets } from './creation/remplir.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { faitDArgent, faitsDe } from '../engine/faits';
import { avanceEtapeCascade, draineEtapes, poseSurDeNonTombe, type ChoisitCle } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { depenserDesActivites } from './opsDIntermede';
import { clore } from './interlude.testkit';
import { tableDIntermede, evenementDuJet, modificateursDe } from './verdictsDInterlude/tirage';
import { coutDeLActivite, offreDe, activitesDeLEntree } from './verdictsDInterlude/offre';
import { standingDesRevenus, revenusDeLaPeriode } from './verdictsDInterlude/revenus';
import { modificateursDeLActivite } from './verdictsDInterlude/periode';
import { pctDuTuteur } from './verdictsDInterlude/tuteur';
import { devisDeDepot } from './verdictsDInterlude/banque';
import { applyOps } from '../engine/ops';
import { testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';

const REGIONAUX = 'evenements-regionaux';
const PERSONNAGE = 'evenements-de-personnage';
const LDB = 'tableau-des-evenements';

type Rangee = ReturnType<typeof evenementDuJet>;
type Noeud = NonNullable<Rangee['consequence']>;
type OpDeRangee = Rangee['ops'][number];

/** La première rangée de `tableId` qui satisfait `forme`. */
function rangee(tableId: string, forme: (r: Rangee) => boolean): Rangee {
  const r = (tableDIntermede(tableId).entries as Rangee[]).find(forme);
  if (!r) throw new Error(`${tableId} : aucune rangée de cette forme`);
  return r;
}
const jetDe = (r: Rangee): number => (r as unknown as { min: number }).min;
const opDe = <K extends OpDeRangee['op']>(r: Rangee, op: K) => r.ops.find((o): o is Extract<OpDeRangee, { op: K }> => o.op === op);
const aLOp = (op: OpDeRangee['op']) => (r: Rangee) => r.ops.some((o) => o.op === op);
const sansEffet = (r: Rangee) => r.ops.length === 0 && !r.consequence;
/** Les nœuds de la conséquence, à plat. */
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
type Condition = Extract<Noeud, { kind: 'si' }>['condition'];
/** Les conditions de la racine `si` de la rangée, à plat (`all` déplié). */
const conditionsDe = (r: Rangee): Condition[] => {
  if (r.consequence?.kind !== 'si') return [];
  const c = r.consequence.condition;
  return c.kind === 'all' ? c.of : [c];
};
const licenceDe = (r: Rangee) => conditionsDe(r).find((c): c is Extract<Condition, { kind: 'hasItem' }> => c.kind === 'hasItem');
const opsDuFlux = (r: Rangee): OpDeRangee[] => noeuds(r.consequence).flatMap((n) => (n.kind === 'effet' && n.effet.type === 'ops' ? n.effet.ops as unknown as OpDeRangee[] : []));

/** Un héros créé par la procédure du CRB (règle `creation-5e`), 10 CO en bourse. */
function creeEn5e(seed: number, id: string): Combatant {
  setRule('creation-5e', true);
  const d = newDraft(seed);
  resetRule('creation-5e');
  return withBourseMoney(buildHero(brouillonAuxJets(withCareer(withSpecies(d, 'humains-reiklander'), 'garde'), 'presentation'), idsDeTest, id), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
}
/** Un héros de carrière `careerId` au modèle `progression`, `gold` CO en bourse. */
const heros = (id: string, progression: '4e' | '5e', careerId = 'soldat', gold = 10): Combatant =>
  withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: id, seed: 1, id }), ...(progression === '5e' ? { progression } : {}) }, { gold, silver: 0, brass: 0 }, idsDeTest);

/** L'interlude de `semaines` ouvert pour `party`, ses dés de table posés (`des`, par id d'étape), drainé ; les choix
 *  tranchés par `choisir`. Rend le banc et les étapes jouées. */
function intermede(party: Combatant[], des: Record<string, number>, choisir?: ChoisitCle, semaines = 3) {
  const banc: Banc = ouvrirLeBanc({ graine: 11, desFixes: true, etat: { party, screen: 'interlude', bank: [] } });
  banc.actions.ouvrirLInterlude(semaines);
  const etapes = draineEtapes(banc.getState, 60, (e) => (e.table && !e.table.result ? des[e.id] : undefined), choisir);
  return { banc, etapes, s: () => banc.getState(), h: (id: string) => banc.getState().party.find((x) => x.id === id)! };
}
const REG = 'interlude-regional';
const ev = (id: string) => `interlude-event-${id}`;
const calme = (tableId: string) => jetDe(rangee(tableId, sansEffet));

describe('Is that an Original von Klapper? — la revente au double du prix listé (CRB 047 l.29)', () => {
  const r = rangee(PERSONNAGE, (x) => opsDuFlux(x).some((o) => o.op === 'ecouler'));
  const des = { [REG]: calme(REGIONAUX), [ev('A')]: jetDe(r) };
  const cat = catalogueDuProcessus();
  /** Le héros A et ses `objets`, à la rangée ; `reponse` à l'offre, puis l'objet `choisi`. */
  function aLaRangee(objets: ItemInstance[], reponse: 'oui' | 'non', choisi?: string) {
    const party = [{ ...heros('A', '5e'), items: [...(heros('A', '5e').items ?? []).filter((i) => i.money !== undefined), ...objets] }];
    const avant = toBrass(bourseOf(party[0]));
    const { etapes, h } = intermede(party, des, (e) => (e.kind === 'choixDOp' ? choisi : e.kind === 'choixDeFlux' ? reponse : undefined));
    return { etapes, gain: toBrass(bourseOf(h('A'))) - avant, reste: (h('A').items ?? []).filter((i) => i.money === undefined) };
  }
  const objet = (id: string, uid: string, qty?: number) => ({ ...itemFromTrappingById(id, idsDeTest)!, uid, ...(qty ? { qty } : {}) });
  const prixListe = (i: ItemInstance) => prixListeDeLObjet(i, entreeDe('trappings', i.trappingId, cat), cat);

  it('le joueur choisit l’objet parmi ceux qui ont un prix, chacun offert au double ; il part et la bourse reçoit la somme', () => {
    const [dague, corde] = [objet('dague', 'dague'), objet('corde', 'corde')];
    const { etapes, gain, reste } = aLaRangee([dague, corde], 'oui', 'corde');
    expect(prixListe(corde)).toBeGreaterThan(0);
    expect(gain).toBe(2 * prixListe(corde));
    expect(reste.map((i) => i.uid)).toEqual(['dague']);
    expect(etapes.find((e) => e.kind === 'choixDOp')!.options!.map((o) => [o.key, o.detail]).sort()).toEqual(
      [dague, corde].map((i) => [i.uid, formatMoney(fromBrass(2 * prixListe(i)))]).sort());
  });

  it('d’une pile, un seul de ses achats part, à son prix', () => {
    const rations = objet('ration', 'rations', 10);
    const { gain, reste } = aLaRangee([rations], 'oui', 'rations');
    expect([gain, reste.map((i) => i.qty)]).toEqual([2 * prixListe({ ...rations, qty: 1 }), [9]]);
  });

  it('refusée, ou sans objet de prix, rien ne se vend', () => {
    const refusee = aLaRangee([objet('dague', 'dague')], 'non');
    expect([refusee.gain, refusee.reste.length]).toEqual([0, 1]);
    const { etapes, gain } = aLaRangee([], 'non');
    expect(gain).toBe(0);
    expect(etapes.find((e) => e.kind === 'choixDeFlux')!.options!.map((o) => o.refus?.motif)).toEqual(['sansBienDePrix', undefined]);
  });
});

describe('tirage de l’intermède 5e — régional unique, puis la table du modèle de chaque héros', () => {
  it('DoD : à graine fixe, deux héros créés en 5e tirent un événement régional et chacun un événement de personnage, leurs effets joués', () => {
    const party = [creeEn5e(1, 'A'), creeEn5e(2, 'B')];
    expect(party.map((h) => h.progression)).toEqual(['5e', '5e']);
    const xp0 = party.map((h) => h.xp);
    const banc = ouvrirLeBanc({ graine: 1, desFixes: false, etat: { party, screen: 'interlude', bank: [] } });
    banc.actions.ouvrirLInterlude(1);
    const etapes = draineEtapes(banc.getState, 60);
    const s = banc.getState();
    expect(etapes.filter((e) => e.kind === 'evenementRegional')).toHaveLength(1);
    expect(etapes[0].kind).toBe('evenementRegional');
    const roll = s.interlude!.regional!.roll!;
    const regional = evenementDuJet(REGIONAUX, roll);
    let constates = 0;
    for (const [i, h] of s.party.entries()) {
      const perso = evenementDuJet(PERSONNAGE, s.interlude!.perHero[h.id].evenement!.roll);
      for (const r of [regional, perso]) {
        for (const o of r.ops) {
          if (o.op === 'px') { expect((h.xp ?? 0) - (xp0[i] ?? 0)).toBe(o.amount); constates++; }
          else if (o.op === 'modificateurDuMarche') {
            if (!o.aLaRegionDuTirage) {
              expect(s.modificateursDuMarcheDIntermede).toContainEqual(expect.objectContaining({ source: r.id }));
              constates++;
            }
          }
          else if (estOpDIntermede(o) && o.op !== 'activitesDIntermede') {
            expect(modificateursDe(s, h.id), `${h.id} : ${r.id}`).toContainEqual(expect.objectContaining({ ...o, ...(r === regional ? { source: r.id } : {}) }));
            constates++;
          }
        }
      }
    }
    expect(constates, `la graine tire des rangées à effet constatable : ${roll} ${s.party.map((h) => s.interlude!.perHero[h.id].evenement?.roll).join(' ')}`).toBeGreaterThanOrEqual(2);
  });

  it('groupe mixte : une seule étape régionale, en tête, dont les ops ne visent que le héros 5e ; chacun tire la table de son modèle', () => {
    const regional = rangee(REGIONAUX, (r) => r.ops.some((o) => o.op === 'activitesDIntermede'));
    const { etapes, s } = intermede([heros('Q', '4e'), heros('A', '5e')], { [REG]: jetDe(regional), [ev('Q')]: calme(LDB), [ev('A')]: calme(PERSONNAGE) });
    expect(etapes.filter((e) => e.table).map((e) => [e.id, e.table!.tableId])).toEqual([[REG, REGIONAUX], [ev('Q'), LDB], [ev('A'), PERSONNAGE]]);
    expect(s().interlude!.regional).toMatchObject({ heros: ['A'], roll: jetDe(regional) });
    const delta = opDe(regional, 'activitesDIntermede')!.delta;
    expect(s().interlude!.perHero.A.left).toBe(3 + delta);
    expect(s().interlude!.perHero.Q.left).toBe(3);
    expect(modificateursDe(s(), 'Q')).toEqual([]);
  });

  it('l’enjeu de chaque tirage suit la table tirée : son texte et sa règle (LDB 22 l.5, CRB 046 l.5, CRB 047 l.5)', () => {
    const { etapes } = intermede([heros('Q', '4e'), heros('A', '5e')], { [REG]: calme(REGIONAUX), [ev('Q')]: calme(LDB), [ev('A')]: calme(PERSONNAGE) });
    const resolus = etapes.filter((e) => e.table).map((e) => ({ table: e.table!.tableId, ...resolveStake(e.stake!, catalogueDuProcessus()) }));
    expect(resolus.map((r) => [r.table, r.rule?.category])).toEqual([[REGIONAUX, 'regles'], [LDB, 'regles'], [PERSONNAGE, 'regles']]);
    expect(new Set(resolus.map((r) => r.rule?.id)).size, 'chaque table renvoie à SA règle').toBe(3);
    expect(new Set(resolus.map((r) => r.text)).size, 'chaque table dit SON enjeu').toBe(3);
  });

  it('groupe tout 4e : aucune étape régionale', () => {
    const { etapes, s } = intermede([heros('Q', '4e')], { [ev('Q')]: calme(LDB) });
    expect(etapes.some((e) => e.kind === 'evenementRegional')).toBe(false);
    expect(s().interlude!.regional).toBeUndefined();
  });
});

describe('rangée à Test et à choix — la conséquence portée par le héros qui tire la rangée', () => {
  it('rangée à Test : le Test s’ouvre sur le porteur, à la Compétence et à la Difficulté (par id) de la donnée (LDB 22 l.119)', () => {
    const r = rangee(LDB, (x) => x.consequence?.kind === 'test');
    const spec = (r.consequence as Extract<Noeud, { kind: 'test' }>).test;
    const banc = ouvrirLeBanc({ graine: 11, desFixes: true, etat: { party: [heros('Q', '4e'), heros('R', '4e')], screen: 'interlude', bank: [] } });
    banc.actions.ouvrirLInterlude(1);
    const des: Record<string, number> = { [ev('Q')]: calme(LDB), [ev('R')]: jetDe(r) };
    let vu: unknown;
    for (let i = 0; i < 60 && banc.getState().pendingCascade && vu === undefined; i++) {
      vu = testOuvert(banc.getState()) ?? undefined;
      avanceEtapeCascade(banc.getState, (e) => (e.table && !e.table.result ? des[e.id] : undefined));
    }
    expect(vu).toMatchObject({ actorId: 'R', porteur: { heroId: 'R', source: sourceDeRangee(r.id) }, difficulty: spec.difficulty, sujet: { skill: { id: spec.skill!.id } } });
  });

  it('achat au choix : offert au seul porteur qui peut le payer, décidé par lui ; oui = bourse débitée et bonus d’Activité sous sa rangée (LDB 22 l.99)', () => {
    const r = rangee(LDB, (x) => x.consequence?.kind === 'choix' && x.consequence.options[0].price?.payeur === 'heros' && opsDuFlux(x).some((o) => o.op === 'modificateurDActivite' && !o.classes));
    const prix = ((r.consequence as Extract<Noeud, { kind: 'choix' }>).options[0].price!.montant as { brass: number }).brass;
    const bonus = opsDuFlux(r).find((o): o is Extract<OpDeRangee, { op: 'modificateurDActivite' }> => o.op === 'modificateurDActivite')!;
    const deciseurs: (string | undefined)[] = [];
    const { s, h } = intermede([heros('Q', '4e'), heros('P', '4e', 'soldat', 0)], { [ev('Q')]: jetDe(r), [ev('P')]: jetDe(r) }, (e) => { deciseurs.push(e.actorId); return 'oui'; });
    expect(deciseurs, 'seul le porteur solvable décide').toEqual(['Q']);
    expect(toBrass(bourseOf(h('Q')))).toBe(toBrass({ gold: 10, silver: 0, brass: 0 }) - prix);
    // Le modificateur posé par la branche du choix porte SA rangée (dédoublonnage, origine affichée).
    expect(modificateursDeLActivite(s(), 'Q', bonus.activites![0])).toEqual([expect.objectContaining({ mod: bonus.mod, source: r.id })]);
    expect(modificateursDeLActivite(s(), 'P', bonus.activites![0])).toEqual([]);
  });

  it('choix refusé : la branche « non » joue (objet saisi perdu, CRB 047 l.69)', () => {
    const r = rangee(PERSONNAGE, (x) => noeuds(x.consequence).some((c) => c.kind === 'choix' && noeuds(optionDOffice(c.options).flow).some((n) => n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some((o) => o.op === 'objetPerdu'))));
    const avant = heros('A', '5e');
    const n0 = (avant.items ?? []).length;
    const bourse0 = toBrass(bourseOf(avant));
    const { h } = intermede([avant, heros('B', '5e')], { [REG]: calme(REGIONAUX), [ev('A')]: jetDe(r), [ev('B')]: calme(PERSONNAGE) }, () => 'non');
    expect((h('A').items ?? []).length).toBe(n0 - 1);
    expect(toBrass(bourseOf(h('A'))), 'la Bourse n’est pas une possession saisie').toBe(bourse0);
  });

  it.each([3, 2])('défense d’un allié sans Licence, %i Activités par héros : trois du groupe, le porteur d’abord (CRB 047 l.85)', (budget) => {
    const r = rangee(PERSONNAGE, (x) => licenceDe(x) !== undefined);
    const { s } = intermede([heros('A', '5e'), heros('B', '5e')], { [REG]: calme(REGIONAUX), [ev('A')]: jetDe(r), [ev('B')]: calme(PERSONNAGE) }, () => 'oui', budget);
    const n = opsDuFlux(r).find((o): o is Extract<OpDeRangee, { op: 'activitesDuGroupe' }> => o.op === 'activitesDuGroupe')!.n;
    expect([s().interlude!.perHero.A.left, s().interlude!.perHero.B.left]).toEqual([Math.max(0, budget - n), budget - Math.max(0, n - budget)]);
    expect(faitsDe(s().journal).filter((f) => f.genre === 'activites'), 'une dépense par héros qui paie').toEqual(
      [['A', Math.min(budget, n)], ['B', Math.max(0, n - budget)]].flatMap(([cible, k]) => (k ? [{ genre: 'activites', cible, camp: 'groupe', valeur: -Number(k) }] : [])),
    );
  });

  it('défense sans Licence quand le groupe n’a pas les Activités : ni choix offert, ni dépense, ni Faveur (CRB 047 l.85, LDB 22 l.12)', () => {
    for (const [table, modele, autre] of [[PERSONNAGE, '5e', REG], [LDB, '4e', undefined]] as const) {
      const r = rangee(table, (x) => licenceDe(x) !== undefined);
      const des: Record<string, number> = { [ev('A')]: jetDe(r), [ev('B')]: calme(table), ...(autre ? { [autre]: calme(REGIONAUX) } : {}) };
      let offert = false;
      const { s } = intermede([heros('A', modele), heros('B', modele)], des, () => { offert = true; return 'oui'; }, 1);
      expect(offert, `${table} : deux héros à une Activité chacun ne peuvent pas en dépenser trois`).toBe(false);
      expect([s().interlude!.perHero.A.left, s().interlude!.perHero.B.left], table).toEqual([1, 1]);
      expect(s().favors ?? [], table).toEqual([]);
    }
  });

  it('allié disculpé : une Faveur due AU porteur, au Niveau de la donnée (CRB 047 l.85, LDB 22 l.12)', () => {
    for (const [table, modele, autre] of [[PERSONNAGE, '5e', REG], [LDB, '4e', undefined]] as const) {
      const r = rangee(table, (x) => licenceDe(x) !== undefined);
      const niveau = opsDuFlux(r).find((o): o is Extract<OpDeRangee, { op: 'faveurAcquise' }> => o.op === 'faveurAcquise')!.niveau;
      const des: Record<string, number> = { [ev('A')]: jetDe(r), [ev('B')]: calme(table), ...(autre ? { [autre]: calme(REGIONAUX) } : {}) };
      const { s } = intermede([heros('A', modele), heros('B', modele)], des, () => 'oui');
      expect((s().favors ?? []).map((f) => [f.heroId, f.niveau, f.sens, f.owedTo]), table).toEqual([['A', niveau, 'acquise', r.label]]);
    }
  });

  it('allié défendu par sa Licence : la Faveur suit la réussite du Test, rien sur l’échec ni sans la Compétence (CRB 047 l.85 ; CRB 020 l.17)', () => {
    const r = rangee(PERSONNAGE, (x) => licenceDe(x) !== undefined);
    const licence = licenceDe(r)!;
    const { skill } = noeuds(r.consequence).find((n) => n.kind === 'test')!.test;
    const avecLicence = (competent: boolean): Combatant => {
      const h = heros('A', '5e');
      if (competent) h.skills = [...h.skills, { ...skill!, characteristic: 'intelligence', advances: 5 }];
      applyOps(h, [{ op: 'giveTrapping', objet: { id: licence.objet!.id } }], { auteurId: null, idNeuf: idsDeTest, label: 'Licence' });
      return h;
    };
    const faveurs = (d100: number, competent = true) => {
      const banc = ouvrirLeBanc({ graine: 11, desFixes: true, etat: { party: [avecLicence(competent)], screen: 'interlude', bank: [] } });
      banc.actions.ouvrirLInterlude(3);
      const des: Record<string, number> = { [REG]: calme(REGIONAUX), [ev('A')]: jetDe(r) };
      let teste = false;
      for (let i = 0; i < 60 && banc.getState().pendingCascade; i++) {
        const p = banc.getState().pendingCascade!;
        teste ||= p.participants[p.cursor]?.kind === 'testDeScene';
        avanceEtapeCascade(banc.getState, (e) => (e.kind === 'testDeScene' ? d100 : e.table && !e.table.result ? des[e.id] : undefined), () => 'oui');
      }
      expect(teste, 'le Test de défense passe par la séquence').toBe(competent);
      const favors = banc.getState().favors ?? [];
      return favors.map((f) => f.sens);
    };
    expect(faveurs(1)).toEqual(['acquise']);
    expect(faveurs(100)).toEqual([]);
    expect(faveurs(1, false)).toEqual([]);
  });
});

describe('ops neuves de l’intermède, posées par la rangée tirée', () => {
  const unHeros5e = (r: Rangee, careerId = 'soldat', gold = 10) => {
    const reg = r.consequence === undefined && (tableDIntermede(REGIONAUX).entries as Rangee[]).includes(r);
    return intermede([heros('A', '5e', careerId, gold)], { [REG]: reg ? jetDe(r) : calme(REGIONAUX), [ev('A')]: reg ? calme(PERSONNAGE) : jetDe(r) });
  };
  /** Les effets `vise` du héros de la rangée `r` « pendant la prochaine aventure » : aucun pendant l'intermède, ceux de
   *  la clôture (`reporterALaProchaineAventure`). */
  const aLaCloture = (r: Rangee, vise: (e: ActiveEffect) => unknown): ActiveEffect[] => {
    const { banc, h } = unHeros5e(r);
    expect((h('A').activeEffects ?? []).filter(vise)).toEqual([]);
    clore(banc);
    return (h('A').activeEffects ?? []).filter(vise);
  };

  it('coût d’une Activité modifié (CRB 046 l.53, l.65)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'coutDActivite' && o.delta < 0));
    const o = opDe(r, 'coutDActivite')!;
    const def = activityById(o.activites![0])!;
    const { s } = unHeros5e(r);
    expect(coutDeLActivite(s(), 'A', def)).toBe(Math.max(0, activitesDeLEntree(def, s().party[0], s().catalogue) + o.delta));
  });

  it('Activité offerte : sans dépense d’Activité, l’offre consommée au premier usage (CRB 047 l.45)', () => {
    const r = rangee(PERSONNAGE, (x) => opsDuFlux(x).some((o) => o.op === 'activiteOfferte'));
    const offerte = opsDuFlux(r).find((o): o is Extract<OpDeRangee, { op: 'activiteOfferte' }> => o.op === 'activiteOfferte')!.activites![0];
    const def = activityById(offerte)!;
    const { banc, s } = intermede([heros('A', '5e')], { [REG]: calme(REGIONAUX), [ev('A')]: jetDe(r) }, () => 'oui');
    expect(coutDeLActivite(s(), 'A', def)).toBe(0);
    const left = s().interlude!.perHero.A.left;
    depenserDesActivites(banc.getState, banc.setState, 'A', def);
    expect(s().interlude!.perHero.A.left).toBe(left);
    expect(offreDe(s(), 'A', offerte)).toBe(-1);
    expect(coutDeLActivite(s(), 'A', def)).toBe(activitesDeLEntree(def, s().party[0], s().catalogue));
  });

  it('la suite d’un lot qu’un dé interrompt garde la rangée source de ses modificateurs (#2689)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'modificateurDActivite' && o.dr !== undefined));
    const o = opDe(r, 'modificateurDActivite')!;
    const { banc, s } = intermede([heros('A', '5e')], { [REG]: calme(REGIONAUX), [ev('A')]: calme(PERSONNAGE) });
    applyEffects(banc.getState, banc.setState, [{ type: 'fall', target: 'groupe', metres: 4 }, { type: 'ops', on: 'heros', heroId: 'A', ops: [o] }], undefined, 'Lot', { heroId: 'A', source: sourceDeRangee('rangee-sonde') });
    expect(banc.getState().pendingCascade, 'la chute rend la main').toBeTruthy();
    expect(modificateursDeLActivite(s(), 'A', o.activites![0]), 'le reste du lot attend le dé').toEqual([]);
    draineEtapes(banc.getState, 20, poseSurDeNonTombe(1));
    expect(modificateursDeLActivite(s(), 'A', o.activites![0])).toEqual([expect.objectContaining({ source: 'rangee-sonde' })]);
  });

  it('modificateur d’Activité : +DR à l’Artisanat (CRB 046 l.29)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'modificateurDActivite' && o.dr !== undefined));
    const o = opDe(r, 'modificateurDActivite')!;
    const { s } = unHeros5e(r);
    expect(modificateursDeLActivite(s(), 'A', o.activites![0]).map((m) => m.dr)).toEqual([o.dr]);
  });

  it('prix du tuteur des Compétences martiales réduit, les autres au prix (CRB 046 l.13)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'modificateurDActivite' && o.pctDuTuteur !== undefined));
    const o = opDe(r, 'modificateurDActivite')!;
    const { s } = unHeros5e(r);
    expect(pctDuTuteur(s(), 'A', o.activites![0], { skill: o.skills![0] })).toBe(o.pctDuTuteur);
    expect(pctDuTuteur(s(), 'A', o.activites![0], { skill: 'charme' })).toBe(0);
    expect(pctDuTuteur(s(), 'A', o.activites![0], { talent: o.talents![0] })).toBe(o.pctDuTuteur);
  });

  it('Revenus comptés à un Standing plus haut (CRB 047 l.25)', () => {
    const r = rangee(PERSONNAGE, (x) => x.ops.some((o) => o.op === 'revenusDIntermede' && o.standing !== undefined));
    const { s, h } = unHeros5e(r);
    expect(standingDesRevenus(s(), h('A'))).toBe(opDe(r, 'revenusDIntermede')!.standing);
  });

  it('Revenus d’une période filtrés par carrière (CRB 046 l.41)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'revenusDIntermede' && o.carrieres !== undefined));
    const o = opDe(r, 'revenusDIntermede')!;
    const visee = o.carrieres!.find((c) => !c.endsWith('-5e'))!;
    const pctDe = ({ s, h }: ReturnType<typeof unHeros5e>) => revenusDeLaPeriode(s(), h('A')).pct;
    expect(pctDe(unHeros5e(r, visee))).toBe(o.pct);
    expect(pctDe(unHeros5e(r, 'soldat'))).toBe(0);
  });

  it('dépôt réduit à la planque pour les Classes visées (CRB 046 l.81)', () => {
    const r = rangee(REGIONAUX, aLOp('depotsRestreints'));
    const roublard = opDe(r, 'depotsRestreints')!.classes![0] === 'roublards' ? 'charlatan' : 'soldat';
    const { s, h } = unHeros5e(r, roublard);
    expect(devisDeDepot(s(), 'A', 'investir', 100).refus).toEqual({ motif: 'depotRestreint', qui: nomDe(h('A')) });
    expect(devisDeDepot(s(), 'A', 'planque', 100).refus).toBeNull();
  });

  it('PX gagnés (CRB 047 l.9)', () => {
    const r = rangee(PERSONNAGE, aLOp('px'));
    const xp0 = heros('A', '5e').xp ?? 0;
    expect((unHeros5e(r).h('A').xp ?? 0) - xp0).toBe(opDe(r, 'px')!.amount);
  });

  it('Avantage pendant l’intermède : la source de la rangée est posée sur le héros, à sa portée (CRB 046 l.41, l.61, l.97)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'grantReverseToken' && o.sens === 'avantage' && o.entreDeuxAventures === true));
    const { op: _op, activite, ...porte } = opDe(r, 'grantReverseToken')!;
    const jetons = (unHeros5e(r).h('A').activeEffects ?? []).filter((e) => e.reverseToken);
    expect(jetons.map((e) => e.reverseToken)).toEqual([{ ...porte, ...(activite ? { activite: activite.id } : {}) }]);
  });

  it('−1 DR aux Tests de Sociabilité pendant la prochaine aventure (CRB 046 l.57, l.85)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'charDRBonus' && o.pourLaProchaineAventure === 'pendant'));
    const o = opDe(r, 'charDRBonus')!;
    const effets = aLaCloture(r, (e) => e.drBonus);
    expect(effets.map((e) => [e.drBonus, e.duration])).toEqual([[[{ characteristic: o.characteristic, bonus: o.bonus }], { scale: 'adventure' }]]);
  });

  it('+DR de Domaine à l’Incantation et à la Focalisation pendant la prochaine aventure (CRB 046 l.17)', () => {
    const r = rangee(REGIONAUX, (x) => x.ops.some((o) => o.op === 'skillDRBonus' && 'domain' in o && o.domain !== undefined));
    const attendus = r.ops.flatMap((o) => (o.op === 'skillDRBonus' && 'domain' in o && o.domain ? [{ skill: o.skill, bonus: o.bonus, domaine: o.domain.id }] : []));
    const effets = aLaCloture(r, (e) => e.drBonus);
    expect(effets.flatMap((e) => e.drBonus!)).toEqual(attendus);
    expect(effets.map((e) => e.duration)).toEqual(attendus.map(() => ({ scale: 'adventure' })));
  });

  it('Chance interdite aux Tests d’une Caractéristique pendant la prochaine aventure (CRB 047 l.77)', () => {
    const r = rangee(PERSONNAGE, aLOp('chanceInterdite'));
    const effets = aLaCloture(r, (e) => e.chanceInterdite);
    expect(effets.map((e) => [e.chanceInterdite, e.duration])).toEqual([[opDe(r, 'chanceInterdite')!.characteristic, { scale: 'adventure' }]]);
  });

  it('première Maladresse ignorée pendant la prochaine aventure (CRB 047 l.21)', () => {
    const r = rangee(PERSONNAGE, aLOp('maladresseIgnoree'));
    const effets = aLaCloture(r, (e) => e.maladresseIgnoree);
    expect(effets.map((e) => e.duration)).toEqual([{ scale: 'adventure' }]);
  });

  it('somme selon l’Échelon : versée en bourse, ou à la clôture (CRB 047 l.33, l.13)', () => {
    const versee = rangee(PERSONNAGE, (x) => x.ops.some((o) => o.op === 'argentParEchelon' && !o.aLaCloture));
    const differee = rangee(PERSONNAGE, (x) => x.ops.some((o) => o.op === 'argentParEchelon' && o.aLaCloture === true));
    const tier = actorStatus(heros('A', '5e')).tier;
    const sommeDe = (r: typeof versee) => toBrass(toMoney(opDe(r, 'argentParEchelon')!.parEchelon.find((p) => p.echelon === tier)!.montant));
    const a = unHeros5e(versee);
    expect(toBrass(bourseOf(a.h('A'))) - toBrass({ gold: 10, silver: 0, brass: 0 })).toBe(sommeDe(versee));
    expect(faitsDe(a.s().journal).filter((f) => f.genre === 'argent')).toEqual([faitDArgent(a.h('A'), sommeDe(versee))]);
    const b = unHeros5e(differee);
    expect(b.s().interlude!.perHero.A.revenueBrass).toBe(sommeDe(differee));
    expect(b.s().journal.filter((e) => e.sorte === 'differe')).toEqual([{ sorte: 'differe', deFixe: true, echeance: 'cloture', fait: faitDArgent(b.h('A'), sommeDe(differee)), nom: nomDe(b.h('A')) }]);
  });

  it('planque pillée sous le seuil : l’objet le plus précieux est volé (LDB 22 l.107)', () => {
    const r = rangee(LDB, (x) => x.ops.some((o) => o.op === 'planquePillee' && o.objetSousLeButin !== undefined));
    const q = heros('Q', '4e');
    const precieux = { ...customTrapping('Possession valuée de fixture', idsDeTest), valeurDeMarche: { gold: 1000, silver: 0, brass: 0 } };
    poserLInventaire(q, [...(q.items ?? []), precieux]);
    expect(objetLePlusPrecieux(q)).toBe(precieux);
    const { h } = intermede([q], { [ev('Q')]: jetDe(r) });
    expect((h('Q').items ?? []).some((i) => i.uid === precieux.uid)).toBe(false);
  });
});
