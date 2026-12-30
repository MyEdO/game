/**
 * LA COMPAGNIE QUI SE FONDE (MyEdO/game#5215) : ce que montrent les écrans où un joueur choisit sa faction, engage son chef,
 * puis lève sa bande. Le noyau juge chaque refus.
 */
import {
  arriveLieutenant,
  bourseDeLaCompagnie,
  candidatsOfferts,
  catalogueDu,
  chefDeBande,
  compagnieParId,
  contratDeLEngage,
  entreeDe,
  ficheDuCombattant,
  gagesDuGroupe,
  intentionDeRenvoi,
  lieutenantsDe,
  membresDeLaCompagnieDuGroupe,
  placeDuHeros,
  refusDeRenvoyer,
  richesseDeDepartDe,
  sansCommandement,
  toBrass,
  toDate,
  type Catalogue,
  type CatalogueDeLaPartie,
  type Combatant,
  type Jeu as Partie, humanizeRefus,
} from '../noyau/index';
import { idDuMetier, metierDe } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { blasonDeLaFaction, bouton, entite, ligne, portraitDe, type Bouton, type Element, type Entite, type Ligne } from './elements';
import { boutonDeFiche, lieutenance, puceDuRang } from './enTeteDeLaFiche';
import { ficheEnBref } from './pagesDeLaFiche';
import { gagesEnMots } from './enScene';
import { contratEnMots } from './groupe';

/** Les zones de la compagnie qui se fonde. */
export interface ZonesDeLaFondation {
  /** le monde de la partie et son année, puis ce que l'écran demande. */
  'fondation.monde': Ligne[];
  /** la compagnie du groupe : le nom de sa faction, ce que l'étape demande (`etape` : qui la mène, qui la rejoint) et son
   *  écu (`Entite.blason`) ; vide sans faction. */
  'fondation.titre': Entite[];
  /** chaque chef à lui donner tant qu'elle n'en a aucun : son métier, son portrait, sa fiche (`ficheDe`) et le geste qui l'engage ; puis,
   *  sans portrait, celui que le joueur crée. */
  'fondation.chefs': Entite[];
  /** ses membres, son chef en tête, puis ses lieutenants : ce que chacun y est, ses gages, son portrait, sa fiche (`ficheDe`), son rang et
   *  le geste qui l'y nomme ou le lui retire (`lieutenance`), celui qui ouvre sa fiche et celui qui le renvoie. */
  'fondation.membres': Entite[];
  /** les recrues offertes à son chef, une entité par métier et par race : combien il en reste, son `prix` à l'engagement, ses
   *  gages de la semaine, le portrait et la fiche de la première, le rang qu'elle aura et le geste qui l'engage. */
  'fondation.recrues': Entite[];
}

type EtatDeLaFondation = Partie & Partial<CatalogueDeLaPartie>;

/** Le métier de `h` au catalogue `cat` : `metierDe`, à défaut son nom ; sa race à la suite quand ce n'est pas
 *  celle qui domine dans la faction (`dominante`). */
function metier(h: Combatant, dominante: string | undefined, cat: Catalogue): string {
  const race = entreeDe('species', h.species, cat)?.refChar.id;
  const autre = race && race !== dominante ? entreeDe('races', race, cat)?.individu : undefined;
  return [metierDe(h, cat) ?? h.label, autre?.toLowerCase()].filter(Boolean).join(' ');
}

/** Les recrues offertes au groupe de `etat`, celles d'un même métier et d'une même espèce ensemble (`id`), qui l'a déjà servi (`gages`) à part, les moins chères d'abord, puis dans l'ordre de leur `nom` : ce `nom`,
 *  celle qui s'engage d'abord (`h`, son `offre`), son contrat (`contratEnMots`), et combien l'attendent (`offertes`). */
export function recruesParMetier(etat: Parameters<typeof candidatsOfferts>[0] & Parameters<typeof placeDuHeros>[0], dominante: string | undefined, cat: Catalogue) {
  const parMetier = new Map<string, { h: Combatant; offre: ReturnType<typeof candidatsOfferts>[number] }[]>();
  for (const offre of candidatsOfferts(etat)) {
    const { heros: h } = garanti(placeDuHeros(etat, offre.id), offre.id, 'place de la recrue');
    const id = `${idDuMetier(h, cat)}/${h.species}${h.gages ? '/a-servi' : ''}`;
    parMetier.set(id, [...(parMetier.get(id) ?? []), { h, offre }]);
  }
  return [...parMetier].map(([id, offertes]) => {
    const { h, offre } = offertes.find((o) => o.offre.refus === null) ?? offertes[0];
    return { id, nom: metier(h, dominante, cat), prix: toBrass(contratDeLEngage(h, cat).avance), h, offre, ...contratEnMots(h, cat), offertes };
  }).sort((a, b) => a.prix - b.prix || a.nom.localeCompare(b.nom, 'fr') || a.id.localeCompare(b.id));
}

