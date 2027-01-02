import type { Compagnie, Jeu } from '../etat';
import type { GesteFermable } from '../actionsDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { bandeSortie, compagnieParId, compagnieTenante, effectifDeLaCompagnie } from '../compagnies';
import { nomDuSiege, siegeDeLaCompagnie, worldSeat } from '../sieges';
import { surfaceTientLaMain } from '../modalArbiter';
import { termeDUneBande } from '../chapitreRecap';
import { dataLabel } from '../../data/schemas/dataLabel';
import { offreDOrdres } from './gestes';
import type { OrdreDeCampagne } from './etat';
import { refusSansTour, marcheOrdonnee, quitteLeCamp, refusDeSortir } from './ordres';
import { aUnMembreVivant } from './presence';
import { refusDeLaMarche } from './marche';
import { finDuTour } from './croisements';

/** Les compagnies que tient le siège `siege` (`siegeDeLaCompagnie`), hors de celles qu'aucun siège ne mène (`compagnieTenante`) et
 *  de celles sans membre, la bande d'un autre joueur dans une partie dérivée (`partieDeLaBande`) comprise. */
const compagniesDuSiege = (s: Jeu, siege: number): Compagnie[] =>
  s.compagnies.filter((c) => siegeDeLaCompagnie(s, c.id) === siege && !compagnieTenante(s, c.id) && effectifDeLaCompagnie(s, c.id).length > 0);

/** Une compagnie du siège `siege` attend-elle son ordre : chez son joueur (`bandeSortie`), ou une offre d'ordres
 *  (`offreDOrdres`) et aucun ordre donné. PUR. */
const attendUnOrdre = (s: Jeu, siege: number): boolean =>
  compagniesDuSiege(s, siege).some((c) => bandeSortie(c) || (!s.tourDeCampagne?.ordres[c.id] && offreDOrdres(s, c.id).length > 0));

/** Les sièges, autres que le siège du monde (`worldSeat`), dont une compagnie attend son ordre : une offre d'ordres
 *  (`offreDOrdres`) et aucun ordre donné ; dans l'ordre de leur numéro. PUR. MyEdO/game#5221 */
export function siegesEnAttente(s: Jeu): number[] {
  const monde = worldSeat(s);
  const sieges = new Set(s.compagnies.map((c) => siegeDeLaCompagnie(s, c.id)).filter((siege) => siege !== monde));
  return [...sieges].filter((siege) => attendUnOrdre(s, siege)).sort((a, b) => a - b);
}

/** Pour chaque compagnie que tient le siège `siege` (`compagniesDuSiege`) : son offre d'ordres (`offreDOrdres`) et
 *  l'ordre qu'elle a reçu. PUR. MyEdO/game#5221 */
export const ordresDuSiege = (s: Jeu, siege: number): { compagnie: IdDeCompagnie; offre: OrdreDeCampagne[]; ordre?: OrdreDeCampagne }[] =>
  compagniesDuSiege(s, siege).map((c) => ({ compagnie: c.id, offre: offreDOrdres(s, c.id), ordre: s.tourDeCampagne?.ordres[c.id] }));

/** Refus du verbe `resoudreLeTour` : aucun tour déclaré, en combat, une fin de campagne due, consommée ou
 *  non, sans rencontre en attente (`termeDUneBande`, MyEdO/game#7432), sous une fenêtre autre que l'écran du lieu qui tient
 *  la main (`surfaceTientLaMain`, MyEdO/game#5221, plan du lot B § « Ronde 2 du juge », G11), tour déjà révélé, le site du
 *  groupe ouvert, la compagnie du groupe sur la carte avec un membre vivant hors de l'écran de son lieu (`lieuOuvert`, plan du lot B
 *  § « Rencontre du groupe (G3) »), un siège dont une compagnie attend son ordre (`siegesEnAttente`), ou une compagnie que le noyau ne pilote pas (`Compagnie.pilotage`) dont la
 *  marche ordonnée est refusée (`refusDeLaMarche`, passage compris : ses bourses ont pu se vider depuis l'ordre), nommée
 *  avec son refus ; `null` : le tour se résout. Verdict UNIQUE du verbe et de son offre (`gesteDeResoudreLeTour`). PUR. */
export function refusDeResoudreLeTour(s: Jeu): RaisonDuRefus | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return { motif: 'tourApresLeCombat' };
  const rencontreEnAttente = s.tourDeCampagne!.rencontres.length > 0;
  const terme = rencontreEnAttente ? undefined : termeDUneBande(s);
  if (terme) return (terme.fin && !terme.fin.perdue) || terme.ferme || s.clotureConsommee ? { motif: 'campagneFinie' } : { motif: 'bandeAuTerme', siege: nomDuSiege(s.net, terme.bande.siege) };
  if (surfaceTientLaMain(s, 'ecranDuLieu')) return { motif: 'mainTenue' };
  if (rencontreEnAttente) return { motif: 'tourRevele' };
  if (s.site?.lieu) return { motif: 'siteDejaOuvert' };
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  if (groupe?.position && aUnMembreVivant(s, s.compagnieDuGroupe) && !s.lieuOuvert) return { motif: 'groupeEnScene' };
  const enAttente = siegesEnAttente(s);
  if (enAttente.length) return { motif: 'ordresAttendus', sieges: enAttente.map((siege) => nomDuSiege(s.net, siege)) };
  const { ordres } = s.tourDeCampagne!;
  for (const c of s.compagnies) {
    const ordre = c.pilotage ? undefined : ordres[c.id];
    const marche = ordre && marcheOrdonnee(s, c.id, ordre);
    const refus = marche ? refusDeLaMarche(s, c.id, marche.route, marche.depuis.lieu, marche.mode, marche.heuresParJour, undefined, marche.devis.bateau?.uid)
      : ordre && c.position && quitteLeCamp(ordre) ? refusDeSortir(s, c.id, c.position.lieu, ordre.lieu) : null;
    if (refus) return { motif: 'ordreRefuse', compagnie: dataLabel(c.label), raison: refus };
  }
  return null;
}

/** Le tour doit-il se dérouler sans que le groupe l'ordonne : le groupe est en route, ou a vécu où il se tient tout le temps du tour.
 *  PUR. MyEdO/game#7827 */
export const tourADerouler = (s: Jeu): boolean =>
  refusSansTour(s) === null && (!!s.tourDeCampagne!.trajets[s.compagnieDuGroupe] || s.gameTime >= finDuTour(s));

/** L'offre de résoudre le tour (`resoudreLeTour`) : son refus, `refusDeResoudreLeTour`. PUR. */
export const gesteDeResoudreLeTour = (s: Jeu): GesteFermable =>
  ({ geste: { verbe: 'resoudreLeTour', args: [] }, refus: refusDeResoudreLeTour(s) });
