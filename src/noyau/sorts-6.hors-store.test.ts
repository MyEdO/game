/**
 * LES MIRACLES DU LIVRE DE BASE, joués au cœur 4 et au cœur 5 : chacun fait ce que son livre annonce. LDB 42 ; LDB 43 ; LDB 51 l.33 ;
 * CRB 067
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { castCommitZone } from './combat/lancement';
import { applyAttackResult } from './combat/toucheDuCoup';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { combatConditionCtx } from './combat/flowEval';
import { avecLaPosition } from './compagnies';
import { faitsDuLieu } from './faitsDuLieu';
import { moveEnv, occupied } from './monde/combatGeometry';
import { type Scene } from './monde/scene';
import { discTiles } from './monde/zones';
import { ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { reachable } from './monde/path';
import { presencesRevelees } from './revelation';
import { ventSurLaCoque } from './conseilDeBord';
import { shipManeuverParams } from './shipManeuver';
import { fireTriggers, jouerLAgression } from './declenchement';
import { emettreLeDeplacement } from './combatPlacement';
import { isWeatherWarded } from '../engine/exposure';
import { yeuxDe } from './visionState';
import { carteEcrite } from './worldMap';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { composeAttack } from '../engine/modificateursDAttaque';
import { compositionDuCoupDansLeDos } from '../engine/combat';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition, removeActiveEffects } from '../engine/conditions';
import { issuesDuTest } from '../engine/porteeDUnTest';
import { stacks } from '../engine/pionsDEtat';
import { evalCondition } from '../engine/conditionsDuFlux';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { incomingDamageNullified } from '../engine/mitigation';
import { navalTestTypeDR } from '../engine/navalTraits';
import { apercoit } from '../engine/perception';
import { applyOps } from '../engine/ops';
import { testValue } from '../engine/skills';
import { actorStatus } from '../engine/social';
import { tempsSuspendu } from '../engine/suspension';
import { careerTalentAdditions } from '../engine/talentEffects';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { texteAuJournal } from '../hote/journal';
import { PASSE } from './laissezPasser.testkit';
import { incantationPosee } from './incantation.testkit';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

type Coeur = '4e' | '5e';
const COEURS: Coeur[] = ['4e', '5e'];
const FM = 40;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const INVOCATION = [{ talentId: 'invocation', times: 1 }] as never;
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemis', 29);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, { talents: INVOCATION, ...plus });
const objet = (id: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id });

/** Une scène où `id` tient un dialogue d'une réplique, un mensonge si `ment`. */
const quiParle = (id: string, ment: boolean) => ({
  entities: [{ id, kind: 'personnage', label: id, creature: { id: 'humain' }, pos: { x: 9, y: 5 }, dialogueId: { id: 'd' } }],
  dialogues: [{ id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', text: 'Texte.', speaker: { nom: id }, choices: [], ...(ment ? { mensonge: true } : {}) }] }],
}) as unknown as Partial<Scene>;
function ouvrir(coeur: Coeur, tous: Combatant[], scene: Partial<Scene> = {}, enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  for (const c of tous) if (c.items?.length) recomputeLoadout(c, catalogue);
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
interface Lancer { sur?: string[]; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; option?: number; objet?: string; cap?: string; prises?: string[] }
/** `mage` lance `id`, réussi à `dr` DR, ses options `prises`, et joue ses étapes. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix, centre, rayon = 2, dr = 0, option, objet: uid, cap, prises = [] }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix, directionDePoussee: cap, optionsDeSurincantation: prises.map((o) => `spells:${id}:${o}`) } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const cibles = sur.map((x) => lu(b, x));
  applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, jet(dr), false, undefined, {
    ...(option ? { drDOption: option } : {}),
    ...(uid ? { objetsVises: { [cibles[0].id]: uid } } : {}),
    ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}),
  });
  draineCascade(b.getState, 200, undefined, (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
}
const dites = (b: Banc): string => {
  const s = b.getState();
  return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []).join('\n');
};
/** Le Round finit et le suivant s'ouvre, les dés de Test posés à `de`. */
const finDuRound = (b: Banc, de?: number, choix?: string): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
/** Le geste que `id` offre au mage, son Test au dé `de`. */
function jouerLeGeste(b: Banc, id: string, cible?: string, de = 1): void {
  if (b.getState().battle) donnerUnTourNeuf(b, 'mage');
  b.getState().jouerLeGesteOffert('mage', `spells/${id}`, cible);
  draineCascade(b.getState, 20, (e) => (e.target != null ? de : undefined));
}
/** Le tour de `id` s'ouvre après celui de l'actif d'avant lui, les dés de Test posés à `de`. */
function ouvrirLeTour(b: Banc, id: string, de = 99, choix?: string): void {
  ouvrirLeTourSuivant(b, 'mage', id);
  draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
}
const sort = (b: Banc, id: string) => effectiveSpellOf({ spellId: id } as never, lu(b, 'mage'), cat(b))!;
const refus = (b: Banc, id: string, sur = 'mage') => (refusDIncanter(b.getState(), lu(b, 'mage'), sort(b, id) as never) ?? castTargetBlock(b.getState, lu(b, 'mage'), sort(b, id) as never, lu(b, sur))?.refus)?.motif;
/** Le groupe se tient en un lieu dont la région est de `milieu`. */
const auSite = (b: Banc, milieu: string): void => {
  const id = 'site', provenanceDesMilieux = { maison: 'fixture' };
  const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [{ id, label: id, milieux: [milieu], provenanceDesMilieux }], places: [{ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id } }], routes: [] } as never);
  b.setState({ worldMap, ...avecLaPosition(b.getState(), { lieu: lieuDeTest(id) }) });
};
const traits = (...ids: string[]) => ({ traits: ids.map((id) => ({ id })) }) as Partial<Combatant>;
const effetsDe = (c: Combatant, id: string) => (c.activeEffects ?? []).filter((e) => e.sourceSpellId === id);
const echoir = (b: Banc, id: string, sortId: string): void => {
  const c = lu(b, id);
  jouerLesFinsDEffet(b.getState, b.setState, c, removeActiveEffects(c, (e) => e.sourceSpellId === sortId, [], cat(b)));
  draineCascade(b.getState, 40);
};

