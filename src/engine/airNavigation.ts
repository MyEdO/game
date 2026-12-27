/** EER 014 l.7-45 ; DPG 21 l.31-33 ; DPG 29 l.21-66 */
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { cargoTotalEnc, type CargoLot } from './cargo';
import { dawnMinute, duskMinute, minutesUntilNext, MINUTES_PER_DAY } from './clock';
import { ligneDeSurcharge, premiereVoie, procedureDeLaVoie } from './coque';
import type { DiceSpec } from './dice';
import { basculesDeForce } from './forceDuVent';
import { riverForces } from './riverNavigation';
import type { CargoOverload } from './seaVoyage';
import type { PropulsionDuNavire } from './shipBuild';
import { entreeDuCritiqueDeNavire } from './critiquesAuRegistre';
import { drDuCritiqueDeNavire, navigationSousSesEtats } from './shipCritical';
import { possesses } from './skills';
import { palierDuJet } from './tests';
import type { Combatant, LigneDeDR } from './types';

type AirNavigationData = Catalogue['air-navigation.json'];
type Carburant = PropulsionDuNavire['carburant'];

/** Une cellule du tableau des vents en vol. EER 014 l.17-23 */
export type EffetDuVentEnVol = AirNavigationData['effets'][string][RiverWindDirId];

/** Le barème de la navigation aérienne de la partie : vents, pilotage, carburant, remorquage. EER 014 l.7-43. PUR. */
export const navigationAerienne = (cat: Catalogue): AirNavigationData => garanti(cat['air-navigation.json'], 'air-navigation.json', 'document air-navigation.json');

/** `vehicleId` prend-il l'air : sa première voie est de procédure `air`. DPG 29 l.29-36. PUR. */
export const estUnAeronef = (vehicleId: string | undefined, cat: Catalogue): boolean => procedureDeLaVoie(premiereVoie(vehicleId, cat), cat) === 'air';

// ── Vent ─────────────────────────────────────────────────────────────────────────────────────────

/** L'effet en vol du vent de force `force` venu de `dir`. EER 014 l.17-23. PUR. */
export const effetDuVentEnVol = (force: string, dir: RiverWindDirId, cat: Catalogue): EffetDuVentEnVol =>
  garanti(navigationAerienne(cat).effets[force], force, 'force de vent en vol')[dir];

/** Les pieds d'un yard. DPG 27 l.115 */
export const PIEDS_PAR_YARD = 3;

const MIDI = MINUTES_PER_DAY / 2;
const MINUIT = 0;

/** L'heure de la revue du vent qui suit `minute` : aube, midi, crépuscule ou minuit. EER 014 l.13. PUR. */
export const prochaineRevueDuVent = (minute: number, cat: Catalogue = catalogueDuProcessus()): number =>
  minute + Math.min(...[dawnMinute(cat), MIDI, duskMinute(cat), MINUIT].map((heure) => minutesUntilNext(minute, heure) || MINUTES_PER_DAY));

/** La force du vent qui change d'un cran, `forcit` ou non. EER 014 l.13 ; MSRC 07 l.21. PUR. */
export const forceApresLaBascule = (force: string, forcit: boolean, cat: Catalogue): string => basculesDeForce(riverForces(cat), force, [forcit]);

/** Le vent de force `force` peut-il aller dans les deux sens ? MSRC 07 l.21. PUR. */
export const deuxSensPossibles = (force: string, cat: Catalogue): boolean =>
  forceApresLaBascule(force, true, cat) !== forceApresLaBascule(force, false, cat);

/** Un cran de plus ferait-il du vent une tempête ? EER 014 l.13, l.23. PUR. */
export const tempeteEnVue = (force: string, dir: RiverWindDirId, cat: Catalogue): boolean =>
  !effetDuVentEnVol(force, dir, cat).tempete && !!effetDuVentEnVol(forceApresLaBascule(force, true, cat), dir, cat).tempete;

// ── Tranche ──────────────────────────────────────────────────────────────────────────────────────

/** Les km d'une tranche de `heures` au Mouvement `m`, le vent y mettant son `pourcentage`, 0 au moins. EER 014 l.17-23. PUR. */
export const kmDeLaTranche = (m: number, heures: number, pourcentage = 0): number => Math.max(0, m * heures * (1 + pourcentage / 100));

/** L'Enc brûlé depuis le plein après `minutes` de marche, toute unité entamée comptée. EER 014 l.43 */
const brule = (cargaison: NonNullable<NonNullable<Carburant>['cargaison']>, heures: number, minutes: number): number =>
  Math.ceil((cargaison.enc * minutes) / (heures * 60));

/** L'Enc que brûlent `minutes` de marche après `deja` minutes : le total de la marche ne dépend pas de son découpage ; 0
 *  sans cargaison à brûler. EER 014 l.43. PUR. */
export const carburantBrule = (carburant: Carburant, deja: number, minutes: number): number =>
  (carburant?.cargaison ? brule(carburant.cargaison, carburant.heures, deja + minutes) - brule(carburant.cargaison, carburant.heures, deja) : 0);

/** Les minutes de marche qui restent après `deja`, `soute` Enc de carburant en cale, ou le réservoir ; sans borne pour une
 *  propulsion sans carburant. EER 014 l.43 ; DPG 29 l.52, l.66. PUR. */
export function autonomie(carburant: Carburant, deja: number, soute: number): number {
  if (!carburant) return Infinity;
  const { heures, cargaison } = carburant;
  const total = cargaison ? Math.floor(((brule(cargaison, heures, deja) + soute) * heures * 60) / cargaison.enc) : heures * 60;
  return Math.max(0, total - deja);
}

