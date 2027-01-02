/**
 * LES CIRCONSTANCES DES VENTS : ce que les Vents de magie trouvent là où se tient un lanceur, que lisent les modificateurs de son
 * Domaine (`domainWindDR`). Le mois, le ciel et le milieu les déclarent dans leur donnée (`circonstance`) ; le lieu, sa région et un
 * effet les ajoutent. VDM 23 l.25-33 ; VDM 29 l.21-25 ; VDM 35 l.21-23 ; VDM 41 l.31 ; VDM 47 l.23 ; VDM 53 l.23 ; VDM 59 l.27 ; VDM 65 l.23-25
 */
import type { Jeu } from './etat';
import type { CirconstanceDuVent } from '../engine/domainAttributes';
import type { Combatant } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { degreDuCiel } from '../engine/ciel';
import { isNight, toDate } from '../engine/clock';
import { tailleEcrite } from '../engine/croissances';
import { casesDansLaPortee } from '../engine/grid';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { echelleDe } from '../geometry/grid';
import { cielAlentour, meteoDuLieu, type EtatDeLaMeteo } from './meteoDuLieu';
import { milieuxDuPorteur } from './milieuxDeLaCarte';
import { largeurDeLaFlammeM, propEnFeu } from './monde/decorVise';
import { distanceAuSol } from './monde/footprint';
import { lieuDuGroupe } from './worldMap';

/** Les villes et les cités, par Taille de lieu. VDM 65 l.23 */
const AGGLOMERATIONS: Readonly<Record<number, readonly CirconstanceDuVent[]>> = { 3: ['ville'], 4: ['cite'] };

/** La largeur (m) à partir de laquelle un feu du décor attire Aqshy : au-delà d'une torche ou d'une bougie. Valeur maison. VDM 59 l.27 */
const GRAND_FEU_M = 0.35;

export type EtatDesCirconstances = Parameters<typeof milieuxDuPorteur>[0] & Parameters<typeof lieuDuGroupe>[0] & EtatDeLaMeteo & Pick<Jeu, 'battle' | 'travelPlan' | 'gameTime'> & { readonly partyPos: Jeu['partyPos'] | null };

/** `lanceur` se tient-il dans la lumière d'un grand feu du décor de `scene` ? VDM 59 l.27 */
function presDUnFeu(etat: EtatDesCirconstances, scene: Jeu['scene'], lanceur: Combatant): boolean {
  const pos = etat.battle ? lanceur.pos : etat.partyPos, cat = catalogueDu(etat);
  return !!scene && !!pos && scene.entities.some((e) => {
    const feu = propEnFeu(scene, e, cat)?.light;
    return !!feu && largeurDeLaFlammeM(e, cat) >= GRAND_FEU_M && distanceAuSol(scene, { ...lanceur, pos }, { pos: e.pos }, cat) <= casesDansLaPortee(e.light?.radiusM ?? feu.radiusM, echelleDe(scene));
  });
}

/** Les circonstances des Vents où se tient `lanceur` sous `etat`, la scène du groupe étant `scene`, et `ajoutees` par son lieu, sa région et les effets. */
export function circonstancesDuVent(etat: EtatDesCirconstances, scene: Jeu['scene'], lanceur: Combatant, ajoutees: readonly CirconstanceDuVent[]): CirconstanceDuVent[] {
  const cat = catalogueDu(etat);
  const mois = collectionDuCatalogue('calendarMonths', cat).some((m) => m.circonstance) ? toDate(etat.gameTime, cat).mois : undefined;
  const { temps, visibilite, vent } = meteoDuLieu({ ...etat, scene });
  const visible = cielAlentour(etat, lanceur, 'visibilite', visibilite), souffle = cielAlentour(etat, lanceur, 'vent', vent);
  const lieu = lieuDuGroupe(etat), taille = lieu && tailleEcrite(lieu), sauvage = scene?.environment === 'sauvage';
  const duCiel = [entreeDe('weatherConditions', temps, cat), visible && degreDuCiel('visibilite', visible, cat), souffle && degreDuCiel('vent', souffle, cat)]
    .flatMap((x): CirconstanceDuVent | readonly CirconstanceDuVent[] => (x && x.circonstance) || []).filter((c) => c !== 'temps-ensoleille' || !isNight(etat.gameTime));
  return [...new Set([
    ...ajoutees,
    ...duCiel,
    ...[entreeDe('calendarMonths', mois?.id, cat), ...milieuxDuPorteur(etat, lanceur.id).map((m) => entreeDe('milieux', m, cat))].flatMap((x): CirconstanceDuVent | readonly CirconstanceDuVent[] => x?.circonstance ?? []),
    ...(lieu?.port ? ['eau-abondante' as const] : []),
    ...(sauvage ? ['pleine-nature' as const] : taille === undefined ? [] : AGGLOMERATIONS[taille] ?? []),
    ...(etat.travelPlan?.air ? ['en-vol' as const] : []),
    ...(presDUnFeu(etat, scene, lanceur) ? ['feu-proche' as const] : []),
  ])];
}
