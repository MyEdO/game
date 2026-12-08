/**
 * LE NIVEAU D'UN ÉTABLISSEMENT (MyEdO/game#5479, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : le niveau atteint
 * que l'établissement porte dans la carte de l'état (`PlaceService.niveau`, absent au niveau 0), sa lecture `niveauDe`,
 * l'Effet `developper`, qui le monte d'un niveau sur le prérequis du niveau suivant de sa sorte, sans rien payer : le
 * coût de ce niveau se paie par l'offre qui développe (`placeServices`) ; et l'Effet `batir`, qui pose au lieu du groupe
 * un établissement neuf au niveau 1, payé par la composition de l'interlude (`prixDeLaComposition`). Lustria 88 l.39-41
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { carteAvecLeNoeud, niveauQuiSuit, nomDuLieu, placeById, refusDuNoeud, type PlaceService, type WorldMap } from './worldMap';
import { etablissementAjoute, etablissementNeuf, majLieu } from './worldMapEdit';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition } from '../engine/flowCore';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { conditionCtxDe } from './bourseFlow';
import { refusDesSejoursDus } from './lieuDeLaReserve';
import { positionDuGroupe } from './compagnies';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';

/** L'établissement que désigne `ref` sur la carte `carte` ; `undefined` : `ref` ne désigne aucun établissement. */
const etablissementDe = (carte: WorldMap | null, ref: RefDeLieu): PlaceService | undefined =>
  (ref.etablissement === undefined ? undefined : carte?.places.find((p) => p.id === ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement));

/** Le niveau atteint de l'établissement `ref` de la carte de l'état `monde` ; 0 hors de tout établissement. */
export const niveauDe = (monde: Pick<Jeu, 'worldMap'>, ref: RefDeLieu): number => etablissementDe(monde.worldMap, ref)?.niveau ?? 0;

/** Pourquoi l'établissement `ref` ne monte pas d'un niveau : `ref` ne désigne aucun établissement de la carte de l'état, sa
 *  sorte n'a plus de niveau à lui donner, le prérequis de son niveau suivant est faux, ou ce niveau change le repos de
 *  logés dont une borne d'entretien reste due (`refusDesSejoursDus`) ; `null` : il monte. PUR. */
export function refusDeDevelopper(s: Jeu & Partial<CatalogueDeLaPartie>, ref: RefDeLieu): string | null {
  const refus = refusDuNoeud(s, ref);
  if (refus) return refus;
  const service = etablissementDe(s.worldMap, ref);
  if (!service) return t('eff.developper.pasUnEtablissement');
  const suivant = niveauQuiSuit(service, entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.niveaux);
  if (!suivant) return t('eff.developper.acheve', { etablissement: service.label ?? service.kind.id });
  if (suivant.prerequis && !evalCondition(suivant.prerequis, conditionCtxDe(s))) return t('eff.developper.prerequis');
  return suivant.apporte?.rest ? refusDesSejoursDus(s, ref) : null;
}

/** Écrit la carte de l'état par `ecrire` ; sans carte, rien. */
const ecrireLaCarte = (get: Get, set: Set, ecrire: (carte: WorldMap) => WorldMap) => {
  const carte = get().worldMap;
  if (carte) set({ worldMap: ecrire(carte) });
};

/** Monte d'un niveau l'établissement `ref`, sauf si `refusDeDevelopper` le refuse sur l'état du moment : une étape d'un
 *  Flow joué en entier n'a pas été jugée seule à son ouverture (`refusDOuvrirLeFlow`). */
export function developper(get: Get, set: Set, ref: RefDeLieu): void {
  if (refusDeDevelopper(get(), ref)) return;
  const niveau = niveauDe(get(), ref) + 1;
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => ({ ...noeud, niveau })));
}

/** Le lieu où se tient le groupe sur la carte de l'état ; `undefined` en route ou hors carte. */
const lieuDuGroupe = (s: Jeu) => {
  const lieu = positionDuGroupe(s)?.lieu;
  return lieu === undefined || !s.worldMap ? undefined : placeById(s.worldMap, lieu);
};

/** Pourquoi la sorte `sorte` ne se bâtit pas au lieu du groupe : elle n'a pas de niveau 1 (`niveaux`), le groupe ne se tient
 *  en aucun lieu de la carte de l'état, ou le prérequis de ce niveau y est faux ; `null` : elle se bâtit. Son coût se juge à
 *  part (`prixDeLaComposition`). PUR. Lustria 88 l.39-41 */
export function refusDeBatir(s: Jeu & Partial<CatalogueDeLaPartie>, sorte: string): string | null {
  const entree = entreeDe('lieuxServices', sorte, catalogueDu(s));
  const premier = niveauQuiSuit({}, entree?.niveaux);
  if (!premier) return t('eff.batir.sansNiveau', { sorte: entree?.label ?? sorte });
  if (!lieuDuGroupe(s)) return t('eff.batir.sansLieu');
  return premier.prerequis && !evalCondition(premier.prerequis, conditionCtxDe(s)) ? t('eff.batir.prerequis', { sorte: entree?.label ?? sorte }) : null;
}

/** Bâtit au lieu du groupe un établissement neuf de la sorte `sorte` au niveau 1 (`etablissementNeuf`), sauf si
 *  `refusDeBatir` le refuse sur l'état du moment ; rend l'entrée du journal qui le dit. Lustria 88 l.39-41 */
export function batir(get: Get, set: Set, sorte: PlaceService['kind']['id']): EntreeDuJournal[] {
  const s = get();
  const lieu = lieuDuGroupe(s);
  if (refusDeBatir(s, sorte) || !lieu || !s.worldMap) return [];
  const neuf: PlaceService = { ...etablissementNeuf(lieu, sorte, catalogueDu(s)), niveau: 1 };
  ecrireLaCarte(get, set, (carte) => majLieu(carte, lieu.id, etablissementAjoute(lieu, neuf)));
  return [entreeDeDonnee({ category: 'lieuxServices', id: sorte }, { nature: 'etablissementBati', lieu: nomDuLieu(s.worldMap, lieu.id) })];
}
