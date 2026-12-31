/** Ce qu'une page de gestion lit d'une partie : ses zones, son panneau et son commerce, à chaque geste, et ce qu'un projet
 *  à une seule compagnie lui fournit. MyEdO/game#5236, #5742 */
import { zonesDeLArrivee } from '../../src/hote/arrivee';
import { zonesDuCommerce, type TenueAuCommerce } from '../../src/hote/commerce';
import type { DomaineEnScene } from '../../src/hote/domaineEnScene';
import { tenirEnScene } from '../../src/hote/lieuTenu';
import { garderEnScene } from '../../src/hote/prisonniers';
import { gouvernerEnScene } from '../../src/hote/villeGouvernee';
import { refaireLesZones, zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import type { Element, Jeu, PanneauDeLHote } from '../../src/hote/elements';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { graineDEntropie } from '../../src/hote/entropie';
import { fenetreADessiner } from '../../src/hote/gestes';
import { fenetreDuCombat } from '../../src/hote/fenetreDeCombat';
import { PROJECTION_SANS_BORNE } from '../../src/hote/formesDeLaProjection';
import { projeter } from '../../src/hote/projection';
import { rosterAMontrer } from '../../src/hote/roster';
import type { TitreDuJeu } from '../../src/hote/accueil';
import type { AnySlot, JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { dansLaCarte } from '../kit/elements';
import type { OptionsDUneNeuve } from '../../src/hote/partieDeCampagne';
import { racineDeLaPage, STOCKAGE_DE_LA_PAGE } from './page';
import { demarrerLaColonie, type Colonie } from './colonie';

type Partie = PartieDeLHote;
type Etat = ReturnType<Partie['partie']['etat']>;

/** Ce qu'une page de gestion attend du projet qu'elle joue : sa partie, neuve ou reprise, sa garde, et ce qu'il refuse. */
export interface GestionDeCompagnie {
  ouvrir: (graine: number, options?: Pick<OptionsDUneNeuve, 'regles' | 'coeur'>) => Partie;
  reprendre: (stockage: Stockage | null, slot?: AnySlot) => Partie | null;
  garder: (o: Partie, stockage: Stockage | null, date: string, slot?: AnySlot) => boolean;
  jeu: JeuQuiRelitSesSauvegardes;
  /** Le titre du jeu à son écran titre. */
  accueil: TitreDuJeu;
  refusDuJeu: (etat: Etat, jeu: Jeu) => string | null;
}

/** Les pages du domaine d'un groupe : le lieu qu'il tient, la ville qu'il gouverne, ses prisonniers. */
const DOMAINE = { tenir: tenirEnScene, gouverner: gouvernerEnScene, garder: garderEnScene } as const;
export type PageDuDomaine = keyof typeof DOMAINE;

/** L'interlude garde seulement les liens vers les fiches. Ses panneaux, dont l'échoppe, couvrent le lieu. `commerce` : les
 *  zones de la halle, du port et du jet qui s'y joue, sur ce que la page en tient ; `null` ailleurs. `duJet` : la fenêtre
 *  d'un jet, aux places du kit (`fenetreDuCombat`) ; `null` sans dé. */
export function vueDeGestion(o: Partie, panneau: PanneauDeLHote, refusDuJeu: GestionDeCompagnie['refusDuJeu'], montrerGroupe = false) {
  const etat = o.partie.etat();
  const fenetre = etat.interlude && panneau ? null : fenetreADessiner(etat);
  const disposition = !panneau ? fenetre?.disposition : undefined;
  const lieu = !!etat.interlude && fenetre?.disposition === 'interlude';
  const projection = projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE);
  const zones = zonesDeLEcran(etat, projection, fenetre, panneau, o.roster ? rosterAMontrer(o.roster, etat) : null, []);
  if (etat.interlude) {
    zones['exploration.gestes'] = [];
    zones['groupe.gestes'] = [];
    if (disposition !== 'repos' && disposition !== 'jeuxDeTaverne') zones['groupe.heros'] = lieu || montrerGroupe || disposition === 'marchand' || disposition === 'marcheDeTerre' || disposition === 'port'
      ? zones['groupe.heros'].map((h) => ({ ...h, elements: h.elements.filter(dansLaCarte) }))
      : [];
  }
  const fermer = <Z extends { [K in keyof Z]: Element[] }>(z: Z) => refaireLesZones(z, (e) => (e.type === 'bouton' ? { ...e, refus: refusDuJeu(etat, e.jeu) ?? e.refus } : e));
  return {
    duJet: fenetre && zones['fenetre.corps'].some((e) => e.type === 'jet') ? fermer(fenetreDuCombat(etat, projection, fenetre, zones)) : null,
    lieu, disposition, monde: projection.monde, zones: fermer({ ...zones, ...(panneau ? null : zonesDeLArrivee(etat, projection)) }),
    commerce: (tenue: TenueAuCommerce) => {
      const duCommerce = panneau ? null : zonesDuCommerce(etat, projection, fenetre, zones, tenue);
      return duCommerce && fermer(duCommerce);
    },
    /** La page `page` du domaine du groupe là où il se tient ; `null` : il n'y en a pas. */
    domaine: (page: PageDuDomaine, tenue: TenueAuCommerce): DomaineEnScene | null => {
      const domaine = DOMAINE[page](etat, tenue);
      if (!domaine) return null;
      const { feuille } = domaine;
      return { ...domaine, feuille: { ...feuille, ...fermer({ blocs: [...feuille.blocs], gestes: [...feuille.gestes ?? []], aCote: [...feuille.aCote ?? []] }) } };
    },
  };
}

/** Le même hôte local avec une carte, un comptoir et le cycle des expéditions. MyEdO/game#6497 */
export function pageDeColonie(config: Colonie) {
  return (racine = racineDeLaPage(), stockage: Stockage | null = STOCKAGE_DE_LA_PAGE, graine = graineDEntropie()) =>
    demarrerLaColonie(racine, stockage, graine, config, vueDeGestion);
}
