/** EER p.37-38 ; DPG p.80, p.109-110 */
import type { RiverWindDirId } from '../data/schemas/defs/river-navigation';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { dawnMinute, duskMinute, minutesUntilNext, MINUTES_PER_DAY } from './clock';
import type { DiceSpec } from './dice';
import { basculesDeForce } from './forceDuVent';
import { navigationFluviale, riverForces } from './riverNavigation';
import type { CargoOverload } from './seaVoyage';
import type { PropulsionDuNavire } from './shipBuild';
import { possesses } from './skills';
import { palierDuJet } from './tests';
import type { Combatant, LigneDeDR } from './types';

type AirNavigationData = Catalogue['air-navigation.json'];
type Carburant = PropulsionDuNavire['carburant'];

/** Une cellule du tableau des vents en vol. EER p.37 */
export type EffetDuVentEnVol = AirNavigationData['effets'][string][RiverWindDirId];

export const navigationAerienne = (cat: Catalogue): AirNavigationData => garanti(cat['air-navigation.json'], 'air-navigation.json', 'document air-navigation.json');

// ── Vent ─────────────────────────────────────────────────────────────────────────────────────────

/** L'effet en vol du vent de force `force` venu de `dir`. EER p.37. PUR. */
export const effetDuVentEnVol = (force: string, dir: RiverWindDirId, cat: Catalogue): EffetDuVentEnVol =>
  garanti(navigationAerienne(cat).effets[force], force, 'force de vent en vol')[dir];

const MIDI = MINUTES_PER_DAY / 2;
const MINUIT = 0;

/** L'heure de la revue du vent qui suit `minute` : aube, midi, crépuscule ou minuit. EER p.37. PUR. */
export const prochaineRevueDuVent = (minute: number, cat: Catalogue = catalogueDuProcessus()): number =>
  minute + Math.min(...[dawnMinute(cat), MIDI, duskMinute(cat), MINUIT].map((heure) => minutesUntilNext(minute, heure) || MINUTES_PER_DAY));

/** La force du vent après une revue, sur ses deux d10 déjà jetés : `revue` dit si elle change, `sens` si elle forcit.
 *  EER p.37. PUR. */
export function forceApresLaRevue(force: string, { revue, sens }: { revue: number; sens: number }, cat: Catalogue): string {
  const des = [revue, sens];
  return basculesDeForce(riverForces(cat), force, navigationFluviale(cat).windTickThreshold, 1, () => garanti(des.shift(), force, 'd10 de la revue du vent'));
}

/** Ce que le guetteur annonce de la revue qui mène le vent de `avant` à `apres`. EER p.37. PUR. */
export function annonceDuGuetteur(avant: string, apres: string, cat: Catalogue): 'forcit' | 'faiblit' | 'tient' {
  const forces = riverForces(cat);
  const ecart = forces.indexOf(apres) - forces.indexOf(avant);
  if (ecart === 0) return 'tient';
  return ecart > 0 ? 'forcit' : 'faiblit';
}

// ── Tranche ──────────────────────────────────────────────────────────────────────────────────────

/** Les km d'une tranche de `heures` au Mouvement `m`, le vent y mettant son `pourcentage`, 0 au moins. EER p.37. PUR. */
export const kmDeLaTranche = (m: number, heures: number, pourcentage = 0): number => Math.max(0, m * heures * (1 + pourcentage / 100));

/** L'Enc brûlé depuis le plein après `minutes` de marche, toute unité entamée comptée. EER p.38 */
const brule = (cargaison: NonNullable<NonNullable<Carburant>['cargaison']>, heures: number, minutes: number): number =>
  Math.ceil((cargaison.enc * minutes) / (heures * 60));

/** L'Enc que brûlent `minutes` de marche après `deja` minutes : le total de la marche ne dépend pas de son découpage ; 0
 *  sans cargaison à brûler. EER p.38. PUR. */
export const carburantBrule = (carburant: Carburant, deja: number, minutes: number): number =>
  (carburant?.cargaison ? brule(carburant.cargaison, carburant.heures, deja + minutes) - brule(carburant.cargaison, carburant.heures, deja) : 0);

/** Les minutes de marche qui restent après `deja`, `soute` Enc de carburant en cale, ou le réservoir ; sans borne pour une
 *  propulsion sans carburant. EER p.38 ; DPG p.109-110. PUR. */
export function autonomie(carburant: Carburant, deja: number, soute: number): number {
  if (!carburant) return Infinity;
  const { heures, cargaison } = carburant;
  const total = cargaison ? Math.floor(((brule(cargaison, heures, deja) + soute) * heures * 60) / cargaison.enc) : heures * 60;
  return Math.max(0, total - deja);
}

// ── Pilotage ─────────────────────────────────────────────────────────────────────────────────────

/** Les lignes de DR du pilote `pilote` de l'aéronef `vehicleId` sous la `surcharge` de sa cale. EER p.37 ; DPG p.105. PUR. */
export function lignesDeDRDuPilote(pilote: Combatant, vehicleId: string, surcharge: CargoOverload, cat: Catalogue): LigneDeDR[] {
  const savoir = entreeDe('vehicles', vehicleId, cat)?.ship?.savoirDuPilote;
  const lignes: LigneDeDR[] = [];
  if (savoir && !possesses(pilote, savoir.competence, cat))
    lignes.push({ label: t('air.sansLaCompetence', { competence: refLabel('skills', savoir.competence, undefined, cat) }), dr: savoir.dr, famille: 'circonstance', ref: { category: 'skills', id: savoir.competence.id } });
  if (surcharge.drDeManoeuvre !== 0)
    lignes.push({ label: surcharge.label, dr: surcharge.drDeManoeuvre, famille: 'circonstance', ref: { category: 'airNavigation', id: 'airNavigation' } });
  return lignes;
}

/** Ce que coûte un décollage ou un atterrissage raté : les heures perdues, et à l'Échec stupéfiant le dé des Dégâts de
 *  coque. DPG p.80. PUR. */
export function issueDuVolRate(echec: { sl: number; roll: number }, cat: Catalogue): { heures: number; degatsDeCoque?: DiceSpec } {
  const { heuresParDR, heuresAuMoins, degatsDeCoque } = navigationAerienne(cat).rate;
  return {
    heures: Math.max(heuresAuMoins, heuresParDR * -echec.sl),
    ...(palierDuJet(echec.sl, echec.roll, cat) === 'stupefiant' ? { degatsDeCoque: degatsDeCoque.dice } : {}),
  };
}
