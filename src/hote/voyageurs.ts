/**
 * LE GROUPE QUI SE COMPOSE EN SCÈNE (MyEdO/game#7801) : qui peut prendre la route, puis qui la prend, aux zones de la bande qui se
 * recrute (`ZonesDeLaFondation`). Le noyau juge qui se recrute et qui se renvoie, `zonesDeLaPartie` en rend les gestes ; ici chacun
 * prend sa figurine et sa fiche. PUR.
 */
import {
  bourseDeLaCompagnie,
  candidatsOfferts,
  catalogueDu,
  ficheDuCombattant,
  formatMoney,
  gagesDuGroupe,
  type Catalogue,
  type Combatant,
} from '../noyau/index';
import { metierDe } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import type { ZonesDeLEcran } from './ecran/zones';
import { entite, ligne, portraitDe, type Bouton, type Element, type Entite } from './elements';
import { gagesEnMots } from './enScene';
import { ficheEnBref } from './pagesDeLaFiche';
import type { comptesDeLaFondation, ZonesDeLaFondation } from './fondation';
import { individuDeLEspece } from './herosPrets';
import { combattantDeLEcran } from './figurinesEnVue';

type Etat = Parameters<typeof candidatsOfferts>[0] & Parameters<typeof combattantDeLEcran>[0] & Parameters<typeof gagesDuGroupe>[0] & Parameters<typeof bourseDeLaCompagnie>[0];
type Zones = Pick<ZonesDeLEcran, 'groupe.titre' | 'groupe.heros' | 'groupe.pretires' | 'groupe.roster' | 'groupe.candidats'>;
type Voyageurs = { zones: ZonesDeLaFondation; comptes: ReturnType<typeof comptesDeLaFondation> };

const boutons = (e: Entite): Bouton[] => e.elements.filter((x): x is Bouton => x.type === 'bouton');
/** L'id du héros que montre `e` : celui de son portrait, sinon celui que son id porte. */
const heros = (e: Entite): string =>
  (e.page ?? e).elements.flatMap((x) => (x.type === 'portrait' ? [x.combattant] : []))[0] ?? e.id.slice(e.id.indexOf('/') + 1);

const retenues = memoParIdentiteEtDeps<Combatant, readonly Element[]>();
/** La fiche en bref de `h` : rien ne la change tant qu'il reste le même objet, sous le même catalogue. */
const enBref = (h: Combatant, cat: Catalogue): readonly Element[] => retenues(h, [cat], () => ficheEnBref(ficheDuCombattant(h, () => undefined, cat), cat));

/** La page du groupe qui partira de `lieu` ; `garde` : un personnage que l'hôte tient hors de la partie. */
export function voyageursEnScene(etat: Etat, z: Zones, lieu: string, garde: (id: string) => Combatant | undefined): Voyageurs {
  const cat = catalogueDu(etat), argent = bourseDeLaCompagnie(etat, etat.compagnieDuGroupe);
  const places = z['groupe.titre'].flatMap((e) => e.elements).find((x) => x.type === 'jauge');
  const membres = new Set(z['groupe.heros'].map(heros)), candidats = candidatsOfferts(etat);
  const enPied = (e: Entite) => {
    const id = heros(e), h = garanti(garde(id) ?? combattantDeLEcran(etat, id), id, 'personnage qui prend la route');
    const elements: Element[] = [
      ligne('metier', metierDe(h, cat) ?? ''), ...(h.species ? [ligne('espece', individuDeLEspece(h.species, cat))] : []),
      portraitDe(id), ...enBref(h, cat),
    ];
    return { h, elements };
  };
  /** Qui s'offre au groupe : ce qu'il demande, ses autres gestes, puis celui qui le prend. */
  const offert = (e: Entite): Entite => {
    const { h, elements } = enPied(e), [prendre, ...autres] = boutons(e);
    const gages = candidats.flatMap((c) => (c.id === heros(e) ? [ligne('gages', t('ecran.fondation.parSemaine', { gages: formatMoney(c.gages) }))] : []));
    const libelle = gages.length ? prendre.libelle : t(h.appearance?.sex === 'F' ? 'ecran.groupe.laPrendre' : 'ecran.groupe.lePrendre');
    return entite(e.id, e.nom, [...elements, ...gages, ...autres, { ...prendre, libelle }]);
  };
  return {
    zones: {
      'fondation.monde': [], 'fondation.chefs': [],
      'fondation.titre': [entite('compagnie', lieu, [ligne('etape', t('ecran.groupe.quiPart'))])],
      'fondation.membres': z['groupe.heros'].map((e) => entite(`membre/${heros(e)}`, e.nom, [...enPied(e).elements, ...boutons(e)])),
      'fondation.recrues': [...z['groupe.roster'], ...z['groupe.pretires'], ...z['groupe.candidats']].filter((e) => !membres.has(heros(e))).map(offert),
    },
    comptes: {
      argent, gages: gagesEnMots(gagesDuGroupe(etat), argent), lieutenants: null,
      effectif: places?.type === 'jauge' ? { membres: places.courant, max: places.max } : null,
    },
  };
}
