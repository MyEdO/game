/**
 * LE NIVEAU D'UN ÉTABLISSEMENT (MyEdO/game#5479, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : le niveau atteint
 * que l'établissement porte dans la carte de l'état (`PlaceService.niveau`, absent au niveau 0), sa lecture `niveauDe`,
 * et l'Effet `developper`, qui le monte d'un niveau sur le prérequis du niveau suivant de sa sorte, sans rien payer : le
 * coût de ce niveau se paie par l'offre qui développe (`placeServices`).
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { carteAvecLeNoeud, refusDuNoeud, type PlaceService, type WorldMap } from './worldMap';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { NiveauDEtablissement } from '../data/schemas/grammaire/etablissement';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition } from '../engine/flowCore';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { conditionCtxDe } from './bourseFlow';
import { refusDesSejoursDus } from './lieuDeLaReserve';
import { t } from '../i18n';

/** L'établissement que désigne `ref` sur la carte `carte` ; `undefined` : `ref` ne désigne aucun établissement. */
const etablissementDe = (carte: WorldMap | null, ref: RefDeLieu): PlaceService | undefined =>
  (ref.etablissement === undefined ? undefined : carte?.places.find((p) => p.id === ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement));

/** Le niveau atteint de l'établissement `ref` de la carte de l'état `monde` ; 0 hors de tout établissement. */
export const niveauDe = (monde: Pick<Jeu, 'worldMap'>, ref: RefDeLieu): number => etablissementDe(monde.worldMap, ref)?.niveau ?? 0;

/** Le niveau suivant de l'établissement `service`, que sa sorte déclare ; `undefined` : il est au plus haut, ou sa sorte
 *  ne se développe pas. */
export const niveauSuivant = (service: Pick<PlaceService, 'kind' | 'niveau'>, cat: Catalogue): NiveauDEtablissement | undefined =>
  entreeDe('lieuxServices', service.kind.id, cat)?.niveaux?.[service.niveau ?? 0];

/** Pourquoi l'établissement `ref` ne monte pas d'un niveau : `ref` ne désigne aucun établissement de la carte de l'état, sa
 *  sorte n'a plus de niveau à lui donner, le prérequis de son niveau suivant est faux, ou ce niveau change le repos de
 *  logés dont une borne d'entretien reste due (`refusDesSejoursDus`) ; `null` : il monte. PUR. */
export function refusDeDevelopper(s: Jeu & Partial<CatalogueDeLaPartie>, ref: RefDeLieu): string | null {
  const refus = refusDuNoeud(s, ref);
  if (refus) return refus;
  const service = etablissementDe(s.worldMap, ref);
  if (!service) return t('eff.developper.pasUnEtablissement');
  const suivant = niveauSuivant(service, catalogueDu(s));
  if (!suivant) return t('eff.developper.acheve', { etablissement: service.label ?? service.kind.id });
  if (suivant.prerequis && !evalCondition(suivant.prerequis, conditionCtxDe(s))) return t('eff.developper.prerequis');
  return suivant.apporte?.rest ? refusDesSejoursDus(s, ref) : null;
}

/** Monte d'un niveau l'établissement `ref`, que `refusDeDevelopper` a laissé passer. */
export function developper(get: Get, set: Set, ref: RefDeLieu): void {
  const niveau = niveauDe(get(), ref) + 1;
  const carte = get().worldMap;
  if (carte) set({ worldMap: carteAvecLeNoeud(carte, ref, (noeud) => ({ ...noeud, niveau })) });
}