describe('Slaanesh', () => {
  it('Consentement abaisse l’Initiative à 10, jamais ne la remonte, fait errer et prend l’Action sur un Calme raté (4e)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 12), pion('lent', 'ennemis', 20, { characteristics: { initiative: 6 } as never })]);
    lancer(b, 'consentement', { sur: ['e'] });
    lancer(b, 'consentement', { sur: ['lent'] });
    expect(['e', 'lent'].map((x) => effectiveChar(lu(b, x), 'initiative', cat(b)))).toEqual([10, 6]);
  });
  it.each([[99, true], [1, false]] as const)('Consentement, le Calme au dé %i : Action perdue %s, déplacement au hasard', (de, perdue) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 12), loin()]);
    lancer(b, 'consentement', { sur: ['h'] });
    ouvrirLeTour(b, 'h', de);
    expect([b.getState().battle!.acted, lu(b, 'h').pos!.x === 12 && lu(b, 'h').pos!.y === 5]).toEqual([perdue, false]);
  });
});

describe('Manann', () => {
  const coque = (id = 'cogue') => combattantDeTest({ id: 'nef', label: 'nef', camp: 'ennemis', bodyShape: 'vehicule', creatureId: id, pos: { x: 9, y: 5 }, conditions: [], weapons: [] });
  it('Encalminé arrête le voilier, et ne vise ni un corps ni une coque sans voiles', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8), coque()]);
    expect([refus(b, 'encalmine', 'e'), refus(b, 'encalmine', 'nef')]).toEqual(['conditionDeLancement', undefined]);
    lancer(b, 'encalmine', { sur: ['nef'] });
    expect(shipManeuverParams(lu(b, 'nef'), 'maritime', cat(b), undefined, ventSurLaCoque(b.getState(), lu(b, 'nef'))).propulsionBloquee).toBe(true);
  });
  it('Vents favorables ôte tout vent contraire et donne +1 DR à la manœuvre', () => {
    const b = ouvrir('4e', [mage(), coque()]);
    const avant = navalTestTypeDR(lu(b, 'nef'), 'manoeuvre', cat(b));
    lancer(b, 'vents-favorables', { sur: ['nef'] });
    expect([ventSurLaCoque(b.getState(), lu(b, 'nef')), navalTestTypeDR(lu(b, 'nef'), 'manoeuvre', cat(b)) - avant]).toEqual([{ pctSail: 0, pctOther: 0 }, 1]);
  });
  it.each([['mer', 0, 2], ['mer', 4, 4], ['lac', 0, 1], ['riviere', 2, 2]] as const)('Générosité de Manann, en %s, %i DR en options : %i rations', (milieu, option, n) => {
    const b = ouvrir('4e', [mage()], {}, false);
    auSite(b, milieu);
    expect(refus(b, 'generosite-de-manann')).toBeUndefined();
    lancer(b, 'generosite-de-manann', { option });
    expect(lu(b, 'mage').items!.filter((i) => i.trappingId === 'ration').reduce((s, i) => s + (i.qty ?? 1), 0)).toBe(n);
  });
  it('Générosité de Manann se refuse loin de l’eau', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    auSite(b, 'colline');
    expect(refus(b, 'generosite-de-manann')).toBe('conditionDeLancement');
  });
  it('Marcher sur les eaux ouvre l’eau à qui l’invoque', () => {
    const vide = emptyScene('gue', 30, 11);
    const b = ouvrir('4e', [mage(), loin()], { layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map((t, i) => (i % 30 >= 7 && i % 30 <= 16 ? 'eau' : t)) }] } as never);
    const passe = () => reachable(b.getState().scene!, lu(b, 'mage').pos!, 20, moveEnv(b.getState().scene, b.getState().battle!, lu(b, 'mage'), cat(b))).has('17,5');
    expect(passe()).toBe(false);
    lancer(b, 'marcher-sur-les-eaux');
    expect(passe()).toBe(true);
  });
  it.each([['bouger', 99, true, true], ['bouger', 1, false, false], ['rester', 99, false, true]] as const)('Mer déchaînée, « %s » au dé %i : À Terre %s, Mouvement perdu %s', (choix, de, tombe, perdu) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 12), loin()]);
    lancer(b, 'mer-dechainee', { sur: ['h'] });
    finDuRound(b, de, choix);
    ouvrirLeTour(b, 'h', de);
    const s = b.getState().battle!;
    expect([hasCondition(lu(b, 'h'), 'a-terre'), s.movementUsed > 0]).toEqual([tombe, perdu]);
  });
});

