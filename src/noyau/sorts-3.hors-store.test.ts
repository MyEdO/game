/**
 * LES SORTS DES VENTS DE MAGIE, Mort, Feu, Bête et Marais, joués aux cœurs 4 et 5 : chacun fait ce que son livre annonce. VDM 12 ;
 * VDM 52-57 ; VDM 10 ; VDM 11 ; VDM 15
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { menerLeCouple } from './combat/crochets';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { applyAttackResult } from './combat/toucheDuCoup';
import { castTargetBlock, refusDIncanter, sortsDissipables } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { applyZoneCrossings, purgerLesZonesPosees } from './combatPlacement';
import { crochetDuFeu } from './feuDuDecor';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import type { Dir8 } from '../geometry/dir8';
import { avecLaPosition } from './compagnies';
import { lancerLeGesteOffert } from './consumableFlow';
import { moveEnv } from './monde/combatGeometry';
import { decorVise } from './monde/decorVise';
import { leFeuBrule, type Scene, type SceneEntity } from './monde/scene';
import { reachable } from './monde/path';
import { discTiles, sceneApresLeCombat, zonesEnJeu } from './monde/zones';
import { echelleDe } from '../geometry/grid';
import { mountMovement } from './mount';
import { ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { presencesRevelees } from './revelation';
import { fireTriggers } from './declenchement';
import { type TriggerCtx } from './triggeredEffects';
import { yeuxDe } from './visionState';
import { carteEcrite } from './worldMap';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { effectiveChar } from '../engine/characteristics';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { gestesDesEffets } from '../engine/gesteOffert';
import { drDesEffets, drPassifs, testStatePenaltyParts } from '../engine/porteeDUnTest';
import {
  hasCondition,
  inattaquable,
} from '../engine/conditions';
import { isSpellActive } from '../engine/dispel';
import { stacks } from '../engine/pionsDEtat';
import { severiteDuPorteur } from '../engine/critical';
import { effectiveMovement } from '../engine/encumbrance';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST, coupDeTest } from '../engine/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import { incomingTestLines } from '../engine/ops/passifs';
import { apercoit } from '../engine/perception';
import { psychImmuneToFrom } from '../engine/psychology';
import { testValue } from '../engine/skills';
import { sortsConnus } from '../engine/sortsDuPnj';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { texteAuJournal } from '../hote/journal';
import { expositionsDues } from './corruptionFlow';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { poserLEtat, retirerLesPions } from '../engine/poseDesEtats';

const cat4 = catalogueDuBanc();
type Coeur = '4e' | '5e';
const COEURS: Coeur[] = ['4e', '5e'];
const FM = 40;
const RATE = 99;
const REUSSIT = 1;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, plus);
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemis', 29);
const prop = (id: string, props: string, x: number, plus: object = {}): SceneEntity => ({ id, kind: 'prop', decor: { id: props }, pos: { x, y: 5 }, ...plus }) as SceneEntity;

function ouvrir(coeur: Coeur, tous: Combatant[], scene: Partial<Scene> = {}, enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
const sort = (b: Banc, id: string, choix?: string) => effectiveSpellOf({ spellId: id, effetAuChoix: choix } as Parameters<typeof effectiveSpellOf>[0], lu(b, 'mage'), cat(b))!;
interface Lancer { sur?: string[]; decor?: string; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; option?: number; de?: number }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes, chaque dé à `de`. */
function lancer(b: Banc, id: string, { sur = ['mage'], decor, choix, centre, rayon = 2, dr = 0, option, de = 50 }: Lancer = {}): void {
  const cibles = decor ? [decorVise(b.getState().scene, decor, cat(b))!] : sur.map((x) => lu(b, x));
  lesDesA(de, de, () => {
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), cibles, sort(b, id, choix), jet(dr), false, undefined, {
      ...(option ? { drDOption: option } : {}),
      ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}),
    });
    draineCascade(b.getState, 200, undefined, (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
  });
}
const dites = (b: Banc): string => {
  const s = b.getState();
  return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []).join('\n');
};
/** Le Round finit et le suivant s'ouvre, chaque dé à `de`, celui d'une étape sans Test à `table`. */
const finDuRound = (b: Banc, de = 50, table?: number): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  lesDesA(de, de, () => { advanceTurn(b.getState, b.setState); draineCascade(b.getState, 40, (e) => (e.target != null ? undefined : table)); });
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
const ouvrirLeTour = (b: Banc, id: string, de = RATE): void => {
  ouvrirLeTourSuivant(b, 'mage', id);
  draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
const evenement = (b: Banc, id: string, trigger: Parameters<typeof fireTriggers>[2], ctx: Partial<TriggerCtx> = {}, de = RATE): void => {
  lesDesA(de, de, () => { fireTriggers(b.getState, lu(b, id), trigger, { set: b.setState, ...ctx }); draineCascade(b.getState, 40); });
};
const invoques = (b: Banc) => b.getState().battle!.combatants.filter((c) => c.summon);
const perdues = (b: Banc, id: string) => 60 - lu(b, id).wounds.current;
const brulent = (b: Banc, ...ids: string[]) => ids.map((id) => leFeuBrule(b.getState().scene!, id));
const talents = (id: string, spec: string) => ({ talents: [{ talentId: id, spec, times: 1 }] }) as unknown as Partial<Combatant>;

describe('Shyish, le Domaine de la Mort', () => {
  it.each(COEURS)('Parent sauvage de Zandox : deux chiens que nul n’attaque, qu’une Perception Difficile entrevoit (%s, VDM 57 l.199)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 9)]);
    lancer(b, 'parent-sauvage-de-zandox');
    const chiens = invoques(b);
    expect(chiens).toHaveLength(2);
    expect(chiens.map((x) => [effectiveChar(x, 'capacite-de-combat', cat(b)), inattaquable(x, lu(b, 'e'), cat(b)), apercoit(lu(b, 'e'), x, cat(b), 'adversaire'), x.traits!.find((t) => t.id === 'arme')?.value])).toEqual([[50, true, false, 8], [50, true, false, 8]]);
  });
  it('Shyish à découvert : les morts du mois à la moitié du Bonus de Force Mentale, sans leur nom (VDM 57 l.228)', () => {
    const MOIS = 40 * 24 * 60;
    const defunt = (id: string, x: number, a: number) => pion(id, 'ennemis', x, { dead: true, deces: { genre: 'coup', assaillantId: 'mage', a }, species: 'nain' } as Partial<Combatant>);
    const b = ouvrir('4e', [mage(), defunt('proche', 7, 10 * MOIS), defunt('ancien', 6, 7 * MOIS), defunt('loin', 9, 10 * MOIS), loin()]);
    b.setState({ gameTime: 10 * MOIS + 60 });
    lancer(b, 'shyish-a-decouvert');
    expect([/\((\d)\)/.exec(dites(b))?.[1], dites(b).includes('proche')]).toEqual(['1', false]);
  });
  it.each([[RATE, true], [REUSSIT, false]] as const)('Télépathie : l’esprit lu au dé %i livre son intention %s, et celui d’un profane jamais (VDM 57 l.252)', (de, livree) => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': 1 } as never }), pion('e', 'ennemis', 9, talents('magie-des-arcanes', 'mort')), pion('p', 'ennemis', 12)]);
    lancer(b, 'telepathie', { sur: ['p'], choix: 'lire', de });
    expect(dites(b)).not.toMatch(/votre perte/);
    lancer(b, 'telepathie', { sur: ['e'], choix: 'lire', de });
    expect(/votre perte/.test(dites(b))).toBe(livree);
  });
  it('Vitesse de Lykos : 100 mètres de Mouvement au prochain tour (VDM 57 l.264)', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 8), loin()]);
    const metres = () => mountMovement(b.getState().battle!, lu(b, 'h'), echelleDe(b.getState().scene), cat(b));
    lancer(b, 'vitesse-de-lykos', { sur: ['h'] });
    ouvrirLeTour(b, 'h');
    expect(metres()).toBe(100);
  });
});

