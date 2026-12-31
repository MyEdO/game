/**
 * La potion bue qui a tourné (MyEdO/game#6925) : le risque en secret, le tableau des Effets de détérioration, et ce que le
 * buveur subit. VDM 75 l.50-221
 */
import { ouvrirMarchandage } from './inspectionDeLEtal';
import { faitsAnnonces } from './tableDEtape';
import { fireTriggers } from './declenchement';
import { poserLEtat } from '../engine/poseDesEtats';
import { traumaAvecConvalescence, traumaById } from '../engine/evolutionDesTraumas';
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { makeRNG } from '../engine/dice';
import { collectionDuCatalogue, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { remplacerLesEntrees } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bonus, bonusDe } from '../engine/characteristics';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { deteriorationDe } from '../engine/deterioration';
import { resolveFormula } from '../engine/formule';
import { attenuationsSubies } from '../engine/mitigation';
import { charDRBonusOf } from '../engine/ops/passifs';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { testAvec, testOuvert } from './testDeScene.testkit';
import { woundsFromHit } from '../engine/woundsCalc';
import { mainsNuesDe } from '../engine/items/armesDuPorteur';
import { passiveMods } from '../engine/trauma';
import { contractDisease } from '../engine/disease';
import { apercoit } from '../engine/perception';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { humanizeOp } from './codex/humanize';
import { applyEffects } from './effets/effets';
import { openSkillTest } from './effets/testDuFlux';
import { condCtx } from './bourseFlow';
import { MELEE, poser } from './combatDeTest.testkit';
import { lesDesA } from './battleRng.testkit';
import { attackEnv } from './combat/environnement';
import { doAttack } from './combat/porterLeCoup';
import { PASSE } from './laissezPasser.testkit';
import { deDeCombat, franchirLeRound, lancerLeRoundDu, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { groupesDe, groupesPercus } from '../engine/groups';
import { buildActorView } from '../engine/actorView';
import { effetsAgissants } from '../engine/suspension';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { sommeDesModificateursDR, type Combatant, type HitLocation, type ItemInstance } from '../engine/types';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { jetSeul } from './testEtendu.testkit';
import { openCatalogActivity } from './interlude/catalogue';
import { activityById } from '../engine/activities';
import { fixtureText } from '../i18n/fixtureText';

const MAINTENANT = 5000 * MINUTES_PER_DAY;

/** Les faces des dés à venir, dans l'ordre ; 5 ensuite. */
function forcer(...faces: number[]): void {
  const file = [...faces];
  poserBattleRng({ ...makeRNG(1), int: (min, max) => Math.max(min, Math.min(max, file.shift() ?? 5)) });
}

const fiche = (cat = catalogueDuProcessus()) => (id: string) => entreeDe('trappings', id, cat);
/** Le héros boit la potion `id`, sur les dés secrets `faces`. */
function boire(id: string, faces: number[], { potion = {}, catalogue, heros = {} }: { potion?: Partial<ItemInstance>; catalogue?: Catalogue; heros?: Partial<Combatant> } = {}): Banc {
  const item = { ...garanti(itemFromTrappingById(id, idsDeTest, fiche(catalogue)), id, 'potion'), uid: 'potion', ...potion };
  const h = { ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe', items: [item] }), ...heros };
  const banc = ouvrirLeBanc({ ...(catalogue ? { catalogue } : {}), etat: { party: [h], gameTime: MAINTENANT } });
  forcer(...faces);
  banc.getState().utiliserLObjet('potion');
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
afterEach(() => poserBattleRng(makeRNG(1)));


/** Une potion de fixture et sa fiche, dont l'Instabilité tire sur une table de fixture. */
const SOURCE = { book: 'vents-de-la-magie', page: 156 };
const pose = (effet: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'delayed', forHours: 1, ops: [{ op: 'effetDurable', effet }] }] } });
const FIOLE = { ...garanti(entreeDe('trappings', 'musc-de-sanglier', catalogueDuProcessus()), 'musc-de-sanglier', 'potion'), id: 'fiole-d-essai', label: 'Fiole d’essai', consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'charDRBonus', characteristic: 'force', bonus: 1 }] } } };
const TABLE = { ...findEffectTableById('vdm-deterioration-mineure', catalogueDuProcessus()), source: SOURCE, entries: [
  { id: 'essai-goitre', min: 1, max: 50, label: 'Mal d’essai', ops: [], consequence: pose('goitre') },
  { id: 'essai-rien', min: 51, max: 60, label: 'Rien', ops: [], effetVoulu: 'perdu' },
  { id: 'essai-garde', min: 61, max: 70, label: 'Gardé', ops: [], effetVoulu: 'garde', consequence: pose('mycose') },
  { id: 'essai-deux', min: 71, max: 100, label: 'Deux', ops: [{ op: 'rollTable', table: { id: 'vdm-deterioration-mineure' } }, { op: 'rollTable', table: { id: 'vdm-deterioration-mineure' } }] },
] };
const ESSAI = composer({ ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'effectTables', [TABLE]), 'trappings.json': [...(BIBLIOTHEQUE['trappings.json'] as unknown[]), FIOLE] }, catalogueDuProcessus().composition);

const effets = (banc: Banc) => (lui(banc).activeEffects ?? []).map((e) => e.label);
/** Ce que la fiole d'essai a fait : l'effet voulu, puis chaque mal posé. */
const bue = (faces: number[], potion: Partial<ItemInstance> = {}) => effets(boire('fiole-d-essai', faces, { catalogue: ESSAI, potion }));
const cuvee = (dr: number, jours: number, voie = 'magie'): Partial<ItemInstance> => ({ preparee: { le: MAINTENANT - jours * MINUTES_PER_DAY, dr, voie } });
const VOULU = 'Fiole d’essai', MAL = 'Goitre', AUTRE = 'Mycose';

