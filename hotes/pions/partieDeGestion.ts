/** Ce qu'une page de gestion lit d'une partie : ses zones, son panneau et son commerce, à chaque geste, et ce qu'un projet
 *  à une seule compagnie lui fournit. MyEdO/game#5236, #5742 */
import { zonesDeLArrivee } from '../../src/hote/arrivee';
import { zonesDuCommerce, type TenueAuCommerce } from '../../src/hote/commerce';
import { zonesDuLieuTenu } from '../../src/hote/lieuTenu';
import { zonesDesPrisonniers } from '../../src/hote/prisonniers';
import { zonesDeLaVille } from '../../src/hote/villeGouvernee';
import { refaireLesZones, zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import { type ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Element, Jeu, PanneauDeLHote } from '../../src/hote/elements';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { graineDEntropie } from '../../src/hote/entropie';
import { fenetreADessiner } from '../../src/hote/gestes';
import { fenetreDuCombat } from '../../src/hote/fenetreDeCombat';
import { PROJECTION_SANS_BORNE, projeter } from '../../src/hote/projection';
import { rosterAMontrer } from '../../src/hote/roster';
import type { TitreDuJeu } from '../../src/hote/accueil';
import type { AnySlot, JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { dansLaCarte } from '../kit/elements';
import { racineDeLaPage, STOCKAGE_DE_LA_PAGE } from './page';
import { demarrerLaColonie, type Colonie } from './colonie';

type Partie = PartieDeLHote;
type Etat = ReturnType<Partie['partie']['etat']>;

/** Ce qu'une page de gestion attend du projet qu'elle joue : sa partie, neuve ou reprise, sa garde, et ce qu'il refuse. */
export interface GestionDeCompagnie {
  ouvrir: (graine: number, coeur?: Extract<Jeu, { coeur: unknown }>['coeur']) => Partie;
  reprendre: (stockage: Stockage | null, slot?: AnySlot) => Partie | null;
  garder: (o: Partie, stockage: Stockage | null, date: string, slot?: AnySlot) => boolean;
  jeu: JeuQuiRelitSesSauvegardes;
  /** Le titre du jeu à son écran titre. */
  accueil: TitreDuJeu;
  refusDuJeu: (etat: Etat, jeu: Jeu) => string | null;
}

/** L'interlude garde seulement les liens vers les fiches. Ses panneaux, dont l'échoppe, couvrent le lieu. `commerce` : les
 *  zones de la halle, du port et du jet qui s'y joue, sur ce que la page en tient ; `null` ailleurs. `duJet` : la fenêtre
 *  d'un jet, aux places du kit (`fenetreDuCombat`) ; `null` sans dé. `tenir` : les zones du lieu dont le groupe voit les hommes, sur ce
 *  que la page en tient ; `null` où il n'en compte pas. */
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
  const fermer = <Z extends Partial<ZonesDeLEcran>>(z: Z) => refaireLesZones(z as Z & { [K in keyof Z]: Element[] }, (e) => (e.type === 'bouton' ? { ...e, refus: refusDuJeu(etat, e.jeu) ?? e.refus } : e));
  return {
    duJet: fenetre && zones['fenetre.corps'].some((e) => e.type === 'jet') ? fermer(fenetreDuCombat(etat, projection, fenetre, zones)) : null,
    lieu, disposition, monde: projection.monde, zones: fermer({ ...zones, ...(panneau ? null : zonesDeLArrivee(etat, projection)) }),
    commerce: (tenue: TenueAuCommerce) => {
      const duCommerce = panneau ? null : zonesDuCommerce(etat, projection, fenetre, zones, tenue);
      return duCommerce && fermer(duCommerce);
    },
    pagesDuLieu: {
      tenir: (tenue: TenueAuCommerce) => {
        const tenu = panneau ? null : zonesDuLieuTenu(etat, tenue);
        return tenu && fermer(tenu);
      },
      gouverner: (tenue: TenueAuCommerce) => {
        const ville = panneau ? null : zonesDeLaVille(etat, tenue);
        return ville && fermer(ville);
      },
      garder: (tenue: TenueAuCommerce) => {
        const captifs = panneau ? null : zonesDesPrisonniers(etat, tenue);
        return captifs && fermer(captifs);
      },
    },
  };
}

/** Le même hôte local avec une carte, un comptoir et le cycle des expéditions. MyEdO/game#6497 */
export function pageDeColonie(config: Colonie) {
  return (racine = racineDeLaPage(), stockage: Stockage | null = STOCKAGE_DE_LA_PAGE, graine = graineDEntropie()) =>
    demarrerLaColonie(racine, stockage, graine, config, vueDeGestion);
}
