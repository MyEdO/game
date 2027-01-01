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
  formatMoney,
  fromBrass,
  ficheDuCombattant,
  gagesDuGroupe,
  intentionDeRenvoi,
  lieutenantsDe,
  membresDeLaCompagnieDuGroupe,
  metierOffert,
  mutationsDuPlan,
  placeDuHeros,
  refusDeLaMutation,
  refusDeRenvoyer,
  renvoyable,
  richesseDeDepartDe,
  horsDesRangs,
  toBrass,
  toDate,
  type Catalogue,
  type CatalogueDeLaPartie,
  type Combatant,
  type Jeu as Partie, humanizeRefus,
} from '../noyau/index';
import { archetypesDe, idDuMetier, metierDe } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { blasonDeLaFaction, bouton, entite, ligne, portraitDe, puce, type Bouton, type Element, type Entite, type Ligne } from './elements';
import { boutonDeFiche, lieutenance, puceDuRang, nommable } from './enTeteDeLaFiche';
import { ficheEnBref } from './pagesDeLaFiche';
import { apercuDuRenvoyable } from './ficheDePnj';
import { gagesEnMots, placesDeLieutenant } from './enScene';
import { contratEnMots } from './groupe';
import { NOM_DE_VERBE } from './verbes.generated';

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
  /** les recrues offertes à son chef : son métier et sa race (`metier-offert`), que partagent les archétypes d'une même personne, les places de ce métier, ses PX de départ, son `prix`, ses mutations au choix, l'arme de départ de
   *  l'archétype et la valeur de son Test, son portrait et sa fiche, le rang qu'elle aura et le geste qui l'engage. */
  'fondation.recrues': Entite[];
}

type EtatDeLaFondation = Partie & Partial<CatalogueDeLaPartie>;

/** Le métier de `h` au catalogue `cat` : `metierDe`, à défaut son nom ; sa race à la suite quand ce n'est pas
 *  celle qui domine dans la faction (`dominante`) et qu'il ne la dit pas déjà. */
