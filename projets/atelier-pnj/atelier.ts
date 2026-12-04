/** La façade du noyau de l'Atelier des PNJ (`construire.mjs`) : ce que sa page lit du noyau, par sa porte et
 *  `src/hote`, sous le catalogue de la bibliothèque de l'hôte sans règle maison, et l'écriture de l'entité personnage
 *  du schéma de Scène que chaque geste de la page fait. Un outil sans partie : son état durable est son document ; la
 *  rencontre de deux camps de ses PNJ se joue dans une partie jetable, par la capacité commune de combat.
 *  MyEdO/game#5705, MyEdO/game#5706 */
import { bibliothequeDeLHote, composerLeJeu } from '../../src/hote/catalogue';
import { areneDuCombat, jouerLeCombat, RENCONTRE_DE_L_ARENE, type IssueDuCombat } from '../../src/hote/combat';
import { ouvrirLeLancement, type JeuOuvert } from '../../src/hote/partie';
import { tableTotale } from '../../src/lib/tableTotale';
import { AIDES, type Aide, type CompetenceDAide } from './aides';
import {
  availableChars,
  candidatsDuSlot,
  carriereActuelle,
  CHAR_KEYS,
  careersForSpecies,
  categoryByKey,
  emptyNarratif,
  ennemiAuthoreDe,
  entreeDe,
  especesOffertes,
  fautesDeLEntite,
  isOutOfAction,
  ficheDeHerosDuBrouillon,
  ficheDuCombattant,
  ficheEditee,
  fillDraftDefaults,
  levelsForCareer,
  libelleDeCouleur,
  listesDeSorts,
  newDraft,
  nomDEntite,
  parseRefKey,
  refKey,
  skillSlots,
  talentsDuParcours,
  parseSkillRef,
  parseTalentRef,
  parseTraitInstance,
  sortsImprimes,
  statblockDeLaCreature,
  talentMaxById,
  withCareer,
  withSpecies,
  type CharKey,
  type CodexItem,
  type Faute,
  type FicheDuPorteur,
  type ParcoursDeCarriere,
  type SceneEntity,
} from '../../src/noyau';

export {
  CHAR_KEYS,
  charAbr,
  cheminLisible,
  formatMoney,
  ICON_DEFS,
  refLabel,
  texteDeLEtat,
  weaponStatParts,
  type CharKey,
  type CodexItem,
  type Faute,
  type FicheDuPorteur,
  type Money,
  type SceneEntity,
} from '../../src/noyau';

/** Ce que l'atelier déclare à la partie jetable de ses rencontres (`ouvrirLeLancement`) : aucun groupe à engager
 *  au-delà du minimum qu'exige une partie, aucun contenu de projet, sa composition sans règle maison. MyEdO/game#5706 */
const JEU_DE_L_ATELIER = {
  tailleDuGroupe: 1, formatDuContenu: null, successionDuPatron: null, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null,
  composition: { regles: {} },
} as const satisfies JeuOuvert;
/** Le catalogue de l'atelier. */
const CATALOGUE = composerLeJeu(JEU_DE_L_ATELIER.composition);
/** L'atelier n'a aucun narratif de projet. */
const NARRATIF = emptyNarratif();

/** Le parcours d'un PNJ : chaque carrière à son Niveau, dans l'ordre, la dernière actuelle. */
export type Parcours = ParcoursDeCarriere['carrieres'];
/** Un choix d'un menu : sa valeur et son libellé. */
export interface Choix { id: string; label: string; group?: string }

/** Les entrées de la catégorie `cle` du Compendium. */
const entreesDe = (cle: string): readonly CodexItem[] => categoryByKey(cle, bibliothequeDeLHote(), CATALOGUE)!.items;
/** Les entrées du Compendium de la catégorie `cle`, telles qu'il les liste : ce que les listes de la page montrent et la
 *  matière de leurs fiches. MyEdO/game#5814 */
export const entreesDuCodex = (cle: string): readonly CodexItem[] => entreesDe(cle);
/** Les entrées `liste` en choix de menu. */
const options = (liste: readonly { id: string; label: string }[]): Choix[] => liste.map(({ id, label }) => ({ id, label }));

/** Les profils du bestiaire, tels que le Compendium les liste. */
export const profilsDuBestiaire = (): readonly CodexItem[] => entreesDe('creatures');
/** Les mutations du catalogue. */
export const mutationsDuCatalogue = (): Choix[] => options(entreesDe('mutations'));
/** Les possessions du catalogue, groupées comme au Compendium. */
export const possessionsDuCatalogue = (): readonly CodexItem[] => entreesDe('trappings');
/** Les Compétences du catalogue. */
export const competencesDuCatalogue = (): Choix[] => options(entreesDe('skills'));
/** Les Talents du catalogue. */
export const talentsDuCatalogue = (): Choix[] => options(entreesDe('talents'));
/** Les Traits du catalogue. */
export const traitsDuCatalogue = (): Choix[] => options(entreesDe('traits'));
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
export const niveauxDeLaCarriere = (id: string): { niveau: number; label: string }[] => levelsForCareer(id, CATALOGUE).map((l) => ({ niveau: l.level, label: l.label }));

