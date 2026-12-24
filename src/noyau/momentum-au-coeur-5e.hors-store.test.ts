/**
 * Le Momentum sous le cœur `5e` (#6163) : l'élan à plafond 1, par la même porte (`engine/elan`), joué sous le jeu des
 * tests 5e (`JEU_DE_TEST_5E`), depuis le CRB : CRB 037 l.11, l.13, l.17 ; CRB 035 l.31, l.41 ; CRB 042 l.7 ;
 * CRB 116 l.15 ; CRB 024 l.81. Les règles du LDB n'y jouent pas (#1816).
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { cliquerSurLeCombattant } from './combatOrParty';
import { effectiveMovement } from '../engine/encumbrance';
import { porteeEnCases } from '../engine/grid';
import { sceneMetresPerTile } from '../geometry/grid';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { elanApresGain, elanApresPerte, elanDe, plafondDElan, poserLElan, type RegleDElan } from '../engine/elan';
import { applyOps, type GameOp } from '../engine/ops';
import { loseWounds, COND, poserLEtat } from '../engine/conditions';
import { avantageDuCoup, etatDAvantage } from './combat/advantagePool';
import { donnerUnTourNeuf, heroDuDuel, MELEE, ouvrirLeCombat } from './combatDeTest.testkit';
import { avecLesConditions } from './elanDuDuel.testkit';
import { entiteDeLaLigne } from './combatLog';
import { surnombreSubi } from './combat/surnombre';
import { franchirLeRound } from './ouvertureDuTour.testkit';
import { testScene } from '../scenes/test-fixture';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { humanizeOp } from './codex/humanize';
import { catalogueDuBanc } from './banc.testkit';
import { applyAttackResult } from './combatFlow';
import { nomDe } from '../engine/nom';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { AttackResult, RollBreakdown } from '../engine/combat';
import type { EntreeDuCoup } from '../engine/journal';
import { bus, EVT } from './bus';
import type { Combatant } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';

const CAT_5E = catalogueDuJeu5e();
const VOL_D_AVANTAGE = 'vol-d-avantage-de-fixture';
/** Le banc 4e et un talent qui vole tout l'Avantage du vaincu (`combat.stealAdvantage`). */
const CATALOGUE_DU_VOL = ((): Catalogue => {
  const base = livreDe(catalogueDuBanc());
  return catalogueDeTest({
    ...base,
    'talents.json': [...(base['talents.json'] ?? []), { id: VOL_D_AVANTAGE, type: 'talents', label: 'Vol d’Avantage de la fixture', max: 1, test: null, combat: { stealAdvantage: true }, source: { book: 'livre-de-base', page: 1 } }],
  });
})();
const avecMomentum = (id: string): Combatant => combattantDeTest({ id, label: id, advantage: elanFixe(1) });

/** Le détail d'un jet du coup, réussi ou raté. */
const jet = (success: boolean) => ({ success }) as RollBreakdown;

/** L'élan de l'attaquant et de la cible après l'après-coup `res` d'une attaque de mêlée, tous deux à 1. */
function apresCoup(res: Pick<AttackResult, 'advantageTo' | 'hit' | 'woundsLost' | 'parryWeapon' | 'attackerDetail' | 'defenderDetail'>): [number, number] {
  const a = avecMomentum('a');
  const d = combattantDeTest({ id: 'd', label: 'd', advantage: elanFixe(0) });
  poserLElan(d, res.advantageTo === 'defenseur' ? 0 : 1);
  const coup = avantageDuCoup('apresCoup', res, MELEE, a, d, etatDAvantage(null, a, d), false, CAT_5E);
  const total = (c: Combatant) => coup.faits.filter((f) => f.cible === c.id).pop()?.total ?? elanDe(c);
  return [total(a), total(d)];
}

