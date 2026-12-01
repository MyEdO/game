/**
 * LE LIEU DE LA RÉSERVE (MyEdO/game#5302) : un membre de la réserve de la compagnie du groupe se tient au lieu où le
 * projet l'installe, une scène du registre réduite à ce qu'elle fournit (`SceneDuLieu`) : son repos et ses veilleurs. Le
 * temps qui passe lui joue l'entretien, le repas, la veille et la nuit de ce lieu (`runDailyUpkeep`).
 */
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { CampaignDoc, Jeu, LieuDuMembre, MembreDeLaReserve, SceneDuLieu, SejourDeLaReserve } from './etat';
import type { Scene } from './monde/scene';
import type { PendingRest, RestFood, RestLodging } from './restFlow';
import type { IdDeMembre, IdDeScene } from './designations';
import { reposDeLaScene } from './monde/scene';
import { offresDeLAubergeDeScene } from './worldMap';
import { appariementEnChambres, chambreDeTroupe, lodgingOptions, pitancesDuLieu, prixDeLOffre } from './restFlow';
import { reserveDuHeros } from './compagnies';
import { registerScene, sceneDuRegistre } from './monde/registreDesScenes';
import { refuserGeste } from './refusVisible';
import { toBrass } from '../engine/money';
import { aubeApresNuits, dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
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
export function serviceDuLieu(h: Combatant, scene: SceneDuLieu, cat: Catalogue = catalogueDuProcessus()): ServiceDuLieu {
  const { nuit, chambre, autreCouchage, pitance } = offresDuLieu(scene, cat);
  const couchage = chambre ? appariementEnChambres([h], chambre)[h.id] : autreCouchage;
  return { nuit, couchage, pitance };
}

function offresDuLieu(scene: SceneDuLieu, cat: Catalogue) {
  const { places, quality, offres } = reposDeLaScene(scene);
  const nuit = { places, quality, offres: offres ?? (places.auberge ? offresDeLAubergeDeScene(cat) : []) };
  const chambre = chambreDeTroupe(nuit);
  const autreCouchage = lodgingOptions(nuit).find((l) => l === 'commune' || l === 'maison') ?? null;
  return { nuit, chambre, autreCouchage, pitance: pitancesDuLieu(nuit)[0] ?? null };
}

/** Le lieu qui porte la borne `minute`. Un déplacement à la borne vient après son entretien. */
export function lieuALaBorne(membre: MembreDeLaReserve, minute: number): LieuDuMembre | null {
  if (membre.lieu && membre.lieu.depuis < minute) return membre.lieu;
  return membre.sejoursPasses?.find((sejour) => sejour.depuis < minute && minute <= sejour.jusqua) ?? null;
}

/** Un séjour porte-t-il encore un minuit ou une aube à régler ? */
export function sejourEnAttente(
  sejour: SejourDeLaReserve, dernierJour: number, derniereAube: number, couchage: boolean, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const prochainMinuit = (Math.max(dernierJour, dayIndex(sejour.depuis)) + 1) * MINUTES_PER_DAY;
  if (prochainMinuit <= sejour.jusqua) return true;
  if (!couchage) return false;
  const prochaineAube = Math.max(aubeApresNuits(sejour.depuis, 1, cat), (derniereAube + 1) * MINUTES_PER_DAY + dawnMinute(cat));
  return prochaineAube <= sejour.jusqua;
}

/** LDB 66 l.12-16 */
function refusDuServiceDuLieu(scene: SceneDuLieu, sousToitRequis: boolean, cat: Catalogue): string | null {
  const { nuit, chambre, autreCouchage, pitance } = offresDuLieu(scene, cat);
  const prises = [chambre ?? (autreCouchage === 'commune' ? 'commune' : undefined), pitance === 'repas' ? 'repas' : undefined];
  const prix = nuit.offres.filter((o) => prises.includes(o.id)).reduce((n, o) => n + toBrass(prixDeLOffre(o, nuit.quality, 1, cat)), 0);
  if (prix > 0) return t('reserve.lieuPayant', { lieu: scene.label });
  return !chambre && !autreCouchage && (sousToitRequis || nuit.places.camp) ? t('reserve.lieuACiel', { lieu: scene.label }) : null;
}

type PorteeDeLInstallation = 'groupe' | 'toutes';

function refusDInstallerLeReserviste(
  s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'> & CatalogueDeLaPartie, membreId: string, sceneId: string | undefined, portee: PorteeDeLInstallation,
): string | null {
  const reserve = reserveDuHeros(s, membreId);
  if (!reserve || (portee === 'groupe' && reserve.compagnie !== s.compagnieDuGroupe)) return t('pf.horsDeLaReserve');
  if (sceneId === undefined) return null;
  const scene = sceneDuRegistre(sceneId);
  if (!scene) return t('reserve.lieuInconnu', { scene: sceneId });
  return refusDuServiceDuLieu(sceneDuLieu(scene), false, s.catalogue);
}

/** Installe le membre `membreId` de la réserve de la compagnie du groupe à la scène `sceneId` du registre, depuis la
 *  minute de jeu courante (ou depuis son arrivée s'il s'y tient déjà, LDB 09 l.265), ou à aucun lieu sans elle ; refusé
 *  par `refusDInstallerLeReserviste`. */
export function installerLeMembre(get: Get, set: Set, membreId: IdDeMembre, sceneId?: IdDeScene): void {
  const refus = installerLeReserviste(get, set, membreId, sceneId, 'groupe');
  if (refus) refuserGeste(get, set, refus);
}

/** LDB 09 l.265 ; LDB 66 l.12-16 */
export function installerLeReserviste(get: Get, set: Set, membreId: string, sceneId: string | undefined, portee: PorteeDeLInstallation): string | null {
  const s = get();
  const refus = refusDInstallerLeReserviste(s, membreId, sceneId, portee);
  if (refus) return refus;
  const scene = sceneId === undefined ? undefined : sceneDuRegistre(sceneId);
  const compagnie = reserveDuHeros(s, membreId)?.compagnie;
  const changerDeLieu = (m: MembreDeLaReserve): MembreDeLaReserve => {
    if (m.heros.id !== membreId) return m;
    if (scene && m.lieu?.scene.id === scene.id) {
      return { ...m, lieu: { ...m.lieu, scene: sceneDuLieu(scene) } };
    }
    const lieu = scene ? { scene: sceneDuLieu(scene), depuis: s.gameTime } : null;
    if (!m.lieu) return { ...m, lieu };
    const sejour = { ...m.lieu, jusqua: s.gameTime };
    const couchage = !m.heros.dead && serviceDuLieu(m.heros, m.lieu.scene, s.catalogue).couchage !== null;
    return sejourEnAttente(sejour, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, s.catalogue)
      ? { ...m, lieu, sejoursPasses: [...(m.sejoursPasses ?? []), sejour] }
      : { ...m, lieu };
  };
  publierLesLieux(set, s.compagnies.map((c) => (c.id === compagnie ? { ...c, reserve: c.reserve.map(changerDeLieu) } : c)));
  return null;
}

function publierLesLieux(set: Set, compagnies: Jeu['compagnies'], campaignDoc?: CampaignDoc): void {
  set({ compagnies, ...(campaignDoc ? { campaignDoc } : {}) });
}

type RenouvellementDuLieu = { doc: CampaignDoc; scene: Scene };

/** LDB 09 l.265 ; LDB 66 l.12-16 */
export function preparerLeReposDuLieu(
  s: Jeu & Partial<CatalogueDeLaPartie>, sceneId: string, rest: NonNullable<Scene['rest']>,
): RenouvellementDuLieu | { refus: string } {
  const doc = s.campaignDoc;
  const source = doc?.scenes.find((scene) => scene.id === sceneId);
  if (!doc || !source || !sceneDuRegistre(sceneId)) return { refus: t('reserve.lieuInconnu', { scene: sceneId }) };
  const scene = { ...source, rest: structuredClone(rest) };
  const cat = catalogueDu(s);
  const refus = refusDuServiceDuLieu(sceneDuLieu(scene), true, cat);
  if (refus) return { refus };
  for (const { reserve } of s.compagnies) for (const { heros, lieu } of reserve) {
    if (!lieu || lieu.scene.id !== sceneId || heros.dead) continue;
    const couchage = serviceDuLieu(heros, lieu.scene, cat).couchage !== null;
    if (sejourEnAttente({ ...lieu, jusqua: s.gameTime }, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, cat)) {
      return { refus: t('jet.ferme.etapesDues') };
    }
  }
  return { doc, scene };
}

/** LDB 09 l.265 */
export function renouvelerLeReposDuLieu(s: Jeu, set: Set, { doc, scene }: RenouvellementDuLieu): void {
  const vue = sceneDuLieu(registerScene(scene));
  const compagnies = s.compagnies.map((c) => ({
    ...c,
    reserve: c.reserve.map((m) => (m.lieu?.scene.id === scene.id ? { ...m, lieu: { ...m.lieu, scene: vue } } : m)),
  }));
  publierLesLieux(set, compagnies, { ...doc, scenes: doc.scenes.map((source) => (source.id === scene.id ? scene : source)) });
}
