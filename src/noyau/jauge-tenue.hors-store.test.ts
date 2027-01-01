/**
 * Une jauge de personnage TENUE par un peuple sous une règle optionnelle, posée au catalogue pour des Nains : sa porte, ses
 * tranches d'âge, sa revue à l'interlude, son facteur reconnu au gain de Corruption, et ce que la fiche et le Codex en disent.
 */
import { beforeEach, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { conditionLockCtx } from '../engine/actorView';
import { createHero } from '../engine/character';
import { dayIndex, fromDate, MINUTES_PER_DAY } from '../engine/clock';
import { evalCondition } from '../engine/conditionsDuFlux';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { charDRBonusOf } from '../engine/ops/passifs';
import { entreeSansObjet, opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { sommeDesModificateursDR, type Combatant } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { redigerLEntree } from '../hote/journal';
import { projeter } from '../hote/projection';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { humanizeOp } from './codex/humanize';
import { categoryByKey } from './codex/registry';
import { gainCorruption } from './corruptionFlow';
import { ficheDuPorteur } from './ficheDuPorteur';
import { effectSourcesOf } from './triggeredEffects';
import { runDailyUpkeep } from './upkeep';

const source = { book: 'mer-des-griffes', page: 130 };
const [HUMEUR, LIBRE] = [idDeFixture('jauge', 'humeur-des-nains'), idDeFixture('jauge', 'humeur-de-tous')];
const REGLE = idDeFixture('regleOptionnelle', 'humeur-des-nains-du-banc');
const PEUPLE = idDeFixture('groupe', 'peuple-du-banc');
const pas = (sign: 1 | -1) => ({ sign, dice: { n: 0, sides: 10, plus: 1 } });
const force = (bonus: number) => ({ op: 'charDRBonus', characteristic: 'force', bonus });
const tire = (sign: 1 | -1) => ({ sign, dice: { n: 1, sides: 10, plus: 0 } });
const facteurs = [
  { id: 'ombre', label: 'Un acte d’ombre', effet: pas(-1), source }, { id: 'lumiere', label: 'Un acte de lumière', effet: pas(1), source },
  { id: 'chance', label: 'Un coup de chance', effet: tire(1), source }, { id: 'revers', label: 'Un revers', effet: tire(-1), source },
];
const parAge = [{ min: null, max: 50, passive: [force(-1)] }, { min: 51, max: 90, passive: [force(-2)] }, { min: 91, max: null, passive: [force(-3)] }];
const palier = (id: string, n: number, reste: object = {}) => ({ id, label: id, desc: id, min: n, max: n, source, ...reste });
const paliers = [palier('Sombre', -1, { parAge }), palier('Égal', 0), palier('Clair', 1)];
const JAUGE = { type: 'jauges', porteur: 'personnage', base: 0, cadence: { mois: 1 }, source, facteurs, paliers };
poserLeDataset('reglesOptionnelles', (livrees) => [
  { id: REGLE, type: 'reglesOptionnelles', label: 'Humeur des Nains', citation: 'MDG 78-81', group: 'Psychologie', kind: 'flag', default: false } as never,
  ...livrees,
]);
poserLeDataset('groups', (livres) => [{ id: PEUPLE, type: 'groups', label: 'Peuple du banc', inclut: ['nain'] } as never, ...livres]);
poserLeDataset('jauges', (livrees) => [
  { ...JAUGE, id: HUMEUR, label: 'Humeur des Nains', gatedByRule: { id: REGLE }, onlyGroups: [PEUPLE], revueA: 'aventure', effects: [
    { trigger: 'onGainDeCorruption', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'jauge', jauge: { id: HUMEUR }, facteur: { id: 'ombre' } }] } } },
  ] } as never,
  { ...JAUGE, id: LIBRE, label: 'Humeur de tous' } as never,
  ...livrees,
]);

