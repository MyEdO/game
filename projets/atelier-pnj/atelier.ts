/** La façade du noyau de l'Atelier des PNJ (`construire.mjs`) : ce que sa page lit du noyau, par sa porte et
 *  `src/hote`, sous le catalogue de la bibliothèque de l'hôte sans règle maison, et l'écriture de l'entité personnage
 *  du schéma de Scène que chaque geste de la page fait. Un outil sans partie : son état durable est son document.
 *  MyEdO/game#5705 */
import { bibliothequeDeLHote, composerLeJeu } from '../../src/hote/catalogue';
import {
  careersForSpecies,
  categoryByKey,
  emptyNarratif,
  entreeDe,
  especesOffertes,
  fautesDeLEntite,
  ficheDeHerosDuBrouillon,
  ficheDuCombattant,
  ficheEditee,
  fillDraftDefaults,
  levelsForCareer,
  listesDeSorts,
  newDraft,
  sortsImprimes,
  withCareer,
  withSpecies,
  type CodexItem,
  type Faute,
  type FicheDuPorteur,
  type ParcoursDeCarriere,
  type SceneEntity,
} from '../../src/noyau';

export { cheminLisible, formatMoney, weaponStatParts, type CodexItem, type Faute, type FicheDuPorteur, type Money, type SceneEntity } from '../../src/noyau';

/** Le catalogue de l'atelier. */
const CATALOGUE = composerLeJeu({ regles: {} });
/** L'atelier n'a aucun narratif de projet. */
const NARRATIF = emptyNarratif();

/** Le parcours d'un PNJ : chaque carrière à son Niveau, dans l'ordre, la dernière actuelle. */
export type Parcours = ParcoursDeCarriere['carrieres'];
/** Un choix d'un menu : sa valeur et son libellé. */
export interface Choix { id: string; label: string; group?: string }

/** Les entrées de la catégorie `cle` du Compendium. */
const entreesDe = (cle: string): readonly CodexItem[] => categoryByKey(cle, bibliothequeDeLHote(), CATALOGUE)!.items;
/** Les entrées `liste` en choix de menu. */
const options = (liste: readonly { id: string; label: string }[]): Choix[] => liste.map(({ id, label }) => ({ id, label }));

/** Les profils du bestiaire, tels que le Compendium les liste. */
export const profilsDuBestiaire = (): readonly CodexItem[] => entreesDe('creatures');
/** Les mutations du catalogue. */
export const mutationsDuCatalogue = (): Choix[] => options(entreesDe('mutations'));
/** Les possessions du catalogue, groupées comme au Compendium. */
export const possessionsDuCatalogue = (): readonly CodexItem[] => entreesDe('trappings');
/** Les espèces qu'offre la création d'un héros (`especesOffertes`). */
export const especesDeCreation = (): Choix[] => options(especesOffertes(newDraft(0)));

/** Les espèces du catalogue que le profil du bestiaire de `ent` désigne par son apparence : celle qu'elle nomme, ou
 *  chacune de la race qu'elle nomme (`refChar`). */
export function especesDuProfil(ent: SceneEntity): Choix[] {
  const cle = entreeDe('creatures', ent.creature?.id, CATALOGUE)?.appearance?.species;
  if (entreeDe('species', cle, CATALOGUE)) return [{ id: cle!, label: libelleDe('species', cle!) }];
  return entreesDe('races').flatMap((r) => (cle !== undefined && entreeDe('species', r.id, CATALOGUE)?.refChar === cle ? [{ id: r.id, label: r.label }] : []));
}

/** L'espèce du personnage `ent` : celle que son apparence nomme, sinon la première que son profil désigne. */
export const especeDuPersonnage = (ent: SceneEntity): string | undefined =>
  (entreeDe('species', ent.appearance?.species, CATALOGUE) ? ent.appearance!.species : undefined) ?? especesDuProfil(ent)[0]?.id;

/** `ent` d'espèce `espece` (`appearance.species`). */
export const dEspece = (ent: SceneEntity, espece: string): SceneEntity => ({ ...ent, appearance: { ...ent.appearance, species: espece } });

/** Les carrières ouvertes à l'espèce `espece` (`careersForSpecies`), toutes celles qu'ouvre leur règle si `ignorer` ;
 *  aucune sans espèce. */
export function carrieresOuvertes(espece: string | undefined, ignorer: boolean): Choix[] {
  const sp = entreeDe('species', espece, CATALOGUE);
  return sp ? options(careersForSpecies(sp, ignorer, CATALOGUE)) : [];
}

/** Les Niveaux de la carrière `id`, et leur libellé. */
export const niveauxDeLaCarriere = (id: string): { niveau: number; label: string }[] => levelsForCareer(id).map((l) => ({ niveau: l.level, label: l.label }));

/** Le libellé de l'entrée `id` de la collection `cle`. */
export const libelleDe = (cle: 'careers' | 'species' | 'spells' | 'mutations' | 'trappings', id: string): string => entreeDe(cle, id, CATALOGUE)?.label ?? id;

/** Le prix de la possession `id`, tel que le catalogue l'imprime, `undefined` s'il n'en imprime aucun. */
export function prixDeLaPossession(id: string): { gold?: number; silver?: number; brass?: number } | undefined {
  const prix = entreeDe('trappings', id, CATALOGUE)?.price;
  return prix && typeof prix === 'object' ? prix : undefined;
}

