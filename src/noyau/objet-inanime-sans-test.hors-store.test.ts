/**
 * Un objet inanimé (`isInanimate` : structure, véhicule, objet, pièce inerte) ne lance que le Test de sa
 * Caractéristique d'objet, l'Endurance, sans Compétence (MDG 54 l.86 ; MDG 62 l.15, MDG 69 l.15 ; MDG 91 l.50) ; un
 * Test opposé exige que les deux adversaires fassent un Test (LDB 12 l.160) ; une attaque contre le bateau hors
 * équipage touche automatiquement (MDG 68 l.47). Ni Distraire, ni Intimider, ni Commandement ne visent une coque ;
 * un `choix` qui ouvre un Test que la coque ne lance pas n'est ni offert ni pris ; une coque ne se défend pas d'une
 * manœuvre de créature ; le Test d'Endurance d'une coque se jette toujours. #6613
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { inanimateCombatant } from '../engine/inanimate';
import { stacks } from '../engine/conditions';
import { spendableAdvantage } from './combat/advantagePool';
import type { Combatant } from '../engine/types';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { emptyScene } from './monde/scene';
import { ouvrirLeBanc, type Banc, mettreLeMJ } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { adversairesDeLaRuse, resolveManeuver } from './combatManeuvers';
import { adversairesAIntimider } from './influenceAuCombat';
import { alliesAPorteeDeVoix } from './monde/commandTeam';
import { drFixe, issue } from '../engine/tests.testkit';
import type { TestResult } from '../engine/tests';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { PASSE } from './laissezPasser.testkit';
import { voileDuLieu } from './meteoDuLieu';
import { oppositionEnCours } from './oppositionAuSort.testkit';
import { incantationPosee } from './incantation.testkit';

/** Une coque de véhicule (E 45, B 60), par le builder des objets inanimés que `vehicleCombatant` paramètre. */
const coque = (id: string, camp: Combatant['camp'], pos: Combatant['pos']): Combatant =>
  ({ ...inanimateCombatant({ id, label: id, refId: 'barge-temoin', bodyShape: 'vehicule', hull: { e: 45, woundsB: 60 } }), camp, pos });

/** Les États qu'une branche `echec` pose sur la cible du Test. */
const poser = (id: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } });
const RIEN: Flow = { kind: 'sequence', etapes: [] };
/** Déstabilisante (AA 49 l.7) : 2 Avantages, puis un Test opposé Force/Athlétisme lancé par la victime. */
const RENVERSER: Flow = { kind: 'choix', invite: 'Renverser', options: [{ id: 'oui', label: 'Oui', cout: { en: 'avantage', points: 2 }, flow: { kind: 'test', test: { characteristic: 'force', skill: { id: 'athletisme' }, opposed: { attacker: 'force', attackerSkill: { id: 'athletisme' }, attackerLabel: 'Force/Athlétisme' } }, reussite: RIEN, echec: poser('a-terre') } }, { id: 'non', label: 'Non' }] };
/** Un Test de Résistance subi par la victime (lotus noir, LDB 71 l.31). */
const RESISTER: Flow = { kind: 'test', test: { characteristic: 'endurance', skill: { id: 'resistance' }, difficulty: 'complexe' }, reussite: RIEN, echec: poser('empoisonne') };
/** Le Test d'Endurance d'une coque (trident de Triton, MDG 91 l.50). */
const ENDURER: Flow = { kind: 'test', test: { characteristic: 'endurance', difficulty: 'complexe' }, reussite: RIEN, echec: poser('a-terre') };

/** Un sort que sa cible oppose par sa Force Mentale (Fauche-démon, LDB 48 l.329). */
const SORT_OPPOSE = 'sort-oppose-de-test';
const SORT: NonNullable<LivreDeTest['spells.json']>[number] = {
  id: SORT_OPPOSE, type: 'spells', label: SORT_OPPOSE, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null,
  cn: 0, range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 1 },
  desc: 'Sort de test.', source: { book: 'livre-de-base', page: 1 }, opposed: { characteristic: 'force-mentale' },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: -10 }] } },
};

/** Une ruse d'Athlétisme contre le Calme (LDB 10 l.362). */
const DISTRAIRE = {
  id: 'distraire-de-test', type: 'talents', label: 'Distraire de test', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 1,
  combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }], contre: { id: 'calme' } } },
} as unknown as NonNullable<LivreDeTest['talents.json']>[number];

