/**
 * LES PRÉVISIONS D'UN TRAJET (MyEdO/game#5602) : ce que l'aller et le retour d'une compagnie demandent avant de partir, ses
 * préparatifs (`preparatifsDuTrajet`), ses passages et les notes de ses haltes. L'IA les lit avant d'acheter
 * (`previsionsDeLIA`), le joueur dans la fenêtre du départ (`preparerLeDepart.ts`).
 */
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import type { TravelMode } from '../engine/travel';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { prixDesPassages, type BilletEnMain } from './billetFlow';
import { avecLaPosition, effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { cargaisonDe } from './convoi';
import type { IdDeCompagnie, IdDePossession } from './designations';
import type { Jeu } from './etat';
import { logementDuLieu, noteDuJour } from './lieuDeLaReserve';
import { echoppesAchetables, refusDeLOffreDuService } from './lieuFlow';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { vendDesVivres } from './etalDuMarchand';
import { preparatifsDuTrajet, type Preparatif, type Troncon } from './preparatifs';
import { joursANourrir, marcheursDe } from './voyageursDuTrajet';
import { placeById, type MapRoute } from './worldMap';

/** Un tronçon du chemin d'une compagnie : son mode de voyage, son bateau quand il l'y porte, le lieu où il mène, et le prix de son passage et de ses péages, en
 *  sous de cuivre, et le billet qui lui en reste en main (`DevisDeTrajet.passage`). */
export interface TronconPaye extends Troncon { mode: TravelMode; bateau?: IdDePossession; vers: IdDeLieu; passage: number; peages: number; billet?: BilletEnMain }

/** Une échoppe du lieu `lieu` vend-elle des vivres à la compagnie `id` ? */
export const ravitaille = (s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, lieu: IdDeLieu): boolean => {
  const surPlace = { ...s, ...avecLaPosition(s, { lieu }, id) };
  return echoppesAchetables(surPlace, id).some(({ echoppe, offre }) => vendDesVivres(echoppe.merchantArchetype, s.catalogue) && refusDeLOffreDuService(surPlace, echoppe.id, offre.id, id) === null);
};

/** Les prévisions d'un trajet : ses jours, ceux du retour compris quand il se prépare d'ici (`allerRetour`), ceux que les
 *  sacs y nourrissent (`joursANourrir`), ses
 *  préparatifs, et, en sous de cuivre, ses passages, ses péages et les notes de ses haltes. */
export interface PrevisionsDeTrajet { jours: number; aNourrir: number; allerRetour: boolean; preparatifs: Preparatif[]; passages: number; peages: number; auberges: number }

/** Les prévisions des `voyageurs` pour le chemin `aller`, `sejour` jours sur place s'il prend des jours, et `retour` (vide :
 *  aucun) ; les préparatifs s'arrêtent au bout de l'aller quand il ravitaille (`ravitaille`), ou un lieu du chemin à moins d'un jour de lui, et chaque halte coûte
 *  `sejour` jours de note (`noteDuJour`). PUR. MyEdO/game#5602 */
export function previsionsDeTrajet(s: Jeu & CatalogueDeLaPartie, voyageurs: VoyageursDuTrajet, { aller, sejour, retour }: { aller: readonly TronconPaye[]; sejour: number; retour: readonly TronconPaye[] }): PrevisionsDeTrajet {
  const id = voyageurs === 'groupe' ? s.compagnieDuGroupe : voyageurs.compagnie;
  const bout = aller[aller.length - 1];
  const auBout = aller.slice(aller.reduce((n, { jours }, i) => (jours > 0 ? i : n), 0));
  const allerRetour = bout !== undefined && retour.length > 0 && !auBout.some(({ vers }) => ravitaille(s, id, vers));
  const surPlace = aller.some(({ jours }) => jours > 0) ? [{ ...bout, jours: sejour, etapes: undefined }] : [];
  const chemin = allerRetour ? [...aller, ...surPlace, ...retour] : aller;
  const membres = effectifDesVoyageurs(s, voyageurs).filter((h) => !h.dead);
  const noteDeLaHalte = (lieu: IdDeLieu) => {
    const logement = logementDuLieu(s, garanti(placeById(s.worldMap!, lieu), lieu, 'halte du chemin'), id);
    return logement ? sejour * membres.reduce((n, h) => n + noteDuJour(h, logement, s), 0) : 0;
  };
  const haltes = [aller, retour].flatMap((c) => c.slice(0, -1).filter(({ jours }) => jours > 0));
  return {
    jours: chemin.reduce((n, { jours }) => n + jours, 0),
    aNourrir: joursANourrir(s, marcheursDe(s, voyageurs), chemin),
    allerRetour,
    preparatifs: preparatifsDuTrajet(s, voyageurs, chemin),
    passages: prixDesPassages([...aller, ...retour]),
    peages: [...aller, ...retour].reduce((n, { peages }) => n + peages, 0),
    auberges: haltes.reduce((n, { vers }) => n + noteDeLaHalte(vers), 0),
  };
}

/** Le mode `mode` va-t-il sur l'eau ? */
export const vaSurLEau = (mode: TravelMode, cat: Catalogue): boolean => ['fleuve', 'mer'].includes(procedureDeLaVoie(premiereVoie(mode, cat), cat));

/** Le trajet `route` en `mode`, de `jours` jours de route, se prépare-t-il pour la compagnie du groupe, hors de la mer : sans
 *  auberges, il passe une nuit dehors ; ou il prend la journée et elle y emmène une cargaison (`cargaisonDe`). PUR. MyEdO/game#5602 ; MyEdO/game#7625 */
export const sePrepare = (s: Jeu & CatalogueDeLaPartie, route: MapRoute, mode: TravelMode, jours: number | null): boolean =>
  mode !== 'mer' && jours !== null && ((!route.inns && jours > 1) || (jours >= 1 && cargaisonDe(s, s.compagnieDuGroupe, vaSurLEau(mode, s.catalogue)) !== null));