describe('Morr', () => {
  it('Condamné dit la Destinée et l’ouvre à la Carrière, une seule fois par Personnage', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6)], {}, false);
    lancer(b, 'condamne', { sur: ['h'] });
    expect(careerTalentAdditions(lu(b, 'h'), cat(b))).toEqual([{ id: 'destinee' }]);
    expect(dites(b)).toMatch(/destin/i);
    expect(refus(b, 'condamne', 'h')).toBeDefined();
  });
  const mourant = () => pion('h', 'groupe', 6, { wounds: blessuresDeBase(12, 0) });
  it.each(COEURS)('Main de Morr garde le mourant hors du temps ; une guérison y met fin (%s)', (c) => {
    const b = ouvrir(c, [mage(), mourant(), pion('sain', 'groupe', 7), pion('e', 'ennemis', 6, { wounds: blessuresDeBase(12, 0) })]);
    expect(['h', 'sain', 'e'].map((x) => refus(b, 'main-de-morr', x))).toEqual([undefined, 'conditionDeLancement', 'conditionDeLancement']);
    lancer(b, 'main-de-morr', { sur: ['h'] });
    expect([hasCondition(lu(b, 'h'), 'inconscient'), tempsSuspendu(lu(b, 'h'))]).toEqual([true, true]);
    poserLesBlessures(lu(b, 'h'), { ...lu(b, 'h').wounds, current: 3 });
    finDuRound(b);
    expect([hasCondition(lu(b, 'h'), 'inconscient'), tempsSuspendu(lu(b, 'h'))]).toEqual([false, false]);
  });
  it.each([['4e', true], ['4e', false], ['5e', true], ['5e', false]] as const)('Main de Morr : les rites laissent passer l’âme, et consacrent le corps (%s, en combat %s)', (c, enCombat) => {
    const b = ouvrir(c, [mage(), mourant(), pion('x', 'groupe', 9), ...(enCombat ? [loin()] : [])], {}, enCombat);
    lancer(b, 'main-de-morr', { sur: ['h'] });
    jouerLeGeste(b, 'main-de-morr', 'h');
    expect([!!lu(b, 'h').dead, lu(b, 'h').corpsConsacre, !!lu(b, 'x').dead, !!lu(b, 'mage').dead]).toEqual([true, ['necromancie'], false, false]);
  });
  it('Seuil du Portail : 8 mètres, fermés au mort-vivant Fabriqué, tenus à un Test par les autres morts-vivants, ouverts aux vivants', () => {
    const b = ouvrir('4e', [mage(), pion('mv', 'ennemis', 14, traits('mort-vivant')), pion('fab', 'ennemis', 15, traits('mort-vivant', 'fabrique')), pion('v', 'ennemis', 16)]);
    b.setState({ battle: { ...b.getState().battle!, action: 'incantation', selectedSpellId: 'seuil-du-portail' }, ...incantationPosee({ casterId: 'mage', targetId: 'mage', spellId: 'seuil-du-portail', missile: false, result: jet(0), zone: { center: null, placing: true } } as never) });
    castCommitZone(b.getState, b.setState, { x: 6, y: 5 });
    const zones = b.getState().battle!.zones!;
    expect(zones.map((z) => z.tiles.length)).toEqual([8, 8]);
    const [{ x, y }] = zones[0].tiles;
    const ferme = (id: string) => occupied(b.getState().scene, b.getState().battle!, lu(b, id), cat(b)).has(`${x},${y}`);
    expect(['fab', 'mv', 'v'].map(ferme)).toEqual([true, false, false]);
    expect(zones[1].barriere!.test).toMatchObject({ characteristic: 'force-mentale', difficulty: 'intermediaire' });
  });
});