describe('Momentum au cœur 5e', () => {
  it('le plafond est 1, et un contenu qui donne N Avantages donne le Momentum (CRB 037 l.11 ; CRB 116 l.15)', () => {
    expect(plafondDElan(undefined, CAT_5E)).toBe(1);
    const h = combattantDeTest({ id: 'h', label: 'h' });
    const ctx = { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h, catalogue: CAT_5E };
    applyOps(h, [{ op: 'gainAdvantage', amount: 3 }], ctx);
    expect(elanDe(h), 'gainAdvantage 3').toBe(1);
    poserLElan(h, 0);
    const faits = applyOps(h, [{ op: 'topUpAdvantage', amount: 3 }], ctx).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'avantage' ? [e.fait] : []));
    expect(elanDe(h), 'topUpAdvantage 3').toBe(1);
    expect(faits.map((f) => [f.valeur, f.total]), 'le fait dit le Momentum posé').toEqual([[1, 1]]);
    expect(applyOps(h, [{ op: 'topUpAdvantage', amount: 3 }], ctx).filter((e) => e.sorte === 'fait' && e.fait.genre === 'avantage'), 'déjà porté : aucun fait').toEqual([]);
  });

  it('le défenseur qui gagne l’Opposé par une Parade gagne le Momentum ; par une Esquive, non (CRB 037 l.11)', () => {
    const defenseur = { advantageTo: 'defenseur' as const, hit: false, attackerDetail: jet(true), defenderDetail: jet(true) };
    expect(apresCoup({ ...defenseur, parryWeapon: MELEE })[1], 'Parade').toBe(1);
    expect(apresCoup(defenseur)[1], 'Esquive').toBe(0);
  });

  it('un Test de Corps à corps raté fait perdre le Momentum : l’attaquant, et le défenseur en Parade (CRB 037 l.17)', () => {
    expect(apresCoup({ advantageTo: null, hit: false, attackerDetail: jet(false) })[0], 'attaque ratée').toBe(0);
    expect(apresCoup({ advantageTo: 'defenseur', hit: false, attackerDetail: jet(true), defenderDetail: jet(true), parryWeapon: MELEE })[0], 'Opposé perdu malgré la réussite').toBe(0);
    const touche = { advantageTo: 'attaquant' as const, hit: true, woundsLost: 0, attackerDetail: jet(true), defenderDetail: jet(false) };
    expect(apresCoup({ ...touche, parryWeapon: MELEE })[1], 'Parade ratée').toBe(0);
    expect(apresCoup(touche)[1], 'Esquive ratée : ce n’est pas un Test de Corps à corps').toBe(1);
  });

  it('qui gagne l’Opposé de Corps à corps avec un jet raté garde le Momentum (CRB 024 l.81 ; CRB 037 l.11, l.17)', () => {
    const rates = { attackerDetail: jet(false), defenderDetail: jet(false), parryWeapon: MELEE };
    expect(apresCoup({ ...rates, advantageTo: 'attaquant', hit: true, woundsLost: 0 })[0], 'attaquant vainqueur').toBe(1);
    expect(apresCoup({ ...rates, advantageTo: 'defenseur', hit: false })[1], 'défenseur en Parade vainqueur').toBe(1);
  });

  it('subir des Dégâts ou un État fait perdre le Momentum (CRB 037 l.17 ; CRB 042 l.7)', () => {
    const blesse = avecMomentum('blesse');
    loseWounds(blesse, 1, null, [], null, CAT_5E);
    expect(elanDe(blesse), 'Dégâts').toBe(0);
    const affecte = avecMomentum('affecte');
    poserLEtat(affecte, COND.empoisonne, 1, avecLesConditions(CAT_5E, [COND.empoisonne]), { auteur: null });
    expect(elanDe(affecte), 'État').toBe(0);
  });

  it.each<RegleDElan>([
    'opposeGagneParEsquive', 'toucheSansOpposition', 'fuiteAdverse', 'desengagementAdverseRate', 'desengagementReussi',
    'sortDuMemeDomaine', 'testOpposeGagne', 'completeSansPlafond',
  ])('la règle de gain du LDB « %s » ne joue pas (#1816)', (regle) => {
    expect(elanApresGain(0, 1, 1, regle, undefined, CAT_5E)).toBe(0);
  });

  it.each<RegleDElan>(['opposeDeMeleePerdu', 'finDeRound', 'surnombre'])('la règle de perte du LDB « %s » ne joue pas (#1816)', (regle) => {
    expect(elanApresPerte(1, 'tout', regle, CAT_5E)).toBe(1);
  });
});

