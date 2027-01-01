/**
 * Une jauge de PERSONNAGE posée au catalogue, sans code propre : l'op `jauge` la déplace sur le héros visé, son palier donne
 * ses passifs aux Tests, `compare` en lit le score, sa cadence tire les facteurs notés, et la fiche la montre.
 */
import { beforeEach, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { conditionSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { OP_DEFS } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique/regimes';
import { conditionLockCtx } from '../engine/actorView';
import { createHero } from '../engine/character';
import { dayIndex, fromDate, MINUTES_PER_DAY } from '../engine/clock';
import { faitsDe } from '../engine/faits';
import { evalCondition } from '../engine/conditionsDuFlux';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { charDRBonusOf } from '../engine/ops/passifs';
import { testValue } from '../engine/skills';
import { sommeDesModificateursDR, type Combatant } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { ficheDuPorteur } from './ficheDuPorteur';
import { runDailyUpkeep } from './upkeep';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';

const source = { book: 'mer-des-griffes', page: 130 };
const [HUMEUR, LUNE] = [idDeFixture('jauge', 'humeur-du-banc'), idDeFixture('jauge', 'lune-du-banc')];
const pas = (sign: 1 | -1) => ({ sign, dice: { n: 0, sides: 10, plus: 1 } });
const facteurs = [{ id: 'ombre', label: 'Un acte d’ombre', effet: pas(-1), source }, { id: 'lumiere', label: 'Un acte de lumière', effet: pas(1), source }];
const paliers = [
  { id: 'sombre', label: 'Sombre', desc: 'Sombre.', min: -1, max: -1, source, passive: [
    { op: 'skillMod', skill: { id: 'charme' }, mod: -10 }, { op: 'skillDRBonus', skill: { id: 'charme' }, bonus: -1 }, { op: 'charDRBonus', characteristic: 'force', bonus: -2 }, { op: 'testMod', amount: -10 },
  ] },
  { id: 'clair', label: 'Clair', desc: 'Clair.', min: 0, max: null, source },
];
poserLeDataset('jauges', (livrees) => [
  { id: HUMEUR, type: 'jauges', label: 'Humeur du banc', porteur: 'personnage', base: 0, source, facteurs, paliers } as never,
  { id: LUNE, type: 'jauges', label: 'Lune du banc', porteur: 'personnage', base: 0, cadence: { mois: 1 }, source, facteurs, paliers } as never,
  ...livrees,
]);

const TABLE = idDeFixture('table', 'table-du-banc');
const TABLE_EN_LIGNE = idDeFixture('table', 'table-en-ligne-du-banc');
const TABLE_A_SEUIL = idDeFixture('table', 'table-a-seuil-du-banc');
const HAUSSE = { op: 'jauge', jauge: { id: HUMEUR }, delta: pas(1) };
const tableDuBanc = (id: string, op: object) =>
  ({ id, type: 'tables', kind: 'tiree', label: 'Table du banc', die: { n: 1, sides: 10 }, source, entries: [{ min: 1, max: 10, ops: [op] }] }) as never;
poserLeDataset('effectTables', (livrees) => [
  tableDuBanc(TABLE, HAUSSE),
  tableDuBanc(TABLE_EN_LIGNE, { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [HAUSSE] }] }),
  tableDuBanc(TABLE_A_SEUIL, { op: 'rollThreshold', sides: 10, seuils: [{ atLeast: 1, ops: [HAUSSE] }] }),
  ...livrees,
]);

let banc: Banc;
const heros = (): Combatant => banc.getState().party[0];
const jouer = (...ops: object[]) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: heros().id, ops: ops as never }]);
const glisser = (jauge: string, facteur: string) => ({ op: 'jauge', jauge: { id: jauge }, facteur: { id: facteur } });
/** L'horloge posée à midi du jour `day` de mars, l'entretien à jour. */
const aLaDate = (day: number): number => {
  const debut = fromDate({ annee: 2512, mois: 'pflugzeit', jour: day, heure: 12, minute: 0 });
  banc.setState({ gameTime: debut, lastUpkeepDay: dayIndex(debut) });
  return debut;
};
const minuitApres = (a: number): number => (dayIndex(a) + 1) * MINUTES_PER_DAY;
const passer = (jours: number): void => {
  banc.setState({ gameTime: banc.getState().gameTime + jours * MINUTES_PER_DAY });
  runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
};
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ journal: [], party: ['Anna', 'Bruno'].map((label, seed) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed })) });
});

