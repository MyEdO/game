/**
 * LA CONDITION D'ENTRÉE D'UN NIVEAU : un accès réservé (`careerLevels.when`) aux sorts connus (Condition `sorts`), jugé quand le
 * héros y monte ou y entre pour la première fois, dans sa carrière ou une autre, alternatif compris, par le geste, la vue et le plan. Carrières, sorts et héros DÉCLARÉS par la suite.
 * High Elf Player's Guide 35 l.15-19 ; #7492
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { humanizeCondition } from './codex/mots/conditions';
import { buildAdvancementView, changementVers } from './monde/advancement';
import { ecrireActeur } from './monde/combatants';
import { lignesJouablesDeTest } from '../data/carriereDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { CONDITION_TOUJOURS, recastSousCatalogue } from '../data/schemas/catalogue/valeursNeuves';
import { conditionCondCtxSchema, type ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { tableTotale } from '../lib/tableTotale';
import { evalCondition } from '../engine/conditionsDuFlux';
import { CHAR_KEYS } from '../engine/types';

const { etude, autre, variante, talentDe, livre } = lignesJouablesDeTest('nain');
const HEROS = 'h';
const REFUS = 'Montrez d’abord quatre sorts de la liste.';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const [A, B, C, D, E, HORS_LISTE] = ['a', 'b', 'c', 'd', 'e', 'hors-liste'].map((nom) => idDeFixture('spell', `sort-d-entree-${nom}`));
const QUATRE_SORTS = { kind: 'sorts', spells: [A, B, C, D, E], min: 4 } satisfies ConditionCondCtx;
/** Les niveaux réservés : l'entrée d'une autre carrière, un alternatif, un niveau de la carrière courante. */
const RESERVES = [`${autre}-1`, variante, `${etude}-3`];
const CAT = catalogueAvec({
  ...livre,
  'careerLevels.json': livre['careerLevels.json'].map((n) => (RESERVES.includes(n.id) ? { ...n, when: QUATRE_SORTS, refus: { texte: REFUS, adapteDe: SOURCE } } : n)),
  'spells.json': [A, B, C, D, E, HORS_LISTE].map((id) => ({
    id, type: 'spells', label: id, famille: 'mineure', ecole: 'Magie mineure', subType: null, cn: null, range: null, target: null, duration: null, desc: 'Sort de fixture.', source: SOURCE,
  })),
} as never);

/** Un nain au niveau `careerLevel` achevé de `etude`, qui connaît `spells`. */
function monter(careerLevel: number, spells: string[], over: SurchargeDeCombattant = {}): Banc {
  const points = careerLevel * 5;
  const heros = combattantDeTest({
    id: HEROS, label: HEROS, camp: 'groupe', species: 'nains', career: etude, careerLevel, xp: 5000, spells,
    charAdvances: tableTotale(CHAR_KEYS, () => points),
    skills: livre['skills.json'].map((s) => ({ id: s.id, characteristic: s.characteristic, advances: points })),
    talents: [...livre['careerLevels.json'].map((n) => ({ talentId: talentDe(n.id), times: 1 })), { talentId: 'magie-mineure', times: 1 }], ...over,
  });
  return ouvrirLeBanc({ catalogue: CAT, graine: 3, etat: { party: [heros] } });
}
const heros = (banc: Banc) => banc.getState().party[0];
/** Demande l'entrée ; rend la carrière, le niveau et le refus que le joueur lit. */
function entrer(banc: Banc, career: string, niveau: number, alternatif?: string) {
  banc.setState({ refus: null });
  banc.getState().changerDeCarriere(HEROS, career, niveau, alternatif);
  return [heros(banc).career, heros(banc).careerLevel, banc.getState().refus?.raison ?? null];
}
const oublier = (banc: Banc) => banc.setState((s) => ecrireActeur(s, HEROS, (h) => ({ ...h, spells: [] })));
const vue = (banc: Banc) => buildAdvancementView(banc.getState(), heros(banc));
const refusVers = (banc: Banc, career: string) => changementVers(banc.getState(), heros(banc), vue(banc), career, 1).refus;
const RESERVE = { motif: 'accesReserve', texte: REFUS };