describe('Aqshy, le Domaine du Feu', () => {
  it('Allumer le feu prend à tout le décor de la Zone d’Effet (VDM 63 l.19)', () => {
    const b = ouvrir('4e', [mage(), loin()], { entities: [prop('a', 'brasero', 11), prop('b', 'feu-camp', 12), prop('hors', 'brasero', 18)] });
    b.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities } }));
    lancer(b, 'flamme-inextinguible', { decor: 'a', choix: 'eteindre' });
    lancer(b, 'flamme-inextinguible', { decor: 'hors', choix: 'eteindre' });
    expect(brulent(b, 'a', 'b', 'hors')).toEqual([false, true, false]);
    lancer(b, 'allumer-le-feu', { sur: [], centre: { x: 12, y: 5 } });
    expect(brulent(b, 'a', 'b', 'hors')).toEqual([true, true, false]);
  });
  it('Allumer le feu embrase, au choix, le sol, l’eau et la pierre : qui reste dans la zone ou la traverse brûle (VDM 63 l.19)', () => {
    const brule = (choix: string) => {
      const b = ouvrir('4e', [mage(), pion('dedans', 'ennemis', 12), pion('passant', 'ennemis', 16), loin()]);
      lancer(b, 'allumer-le-feu', { sur: [], centre: { x: 12, y: 5 }, choix });
      const chemin = [16, 15, 14, 13].map((x) => ({ x, y: 5 }));
      menerLeCouple(b.getState, b.setState, lu(b, 'passant'), chemin, chemin.slice(1));
      draineCascade(b.getState, 20);
      finDuRound(b);
      return ['dedans', 'passant'].map((id) => hasCondition(lu(b, id), 'en-flammes'));
    };
    expect([brule('embraser'), brule('laisser')]).toEqual([[true, true], [false, false]]);
  });
  it.each([[25, true], [26, false]] as const)('Blizzard ardent : le d100 du Round à %i, le décor de la zone prend feu %s (VDM 63 l.29)', (table, pris) => {
    const b = ouvrir('4e', [mage(), loin()], { entities: [prop('a', 'brasero', 14), prop('hors', 'brasero', 22)] });
    for (const d of ['a', 'hors']) lancer(b, 'flamme-inextinguible', { decor: d, choix: 'eteindre' });
    lancer(b, 'blizzard-ardent-d-ygethmor', { sur: [], centre: { x: 11, y: 5 }, rayon: 4 });
    finDuRound(b, undefined, table);
    expect(brulent(b, 'a', 'hors')).toEqual([pris, false]);
  });
  it('Cognat de l’âtre : il se bat comme l’esprit du lanceur, rien ne le blesse, et il se fige quand le lanceur incante encore (VDM 63 l.65)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9)], { entities: [prop('camp', 'feu-camp', 6)] });
    lancer(b, 'cognat-de-l-atre');
    const [cognat] = invoques(b);
    expect([effectiveChar(cognat, 'capacite-de-combat', cat(b)), cognat.traits!.find((t) => t.id === 'arme')?.value, perdues(b, 'mage')]).toEqual([FM, 6, 3]);
    applyOps(cognat, [{ op: 'wounds', amount: 20, ignoreTB: true, ignoreAP: true }] as never, { catalogue: cat(b), idNeuf: b.getState().forgerUnId, caster: lu(b, 'e'), auteurId: 'e' } as never);
    expect(cognat.wounds.current).toBe(cognat.wounds.max);
    evenement(b, cognat.id, 'onHit', { victim: lu(b, 'e'), woundsDealt: 0 });
    expect(hasCondition(lu(b, 'e'), 'en-flammes')).toBe(false);
    evenement(b, cognat.id, 'onHit', { victim: lu(b, 'e'), woundsDealt: 2 });
    expect(stacks(lu(b, 'e'), 'en-flammes')).toBe(1);
    const agit = () => { ouvrirLeTour(b, cognat.id); return !b.getState().battle!.acted; };
    expect(agit()).toBe(true);
    ouvrirLeTour(b, 'mage');
    lancer(b, 'vitesse-de-lykos', { sur: ['mage'] });
    expect(agit()).toBe(false);
  });
  it('Corps de feu brûle qui le tient à chaque Round, et son sang qui le blesse au corps à corps (VDM 63 l.93)', () => {
    const b = ouvrir('4e', [mage({ grapplingWith: ['e'] }), pion('e', 'ennemis', 6, { grapplingWith: ['mage'] }), pion('h', 'ennemis', 4)]);
    lancer(b, 'corps-de-feu', { dr: 2 });
    evenement(b, 'mage', 'onRoundStart');
    expect([perdues(b, 'e'), stacks(lu(b, 'e'), 'en-flammes'), perdues(b, 'h')]).toEqual([8 + 2 - 3, 1, 0]);
    const sang = (woundsDealt: number, attackType: 'melee' | 'distance', de: number) => { const avant = perdues(b, 'h'); evenement(b, 'mage', 'onHitTaken', { victim: lu(b, 'h'), woundsDealt, attackType }, de); return perdues(b, 'h') - avant; };
    expect([sang(0, 'melee', RATE), sang(1, 'distance', RATE), sang(1, 'melee', REUSSIT)]).toEqual([0, 0, 0]);
    expect(sang(1, 'melee', RATE)).toBe(3 + 2 + 4 - 3);
  });
  it.each([['réussie', true], ['manquée', false]] as const)('Corps de feu : la tentative d’empoigner, %s, coûte 8 + DR Dégâts de feu ; un coup ordinaire, rien (VDM 63 l.93)', (_, hit) => {
    const coute = (grapple: boolean) => {
      const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6), loin()]);
      lancer(b, 'corps-de-feu', { dr: 2 });
      applyAttackResult(b.getState, b.setState, lu(b, 'e'), lu(b, 'mage'), unarmedWeapon(), coupDeTest(hit, {
        attackerRoll: 40, netSL: hit ? 2 : -2, location: 'corps', damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: hit ? TOUCHE_DE_TEST : MANQUE_DE_TEST,
      }), { suite: { passe: PASSE, grapple } });
      draineCascade(b.getState, 20);
      return perdues(b, 'e');
    };
    expect([coute(true), coute(false)]).toEqual([8 + 2 - 3, 0]);
  });
  it('Épées sanguines : elles n’agissent que si le lanceur dépense son Action à les guider (VDM 63 l.151)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9)]);
    lancer(b, 'epees-sanguines');
    const [lame] = invoques(b);
    const agit = () => { ouvrirLeTour(b, lame.id); return !b.getState().battle!.acted; };
    expect([invoques(b).length, effectiveChar(lame, 'capacite-de-combat', cat(b))]).toEqual([1, 60]);
    expect(agit()).toBe(false);
    donnerUnTourNeuf(b, 'mage');
    b.getState().jouerLeGesteOffert('mage', 'spells/epees-sanguines');
    draineCascade(b.getState);
    expect(b.getState().battle!.acted).toBe(true);
    expect(agit()).toBe(true);
    finDuRound(b);
    donnerUnTourNeuf(b, 'mage');
    expect(agit()).toBe(false);
  });
  it('Flamme fascinante : attaquer l’hypnotisé le délivre (VDM 63 l.164)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9)], { entities: [prop('t', 'torche-plantee', 12)] });
    lancer(b, 'flamme-fascinante', { sur: ['e'], de: RATE });
    expect(stacks(lu(b, 'e'), 'sonne')).toBe(3);
    evenement(b, 'e', 'onAttacked', { victim: lu(b, 'mage') });
    expect(stacks(lu(b, 'e'), 'sonne')).toBe(0);
  });
  it('Flamme fascinante : l’attaque n’ôte que ses propres Sonné ; elle finit avec le dernier, un autre Sonné ne la retient pas (VDM 63 l.164)', () => {
    const hypnotise = () => {
      const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9), loin()], { entities: [prop('t', 'torche-plantee', 12)] });
      lancer(b, 'flamme-fascinante', { sur: ['e'], de: RATE });
      poserLEtat(lu(b, 'e'), 'sonne', 1, cat(b));
      return b;
    };
    const vu = (b: Banc) => [stacks(lu(b, 'e'), 'sonne'), isSpellActive('flamme-fascinante', 'mage', [lu(b, 'e')], [], cat(b))];
    const attaque = hypnotise();
    expect(vu(attaque)).toEqual([4, true]);
    evenement(attaque, 'e', 'onAttacked', { victim: lu(attaque, 'mage') });
    expect(vu(attaque)).toEqual([1, false]);
    const remis = hypnotise();
    retirerLesPions(lu(remis, 'e'), (p) => p.source?.id === 'flamme-fascinante' && p.rang > 1, [], cat(remis));
    evenement(remis, 'e', 'onRoundEnd');
    expect(vu(remis)).toEqual([2, true]);
    retirerLesPions(lu(remis, 'e'), (p) => p.source?.id === 'flamme-fascinante', [], cat(remis));
    evenement(remis, 'e', 'onRoundEnd');
    expect([vu(remis), lu(remis, 'e').activeEffects ?? []]).toEqual([[1, false], []]);
  });
  const fascine = (feu: string | undefined, plus: Partial<Combatant> = {}, facing: Record<string, Dir8> = {}) => {
    const b = ouvrir('4e', [mage(plus), pion('e', 'ennemis', 9)], feu ? { entities: [prop('f', feu, 12)] } : {});
    b.setState({ facing });
    const admis = refus(b, 'flamme-fascinante', 'e') === undefined;
    lancer(b, 'flamme-fascinante', { sur: ['e'], de: RATE });
    return [admis, stacks(lu(b, 'e'), 'sonne') > 0];
  };
  it('Flamme fascinante : qui regarde une torche, ou, par une option, un plus grand feu (VDM 63 l.164-166)', () => {
    expect([fascine('torche-plantee'), fascine('feu-camp'), fascine(undefined), fascine('torche-plantee', {}, { e: 'O' })]).toEqual([[true, true], [true, false], [false, false], [false, false]]);
    const torche = { ...itemFromTrappingById('torche', idsDeTest)!, equipped: true };
    expect(fascine(undefined, { items: [torche], weapons: [{ uid: torche.uid }] } as unknown as Partial<Combatant>)).toEqual([true, true]);
  });
  it('Flamme inextinguible : ni vent ni autre Sort n’éteint le feu qu’elle tient, qu’elle seule éteint ; échue, il redevient ordinaire (VDM 63 l.178-182)', () => {
    const b = ouvrir('4e', [mage(), loin()], { entities: [prop('camp', 'feu-camp', 7), prop('libre', 'feu-camp', 8), prop('grand', 'feu-camp', 9, { light: { radiusM: 20 } })] });
    const souffler = (x = 7) => applyOps(lu(b, 'mage'), [{ op: 'feuDuDecor', geste: 'eteindre' }], { catalogue: cat(b), idNeuf: b.getState().forgerUnId, auteurId: null, ...crochetDuFeu(b.getState, b.setState), casesDeZone: [{ x, y: 5 }, { x: x + 1, y: 5 }, { x: x + 2, y: 5 }] } as never);
    for (const d of ['camp', 'grand']) lancer(b, 'flamme-inextinguible', { decor: d, choix: 'entretenir' });
    souffler();
    expect(brulent(b, 'camp', 'libre', 'grand')).toEqual([true, false, false]);
    expect(sortsDissipables(b.getState())).toEqual([]);
    const relue = lireSave(exporterLaSauvegarde(snapshotSave({ ...b.getState(), battle: null, scene: sceneApresLeCombat(b.getState().scene!, b.getState().battle, b.getState().gameTime) }, '2026-12-26T00:00:00Z')), null, cat(b));
    if (typeof relue === 'string') throw new Error(relue);
    b.setState({ battle: null, mode: 'exploration', scene: chargerLaSave(relue, cat(b)).etat.scene! });
    souffler();
    expect(brulent(b, 'camp')).toEqual([true]);
    b.setState((s) => ({ gameTime: s.gameTime + 4 * 60 }));
    purgerLesZonesPosees(b.getState, b.setState);
    expect(brulent(b, 'camp')).toEqual([true]);
    souffler();
    expect(brulent(b, 'camp')).toEqual([false]);
  });
  it('Flamme inextinguible lancée pour éteindre vient à bout de celle qu’elle tenait (VDM 63 l.180)', () => {
    const b = ouvrir('4e', [mage(), loin()], { entities: [prop('camp', 'feu-camp', 7)] });
    for (const choix of ['entretenir', 'eteindre']) lancer(b, 'flamme-inextinguible', { decor: 'camp', choix });
    expect([brulent(b, 'camp'), zonesEnJeu(b.getState())]).toEqual([[false], []]);
  });
  it('Flamme inextinguible éteint un feu de camp, jamais plus grand (VDM 63 l.178)', () => {
    const b = ouvrir('4e', [mage(), loin()], { entities: [prop('camp', 'feu-camp', 7), prop('grand', 'feu-camp', 9, { light: { radiusM: 20 } })] });
    for (const d of ['camp', 'grand']) lancer(b, 'flamme-inextinguible', { decor: d, choix: 'eteindre' });
    expect(brulent(b, 'camp', 'grand')).toEqual([false, true]);
  });
});