describe('les serviteurs divins', () => {
  it.each([['oeil-de-l-aigle', 'aigle-spectral'], ['yeux-de-chat', 'chats-domestiques']])('%s : le lanceur voit par lui seul, ses Talents des sens éteints, le temps du Miracle', (id, creature) => {
    const b = ouvrir('4e', [mage({ talents: [{ talentId: 'vision-nocturne', times: 1 }] as never }), pion('e', 'ennemis', 20)]);
    lancer(b, id);
    const envoye = b.getState().battle!.combatants.find((c) => c.summon?.spellId === id)!;
    expect([envoye.creatureId, yeuxDe(b.getState(), lu(b, 'mage'), cat(b)).map((c) => c.id)]).toEqual([creature, [envoye.id]]);
    expect([false, true].map((magique) => incomingDamageNullified(envoye, { types: [], magique, provenance: 'melee', attaquant: lu(b, 'e') }, cat(b)))).toEqual([true, true]);
    for (let i = 0; i < 5; i++) finDuRound(b);
    expect(yeuxDe(b.getState(), lu(b, 'mage'), cat(b)).map((c) => c.id)).toEqual(['mage']);
  });
  it.each(['oeil-de-l-aigle', 'yeux-de-chat'])('%s : ni un Sort ni une arme magique ne blessent la créature (LDB 42 l.155, l.223)', (id) => {
    /** Un témoin, puis la créature envoyée, perdent-ils des Blessures à `coup`, chacun d'un combat neuf ? */
    const perdent = (coup: (b: Banc, cible: string) => void): boolean[] => [false, true].map((creature) => {
      const b = ouvrir('4e', [mage(), pion('t', 'groupe', 7), pion('e', 'ennemis', 8, { weapons: [{ ...armeDeTest('epee'), qualities: [{ id: 'magique' }] }] }), pion('loin', 'ennemis', 29)]);
      lancer(b, id);
      const cible = creature ? b.getState().battle!.combatants.find((c) => c.summon?.spellId === id)!.id : 't';
      const avant = lu(b, cible).wounds.current;
      coup(b, cible);
      return lu(b, cible).wounds.current < avant;
    });
    const frapper = (b: Banc, cible: string) => {
      const [e, vise] = [lu(b, 'e'), lu(b, cible)], [arme] = e.weapons;
      const coup = rederivePassiveAttack(e, vise, arme, evaluateTest(1, cibleDuTest(70)), 'melee', { catalogue: cat(b) }, undefined, false, composeAttack(compositionDuCoupDansLeDos(e, vise, arme, cat(b)), cat(b)));
      applyAttackResult(b.getState, b.setState, e, vise, arme, coup, { suite: { passe: PASSE } });
      draineCascade(b.getState, 20);
    };
    expect([perdent(frapper), perdent((b, cible) => lancer(b, 'lame-de-fond', { sur: [cible], dr: 6 }))]).toEqual([[true, false], [true, false]]);
  });
  it('l’aigle spectral n’a pas de quoi frapper', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 20)]);
    lancer(b, 'oeil-de-l-aigle');
    expect(b.getState().battle!.combatants.find((c) => c.summon)!.weapons.filter((w) => w.natural)).toEqual([]);
  });
});

