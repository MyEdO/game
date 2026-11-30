/**
 * LE LIEU DE LA RÉSERVE (MyEdO/game#5302) : un membre de la réserve de la compagnie du groupe se tient au lieu où le
 * projet l'installe, une scène du registre réduite à ce qu'elle fournit (`SceneDuLieu`) : son repos et ses veilleurs. Le
 * temps qui passe lui joue l'entretien, le repas, la veille et la nuit de ce lieu (`runDailyUpkeep`).
 */
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { Jeu, LieuDuMembre, MembreDeLaReserve, SceneDuLieu } from './etat';
import type { Scene } from './monde/scene';
import type { PendingRest, RestFood, RestLodging } from './restFlow';
import type { IdDeMembre, IdDeScene } from './designations';
import { reposDeLaScene } from './monde/scene';
import { offresDeLAubergeDeScene } from './worldMap';
import { appariementEnChambres, chambreDeTroupe, lodgingOptions, pitancesDuLieu, prixDeLOffre } from './restFlow';
import { compagnieParId, reserveDuGroupe } from './compagnies';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { refuserGeste } from './refusVisible';
import { toBrass } from '../engine/money';
import { t } from '../i18n';

/** La scène `scene` réduite à ce qu'un lieu fournit : son nom, son repos et ses veilleurs, copiés du registre. #2097 */
export const sceneDuLieu = (scene: Scene): SceneDuLieu => structuredClone({
  id: scene.id, label: scene.label, ...(scene.rest ? { rest: scene.rest } : {}),
  entities: scene.entities.filter((e) => e.kind === 'personnage' && e.veilleLesMalades),
});

/** Ce qu'un lieu sert à un membre : la nuit qu'il offre, le couchage sous toit et la pitance que le membre y prend. */
export interface ServiceDuLieu {
  nuit: Pick<PendingRest, 'places' | 'offres' | 'quality'>;
  /** La chambre de troupe, sinon la salle commune ou le logis ; `null` : le lieu n'offre aucun toit, le membre n'y dort pas. */
  couchage: RestLodging | null;
  /** Le repas d'une offre, sinon la table du logis ; `null` : le membre mange son sac. */
  pitance: Extract<RestFood, 'repas' | 'maison'> | null;
}

/** Ce que le lieu `scene` sert au membre `h`, aux défauts du repos du groupe (`ouvrirLeRepos`) : la nuit de la scène
 *  (`reposDeLaScene`, les offres d'une auberge sans offre propre étant celles du catalogue), la chambre de troupe, sinon
 *  le premier couchage sous toit, et la première pitance du lieu (`pitancesDuLieu`). LDB 66 */
export function serviceDuLieu(h: Combatant, scene: SceneDuLieu): ServiceDuLieu {
  const { places, quality, offres } = reposDeLaScene(scene);
  const nuit = { places, quality, offres: offres ?? (places.auberge ? offresDeLAubergeDeScene() : []) };
  const chambre = chambreDeTroupe(nuit);
  const couchage = chambre ? appariementEnChambres([h], chambre)[h.id] : lodgingOptions(nuit).find((l) => l === 'commune' || l === 'maison') ?? null;
  return { nuit, couchage, pitance: pitancesDuLieu(nuit)[0] ?? null };
}

/** Le prix en sous de cuivre de ce que le membre prend au lieu (`serviceDuLieu`) : la chambre de troupe, la salle commune,
 *  le repas, chacun au prix de son offre (`prixDeLOffre`). LDB 66 l.12-16 */
function prixDuService(h: Combatant, scene: SceneDuLieu): number {
  const { nuit, couchage, pitance } = serviceDuLieu(h, scene);
  const prises = [chambreDeTroupe(nuit), couchage === 'commune' ? 'commune' : undefined, pitance === 'repas' ? 'repas' : undefined];
  return nuit.offres.filter((o) => prises.includes(o.id)).reduce((n, o) => n + toBrass(prixDeLOffre(o, nuit.quality)), 0);
}

/** Raison du refus d'installer le membre `membreId` à la scène `sceneId` du registre, ou à aucun lieu sans elle : membre
 *  hors de la réserve de la compagnie du groupe, scène inconnue, lieu qui fait payer ce qu'il sert (la réserve n'a personne
 *  pour régler la note), lieu dont le seul couchage est la belle étoile ; `null` s'il s'y installe. PUR. */
export function refusDInstallerLeMembre(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>, membreId: string, sceneId?: string): string | null {
  const membre = reserveDuGroupe(s).find((m) => m.heros.id === membreId);
  if (!membre) return t('pf.horsDeLaReserve');
  if (sceneId === undefined) return null;
  const scene = sceneDuRegistre(sceneId);
  if (!scene) return t('reserve.lieuInconnu', { scene: sceneId });
  const lieu = sceneDuLieu(scene);
  if (prixDuService(membre.heros, lieu) > 0) return t('reserve.lieuPayant', { lieu: scene.label });
  const { nuit, couchage } = serviceDuLieu(membre.heros, lieu);
  return couchage === null && nuit.places.camp ? t('reserve.lieuACiel', { lieu: scene.label }) : null;
}

/** Installe le membre `membreId` de la réserve de la compagnie du groupe à la scène `sceneId` du registre, depuis la
 *  minute de jeu courante (ou depuis son arrivée s'il s'y tient déjà, LDB 09 l.265), ou à aucun lieu sans elle ; refusé
 *  par `refusDInstallerLeMembre`. */
export function installerLeMembre(get: Get, set: Set, membreId: IdDeMembre, sceneId?: IdDeScene): void {
  const refus = refusDInstallerLeMembre(get(), membreId, sceneId);
  if (refus) return void refuserGeste(get, set, refus);
  const s = get();
  const scene = sceneId === undefined ? undefined : sceneDuRegistre(sceneId);
  const lieu = (m: MembreDeLaReserve): LieuDuMembre | null => (scene
    ? { scene: sceneDuLieu(scene), depuis: m.lieu?.scene.id === scene.id ? m.lieu.depuis : s.gameTime }
    : null);
  const compagnie = compagnieParId(s, s.compagnieDuGroupe);
  set({
    compagnies: s.compagnies.map((c) => (c === compagnie
      ? { ...c, reserve: c.reserve.map((m) => (m.heros.id === membreId ? { ...m, lieu: lieu(m) } : m)) }
      : c)),
  });
}