/** Les modificateurs de DR que `c` tient au `sujet`. */
const dr = (b: Banc, id: string, sujet: object): number => [...drDesEffets(lu(b, id), sujet as never, cat(b)), ...drPassifs(lu(b, id), sujet as never, cat(b))].reduce((n, l) => n + l.dr, 0);
const refus = (b: Banc, id: string, sur = 'mage') => (refusDIncanter(b.getState(), lu(b, 'mage'), sort(b, id) as never) ?? castTargetBlock(b.getState, lu(b, 'mage'), sort(b, id) as never, lu(b, sur))?.refus)?.motif;
const auSite = (b: Banc, milieu: string): void => {
  const id = 'site', provenanceDesMilieux = { maison: 'fixture' };
  const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [{ id, label: id, milieux: [milieu], provenanceDesMilieux }], places: [{ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id } }], routes: [] } as never);
  b.setState({ worldMap, ...avecLaPosition(b.getState(), { lieu: lieuDeTest(id) }) });
};
const traits = (...ids: string[]) => ({ traits: ids.map((id) => ({ id })) }) as Partial<Combatant>;
const jouer = (b: Banc, id: string, ops: object[], auteur = 'mage') => applyOps(lu(b, id), ops as never, { catalogue: cat(b), idNeuf: b.getState().forgerUnId, caster: lu(b, auteur), auteurId: auteur } as never);
const deplacer = (b: Banc, id: string, x: number): void => b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === id ? { ...c, pos: { x, y: 5 } } : c)) } }));