let banc: Banc;
const nain = (): Combatant => banc.getState().party[0];
const humain = (): Combatant => banc.getState().party[1];
const cat = () => banc.getState().catalogue;
const noter = (facteur: string): GameOp => ({ op: 'jauge', jauge: { id: HUMEUR }, facteur: { id: facteur } }) as never;
const jouer = (c: Combatant, ...ops: GameOp[]) => applyOps(c, ops, { idNeuf: idsDeTest, auteurId: null, catalogue: cat() });
const poser = (c: Combatant, score: number, notes?: string[]): void => { c.jauges = { [HUMEUR]: { score, depuis: banc.getState().gameTime, ...(notes ? { notes } : {}) } }; };
const regler = (active: boolean): void => banc.recomposer(catalogueDuBanc({ [REGLE]: active }));
const forceDe = (c: Combatant) => sommeDesModificateursDR(charDRBonusOf(c, 'force', cat()));
beforeEach(() => {
  banc = ouvrirLeBanc();
  const debut = fromDate({ annee: 2512, mois: 'pflugzeit', jour: 10, heure: 12, minute: 0 });
  banc.setState({ gameTime: debut, lastUpkeepDay: dayIndex(debut), journal: [], party: ['nains', 'humains-reiklander'].map((speciesId, seed) => createHero({ idNeuf: idsDeTest, speciesId, careerId: 'soldat', label: speciesId, seed })) });
  regler(true);
});

it('la jauge se tient par le peuple, sous la règle : ses passifs, son score, ses ops et sa fiche', () => {
  const lire = (c: Combatant) => {
    const compare = evalCondition({ kind: 'compare', subject: { who: 'target', jauge: { id: HUMEUR } }, op: '<', value: 0 } as never, conditionLockCtx(c, cat()), cat());
    return [forceDe(c), compare, opSansObjet(c, noter('lumiere'), { catalogue: cat() } as never), ficheDuPorteur(banc.getState(), c.id)!.jauges.map((j) => j.score)];
  };
  const nonTenue = { op: 'jauge', jauge: HUMEUR, cause: 'nonTenue' };
  for (const c of [nain(), humain()]) { poser(c, -1); c.details = { ...c.details!, age: 30 }; }
  expect(lire(nain())).toEqual([-1, true, null, [-1]]);
  expect(lire(humain())).toEqual([0, false, nonTenue, []]);
  regler(false);
  expect(lire(nain())).toEqual([0, false, nonTenue, []]);
  const avant = structuredClone(nain().jauges);
  expect(jouer(nain(), noter('lumiere'))).toEqual([]);
  expect(nain().jauges).toEqual(avant);
  expect(redigerLEntree(entreeSansObjet(nain(), nonTenue as never))).toBe('nains, Humeur des Nains : sans objet pour ce personnage.');
});

it('la fiche montre dès sa base la jauge réservée à un peuple, une jauge libre une fois posée', () => {
  const montrees = () => ficheDuPorteur(banc.getState(), nain().id)!.jauges.map((j) => [j.id, j.score, j.palier]);
  expect(montrees()).toEqual([[HUMEUR, 0, 'Égal']]);
  nain().jauges = { [LIBRE]: { score: 1 } };
  expect(montrees()).toEqual([[HUMEUR, 0, 'Égal'], [LIBRE, 1, 'Clair']]);
});

it('le palier joue la tranche d’âge du porteur, bornes incluses, la première sans âge', () => {
  poser(nain(), -1);
  const a = (age?: number) => { nain().details = { ...nain().details!, age: age as number }; return forceDe(nain()); };
  expect([a(), a(50), a(51), a(90), a(91)]).toEqual([-1, -1, -2, -2, -3]);
  expect(ficheDuPorteur(banc.getState(), nain().id)!.jauges[0].effets).toEqual([force(-3)]);
});

it('le volet de la jauge dit les effets de la tranche tenue, le Codex ceux de toutes', () => {
  poser(nain(), -1);
  nain().details = { ...nain().details!, age: 60 };
  const etat = banc.getState();
  const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), { fiche: { porteur: nain().id, objet: `jauge/${HUMEUR}` } }, null, []);
  const dit = (n: number) => humanizeOp(force(n) as never, cat());
  const ecran = JSON.stringify(zones['fiche.objet']);
  expect([-1, -2, -3].map((n) => ecran.includes(JSON.stringify(dit(n))))).toEqual([false, true, false]);
  const fiche = categoryByKey('jauges')!.items.find((i) => i.id === HUMEUR)!;
  const sombre = fiche.sections!.find((s) => s.title.includes('Sombre'))!;
  expect(sombre.rows.flatMap((r) => (r.t === 'sub' ? [r.label] : []))).toEqual(['Âge ≤50', 'Âge 51–90', 'Âge 91+']);
  expect(sombre.rows).toHaveLength(1 + 2 * parAge.length);
});

