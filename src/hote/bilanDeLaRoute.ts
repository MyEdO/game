/**
 * LE BILAN DE LA ROUTE (MyEdO/game#7967) : au bout d'un voyage qui se joue au jour le jour, d'où le groupe est parti, combien de jours il a
 * marché et ce qu'il a rencontré en chemin.
 */
import { lieuDuGroupe, MINUTES_PER_DAY, type EntreeDuJournal } from '../noyau/index';
import { garanti } from '../lib/garanti';
import { listeEt, t } from '../i18n';
import { libelleDeLObjetPossede } from './journal';
import type { PartieDeLHote } from './jouerLeJeu';

type Partie = ReturnType<PartieDeLHote['partie']['etat']>;

/** Une route prise : le lieu quitté, et l'heure du départ. */
export interface RoutePrise { lieu: string | undefined; minute: number }

/** La route `route` a-t-elle pris plus d'une demi-journée : un voyage, et non une course en ville. PUR. */
export const estUnVoyage = (s: Partie, route: RoutePrise): boolean => s.gameTime - route.minute > MINUTES_PER_DAY / 2;

/** Un événement de la route, et ce qu'il a coûté, une phrase par voyageur. */
export interface EpreuveDeLaRoute { nom: string; dit: string }

export interface BilanDeLaRoute { titre: string; sous: string; depart: string; epreuves: readonly EpreuveDeLaRoute[] }

/** Ce que l'événement `nom` a coûté à chacun, d'après `entrees`. */
function coutDeLEpreuve(entrees: readonly EntreeDuJournal[], nom: string): string {
  const siens = entrees.flatMap((e) => (e.sorte === 'fait' && e.source?.libelle === nom ? [e] : []));
  const dits = [...new Set(siens.map((e) => e.nom))].flatMap((qui) => {
    const faits = siens.flatMap((e) => (e.nom === qui ? [e.fait] : []));
    const n = -faits.reduce((somme, f) => somme + (f.genre === 'blessures' && f.valeur < 0 ? f.valeur : 0), 0);
    const perdus = faits.flatMap((f) => (f.genre === 'possession' && f.valeur < 0 ? [libelleDeLObjetPossede(f.objet)] : []));
    return [
      ...(n ? [t(n > 1 ? 'ecran.depart.blessures' : 'ecran.depart.uneBlessure', { nom: qui, n })] : []),
      ...(perdus.length ? [t('ecran.depart.perd', { nom: qui, quoi: listeEt(perdus) })] : []),
    ];
  });
  return dits.length ? dits.join(' · ') : t('ecran.depart.sansMal');
}

/** Le bilan de la route `route` que le groupe de `s` vient de finir, d'après ce que le journal en a écrit (`entrees`). PUR. */
export function bilanDeLaRoute(s: Partie, route: RoutePrise, entrees: readonly EntreeDuJournal[]): BilanDeLaRoute {
  const jours = Math.ceil((s.gameTime - route.minute) / MINUTES_PER_DAY), vues = entrees.filter((e) => !e.ailleurs);
  const epreuves = [...new Set(vues.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'rangeeCommune' ? [e.detail.libelle] : [])))];
  return {
    titre: t('ecran.depart.arrivee', { lieu: garanti(lieuDuGroupe(s), 'groupe', 'lieu d’arrivée').label }), sous: t(jours > 1 ? 'ecran.depart.duree' : 'ecran.depart.dureePourUn', { jours }),
    depart: t('ecran.depart.bourseAuDepart'), epreuves: epreuves.map((nom) => ({ nom, dit: coutDeLEpreuve(vues, nom) })),
  };
}