describe('Aqshy, la forge, la fournaise et la tête', () => {
  it('La Forge de Tarnus : +1 DR au Métier du forgeron et de l’armurier, près de la forge seule (VDM 63 l.190)', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7), pion('hors', 'groupe', 15), loin()]);
    lancer(b, 'la-forge-de-tarnus');
    const metier = (id: string, spec: string) => skillDRBonus(lu(b, id), { id: 'metier', spec }, {}, cat(b));
    expect([metier('h', 'forgeron'), metier('h', 'armurier'), metier('h', 'cuisinier'), metier('hors', 'forgeron')]).toEqual([1, 1, 0, 0]);
  });
  it('Fournaise flétrissante : qui entre après le lancer reçoit le feu et le geste de se dévêtir, une fois, jusqu’à la fin du Sort (VDM 63 l.200-202)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), pion('tard', 'ennemis', 14)]);
    lancer(b, 'fournaise-fletrissante', { sur: ['e'], centre: { x: 5, y: 5 }, rayon: 4, dr: 4 });
    const gestes = () => gestesDesEffets(lu(b, 'tard')).map((g) => g.id);
    const vers = (x: number) => { const de = lu(b, 'tard').pos!; const path = [{ x, y: 5 }]; deplacer(b, 'tard', x); applyZoneCrossings(b.getState, b.setState, lu(b, 'tard'), de, path); draineCascade(b.getState, 40); };
    expect(gestes()).toEqual([]);
    vers(7);
    expect(gestes()).toEqual(['spells/fournaise-fletrissante']);
    expect(lu(b, 'tard').activeEffects!.map((e) => e.duration)).toEqual(lu(b, 'e').activeEffects!.map((e) => e.duration));
    const avant = perdues(b, 'tard');
    evenement(b, 'tard', 'onWoundLoss', { woundsDealt: 1, typesDesDegats: ['feu'] } as Partial<TriggerCtx>);
    expect([perdues(b, 'tard') - avant, stacks(lu(b, 'tard'), 'en-flammes')]).toEqual([4, 1]);
    lancerLeGesteOffert(b.getState, b.setState, lu(b, 'tard'), gestesDesEffets(lu(b, 'tard'))[0], undefined);
    draineCascade(b.getState, 40);
    expect(gestes()).toEqual([]);
    vers(14);
    vers(7);
    expect(gestes()).toEqual([]);
  });
  it('Fournaise flétrissante : l’ennemi s’Exténue à chaque Round, et le feu qui le blesse l’enflamme et le brûle du DR (VDM 63 l.202)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), pion('h', 'groupe', 6)]);
    lancer(b, 'fournaise-fletrissante', { sur: ['e'], centre: { x: 5, y: 5 }, rayon: 20, dr: 4 });
    const blesse = (type?: string) => evenement(b, 'e', 'onWoundLoss', { woundsDealt: 1, ...(type ? { typesDesDegats: [type] } : {}) } as Partial<TriggerCtx>);
    const duDomaine = stacks(lu(b, 'e'), 'en-flammes');
    blesse();
    expect([perdues(b, 'e'), stacks(lu(b, 'e'), 'en-flammes') - duDomaine]).toEqual([0, 0]);
    blesse('feu');
    expect([perdues(b, 'e'), stacks(lu(b, 'e'), 'en-flammes') - duDomaine]).toEqual([4, 1]);
    jouer(b, 'e', [{ op: 'removeCondition', id: { id: 'en-flammes' }, all: true }]);
    finDuRound(b);
    expect([stacks(lu(b, 'e'), 'extenue'), stacks(lu(b, 'h'), 'extenue')]).toEqual([1, 0]);
  });
  it('Goût du feu : la cruche devient alcool fort (VDM 63 l.217)', () => {
    const b = ouvrir('4e', [mage({ items: [{ ...itemFromTrappingById('biere-tonnelet', idsDeTest)!, uid: 'cruche' }] }), loin()]);
    lancer(b, 'gout-du-feu', { choix: 'alcool' });
    expect(lu(b, 'mage').items!.filter((i) => i.trappingId === 'alcool-rude-verre').reduce((n, i) => n + (i.qty ?? 1), 0)).toBe(10);
  });
  it('Tête enflammée : 4 Dégâts, 0 à qui esquive, le feu à tous en plus de celui du Domaine, et la Peur du lanceur à qui saigne (VDM 63 l.301)', () => {
    const sous = (de: number) => {
      const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9, { characteristics: { 'force-mentale': FM, endurance: 90 } as never })]);
      lancer(b, 'tete-enflammee', { sur: ['e'], de, dr: 6 });
      const e = lu(b, 'e');
      return [perdues(b, 'e'), stacks(e, 'en-flammes'), e.psychState?.map((p) => [p.type, p.indice, p.sourceId])];
    };
    expect([sous(RATE), sous(REUSSIT)]).toEqual([[4 + 6 + 4 - 9, 2, [['peur', 1, 'mage']]], [6 + 4 - 9, 2, [['peur', 1, 'mage']]]]);
    expect(sort(ouvrir('4e', [mage(), loin()]), 'tete-enflammee').target).toEqual({ kind: 'area', span: 'ligne-largeur', metres: 1 });
  });
});