describe('Myrmidia et Ranald', () => {
  it('Soleil flamboyant n’aveugle que les non-Myrmidiens qui regardent le lanceur, +1 par +2 DR', () => {
    const b = ouvrir('4e', [mage(), pion('face', 'ennemis', 10), pion('dos', 'ennemis', 11), pion('fidele', 'groupe', 12, { groups: ['myrmidien'] as never })]);
    b.setState({ facing: { face: 'O', dos: 'E', fidele: 'O' } });
    const cible = sort(b, 'soleil-flamboyant').target as unknown as { affects: never };
    const lieu = faitsDuLieu(b.getState);
    const touches = ['face', 'dos', 'fidele'].filter((x) => evalCondition(cible.affects, combatConditionCtx(lu(b, x), { label: '', caster: lu(b, 'mage'), now: 0, catalogue: cat(b) }, lieu), cat(b)));
    expect(touches).toEqual(['face']);
    lancer(b, 'soleil-flamboyant', { sur: touches, option: 2 });
    expect(stacks(lu(b, 'face'), 'aveugle')).toBe(2);
  });
  it('Que la chance persiste donne sa Chance, se refuse ensuite, et se rouvre une fois la Chance à 0', () => {
    const b = ouvrir('4e', [mage({ fortune: 1 }), pion('e', 'ennemis', 20)]);
    lancer(b, 'que-la-chance-persiste', { option: 2 });
    expect([lu(b, 'mage').fortune, refus(b, 'que-la-chance-persiste')]).toEqual([3, 'sortDejaActif']);
    finDuRound(b);
    expect(refus(b, 'que-la-chance-persiste')).toBe('sortDejaActif');
    lu(b, 'mage').fortune = 0;
    finDuRound(b);
    lu(b, 'mage').fortune = 2;
    expect(refus(b, 'que-la-chance-persiste')).toBeUndefined();
  });
  it.each(['onOwnTestPassed', 'onOwnTestFailed'] as const)('Que la chance persiste se rouvre au Test qui dépense la dernière Chance, sans attendre le Round (%s)', (issue) => {
    const b = ouvrir('4e', [mage({ fortune: 1 }), pion('e', 'ennemis', 20)]);
    lancer(b, 'que-la-chance-persiste');
    const teste = (fortune: number) => { lu(b, 'mage').fortune = fortune; fireTriggers(b.getState, lu(b, 'mage'), issue, { set: b.setState }); lu(b, 'mage').fortune = 2; return refus(b, 'que-la-chance-persiste'); };
    expect([teste(1), teste(0)]).toEqual(['sortDejaActif', undefined]);
  });
  it.each(COEURS)('Riche, pauvre, mendiant, voleur : la tenue change le Statut montré (%s)', (c) => {
    const vu = (choix: string) => { const b = ouvrir(c, [mage({ career: 'agitateur', careerLevel: 1 })], {}, false); lancer(b, 'riche-pauvre-mendiant-voleur', { choix }); return actorStatus(lu(b, 'mage'), cat(b)); };
    expect(vu('tenue-riche')).toMatchObject({ tier: 'or', standing: 1 });
    expect(vu('tenue-pauvre')).not.toEqual(vu('bourse-vide'));
  });
  it.each(['onAttackResolved', 'onCastResolved'] as const)('Vous ne m’avez pas vu : la cible n’est plus prise pour un adversaire, jusqu’à ce qu’elle agisse (%s)', (trigger) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6), pion('e', 'ennemis', 12)]);
    const vise = () => apercoit(lu(b, 'e'), lu(b, 'h'), cat(b), 'adversaire');
    lancer(b, 'vous-ne-m-avez-pas-vu-n-est-ce-pas', { sur: ['h'] });
    expect(vise()).toBe(false);
    fireTriggers(b.getState, lu(b, 'h'), trigger, { set: b.setState });
    expect(vise()).toBe(true);
  });
});

describe('Rhya', () => {
  it.each(['abri-de-rhya', 'enfants-de-rhya', 'comete-a-deux-queues'])('%s se refuse sous un toit', (id) => {
    const b = (ambiance: string, milieu = 'foret') => { const x = ouvrir('4e', [mage(), pion('e', 'ennemis', 8)], { ambiance } as never); auSite(x, milieu); return x; };
    const motif = (x: Banc) => refusDIncanter(x.getState(), lu(x, 'mage'), sort(x, id) as never)?.motif;
    expect([motif(b('exterieur')), motif(b('interieur'))]).toEqual([undefined, 'conditionDeLancement']);
    if (id !== 'comete-a-deux-queues') expect(motif(b('exterieur', 'ville'))).toBe('conditionDeLancement');
  });
  it('Enfants de Rhya révèle les créatures conscientes à (Sociabilité) mètres, autant de plus par +2 DR, pas la bête (LDB 43 l.28)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 25), pion('loup', 'ennemis', 9, traits('bestial'))], { ambiance: 'exterieur' });
    lancer(b, 'enfants-de-rhya');
    expect(presencesRevelees(b.getState()).map((p) => p.id)).toEqual(['e']);
    lu(b, 'mage').activeEffects = [];
    lu(b, 'mage').characteristics.sociabilite = 10;
    lancer(b, 'enfants-de-rhya', { prises: ['zone'], dr: 2 });
    expect(presencesRevelees(b.getState()).map((p) => p.id), '20 mètres, et l’être à 20').toEqual(['e']);
    lu(b, 'mage').activeEffects = [];
    lancer(b, 'enfants-de-rhya');
    expect(presencesRevelees(b.getState())).toEqual([]);
  });
  it.each([[0, 0, 0], [1, 0, 10], [2, 1, 0]])('Secours de Rhya sur %i États : il en reste %i, et +%i à tous les Tests', (pions, reste, bonus) => {
    const etats = (n: number) => ouvrir('4e', [mage(), pion('h', 'groupe', 6, { conditions: n ? [{ id: 'assourdi', value: n }] as never : [] })]);
    const b = etats(pions);
    const calme = (de = b) => testValue(lu(de, 'h'), { skill: { id: 'calme' } } as never, undefined, cat(de));
    const nu = calme(etats(0));
    lancer(b, 'secours-de-rhya', { sur: ['h'] });
    expect([stacks(lu(b, 'h'), 'assourdi'), calme() - nu]).toEqual([reste, bonus]);
  });
  it.each([['4e', 'oui', 1], ['4e', 'non', 0], ['5e', 'oui', 1]] as const)('Union de Rhya : le couple qui dit « %s » conçoit (%s) : %i enfant', (c, reponse, n) => {
    const parent = (id: string, sex: string) => pion(id, 'groupe', 6, { species: 'humains-reiklander', appearance: { sex } } as never);
    const b = ouvrir(c, [mage(), parent('p', 'M'), parent('m', 'F')], {}, false);
    lancer(b, 'union-de-rhya', { sur: ['p', 'm'], choix: reponse });
    expect(['p', 'm'].map((x) => lu(b, x).enfants?.length ?? 0)).toEqual([n, n]);
  });
});