/** Le libellé de l'entrée `id` de la collection `cle`. */
export const libelleDe = (cle: 'careers' | 'species' | 'spells' | 'mutations' | 'trappings' | 'skills' | 'talents' | 'traits' | 'creatures' | 'books', id: string): string => entreeDe(cle, id, CATALOGUE)?.label ?? id;

/** L'entrée `id` est-elle au catalogue, dans la collection `cle` ? */
export const auCatalogue = (cle: 'creatures' | 'skills' | 'talents' | 'traits' | 'spells' | 'mutations' | 'trappings' | 'species', id: string): boolean => entreeDe(cle, id, CATALOGUE) !== undefined;

/** La Compétence, le Talent ou le Trait que la saisie « format livre » `texte` désigne (« Libellé (Spécialisation) »),
 *  lue par la porte. */
export const lisCompetence = (texte: string) => parseSkillRef(texte, CATALOGUE);
export const lisTalent = (texte: string) => parseTalentRef(texte, CATALOGUE);
export const lisTrait = (texte: string) => parseTraitInstance(texte, CATALOGUE);

/** Le prix de la possession `id`, tel que le catalogue l'imprime, `undefined` s'il n'en imprime aucun. */
export function prixDeLaPossession(id: string): { gold?: number; silver?: number; brass?: number } | undefined {
  const prix = entreeDe('trappings', id, CATALOGUE)?.price;
  return prix && typeof prix === 'object' ? prix : undefined;
}

/** Le personnage d'identifiant `id` du profil `profil` du bestiaire. */
export const personnageDuProfil = (profil: string, id = 'pnj'): SceneEntity => ({ id, kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: profil } });

/** Le corps d'un personnage : ce qu'il est (profil du bestiaire, parcours, fiche de héros) ; ses options n'en sont pas. */
const sansCorps = ({ creature: _c, carrieres: _p, heros: _h, statblock: _s, ...reste }: SceneEntity): SceneEntity => reste;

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

/** `ent` nommé `nom` ; si `nom` est vide, individu anonyme (sans `label`), ou au libellé de son statbloc, qui n'a pas
 *  d'individu anonyme. */