/** Trois manœuvres de créature, une par défense jetée (Initiative, Esquive, meilleure réaction), qui infligent 1 Blessure. */
type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
const MANOEUVRE = {
  type: 'maneuvers', activation: 'action', coutEnAvantage: 1, stat: 'capacite-de-tir', ciblage: 'distance',
  source: { book: 'livre-de-test', page: 1 }, stake: 'x', stakeForm: 'descripteur',
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1 }] } } }],
} as const;
const MANOEUVRES = [
  { ...MANOEUVRE, id: 'manoeuvre-init', label: 'Regard de test', kind: 'regard', defense: 'init' },
  { ...MANOEUVRE, id: 'manoeuvre-esquive', label: 'Souffle de test', kind: 'souffle', defense: 'esquive' },
  { ...MANOEUVRE, id: 'manoeuvre-auto', label: 'Arme de test', kind: 'arme', defense: 'auto' },
] as unknown as Manoeuvre[];
/** Le jet d'attaquant figé de la manœuvre : 6 sur 70, +5 DR. */
const JET_D_ATTAQUANT: TestResult = { roll: 6, target: 70, base: 70, ...issue(5, true), isDouble: false };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

/** Un héros `h` et son allié `h2`, deux ennemis `e` et `e2`, une coque ennemie et une coque du groupe, au contact, en combat. */
function terrain() {
  const h = combattantDeTest({ id: 'h', label: 'Héros', camp: 'groupe', pos: { x: 5, y: 5 }, advantage: elanFixe(2) });
  const h2 = combattantDeTest({ id: 'h2', label: 'Allié', camp: 'groupe', pos: { x: 5, y: 6 } });
  const e = combattantDeTest({ id: 'e', label: 'Ennemi', camp: 'ennemis', pos: { x: 6, y: 5 }, advantage: elanFixe(2) });
  const e2 = combattantDeTest({ id: 'e2', label: 'Second ennemi', camp: 'ennemis', pos: { x: 6, y: 4 } });
  const coqueEnnemie = coque('coque-ennemie', 'ennemis', { x: 7, y: 6 });
  const coqueAlliee = coque('coque-alliee', 'groupe', { x: 4, y: 6 });
  const combatants = [h, h2, e, e2, coqueEnnemie, coqueAlliee];
  const ids = combatants.map((c) => c.id);
  banc.setState({
    scene: emptyScene('s', 16, 12), party: [h, h2],
    battle: {
      combatants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never,
  });
  const lu = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  return { h: lu('h'), h2: lu('h2'), e: lu('e'), e2: lu('e2'), coqueEnnemie: lu('coque-ennemie'), coqueAlliee: lu('coque-alliee'), lu };
}
const jouer = (caster: Combatant, target: Combatant, flow: Flow) =>
  runCombatFlow({ get: banc.getState, set: banc.setState, caster, target, label: 'Fixture' }, flow);
const ids = (cs: readonly Combatant[]) => cs.map((c) => c.id);

describe('un objet inanimé ne lance que le Test de sa Caractéristique d’objet (#6613)', () => {
  it('Distraire (Athlétisme/Calme, LDB 10 l.362) : la coque n’est pas une cible, l’ennemi l’est', () => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, 'talents.json': [...(livre['talents.json'] ?? []), DISTRAIRE] }));
    const { h, e, e2 } = terrain();
    const { scene, battle, catalogue } = banc.getState();
    expect(ids(adversairesDeLaRuse(scene, { ...h, talents: [{ talentId: DISTRAIRE.id, times: 1 }] }, 'distraire', battle!, catalogue))).toEqual([e.id, e2.id]);
  });

  it('Intimider (Intimidation/Calme, LDB 09 l.273) : la coque n’est ni une cible ni dans la bande', () => {
    const { h, e, e2 } = terrain();
    expect(ids(adversairesAIntimider(banc.getState().battle!, banc.getState().scene, voileDuLieu(banc.getState(), h), h, banc.getState().catalogue))).toEqual([e.id, e2.id]);
  });

  it('Commandement (LDB 09 l.124-126) : la coque du groupe n’est pas un allié à portée de voix', () => {
    const { h, h2 } = terrain();
    expect(ids(alliesAPorteeDeVoix(banc.getState().scene, h, banc.getState().battle!.combatants))).toEqual([h2.id]);
  });

  it('Déstabilisante, décideur IA : contre la coque rien n’est dépensé ni posé ; contre une personne, le choix se prend', () => {
    const { e, e2, coqueAlliee, lu } = terrain();
    imposerLesD100(100, 1);
    jouer(e, coqueAlliee, RENVERSER);
    expect([spendableAdvantage(banc.getState().battle, lu(e.id)), stacks(lu(coqueAlliee.id), 'a-terre', banc.getState().catalogue), banc.getState().pendingCascade]).toEqual([2, 0, null]);
    jouer(e, e2, RENVERSER);
    expect(spendableAdvantage(banc.getState().battle, lu(e.id)), 'contre une personne, l’IA paie ses 2 Avantages').toBe(0);
  });

  it('Déstabilisante, décideur surfacé : contre la coque aucune étape de choix ; contre une personne, elle s’offre', () => {
    const { h, e, coqueEnnemie, lu } = terrain();
    jouer(h, coqueEnnemie, RENVERSER);
    expect([spendableAdvantage(banc.getState().battle, lu(h.id)), stacks(lu(coqueEnnemie.id), 'a-terre', banc.getState().catalogue), banc.getState().pendingCascade]).toEqual([2, 0, null]);
    jouer(h, e, RENVERSER);
    const cascade = banc.getState().pendingCascade;
    expect(cascade?.participants[cascade.cursor].kind).toBe('choixDeclenche');
  });

  it('Test de Résistance subi (lotus noir) : la coque ne le jette pas et ne reçoit rien ; une personne le rate', () => {
    const { h, e2, coqueEnnemie, lu } = terrain();
    imposerLesD100(100, 100);
    jouer(h, coqueEnnemie, RESISTER);
    jouer(h, e2, RESISTER);
    const cat = banc.getState().catalogue;
    expect([stacks(lu(coqueEnnemie.id), 'empoisonne', cat), stacks(lu(e2.id), 'empoisonne', cat)]).toEqual([0, 1]);
  });

  it('témoin : le Test d’Endurance sans Compétence (MDG 91 l.50) se jette toujours par la coque', () => {
    const { e, coqueEnnemie, lu } = terrain();
    imposerLesD100(100);
    jouer(e, coqueEnnemie, ENDURER);
    expect(stacks(lu(coqueEnnemie.id), 'a-terre', banc.getState().catalogue)).toBe(1);
  });

  describe.each(MANOEUVRES.map((m) => [m.defense, m.id] as const))('manœuvre de créature à défense %s (MDG 68 l.47 ; LDB 12 l.160)', (_defense, id) => {
    /** Joue la manœuvre `id` de `attaquant` contre `cible` par le résolveur réel. */
    const manoeuvrer = (attaquant: Combatant, cible: Combatant) => {
      const livre = livreDe(banc.getState().catalogue);
      banc.recomposer(catalogueDeTest({ ...livre, 'maneuvers.json': [...(livre['maneuvers.json'] ?? []).filter((m) => !MANOEUVRES.some((d) => d.kind === m.kind)), ...MANOEUVRES] }));
      const def = collectionDuCatalogue('maneuvers', banc.getState().catalogue).find((m) => m.id === id)!;
      resolveManeuver(banc.getState, banc.setState, PASSE, attaquant, def, 0, JET_D_ATTAQUANT, 0, cible);
    };
    /** Les défenseurs nommés des oppositions que le journal du combat porte. */
    const defenseursOpposes = () => banc.getState().battle!.log.flatMap((l) => (l.entree.sorte === 'opposition' ? [l.entree.defenseur.nom] : []));
    const etapesDeDefense = () => banc.getState().pendingCascade?.participants.filter((p) => p.kind === 'defenseDeManoeuvre').map((p) => p.actorId) ?? [];

    it('coque ennemie : aucune opposition, la manœuvre la touche ; témoin, l’ennemi s’oppose', () => {
      const { h, e, coqueEnnemie, lu } = terrain();
      imposerLesD100(100, 100);
      manoeuvrer(h, coqueEnnemie);
      expect([defenseursOpposes(), lu(coqueEnnemie.id).wounds.current]).toEqual([[], 59]);
      manoeuvrer(h, e);
      expect(defenseursOpposes()).toEqual([e.label]);
    });

    it('coque du groupe : aucune étape de défense, la manœuvre la touche ; témoin, le héros défend', () => {
      const { h, e, coqueAlliee, lu } = terrain();
      imposerLesD100(100, 100);
      manoeuvrer(e, coqueAlliee);
      expect([etapesDeDefense(), lu(coqueAlliee.id).wounds.current]).toEqual([[], 59]);
      manoeuvrer(e, h);
      expect(etapesDeDefense()).toEqual([h.id]);
    });
  });

  it('sort opposé (LDB 12 l.160) : la coque visée ne s’oppose pas, l’ennemi s’oppose', () => {
    const { h, e, coqueEnnemie } = terrain();
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, 'spells.json': [...(livre['spells.json'] ?? []), SORT] }));
    mettreLeMJ(banc);
    const etat = { cast: true, roll: 30, target: 70, sl: drFixe(3), base: 70, isCritical: false, isFumble: false };
    banc.setState({ ...incantationPosee({ casterId: h.id, targetId: e.id, extraTargetIds: [coqueEnnemie.id], spellId: SORT_OPPOSE, missile: false, counterspellRouted: true, result: etat }) });
    banc.getState().jetValider('cascade');
    expect(oppositionEnCours(banc.getState())?.participants?.map((r) => r.id)).toEqual([e.id]);
  });
});