function metier(h: Combatant, dominante: string | undefined, cat: Catalogue): string {
  const race = entreeDe('species', h.species, cat)?.refChar.id;
  const autre = race && race !== dominante ? entreeDe('races', race, cat)?.individu.toLowerCase() : undefined;
  const nom = metierDe(h, cat) ?? h.label;
  return autre === undefined || nom.toLowerCase().includes(autre) ? nom : `${nom} ${autre}`;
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

/** Le profil de la bande libre où s'offre la recrue `id` (`Compagnie.offre`) ; `undefined` : elle s'offre dans une liste. */
export const bandeLibreDe = (etat: Pick<Partie, 'compagnies'>, id: string) => etat.compagnies.find((c) => c.reserve.some((m) => m.heros.id === id))?.offre;

/** Ce que la bande libre (`bandeLibreDe`) dit du métier de `h` : ses places, « 1/2 », « 0/∞ » sans limite, et ses PX de départ ; rien d'une autre offre, ni de qui l'a déjà servie. */
function offreDuMetier(etat: EtatDeLaFondation, h: Combatant): Element[] {
  const profil = bandeLibreDe(etat, h.id);
  if (profil === undefined || h.gages) return [];
  const { prises, max, px } = metierOffert(etat, profil, h);
  return [puce('places', t('ecran.fondation.places'), `${prises}/${max ?? '∞'}`), ...(px ? [ligne('px', t('ecran.fondation.px', { px }))] : [])];
}

/** Les armes de départ des recrues `hs` d'un même métier, chacune au rang de la sienne : la première que porte le plan de son archétype (`archetypesDe`), sinon celle de sa carrière ; son nom, la
 *  valeur de son Test, son dessin. De deux archétypes à la même arme, le second porte son propre nom ; rien d'un métier à un seul archétype. */
function armesDeDepart(hs: readonly Combatant[], cat: Catalogue): Element[][] {
  const vues = new Set<string>();
  return hs.map((h) => {
    const plan = entreeDe('plansDeCarriere', h.planDeCarriere, cat);
    if (!plan || archetypesDe(plan.archetypeDe?.id ?? plan.id, cat).length < 2) return [];
    const { armes } = garanti(ficheDuCombattant(h, () => undefined, cat), h.id, 'fiche de la recrue');
    const arme = (plan.equipement['1'] ?? []).flatMap((o) => armes.filter((a) => h.items?.some((i) => i.uid === a.uid && i.trappingId === o.id)))[0] ?? armes[0];
    if (!arme) return [];
    const nom = vues.has(arme.libelle) ? dataLabel(plan.label) : arme.libelle;
    vues.add(nom);
    return [{ ...puce('arme-de-depart', nom, String(arme.valeur)), icone: arme.icone }];
  });
}

/** Les mutations que propose le plan de la recrue `h` (`mutationsDuPlan`), chacune à son prix, celles qu'elle porte pressées, sous le geste qui la donne ou la reprend. */
function mutationsAuChoix(etat: EtatDeLaFondation, h: Combatant, cat: Catalogue): Element[] {
  const offertes = h.gages ? [] : mutationsDuPlan(h, cat);
  return offertes.length ? [entite('mutations', t('ecran.fondation.mutations'), [ligne('regle', t('ecran.fondation.mutations.regle')), ...offertes.map(({ id, prix, portee }): Bouton => {
    const m = garanti(entreeDe('mutations', id, cat), id, 'mutation du plan'), nom = dataLabel(m.label);
    return {
      ...bouton(`mutation/${id}`, nom, { type: NOM_DE_VERBE.changerLaMutation, args: [h.id, id] }, portee, humanizeRefus(refusDeLaMutation(etat, h.id, id), cat)),
      icone: m.icon, prix: formatMoney(fromBrass(prix)), apercu: apercuDuRenvoyable(renvoyable('mutations', id, nom, cat), cat),
    };
  })])] : [];
}

const recrues = (etat: EtatDeLaFondation, dominante: string | undefined, cat: Catalogue): Entite[] => recruesParMetier(etat, dominante, cat).flatMap(({ id, nom, offertes }) => { const armes = armesDeDepart(offertes.map(({ h }) => h), cat); return offertes.map(({ h, offre }, k) => {
  const { avance, cout } = contratEnMots(h, cat);
  return entite(`recrue/${id}/${h.planDeCarriere ?? ''}`, nom, [
    ligne('metier-offert', id), ...(h.gages ? [ligne('reste', t('ecran.fondation.aServi'))] : []), ...offreDuMetier(etat, h), ligne('prix', cout),
    portraitDe(offre.id), ...mutationsAuChoix(etat, h, cat), ...armes[k], ...ficheDe(h, cat),
    ...(etat.reglageDuTour?.lieutenants && !horsDesRangs(h, cat) ? [puceDuRang(arriveLieutenant(etat, etat.compagnieDuGroupe, h) ? 'lieutenant' : nommable(etat, h, cat) ? 'nommable' : 'homme')] : []),
    { ...bouton(`engager/${offre.id}`, t('ecran.groupe.engager'), offre.engagement, false, humanizeRefus(offre.refus, cat)), prix: avance },
  ]);
}); });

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
      ligne('metier', metier(h, dominante, cat)), ...(h.gages && toBrass(contratDeLEngage(h, cat).semaine) ? [ligne('gages', contratEnMots(h, cat).parSemaine)] : []),
      portraitDe(h.id), ...ficheDe(h, cat),
      ...lieutenance(etat, h.id), boutonDeFiche(`fiche/${h.id}`, t('ecran.fiche.ouvrir'), { porteur: h.id }, false),
      bouton(`renvoyer/${h.id}`, t('ecran.groupe.renvoyer'), intentionDeRenvoi(h.id), false, humanizeRefus(refusDeRenvoyer(etat, h.id), cat)),
    ])),
    'fondation.recrues': chef ? recrues(etat, dominante, cat) : [],
  };
}

/** Les comptes de la compagnie qui se fonde : son argent, sa richesse de départ avant son premier membre ; dès qu'elle a son chef,
 *  les gages de sa semaine, ses places de lieutenant (`placesDeLieutenant`) et ses membres sur son effectif, `null` avant lui. MyEdO/game#7875 */
export function comptesDeLaFondation(etat: EtatDeLaFondation) {
  const cat = catalogueDu(etat), chef = chefDeBande(etat, etat.compagnieDuGroupe);
  const membres = membresDeLaCompagnieDuGroupe(etat).filter((h) => !h.dead).length, gages = gagesDuGroupe(etat);
  const { faction } = compagnieParId(etat, etat.compagnieDuGroupe) ?? {};
  const argent = (!chef && richesseDeDepartDe({ richesseDeDepartDeCompagnie: etat.richesseDeDepartDeCompagnie, catalogue: cat }, faction)) || bourseDeLaCompagnie(etat, etat.compagnieDuGroupe);
  return {
    argent, gages: chef ? gagesEnMots(gages, argent) : null, lieutenants: chef ? placesDeLieutenant(etat) : null,
    effectif: chef ? { membres, max: entreeDe('factions', faction, cat)?.effectifMax ?? membres } : null,
  };
}

/** La fiche de `h` avant qu'on le prenne (`ficheEnBref`). */
const ficheDe = (h: Combatant, cat: Catalogue): Element[] => ficheEnBref(ficheDuCombattant(h, () => undefined, cat), cat);

/** Le chef prêt `h` en entité, sa fiche, sous le geste `prendre` qui l'engage. */
export const chefPretALaTete = (h: Combatant, prendre: Bouton, cat: Catalogue): Entite =>
  entite(h.id, h.label, [ligne('metier', metierDe(h, cat) ?? ''), portraitDe(h.id), ...ficheDe(h, cat), prendre]);
