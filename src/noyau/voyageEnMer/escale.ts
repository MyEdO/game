import type { IdDeLieu } from '../../lib/idDeLieu';
import { nomDuLieu, placeById, portDuLieu } from '../worldMap';
import type { MapPlace } from '../worldMap';
import type { EvenementDePort } from '../pendings/echeances';
import { engagerLesRecueillis } from '../shipCrew';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { modDeLEvenementDePort, scoreDHumeur } from '../../engine/seaVoyage';
import { conditionCtxDe, faitsDuMouvement, mouvementDeLaBourseDuGroupe } from '../bourseFlow';
import { jouerFlowEntier } from '../effets/marche';
import { runFlow } from '../effets/effets';
import { cloturer } from '../effets/suites';
import { EMPTY_FLOW } from '../../engine/flowCore';
import type { Get, Set } from '../flowTypes';
import { tableStep } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { navireVise, scinderLeRetourDesMarins } from '../navireOps';
import { entreeDeDonnee, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { entreeDeFait } from '../../engine/faits';
import { campOf } from '../../engine/relations';
import { log } from './journal';
import { EVENEMENT_DE_PORT } from './tirages';

// ── Événements de PORT (ch.15 l.127-129 + l.239-263) ─────────────────────────────────────────────

/** Permission de faire RELÂCHE À TERRE en attente de CHOIX joueur (MDG 79 l.164), posée à l'accostage
 *  AVANT le tirage de l'événement de port — `trancherLaRelache` tranche puis enchaîne l'accostage
 *  (`finalizePortArrivalTo`) au lieu `to`, au terme de la route `route` ; absente : l'escale ne finit aucun trajet. */
export interface PendingShoreLeave {
  to: MapPlace;
  route?: string;
}

/** ÉVÉNEMENT DE PORT de l'escale, à son heure : sans objet si le navire a quitté le port. `relache` = permission de
 *  faire relâche à terre accordée par le capitaine (`fenetreChoisir('relacheATerre', 'accorder', …)`) : elle gate les
 *  rangées `relache`, Embrigadement (MDG 79 l.164) et Fête de Manann (MDG 79 l.178). MDG 79 l.50, l.158-181 */
export function jouerLEvenementDePort(get: Get, set: Set, { id, placeId, relache }: EvenementDePort): void {
  const { vessel, worldMap, catalogue } = get();
  const lieu = worldMap ? placeById(worldMap, placeId) : undefined;
  const port = lieu && portDuLieu(lieu, conditionCtxDe(get()));
  if (vessel?.escale !== placeId || !port) return;
  const event = garanti(entreeDe('seaPortEvents', id, catalogue), id, 'événement de port');
  log(get, set, [entreeDeDonnee({ category: 'seaPortEvents', id: event.id }, { nature: 'prose' })]);
  if (event.relache && !relache) { log(get, set, [entreeDeSansObjet(dataLabel(event.label), { motif: 'evenementDePortEcarte', cause: 'relacheRefusee' })]); return; }
  // MDG 79 l.168
  if (event.taillePortMax !== undefined && port.taille > event.taillePortMax) { log(get, set, [entreeDeSansObjet(dataLabel(event.label), { motif: 'evenementDePortEcarte', cause: 'portTropGrand', tailleMax: event.taillePortMax })]); return; }
  const cle = event.liaisonEquipage;
  if (!cle) { if (event.consequence) jouerFlowEntier(runFlow(get, set, event.consequence, event.label)); return; }
  const { retrait, suite } = scinderLeRetourDesMarins(event.consequence ?? EMPTY_FLOW, cle);
  const { crew, recueillisSansSolde } = get().vessel ?? {};
  const avant = { crew, recueillisSansSolde };
  cloturer(get, set, runFlow(get, set, retrait, event.label), [{ verbe: 'ramenerLesMarins', cle, suite, avant, label: event.label }]);
}

/** Le tirage de l'événement de port : l'Humeur de Manann décale ses dés. MDG 79 l.50 */
export function tirageDeLEvenementDePort(get: Get, relache: boolean): BuiltCascadeStep {
  const { vessel, catalogue } = get();
  return garanti(tableStep({
    id: EVENEMENT_DE_PORT, kind: EVENEMENT_DE_PORT, worldOwner: true, icon: 'voyage/ancre', label: t('step.seaPortEvent'),
    table: { tableId: EVENEMENT_DE_PORT, mod: modDeLEvenementDePort(scoreDHumeur(vessel?.jauges, catalogue), catalogue) },
    stake: stakeRef('voyage', EVENEMENT_DE_PORT, undefined, catalogue), meta: { relache },
  }), EVENEMENT_DE_PORT, 'tirage de l’événement de port');
}

/** À l'ACCOSTAGE au lieu `placeId` : le navire y est à quai (`escale`), les recueillis sans solde jusqu'au prochain port
 *  rejoignent l'équipage pour une paie normale (`engagerLesRecueillis`), la perte au déchargement est levée.
 *  MDG 79 l.50, l.85, l.169 */
export function accosterLeNavire(get: Get, set: Set, placeId: IdDeLieu): EntreeDuJournal[] {
  const vessel = get().vessel;
  if (!vessel) return [];
  const { perteAuDechargement: _p, commissions = [], ...reste } = vessel;
  const livrees = commissions.filter((c) => c.placeId === placeId);
  const enCours = commissions.filter((c) => c.placeId !== placeId);
  set({ vessel: { ...reste, escale: placeId, ...(enCours.length ? { commissions: enCours } : {}) } });
  const engages = engagerLesRecueillis(get, set, (jusqua) => jusqua === undefined);
  const port = nomDuLieu(get().worldMap, placeId);
  const coque = livrees.length ? garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire à quai') : undefined;
  const lieu = { id: placeId, nom: port };
  return [
    ...engages,
    ...(coque ? livrees.flatMap((c) => {
      const source = { libelle: dataLabel(c.label) };
      return [
        entreeDeFait(coque, { genre: 'effet', cible: coque.id, camp: campOf(coque), op: { op: 'commission', montant: { brass: c.brass } }, valeur: -1, lieu }, source),
        ...faitsDuMouvement(get(), mouvementDeLaBourseDuGroupe(get, set, c.brass), 1, source),
      ];
    }) : []),
  ];
}