export function nomme(ent: SceneEntity, nom: string): SceneEntity {
  const { label: _l, ...reste } = ent;
  const label = nom.trim() || ent.statblock?.label;
  return label ? { ...reste, label } : reste;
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

/** L'inventaire d'auteur des possessions `ids`, chacune portée. */
export const portees = (ids: readonly string[]): Record<string, boolean> => tableTotale(ids, () => true);

/** `ent` aux possessions d'auteur `inventaire`, chacune portée. */
export function aLInventaire(ent: SceneEntity, inventaire: readonly string[]): SceneEntity {
  const { inventaire: _i, ...reste } = ent;
  return inventaire.length ? { ...reste, inventaire: portees(inventaire) } : reste;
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

/** Le statbloc d'un personnage (`CustomStatblock`). */
export type Statbloc = NonNullable<SceneEntity['statblock']>;
/** Une clé du profil d'un statbloc : une Caractéristique, le Mouvement ou les Blessures. */
export type CleDuProfil = keyof Statbloc['char'];


/** La Caractéristique de la Compétence `id`. */
export const caracteristiqueDeLaCompetence = (id: string): CharKey => entreeDe('skills', id, CATALOGUE)!.characteristic as CharKey;

/** `ent` en statbloc copié du profil `profil` du bestiaire (`statblockDeLaCreature`), ses options gardées, le profil
 *  gardé pour l'espèce et la forme du corps, son `label` posé : le sien, sinon celui du profil. */
export function auStatblocDuProfil(ent: SceneEntity, profil: string): SceneEntity {
  const statblock = statblockDeLaCreature(entreeDe('creatures', profil, CATALOGUE)!, ent.id);
  return { ...sansCorps(ent), creature: { id: profil }, statblock, label: ent.label ?? statblock.label };
}

/** `ent` au statbloc `statblock`. */
export const auStatbloc = (ent: SceneEntity, statblock: Statbloc): SceneEntity => ({ ...ent, statblock });

/** La valeur de la Caractéristique `k` au profil `char`, 0 si elle n'est pas chiffrée. */
const valeur = (char: Statbloc['char'], k: CharKey): number => char[k] ?? 0;

/** La valeur de test de la Compétence `id` au profil `char`, à `avances` avances sur sa Caractéristique. */
export const valeurDeLaCompetence = (char: Statbloc['char'], id: string, avances: number): number => valeur(char, caracteristiqueDeLaCompetence(id)) + avances;

/** Le profil `char` où chaque Caractéristique chiffrée gagne ce que `plus` lui donne. */
function augmente(char: Statbloc['char'], plus: Readonly<Partial<Record<CharKey, number>>>): Statbloc['char'] {
  const neuf = { ...char };
  for (const k of CHAR_KEYS) if (neuf[k] !== undefined) neuf[k] += plus[k] ?? 0;
  return neuf;
}

/** `sb` au profil `char`, chaque Compétence gardant ses avances sur sa Caractéristique. */
function auProfilGardantLesAvances(sb: Statbloc, char: Statbloc['char']): Statbloc {
  const skills = sb.skills?.map((s) => {
    const k = caracteristiqueDeLaCompetence(s.id);
    return { ...s, value: s.value - valeur(sb.char, k) + valeur(char, k) };
  });
  return { ...sb, char, ...(skills ? { skills } : {}) };
}

/** `sb` où la Compétence `c` a `avances(actuelles)` avances, ajoutée à 0 avance si elle manque. */
function aLaCompetence(sb: Statbloc, c: CompetenceDAide, avances: (actuelles: number | undefined) => number): Statbloc {
  const k = caracteristiqueDeLaCompetence(c.id);
  const skills = [...(sb.skills ?? [])];
  const i = skills.findIndex((s) => s.id === c.id && s.spec === c.spec);
  const actuelles = i >= 0 ? skills[i].value - valeur(sb.char, k) : undefined;
  const value = valeurDeLaCompetence(sb.char, c.id, avances(actuelles));
  if (i >= 0) skills[i] = { ...skills[i], value };
  else skills.push({ id: c.id, ...(c.spec ? { spec: c.spec } : {}), value });
  return { ...sb, skills };
}

/** `sb` où le Talent `id` est pris `fois` fois au moins, ajouté s'il manque. */
function auTalent(sb: Statbloc, id: string, fois: number): Statbloc {
  const talents = [...(sb.talents ?? [])];
  const i = talents.findIndex((t) => t.id === id && t.spec === undefined);
  const times = Math.max(fois, i >= 0 ? talents[i].times ?? 1 : 1);
  const talent = { id, ...(times > 1 ? { times } : {}) };
  if (i >= 0) talents[i] = { ...talents[i], ...talent };
  else talents.push(talent);
  return { ...sb, talents };
}

/** `sb` où le Trait `id` sans argument est posé, son Indice augmenté de `plus` s'il en a un chiffré, ou posé à `plus`
 *  s'il manque et que `poser`. */
function auTrait(sb: Statbloc, id: string, plus: number | undefined, poser: boolean): Statbloc {
  const traits = [...(sb.traits ?? [])];
  const i = traits.findIndex((t) => t.id === id && t.arg === undefined);
  if (i >= 0) {
    const v = traits[i].value;
    if (plus !== undefined && typeof v === 'number') traits[i] = { ...traits[i], value: v + plus };
  } else if (poser) traits.push(plus === undefined ? { id } : { id, value: plus });
  return { ...sb, traits };
}

/** Le Maxi du Talent `id` pour le personnage `ent` (`talentMaxById`), `undefined` s'il n'en a pas. */
function maxiDuTalent(ent: SceneEntity, id: string): number | undefined {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  return (c && talentMaxById(c, id, undefined, CATALOGUE)) ?? undefined;
}

/** Les aides de création, par sorte. */
export const aidesDeCreation = (): readonly Aide[] => AIDES;

/** Pourquoi l'aide de création ne s'offre pas au personnage `ent`, `undefined` si elle s'offre : elle s'applique à un
 *  profil du bestiaire seul ou à un statbloc. */
export const refusDesAides = (ent: SceneEntity): string | undefined =>
  ent.statblock || (ent.creature && !ent.carrieres) ? undefined
    : 'Les aides de création écrivent un statbloc : un PNJ de carrière ou façon PJ tire sa fiche de son parcours, qu’aucune aide ne réécrit.';

/** Le statbloc de `ent` : le sien, sinon celui de son profil du bestiaire. */
export const statblocDe = (ent: SceneEntity): Statbloc => ent.statblock ?? auStatblocDuProfil(ent, ent.creature!.id).statblock!;

/** Les aides choisies pour un statbloc : au plus une de chaque sorte, par son id, le modèle de carrière à son Niveau. */
export type AidesChoisies = Partial<Record<Aide['sorte'], { id: string; niveau: number }>>;

/** `ent` au statbloc `base` où les aides `choisies` sont appliquées dans l'ordre de l'atelier d'origine (modèle de
 *  carrière, renfort, rôle de bête) : chacune une fois, le modèle au Niveau `niveau` valant 5 avances par Niveau. Ses
 *  possessions du catalogue et ses Traits facultatifs (`combat.optionals`) s'ajoutent à ceux de `ent` ; le modèle
 *  appliqué est rendu pour ce qu'il nomme hors du statbloc. */
export function appliquerLesAides(ent: SceneEntity, base: Statbloc, choisies: AidesChoisies): { ent: SceneEntity; modele?: Extract<Aide, { sorte: 'modele' }> } {
  const choisie = <S extends Aide['sorte']>(sorte: S) => AIDES.find((a): a is Extract<Aide, { sorte: S }> => a.sorte === sorte && a.id === choisies[sorte]?.id);
  const avecTalents = (talents: readonly string[], fois: (id: string) => number) => {
    for (const id of talents) sb = auTalent(sb, id, fois(id));
  };
  let sb = base;
  let neuf: SceneEntity = { ...sansCorps(ent), ...(ent.creature ? { creature: ent.creature } : {}), statblock: sb, label: ent.label ?? base.label };
  const modele = choisie('modele');
  if (modele) {
    const niveau = choisies.modele!.niveau;
    const avances = 5 * niveau;
    sb = auProfilGardantLesAvances(sb, augmente(sb.char, tableTotale(modele.caracteristiques, () => avances)));
    for (const c of modele.competences) sb = aLaCompetence(sb, c, (a) => Math.max(a ?? 0, avances));
    const ici = auStatbloc(neuf, sb);
    avecTalents(modele.talents, (id) => Math.max(1, Math.min(niveau, maxiDuTalent(ici, id) ?? niveau)));
    const deja = new Set((ent.combat?.optionals ?? []).flatMap((o) => ('id' in o ? [o.id] : [])));
    const optionals = [...(ent.combat?.optionals ?? []), ...modele.traitsFacultatifs.filter((id) => !deja.has(id)).map((id) => ({ id }))];
    neuf = auCombat({ ...neuf, inventaire: { ...ent.inventaire, ...portees(modele.possessions) } }, 'optionals', optionals.length ? optionals : undefined);
  }
  const renfort = choisie('renfort');
  if (renfort) {
    sb = auProfilGardantLesAvances(sb, augmente(sb.char, renfort.profil));
    if (renfort.arme) sb = auTrait(sb, 'arme', renfort.arme, false);
    if (renfort.armure) sb = auTrait(sb, 'armure', renfort.armure, true);
    for (const id of renfort.traits ?? []) sb = auTrait(sb, id, undefined, true);
    avecTalents(renfort.talents ?? [], () => 1);
  }
  const role = choisie('role');
  if (role) {
    sb = aLaCompetence(sb, role.competence, (a) => (a ?? 0) + 20);
    avecTalents([role.talent], (id) => maxiDuTalent(auStatbloc(neuf, sb), id) ?? 1);
  }
  return { ent: auStatbloc(neuf, sb), ...(modele ? { modele } : {}) };
}

/** `sb` où l'auteur ajoute l'entrée `id` à sa liste `sorte` : une Compétence à 0 avance, un Trait, ou un Talent, dont
 *  le rang augmente s'il le tient (LDB 10 l.9, MyEdO/game#5815). */
export function ajouterAuStatbloc(sb: Statbloc, sorte: 'skills' | 'talents' | 'traits', id: string): Statbloc {
  if (sorte === 'skills') return aLaCompetence(sb, { id }, (a) => a ?? 0);
  if (sorte === 'talents') return auTalent(sb, id, (sb.talents?.find((t) => t.id === id && t.spec === undefined)?.times ?? 0) + 1);
  return { ...sb, traits: [...(sb.traits ?? []), { id }] };
}

/** `ent` en individu anonyme, sans nom d'auteur, à l'identifiant `ent.id` marqué de la graine `graine` : ce sur quoi le
 *  noyau tire un nom et une apparence neufs (`nomDEntite`, `ficheEditee`). MyEdO/game#5815 */
function anonymeTire(ent: SceneEntity, graine: number): SceneEntity {
  const { label: _l, ...reste } = ent;
  return { ...reste, id: `${ent.id}~${graine}` };
}

/** Le nom que le noyau tire à `ent` sur la graine `graine` (`nomDEntite`) : celui d'un individu de son espèce et de son
 *  sexe, sinon celui de sa fiche. MyEdO/game#5815 */
export const nomTire = (ent: SceneEntity, graine: number): string => nomDEntite(anonymeTire(ent, graine), () => undefined, CATALOGUE) ?? ent.id;

/** `ent` au nom fixé : le sien, sinon celui que le noyau lui donne (`nomDEntite`), qui le suit dans Mes PNJ et au
 *  combat. MyEdO/game#5815 */
export const auNomFixe = (ent: SceneEntity): SceneEntity => (ent.label ? ent : nomme(ent, nomDEntite(ent, () => undefined, CATALOGUE) ?? ''));

/** `ent` du sexe `sexe` (`appearance.sex`), son nom retiré : celui qu'on lui tirera sera de ce sexe. MyEdO/game#5815 */
export function duSexe(ent: SceneEntity, sexe: 'M' | 'F'): SceneEntity {
  const { label: _l, ...reste } = ent;
  return { ...reste, appearance: { ...ent.appearance, sex: sexe } };
}

/** L'apparence que le noyau tire à `ent` sur la graine `graine` (âge, taille, yeux, cheveux, `ficheEditee` d'un individu
 *  anonyme), en une ligne ; `undefined` s'il n'est pas d'une race qui en tire. MyEdO/game#5815 */
export function apparenceTiree(ent: SceneEntity, graine: number): string | undefined {
  const d = ficheEditee(anonymeTire(ent, graine), NARRATIF, CATALOGUE)?.details;
  if (!d) return undefined;
  const yeux = (d.eyes ?? []).map((x) => libelleDeCouleur('eyes', x, CATALOGUE)).filter((x) => x).join(' et ');
  const cheveux = libelleDeCouleur('hairs', d.hair, CATALOGUE);
  return [d.age !== undefined && `${d.age} ans`, d.height !== undefined && `${d.height} cm`, yeux && `yeux ${yeux}`, cheveux && `cheveux ${cheveux}`].filter((x) => x).join(', ');
}

/** Le parcours de `ent` : celui de sa fiche de héros, ou le sien. */
export const parcoursDuPersonnage = (ent: SceneEntity): Parcours => ent.heros?.carrieres ?? ent.carrieres ?? {};

/** Les Niveaux de la carrière actuelle de `ent` : ses Niveaux du catalogue et le Niveau atteint, `undefined` sans carrière. */
function niveauActuel(ent: SceneEntity) {
  const actuelle = carriereActuelle({ carrieres: parcoursDuPersonnage(ent) });
  return actuelle && { levels: levelsForCareer(actuelle.id, CATALOGUE), niveau: actuelle.niveau };
}

/** Une Caractéristique de la grille de `ent` : son profil (avant ses carrières, ou ses initiales de héros), ses
 *  augmentations, ses modificateurs (Talents, Traits, mutations : la valeur effective moins le profil augmenté), son
 *  total (`effectiveChar`), et si sa carrière actuelle la fait progresser. MyEdO/game#5815 */
export interface CaracteristiqueDeLaGrille { cle: CharKey; abrege: string; libelle: string; profil: number; augm: number; modif: number; total: number; deCarriere: boolean }

/** La grille des Caractéristiques de `ent`, son Mouvement et ses Blessures, lues sur sa fiche (`ficheEditee`, `ficheDuCombattant`) ;
 *  `undefined` s'il est refusé. MyEdO/game#5815 */
export function grilleDuPersonnage(ent: SceneEntity): { caracteristiques: CaracteristiqueDeLaGrille[]; mouvement: number; blessures: number } | undefined {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  if (!c) return undefined;
  const f = ficheDuCombattant(c, () => undefined)!;
  const { carrieres: _c, talentsDeCarriere: _t, competencesDeCarriere: _k, dotationsDeCarriere: _d, ...sansParcours } = ent;
  const base = ent.heros ? ent.heros.initiales : ent.carrieres ? ficheEditee(sansParcours, NARRATIF, CATALOGUE)?.characteristics ?? c.characteristics : c.characteristics;
  const actuel = niveauActuel(ent);
  const deCarriere = new Set(actuel ? availableChars(actuel.levels, actuel.niveau) : []);
  return {
    caracteristiques: f.caracteristiques.map((x) => {
      const profil = base[x.cle] ?? 0;
      return { cle: x.cle, abrege: x.abrege, libelle: x.libelle, profil, augm: c.characteristics[x.cle] - profil, modif: x.valeur - c.characteristics[x.cle], total: x.valeur, deCarriere: deCarriere.has(x.cle) };
    }),
    mouvement: f.mouvement,
    blessures: f.blessures[1],
  };
}

/** `ent`, créé façon PJ, où la Caractéristique `k` a `voulues` augmentations : ses augmentations de fiche
 *  (`heros.charAdvances`) changées de l'écart à celles que montre sa grille. MyEdO/game#5815 */
export function aLAugmentationDeCaracteristique(ent: SceneEntity, k: CharKey, voulues: number): SceneEntity {
  const montree = grilleDuPersonnage(ent)?.caracteristiques.find((x) => x.cle === k)?.augm ?? 0;
  const { [k]: actuelles = 0, ...autres } = ent.heros!.charAdvances;
  const n = actuelles + voulues - montree;
  return { ...ent, heros: { ...ent.heros!, charAdvances: n > 0 ? { ...autres, [k]: n } : autres } };
}

/** `ent` au statbloc dont les Blessures sont calculées (`char.B` retiré) si `oui`, sinon saisies à leur valeur calculée. */
export function blessuresCalculees(ent: SceneEntity, oui: boolean): SceneEntity {
  const sb = ent.statblock!;
  const { B: _b, ...char } = sb.char;
  return auStatbloc(ent, { ...sb, char: oui ? char : { ...char, B: grilleDuPersonnage(ent)?.blessures ?? 0 } });
}

/** Une Compétence de la fiche de `ent` : sa désignation, son nom, sa Caractéristique, ses Augmentations, la valeur de
 *  son Test, si sa carrière actuelle l'offre, si l'auteur la tient (et peut la retirer). MyEdO/game#5815 */
export interface CompetenceDuPersonnage { id: string; spec?: string; libelle: string; caracteristique: CharKey; augm: number; valeur: number; deCarriere: boolean; deLAuteur: boolean }

/** Les Compétences que `ent`, hors statbloc, écrit lui-même : celles de sa fiche de héros, ou ses Compétences d'auteur
 *  (`combat.skills`), chacune avec sa valeur d'écriture (Augmentations d'un héros, ou valeur de Test imprimée). */
function competencesEcrites(ent: SceneEntity): { id: string; spec?: string; value: number }[] {
  if (ent.heros) return ent.heros.skills.map((s) => ({ id: s.id, ...(s.spec ? { spec: s.spec } : {}), value: s.advances }));
  return ent.combat?.skills ?? [];
}

/** `ent` aux Compétences écrites `liste` (`competencesEcrites`). */
function auxCompetencesEcrites(ent: SceneEntity, liste: { id: string; spec?: string; value: number }[]): SceneEntity {
  if (ent.heros) return { ...ent, heros: { ...ent.heros, skills: liste.map(({ value, ...ref }) => ({ ...ref, advances: Math.max(0, value) })) } };
  return auCombat(ent, 'skills', liste.length ? liste : undefined);
}

/** Les Compétences de la fiche de `ent`, `[]` s'il est refusé. MyEdO/game#5815 */
export function competencesDuPersonnage(ent: SceneEntity): CompetenceDuPersonnage[] {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  if (!c) return [];
  const actuel = niveauActuel(ent);
  const deCarriere = new Set(actuel ? skillSlots(actuel.levels, actuel.niveau, CATALOGUE).flatMap((s) => candidatsDuSlot(s, CATALOGUE)) : []);
  const ecrites = competencesEcrites(ent);
  return ficheDuCombattant(c, () => undefined)!.competences.map((x) => ({
    id: x.id, ...(x.spec ? { spec: x.spec } : {}), libelle: x.libelle, caracteristique: x.caracteristique, augm: x.avances, valeur: x.valeur,
    deCarriere: deCarriere.has(refKey(x.id, x.spec)) || deCarriere.has(x.id), deLAuteur: ecrites.some((e) => e.id === x.id && e.spec === x.spec),
  }));
}

/** La valeur de Test imprimée de la Compétence `ref` au profil du bestiaire de `ent`, sinon celle de sa Caractéristique. */
function valeurImprimee(ent: SceneEntity, ref: { id: string; spec?: string }): number {
  const creature = entreeDe('creatures', ent.creature?.id, CATALOGUE);
  const imprimee = creature?.skills.find((s) => s.id === ref.id && s.spec === ref.spec);
  return imprimee?.value ?? (creature?.char[caracteristiqueDeLaCompetence(ref.id)] ?? 0);
}

/** `ent`, hors statbloc, où la Compétence `ref` a `voulues` Augmentations sur sa fiche, ajoutée si elle manque :
 *  l'écriture de l'auteur (fiche de héros, ou `combat.skills` par-dessus le profil du bestiaire, sous son parcours)
 *  changée de l'écart à celles que montre sa fiche. MyEdO/game#5815 */
export function aLAugmentationDeCompetence(ent: SceneEntity, ref: { id: string; spec?: string }, voulues: number): SceneEntity {
  const montree = competencesDuPersonnage(ent).find((x) => x.id === ref.id && x.spec === ref.spec)?.augm ?? 0;
  const ecart = voulues - montree;
  const liste = [...competencesEcrites(ent)];
  const i = liste.findIndex((s) => s.id === ref.id && s.spec === ref.spec);
  const depart = i >= 0 ? liste[i].value : ent.heros ? 0 : valeurImprimee(ent, ref);
  const ecrite = { id: ref.id, ...(ref.spec ? { spec: ref.spec } : {}), value: depart + ecart };
  if (i >= 0) liste[i] = ecrite;
  else liste.push(ecrite);
  return auxCompetencesEcrites(ent, liste);
}

/** `ent` sans la Compétence `ref` que son auteur écrit. MyEdO/game#5815 */
export const sansLaCompetence = (ent: SceneEntity, ref: { id: string; spec?: string }): SceneEntity =>
  auxCompetencesEcrites(ent, competencesEcrites(ent).filter((s) => !(s.id === ref.id && s.spec === ref.spec)));

/** Un Talent de la fiche de `ent` : sa désignation, son nom, son rang, son maximum (`talentMaxById`, `null` sans
 *  maximum), si l'auteur peut changer son rang (sa fiche de héros l'écrit). MyEdO/game#5815 */
export interface TalentDuPersonnage { id: string; spec?: string; libelle: string; rang: number; max: number | null; rangEditable: boolean }

/** Les Talents de la fiche de `ent`, `[]` s'il est refusé. MyEdO/game#5815 */
export function talentsDuPersonnage(ent: SceneEntity): TalentDuPersonnage[] {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  if (!c) return [];
  const ecrits = ent.heros?.talents;
  return c.talents.map((x) => ({
    id: x.talentId, ...(x.spec ? { spec: x.spec } : {}), libelle: `${libelleDe('talents', x.talentId)}${x.spec ? ` (${x.spec})` : ''}`, rang: x.times,
    max: talentMaxById(c, x.talentId, x.spec, CATALOGUE) ?? null, rangEditable: !!ecrits?.some((t) => t.id === x.talentId && t.spec === x.spec),
  }));
}

/** `ent`, créé façon PJ, où le Talent `ref` de sa fiche est pris `rang` fois, retiré à 0. MyEdO/game#5815 */
export function auRangDuTalent(ent: SceneEntity, ref: { id: string; spec?: string }, rang: number): SceneEntity {
  const talents = ent.heros!.talents.flatMap(({ times: _f, ...t }) => (t.id === ref.id && t.spec === ref.spec ? (rang > 0 ? [rang > 1 ? { ...t, times: rang } : t] : []) : [{ ...t, ...(_f ? { times: _f } : {}) }]));
  return { ...ent, heros: { ...ent.heros!, talents } };
}

/** Les Talents de carrière de `ent` par carrière et Niveau atteint (`talentsDuParcours`) : chacun que ce Niveau offre et
 *  que sa fiche ne tient pas encore, et le maximum de chacun. MyEdO/game#5815 */
export function talentsDeCarriereNonPris(ent: SceneEntity): { carriere: string; niveau: number; libelle: string; talents: { cle: string; libelle: string; max: number | null }[] }[] {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  if (!c) return [];
  const tenus = new Set(c.talents.map((t) => refKey(t.talentId, t.spec)));
  const { niveaux } = talentsDuParcours({ carrieres: parcoursDuPersonnage(ent), talentsDeCarriere: ent.talentsDeCarriere }, CATALOGUE);
  return Object.entries(niveaux).flatMap(([carriere, parNiveau]) => {
    const levels = levelsForCareer(carriere, CATALOGUE);
    return parNiveau.map(({ offerts }, i) => ({
      carriere, niveau: i + 1, libelle: levels[i]?.label ?? String(i + 1),
      talents: offerts.filter((k) => !tenus.has(k)).map((k) => {
        const r = parseRefKey(k);
        return { cle: k, libelle: `${libelleDe('talents', r.id)}${r.spec ? ` (${r.spec})` : ''}`, max: talentMaxById(c, r.id, r.spec, CATALOGUE) ?? null };
      }),
    }));
  });
}

/** `ent` qui prend le Talent `cle` (`refKey`) : ajouté à sa fiche de héros, son rang augmenté s'il le tient (LDB 10 l.9),
 *  sinon choisi à son parcours de PNJ de carrière pour sa carrière `carriere` (`talentsDeCarriere`). MyEdO/game#5815 */
export function avecLeTalent(ent: SceneEntity, cle: string, carriere: string): SceneEntity {
  const ref = parseRefKey(cle);
  if (ent.heros) {
    const tenu = ent.heros.talents.find((t) => t.id === ref.id && t.spec === ref.spec);
    return tenu ? auRangDuTalent(ent, ref, (tenu.times ?? 1) + 1) : { ...ent, heros: { ...ent.heros, talents: [...ent.heros.talents, ref] } };
  }
  return { ...ent, talentsDeCarriere: { ...ent.talentsDeCarriere, [carriere]: [...(ent.talentsDeCarriere?.[carriere] ?? []), ref] } };
}

/** Les talents de carrière d'un PNJ de carrière : un par Niveau, tiré par le noyau là où l'auteur n'en choisit pas
 *  (`porterAuParcours`), ou tous ceux que chaque Niveau offre. MyEdO/game#5815 */
export type TalentsDeCarriere = 'un' | 'tous';

/** Les Talents que chaque Niveau atteint du parcours de `ent` offre, par carrière, les choix `choisis` posés
 *  (`talentsDuParcours`). */
const offertsParCarriere = (ent: SceneEntity, choisis?: SceneEntity['talentsDeCarriere']): Record<string, string[]> =>
  Object.fromEntries(Object.entries(talentsDuParcours({ carrieres: parcoursDuPersonnage(ent), talentsDeCarriere: choisis }, CATALOGUE).niveaux)
    .map(([id, ns]) => [id, [...new Set(ns.flatMap((n) => n.offerts))]]));

/** Les talents de carrière de `ent` : tous s'il choisit chacun que ses Niveaux atteints offrent. */
export function talentsDeCarriereDe(ent: SceneEntity): TalentsDeCarriere {
  const offerts = Object.entries(offertsParCarriere(ent, ent.talentsDeCarriere));
  return offerts.length && offerts.every(([id, ks]) => ks.every((k) => ent.talentsDeCarriere?.[id]?.some((r) => refKey(r.id, r.spec) === k))) ? 'tous' : 'un';
}

/** `ent`, PNJ de carrière, aux talents de carrière `sorte` : `tous` choisit chacun que ses Niveaux atteints offrent,
 *  ceux qu'ajoute un Talent choisi compris, `un` rend le choix au noyau. MyEdO/game#5815 */
export function auxTalentsDeCarriere(ent: SceneEntity, sorte: TalentsDeCarriere): SceneEntity {
  const { talentsDeCarriere: _t, ...reste } = ent;
  if (sorte === 'un') return reste;
  let choisis: NonNullable<SceneEntity['talentsDeCarriere']> = {};
  for (let n = 0, avant = -1; n !== avant;) {
    avant = n;
    choisis = Object.fromEntries(Object.entries(offertsParCarriere(ent, choisis)).map(([id, ks]) => [id, ks.map(parseRefKey)]));
    n = Object.values(choisis).flat().length;
  }
  return { ...reste, talentsDeCarriere: choisis };
}

export type { IssueDuCombat } from '../../src/hote/combat';

/** Les deux camps d'une rencontre de l'atelier : ses PNJ alliés et ses PNJ ennemis, chacun une entité personnage. */
export interface CampsDeLaRencontre { allies: readonly SceneEntity[]; ennemis: readonly SceneEntity[] }

/** Joue à la graine `graine` la rencontre des `camps`, sans héros, jusqu'à son issue : chaque PNJ passé en ennemi
 *  authoré (`ennemiAuthoreDe`), les alliés du camp du groupe, qui voient pour lui et que la cadence `auto` pilote, sur
 *  l'arène commune en plein jour (`areneDuCombat`), dans une partie jetable fermée ensuite (`jouerLeCombat`). L'issue se
 *  lit pour le camp allié. MyEdO/game#5706 */
export function jouerLaRencontre(camps: CampsDeLaRencontre, graine: number): IssueDuCombat {
  const adversaires = [...camps.ennemis.map(ennemiAuthoreDe), ...camps.allies.map((ent) => ({ ...ennemiAuthoreDe(ent), side: 'allie' as const }))];
  const scene = areneDuCombat({ effectif: 0, adversaires, lumiere: 'jour' });
  const o = ouvrirLeLancement({ graine, regles: JEU_DE_L_ATELIER.composition.regles, cadence: 'auto', desFixes: false }, JEU_DE_L_ATELIER, () => ({ party: [], scene, projet: null, combatDirect: RENCONTRE_DE_L_ARENE }), () => {});
  try {
    return jouerLeCombat(o, [o.lancement]);
  } finally {
    o.partie.fermer();
  }
}

/** Un combattant debout à l'issue d'une rencontre : son nom, ses Blessures restantes sur leur maximum, ses États. */
export interface Survivant { nom: string; blessures: [restantes: number, max: number]; etats: { id: string; valeur: number }[] }

/** Les survivants de chaque camp de la rencontre `issue`, lus sur l'état de chaque combattant de la bataille à sa fin
 *  (`IssueDuCombat.combattants`) : ceux qui ne sont pas hors de combat (`isOutOfAction`), les alliés du camp du groupe.
 *  MyEdO/game#5706 */
export function survivantsDeLaRencontre(issue: IssueDuCombat): Record<keyof CampsDeLaRencontre, Survivant[]> {
  const debout = (kind: 'heros' | 'ennemi'): Survivant[] => issue.combattants.filter((c) => c.kind === kind && !isOutOfAction(c, CATALOGUE))
    .map((c) => ({ nom: c.label, blessures: [c.wounds.current, c.wounds.max], etats: c.conditions.map((e) => ({ id: e.id, valeur: e.value })) }));
  return { allies: debout('heros'), ennemis: debout('ennemi') };
}