/** `autonomie` sur la cale `cale` : ce qui y reste de la cargaison brûlée. EER 014 l.43. PUR. */
export const autonomieDeLaCale = (carburant: Carburant, deja: number, cale: readonly CargoLot[] | undefined): number =>
  autonomie(carburant, deja, carburant?.cargaison ? cargoTotalEnc(cale ?? [], carburant.cargaison.cargaison.id) : 0);

/** Un feu qui brûle en vol : son carburant, les minutes qu'il a déjà comptées, et combien lui en compte une minute de vol. */
export interface Consommation { carburant: Carburant; deja: number; facteur: number }

/** Ce que brûle à `altitude`, en plus de la marche, l'appareil dont le moteur brûle `carburant`, après `deja` minutes comptées
 *  par tranche ; `undefined` sans cargaison brûlée, ou assez bas. EER 014 l.45. PUR. */
export function consommationDAltitude(carburant: Carburant, altitude: number, deja: number, cat: Catalogue): Consommation | undefined {
  const { audelaDe, tranche, encParHeure } = navigationAerienne(cat).hauteAltitude;
  if (!carburant?.cargaison || altitude <= audelaDe) return undefined;
  return { carburant: { heures: 1, cargaison: { cargaison: carburant.cargaison.cargaison, enc: encParHeure } }, deja, facteur: Math.ceil((altitude - audelaDe) / tranche) };
}

/** L'Enc que `minutes` de vol brûlent aux feux `feux`. EER 014 l.43-45. PUR. */
export const encBrule = (feux: readonly Consommation[], minutes: number): number =>
  feux.reduce((enc, { carburant, deja, facteur }) => enc + carburantBrule(carburant, deja, minutes * facteur), 0);

/** Les minutes de vol que tiennent ensemble les feux `feux`, qui brûlent la même marchandise de la cale `cale`. EER 014 l.43-45. PUR. */
export function minutesDeVol(feux: readonly Consommation[], cale: readonly CargoLot[] | undefined): number {
  let max = Math.min(...feux.map(({ carburant, deja, facteur }) => Math.floor(autonomieDeLaCale(carburant, deja, cale) / facteur)));
  const cargaison = feux.find((f) => f.carburant?.cargaison)?.carburant?.cargaison?.cargaison.id;
  if (!cargaison) return max;
  const soute = cargoTotalEnc(cale ?? [], cargaison);
  let min = 0;
  while (min < max) {
    const milieu = Math.ceil((min + max) / 2);
    if (encBrule(feux, milieu) <= soute) min = milieu;
    else max = milieu - 1;
  }
  return min;
}

/** Les minutes du réservoir que `tirs`, le nombre de tirs de la pièce qui en boit la vapeur, lui ôte après `deja` minutes de
 *  marche : la part de l'usage répété, une seule fois, au tir qui le fait naître. DPG 29 l.52. PUR. */
export function vapeurPerdue(carburant: Carburant, deja: number, tirs: number, cat: Catalogue): number {
  if (!carburant?.vapeurDUnePiece || tirs !== navigationAerienne(cat).canonAVapeur.tirs) return 0;
  return Math.round(autonomie(carburant, deja, 0) * (1 - carburant.vapeurDUnePiece.heures / carburant.heures));
}

// ── Pilotage ─────────────────────────────────────────────────────────────────────────────────────

/** Les lignes de DR du pilote `pilote` de l'aéronef `coque` à son Test de la Compétence `competence`, sous la `surcharge` de sa
 *  cale et ses Critiques. EER 014 l.7, l.37, l.99 ; DPG 28 l.19. PUR. */
export function lignesDeDRDuPilote(
  pilote: Combatant, coque: Pick<Combatant, 'creatureId' | 'critEntriesSuffered' | 'conditions'>, competence: string, surcharge: CargoOverload, cat: Catalogue,
): LigneDeDR[] {
  const savoir = entreeDe('vehicles', coque.creatureId, cat)?.ship?.savoirDuPilote;
  const lignes: LigneDeDR[] = [];
  if (savoir && !possesses(pilote, savoir.competence, cat))
    lignes.push({ label: t('air.sansLaCompetence', { competence: refLabel('skills', savoir.competence, undefined, cat) }), dr: savoir.dr, famille: 'circonstance', ref: { category: 'skills', id: savoir.competence.id } });
  lignes.push(...ligneDeSurcharge(surcharge, { category: 'airNavigation', id: 'airNavigation' }));
  for (const cle of coque.critEntriesSuffered ?? []) {
    const dr = drDuCritiqueDeNavire({ critEntriesSuffered: [cle], conditions: [] }, { id: competence }, cat);
    const { id, label } = entreeDuCritiqueDeNavire(cle, cat).entree;
    if (dr !== 0) lignes.push({ label, dr, famille: 'circonstance', ref: { category: 'rangeesDeCritiqueDeCoque', id } });
  }
  return [...lignes, ...navigationSousSesEtats(coque, { id: competence }, cat)];
}

/** Ce que coûte un décollage ou un atterrissage raté : les heures perdues, et à l'Échec stupéfiant le dé des Dégâts de
 *  coque ; `roll`, le dé raté, `null` sans lui. DPG 29 l.21. PUR. */
export function issueDuVolRate(echec: { sl: number; roll: number | null }, cat: Catalogue): { heures: number; degatsDeCoque?: DiceSpec } {
  const { heuresParDR, heuresAuMoins, degatsDeCoque } = navigationAerienne(cat).rate;
  return {
    heures: Math.max(heuresAuMoins, heuresParDR * -echec.sl),
    ...(palierDuJet(echec.sl, echec.roll, cat) === 'stupefiant' ? { degatsDeCoque: degatsDeCoque.dice } : {}),
  };
}