describe('Shallya', () => {
  it.each([['groupe'], ['ennemis']] as const)('Baume pour un esprit blessé endort %s à la fin du Miracle, et ce qui le dérange l’éveille', (camp) => {
    const b = ouvrir('4e', [mage(), pion('c', camp, 6, { characteristics: { 'force-mentale': -200 } as never })]);
    lancer(b, 'baume-pour-un-esprit-blesse', { sur: ['c'] });
    expect(hasCondition(lu(b, 'c'), 'inconscient')).toBe(false);
    echoir(b, 'c', 'baume-pour-un-esprit-blesse');
    expect(hasCondition(lu(b, 'c'), 'inconscient')).toBe(true);
    fireTriggers(b.getState, lu(b, 'c'), 'onStartled', { set: b.setState });
    expect([hasCondition(lu(b, 'c'), 'inconscient'), effetsDe(lu(b, 'c'), 'baume-pour-un-esprit-blesse')]).toEqual([false, []]);
  });
  it('Baume : l’adversaire qui réussit son Calme ne s’endort pas', () => {
    const b = ouvrir('4e', [mage(), pion('c', 'ennemis', 6, { characteristics: { 'force-mentale': 200 } as never })]);
    lancer(b, 'baume-pour-un-esprit-blesse', { sur: ['c'] });
    echoir(b, 'c', 'baume-pour-un-esprit-blesse');
    expect(hasCondition(lu(b, 'c'), 'inconscient')).toBe(false);
  });
  it('Innocence immaculée ne vise qu’une Corruption de moins d’une heure', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6, { corruption: 3 } as never)], {}, false);
    const il_y_a = (minutes?: number) => { lu(b, 'h').derniereCorruption = minutes === undefined ? undefined : 720 - minutes; return refus(b, 'innocence-immaculee', 'h'); };
    expect([il_y_a(), il_y_a(61), il_y_a(60)]).toEqual(['conditionDeLancement', 'conditionDeLancement', undefined]);
    lancer(b, 'innocence-immaculee', { sur: ['h'], option: 2 });
    expect(lu(b, 'h').corruption).toBe(1);
  });
  it.each([[true, true], [false, false]])('Innocence immaculée, Maladresse %s : Corruption au lanceur et à la cible %s', (isFumble, gagnee) => {
    const b = ouvrir('4e', [mage({ corruption: 0 } as never), pion('h', 'groupe', 6, { corruption: 1 } as never)]);
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [lu(b, 'h')], sort(b, 'innocence-immaculee'), { ...jet(-3), cast: false, roll: 99, isFumble }, false, undefined, {});
    draineCascade(b.getState, 80);
    expect([lu(b, 'mage').corruption! > 0, lu(b, 'h').corruption! > 1]).toEqual([gagnee, gagnee]);
  });
});

describe('Sigmar et Taal', () => {
  it('Flambeau de Vertu rend courage aux alliés seuls, et fait peur aux peaux-vertes seules', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 8, { conditions: [{ id: 'brise', value: 3 }] as never }), pion('gob', 'ennemis', 10, { groups: ['peau-verte'] as never }), pion('e', 'ennemis', 11)]);
    const cible = sort(b, 'flambeau-de-vertu').target as unknown as { affects: never };
    const touches = ['mage', 'h', 'gob', 'e'].filter((x) => evalCondition(cible.affects, combatConditionCtx(lu(b, x), { label: '', caster: lu(b, 'mage'), now: 0, catalogue: cat(b) }), cat(b)));
    expect(touches).toEqual(['h']);
    lancer(b, 'flambeau-de-vertu', { sur: touches });
    expect([stacks(lu(b, 'h'), 'brise'), lu(b, 'h').activeEffects!.flatMap((e) => e.grantedTalent?.talentId ?? [])]).toEqual([0, ['sans-peur']]);
    expect(lu(b, 'mage').activeEffects!.flatMap((e) => e.passive ?? [])).toContainEqual({ op: 'peurInspiree', indice: 1, groupes: ['peau-verte'] });
  });
  it('Bondissant comme un cerf : l’Athlétisme pour sauter ne descend pas sous 0 DR, une autre Athlétisme si', () => {
    const b = ouvrir('4e', [mage()]);
    lancer(b, 'bondissant-comme-un-cerf');
    const plancher = (contexte?: string) => issuesDuTest(lu(b, 'mage'), { teste: { skill: { id: 'athletisme' } }, ...(contexte ? { contexte } : {}) } as never, cat(b)).length;
    expect([plancher('saut'), plancher('course'), plancher()]).toEqual([1, 0, 0]);
  });
});