describe('le risque, contre l’âge, les DR et la voie de la cuvée (VDM 75 l.50-76)', () => {
  it.each([
    ['une cuvée d’une saison', cuvee(3, 10), 8, 16],
    ['une cuvée d’une saison entière', cuvee(3, 100), 8, 16],
    ['une cuvée de deux saisons', cuvee(3, 101), 16, 32],
    ['une cuvée de trois saisons', cuvee(3, 250), 24, 48],
    ['une cuvée de vingt saisons', cuvee(3, 2000), 50, 95],
    ['des DR au-delà de six', cuvee(9, 10), 5, 10],
    ['l’alchimiste, dix de plus au dé', cuvee(0, 10, 'alchimie'), 1, 12],
    ['l’herboriste, dix de moins', cuvee(0, 10, 'herboristerie'), 21, 32],
    ['une potion achetée ou trouvée', {}, 10, 20],
  ] as const)('%s', (_cas, potion, perdu, altere) => {
    expect(bue([perdu, 1], potion), 'gâtée').toEqual([MAL]);
    expect(bue([perdu + 1, 1], potion), 'altérée').toEqual([VOULU, MAL]);
    expect(bue([altere, 1], potion), 'altérée encore').toEqual([VOULU, MAL]);
    expect(bue([altere + 1, 1], potion), 'intacte').toEqual([VOULU]);
  });

  it('une potion avariée tire le tableau sans dé de risque', () => {
    expect(bue([50], { ...cuvee(6, 1), etat: { id: 'avarie' } })).toEqual([MAL]);
    expect(bue([51], { ...cuvee(6, 1), etat: { id: 'avarie' } })).toEqual([]);
  });

  it('une rangée retire l’effet voulu ou le garde, et plusieurs lancers se cumulent', () => {
    expect(bue([20, 51])).toEqual([]);
    expect(bue([10, 61])).toEqual([VOULU, AUTRE]);
    expect(bue([10, 71, 1, 61])).toEqual([VOULU, MAL, AUTRE]);
    expect(bue([10, 71, 1, 71, 1, 61]), 'le même mal ne se pose qu’une fois').toEqual([VOULU, MAL, AUTRE]);
  });

  it('une préparation appliquée ne se détériore pas, une préparation bue si', () => {
    const item = garanti(itemFromTrappingById('fiole-d-essai', idsDeTest, fiche(ESSAI)), 'fiole-d-essai', 'potion');
    const prise = { buveur: combattantDeTest({ id: 'A', label: 'A', camp: 'groupe' }), maintenant: MAINTENANT, lancer: () => 1, cat: ESSAI };
    expect(deteriorationDe(item, 'onguent', prise)).toBeUndefined();
    expect(deteriorationDe(item, 'infusion', prise)?.effetVoulu).toBe('perdu');
    expect(deteriorationDe({ ...item, trappingId: 'belladone' }, undefined, prise)).toBeUndefined();
  });

  it('le joueur lit le mal, jamais le lancer ni l’avarie', () => {
    const banc = boire('fiole-d-essai', [10, 1], { catalogue: ESSAI });
    const lu = JSON.stringify([banc.getState().journal, banc.getState().pendingCascade]);
    expect(lu).not.toMatch(/avari|détérior|risque|1d100/i);
  });
});

/** Une potion de chaque Instabilité. */
const POTION = { mineure: 'musc-de-sanglier', moderee: 'l-ami-debauche', majeure: 'tonifiant-de-lucidite', extreme: 'potion-de-vol' } as const;
type Instabilite = keyof typeof POTION;
/** Boit une potion gâtée d'Instabilité `g` sur la face `face` de son tableau, les Tests ratés, puis laisse passer `minutes`. */
function subir(g: Instabilite, face: number, { minutes = 0, faces = [], poser = 96, heros = {} }: { minutes?: number; faces?: number[]; poser?: number; heros?: Partial<Combatant> } = {}): Banc {
  const banc = boire(POTION[g], [1, face, ...faces], { heros });
  draineCascade(banc.getState, 50, () => poser);
  if (minutes) { banc.getState().avancerLeTemps(minutes); draineCascade(banc.getState, 50, () => poser); }
  return banc;
}
const H = 60, J = MINUTES_PER_DAY;
type Vu = Record<string, unknown>;
/** Les effets nés du mal `label` : leur échéance en minutes depuis la prise, et ce qu'ils portent. */
const mal = (banc: Banc, label: string) => (lui(banc).activeEffects ?? []).filter((e) => e.label === label).map((e) => {
  const v = e as unknown as Vu & { duration: { scale: string; until?: number; left?: number } };
  const { label: _l, duration, source: _s, ...porte } = v;
  return { fin: duration.until === undefined ? `${duration.left ?? ''} ${duration.scale}`.trim() : duration.until - MAINTENANT, porte: JSON.stringify(porte) };
});

