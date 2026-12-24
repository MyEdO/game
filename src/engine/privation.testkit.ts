/**
 * Les privations de nourriture et d'eau jouées sans fenêtre : le Test que l'entretien diffère, puis les dés que l'échec
 * demande (`deDuProchainEchec`), tirés sur le `rng` du test. LDB 18 l.338-342 ; CRB 037 l.63-67
 */
import type { Combatant, UpkeepDeferTest } from './types';
import { makeRNG, rollDice, type RNG } from './dice';
import { perteSansCritique } from './conditions';
import { rollTest } from './tests';
import {
  appliquerLeTestDePrivation, dailyFoodUpkeep, dailyWaterUpkeep, DE_DE_L_ENDURANCE_PERDUE, deDuProchainEchec, perdreLEndurance,
  type Besoin, type GardeManger,
} from './provisions';
import { garanti } from '../lib/garanti';
import { faitsDe, type Applique } from './faits';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { applyOps } from './ops';
import { idsDeTest } from './idsDeTest.testkit';

/** `c`, ses vivres et son eau assurés sans fin, comme ceux de son groupe : un banc qui laisse passer des semaines n'y joue
 *  aucune privation. Lustria 88 l.62-68 */
export function nourri(c: Combatant): Combatant {
  applyOps(c, [{ op: 'vivresAssures' }], { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1) });
  return c;
}

/** L'issue du Test de `besoin` de `c`, ou `echecs` échecs imposés : ses entrées, et les Dégâts encaissés (`damage`). */
export function testDePrivation(c: Combatant, besoin: Besoin, issue: boolean | { echecs: number }, rng: RNG, cat: Catalogue = catalogueDuProcessus()): { log: Applique; damage: number } {
  const log: Applique = [];
  const fois = typeof issue === 'boolean' ? 1 : issue.echecs;
  for (let i = 0; i < fois && !c.dead; i++) {
    const de = issue === true ? null : deDuProchainEchec(c, besoin);
    const r = appliquerLeTestDePrivation(c, besoin, typeof issue === 'boolean' ? issue : 'impose', de && rollDice(de, rng), cat, perteSansCritique(cat));
    log.push(...r.log);
    if (r.perdLEndurance) log.push(...perdreLEndurance(c, rollDice(DE_DE_L_ENDURANCE_PERDUE, rng), cat));
  }
  const damage = faitsDe(log).reduce((n, f) => (f.genre === 'blessures' && f.mitigation ? n - f.valeur : n), 0);
  return { log, damage };
}

/** Le Test qu'un jour diffère : le besoin, la cible jugée et son issue. */
type TestJoue = { besoin: Besoin; cible: number; reussi: boolean };

function jouerLeJour<R extends { log: Applique | object[] }>(c: Combatant, jour: (defer: UpkeepDeferTest) => R, rng: RNG, cat: Catalogue): R & { damage: number; test?: TestJoue } {
  let differe: Parameters<UpkeepDeferTest>[0] | undefined;
  const r = jour((spec) => { differe = spec; });
  if (!differe) return { ...r, damage: 0 };
  const somme = (l: readonly { value?: number; dr?: number }[] | undefined, cle: 'value' | 'dr') => (l ?? []).reduce((n, m) => n + (m[cle] ?? 0), 0);
  const jet = rollTest({ porteur: c.id, teste: { skill: { id: 'resistance' } } }, garanti(differe.base, differe.kind, 'valeur du Test'), garanti(differe.difficulty, differe.kind, 'Difficulté du Test'), rng, somme(differe.mods, 'value'), undefined, cat, [], somme(differe.modsDR, 'dr'));
  const besoin = differe.kind as Besoin;
  const issue = testDePrivation(c, besoin, jet.success, rng, cat);
  return { ...r, log: [...r.log, ...issue.log], damage: issue.damage, test: { besoin, cible: jet.target, reussi: jet.success } };
}

/** Un jour de nourriture (`dailyFoodUpkeep`), son Test joué ; `joursEntreLesTests`, le rythme que le trajet impose. */
export const jourDeVivres = (c: Combatant, gardeManger: GardeManger, resVal: number, rng: RNG, cat: Catalogue = catalogueDuProcessus(), joursEntreLesTests?: number) =>
  jouerLeJour(c, (defer) => dailyFoodUpkeep(c, gardeManger, resVal, defer, cat, joursEntreLesTests), rng, cat);

/** Un jour d'eau (`dailyWaterUpkeep`), son Test joué. */
export const jourDEau = (c: Combatant, eau: boolean, resVal: number, rng: RNG, cat: Catalogue = catalogueDuProcessus()) =>
  jouerLeJour(c, (defer) => dailyWaterUpkeep(c, eau, resVal, defer, cat), rng, cat);