it('un palier franchi pèse sur les Tests du héros visé, au nom du palier ; quitté, il ne pèse plus', () => {
  const charme = { skill: { id: 'charme' } };
  const lire = () => [testValue(heros(), charme), testValue(heros(), { skill: { id: 'athletisme' } }), skillDRBonus(heros(), { id: 'charme' }), sommeDesModificateursDR(charDRBonusOf(heros(), 'force', catalogueDuProcessus()))];
  const avant = lire();
  jouer(glisser(HUMEUR, 'ombre'));
  expect(heros().jauges).toEqual({ [HUMEUR]: { score: -1 } });
  expect(banc.getState().party[1].jauges).toBeUndefined();
  expect(lire()).toEqual([avant[0] - 20, avant[1] - 10, avant[2] - 1, avant[3] - 2]);
  expect(faitsDe(banc.getState().journal)).toEqual([expect.objectContaining({ genre: 'jauge', cible: heros().id, valeur: -1, total: -1, bande: { id: 'sombre', nom: 'Sombre' } })]);
  expect(ficheDuPorteur(banc.getState(), heros().id)!.jauges).toEqual([{ id: HUMEUR, libelle: 'Humeur du banc', score: -1, palier: 'Sombre', effets: paliers[0].passive }]);
  const etat = banc.getState();
  const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), { fiche: { porteur: heros().id } }, null, []);
  expect(zones['fiche.porteur'][0].elements.find((e) => e.id === `jauge/${HUMEUR}`)).toMatchObject({ type: 'puce', libelle: 'Humeur du banc', valeur: '-1', detail: 'Sombre' });
  jouer(glisser(HUMEUR, 'lumiere'));
  expect(lire()).toEqual(avant);
});

it('`compare` lit le score, sa base sans état', () => {
  const si = (op: string, value: number) => evalCondition(
    parserSousCatalogue(conditionSchema, { kind: 'compare', subject: { who: 'target', jauge: { id: HUMEUR } }, op, value }, catalogueDuProcessus()).data!,
    conditionLockCtx(heros()), catalogueDuProcessus());
  expect([si('==', 0), si('<', 0)]).toEqual([true, false]);
  jouer(glisser(HUMEUR, 'ombre'));
  expect([si('==', 0), si('<', 0)]).toEqual([false, true]);
});

it('à cadence, un facteur se note et se tire à l’échéance du mois', () => {
  const debut = aLaDate(10);
  jouer(glisser(LUNE, 'ombre'));
  expect(heros().jauges![LUNE]).toEqual({ score: 0, depuis: debut, notes: ['ombre'] });
  passer(5);
  expect(heros().jauges![LUNE].score).toBe(0);
  passer(40);
  expect(heros().jauges![LUNE]).toEqual({ score: -1, depuis: expect.any(Number) });
});

it('à cadence, une op jouée sans horloge laisse la période s’ouvrir au premier entretien', () => {
  const debut = aLaDate(10);
  applyOps(heros(), [glisser(LUNE, 'ombre') as never], { idNeuf: idsDeTest, auteurId: null });
  expect(heros().jauges![LUNE]).toEqual({ score: 0, notes: ['ombre'] });
  passer(1);
  expect(heros().jauges![LUNE]).toEqual({ score: 0, depuis: minuitApres(debut), notes: ['ombre'] });
  passer(40);
  expect(heros().jauges![LUNE].score).toBe(-1);
});

it('un détenu tire aussi sa jauge à l’échéance', () => {
  aLaDate(10);
  const etat = { score: 0, depuis: banc.getState().gameTime, notes: ['ombre'] };
  const [anna, bruno] = banc.getState().party;
  banc.setState({ party: [anna], detenus: [{ heros: { ...bruno, jauges: { [LUNE]: etat } }, compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, lieu: { lieu: 'bourg-du-banc' as never }, geole: 'poste', gravite: 1 as never, depuis: banc.getState().gameTime }] });
  passer(45);
  expect(banc.getState().detenus[0].heros.jauges![LUNE].score).toBe(-1);
});

it('une jauge se joue sur son porteur seul, et se compare sur un personnage comme sur le Navire', () => {
  const feuille = (on: string, jauge: string) => parserSousCatalogue(mecaniqueDe(REGIMES_DE_SCENE).effectOp, { type: 'ops', on, ops: [{ op: 'jauge', jauge: { id: jauge }, delta: pas(1) }] }, catalogueDuProcessus()).error?.issues.map((i) => i.path) ?? [];
  expect([feuille('heros', HUMEUR), feuille('navire', 'humeur-de-manann')]).toEqual([[], []]);
  expect([feuille('navire', HUMEUR), feuille('heros', 'humeur-de-manann')]).toEqual([[['ops', 0, 'jauge', 'id']], [['ops', 0, 'jauge', 'id']]]);
  const tirer = (on: string, table: string) => parserSousCatalogue(mecaniqueDe(REGIMES_DE_SCENE).effectOp, { type: 'ops', on, ops: [{ op: 'rollTable', table: { id: table } }] }, catalogueDuProcessus()).error?.issues.map((i) => i.path) ?? [];
  for (const table of [TABLE, TABLE_EN_LIGNE, TABLE_A_SEUIL]) expect([tirer('heros', table), tirer('navire', table)], table).toEqual([[], [['ops', 0, 'table', 'id']]]);
  const refus = (schema: Parameters<typeof parserSousCatalogue>[0], v: object) => parserSousCatalogue(schema, v, catalogueDuProcessus()).success;
  expect(refus(OP_DEFS.jauge, { op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: pas(1) })).toBe(false);
  expect(refus(conditionSchema, { kind: 'compare', subject: { who: 'target', jauge: { id: 'humeur-de-manann' } }, op: '>', value: 0 })).toBe(true);
});