describe('chaque effet du tableau, bu (VDM 75 l.78-221)', () => {
  it.each([
    // [effet, Instabilité, face, minutes passées, fin en minutes depuis la prise, ce qu'il porte]
    ['Mauvaise haleine', 'mineure', 17, 0, H, ['sociabilite']],
    ['Cors aux pieds', 'mineure', 21, 5 * H, 6 * H, ['moveMod', '-1']],
    ['Changement haut en couleur', 'mineure', 25, 0, 5 * H, ['changement-haut-en-couleur']],
    ['Grosses gouttes', 'mineure', 29, 0, 5 * H, ['grosses-gouttes']],
    ['Éruption cutanée', 'mineure', 33, 5 * H, 10 * H, ['sociabilite']],
    ['Goitre', 'mineure', 37, 5 * H, 5 * H + 8 * J, ['goitre']],
    ['Goitre', 'moderee', 19, 5 * H, 5 * H + 8 * J, ['testMod']],
    ['Crampes abdominales', 'mineure', 41, 0, H, ['force-mentale']],
    ['Alopécie', 'mineure', 45, J, 101 * J, ['alopecie']],
    ['Hallucinations', 'moderee', 25, H, 2 * H, ['intelligence', 'facile', 'sonne']],
    ['Démangeaisons', 'mineure', 53, 5, 5 + H, ['agilite']],
    ['Orbites suintantes', 'moderee', 29, 0, 5 * H, ['perception', '-2', 'capacite-de-tir']],
    ['Puanteur persistante', 'mineure', 61, 0, H, ['perturbant']],
    ['Voracité', 'mineure', 65, 0, '5 rounds', ['calme', 'accessible', 'tourImpose']],
    ['Taches', 'moderee', 35, 5, 5 + H, ['perception', 'vue', '-2']],
    ['Fourmillements', 'extreme', 31, 0, 40 * J, ['endurance', 'agilite', 'dexterite']],
    ['Vapeurs', 'mineure', 77, 0, H, ['calme', 'accessible', 'loseTurn']],
    ['Vents impétueux', 'moderee', 41, 0, H, ['endurance', 'complexe', 'perturbant', 'mouvementOuAction']],
    ['Changement de voix', 'mineure', 85, 0, 5, ['changement-de-voix']],
    ['Verrues', 'mineure', 89, 0, J, ['dexterite', 'verrues']],
    ['Kystes', 'mineure', 93, 0, 5 * J, ['tete', 'resistance', 'difficile', 'blessure-purulente']],
    ['Hémodilution', 'majeure', 13, 0, 5 * J, ['mitigateIncoming']],
    ['Mycose', 'extreme', 9, 5 * J, 10 * J, ['agilite', 'dexterite', '-4']],
    ['Perte de contrôle', 'majeure', 29, 0, 8 * J, ['mentale']],
    ['Gale', 'extreme', 23, 0, 10 * J, ['capacite-de-combat', 'capacite-de-tir', 'agilite', 'dexterite', '-2']],
    ['Hurlements', 'majeure', 53, 0, 5, ['bruit']],
    ['Os pourris', 'extreme', 39, 0, 5 * J, ['tete', 'wounds']],
    ['Ahurissement', 'extreme', 47, 0, 5 * H, ['onCombatStart', 'calme', 'surpris']],
    ['Mort apparente', 'extreme', 49, 0, 5 * J, ['perception', 'tresDifficile']],
    ['Hydropisie', 'extreme', 5, 5 * H, 5 * H + 5 * J, ['capacite-de-combat', 'agilite', '-2']],
  ] as const)('%s, Instabilité %s', (label, g, face, minutes, fin, porte) => {
    const vus = mal(subir(g, face, { minutes }), label);
    expect(new Set(vus.map((v) => v.fin))).toEqual(new Set([fin]));
    for (const mot of porte) expect(vus.map((v) => v.porte).join()).toContain(mot);
  });

  it.each(['mineure', 'moderee', 'majeure', 'extreme'] as const)('aucune rangée à effet ne se boit sans suite, Instabilité %s', (g) => {
    const table = garanti(findEffectTableById(`vdm-deterioration-${g}`, catalogueDuProcessus()), g, 'tableau');
    const laisse = (de: Instabilite, face: number) => { const banc = subir(de, face, { faces: [23, 23, 23, 1] }); return JSON.stringify([lui(banc), banc.getState().scheduledEffects]); };
    const rien = laisse('mineure', 1);
    expect(table.entries.filter((e) => e.label !== 'Aucun effet' && laisse(g, e.min) === rien).map((e) => e.id)).toEqual([]);
  });

  it('les Dégâts : lésions à la prise, brûlures d’estomac au bout du délai', () => {
    const blessures = (banc: Banc) => lui(banc).wounds.max - lui(banc).wounds.current;
    const be = bonus(lui(subir('mineure', 1)).characteristics.endurance);
    expect(blessures(subir('majeure', 57))).toBe(6 - be);
    expect(blessures(subir('extreme', 71))).toBe(0);
    expect(blessures(subir('extreme', 71, { minutes: 5 }))).toBe(9 - be);
    const avant = lui(subir('mineure', 1)).wounds.max;
    expect(lui(subir('extreme', 29)).wounds.max).toBe(avant - 1);
    expect(mal(subir('extreme', 29), 'Lésions suppurantes').map((v) => v.fin)).toEqual(['permanent']);
  });

  it('les symptômes des maladies : bubons, nausée', () => {
    for (const [g, face, symptome] of [['majeure', 5, 'bubons'], ['majeure', 69, 'nausee']] as const) {
      expect(JSON.stringify(lui(subir(g, face)))).not.toContain(symptome);
      expect(JSON.stringify(lui(subir(g, face, { minutes: 5 * H }))), symptome).toContain(symptome);
    }
  });

  it('poison, mortel, fermentation : le Test de la gravité, et ce que coûte l’échec', () => {
    const test = (g: Instabilite, face: number) => testOuvert(boire(POTION[g], [1, face]).getState())?.difficulty;
    expect([test('moderee', 65), test('majeure', 37), test('extreme', 19), test('extreme', 97), test('moderee', 67)]).toEqual(['difficile', 'tresDifficile', 'presqueImpossible', 'impossible', 'difficile']);
    const pions = (banc: Banc) => lui(banc).conditions.find((c) => c.id === 'empoisonne')?.value ?? 0;
    expect([pions(subir('moderee', 65)), pions(subir('majeure', 37)), pions(subir('extreme', 19)), pions(subir('moderee', 65, { poser: 1 }))]).toEqual([1, 2, 3, 0]);
    const mortel = boire('potion-de-vol', [1, 97]);
    mortel.setState({ pendingCascade: testAvec(mortel.getState(), { roll: 99, success: verdictFixe(false), sl: drFixe(-3) }) });
    mortel.getState().jetValider('cascade');
    expect(pions(mortel)).toBe(6);
    expect(mal(subir('moderee', 67), 'Ivresse')).toHaveLength(1);
  });

  it('perte sensorielle : un, deux ou trois sens, jamais deux fois le même', () => {
    const sens = (g: Instabilite, face: number, faces: number[]) => mal(subir(g, face, { faces: [5, ...faces] }), 'Perte sensorielle').map((v) => /"sense":"(\w+)"/.exec(v.porte)?.[1]);
    expect(sens('moderee', 71, [1])).toEqual(['vue']);
    expect(sens('majeure', 49, [1, 2, 9])).toEqual(['vue', 'toucher']);
    expect(sens('extreme', 25, [4, 7, 10])).toEqual(['ouie', 'odorat', 'gout']);
  });

  it('la corruption expose, à un degré majeur', () => {
    const banc = boire('potion-de-vol', [1, 41]);
    expect(JSON.stringify(banc.getState().pendingCascade)).toMatch(/majeure/);
  });

  it('l’Ivresse revient tous les 1d10 jours, et cinq réussites de suite y mettent fin', () => {
    const banc = boire('potion-de-vol', [1, 45]);
    expect(testOuvert(banc.getState())?.difficulty).toBe('intermediaire');
    /** Le prochain retour : la Difficulté de son Test, et la rangée où mène sa réussite. */
    const retour = () => {
      const flow = (lui(banc).activeEffects ?? []).flatMap((e) => (e.flowAtExpiry?.kind === 'test' && JSON.stringify(e.flowAtExpiry).includes('vdm-potion-ivresse') ? [e.flowAtExpiry] : []))[0];
      return flow && `${flow.test.difficulty} ${/"rangee":"([a-z-]+)"/.exec(JSON.stringify(flow.reussite))?.[1] ?? 'fin'}`;
    };
    const jusquAuSuivant = (de: number) => {
      const avant = retour();
      draineCascade(banc.getState, 50, () => de);
      for (let j = 0; j < 12 && retour() === avant; j++) { banc.getState().avancerLeTemps(J); draineCascade(banc.getState, 50, () => de); }
      return retour();
    };
    expect([5, 96, 5, 5, 5, 5, 5].map(jusquAuSuivant)).toEqual([
      'accessible deux-reussites', 'facile une-reussite', 'facile deux-reussites', 'facile trois-reussites', 'facile quatre-reussites', 'facile fin', undefined,
    ]);
  });
});

describe('ce que le Codex dit des retours de l’Ivresse (VDM 75 l.178)', () => {
  it('une rangée qui revient sur une rangée déjà dite la nomme, et la phrase suivante la redit', () => {
    const dire = () => humanizeOp({ op: 'rollTable', table: { id: 'vdm-potion-ivresse' }, rangee: 'aucune-reussite' }, catalogueDuProcessus());
    const dite = dire();
    expect(dite).toContain('« Aucune réussite de suite »');
    expect(dire()).toBe(dite);
  });
});