/** Le personnage d'identifiant `id` du profil `profil` du bestiaire. */
export const personnageDuProfil = (profil: string, id = 'pnj'): SceneEntity => ({ id, kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: profil } });

/** Le corps d'un personnage : ce qu'il est (profil du bestiaire, parcours, fiche de héros) ; ses options n'en sont pas. */
const sansCorps = ({ creature: _c, carrieres: _p, heros: _h, ...reste }: SceneEntity): SceneEntity => reste;

/** `ent` au profil `profil` du bestiaire, porté au parcours `carrieres` s'il en a un (PNJ de carrière, EDO 11 l.17-21). */
export const auProfil = (ent: SceneEntity, profil: string, carrieres?: Parcours): SceneEntity =>
  ({ ...sansCorps(ent), creature: { id: profil }, ...(carrieres && Object.keys(carrieres).length ? { carrieres } : {}) });

/** `ent` créé façon PJ (`heros`), l'espèce de son apparence laissée à sa fiche : la fiche du brouillon de création de graine `graine`, à l'espèce `espece`, rempli
 *  jusqu'à sa présentation (`fillDraftDefaults`), au parcours `carrieres`, dont la première carrière est celle du
 *  brouillon (`ficheDeHerosDuBrouillon`). */
export function faconPJ(ent: SceneEntity, espece: string, carrieres: Parcours, graine: number): SceneEntity {
  const [carriere] = Object.keys(carrieres);
  const brouillon = fillDraftDefaults(withCareer(withSpecies(newDraft(graine), espece), carriere), 'presentation');
  const { appearance, ...reste } = sansCorps(ent);
  const { species: _e, ...apparence } = appearance ?? {};
  return { ...reste, ...(Object.keys(apparence).length ? { appearance: apparence } : {}), heros: ficheDeHerosDuBrouillon(brouillon, carrieres, CATALOGUE) };
}

/** `ent` à l'identifiant `id`. */
export const aLIdentifiant = (ent: SceneEntity, id: string): SceneEntity => ({ ...ent, id });

/** `ent` nommé `nom`, ou individu anonyme (sans `label`) si `nom` est vide. */
export function nomme(ent: SceneEntity, nom: string): SceneEntity {
  const { label: _l, ...reste } = ent;
  return nom.trim() ? { ...reste, label: nom.trim() } : reste;
}

/** Le rôle de combat de `ent` où la clé `cle` vaut `valeur`, retirée si `valeur` est absente ; sans rôle vide. */
function auCombat<K extends keyof NonNullable<SceneEntity['combat']>>(ent: SceneEntity, cle: K, valeur: NonNullable<SceneEntity['combat']>[K] | undefined): SceneEntity {
  const { combat, ...reste } = ent;
  const { [cle]: _v, ...autres } = combat ?? {};
  const neuf = valeur === undefined ? autres : { ...autres, [cle]: valeur };
  return Object.keys(neuf).length ? { ...reste, combat: neuf } : reste;
}

/** `ent` aux Caractéristiques variées au spawn (`combat.randomChars`, LDB 77 l.108) si `oui`. */
export const varie = (ent: SceneEntity, oui: boolean): SceneEntity => auCombat(ent, 'randomChars', oui ? true : undefined);
/** `ent` aux sorts choisis `sorts` (`combat.spells`). */
export const auxSorts = (ent: SceneEntity, sorts: readonly string[]): SceneEntity => auCombat(ent, 'spells', sorts.length ? [...sorts] : undefined);

/** `ent` aux mutations choisies `mutations`. */
export function auxMutations(ent: SceneEntity, mutations: readonly string[]): SceneEntity {
  const { mutations: _m, ...reste } = ent;
  return mutations.length ? { ...reste, mutations: [...mutations] } : reste;
}

/** `ent` aux possessions d'auteur `inventaire`, chacune portée. */
export function aLInventaire(ent: SceneEntity, inventaire: readonly string[]): SceneEntity {
  const { inventaire: _i, ...reste } = ent;
  return inventaire.length ? { ...reste, inventaire: Object.fromEntries(inventaire.map((id) => [id, true])) } : reste;
}

/** La fiche du personnage `ent` (`ficheEditee`, puis `ficheDuCombattant`), ou ses fautes (`fautesDeLEntite`) s'il est
 *  refusé. */
export function ficheDuPersonnage(ent: SceneEntity): { fiche: FicheDuPorteur } | { fautes: readonly Faute[] } {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  return c ? { fiche: ficheDuCombattant(c, () => undefined)! } : { fautes: fautesDeLEntite(ent, CATALOGUE) };
}

/** Les fautes de l'entité `ent` sous le catalogue de l'atelier (`fautesDeLEntite`). */
export const fautesDuPersonnage = (ent: unknown): readonly Faute[] => fautesDeLEntite(ent, CATALOGUE);

/** Les sorts que l'auteur peut choisir au personnage `ent` : ceux d'une liste que sa fiche ouvre (`listesDeSorts`), si
 *  son profil n'imprime pas les siens (`sortsImprimes`) ; aucun s'il est refusé. */
export function sortsAChoisir(ent: SceneEntity): Choix[] {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  if (!c || sortsImprimes(c.porteurDeFiche, CATALOGUE)) return [];
  const listes = listesDeSorts(c, CATALOGUE);
  return entreesDe('spells').flatMap((s) => {
    const sp = entreeDe('spells', s.id, CATALOGUE);
    return sp && listes.some((l) => l.admet(sp)) ? [{ id: s.id, label: s.label, group: s.group }] : [];
  });
}