describe('Ulric et Verena', () => {
  it.each(COEURS)('Frisson du givre prend 1 Avantage à chacun, au début de chaque Round (%s)', (c) => {
    const b = ouvrir(c, [mage({ advantage: elanFixe(3) }), pion('e', 'ennemis', 9, { advantage: elanFixe(3) }), pion('h', 'groupe', 8, { advantage: elanFixe(3) })]);
    const zone = sort(b, 'frisson-du-givre').target;
    expect(zone).toMatchObject({ kind: 'area', excludesCaster: true });
    lancer(b, 'frisson-du-givre', { sur: ['e', 'h'] });
    finDuRound(b);
    if (c === '4e') expect(['mage', 'e', 'h'].map((x) => lu(b, x).advantage)).toEqual([2, 1, 1]);
    expect(lu(b, 'mage').activeEffects!.length).toBeGreaterThan(0);
  });
  it.each([true, false])('Entraves à la vérité, cible criminelle %s : Empêtrée, ou un Péché et la Colère des dieux', (criminel) => {
    const b = ouvrir('4e', [mage({ sinPoints: 0 }), pion('e', 'ennemis', 9, criminel ? { groups: ['criminel'] as never } : {})]);
    lancer(b, 'entraves-a-la-verite', { sur: ['e'] });
    expect(hasCondition(lu(b, 'e'), 'empetre')).toBe(criminel);
    expect([/\+1 Point de Péché/.test(dites(b)), /colère des dieux/i.test(dites(b))]).toEqual([!criminel, !criminel]);
  });
  it.each([['4e', 1, true], ['4e', 99, false], ['5e', 1, true], ['5e', 99, false]] as const)('Justice aveugle (%s) perce les illusions au prix d’une Perception, et le mensonge d’une Intuition du lanceur, au dé %i : %s', (c, de, dite) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 9)], quiParle('e', true));
    lancer(b, 'justice-aveugle');
    expect(lu(b, 'mage').activeEffects!.flatMap((e) => e.passive ?? [])).toContainEqual({ op: 'percer', quoi: ['illusion'], test: { skill: { id: 'perception' }, difficulty: 'intermediaire' } });
    jouerLeGeste(b, 'justice-aveugle', 'e', de);
    expect([dites(b).includes('e vous ment'), dites(b).includes('e veut votre perte')]).toEqual([dite, false]);
  });
  it.each(COEURS)('Justice aveugle sonde aussi un allié, et dit qui croit dire vrai (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('h', 'groupe', 6), loin()], quiParle('h', false));
    lancer(b, 'justice-aveugle');
    expect(dites(b)).not.toContain('h pense vous dire la vérité');
    jouerLeGeste(b, 'justice-aveugle', 'h');
    expect(dites(b)).toContain('h pense vous dire la vérité');
  });
  it.each(COEURS)('Épée de justice : qui frappe le criminel Inconscient coûte un Péché au lanceur, une fois debout il n’en coûte plus (%s)', (c) => {
    const b = ouvrir(c, [mage({ sinPoints: 0, items: [{ ...objet('rapiere'), equipped: true }] }), pion('h', 'groupe', 7), pion('e', 'ennemis', 6, { groups: ['criminel'] as never })]);
    lancer(b, 'epee-de-justice');
    fireTriggers(b.getState, lu(b, 'mage'), 'onHit', { set: b.setState, weapon: lu(b, 'mage').weapons.find((w) => w.uid === 'rapiere'), victim: lu(b, 'e'), woundsDealt: 1 });
    draineCascade(b.getState, 40, (e) => (e.target != null ? 99 : undefined));
    expect(hasCondition(lu(b, 'e'), 'inconscient')).toBe(true);
    const frappe = () => { jouerLAgression(b.getState, b.setState, PASSE, lu(b, 'h'), lu(b, 'e')); draineCascade(b.getState, 20); return ['mage', 'h', 'e'].map((x) => lu(b, x).sinPoints ?? 0); };
    expect(frappe()).toEqual([1, 0, 0]);
    applyOps(lu(b, 'e'), [{ op: 'removeCondition', id: { id: 'inconscient' }, value: 99 }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) });
    expect(hasCondition(lu(b, 'e'), 'inconscient')).toBe(false);
    expect(frappe()).toEqual([1, 0, 0]);
  });
  it.each([['4e', 1, 0, true], ['4e', 200, 0, false], ['4e', 200, 19, true], ['5e', 1, 0, true], ['5e', 200, 0, false], ['5e', 200, 19, true]] as const)('La Vérité éclatera, %s, Force Mentale %i contre une Prière à %i DR : la cible répond %s, sinon le lanceur apprend qu’elle résiste (LDB 43 l.299)', (c, fm, dr, dit) => {
    const b = ouvrir(c, [mage({ characteristics: { sociabilite: 90 } as never }), pion('e', 'ennemis', 6, { characteristics: { 'force-mentale': fm } as never }), loin()]);
    lancer(b, 'la-verite-eclatera', { sur: ['e'], dr });
    expect([/Le sort ne révèle rien de neuf/.test(dites(b)), /e résiste à votre question/.test(dites(b))]).toEqual([dit, !dit]);
  });
  it.each(COEURS)('La Vérité éclatera : les DR de l’opposition ne se disent qu’au MJ, son issue à tous (%s, LDB 43 l.299)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 6), loin()]);
    lancer(b, 'la-verite-eclatera', { sur: ['e'] });
    const s = b.getState();
    const oppositions = [...s.journal, ...s.battle!.log.map((x) => x.entree)].filter((x) => x.sorte === 'opposition');
    const auSiege = (mySeat: number) => oppositions.map((x) => texteAuJournal(x, { ...s, net: { ...s.net, gmSeat: 0, mySeat } }) !== null);
    expect([auSiege(0), auSiege(1)]).toEqual([[true], [false]]);
    expect(dites(b)).toMatch(/révèle|résiste/);
  });
  it.each(COEURS)('Verena est mon témoin : dire la vérité convainc toujours, rien d’autre (%s)', (c) => {
    const b = ouvrir(c, [mage()]);
    lancer(b, 'verena-est-mon-temoin');
    const sur = (contexte: string) => issuesDuTest(lu(b, 'mage'), { teste: { skill: { id: 'charme' } }, contexte } as never, cat(b)).length;
    expect([sur('veracite'), sur('mensonge')]).toEqual([1, 0]);
  });
});