describe('les renvois et les retards (VDM 75 l.111-168)', () => {
  it('« Aucun effet » retire l’effet voulu que le risque laissait ; « Hydropisie » le garde alors qu’il le retirait', () => {
    const aVenir = (banc: Banc) => { draineCascade(banc.getState, 50, () => 5); return banc.getState().scheduledEffects.map((e) => (e.flow as unknown as { effet?: { label?: string } }).effet?.label); };
    expect(aVenir(boire('musc-de-sanglier', [20, 1]))).toEqual([]);
    expect(aVenir(boire('musc-de-sanglier', [21]))).toEqual(['Musc de sanglier']);
    expect(aVenir(boire('l-ami-debauche', [1, 51]))).toEqual(['L\'Ami débauché', 'Hydropisie']);
  });

  it('un renvoi tire dans l’autre colonne, et « deux lancers » en font deux', () => {
    const maux = (banc: Banc) => [...new Set(effets(banc))];
    expect(maux(boire('musc-de-sanglier', [1, 97, 45]))).toEqual(['Verrues']);
    expect(maux(boire('musc-de-sanglier', [1, 100, 85, 89]))).toEqual(['Changement de voix', 'Verrues']);
    expect(maux(boire('l-ami-debauche', [1, 99, 43, 45, 15]))).toEqual(['Changement de voix', 'Verrues', 'Grosses gouttes']);
  });

  it('« À Retardement » fait naître l’effet Extrême 1d10 jours plus tard, son Test compris', () => {
    const poison = boire('potion-de-vol', [1, 35, 4, 19]);
    expect(testOuvert(poison.getState())).toBeFalsy();
    const delai = poison.getState().scheduledEffects[0].executeAt - MAINTENANT;
    expect(delai).toBe(4 * J);
    poison.getState().avancerLeTemps(delai - 1);
    draineCascade(poison.getState, 50, () => 5);
    expect(poison.getState().scheduledEffects).toHaveLength(1);
    poison.getState().avancerLeTemps(1);
    expect(testOuvert(poison.getState())?.difficulty).toBe('presqueImpossible');
  });
});