describe('Ghur, le Domaine de la Bête', () => {
  it('Appeler une monture : le lanceur monte le sanglier de sa Langue (Magick) (VDM 69 l.19)', () => {
    const b = ouvrir('4e', [mage({ skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }] } as never), loin()]);
    lancer(b, 'appeler-une-monture');
    expect([invoques(b).map((c) => c.creatureId), testValue(lu(b, 'mage'), { skill: { id: 'chevaucher', spec: 'sanglier' } } as never, undefined, cat(b))]).toEqual([['sanglier'], 70]);
  });
  it('Malédiction d’Anraheir : −2 et −20 dans la zone, −1 et −10 à qui la quitte, et la monture s’enfuit (VDM 69 l.136)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 12, { movement: 4 } as never), pion('cheval', 'ennemis', 13, traits('dresse-monture')), pion('h', 'groupe', 11)]);
    const lus = (id: string) => [effectiveMovement(lu(b, id), cat(b)), effectiveChar(lu(b, id), 'capacite-de-combat', cat(b)), effectiveChar(lu(b, id), 'agilite', cat(b))];
    const avant = lus('e'), allie = lus('h');
    lancer(b, 'malediction-d-anraheir', { sur: ['e', 'cheval', 'h'], centre: { x: 12, y: 5 }, de: RATE });
    const ecart = () => lus('e').map((v, i) => v - avant[i]);
    expect([ecart(), lus('h')]).toEqual([[-2, -20, -20], allie]);
    expect([hasCondition(lu(b, 'cheval'), 'brise'), hasCondition(lu(b, 'e'), 'brise')]).toEqual([true, false]);
    deplacer(b, 'e', 20);
    expect(ecart()).toEqual([-1, -10, -10]);
  });
  it('Obstination du bœuf : ni Peur ni Terreur (VDM 69 l.148)', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7, { conditions: [{ id: 'brise', value: 3 }] as never }), loin()]);
    lancer(b, 'obstination-du-boeuf', { sur: ['h'], dr: 1 });
    const immunise = (p: string) => psychImmuneToFrom(lu(b, 'h'), { id: 'loin' } as never, p as never, cat(b));
    expect([stacks(lu(b, 'h'), 'brise'), immunise('peur'), immunise('terreur'), immunise('haine')]).toEqual([1, true, true, false]);
  });
  it('Pelage d’hiver : 10 de moins aux Tableaux des Critiques (VDM 69 l.168)', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    lancer(b, 'pelage-d-hiver');
    expect(severiteDuPorteur('ldb', lu(b, 'mage'), 0, cat(b))).toBe(-10);
  });
  it('Régiment monstrueux : +30 en Force et en Endurance, 100 au plus (VDM 69 l.180)', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7, { characteristics: { force: 85, endurance: 30, 'force-mentale': 30 } as never }), loin()]);
    lancer(b, 'regiment-monstrueux-de-merciw', { sur: ['h'] });
    expect(['force', 'endurance'].map((c) => effectiveChar(lu(b, 'h'), c as never, cat(b)))).toEqual([100, 60]);
  });
  it('Suivre le fumet : +20 à la Perception et au Pistage par l’odorat, et à la Seconde vue (VDM 69 l.196)', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    lancer(b, 'suivre-le-fumet');
    const bonus = (competence: string, contexte: object) => testStatePenaltyParts(lu(b, 'mage'), { id: competence }, contexte as never, cat(b)).reduce((n, l) => n + l.value, 0);
    expect([bonus('perception', { sense: 'odorat' }), bonus('pistage', { sense: 'odorat' }), bonus('perception', { sense: 'vue' }), bonus('perception', { contexte: 'secondeVue' })]).toEqual([20, 20, 0, 20]);
  });
  it.each([[RATE, true], [REUSSIT, false]] as const)('Transe ambrée, le Calme au dé %i : statue %s, que le premier coup ne blesse pas mais délivre (VDM 69 l.208)', (de, prise) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9), pion('h', 'groupe', 8)]);
    lancer(b, 'transe-ambree', { sur: ['e'], de });
    const coup = () => { jouer(b, 'e', [{ op: 'wounds', amount: 10, ignoreTB: true, ignoreAP: true }]); return perdues(b, 'e'); };
    expect([effectiveMovement(lu(b, 'e'), cat(b)) === 0, coup()]).toEqual([prise, prise ? 0 : 10]);
    if (!prise) return;
    evenement(b, 'e', 'onAttacked', { victim: lu(b, 'h') });
    expect([effectiveMovement(lu(b, 'e'), cat(b)) > 0, coup()]).toEqual([true, 10]);
  });
  it('Vaporisation de musc : +2 DR pour localiser la cible, un jour et un de plus par prise (VDM 69 l.251)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8)]);
    lancer(b, 'vaporisation-de-musc', { sur: ['e'], choix: 'asperger' });
    const lignes = (contexte?: string) => incomingTestLines(lu(b, 'e'), { skill: { id: 'perception' }, ...(contexte ? { contexte } : {}) } as never, undefined, cat(b));
    expect([JSON.stringify(lignes('localiser')).includes('2'), JSON.stringify(lignes()) === JSON.stringify(lignes('influence'))]).toEqual([true, true]);
    expect(sort(b, 'vaporisation-de-musc', 'asperger').surincantation![0].options).toMatchObject([{ dr: 2, chaque: true, ajoute: { duration: 1 } }]);
  });
  it('Vaporisation de musc : le territoire tient l’animal sauvage au prix d’un Calme, jamais le monstre ni l’animal domestique (VDM 69 l.252)', () => {
    const b = ouvrir('4e', [mage(), pion('loup', 'ennemis', 12, { groups: ['bete'] as never }), pion('monstre', 'ennemis', 12, { groups: ['bete', 'monstres'] as never }), pion('chien', 'ennemis', 12, { groups: ['bete', 'animaux-domestiques'] as never })]);
    lancer(b, 'vaporisation-de-musc', { choix: 'territoire' });
    const entre = (id: string) => reachable(b.getState().scene!, lu(b, id).pos!, 12, moveEnv(b.getState().scene, b.getState().battle!, lu(b, id), cat(b))).has('6,5');
    expect(zonesEnJeu(b.getState())).toHaveLength(1);
    expect(zonesEnJeu(b.getState())[0].barriere?.test).toMatchObject({ skill: { id: 'calme' }, difficulty: 'accessible' });
    expect(['monstre', 'chien'].map(entre)).toEqual([true, true]);
  });
  it('Ver frétillant : il tient sa proie, Force 50, invulnérable, et ne sait qu’Empêtrer ou dissoudre (VDM 69 l.266)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9)]);
    lancer(b, 'ver-fretillant', { sur: ['e'] });
    const [ver] = invoques(b);
    expect([effectiveChar(ver, 'force', cat(b)), ver.summon!.empoigne, stacks(lu(b, 'e'), 'empetre'), ver.grapplingWith]).toEqual([50, 'e', 1, ['e']]);
    jouer(b, ver.id, [{ op: 'wounds', amount: 50, ignoreTB: true, ignoreAP: true }], 'e');
    expect([ver.wounds.current === ver.wounds.max, entreeDe('traits', 'etreinte-gluante', cat(b))?.capabilities]).toEqual([true, { issuesDEmpoignade: ['empetrer', 'dissoudre'] }]);
  });
  it('Yeux de la meute : la cible voit par les yeux du lanceur et par les siens (VDM 69 l.295)', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6), loin()]);
    lancer(b, 'yeux-de-la-meute', { sur: ['h'] });
    expect(yeuxDe(b.getState(), lu(b, 'h'), cat(b)).map((c) => c.id).sort()).toEqual(['h', 'mage']);
  });
});