describe('Morr et ses morts', () => {
  const necromancie = (b: Banc, sur: string) => refus(b, 'reanimation', sur);
  it.each([['mort-vivant', true], ['fabrique', true], ['bestial', false]])('Rites funéraires : l’ennemi « %s » détruit : %s, et son corps fermé à la Nécromancie (LDB 42 l.110)', (trait, detruit) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6, traits(trait)), pion('nu', 'ennemis', 7, { dead: true }), pion('loin', 'ennemis', 29)]);
    lancer(b, 'rites-funeraires', { sur: ['e'] });
    expect(!!lu(b, 'e').dead).toBe(detruit);
    lu(b, 'e').dead = true;
    expect([necromancie(b, 'e'), necromancie(b, 'nu')]).toEqual(['corpsConsacre', undefined]);
  });
  it('Anéantir les morts-vivants : celui qu’il abat ne se relève plus par Nécromancie, le vivant n’en souffre pas (LDB 42 l.78)', () => {
    const b = ouvrir('4e', [mage(), pion('mv', 'ennemis', 7, { ...traits('mort-vivant'), wounds: blessuresDeBase(12, 1) }), pion('debout', 'ennemis', 8, traits('mort-vivant')), pion('v', 'ennemis', 6), pion('loin', 'ennemis', 29)]);
    lancer(b, 'aneantir-les-morts-vivants', { sur: ['mv', 'debout', 'v'] });
    expect(['mv', 'debout', 'v'].map((x) => lu(b, x).corpsConsacre)).toEqual([['necromancie'], undefined, undefined]);
    expect([lu(b, 'v').wounds.current, lu(b, 'debout').wounds.current < 60]).toEqual([60, true]);
    for (const x of ['mv', 'debout']) lu(b, x).dead = true;
    expect(['mv', 'debout'].map((x) => necromancie(b, x))).toEqual(['corpsConsacre', undefined]);
  });
});

describe('l’abri que l’on quitte', () => {
  it.each(['4e', '5e'] as const)('%s : Abri de Rhya protège des intempéries tant que l’on campe là, deux jours s’il le faut, et finit au départ (LDB 43 l.9 ; CRB 067 l.229)', (coeur) => {
    const b = ouvrir(coeur, [mage(), pion('h', 'groupe', 6)], { ambiance: 'exterieur' }, false);
    lancer(b, 'abri-de-rhya', { sur: ['mage', 'h'] });
    const abrites = () => ['mage', 'h'].map((x) => isWeatherWarded(lu(b, x), 'froid', cat(b)));
    expect(abrites()).toEqual([true, true]);
    b.getState().avancerLHorloge(2 * 1440);
    draineCascade(b.getState, 40);
    expect(abrites()).toEqual([true, true]);
    emettreLeDeplacement(b.getState, b.setState, lu(b, 'mage'));
    expect(abrites()).toEqual([false, false]);
  });
});