describe('Momentum au cœur 5e, au combat', () => {
  let banc: Banc;
  const lu = (c: Combatant): number => elanDe(banc.getState().battle!.combatants.find((x) => x.id === c.id)!);
  /** Le combat de la scène de fixture, ouvert sous le cœur 5e : le héros et les `n` premiers ennemis, les autres hors de
   *  combat, le tour au héros. */
  function combat(n: number): { H: Combatant; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: CAT_5E });
    ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const ennemis = b.combatants.filter((c) => c.kind === 'ennemi');
    for (const m of ennemis.slice(n)) m.dead = true;
    donnerUnTourNeuf(banc, H.id, { movedPreAction: false });
    return { H, E: ennemis.slice(0, n) };
  }
  /** L'entrée du Désengagement par Esquive de `H` face à `E`, `reussi` ou non. */
  const esquive = (H: Combatant, E: Combatant, reussi: boolean) =>
    ({ sorte: 'geste', acteur: { id: H.id, nom: nomDe(H) }, geste: { verbe: 'seDesengager', voie: 'esquive', cible: { id: E.id, nom: nomDe(E) }, reussi } });
  /** `H` Engagé avec chacun de `E`, puis le menu de Désengagement ouvert (`rompreLEngagement`). */
  function desengager(H: Combatant, E: Combatant[]): void {
    H.engagedWith = E.map((e) => e.id);
    for (const e of E) e.engagedWith = [H.id];
    banc.getState().rompreLEngagement();
  }
  /** L'Esquive du Désengagement ouvert jugée `issue` (le jet de Corps à corps de l'adversaire réussi), puis appliquée. */
  function esquiver(issue: 'reussite' | 'echec'): void {
    const pd = banc.getState().pendingDisengage!;
    const jetDe = (success: boolean, sl: number) => ({ roll: success ? 10 : 90, target: 40, success: verdictFixe(success), sl: drFixe(sl), isDouble: false });
    banc.setState({ pendingDisengage: { ...pd, phase: 'esquive', atk: jetDe(true, 1), def: jetDe(issue === 'reussite', issue === 'reussite' ? 3 : -2), result: issue } });
    banc.getState().jetValider('desengagement');
  }

  it('la Charge depuis la portée de Course donne le Momentum (CRB 035 l.41)', () => {
    const { H, E: [E] } = combat(1);
    const mouvement = porteeEnCases(effectiveMovement(H), sceneMetresPerTile(banc.getState().scene));
    H.pos = { x: 6, y: 10 };
    E.pos = { x: 6 + mouvement + 1, y: 10 };
    H.engagedWith = [];
    E.engagedWith = [];
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente();
    expect(banc.getState().pendingAttack?.fromCharge, 'prémisse : la Charge est déclarée').toBe(true);
    expect(lu(H)).toBe(1);
  });

  it('la Charge annulée rend le Momentum d’avant elle, qu’elle n’a pas accru (CRB 035 l.41 ; CRB 037 l.11)', () => {
    const { H, E: [E] } = combat(1);
    const mouvement = porteeEnCases(effectiveMovement(H), sceneMetresPerTile(banc.getState().scene));
    H.pos = { x: 6, y: 10 };
    E.pos = { x: 6 + mouvement + 1, y: 10 };
    H.engagedWith = [];
    E.engagedWith = [];
    poserLElan(H, 1);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente();
    expect(banc.getState().pendingAttack?.chargeUndo, 'prémisse : la Charge est annulable').toBeTruthy();
    banc.getState().jetAnnuler('attaque');
    expect(lu(H)).toBe(1);
  });

  it('le Désengagement raté donne le Momentum à chaque adversaire (CRB 035 l.51)', () => {
    const { H, E } = combat(2);
    desengager(H, E);
    const n = banc.getState().battle!.log.length;
    esquiver('echec');
    expect(E.map(lu)).toEqual([1, 1]);
    expect(banc.getState().battle!.log.slice(n).map((l) => l.entree), 'le raté, puis le gain de chaque adversaire, en Momentum').toEqual([
      esquive(H, E[0], false),
      ...E.map((e) => ({ sorte: 'fait', fait: { genre: 'avantage', cible: e.id, camp: 'hostile', valeur: 1, total: 1, unite: 'momentum' }, nom: nomDe(e) })),
    ]);
  });

  it('le Désengagement réussi fait perdre le Momentum à l’adversaire qui a perdu l’Opposé, sans en donner au héros (CRB 035 l.51 ; CRB 037 l.17)', () => {
    const { H, E } = combat(1);
    poserLElan(E[0], 1);
    desengager(H, E);
    const n = banc.getState().battle!.log.length;
    esquiver('reussite');
    expect([lu(H), lu(E[0])]).toEqual([0, 0]);
    expect(banc.getState().battle!.log.slice(n, n + 2).map((l) => l.entree), 'la perte de l’adversaire, puis la réussite, sans gain').toEqual([
      { sorte: 'fait', fait: { genre: 'avantage', cible: E[0].id, camp: 'hostile', valeur: -1, total: 0, unite: 'momentum' }, nom: nomDe(E[0]) },
      esquive(H, E[0], true),
    ]);
  });

  it('qui n’a pris part à aucune mêlée du Round perd le Momentum (CRB 037 l.17 ; CRB 035 l.31)', () => {
    const { H, E: [E] } = combat(1);
    poserLElan(H, 1);
    poserLElan(E, 1);
    franchirLeRound(banc, [H.id, E.id]);
    expect([lu(H), lu(E)]).toEqual([0, 0]);
  });

  it('en surnombre à la fin du Round, le journal ne dit aucune perte due au nombre (#1816)', () => {
    const { H, E } = combat(2);
    H.engagedWith = E.map((e) => e.id);
    for (const e of E) e.engagedWith = [H.id];
    poserLElan(H, 1);
    expect(surnombreSubi(banc.getState().battle!.combatants, H, CAT_5E)).not.toBeNull();
    franchirLeRound(banc, [H.id, ...E.map((e) => e.id)]);
    expect(banc.getState().battle!.log.map(entiteDeLaLigne).filter((x) => x?.kind === 'regle' && x.id === 'superiorite-numerique')).toEqual([]);
  });
});