describe('Les Sorts d’Arcane des Fabriqués et des objets', () => {
  it('Argile fertile : tout soin double, à la bête des marais seule (VDM 11 l.27)', () => {
    const b = ouvrir('4e', [mage(), pion('bete', 'groupe', 7, { ...traits('fabrique', 'limicole'), wounds: { ...blessuresDeBase(60), current: 20 } }), pion('h', 'groupe', 6), loin()]);
    expect([refus(b, 'argile-fertile', 'h'), refus(b, 'argile-fertile', 'bete')]).toEqual(['conditionDeLancement', undefined]);
    lancer(b, 'argile-fertile', { sur: ['bete'] });
    jouer(b, 'bete', [{ op: 'heal', amount: 5 }]);
    expect(lu(b, 'bete').wounds.current).toBe(30);
  });
  it('Décrypter une malédiction dit le secret de l’objet visé (VDM 11 l.37)', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6, { items: [{ ...itemFromTrappingById('epee-de-retenue', idsDeTest)!, uid: 'epee', identified: false }] }), loin()], {}, false);
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [lu(b, 'h')], sort(b, 'decrypter-une-malediction'), jet(0), false, undefined, { objetsVises: { h: 'epee' } });
    lesDesA(REUSSIT, REUSSIT, () => draineCascade(b.getState, 40));
    expect(lu(b, 'h').items!.find((i) => i.uid === 'epee')!.identified).not.toBe(false);
  });
  it.each([['epee-de-retenue', true], ['corde', false]] as const)('Décrypter une malédiction n’expose à la Corruption que devant un objet maudit : %s, %s (VDM 11 l.37)', (id, expose) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6, { items: [{ ...itemFromTrappingById(id, idsDeTest)!, uid: 'objet' }] }), loin()]);
    lancer(b, 'decrypter-une-malediction', { sur: ['h'], de: 95 });
    expect(!!lu(b, 'mage').corruption || expositionsDues(b.getState()).length > 0).toBe(expose);
  });
});

