/**
 * La potion bue qui a tourné (MyEdO/game#6925) : le risque en secret, le tableau des Effets de détérioration, et ce que le
 * buveur subit. VDM 12 l.157-328
 */
import { afterEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { makeRNG } from '../engine/dice';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { remplacerLesEntrees } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bonus } from '../engine/characteristics';
import { deteriorationDe } from '../engine/deterioration';
import { resolveFormula } from '../engine/formule';
import { attenuationsSubies } from '../engine/mitigation';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { testAvec, testOuvert } from './testDeScene.testkit';
import { fireTriggers } from './triggeredEffects';
import type { Combatant, HitLocation, ItemInstance } from '../engine/types';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';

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
  const h = { ...combattantDeTest({ id: 'A', label: 'A', kind: 'heros', items: [item] }), ...heros };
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

describe('le risque, contre l’âge, les DR et la voie de la cuvée (VDM 12 l.157-183)', () => {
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
    const prise = { buveur: combattantDeTest({ id: 'A', label: 'A', kind: 'heros' }), maintenant: MAINTENANT, lancer: () => 1, cat: ESSAI };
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

describe('chaque effet du tableau, bu (VDM 12 l.185-328)', () => {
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
    ['Verrues', 'mineure', 89, 0, J, ['dexterite']],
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

describe('les renvois et les retards (VDM 12 l.218-275)', () => {
  it('« Aucun effet » retire l’effet voulu que le risque laissait ; « Hydropisie » le garde alors qu’il le retirait', () => {
    const aVenir = (banc: Banc) => { draineCascade(banc.getState, 50, () => 5); return banc.getState().scheduledEffects.map((e) => (e.flow as unknown as { effet?: { label?: string } }).effet?.label); };
    expect(aVenir(boire('musc-de-sanglier', [20, 1]))).toEqual([]);
    expect(aVenir(boire('musc-de-sanglier', [21]))).toEqual(['Musc de sanglier']);
    expect(aVenir(boire('l-ami-debauche', [1, 51]))).toEqual(['L\'Ami débauché', 'Hydropisie']);
  });

  it('un renvoi tire dans l’autre colonne, et « deux lancers » en font deux', () => {
    expect(effets(boire('musc-de-sanglier', [1, 97, 45]))).toEqual(['Verrues']);
    expect(effets(boire('musc-de-sanglier', [1, 100, 85, 89]))).toEqual(['Changement de voix', 'Verrues']);
    expect(effets(boire('l-ami-debauche', [1, 99, 43, 45, 15]))).toEqual(['Changement de voix', 'Verrues', 'Grosses gouttes']);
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

describe('la Localisation touchée, et l’Endurance amoindrie (VDM 12 l.279, l.287, l.301)', () => {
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
    const characteristics = { ...combattantDeTest({ id: 'A', label: 'A', kind: 'heros' }).characteristics, endurance: 50 };
    const sain = lui(subir('mineure', 1, { heros: { characteristics } }));
    const dilue = lui(subir('majeure', 13, { heros: { characteristics } }));
    const pris = (c: Combatant) => attenuationsSubies(c, 'degats').reduce((n, { op }) => n + resolveFormula(op.amount, c), 0);
    expect([pris(sain), pris(dilue)]).toEqual([0, -2]);
  });
});