const recrues = (etat: EtatDeLaFondation, dominante: string | undefined, cat: Catalogue): Entite[] => recruesParMetier(etat, dominante, cat).map(({ id, nom, h, offre, avance, parSemaine, offertes }) => entite(`recrue/${id}`, nom, [
  ligne('reste', h.gages ? t('ecran.fondation.aServi') : t('ecran.fondation.aRecruter', { n: offertes.length })),
  ligne('prix', avance),
  ligne('gages', t('ecran.fondation.puis', { parSemaine })),
  portraitDe(offre.id), ...ficheDe(h, cat),
  ...(etat.reglageDuTour?.lieutenants && !sansCommandement(h, cat) ? [puceDuRang(arriveLieutenant(etat, etat.compagnieDuGroupe, h) ? 'lieutenant' : 'homme')] : []),
  bouton(`engager/${offre.id}`, t('ecran.groupe.engager'), offre.engagement, false, humanizeRefus(offre.refus, cat)),
]));

/** Les zones de la compagnie qui se fonde dans la partie `etat`, sans autre chef à lui donner que celui que le joueur crée. */
export function zonesDeLaFondation(etat: EtatDeLaFondation): ZonesDeLaFondation {
  const cat = catalogueDu(etat);
  const idDeFaction = compagnieParId(etat, etat.compagnieDuGroupe)?.faction;
  const faction = idDeFaction && entreeDe('factions', idDeFaction, cat);
  const dominante = faction?.races?.[0];
  const membres = membresDeLaCompagnieDuGroupe(etat).filter((h) => !h.dead);
  const chef = chefDeBande(etat, etat.compagnieDuGroupe);
  const lieutenants = lieutenantsDe(etat, etat.compagnieDuGroupe);
  const creer: Bouton = { ...bouton('creation', t('ecran.fondation.creerUnChef'), { creation: { geste: 'ouvrir', args: [] } }), focus: true };
  return {
    'fondation.monde': [...(etat.worldMap ? [ligne('monde', t('ecran.fondation.monde', { monde: etat.worldMap.label, annee: toDate(etat.gameTime, cat).annee }))] : []), ligne('demande', t('ecran.groupe.factions.titre'))],
    'fondation.titre': faction ? [{ ...entite('compagnie', faction.label, [ligne('etape', t(chef ? 'ecran.fondation.quiLaRejoint' : 'ecran.fondation.quiLaMene'))]), blason: blasonDeLaFaction(faction, cat) }] : [],
    'fondation.chefs': chef ? [] : [entite('chef/creer', t('ecran.fondation.votreChef'), [ligne('metier', t('ecran.fondation.votreChef.detail')), creer])],
    'fondation.membres': [...(chef ? [chef] : []), ...lieutenants, ...membres.filter((h) => h !== chef && !lieutenants.includes(h))].map((h) => entite(`membre/${h.id}`, h.label, [
      ligne('metier', metier(h, dominante, cat)), ...(h.gages ? [ligne('gages', contratEnMots(h, cat).cout)] : []),
      portraitDe(h.id), ...ficheDe(h, cat),
      ...lieutenance(etat, h.id), boutonDeFiche(`fiche/${h.id}`, t('ecran.fiche.ouvrir'), { porteur: h.id }, false),
      bouton(`renvoyer/${h.id}`, t('ecran.groupe.renvoyer'), intentionDeRenvoi(h.id), false, humanizeRefus(refusDeRenvoyer(etat, h.id), cat)),
    ])),
    'fondation.recrues': chef ? recrues(etat, dominante, cat) : [],
  };
}

/** Les comptes de la compagnie qui se fonde : son argent, sa richesse de départ avant son premier membre ; dès qu'elle a son chef,
 *  les gages de sa semaine et ses membres sur son effectif, `null` avant lui. MyEdO/game#7875 */
export function comptesDeLaFondation(etat: EtatDeLaFondation) {
  const cat = catalogueDu(etat), chef = chefDeBande(etat, etat.compagnieDuGroupe);
  const membres = membresDeLaCompagnieDuGroupe(etat).filter((h) => !h.dead).length, gages = gagesDuGroupe(etat);
  const { faction } = compagnieParId(etat, etat.compagnieDuGroupe) ?? {};
  const argent = (!chef && richesseDeDepartDe({ richesseDeDepartDeCompagnie: etat.richesseDeDepartDeCompagnie, catalogue: cat }, faction)) || bourseDeLaCompagnie(etat, etat.compagnieDuGroupe);
  return {
    argent, gages: chef ? gagesEnMots(gages, argent) : null,
    effectif: chef ? { membres, max: entreeDe('factions', faction, cat)?.effectifMax ?? membres } : null,
  };
}

/** La fiche de `h` avant qu'on le prenne (`ficheEnBref`). */
const ficheDe = (h: Combatant, cat: Catalogue): Element[] => ficheEnBref(garanti(ficheDuCombattant(h, () => undefined, cat), h.id, 'fiche du héros à prendre'), cat);

/** Le chef prêt `h` en entité, sa fiche, sous le geste `prendre` qui l'engage. */
export const chefPretALaTete = (h: Combatant, prendre: Bouton, cat: Catalogue): Entite =>
  entite(h.id, h.label, [ligne('metier', metierDe(h, cat) ?? ''), portraitDe(h.id), ...ficheDe(h, cat), prendre]);