describe('La Magie du marais de Mòna', () => {
  it('Brume mystique : qui s’y déplace sans Perception tombe, comme sous Miasme mystifiant (VDM 97 l.96)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9)]);
    lancer(b, 'brume-mystique-magie-du-marais', { sur: ['e'], centre: { x: 9, y: 5 } });
    expect(hasCondition(lu(b, 'e'), 'aveugle')).toBe(true);
    evenement(b, 'e', 'onDeplacement', {}, REUSSIT);
    expect(hasCondition(lu(b, 'e'), 'a-terre')).toBe(false);
    evenement(b, 'e', 'onDeplacement');
    expect(hasCondition(lu(b, 'e'), 'a-terre')).toBe(true);
  });
  it('De la boue jusqu’au bout ! ne se lance qu’au marais, qu’il étend en boue pour des années (VDM 97 l.104)', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    auSite(b, 'foret');
    const ailleurs = refus(b, 'de-la-boue-jusqu-au-bout');
    auSite(b, 'marais');
    expect([ailleurs, refus(b, 'de-la-boue-jusqu-au-bout')]).toEqual(['conditionDeLancement', undefined]);
    lancer(b, 'de-la-boue-jusqu-au-bout', { sur: [], centre: { x: 5, y: 5 }, rayon: 3 });
    expect(zonesEnJeu(b.getState())[0]).toMatchObject({ sol: { terrain: { id: 'boue' } } });
  });
  it('Empreint de bruine : le fimir ne s’Exténue pas ; −2 DR à la poudre et à la Frénésie (VDM 97 l.114)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9), pion('f', 'ennemis', 10, { groups: ['fimir'] as never })]);
    lancer(b, 'empreint-de-bruine', { sur: ['e', 'f'], de: RATE });
    expect(['e', 'f'].map((x) => stacks(lu(b, x), 'extenue'))).toEqual([1, 0]);
    expect([...['poudre-noire', 'ingenierie', 'arc'].map((spec) => skillDRBonus(lu(b, 'e'), { id: 'projectiles', spec }, {}, cat(b))), dr(b, 'e', { characteristic: 'force-mentale', contexte: 'frenesie' }), dr(b, 'e', { characteristic: 'force-mentale' })]).toEqual([-2, -2, 0, -2, 0]);
  });
  it.each([[RATE, 1], [REUSSIT, 0]] as const)('Piqûres de moustiques, la Résistance au dé %i : 2 Dégâts de Projectile par Round au sang chaud seul (VDM 97 l.124)', (de, etats) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9), pion('froid', 'ennemis', 10, traits('a-sang-froid')), pion('golem', 'ennemis', 8, traits('fabrique')), pion('plante', 'ennemis', 9, { groups: ['vegetal'] as never, pos: { x: 9, y: 6 } })]);
    lancer(b, 'piqures-de-moustiques', { sur: ['e', 'froid', 'golem', 'plante'], centre: { x: 9, y: 5 }, dr: 3 });
    expect(['aveugle', 'extenue'].map((x) => stacks(lu(b, 'e'), x))).toEqual([0, 0]);
    finDuRound(b, de);
    expect(['e', 'froid', 'golem', 'plante'].map((x) => perdues(b, x))).toEqual([2 + 3 + 4 - 3, 0, 0, 0]);
    expect(stacks(lu(b, 'e'), 'extenue')).toBe(etats);
  });
  it('Tourner en rond : −3 DR à l’Orientation au marais seul, sur qui ne regarde pas le lanceur (VDM 97 l.136)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8), pion('voit', 'ennemis', 9)]);
    b.setState({ facing: { e: 'E', voit: 'O' } } as never);
    expect([refus(b, 'tourner-en-rond', 'e'), refus(b, 'tourner-en-rond', 'voit')]).toEqual([undefined, 'conditionDeLancement']);
    lancer(b, 'tourner-en-rond', { sur: ['e'] });
    const orientation = (milieux?: string[]) => skillDRBonus(lu(b, 'e'), { id: 'orientation' }, milieux ? { milieux: () => milieux } : {}, cat(b));
    expect([orientation(), orientation(['foret']), orientation(['marais'])]).toEqual([0, 0, -3]);
  });
});