describe('la Localisation touchée, et l’Endurance amoindrie (VDM 75 l.172, l.180, l.194)', () => {
  it.each([['Kystes', 'mineure', 93, 46, 'corps', 'tete'], ['Os pourris', 'extreme', 39, 5, 'tete', 'corps']] as const)('%s ne joue qu’à sa Localisation', (_l, g, face, deLoc, la, ailleurs) => {
    const banc = subir(g, face, { faces: [5, deLoc] });
    const toucher = (location: HitLocation) => fireTriggers(banc.getState, lui(banc), 'onHitTaken', { location, set: banc.setState });
    const blessures = lui(banc).wounds.current;
    toucher(ailleurs);
    expect([!!banc.getState().pendingCascade, lui(banc).wounds.current]).toEqual([false, blessures]);
    toucher(la);
    expect(!!banc.getState().pendingCascade || lui(banc).wounds.current === blessures - 1).toBe(true);
  });

  it('l’Hémodilution ne laisse que la moitié du Bonus d’Endurance, arrondie au supérieur, contre les Dégâts', () => {
    const characteristics = { ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe' }).characteristics, endurance: 50 };
    const sain = lui(subir('mineure', 1, { heros: { characteristics } }));
    const dilue = lui(subir('majeure', 13, { heros: { characteristics } }));
    const pris = (c: Combatant) => attenuationsSubies(c, 'degats').reduce((n, { op }) => n + resolveFormula(op.amount, c), 0);
    expect([pris(sain), pris(dilue)]).toEqual([0, -2]);
  });

  it('un même coup coûte deux Blessures de plus au buveur dilué, d’Endurance 50', () => {
    const characteristics = { ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe' }).characteristics, endurance: 50 };
    const perdues = (banc: Banc) => woundsFromHit(mainsNuesDe(lui(banc), catalogueDuProcessus()), lui(banc), 'corps', 9, 0, 1, undefined);
    expect([perdues(subir('mineure', 29, { heros: { characteristics } })), perdues(subir('majeure', 13, { heros: { characteristics } }))]).toEqual([4, 6]);
  });

  it.each<[string, GameOp, number, number]>([
    ['une perte que l’Endurance réduit', { op: 'wounds', amount: 9, ignoreTB: false }, 4, 6],
    ['une perte qui l’ignore', { op: 'wounds', amount: 9 }, 9, 9],
    ['une chute de trois mètres', { op: 'fall', hauteur: { metres: 3 } } as never, 9, 11],
  ])('%s', (_cas, op, sain, dilue) => {
    const characteristics = { ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe' }).characteristics, endurance: 50 };
    const perdues = (banc: Banc) => {
      forcer();
      const avant = lui(banc).wounds.current;
      applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', ops: [op as never] }]);
      draineCascade(banc.getState, 50, () => 5);
      return avant - lui(banc).wounds.current;
    };
    expect([perdues(subir('mineure', 29, { heros: { characteristics } })), perdues(subir('majeure', 13, { heros: { characteristics } }))]).toEqual([sain, dilue]);
  });

  it('en combat, le coup d’un adversaire entame davantage le buveur dilué', () => {
    const perdues = (face: number) => {
      const banc = boireEnCombat(POTION.majeure, [1, face], { heros: { characteristics: { ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe' }).characteristics, endurance: 50 } } });
      poserLEtat(enJeu(banc, 'A'), 'surpris', 1, catalogueDuProcessus());
      const avant = enJeu(banc, 'A').wounds.current;
      lesDesA(1, 21, () => { doAttack(banc.getState, banc.setState, PASSE, enJeu(banc, 'B'), enJeu(banc, 'A')); draineCascade(banc.getState, 50, () => 21); });
      return avant - enJeu(banc, 'A').wounds.current;
    };
    const sain = perdues(1);
    expect(sain).toBeGreaterThan(0);
    expect(perdues(13) - sain).toBe(2);
  });
});

/** Le combat où `A` boit la potion `id` sur les dés secrets `faces`, ses adversaires `B`, puis `C`, qui a la Seconde vue, à son contact. */
function boireEnCombat(id: string, faces: number[], { heros = {} }: { heros?: Partial<Combatant> } = {}): Banc {
  const item = { ...garanti(itemFromTrappingById(id, idsDeTest), id, 'potion'), uid: 'potion' };
  const corps = (qui: string, camp: 'groupe' | 'ennemis', x: number, y: number, plus: Partial<Combatant>) => {
    const c = { ...combattantDeTest({ id: qui, label: qui, camp }), ...plus, pos: { x, y } };
    return { ...c, wounds: blessuresDeBase(60, 60, c) };
  };
  const arme = { weapons: [{ ...MELEE, uid: 'epee' }] };
  const banc = ouvrirLeBanc({ etat: { gameTime: MAINTENANT, lightLevel: 1 } });
  poser(banc, [corps('A', 'groupe', 2, 5, { ...arme, items: [item], ...heros }), corps('B', 'ennemis', 3, 5, arme), corps('C', 'ennemis', 2, 6, { ...arme, talents: [{ talentId: 'seconde-vue', times: 1 }] })], 'A');
  forcer(...faces);
  banc.getState().utiliserLObjet('potion');
  draineCascade(banc.getState, 50, () => 5);
  return banc;
}
const enJeu = (banc: Banc, id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
/** Franchit `n` Rounds, chaque séquence de Round close avant le suivant, sauf la dernière. */
const franchir = (banc: Banc, n: number): void => {
  for (let i = 0; i < n; i++) { if (i) lancerLeRoundDu(banc); franchirLeRound(banc, banc.getState().battle!.order); }
};

/** Tous les Tests d'étape `de`, chacun à cette face. */
const passer = (banc: Banc, minutes: number, de = 5) => { banc.getState().avancerLeTemps(minutes); draineCascade(banc.getState, 50, () => de); };
/** L'étape de Test que tient la main, avant son dé. */
const enMain = (banc: Banc) => { const p = banc.getState().pendingCascade; const e = p?.participants[p.cursor]; return e?.target !== undefined && !e.result ? e : undefined; };
/** Ce que portent les effets actifs du buveur. */
const porte = (banc: Banc) => JSON.stringify(effetsAgissants(lui(banc)));

describe('chaque potion du catalogue n’agit qu’après son temps de réaction (VDM 75 l.288-487)', () => {
  it.each([
    // Chaque dé d’une durée tombe à 5, plusieurs dés compris. [potion, délai en minutes, durée (undefined : sans fin), ce que porte le buveur]
    ['l-ami-debauche', 5, 5 * H, 'reussiteDOffice'],
    ['concentre-de-pouvoir', 1, 5, 'castingNumberMod'],
    ['lotion-capillaire', 15, undefined, 'chevelure-abondante'],
    ['musc-de-sanglier', 2 * H, 5 * H, 'perturbant'],
    ['nectar-de-beaute', H, 5 * H, 'sociabilite'],
    ['nectar-de-veracite', H, 5 * H, 'mensonge'],
    ['nectar-de-vitalite', 1, 5, 'regeneration'],
    ['potion-d-invisibilite', 5, 5, 'invisible'],
    ['potion-de-focalisation', 0, 5, 'focalisation'],
    ['potion-de-puissance', 5, 5 * H, 'sbBonus'],
    ['potion-de-vol', 5, 5, 'vol'],
    ['tonifiant-de-lucidite', H, 5 * H, 'intelligence'],
  ] as const)('%s', (id, delai, duree, mot) => {
    const banc = boire(id, [100]);
    draineCascade(banc.getState, 50, () => 5);
    if (delai) {
      expect(porte(banc)).not.toContain(mot);
      if (delai > 1) { passer(banc, delai - 1); expect(porte(banc)).not.toContain(mot); }
      passer(banc, 1);
    }
    expect(porte(banc)).toContain(mot);
    if (duree === undefined) return;
    passer(banc, duree - 1);
    expect(porte(banc)).toContain(mot);
    passer(banc, 1);
    expect(porte(banc)).not.toContain(mot);
  });

  it.each(['mineure-verrues', 'moderee-verrues', 'moderee-verrues-bis'])('le Nectar de beauté fait disparaître toutes les cicatrices et toutes les Verrues (%s), qui reviennent ensuite (VDM 75 l.225, l.379)', (id) => {
    const [g, face] = ({ 'mineure-verrues': ['mineure', 89], 'moderee-verrues': ['moderee', 45], 'moderee-verrues-bis': ['moderee', 81] } as const)[id as 'mineure-verrues'];
    const { activeEffects = [] } = lui(subir(g, face));
    const traumas = ['cicatrice-spectaculaire', 'cicatrice-spectaculaire', 'cicatrice-nez-casse'].map((x, i) => ({ uid: `cicatrice-${i}`, ...traumaById(x, 'tete') }));
    const banc = boire('nectar-de-beaute', [100], { heros: { activeEffects: [...activeEffects, ...structuredClone(activeEffects)], traumas } });
    draineCascade(banc.getState, 50, () => 5);
    const releve = () => [skillDRBonus(lui(banc), { id: 'intimidation' }), skillDRBonus(lui(banc), { id: 'charme' }), sommeDesModificateursDR(charDRBonusOf(lui(banc), 'dexterite')),
      sommeDesModificateursDR(charDRBonusOf(lui(banc), 'sociabilite')), buildActorView(lui(banc))?.sequelles?.length];
    const portees = [3, -1, -2, 0, 3];
    expect(releve()).toEqual(portees);
    passer(banc, H);
    expect(releve()).toEqual([0, 0, 0, 1, 0]);
    passer(banc, 5 * H);
    expect(releve()).toEqual(portees);
  });

  it('deux potions gâtées donnent deux fois les Verrues (VDM 75 l.225)', () => {
    const banc = subir('mineure', 89, { heros: { activeEffects: lui(subir('mineure', 89)).activeEffects } });
    for (const cat of [catalogueDuProcessus(), catalogueDuJeu5e()]) expect(sommeDesModificateursDR(charDRBonusOf(lui(banc), 'dexterite', cat))).toBe(-2);
  });

  it('le Nectar de beauté tait toute cicatrice que laisse une Blessure critique (LDB 18 l.61, l.72 ; VDM 75 l.379)', () => {
    const cat = catalogueDuProcessus();
    const cicatrices = [...new Set([...JSON.stringify(cat['criticals.json']).matchAll(/"scar":"([^"]+)"/g)].map(([, id]) => id))];
    const nectar = JSON.stringify(entreeDe('trappings', 'nectar-de-beaute', cat)?.consumable);
    expect(cicatrices.length).toBeGreaterThan(0);
    expect(cicatrices.filter((id) => !nectar.includes(`"${id}"`))).toEqual([]);
  });

  it('le Tonifiant passé laisse trois États Exténué', () => {
    const banc = boire('tonifiant-de-lucidite', [100]);
    draineCascade(banc.getState, 50, () => 5);
    const extenue = () => lui(banc).conditions.find((c) => c.id === 'extenue')?.value ?? 0;
    passer(banc, 5 * H);
    expect(extenue()).toBe(0);
    passer(banc, H);
    expect(extenue()).toBe(3);
  });

  it('la Potion de puissance ajoute 2 aux Bonus de Force et d’Endurance', () => {
    const banc = boire('potion-de-puissance', [100]);
    draineCascade(banc.getState, 50, () => 5);
    const bf = bonusDe(lui(banc), 'force');
    passer(banc, 5);
    const absorbe = attenuationsSubies(lui(banc), 'degats').reduce((n, { op }) => n + resolveFormula(op.amount, lui(banc)), 0);
    expect([bonusDe(lui(banc), 'force') - bf, absorbe]).toEqual([2, 2]);
  });

  it('la Panacea soigne au bout de son délai : Blessures, États, fracture et maladie, chacune à son Test', () => {
    const banc = boire('panacea-universalis', [100], { heros: { traumas: [{ uid: 'fracture', ...traumaAvecConvalescence('fracture-bras-majeure', 3, 'brasG') }] } });
    draineCascade(banc.getState, 50, () => 1);
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', ops: [
      { op: 'condition', id: { id: 'extenue' }, value: 2 }, { op: 'condition', id: { id: 'hemorragique' } }, { op: 'wounds', amount: 8, ignoreTB: true, ignoreAP: true },
    ] }]);
    draineCascade(banc.getState, 50, () => 5);
    const blesse = lui(banc).wounds.current;
    const vu = () => [lui(banc).wounds.current > blesse, lui(banc).conditions.map((c) => c.id), (lui(banc).traumas ?? []).length];
    expect(vu()).toEqual([false, ['extenue', 'hemorragique'], 1]);
    banc.getState().avancerLeTemps(1);
    expect(enMain(banc)?.difficulty).toBe('complexe');
    draineCascade(banc.getState, 50, () => 5);
    expect(vu()).toEqual([true, [], 0]);
  });

  it('la Panacea joue un Test par maladie, et ne guérit que celles dont le Test réussit ; une maladie jusqu’à la mort reste (VDM 75 l.431)', () => {
    const diseases = ['rhume-commun', 'poux', 'scorbut', 'pourriture-de-nurgle'].map((id) => garanti(contractDisease(id, { incubation: 'instant' }, catalogueDuProcessus()), id, 'maladie'));
    const banc = boire('panacea-universalis', [100], { heros: { diseases } });
    draineCascade(banc.getState, 50, () => 1);
    banc.getState().avancerLeTemps(1);
    const vus: string[] = [];
    for (let e = enMain(banc); e && vus.length < 9; e = enMain(banc)) {
      vus.push(`${String(e.label)} ${e.difficulty}`);
      draineCascade(banc.getState, 1, () => (String(e!.label).includes('Rhume') ? 96 : 5));
    }
    expect([...vus].sort()).toEqual(['Poux', 'Rhume commun', 'Scorbut'].map((m) => `Panacea Universalis : ${m} accessible`));
    expect(lui(banc).diseases?.map((d) => d.id)).toEqual(['rhume-commun', 'pourriture-de-nurgle']);
  });

  it('la Panacea donne un Test à chaque maladie qui se guérit', () => {
    const cat = catalogueDuProcessus();
    const visees = [...JSON.stringify(entreeDe('trappings', 'panacea-universalis', cat)?.consumable).matchAll(/"what":"maladie","ref":{"id":"([a-z-]+)"}/g)].map((m) => m[1]);
    expect(visees.sort()).toEqual(collectionDuCatalogue('maladies', cat).filter((m) => !m.jusquALaMort).map((m) => m.id).sort());
  });

  it.each([
    ['la Panacea', 'panacea-universalis', 5, { teste: { skill: { id: 'resistance' } }, difficulty: 'accessible' }, (c: Combatant) => !c.diseases?.length],
    ['la Divination', 'potion-de-divination', 1, { teste: { characteristic: 'intelligence' }, difficulty: 'facile' }, (c: Combatant) => !!c.activeEffects?.some((e) => e.effectId?.startsWith('augure-'))],
  ] as const)('%s bue en combat ouvre son Test quand son délai tombe, et agit', (_nom, id, rounds, test, agit) => {
    const diseases = id === 'panacea-universalis' ? [garanti(contractDisease('rhume-commun', { incubation: 'instant' }, catalogueDuProcessus()), id, 'maladie')] : [];
    const banc = boireEnCombat(id, [100], { heros: { diseases } });
    if (rounds > 1) franchir(banc, rounds - 1);
    expect([enMain(banc), agit(enJeu(banc, 'A'))]).toEqual([undefined, false]);
    if (rounds > 1) lancerLeRoundDu(banc);
    franchir(banc, 1);
    expect(enMain(banc)).toMatchObject({ actorId: 'A', ...test });
    draineCascade(banc.getState, 50, () => 5);
    expect(agit(enJeu(banc, 'A'))).toBe(true);
  });

  it('la Potion d’invisibilité bue en combat cache le buveur au bout de ses Rounds ; la Seconde vue seule le cherche, et son coup surprend (VDM 75 l.445-449)', () => {
    const banc = boireEnCombat('potion-d-invisibilite', [100]);
    const vu = () => ['B', 'C'].map((id) => apercoit(enJeu(banc, id), enJeu(banc, 'A'), catalogueDuProcessus()));
    franchir(banc, 4);
    expect(vu()).toEqual([true, true]);
    lancerLeRoundDu(banc);
    franchir(banc, 1);
    lancerLeRoundDu(banc);
    expect(vu()).toEqual([false, false]);
    expect(attackEnv(banc.getState, enJeu(banc, 'B'), enJeu(banc, 'A'), MELEE).blocked).toBe('ligneDeVue');
    deDeCombat(100);
    ouvrirLeTourSuivant(banc, 'A', 'C');
    expect(vu(), 'le Test manqué').toEqual([false, false]);
    deDeCombat(1);
    ouvrirLeTourSuivant(banc, 'A', 'B');
    expect(vu(), 'sans Seconde vue, aucun Test').toEqual([false, false]);
    ouvrirLeTourSuivant(banc, 'A', 'C');
    expect(vu(), 'la Seconde vue').toEqual([false, true]);
    ouvrirLeTourSuivant(banc, 'C', 'A');
    draineCascade(banc.getState, 20, () => 5);
    doAttack(banc.getState, banc.setState, PASSE, enJeu(banc, 'A'), enJeu(banc, 'B'));
    draineCascade(banc.getState, 20, () => 5);
    expect(JSON.stringify(enJeu(banc, 'B').activeEffects)).toContain('adversaire-invisible');
  });

  it('la Potion de divination ouvre un Test d’Augure Facile, ou d’Intelligence, au Round suivant', () => {
    const banc = boire('potion-de-divination', [100]);
    expect(enMain(banc)).toBeUndefined();
    banc.getState().avancerLeTemps(1);
    expect(enMain(banc)).toMatchObject({ actorId: 'A', difficulty: 'facile', teste: { characteristic: 'intelligence' } });
    draineCascade(banc.getState, 50, () => 5);
    expect(porte(banc)).toContain('augure');
  });

  /** La lotion avalée sur les dés secrets `faces`, un couteau au sac. */
  const avaler = (faces: number[]) => {
    const objet = (id: string, uid: string) => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet'), uid });
    const banc = ouvrirLeBanc({ etat: { party: [{ ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe', items: [objet('lotion-capillaire', 'potion'), objet('couteau-2', 'couteau')] }) }], gameTime: MAINTENANT } });
    forcer(...faces);
    banc.getState().utiliserLObjet('potion', 'potion' as never);
    return banc;
  };
  it('les cheveux de la Lotion se rasent au couteau : ceux de la bouche au prix d’un Test, qui coupe s’il est raté (VDM 75 l.353)', () => {
    const sociabilite = (banc: Banc) => passiveMods(lui(banc)).flatMap(({ op }) => (op.op === 'charDRBonus' ? [op.bonus] : []));
    const raser = (de: number) => {
      const banc = avaler([100]);
      draineCascade(banc.getState, 50, () => 5);
      passer(banc, 15);
      expect(sociabilite(banc)).toEqual([-2]);
      banc.getState().utiliserLObjet('couteau');
      expect(enMain(banc)).toMatchObject({ teste: { characteristic: 'dexterite' }, difficulty: 'intermediaire' });
      draineCascade(banc.getState, 50, () => de);
      return [sociabilite(banc), lui(banc).wounds.current < lui(banc).wounds.max, lui(banc).items?.map((i) => i.uid)];
    };
    expect([raser(1), raser(99)]).toEqual([[[], false, ['couteau']], [[-2], true, ['couteau']]]);
    const appliquee = boire('lotion-capillaire', [100], { heros: { items: avaler([100]).getState().party[0].items!.concat({ ...garanti(itemFromTrappingById('lotion-capillaire', idsDeTest), 'lotion-capillaire', 'potion'), uid: 'potion' }) } });
    passer(appliquee, 15);
    expect(porte(appliquee)).toContain('chevelure-abondante');
    appliquee.getState().utiliserLObjet('couteau');
    expect([porte(appliquee).includes('chevelure-abondante'), appliquee.getState().pendingCascade]).toEqual([false, null]);
  });

  it('la Lotion s’applique sans risque, ou s’avale et la potion peut tourner', () => {
    const appliquee = boire('lotion-capillaire', [1, 45]);
    passer(appliquee, 15);
    expect(effets(appliquee)).toEqual(['Chevelure abondante']);
    const avalee = avaler([100]);
    draineCascade(avalee.getState, 50, () => 5);
    passer(avalee, 15);
    expect(porte(avalee)).toContain('cheveux-dans-la-bouche');
  });
});

describe('ce qui retient un Test hors combat (VDM 75 l.86, l.211, l.391)', () => {
  const pose = (effet: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'effetDurable', effet } as never] } });
  const REUSSI = 'bonne-impression', RATE = 'mauvaise-humeur';
  /** Le buveur entreprend le Test `spec`, réussi ; puis la garde, si elle s'ouvre, tombe sur `calme`. */
  const entreprendre = (banc: Banc, spec: object, calme: number) => {
    openSkillTest(banc.getState, banc.setState, { difficulty: 'intermediaire', label: 'Essai', ...spec } as never, condCtx(banc.getState), pose(REUSSI), pose(RATE));
    const vus: string[] = [];
    for (let i = 0; i < 4 && testOuvert(banc.getState()); i++) {
      const { sujet, difficulty } = testOuvert(banc.getState())!;
      vus.push(`${sujet.skill?.id ?? sujet.characteristic} ${difficulty}`);
      const de = i ? calme : 1;
      banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: de, success: verdictFixe(de < 50), sl: drFixe(de < 50 ? 1 : -1) }) });
      banc.getState().jetValider('cascade');
    }
    return [vus, porte(banc).includes(REUSSI), porte(banc).includes(RATE)];
  };
  const vapeurs = () => subir('mineure', 77);
  const CHARME = { skill: { id: 'charme' } };
  it('les Vapeurs : un Test de Compétence réussi attend le Calme, dont l’échec le fait manquer ; ni le Calme, ni une défense, ni une Caractéristique', () => {
    expect(entreprendre(vapeurs(), CHARME, 1)).toEqual([['charme intermediaire', 'calme accessible'], true, false]);
    expect(entreprendre(vapeurs(), CHARME, 90)).toEqual([['charme intermediaire', 'calme accessible'], false, true]);
    expect(entreprendre(vapeurs(), { skill: { id: 'calme' } }, 90)).toEqual([['calme intermediaire'], true, false]);
    expect(entreprendre(vapeurs(), { characteristic: 'force' }, 90)).toEqual([['force intermediaire'], true, false]);
    for (const id of ['resistance', 'resistance-a-l-alcool', 'esquive']) expect(entreprendre(vapeurs(), { skill: { id } }, 90), id).toEqual([[`${id} intermediaire`], true, false]);
  });
  it('l’Ahurissement ne garde que les Tests Complexes ou plus durs', () => {
    expect(entreprendre(subir('extreme', 47), CHARME, 90)).toEqual([['charme intermediaire'], true, false]);
    expect(entreprendre(subir('extreme', 47), { ...CHARME, difficulty: 'complexe' }, 90)).toEqual([['charme complexe', 'calme intermediaire'], false, true]);
  });
  it('le Nectar de véracité ne garde que le mensonge', () => {
    const bu = () => { const b = boire('nectar-de-veracite', [100]); draineCascade(b.getState, 50, () => 5); passer(b, H); return b; };
    expect(entreprendre(bu(), CHARME, 90)).toEqual([['charme intermediaire'], true, false]);
    expect(entreprendre(bu(), { ...CHARME, contexte: 'mensonge' }, 90)).toEqual([['charme intermediaire', 'calme difficile'], false, true]);
  });

  /** Joue la séquence ouverte, le Calme d'une garde tombé sur `calme`, tout autre Test réussi ; les Tests jetés, dans l'ordre. */
  const mener = (banc: Banc, calme: number): string[] => {
    const vus: string[] = [];
    draineCascade(banc.getState, 40, (e) => {
      const sujet = e.participants?.[0].teste ?? e.teste;
      const cle = sujet?.skill?.id;
      if (cle) vus.push(cle);
      const p = banc.getState().pendingCascade!;
      faitsAnnonces(banc.getState(), p.participants[p.cursor]);
      return cle === 'calme' ? calme : 5;
    });
    return vus;
  };
  const crocheter = (banc: Banc, aidants: string[] = []) => banc.getState().ouvrirLeTestEtendu({
    jet: { ...jetSeul('A', 60, CROCHETAGE), ...(aidants.length ? { aidants: aidants.map((id) => jetSeul(id, 60, CROCHETAGE)) } : {}) }, label: 'Crocheter', drCible: 8, flag: 'serrure',
  });
  const CROCHETAGE = { skill: { id: 'crochetage' } };

  it('le Crochetage étendu : un Calme au premier Round seul ; raté, la serrure tient', () => {
    const tenu = vapeurs(), manque = vapeurs();
    for (const banc of [tenu, manque]) crocheter(banc);
    expect([mener(tenu, 5), tenu.getState().flags.serrure]).toEqual([['crochetage', 'calme', 'crochetage'], true]);
    expect([mener(manque, 90), manque.getState().flags.serrure]).toEqual([['crochetage', 'calme'], undefined]);
  });

  it('à plusieurs, qui rate son Calme quitte le Test, que l’autre poursuit seul', () => {
    const banc = vapeurs();
    banc.setState((s) => ({ party: [...s.party, combattantDeTest({ id: 'B', label: 'B', camp: 'groupe' })] }));
    crocheter(banc, ['B']);
    const rounds: (string[] | undefined)[] = [];
    draineCascade(banc.getState, 40, (e) => {
      if (e.teste?.skill?.id === 'calme') return 90;
      rounds.push(e.participants?.map((r) => r.id));
      return 5;
    });
    expect([rounds[0], rounds[rounds.length - 1]]).toEqual([['A', 'B'], ['B']]);
    expect(banc.getState().flags.serrure).toBe(true);
  });

  it('le Marchandage : le Calme raté le perd, et le joueur choisit devant ce prix', () => {
    const [tenu, manque] = [5, 90].map((calme) => {
      const banc = vapeurs();
      ouvrirMarchandage(banc.getState, banc.setState, { kind: 'billet', compagnie: banc.getState().compagnieDuGroupe, titre: fixtureText('Marchander'), routeId: 'r', vehicule: 'v', depuis: 'd' }, { label: fixtureText('Vendeur'), valeur: 1 }, [lui(banc)]);
      const vus = mener(banc, calme);
      return [vus, Object.values(banc.getState().compagnies.find((c) => c.id === banc.getState().compagnieDuGroupe)?.marchandagesDeBillet ?? {})[0]?.won];
    });
    expect([tenu, manque]).toEqual([[['marchandage', 'calme'], true], [['marchandage', 'calme'], false]]);
  });

  it('une Activité : le Calme raté la fait manquer', () => {
    const issues = [5, 90].map((calme) => {
      const banc = subir('mineure', 77, { heros: { sinPoints: 1, skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 30 }] } });
      banc.setState({ screen: 'interlude' });
      banc.actions.ouvrirLInterlude(1);
      draineCascade(banc.getState, 50, () => 5);
      const def = garanti(activityById('penitence', banc.getState().catalogue), 'Activité', 'essai');
      openCatalogActivity(banc.getState, banc.setState, 'A', def, {});
      return [mener(banc, calme), lui(banc).sinPoints ?? 0];
    });
    expect(issues).toEqual([[['priere', 'calme'], 0], [['priere', 'calme'], 1]]);
  });

  /** Le buveur joue au jeu de taverne `jeu` contre un habitué, ses Tests réussis et ses Calmes tombés sur `calme` ; les
   *  Compétences qu'il a jetées. */
  const attabler = (jeu: string, calme: number, sauf: Record<string, number> = {}): [Banc, string[]] => {
    const banc = vapeurs();
    const fort = { intelligence: 80, initiative: 80, 'capacite-de-tir': 80, 'force-mentale': 60 };
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, characteristics: { ...h.characteristics, ...fort }, skills: [{ id: 'projectiles', spec: 'lancer', characteristic: 'capacite-de-tir', advances: 0 }] })) }));
    banc.getState().jouerALaTaverne('A', { gameId: jeu as never, opponent: { nature: 'profil', id: 'humain' as never } });
    const vus: string[] = [];
    draineCascade(banc.getState, 60, (e) => {
      const cle = e.participants?.some((r) => r.id === 'A') || e.actorId === 'A' ? (e.participants?.[0].teste ?? e.teste)?.skill?.id : undefined;
      if (cle) vus.push(cle);
      return cle === 'calme' ? calme : sauf[cle ?? ''] ?? 1;
    });
    return [banc, vus];
  };
  const bilan = ([banc]: [Banc, unknown]) => { const r = garanti(banc.getState().tavernGames?.result, 'partie', 'bilan').resultat; return [r.winner, r.dr.joueur]; };

  it('une manche de dominos : le Calme raté la perd', () => {
    const [tenue, manquee] = [5, 90].map((calme) => attabler('dominos', calme));
    expect([tenue[1], bilan(tenue)]).toEqual([['pari', 'calme'], ['joueur', 9]]);
    expect([manquee[1], bilan(manquee)]).toEqual([['pari', 'calme'], ['adversaire', 0]]);
  });

  it('un lancer : chaque boule attend son Calme, et le Calme raté la perd', () => {
    const [tenue, manquee] = [5, 90].map((calme) => attabler('boules', calme));
    const passage = Array.from({ length: 3 }, () => ['projectiles', 'calme']).flat();
    expect([tenue[1], bilan(tenue)]).toEqual([passage, ['joueur', 6]]);
    expect([manquee[1], bilan(manquee)]).toEqual([passage, ['adversaire', 0]]);
  });

  it('une fléchette que le Calme retient ne marque aucun point, faute de dé à lire (NADJ 62 l.7)', () => {
    const [banc] = attabler('flechettes', 90);
    expect(banc.getState().sequence?.cumuls.joueur).toBe(0);
  });

  it('le Cerevis : le Calme raté manque les deux lectures du Test combiné, et le Test de boisson, subi, n’a pas de garde (LDB 12 l.206)', () => {
    const [banc, vus] = attabler('cerevis', 90);
    expect(vus.slice(0, 7)).toEqual(['pari', 'calme', 'pari', 'calme', 'pari', 'calme', 'resistance-a-l-alcool']);
    expect(vus[7]).not.toBe('calme');
    expect(banc.getState().journal.filter((e) => e.sorte === 'compte' && e.compte.flux === 'jeuDeTaverne' && e.compte.quoi === 'gorgee' && e.compte.joueur.id === 'A').length).toBeGreaterThanOrEqual(3);
  });

  it('un Test subi ne se garde pas', () => {
    const banc = vapeurs();
    openSkillTest(banc.getState, banc.setState, { difficulty: 'intermediaire', label: 'Essai', ...CHARME } as never, condCtx(banc.getState), pose(REUSSI), pose(RATE), { subi: {} });
    expect(mener(banc, 90)).toEqual(['charme']);
  });

  it('une sauvegarde relue pendant la garde la garde', () => {
    const banc = vapeurs();
    crocheter(banc);
    draineCascade(banc.getState, 1, () => 5);
    expect(enMain(banc)?.teste?.skill?.id).toBe('calme');
    banc.setState({ pendingCascade: JSON.parse(JSON.stringify(banc.getState().pendingCascade)) as never });
    expect([mener(banc, 90), banc.getState().flags.serrure]).toEqual([['calme'], undefined]);
  });
});

