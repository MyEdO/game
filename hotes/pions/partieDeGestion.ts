/** Ce qu'une page de gestion lit d'une partie : ses zones, son panneau et son commerce, à chaque geste. MyEdO/game#5236, #5742 */
import { zonesDeLArrivee } from '../../src/hote/arrivee';
import { zonesDuCommerce, type TenueAuCommerce } from '../../src/hote/commerce';
import { comptoirEnScene, type RegardAuComptoir } from '../../src/hote/comptoirEnScene';
import type { DomaineEnScene } from '../../src/hote/domaineEnScene';
import { tenirEnScene } from '../../src/hote/lieuTenu';
import { groupeEnScene } from '../../src/hote/enScene';
import { preparatifsEnScene } from '../../src/hote/preparatifsEnScene';
import { garderEnScene } from '../../src/hote/prisonniers';
import { gouvernerEnScene } from '../../src/hote/villeGouvernee';
import { refaireLesZones, zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Element, Jeu, PanneauDeLHote } from '../../src/hote/elements';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { fenetreADessiner } from '../../src/hote/gestes';
import { fenetreDuCombat } from '../../src/hote/fenetreDeCombat';
import { PROJECTION_SANS_BORNE } from '../../src/hote/formesDeLaProjection';
import { projeter } from '../../src/hote/projection';
import { rosterAMontrer } from '../../src/hote/roster';
import type { VueDuDepart } from '../kit/departDeScene';
import { dansLaCarte, elementDe } from '../kit/elements';
import type { VueDuRecrutement } from '../kit/recrutementDeScene';

type Partie = PartieDeLHote;
type Etat = ReturnType<Partie['partie']['etat']>;

/** Les pages du domaine d'un groupe : le lieu qu'il tient, la ville qu'il gouverne, ses prisonniers. */
const DOMAINE = { tenir: tenirEnScene, gouverner: gouvernerEnScene, garder: garderEnScene } as const;
export type PageDuDomaine = keyof typeof DOMAINE;

/** Le départ du groupe : ce qu'il lui faut avant la route, ou qui il y recrute. */
export type DepartDuGroupe = { depart: Omit<VueDuDepart, 'refus' | 'outils'> } | { recrutement: Omit<VueDuRecrutement, 'refus'> };
/** Le poste que la fenêtre `corps` recrute, ou la route qu'elle prépare et ses gestes. */
function departDuGroupe(etat: Etat, { 'fenetre.corps': corps, 'fenetre.gestes': gestes }: Pick<ZonesDeLEcran, 'fenetre.corps' | 'fenetre.gestes'>): DepartDuGroupe | null {
  const offre = corps.filter((e) => /^(recrutement|candidat)\/|^(affiche|retour)$/.test(e.id));
  if (elementDe(offre, 'ligne', 'recrutement/poste')) {
    const { membres, bourse, places } = groupeEnScene(etat);
    return { recrutement: { offre, membres, bagages: [bourse, places] } };
  }
  const depart = preparatifsEnScene(etat);
  if (!depart) return null;
  const boutons = gestes.filter((b): b is Bouton => b.type === 'bouton'), partir = boutons.find((b) => b.focus);
  return { depart: { depart, partir, rester: boutons.find((b) => b !== partir) } };
}

/** L'interlude garde seulement les liens vers les fiches. Ses panneaux, dont l'échoppe, couvrent le lieu. `commerce` : les
 *  zones de la halle, du port et du jet qui s'y joue, sur ce que la page en tient ; `null` ailleurs. `duJet` : la fenêtre
 *  d'un jet, aux places du kit (`fenetreDuCombat`) ; `null` sans dé. */
export function vueDeGestion(o: Partie, panneau: PanneauDeLHote, refusDuJeu: (etat: Etat, jeu: Jeu) => string | null) {
  const etat = o.partie.etat();
  const fenetre = etat.interlude && panneau ? null : fenetreADessiner(etat);
  const disposition = !panneau ? fenetre?.disposition : undefined;
  const lieu = !!etat.interlude && fenetre?.disposition === 'interlude';
  const projection = projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE);
  const zones = zonesDeLEcran(etat, projection, fenetre, panneau, o.roster ? rosterAMontrer(o.roster, etat) : null, []);
  if (etat.interlude) {
    zones['exploration.gestes'] = [];
    zones['groupe.gestes'] = [];
    if (disposition !== 'repos' && disposition !== 'jeuxDeTaverne') zones['groupe.heros'] = lieu || disposition === 'marchand' || disposition === 'marcheDeTerre' || disposition === 'port'
      ? zones['groupe.heros'].map((h) => ({ ...h, elements: h.elements.filter(dansLaCarte) }))
      : [];
  }
  const fermer = <Z extends { [K in keyof Z]: Element[] }>(z: Z) => refaireLesZones(z, (e) => (e.type === 'bouton' ? { ...e, refus: refusDuJeu(etat, e.jeu) ?? e.refus } : e));
  return {
    duJet: fenetre && zones['fenetre.corps'].some((e) => e.type === 'jet') ? fermer(fenetreDuCombat(etat, projection, fenetre, zones)) : null,
    lieu, disposition, monde: projection.monde, zones: fermer({ ...zones, ...(panneau ? null : zonesDeLArrivee(etat, projection)) }),
    /** Le comptoir de l'échoppe ouverte, sous le regard `regard` du joueur ; `null` ailleurs. */
    comptoir: (regard: RegardAuComptoir) => (disposition === 'marchand' ? comptoirEnScene(etat, regard) : null),
    /** Le départ que le groupe prépare, ou celui qu'il y recrute ; `null` ailleurs. */
    depart: disposition === 'preparatifs' ? departDuGroupe(etat, zones) : null,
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