describe('l’entrée dans un niveau réservé aux sorts connus', () => {
  it('se refuse dans une autre carrière au texte de la donnée, puis s’ouvre au quatrième sort de la liste appris', () => {
    const banc = monter(1, [A, B, C, HORS_LISTE]);
    expect([entrer(banc, autre, 1), refusVers(banc, autre)]).toEqual([[etude, 1, RESERVE], RESERVE]);
    banc.getState().acheterLeSort(HEROS, D);
    expect(heros(banc).spells).toContain(D);
    expect(refusVers(banc, autre)).toBeNull();
    expect(entrer(banc, autre, 1)).toEqual([autre, 1, null]);
  });

  it('se refuse à un alternatif seul, jamais au niveau qu’il remplace, puis s’ouvre', () => {
    const banc = monter(1, [A, B, C]);
    const refusDes = () => Object.fromEntries(vue(banc).targets.map((c) => [c.id, c.refus]));
    expect(refusDes()).toEqual({ [`${etude}-2`]: null, [variante]: RESERVE });
    expect(entrer(banc, etude, 2, variante)).toEqual([etude, 1, RESERVE]);
    expect(entrer(banc, etude, 2)).toEqual([etude, 2, null]);
    expect(entrer(banc, etude, 2, variante), 'au rang tenu, l’alternatif jamais pris').toMatchObject([etude, 2, { motif: 'careerRefused' }]);
    const achevant = monter(2, [A, B, C]);
    expect(entrer(achevant, etude, 2, variante)).toEqual([etude, 2, RESERVE]);
    achevant.getState().acheterLeSort(HEROS, D);
    expect(entrer(achevant, etude, 2, variante)).toEqual([etude, 2, null]);
    expect(heros(achevant).niveauxPris).toEqual({ [etude]: [`${etude}-2`, variante] });
  });

  it('ne se rejuge ni au retour dans une carrière, ni à la descente, mais à chaque montée', () => {
    const banc = monter(2, [A, B, C, D]);
    entrer(banc, etude, 2, variante);
    entrer(banc, etude, 2);
    entrer(banc, autre, 1);
    oublier(banc);
    expect(entrer(banc, etude, 1)).toEqual([etude, 1, null]);
    expect(entrer(banc, autre, 1)).toEqual([autre, 1, null]);
    expect(entrer(banc, etude, 1)).toEqual([etude, 1, null]);
    expect(entrer(banc, etude, 2, variante)).toEqual([etude, 1, RESERVE]);
    expect(entrer(monter(4, []), etude, 3)).toEqual([etude, 3, null]);
  });

  it('arrête le plan suivi au refus de la donnée', () => {
    const banc = monter(2, [A, B, C]);
    banc.getState().suivreLePlanDuHeros(HEROS);
    expect([heros(banc).careerLevel, banc.getState().refus?.raison]).toEqual([2, RESERVE]);
  });
});

describe('la Condition `sorts`', () => {
  const lue = (who: 'any' | 'all' | undefined, ...connus: string[][]) =>
    evalCondition({ ...QUATRE_SORTS, min: 2, ...(who ? { who } : {}) }, { flags: {}, gameTime: 0, party: connus.map((spells) => combattantDeTest({ spells })) }, CAT);

  it('compte les sorts listés d’un même héros, d’un seul ou de tous', () => {
    expect([lue(undefined, [A, B], []), lue(undefined, [A], [B]), lue(undefined, [A, HORS_LISTE])]).toEqual([true, false, false]);
    expect([lue('all', [A, B], [C]), lue('all', [A, B], [C, D])]).toEqual([false, true]);
  });

  it('refuse à la saisie un minimum au-delà des sorts listés, comptés une fois', () => {
    const admise = (sorts: string[], min: number) => parserSousCatalogue(conditionCondCtxSchema, { kind: 'sorts', spells: sorts, min }, CAT).success;
    expect([admise([A, B], 2), admise([A, B], 3), admise([A, A], 2), admise([], 1), admise([A], 0)]).toEqual([true, false, false, false, false]);
  });

  it('se dit au joueur, et sa négation', () => {
    const deux = { kind: 'sorts', spells: [A, B], min: 2 } satisfies ConditionCondCtx;
    expect(humanizeCondition(deux, [], false, CAT)).toBe(`un héros connaît au moins 2 de ces sorts : ${A}, ${B}`);
    expect(humanizeCondition({ kind: 'not', of: deux }, [], false, CAT)).toBe(`un héros connaît moins de 2 de ces sorts : ${A}, ${B}`);
  });

  it('neuve, elle nomme un sort du catalogue', () => {
    expect(recastSousCatalogue(CONDITION_TOUJOURS, 'sorts', CAT)).toMatchObject({ kind: 'sorts', spells: [expect.any(String)], min: 1 });
  });
});