describe('ce que le livre borne', () => {
  it('Suivre le fumet : la mutation se sent chez la bête et la plante, pas chez l’homme, ni chez qui n’en a pas (VDM 69 l.196)', () => {
    const mutations = [{ id: 'jambes-animales', kind: 'physique' }] as never, bete = { groups: ['bete'] as never };
    const b = ouvrir('4e', [mage(), pion('loup', 'ennemis', 8, { ...bete, mutations }), pion('plante', 'ennemis', 9, { groups: ['vegetal'] as never, mutations }), pion('homme', 'ennemis', 10, { groups: ['humain'] as never, mutations }), pion('sain', 'ennemis', 11, bete)]);
    lancer(b, 'suivre-le-fumet');
    expect(presencesRevelees(b.getState()).map((p) => p.id).sort()).toEqual(['loup', 'plante']);
  });
  it('Sang bouillant : le mort de ce Sort explose à 2 mètres, pas au-delà ; un mort d’autre chose, non (VDM 63 l.267)', () => {
    const explose = (parLeSort: boolean) => {
      const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6, { wounds: blessuresDeBase(60, 1) }), pion('pres', 'ennemis', 8), pion('hors', 'ennemis', 9), loin()]);
      lancer(b, 'sang-bouillant', { sur: ['e'], de: RATE });
      expect(stacks(lu(b, 'e'), 'aveugle')).toBe(2);
      if (parLeSort) lesDesA(100, 100, () => ouvrirLeTour(b, 'e', 100)); else jouer(b, 'e', [{ op: 'kill' }]);
      expect(!!lu(b, 'e').dead).toBe(true);
      constaterLesMisesHorsDeCombat(b.getState, b.setState);
      draineCascade(b.getState, 40);
      return ['pres', 'hors'].map((x) => perdues(b, x) > 0);
    };
    expect([explose(true), explose(false)]).toEqual([[true, false], [false, false]]);
  });
  it('Bourbier d’abattement : le Calme Accessible à chaque fin de Round épuise qui y tient, et le Sort finit avec ses États Empêtré (VDM 97 l.86)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9), loin()]);
    lancer(b, 'bourbier-d-abattement', { sur: ['e'], option: 2, dr: 2 });
    expect(stacks(lu(b, 'e'), 'empetre')).toBe(2);
    finDuRound(b, 60); // Calme 40 + 20
    expect(stacks(lu(b, 'e'), 'extenue')).toBe(0);
    finDuRound(b, 61);
    const tenu = () => [stacks(lu(b, 'e'), 'extenue'), (lu(b, 'e').activeEffects ?? []).filter((e) => e.sourceSpellId === 'bourbier-d-abattement').length > 0];
    expect(tenu()).toEqual([1, true]);
    jouer(b, 'e', [{ op: 'removeCondition', id: { id: 'empetre' }, all: true }]);
    finDuRound(b, 61);
    expect(tenu()[1]).toBe(false);
  });
});

describe('Incantateur hasardeux (VDM 96 l.75-95)', () => {
  const scribe = () => pion('scribe', 'ennemis', 9, { traits: [{ id: 'incantateur-hasardeux' }] } as Partial<Combatant>);
  const domaines = (b: Banc) => (lu(b, 'scribe').traits ?? []).flatMap((t) => (t.id === 'lanceur-de-sorts' ? [t.arg] : []));
  const sortsDe = (b: Banc) => sortsConnus(lu(b, 'scribe'), cat(b)).map((id) => entreeDe('spells', id, cat(b))!);
  const attaquer = (b: Banc, de: number) => evenement(b, 'scribe', 'onAttacked', { victim: lu(b, 'mage') }, de);

  it('ne connaît aucun Sort tant que nul ne l’attaque, puis ceux du type tiré', () => {
    const b = ouvrir('4e', [mage(), scribe()]);
    finDuRound(b);
    expect([domaines(b), sortsDe(b)]).toEqual([[], []]);
    attaquer(b, 23);
    expect(domaines(b)).toEqual(['feu']);
    expect(sortsDe(b).length).toBeGreaterThan(0);
    expect(sortsDe(b).filter((s) => s.domain?.id !== 'feu' && !entreeDe('domains', 'feu', cat(b))!.extraSpells?.includes(s.id)).map((s) => s.id)).toEqual([]);
  });
  it('tire une fois par Round, et le type tiré au suivant prend la place du premier', () => {
    const b = ouvrir('4e', [mage(), scribe()]);
    attaquer(b, 23);
    attaquer(b, 75);
    expect(domaines(b)).toEqual(['feu']);
    finDuRound(b);
    attaquer(b, 75);
    expect(domaines(b)).toEqual(['slaanesh']);
  });
  it('perd le type tiré à la fin de son prochain Tour', () => {
    const b = ouvrir('4e', [mage(), scribe()]);
    attaquer(b, 23);
    ouvrirLeTour(b, 'scribe');
    expect(domaines(b)).toEqual(['feu']);
    ouvrirLeTourSuivant(b, 'scribe', 'mage');
    expect(domaines(b)).toEqual([]);
  });
  it.each([[3, (s: EntreeDuDataset<'spells'>) => s.famille === 'mineure'], [8, (s: EntreeDuDataset<'spells'>) => s.famille === 'arcane' && s.commun === true]] as const)('un %i ouvre toute une liste hors des Domaines', (de, admis) => {
    const b = ouvrir('4e', [mage(), scribe()]);
    attaquer(b, de);
    expect(sortsDe(b).length).toBeGreaterThan(5);
    expect(sortsDe(b).filter((s) => !admis(s)).map((s) => s.id)).toEqual([]);
  });
});

describe('L’Épée ardente de Rhuin (LDB 48 l.272 ; VDM 63 l.137 ; CRB 071 l.195)', () => {
  const armee = (id: string): Combatant => {
    const c = mage({ items: [{ ...itemFromTrappingById(id, idsDeTest)!, equipped: true }] });
    recomputeLoadout(c, cat4);
    return c;
  };
  const enchantee = (b: Banc) => lu(b, 'mage').weapons.filter((w) => w.qualities.some((q) => q.id === 'magique')).map((w) => ({ damage: w.damage, qualites: w.qualities.map((q) => q.id) }));
  it.each([['4e', 'percutante'], ['5e', 'devastatrice']] as const)('l’épée tenue frappe à Dégâts 6, magique, le temps du Sort (%s, %s)', (c, qualite) => {
    const b = ouvrir(c, [armee('epee'), loin()]);
    lancer(b, 'l-epee-ardente-de-rhuin');
    expect(enchantee(b)).toEqual([{ damage: { plusBF: true, flat: 6 }, qualites: expect.arrayContaining(['magique', qualite]) }]);
    for (let round = 0; round < FM / 10; round++) finDuRound(b);
    expect(enchantee(b)).toEqual([]);
  });
  it('sans épée en main, il n’enchante rien', () => {
    const b = ouvrir('4e', [armee('hache-naine'), loin()]);
    lancer(b, 'l-epee-ardente-de-rhuin');
    expect(enchantee(b)).toEqual([]);
  });
});