describe('Momentum au cœur 5e, à la taverne (Middenball, NADJ 16 l.119)', () => {
  /** Le Momentum du héros, à 1 avant la manche, après une manche perdue jouée avec l'option `option` : chaque option
   *  tranchée, chaque jet de la bande lancé, le camp adverse à 05 et le sien à 95. */
  function apresUneManchePerdue(option: number): number {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    seedBattleRng(7);
    const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1) as Combatant[];
    banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    banc.getState().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    poserLElan(banc.getState().party[0], 1);
    const etape = () => banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor];
    while (etape().kind === 'taverneOption') avanceEtapeCascade(banc.getState, undefined, () => String(option));
    avanceEtapeCascade(banc.getState, (_, rangee) => (rangee?.id.startsWith('figurant-o-') ? 5 : 95));
    return elanDe(banc.getState().party.find((h) => h.id === party[0].id)!);
  }

  it('la manche perdue en Corps à corps (Bagarre) fait perdre le Momentum ; en Athlétisme, non (CRB 037 l.17)', () => {
    expect(apresUneManchePerdue(0), 'Bagarre').toBe(0);
    expect(apresUneManchePerdue(1), 'Athlétisme').toBe(1);
  });

  it.each<[string, () => ReturnType<typeof catalogueDuJeu5e>, string[]]>([
    ['au cœur 5e, le Codex nomme le Momentum', () => CAT_5E, ['gagne 1 Momentum', 'voit son Momentum porté à au moins 1', "donne +1 Momentum à qui l'attaque", 'dépense 1 de Momentum', 'perd tout son Momentum']],
    ['au cœur 4e, l’Avantage', () => catalogueDuBanc(), ['gagne 1 Avantage(s)', 'voit son Avantage porté à au moins 1', "donne +1 Avantage à qui l'attaque", "dépense 1 point(s) d'Avantage", 'perd tous ses Avantages']],
  ])('%s : gain, plancher, subi, dépense (CRB 037 l.11)', (_nom, cat, attendus) => {
    const ops: GameOp[] = [{ op: 'gainAdvantage', amount: 1 }, { op: 'topUpAdvantage', amount: 1 }, { op: 'incomingAdvantage', mode: 'all', amount: 1 }, { op: 'spendAdvantage', amount: 1 }, { op: 'spendAdvantage' }];
    expect(ops.map((o) => humanizeOp(o, cat()))).toEqual(attendus);
  });

  it.each<[string, Catalogue, boolean, number, string]>([
    ['au cœur 5e, l’Esquive gagnée ne donne rien', CAT_5E, false, 0, 'Mutant manque Héros.'],
    ['au cœur 5e, la Parade gagnée donne le Momentum', CAT_5E, true, 0, 'Mutant rate son attaque ; Héros gagne +1 Momentum.'],
    ['au cœur 4e, l’Esquive gagnée donne l’Avantage', catalogueDuBanc(), false, 0, 'Mutant rate son attaque ; Héros gagne +1 Avantage.'],
    ['au cœur 4e, la Parade gagnée d’un porteur du vol d’Avantage prend les 3 de l’attaquant', CATALOGUE_DU_VOL, true, 3, 'Mutant rate son attaque ; Héros gagne +3 Avantage.'],
  ])('le coup manqué ne dit le gain du défenseur que s’il a eu lieu, %s (LDB 13 l.123 ; CRB 037 l.11)', (_nom, cat, parade, elanDeLAttaquant, attendu) => {
    const b = ouvrirLeBanc({ catalogue: cat });
    ouvrirLeCombat(b, testScene(), [heroDuDuel()], 'enc-mutants');
    const { combatants } = b.getState().battle!;
    const H = combatants.find((c) => c.kind === 'heros')!;
    const E = combatants.find((c) => c.kind === 'ennemi')!;
    if (elanDeLAttaquant) {
      H.talents = [...(H.talents ?? []), { talentId: VOL_D_AVANTAGE, times: 1 }];
      poserLElan(E, elanDeLAttaquant);
    }
    const defense = { label: 'Défense', difficulty: 'intermediaire', base: 60, target: 60, roll: 12, success: verdictFixe(true), sl: drFixe(3), mods: [], mode: parade ? 'parade' : 'esquive' };
    const res = {
      hit: false, attackerRoll: 64, defenderRoll: 12, netSL: -3, critical: false, advantageTo: 'defenseur', defenderDefeated: false,
      issue: { id: 'manque', attaquant: nomDe(E), cible: nomDe(H) }, ...(parade ? { parryWeapon: MELEE } : {}),
      attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: verdictFixe(false), sl: drFixe(-1), mods: [] }, defenderDetail: defense,
    } as unknown as AttackResult;
    const charges: EntreeDuCoup[] = [];
    const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if ('coup' in p) charges.push(p.coup); });
    applyAttackResult(b.getState, b.setState, E, H, MELEE, res, { suite: { passe: PASSE } });
    lache();
    const coup = b.getState().battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'coup');
    expect(coup.map(texteRedige).map((l) => l.replace(nomDe(E), 'Mutant').replace(nomDe(H), 'Héros'))).toEqual([attendu]);
    expect(charges, 'la charge du rendu porte l’entrée du journal').toEqual(coup);
  });
});