it('les facteurs notés se tirent au mois, ou à l’interlude, qui rouvre la période', () => {
  const passer = (jours: number) => {
    banc.setState({ gameTime: banc.getState().gameTime + jours * MINUTES_PER_DAY });
    runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
  };
  poser(nain(), 0, ['ombre']);
  poser(humain(), 0, ['ombre']);
  passer(5);
  expect(nain().jauges![HUMEUR].score).toBe(0);
  passer(40);
  expect([nain(), humain()].map((c) => c.jauges![HUMEUR].score)).toEqual([-1, 0]);
  jouer(nain(), noter('lumiere'));
  nain().jauges![LIBRE] = { score: 0, depuis: banc.getState().gameTime, notes: ['ombre'] };
  const quand = banc.getState().gameTime;
  banc.setState({ journal: [] });
  banc.actions.ouvrirLInterlude(1);
  expect(nain().jauges).toEqual({ [HUMEUR]: { score: 0, depuis: quand }, [LIBRE]: { score: 0, depuis: quand, notes: ['ombre'] } });
  expect(banc.getState().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'jauge')).toEqual([
    expect.objectContaining({ fait: expect.objectContaining({ cible: nain().id, valeur: 1, total: 0, facteur: { id: 'lumiere', nom: 'Un acte de lumière' }, bande: { id: 'Égal', nom: 'Égal' } }) }),
  ]);
});

it('les dés d’un recalcul tombent à la porte de l’interlude, et la somme des facteurs déplace le score une fois (MDG 74 l.13)', () => {
  poser(nain(), 0, ['chance', 'ombre', 'revers']);
  banc.setState({ journal: [] });
  banc.actions.ouvrirLInterlude(1);
  const des = () => banc.getState().pendingCascade!.participants.filter((e) => e.kind === 'echeance-de-jauge');
  expect(des().map((e) => [e.actorId, e.meta?.facteurDeJauge])).toEqual([[nain().id, 'chance'], [nain().id, 'revers']]);
  expect(nain().jauges![HUMEUR]).toEqual({ score: 0, depuis: banc.getState().gameTime });
  const scores = [6, 5].map((face) => { avanceEtapeCascade(banc.getState, () => face); return nain().jauges![HUMEUR].score; });
  expect(scores).toEqual([0, 0]);
  const faits = banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'jauge' ? [[e.fait.facteur?.id, e.fait.valeur, e.fait.total, e.fait.bande?.id]] : []));
  expect(faits).toEqual([['ombre', -1, -1, undefined], ['chance', 6, 1, undefined], ['revers', -5, 0, undefined]]);
});

it('la Corruption gagnée note le facteur chez qui tient la jauge, une fois et une ligne', () => {
  const gagner = (c: Combatant) => gainCorruption(banc.getState, banc.setState, c, 1);
  const lignes = [...gagner(nain()), ...gagner(nain())];
  expect(nain().corruption).toBe(2);
  expect(nain().jauges![HUMEUR].notes).toEqual(['ombre']);
  expect(lignes.map((e) => e.sorte === 'fait' && e.fait.genre)).toEqual(['corruption', 'effet', 'corruption']);
  expect(lignes[1]).toMatchObject({ source: { entite: { kind: 'jauge', id: HUMEUR } } });
  gagner(humain());
  expect(humain().jauges).toBeUndefined();
  regler(false);
  nain().jauges = undefined;
  gagner(nain());
  expect(nain().jauges).toBeUndefined();
});

it('une jauge n’est source d’effets déclenchés que chez qui la tient', () => {
  const sources = () => [nain(), humain()].map((c) => effectSourcesOf(c, () => undefined, undefined, cat()).filter((s) => s.key === `jauge:${HUMEUR}`).length);
  expect(sources()).toEqual([1, 0]);
  regler(false);
  expect(sources()).toEqual([0, 0]);
});
