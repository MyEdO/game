/**
 * Une jauge de PERSONNAGE posée au catalogue, sans code propre : l'op `jauge` la déplace sur le héros visé, son palier donne
 * ses passifs aux Tests, `compare` en lit le score, sa cadence tire les facteurs notés, et la fiche la montre.
 */
import { beforeEach, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { conditionSchema, mecaniqueDe, OP_DEFS, REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique';
import { conditionLockCtx } from '../engine/actorView';
import { createHero } from '../engine/character';
import { fromDate } from '../engine/clock';
import { faitsDe } from '../engine/faits';
import { evalCondition } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { charDRBonusOf, skillDRBonus } from '../engine/ops';
import { testValue } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import { ficheDuPorteur } from './ficheDuPorteur';
import { runDailyUpkeep } from './upkeep';

const source = { book: 'mer-des-griffes', page: 130 };
const [HUMEUR, LUNE] = [idDeFixture('jauge', 'humeur-du-banc'), idDeFixture('jauge', 'lune-du-banc')];
const pas = (sign: 1 | -1) => ({ sign, dice: { n: 0, sides: 10, plus: 1 } });
const facteurs = [{ id: 'ombre', label: 'Un acte d’ombre', effect: pas(-1), source }, { id: 'lumiere', label: 'Un acte de lumière', effect: pas(1), source }];
const paliers = [
  { id: 'sombre', label: 'Sombre', desc: 'Sombre.', min: -1, max: -1, source, passive: [
    { op: 'skillMod', skill: { id: 'charme' }, mod: -10 }, { op: 'skillDRBonus', skill: { id: 'charme' }, bonus: -1 }, { op: 'charDRBonus', characteristic: 'force', bonus: -2 },
  ] },
  { id: 'clair', label: 'Clair', desc: 'Clair.', min: 0, max: null, source },
];
poserLeDataset('jauges', (livrees) => [
  { id: HUMEUR, type: 'jauges', label: 'Humeur du banc', porteur: 'personnage', base: 0, source, facteurs, paliers } as never,
  { id: LUNE, type: 'jauges', label: 'Lune du banc', porteur: 'personnage', base: 0, cadence: { mois: 1 }, source, facteurs, paliers } as never,
  ...livrees,
]);

let banc: Banc;
const heros = (): Combatant => banc.getState().party[0];
const jouer = (...ops: object[]) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: heros().id, ops: ops as never }]);
const glisser = (jauge: string, facteur: string) => ({ op: 'jauge', jauge: { id: jauge }, facteur: { id: facteur } });
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ journal: [], party: ['Anna', 'Bruno'].map((label, seed) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed })) });
});

it('un palier franchi pèse sur les Tests du héros visé, au nom du palier ; quitté, il ne pèse plus', () => {
  const charme = { skill: { id: 'charme' } };
  const lire = () => [testValue(heros(), charme), skillDRBonus(heros(), { id: 'charme' }), charDRBonusOf(heros(), 'force')];
  const avant = lire();
  jouer(glisser(HUMEUR, 'ombre'));
  expect(heros().jauges).toEqual({ [HUMEUR]: { score: -1 } });
  expect(banc.getState().party[1].jauges).toBeUndefined();
  expect(lire()).toEqual([avant[0] - 10, avant[1] - 1, avant[2] - 2]);
  expect(faitsDe(banc.getState().journal)).toEqual([expect.objectContaining({ genre: 'jauge', cible: heros().id, valeur: -1, total: -1, bande: { id: 'sombre', nom: 'Sombre' } })]);
  expect(ficheDuPorteur(banc.getState(), heros().id)!.jauges).toEqual([{ id: HUMEUR, libelle: 'Humeur du banc', score: -1, palier: 'Sombre' }]);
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
  const debut = fromDate({ year: 2512, mois: 2, day: 10, hour: 12, minute: 0 });
  banc.setState({ gameTime: debut, lastUpkeepDay: Math.floor(debut / 1440) });
  jouer(glisser(LUNE, 'ombre'));
  expect(heros().jauges![LUNE]).toEqual({ score: 0, depuis: debut, notes: ['ombre'] });
  const passer = (jours: number) => {
    banc.setState({ gameTime: banc.getState().gameTime + jours * 1440 });
    runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {} });
  };
  passer(5);
  expect(heros().jauges![LUNE].score).toBe(0);
  passer(40);
  expect(heros().jauges![LUNE]).toEqual({ score: -1, depuis: expect.any(Number) });
});

it('une jauge se joue sur son porteur seul, et se compare sur un personnage', () => {
  const feuille = (on: string, jauge: string) => parserSousCatalogue(mecaniqueDe(REGIMES_DE_SCENE).effectOp, { type: 'ops', on, ops: [{ op: 'jauge', jauge: { id: jauge }, delta: pas(1) }] }, catalogueDuProcessus()).error?.issues.map((i) => i.path) ?? [];
  expect([feuille('heros', HUMEUR), feuille('navire', 'humeur-de-manann')]).toEqual([[], []]);
  expect([feuille('navire', HUMEUR), feuille('heros', 'humeur-de-manann')]).toEqual([[['ops', 0, 'jauge', 'id']], [['ops', 0, 'jauge', 'id']]]);
  const refus = (schema: Parameters<typeof parserSousCatalogue>[0], v: object) => parserSousCatalogue(schema, v, catalogueDuProcessus()).success;
  expect(refus(OP_DEFS.jauge, { op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: pas(1) })).toBe(false);
  expect(refus(conditionSchema, { kind: 'compare', subject: { who: 'target', jauge: { id: 'humeur-de-manann' } }, op: '>', value: 0 })).toBe(false);
});
