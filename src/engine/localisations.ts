import type { CritTableKey } from '../data/schemas/catalogue/criticals';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { Main } from './types';

/** Localisations d'impact. LDB 13 l.140-145. */
export const LOCALISATIONS_DE_COUP = ['tete', 'brasG', 'brasD', 'corps', 'jambeG', 'jambeD'] as const;
/** Une Localisation de la table d'impact. */
export type HitLocation = (typeof LOCALISATIONS_DE_COUP)[number];

/** Le bras de chaque main : tout le monde est droitier, la main directrice au bras droit. #153 */
const BRAS_DE_LA_MAIN = { main: 'brasD', secondaire: 'brasG' } as const satisfies Record<Main, HitLocation>;

/** Le bras qui porte la main `main`. #153 */
export function brasDeLaMain(main: Main): HitLocation {
  return BRAS_DE_LA_MAIN[main];
}

/** La main que porte le bras `loc` ; aucune pour une autre Localisation. #153 */
export function mainDuBras(loc: HitLocation | undefined): Main | undefined {
  return (Object.keys(BRAS_DE_LA_MAIN) as Main[]).find((m) => BRAS_DE_LA_MAIN[m] === loc);
}

/** Le membre qui a porté l'attaque : la tête d'une morsure ou d'un coup de cornes, une jambe d'un piétinement, le bras
 *  de la main de l'arme tenue ou des mains nues. LRCC 23 l.245 ; maison (#6026) : la jambe droite, le bras directeur
 *  d'une arme sans main, le Corps des autres familles d'attaque. */
export function membreDeLAttaque(attackKind: string | undefined, main: Main | undefined): HitLocation {
  if (attackKind === 'morsure' || attackKind === 'cornes') return 'tete';
  if (attackKind === 'pietinement') return 'jambeD';
  if (attackKind === undefined || attackKind === 'arme') return brasDeLaMain(main ?? 'main');
  return 'corps';
}

/** La Localisation d'une zone sans côté (`critTableSchema`) : le bras directeur (#153) ; maison (#6026) : la jambe droite.
 *  Lustria 79 l.105 */
export function localisationDeLaZone(zone: CritTableKey): HitLocation {
  if (zone === 'bras') return brasDeLaMain('main');
  if (zone === 'jambe') return 'jambeD';
  return zone;
}

/** Étiquette FR de chaque Localisation d'un corps humanoïde. LDB 13 l.140-145 */
export const HIT_LOCATION_LABELS: Record<HitLocation, PlayerText> = {
  tete: t('hitloc.tete'),
  brasG: t('hitloc.brasG'),
  brasD: t('hitloc.brasD'),
  corps: t('hitloc.corps'),
  jambeG: t('hitloc.jambeG'),
  jambeD: t('hitloc.jambeD'),
};

/**
 * Forme du corps d'une créature, pour la LOCALISATION d'impact (LDB « Point d'Impact des Créatures »
 * p.312). Humanoïde/quadrupède/oiseau partagent le Tableau humanoïde (p.159) — seules les ÉTIQUETTES
 * changent (quadrupède : membres antérieurs/postérieurs ; oiseau : ailes) et les Tableaux de Critiques
 * sont les mêmes. Serpent & araignée utilisent les « Localisations Alternatives » (p.312) ; centaure et tentacules, les
 * tables de BNO p.8. `bipede` : deux jambes, aucun bras ; `apode` : deux bras, aucune jambe. #6450
 */
export const FORMES_DE_PERSONNAGE = ['humanoide', 'quadrupede', 'oiseau', 'serpent', 'araignee', 'centaure', 'tentacules', 'bipede', 'apode'] as const;
/** La table de Localisation d'une espèce, que son plan de bestiaire déclare (`planDeBestiaire.localisations`). LDB 76 l.15-29 */
export type FormeDePersonnage = (typeof FORMES_DE_PERSONNAGE)[number];
export type BodyShape = FormeDePersonnage | 'vehicule' | 'structure' | 'engin' | 'objet' | 'army';

/** Étiquettes de localisation propres à une forme (surchargent HIT_LOCATION_LABELS ; LDB 76 l.17-29).
 *  `vehicule` (véhicule/embarcation à coque — EDOC 7, MoR ch.5, MDG 13) : ses localisations
 *  (coque/gréement/roues/avirons…) sont PILOTÉES PAR DONNÉES (table par véhicule) : aucune étiquette en
 *  dur ici, et aucun chemin de résolution ne lit encore ces tables (#673 volet localisations, bloqué
 *  par l'extraction #678). */
export const BODY_SHAPE_LOC_LABELS: Record<BodyShape, Partial<Record<HitLocation, PlayerText>>> = {
  humanoide: {},
  quadrupede: { brasG: t('hitloc.quadrupede.brasG'), brasD: t('hitloc.quadrupede.brasD'), jambeG: t('hitloc.quadrupede.jambeG'), jambeD: t('hitloc.quadrupede.jambeD') },
  oiseau: { brasG: t('hitloc.oiseau.brasG'), brasD: t('hitloc.oiseau.brasD'), jambeG: t('hitloc.oiseau.jambeG'), jambeD: t('hitloc.oiseau.jambeD') },
  serpent: {}, // n'expose que Tête / Corps
  araignee: { jambeD: t('hitloc.araignee.jambeD'), corps: t('hitloc.araignee.corps') }, // n'expose que Tête / Pattes / Abdomen
  centaure: {},
  tentacules: { tete: t('hitloc.tentacules.tete'), brasD: t('hitloc.tentacules.brasD') }, // LDB 76 l.21
  bipede: {}, // n'expose que Tête / Corps / Jambes
  apode: {}, // n'expose que Tête / Bras / Corps
  vehicule: {}, // localisations data-driven (coque/gréement/…)
  structure: {}, // structure de siège (porte/mur/tour, ADE II 8) — pas de Tableau de Localisation propre
  engin: {}, // engin de siège (affût servi, AA 10 l.136-193) — INERTE, jamais de Localisation (isInanimate)
  objet: {}, // objet noté BE et B (EDO 11 l.91), jamais de Localisation (isInanimate)
  army: {}, // armée abstraite (Combat de masse, ADE II 8) : porte-Puissance inerte (wounds), jamais rendue ni localisée
};

/** Étiquette FR d'une localisation pour une forme de corps (LDB 76 l.17-29). Forme inconnue/absente de
 *  la table → libellés humanoïdes (`HIT_LOCATION_LABELS`), comme `hitLocationByShape` retombe sur
 *  `humanoide` — les deux jumeaux tolèrent une forme hors table. Ré-exportée par `combat.ts`. */
export function locationLabel(loc: HitLocation, shape: BodyShape = 'humanoide'): PlayerText {
  return BODY_SHAPE_LOC_LABELS[shape]?.[loc] ?? HIT_LOCATION_LABELS[loc];
}
