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
  listesDeSorts,
  newDraft,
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

/** Les clés du profil d'un statbloc, dans l'ordre du statbloc. */
export const CLES_DU_PROFIL: readonly CleDuProfil[] = ['M', ...CHAR_KEYS, 'B'];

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

/** `sb` où l'auteur ajoute l'entrée `id` à sa liste `sorte` : une Compétence à 0 avance, un Talent ou un Trait. */
export function ajouterAuStatbloc(sb: Statbloc, sorte: 'skills' | 'talents' | 'traits', id: string): Statbloc {
  if (sorte === 'skills') return aLaCompetence(sb, { id }, (a) => a ?? 0);
  return sorte === 'talents' ? { ...sb, talents: [...(sb.talents ?? []), { id }] } : { ...sb, traits: [...(sb.traits ?? []), { id }] };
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