describe('ce que la potion fait au buveur, par le geste de boire', () => {
  it('le Goitre et la peau colorée le font passer pour un mutant, sans qu’il en soit un (VDM 75 l.96, l.170)', () => {
    for (const [face, minutes] of [[25, 0], [37, 5 * H]] as const) {
      const c = lui(subir('mineure', face, { minutes }));
      expect([groupesPercus(c).includes('mutants'), groupesDe(c).includes('mutants')]).toEqual([true, false]);
    }
    expect(groupesPercus(lui(subir('mineure', 29)))).not.toContain('mutants');
  });

  it('chaque retour de l’Ivresse attend le dé du joueur', () => {
    const banc = boire('potion-de-vol', [1, 45]);
    draineCascade(banc.getState, 50, () => 5);
    for (let n = 0; n < 90 && enMain(banc)?.teste?.skill?.id !== 'resistance-a-l-alcool'; n++) {
      if (banc.getState().pendingCascade) draineCascade(banc.getState, 1, () => 5);
      else banc.getState().avancerLeTemps(J);
    }
    expect(enMain(banc)).toMatchObject({ actorId: 'A', difficulty: 'accessible', teste: { skill: { id: 'resistance-a-l-alcool' } } });
  });

  it('deux lancers tombés sur le même mal ne le posent qu’une fois, à une seule échéance', () => {
    expect(mal(boire('musc-de-sanglier', [1, 100, 85, 85]), 'Changement de voix').map((v) => v.fin)).toEqual([5]);
  });

  it('bue en combat, elle s’épuise, et le mal frappe dans le combat', () => {
    const item = { ...garanti(itemFromTrappingById('musc-de-sanglier', idsDeTest), 'musc-de-sanglier', 'potion'), uid: 'potion' };
    const combattant = (id: string, camp: 'groupe' | 'ennemis', x: number) => ({ ...combattantDeTest({ id, label: id, camp, items: camp === 'groupe' ? [item] : [] }), pos: { x, y: 5 } });
    const banc = ouvrirLeBanc({ etat: { gameTime: MAINTENANT } });
    poser(banc, [combattant('A', 'groupe', 2), combattant('B', 'ennemis', 9)], 'A');
    forcer(1, 77);
    banc.getState().utiliserLObjet('potion');
    draineCascade(banc.getState, 50, () => 5);
    const buveur = banc.getState().battle!.combatants.find((c) => c.id === 'A')!;
    expect([buveur.items, effetsAgissants(buveur).some((e) => !!e.testDAgir?.echec)]).toEqual([[], true]);
  });
});
