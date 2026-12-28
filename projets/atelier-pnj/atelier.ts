/** La façade du noyau de l'Atelier des PNJ (`construire.mjs`) : ce que sa page lit du noyau, par sa porte et
 *  `src/hote`, sous le catalogue de la bibliothèque de l'hôte sans règle maison, et l'écriture de l'entité personnage
 *  du schéma de Scène que chaque geste de la page fait. Un outil sans partie : son état durable est son document ; la
 *  scène d'une rencontre s'édite dans une session d'édition du noyau, et sa rencontre s'ouvre dans une partie fermée à
 *  son issue, jouée par l'écran de combat des pions. MyEdO/game#5705, MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
import { bibliothequeDeLHote, composerLeJeu } from '../../src/hote/catalogue';
import {
  bilanDesCombats,
  jouerLeCombat,
  type BilanDesCombats,
  type IssueDuCombat,
  type PertesDuCamp,
} from '../../src/hote/combat';
import { entite, ligne } from '../../src/hote/elements';
import { ficheSansPartie } from '../../src/hote/ficheEnScene';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import {
  entreesDuJeu,
  nouvellesEntrees,
  ouvrirAuGroupe,
  ouvrirLeLancement,
  type EntreesDeLEntete,
  type JeuOuvert,
  type PartieAuGroupe,
  type PartieOuverte,
} from '../../src/hote/partie';
import { apparenceDuCombattant } from '../../src/hote/projection';
import { memoParIdentite } from '../../src/lib/memoParIdentite';
import { replier } from '../../src/lib/ordre.mjs';
import { tableTotale } from '../../src/lib/tableTotale';
import { AIDES, type Aide, type CompetenceDAide } from './aides';
import {
  availableChars,
  bonusDe,
  choixDeLArg,
  especesDuCorps,
  candidatsDuSlot,
  careerLabelFor,
  displayLabelForSex,
  sexeDuPorteur,
  charModLines,
  choixDeLaSpec,
  carriereActuelle,
  CHAR_KEYS,
  careersForSpecies,
  categoryByKey,
  documentDeProjet,
  effectTableDie,
  emptyNarratif,
  entreeDe,
  entreeOuverte,
  estSpecialisable,
  especesOffertes,
  facultatifsOfferts,
  findEffectTableById,
  findTableEntry,
  fauteLisible,
  fautesDeLEntite,
  HORS_DE_LA_FICHE_DE_HEROS,
  refLabelSousCatalogue,
  isOutOfAction,
  brouillonALaDivinite,
  divinitesDeLaCarriere,
  diviniteDuTalentDeCarriere,
  diviniteDuTalentDePriere,
  ficheDeHerosDuBrouillon,
  ficheDuCombattant,
  ficheEditee,
  ficheNommee,
  levelsForCareer,
  niveauxDeCompetence,
  refusDuParcours,
  texteDeLaFaute,
  libelleDuStatut,
  libelleDeCouleur,
  makeRNG,
  offreDuRoleDeMJ,
  ouvrirLEdition,
  listesDeSorts,
  choixOuvertsDuGabarit,
  choixParDefautDuGabarit,
  libelleDeLOption,
  emplacementsDeDotation,
  emplacementsOuverts,
  libelleDeLaValeur,
  porteurDuProfil,
  quantiteImprimee,
  quotasDesGabarits,
  refusDesGabarits,
  roll,
  valeursDeLEmplacement,
  valeurDuCombattant,
  type ChoixDeDotation,
  newDraft,
  nomDEntite,
  parseRefKey,
  refKey,
  selectionDeLaDivinite,
  skillSlots,
  talentsDuParcours,
  parseSkillRef,
  parseTalentRef,
  parseTraitInstance,
  statblockDeLaCreature,
  talentMaxById,
  withCareer,
  withSpecies,
  type Catalogue,
  type CharKey,
  type CodexItem,
  type CreatorDraft,
  type Equipe,
  type Faute,
  type FicheDuPorteur,
  type ParcoursDeCarriere,
  type RNG,
  type ResultatDeLAppel,
  type Scene,
  type SceneEntity,
  type Cadence,
  preferenceDef,
  type SessionDEdition,
  type StepId,
  type TraitPose,
  BOURSE_TRAPPING_ID,
  type Money,
  type ObjetDAuteur, humanizeRefus,
  sourceDeLaGraine,
} from '../../src/noyau';

export {
  CHAR_KEYS,
  charAbr,
  fauteLisible,
  parseSceneDeProjet,
  ProjetRefuse,
  sceneEditee,
  type CharKey,
  type CodexItem,
  type Equipe,
  type Faute,
  type CreatorDraft,
  type FicheDuPorteur,
  type Money,
  type ObjetDAuteur,
  type Scene,
  type SceneEntity,
  type SessionDEdition,
} from '../../src/noyau';

/** Ce que l'atelier déclare à la partie de ses rencontres (`ouvrirLeLancement`) : aucun groupe à engager
 *  au-delà du minimum qu'exige une partie, aucun contenu de projet, sa composition sans règle maison, les peuples du
 *  bestiaire jouables (`creation-peuples-du-bestiaire`) pour les créer façon PJ. MyEdO/game#5706, MyEdO/game#6606 */
const JEU_DE_L_ATELIER = {
  tailleDuGroupe: 1, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null,
  composition: { regles: { 'creation-peuples-du-bestiaire': true } },
} as const satisfies JeuOuvert;
/** Le catalogue de l'atelier, lu à l'appel sur la bibliothèque vivante (`composerLeJeu`, mémoïsé). #6006 */
export const catalogue = (): Catalogue => composerLeJeu(JEU_DE_L_ATELIER.composition);
/** L'atelier n'a aucun narratif de projet. */
const NARRATIF = emptyNarratif();

/** Le parcours d'un PNJ : chaque carrière à son Niveau, dans l'ordre, la dernière actuelle. */
export type Parcours = ParcoursDeCarriere['carrieres'];
/** Un choix d'un menu : sa valeur et son libellé. */
export interface Choix { id: string; label: string; group?: string }

/** Les entrées de la catégorie `cle` du Compendium. */
const entreesDe = (cle: string): readonly CodexItem[] => categoryByKey(cle, bibliothequeDeLHote(), catalogue())!.items;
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
export const especesDeCreation = (): Choix[] => options(especesOffertes(newDraft(0), catalogue()));

/** Les espèces du catalogue que le profil du bestiaire de `ent` désigne par son apparence (`especesDuCorps`). */
export function especesDuProfil(ent: SceneEntity): Choix[] {
  return especesDuCorps(entreeDe('creatures', ent.creature?.id, catalogue()), catalogue()).map(({ id }) => ({ id, label: libelleDe('species', id) }));
}

/** L'espèce du personnage `ent` : celle que son apparence nomme, sinon la première que son profil désigne. */
export const especeDuPersonnage = (ent: SceneEntity): string | undefined =>
  (entreeDe('species', ent.appearance?.species, catalogue()) ? ent.appearance!.species : undefined) ?? especesDuProfil(ent)[0]?.id;

/** `ent` d'espèce `espece` (`appearance.species`). */
export const dEspece = (ent: SceneEntity, espece: string): SceneEntity => ({ ...ent, appearance: { ...ent.appearance, species: espece } });

/** Les carrières ouvertes à l'espèce `espece` (`careersForSpecies`) après le parcours `avant`, aucune sans espèce ; toutes
 *  celles qu'ouvre leur règle si `ignorer`, espèce ou non ; celle qui en prolonge une autre, seulement si `avant` porte son
 *  rang (`refusDuParcours`). MyEdO/game#6619 ; #7492 */
export const carrieresOuvertes = (espece: string | undefined, ignorer: boolean, avant: Parcours = {}): Choix[] =>
  options(careersForSpecies(entreeDe('species', espece, catalogue()), ignorer, catalogue())
    .filter((c) => !c.prolonge || refusDuParcours({ carrieres: { ...avant, [c.id]: niveauxDeLaCarriere(c.id)[0].niveau } }, {}, catalogue())?.motif !== 'parcoursCarriereAProlonger'));

/** La première carrière du parcours `parcours`, après celle qui l'ouvre, que l'espèce `espece` n'a pas ou que ses précédentes
 *  n'ouvrent pas (`refusDuParcours`), et sa raison en incise, sans majuscule ni point ; `undefined` si toutes suivent. #7492 */
export function etapeFermee(espece: string, parcours: Parcours): { id: string; raison: string } | undefined {
  const ouvertes = new Set<string>(careersForSpecies(entreeDe('species', espece, catalogue()), false, catalogue()).map((c) => c.id));
  const refus = refusDuParcours({ carrieres: parcours }, {}, catalogue());
  const faute = refus?.motif === 'parcoursCarriereAProlonger' ? refus : undefined;
  const id = Object.keys(parcours).slice(1).find((x) => !ouvertes.has(x) || x === faute?.carriere);
  if (id === undefined) return undefined;
  if (!faute || !ouvertes.has(id)) return { id, raison: humanizeRefus({ motif: 'especeFermee' }, catalogue()) };
  const texte = texteDeLaFaute({ ...faute, carriere: libelleDe('careers', id), prolongee: libelleDe('careers', faute.prolongee) });
  return { id, raison: `${texte[0].toLowerCase()}${texte.slice(1).replace(/\.$/, '')}` };
}

/** Les Niveaux de la carrière `id`, et leur libellé. */
export const niveauxDeLaCarriere = (id: string): { niveau: number; label: string }[] => levelsForCareer(id, catalogue()).map((l) => ({ niveau: l.niveau, label: l.label }));

/** Le libellé de l'entrée `id` de la collection `cle`. */
export const libelleDe = (cle: 'careers' | 'species' | 'spells' | 'mutations' | 'trappings' | 'skills' | 'talents' | 'traits' | 'creatures' | 'books', id: string): string => entreeDe(cle, id, catalogue())?.label ?? id;

/** L'entrée `id` est-elle au catalogue, dans la collection `cle` ? */
export const auCatalogue = (cle: 'creatures' | 'skills' | 'talents' | 'traits' | 'spells' | 'mutations' | 'trappings' | 'species', id: string): boolean => entreeDe(cle, id, catalogue()) !== undefined;

/** La Compétence, le Talent ou le Trait que la saisie « format livre » `texte` désigne (« Libellé (Spécialisation) »),
 *  lue par la porte. */
export const lisCompetence = (texte: string) => parseSkillRef(texte, catalogue());
export const lisTalent = (texte: string) => parseTalentRef(texte, catalogue());
export const lisTrait = (texte: string) => parseTraitInstance(texte, catalogue());

/** Le prix de la possession `id`, tel que le catalogue l'imprime, `undefined` s'il n'en imprime aucun. */
export function prixDeLaPossession(id: string): { gold?: number; silver?: number; brass?: number } | undefined {
  const prix = entreeDe('trappings', id, catalogue())?.price;
  return prix && typeof prix === 'object' ? prix : undefined;
}

/** Le personnage d'identifiant `id` du profil `profil` du bestiaire. */
export const personnageDuProfil = (profil: string, id = 'pnj'): SceneEntity => ({ id, kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: profil } });

/** Le corps d'un personnage : ce qu'il est (profil du bestiaire, parcours et ses choix, fiche de héros et
 *  l'importance écrite avec elle, `selonSonImportance`) ; ses options n'en sont pas. */
function sansCorps({ creature: _c, carrieres: _p, talentsDeCarriere: _t, competencesDeCarriere: _k, dotationsDeCarriere: _d, heros, statblock: _s, ...reste }: SceneEntity): SceneEntity {
  const { important: _i, ...sansImportance } = reste;
  return heros ? sansImportance : reste;
}

/** Les choix de carrière de `ent` que le parcours `carrieres` tient encore : les Talents et les Compétences des carrières
 *  qu'il nomme, la dotation si la carrière actuelle reste. EDO 11 l.17-21 */
function choixTenus(ent: SceneEntity, carrieres: Parcours): Pick<SceneEntity, 'talentsDeCarriere' | 'competencesDeCarriere' | 'dotationsDeCarriere'> {
  const tenus = <T>(choix: Readonly<Record<string, T>> = {}) => Object.fromEntries(Object.entries(choix).filter(([id]) => id in carrieres));
  const [talents, competences] = [tenus(ent.talentsDeCarriere), tenus(ent.competencesDeCarriere)];
  return {
    ...(Object.keys(talents).length ? { talentsDeCarriere: talents } : {}),
    ...(Object.keys(competences).length ? { competencesDeCarriere: competences } : {}),
    ...(ent.dotationsDeCarriere && carriereActuelle({ carrieres })?.id === carriereActuelle({ carrieres: ent.carrieres ?? {} })?.id ? { dotationsDeCarriere: ent.dotationsDeCarriere } : {}),
  };
}

/** `ent` au profil `profil` du bestiaire, porté au parcours `carrieres` s'il en a un, avec les choix qu'il tient encore
 *  (`choixTenus` ; PNJ de carrière, EDO 11 l.17-21). */
export const auProfil = (ent: SceneEntity, profil: string, carrieres?: Parcours): SceneEntity =>
  ({ ...sansCorps(ent), creature: { id: profil }, ...(carrieres && Object.keys(carrieres).length ? { carrieres, ...choixTenus(ent, carrieres) } : {}) });

/** Ce que `jouer` rend de la partie jetable qu'`ouvrir` ouvre à la graine `graine`, en cadence automatique et sans dés
 *  fixés, fermée ensuite. */
function dansUnePartieJetable<O extends PartieAuGroupe, T>(graine: number, ouvrir: (entrees: EntreesDeLEntete) => O, jouer: (o: O) => T): T {
  const o = ouvrir(nouvellesEntrees({ graine, regles: JEU_DE_L_ATELIER.composition.regles, cadence: 'auto', desFixes: false }));
  try {
    return jouer(o);
  } finally {
    o.partie.fermer();
  }
}

/** Le brouillon `depart` levé jusqu'à l'étape `jusqua`, chaque tirage par la porte des jets, dans une partie jetable de
 *  l'atelier à sa graine, fermée ensuite (`Partie.leverLeBrouillon`). #6118 */
export function leve(depart: CreatorDraft, jusqua: StepId): CreatorDraft {
  return dansUnePartieJetable(depart.seed, (entrees) => ouvrirAuGroupe(entrees, JEU_DE_L_ATELIER, () => {}), (o) => {
    const leve = o.partie.leverLeBrouillon(depart, jusqua);
    if ('refus' in leve) throw new Error(humanizeRefus(leve.refus, o.partie.etat().catalogue));
    return leve;
  });
}

/** La partie jetable de graine `graine` où un personnage se crée pas à pas hors du groupe, à la cadence et aux dés fixés
 *  des préférences (`entreesDuJeu`) ; son hôte la ferme à la sortie de la création. MyEdO/game#7427 */
export const partieDeCreation = (graine: number): PartieDeLHote =>
  ({ ...ouvrirAuGroupe(entreesDuJeu(graine, JEU_DE_L_ATELIER.composition.regles), JEU_DE_L_ATELIER, () => {}), lignes: 0, jour: null });

/** Le brouillon de création d'un personnage créé façon PJ, de graine `graine`, à l'espèce `espece` et à la carrière
 *  `carriere`, PNJ ou Personnage Joueur (`CreatorDraft.pnj`), levé jusqu'à sa présentation (`leve`) : les restrictions
 *  d'espèce levées si sa carrière n'est pas ouverte à son espèce (`carrieresOuvertes`). MyEdO/game#7427 */
export function brouillonDuPJ(espece: string, carriere: string, graine: number, pnj?: CreatorDraft['pnj']): CreatorDraft {
  const ignoreRestrictions = !carrieresOuvertes(espece, false).some((c) => c.id === carriere);
  return leve(withCareer({ ...withSpecies(newDraft(graine), espece), ignoreRestrictions, ...(pnj ? { pnj } : {}) }, carriere), 'presentation');
}

/** Le Niveau que `rng` tire à l'étape du Niveau du générateur `pnj-de-l-empire`. MyEdO/game#5817 ; MyEdO/game#7489 */
function niveauDuHasard(rng: RNG): number {
  const cat = catalogue();
  const generateur = entreeDe('generateurs', 'pnj-de-l-empire', cat);
  if (generateur?.sortie.genre !== 'pnj') throw new Error('le générateur « pnj-de-l-empire » ne rend pas un PNJ');
  const de = effectTableDie('niveau-de-pnj', cat);
  return generateur.sortie.niveau.parRangee[findTableEntry(findEffectTableById('niveau-de-pnj', cat).entries, roll(de.n, de.sides, rng)).id ?? ''];
}
/** Ce que l'auteur fige au tirage d'un PNJ au hasard : son espèce, sa carrière, ou la classe de sa carrière, sa divinité. */
export interface Figes { espece?: string; carriere?: string; classe?: string; divinite?: string }
/** Le PNJ que tire « Au hasard » sur la graine `graine`, hors ce que l'auteur fige (`figes`) : l'espèce et la
 *  carrière comme à la création d'un héros, levées par la porte (`leve`, LDB 04 l.91, LDB 05 l.204), une carrière de la classe figée parmi celles ouvertes à l'espèce, le Niveau (`niveauDuHasard`),
 *  le sexe, et une divinité de la carrière (`divinitesOffertes`), la figée si la carrière l'offre. MyEdO/game#5817 ;
 *  MyEdO/game#6622 */
export function tirageDuHasard(graine: number, figes: Figes): { espece: string; carriere: string; niveau: number; sexe: 'M' | 'F'; divinite?: string } {
  const rng = makeRNG(graine);
  const neuf = newDraft(graine);
  const d = leve(figes.espece ? withSpecies(neuf, figes.espece) : neuf, 'career');
  const deLaClasse = figes.classe ? carrieresOuvertes(d.speciesId, false).filter((c) => entreeDe('careers', c.id, catalogue())?.class.id === figes.classe) : [];
  const carriere = figes.carriere ?? (deLaClasse.length ? deLaClasse[rng.int(0, deLaClasse.length - 1)].id : d.careerId);
  const tire = { espece: d.speciesId, carriere, niveau: niveauDuHasard(rng), sexe: rng.int(0, 1) ? 'F' as const : 'M' as const };
  const dieux = divinitesDeLaCarriere(carriere, catalogue());
  const divinite = figes.divinite && dieux.includes(figes.divinite) ? figes.divinite : dieux.length ? dieux[rng.int(0, dieux.length - 1)] : undefined;
  return { ...tire, ...(divinite ? { divinite } : {}) };
}
/** Les divinités qu'offre la carrière `carriere` (`divinitesDeLaCarriere`), chacune son libellé. MyEdO/game#6622 */
export const divinitesOffertes = (carriere: string): { id: string; label: string }[] =>
  divinitesDeLaCarriere(carriere, catalogue()).map((id) => ({ id, label: entreeDe('gods', id, catalogue())?.label ?? id }));
/** La classe de la carrière `id`. MyEdO/game#5817 */
export const classeDeLaCarriere = (id: string): string | undefined => entreeDe('careers', id, catalogue())?.class.id;
/** Le premier profil du bestiaire qui désigne l'espèce `espece` (`especesDuProfil`). MyEdO/game#5817 */
export const profilDeLEspece = (espece: string): string | undefined =>
  profilsDuBestiaire().find((p) => especesDuProfil(personnageDuProfil(p.id)).some((x) => x.id === espece))?.id;

/** Un personnage créé façon PJ : le brouillon entier de sa création, que sa fiche suit, et sa divinité quand son Talent
 *  de carrière ne la nomme pas elle-même (`brouillonALaDivinite`). MyEdO/game#7427 ; MyEdO/game#6622 */
export interface BrouillonSuivi { brouillon: CreatorDraft; divinite?: string }

/** La fiche de héros du brouillon `d` au parcours `carrieres` (`ficheDeHerosDuBrouillon`), sous la divinité `divinite`
 *  donnée à part (`selectionDeLaDivinite`). MyEdO/game#6622 */
export const ficheALaDivinite = (d: CreatorDraft, carrieres: Parcours, divinite: string | undefined) =>
  ficheDeHerosDuBrouillon(d, carrieres, catalogue(), divinite === undefined ? undefined : selectionDeLaDivinite(divinite, catalogue()));

/** `ent` à l'importance du personnage que crée `d` : important, un Personnage Joueur ou un PNJ important ; sans
 *  importance, un PNJ ordinaire. LDB 18 l.46 ; LDB 17 l.9 */
function selonSonImportance({ important: _i, ...ent }: SceneEntity, d: CreatorDraft): SceneEntity {
  return !d.pnj || d.pnj.important ? { ...ent, important: true } : ent;
}

/** `ent` créé façon PJ (`heros`), l'espèce de son apparence et ses options de profil (`HORS_DE_LA_FICHE_DE_HEROS`) laissées à sa fiche : la fiche du brouillon suivi `suivi` au
 *  parcours `carrieres`, dont la première carrière est celle du brouillon (`ficheALaDivinite`), et son importance
 *  (`selonSonImportance`). */
export function faconPJ(ent: SceneEntity, suivi: BrouillonSuivi, carrieres: Parcours): SceneEntity {
  const { appearance, ...reste } = HORS_DE_LA_FICHE_DE_HEROS.reduce((e, k) => auCombat(e, k, undefined), sansCorps(ent));
  const { species: _e, ...apparence } = appearance ?? {};
  return selonSonImportance({ ...reste, ...(Object.keys(apparence).length ? { appearance: apparence } : {}), heros: ficheALaDivinite(suivi.brouillon, carrieres, suivi.divinite) }, suivi.brouillon);
}

type FicheDeHeros = NonNullable<SceneEntity['heros']>;
/** Le nombre `tenu` changé de l'écart de `de` à `vers`, jamais négatif. */
const decale = (tenu = 0, de = 0, vers = 0): number => Math.max(0, tenu + vers - de);
/** Les nombres par Caractéristique de `tenus` changés de l'écart de `de` à `vers` (`decale`). */
const caracteristiquesDecalees = (tenus: FicheDeHeros['charAdvances'], de: FicheDeHeros['charAdvances'], vers: FicheDeHeros['charAdvances']) =>
  tableTotale(CHAR_KEYS, (k) => decale(tenus[k], de[k], vers[k]));

/** Les entrées de `tenus` changées de l'écart de `de` à `vers`, chacune à sa clé `cle` et à son nombre `n` (`poser`) :
 *  gardée à un nombre positif, ou à zéro (`zeroGarde`) si `vers` la tient sans que `tenus` l'ait retirée de `de`, ou si
 *  `tenus` la tient sans que `de` la tienne. */
function decalees<T>(tenus: readonly T[], de: readonly T[], vers: readonly T[], cle: (x: T) => string, n: (x: T) => number, poser: (x: T, k: number) => T, zeroGarde = false): T[] {
  const dans = (l: readonly T[], k: string) => l.find((x) => cle(x) === k);
  const toutes = new Map<string, T>();
  for (const x of [...tenus, ...vers]) if (!toutes.has(cle(x))) toutes.set(cle(x), x);
  return [...toutes].flatMap(([k, x]) => {
    const [t, a, b] = [dans(tenus, k), dans(de, k), dans(vers, k)];
    const v = decale(t && n(t), a && n(a), b && n(b));
    return v > 0 || (zeroGarde && ((b && (t || !a)) || (t && !a))) ? [n(x) === v ? x : poser(x, v)] : [];
  });
}

/** `ent` créé façon PJ dont la fiche suit le brouillon passé de `avant` à `apres`, chacun sous sa divinité : chaque
 *  valeur que le brouillon décide changée de l'écart des deux fiches (`ficheALaDivinite`), ce que l'auteur y a écrit
 *  gardé, chaque Talent au plus à son Maxi (`auRangDuTalent`, LDB 10 l.18) ; d'une autre espèce ou d'une autre première
 *  carrière, sa fiche refaite (`faconPJ`) : la carrière neuve au Niveau que son parcours lui tenait, sinon au Niveau 1,
 *  puis les suivantes que rien ne ferme (`etapeFermee`). Son importance suit `apres` (`selonSonImportance`). Lève
 *  si une fiche se refuse. MyEdO/game#5815 ; MyEdO/game#7427 */
export function selonLeBrouillon(ent: SceneEntity, avant: BrouillonSuivi, apres: BrouillonSuivi): SceneEntity {
  const heros = ent.heros!;
  const { speciesId, careerId } = apres.brouillon;
  if (avant.brouillon.speciesId !== speciesId || avant.brouillon.careerId !== careerId) {
    const [premiere, ...suivantes] = Object.entries(heros.carrieres);
    const parcours = Object.fromEntries([premiere[0] === careerId ? premiere : [careerId, 1], ...suivantes]);
    for (let fermee = etapeFermee(speciesId, parcours); fermee; fermee = etapeFermee(speciesId, parcours)) delete parcours[fermee.id];
    return faconPJ(ent, apres, parcours);
  }
  const [a, b] = [avant, apres].map((s) => ficheALaDivinite(s.brouillon, heros.carrieres, s.divinite));
  const designation = (x: { id: string; spec?: string }) => refKey(x.id, x.spec);
  const { variante: _variante, options: _options, ...reste } = heros;
  const suivie = <K extends 'variante' | 'options'>(cle: K) => (JSON.stringify(a[cle]) === JSON.stringify(b[cle]) ? heros : b)[cle];
  const [variante, options] = [suivie('variante'), suivie('options')];
  const talents = decalees(heros.talents, a.talents, b.talents, designation, (x) => x.times ?? 1, ({ times: _t, ...x }, k) => (k > 1 ? { ...x, times: k } : x));
  const suivi = selonSonImportance({ ...ent, heros: {
    ...reste,
    talents,
    initiales: caracteristiquesDecalees(heros.initiales, a.initiales, b.initiales),
    charAdvances: Object.fromEntries(Object.entries(caracteristiquesDecalees(heros.charAdvances, a.charAdvances, b.charAdvances)).filter(([, n]) => n)),
    skills: decalees(heros.skills, a.skills, b.skills, designation, (x) => x.advances, (x, advances) => ({ ...x, advances }), true),
    trappings: decalees(heros.trappings, a.trappings, b.trappings, (x) => JSON.stringify('texte' in x ? [x.texte] : [x.id, x.spec, x.qualities]), (x) => quantiteImprimee(x.count), ({ count: _c, ...x }, k) => (k > 1 ? { ...x, count: { fixed: k } } : x)),
    spells: decalees(heros.spells, a.spells, b.spells, String, () => 1, (x) => x),
    fate: decale(heros.fate, a.fate, b.fate),
    resilience: decale(heros.resilience, a.resilience, b.resilience),
    ...(variante ? { variante } : {}),
    ...(options ? { options } : {}),
  } }, apres.brouillon);
  if (!fautesDuPersonnage(suivi).length) return suivi;
  const sansTalent: SceneEntity = { ...suivi, heros: { ...suivi.heros!, talents: [] } };
  return talents.reduce((x, { times, ...ref }) => auRangDuTalent(x, ref, times ?? 1), sansTalent);
}

/** La divinité du brouillon suivi `s` : la sienne, sauf si son Talent de carrière en nomme une autre
 *  (`diviniteDuTalentDeCarriere`, `diviniteDuTalentDePriere`) ; alors celle de ce Talent. MyEdO/game#7519 */
export function diviniteDuSuivi({ brouillon, divinite }: BrouillonSuivi): string | undefined {
  const nommee = diviniteDuTalentDeCarriere(brouillon, catalogue());
  if (nommee === undefined) return divinite;
  return divinite !== undefined && diviniteDuTalentDePriere(brouillon.careerTalent!.id, divinite, catalogue()) === nommee ? divinite : nommee;
}

/** Le brouillon suivi du brouillon `d` à une divinité de sa carrière (`divinitesDeLaCarriere`, `brouillonALaDivinite`) :
 *  `divinite`, sinon celle de son Talent de carrière, chacune si sa carrière l'offre, sinon une tirée sur la graine du
 *  brouillon ; sans divinité offerte, `d` tel quel. MyEdO/game#6622 */
export function suiviALaDivinite(d: CreatorDraft, divinite: string | undefined): BrouillonSuivi {
  const dieux = divinitesDeLaCarriere(d.careerId, catalogue());
  if (!dieux.length) return { brouillon: d };
  const dieu = [divinite, diviniteDuTalentDeCarriere(d, catalogue())].find((x) => x !== undefined && dieux.includes(x));
  return brouillonALaDivinite(d, dieu ?? dieux[makeRNG(d.seed).int(0, dieux.length - 1)], catalogue());
}

/** Le brouillon suivi neuf du personnage créé façon PJ d'espèce `espece` et de carrière `carriere`, sur la graine
 *  `graine`, PNJ ou Personnage Joueur (`brouillonDuPJ`), à la divinité `divinite` (`suiviALaDivinite`).
 *  MyEdO/game#5815 ; MyEdO/game#6622 */
export const brouillonSuiviNeuf = (espece: string, carriere: string, graine: number, pnj: CreatorDraft['pnj'], divinite?: string): BrouillonSuivi =>
  suiviALaDivinite(brouillonDuPJ(espece, carriere, graine, pnj), divinite);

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

/** La fiche de `ent` est-elle celle d'un individu nommé, que la variation laisse telle (`ficheNommee`) ? LDB 77 l.85,
 *  MyEdO/game#5883 */
export const ficheDIndividuNomme = (ent: SceneEntity): boolean => ficheNommee(ent, () => undefined, catalogue());

/** `ent` aux Caractéristiques variées au spawn (`combat.randomChars`, LDB 77 l.109) si `oui`, tirées sur la graine
 *  `graine` (`combat.graineDuTirage`) si elle est donnée ; sinon au profil du livre. */
export function varie(ent: SceneEntity, oui: boolean, graine?: number): SceneEntity {
  const tire = auCombat(ent, 'randomChars', oui ? true : undefined);
  return oui && graine === undefined ? tire : auCombat(tire, 'graineDuTirage', oui ? graine : undefined);
}
/** `ent` aux sorts choisis `sorts` (`combat.spells`). */
const auxSorts = (ent: SceneEntity, sorts: readonly string[]): SceneEntity => auCombat(ent, 'spells', sorts.length ? [...sorts] : undefined);

/** `ent` aux mutations choisies `mutations`. */
export function auxMutations(ent: SceneEntity, mutations: readonly string[]): SceneEntity {
  const { mutations: _m, ...reste } = ent;
  return mutations.length ? { ...reste, mutations: [...mutations] } : reste;
}

/** L'inventaire d'auteur des possessions `ids`, chacune portée. */
export const portees = (ids: readonly string[]): Record<string, boolean> => tableTotale(ids, () => true);


/** La fiche du personnage `ent` (`ficheEditee`, puis `ficheDuCombattant`), ou ses fautes (`fautesDeLEntite`) s'il est
 *  refusé. */
export function ficheDuPersonnage(ent: SceneEntity): { fiche: FicheDuPorteur } | { fautes: readonly Faute[] } {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  return c ? { fiche: ficheDuCombattant(c, () => undefined)! } : { fautes: fautesDeLEntite(ent, catalogue()) };
}

/** La fiche en scène de `ent`, ouverte à sa chose `objet`, et sous ses pages les `notes` que l'Atelier en garde ; ou ses fautes. */
export function ficheDeSceneDe(ent: SceneEntity, notes: readonly string[], objet?: string): ReturnType<typeof ficheSansPartie> | { fautes: string[] } {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return { fautes: fautesDuPersonnage(ent).map(fauteLisible) };
  const { zones, scene } = ficheSansPartie(c, catalogue(), objet);
  return { scene, zones: { ...zones, 'fiche.sections': [...zones['fiche.sections'], ...(notes.length ? [entite('section/notes', 'Notes', notes.map((x, i) => ligne(`note/${i}`, x)))] : [])] } };
}

/** Ce que montre le personnage `ent` hors d'une partie : l'apparence de sa fiche ; `undefined` s'il est refusé. */
export const figureDuPersonnage = memoParIdentite((ent: SceneEntity) => {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return undefined;
  const { portee, forme } = apparenceDuCombattant(c, catalogue());
  return { portee, forme, camp: 'heros' as const };
});

/** Les fautes de l'entité `ent` sous le catalogue de l'atelier (`fautesDeLEntite`). */
export const fautesDuPersonnage = (ent: unknown): readonly Faute[] => fautesDeLEntite(ent, catalogue());

/** Le statbloc d'un personnage (`CustomStatblock`). */
export type Statbloc = NonNullable<SceneEntity['statblock']>;
/** Une clé du profil d'un statbloc : une Caractéristique, le Mouvement ou les Blessures. */
export type CleDuProfil = keyof Statbloc['char'];


/** La Caractéristique de la Compétence `id`. */
export const caracteristiqueDeLaCompetence = (id: string): CharKey => entreeDe('skills', id, catalogue())!.characteristic as CharKey;

/** `ent` en statbloc copié du profil `profil` du bestiaire (`statblockDeLaCreature`), ses options gardées, le profil
 *  gardé pour l'espèce et la forme du corps, son `label` posé : le sien, sinon celui du profil. */
export function auStatblocDuProfil(ent: SceneEntity, profil: string): SceneEntity {
  const statblock = statblockDeLaCreature(entreeDe('creatures', profil, catalogue())!, ent.id, sourceDeLaGraine);
  return { ...sansCorps(ent), creature: { id: profil }, statblock, label: ent.label ?? statblock.label };
}

/** L'accroche du profil du bestiaire `id` : le premier paragraphe de sa description, en texte, `undefined` sans
 *  description. MyEdO/game#5815 */
export const accrocheDuProfil = (id: string): string | undefined =>
  entreeDe('creatures', id, catalogue())?.desc?.split(/\n{2,}/)[0].replace(/[*_]/g, '').trim() || undefined;

/** `ent` au statbloc vide d'un PNJ fait à partir de rien, hors du bestiaire, nommé du sien. MyEdO/game#5815 */
export function aPartirDeRien(ent: SceneEntity): SceneEntity {
  const statblock: Statbloc = { type: 'statblock', label: 'PNJ', char: {} };
  return { ...sansCorps(ent), statblock, label: ent.label ?? statblock.label };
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
  const c = ficheEditee(ent, NARRATIF, catalogue());
  return (c && talentMaxById(c, id, undefined, catalogue())) ?? undefined;
}

/** Les aides de création, par sorte. */
export const aidesDeCreation = (): readonly Aide[] => AIDES;

/** La fiche de `ent` est-elle celle d'un profil du bestiaire seul ou d'un statbloc, et non d'un parcours de carrière ou
 *  d'une fiche de héros ? Les aides de création et les gabarits de créature ne s'offrent qu'à elle. CRB 113 ;
 *  MyEdO/game#6005, MyEdO/game#6541 */
export const ficheDeProfil = (ent: SceneEntity): boolean => !!(ent.statblock || (ent.creature && !ent.carrieres));

/** Les gabarits de créature que `ent` applique (`combat.gabarits`). */
const gabaritsDe = (ent: SceneEntity): NonNullable<NonNullable<SceneEntity['combat']>['gabarits']> => ent.combat?.gabarits ?? [];
/** `ent` aux gabarits `gabarits`, retirés s'il n'en reste aucun. */
export const auxGabarits = (ent: SceneEntity, gabarits: ReturnType<typeof gabaritsDe>): SceneEntity => auCombat(ent, 'gabarits', gabarits.length ? gabarits : undefined);
/** Le porteur des armes que dotent les gabarits de `ent` : son profil du bestiaire (`porteurDuProfil`). */
const porteurDe = (ent: SceneEntity) => porteurDuProfil(entreeDe('creatures', ent.creature?.id, catalogue()) ?? {}, catalogue());

/** Le gabarit `id` appliqué par `ent`, chaque choix à sa première option (`choixParDefautDuGabarit`). */
const gabaritNeuf = (ent: SceneEntity, id: string) => {
  const choix = choixParDefautDuGabarit(id, porteurDe(ent), catalogue());
  return { id, ...(Object.keys(choix).length ? { choix } : {}) } as ReturnType<typeof gabaritsDe>[number];
};

/** Les gabarits de créature offerts à `ent`, groupés par leur livre : ceux qu'il n'applique pas et qu'il prend sans faute
 *  (`refusDesGabarits`) à la suite des siens. TT 03 l.110, l.220, l.276, l.324 ; TT 10 l.97-111 ; MyEdO/game#6005, MyEdO/game#6016 */
export function gabaritsOfferts(ent: SceneEntity): Choix[] {
  const appliques = gabaritsDe(ent);
  return entreesDe('creatureTemplates').flatMap(({ id, label }) => {
    const def = entreeDe('creatureTemplates', id, catalogue())!;
    return appliques.some((g) => g.id === id) || refusDesGabarits([...appliques, gabaritNeuf(ent, id)], ent.creature?.id, catalogue()).length
      ? [] : [{ id, label, ...(def.source ? { group: libelleDe('books', def.source.book) } : {}) }];
  });
}

/** `ent` qui applique de plus le gabarit `id`, chaque choix à sa première option (`choixParDefautDuGabarit`). */
export const avecLeGabarit = (ent: SceneEntity, id: string): SceneEntity => auxGabarits(ent, [...gabaritsDe(ent), gabaritNeuf(ent, id)]);
/** `ent` sans son `rang`-ième gabarit. */
export const sansLeGabarit = (ent: SceneEntity, rang: number): SceneEntity => auxGabarits(ent, gabaritsDe(ent).filter((_, i) => i !== rang));

/** Un choix d'un gabarit appliqué : sa clé (`skills:<rang>`, `talents:<rang>`, `options:<id>` ou l'adresse d'une
 *  dotation), son nom, ses valeurs et celle retenue. */
export interface ChoixDuGabarit { cle: string; libelle: string; valeurs: Choix[]; valeur: string | undefined }
/** Un gabarit que le personnage applique : son rang, son id, son nom et ses choix. */
export interface GabaritDuPersonnage { rang: number; id: string; libelle: string; choix: ChoixDuGabarit[] }

/** Le nom de la désignation `d` de la Compétence (`skills`) ou du Talent (`talents`). */
const libelleDeDesignation = (ds: SorteSpecialisable, d: { id: string; spec?: string }): string =>
  `${libelleDe(ds, d.id)}${d.spec ? ` (${specialisationsDe(ds, d.id)?.find((c) => c.id === d.spec)?.label ?? d.spec})` : ''}`;

/** Les gabarits que `ent` applique, chacun ses choix ouverts (`choixOuvertsDuGabarit`), ses dotations au choix et ses
 *  options : celles que sa créature prend (`pour`, TT 03 l.537-565 ; MyEdO/game#6016), et celles qu'il a prises. */
export function gabaritsDuPersonnage(ent: SceneEntity): GabaritDuPersonnage[] {
  return gabaritsDe(ent).map((g, rang) => {
    const gabarit = entreeDe('creatureTemplates', g.id, catalogue())!;
    const avancement = choixOuvertsDuGabarit(g.id, catalogue(), porteurDe(ent).groups).map(({ sorte, rang: r, options }) => {
      const retenu = g.choix?.[sorte]?.[r];
      return {
        cle: `${sorte}:${r}`, libelle: sorte === 'skills' ? 'Compétence' : 'Talent',
        valeurs: options.map((o) => ({ id: refKey(o.id, o.spec), label: libelleDeDesignation(sorte, o) })), valeur: retenu && refKey(retenu.id, retenu.spec),
      };
    });
    const choisis = (g.choix?.dotations ?? {}) as ChoixDeDotation;
    const dotations = emplacementsOuverts(gabarit.dotations ?? [], choisis).map((e) => ({
      cle: e.adresse, libelle: 'Dotation',
      valeurs: valeursDeLEmplacement(e, porteurDe(ent), catalogue()).map((v) => ({ id: String(v), label: libelleDeLaValeur(e, v, catalogue()) })),
      valeur: choisis[e.adresse] === undefined ? undefined : String(choisis[e.adresse]),
    }));
    const creature = ent.creature?.id;
    const admises = (gabarit.options ?? []).filter((o) => g.choix?.options?.includes(o.id) || creature === undefined || !o.pour || o.pour.some((x) => x === creature));
    const options = admises.map((o) => ({
      cle: `options:${o.id}`, libelle: libelleDeLOption(o, catalogue()),
      valeurs: [{ id: 'sans', label: 'Sans' }, { id: 'avec', label: 'Avec' }], valeur: g.choix?.options?.includes(o.id) ? 'avec' : 'sans',
    }));
    return { rang, id: g.id, libelle: gabarit.label, choix: [...avancement, ...dotations, ...options] };
  });
}

/** `ent` où le choix `cle` de son `rang`-ième gabarit (`ChoixDuGabarit`) retient `valeur`. */
export function auChoixDuGabarit(ent: SceneEntity, rang: number, cle: string, valeur: string): SceneEntity {
  return auxGabarits(ent, gabaritsDe(ent).map((g, i) => {
    if (i !== rang) return g;
    const [sorte, r] = cle.split(':');
    if (sorte === 'skills' || sorte === 'talents') {
      const liste = [...(g.choix?.[sorte] ?? [])];
      const { id, spec } = parseRefKey(valeur);
      liste[Number(r)] = { id, ...(spec ? { spec } : {}) };
      return { ...g, choix: { ...g.choix, [sorte]: liste } };
    }
    if (sorte === 'options') {
      const prises = (g.choix?.options ?? []).filter((o) => o !== r);
      return { ...g, choix: { ...g.choix, options: valeur === 'avec' ? [...prises, r] : prises } };
    }
    const e = emplacementsDeDotation(entreeDe('creatureTemplates', g.id, catalogue())!.dotations ?? []).find((x) => x.adresse === cle)!;
    return { ...g, choix: { ...g.choix, dotations: { ...g.choix?.dotations, [cle]: e.sorte === 'branches' ? Number(valeur) : valeur } } };
  }));
}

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

/** `ent` à l'identifiant `ent.id` marqué de la graine `graine` : ce sur quoi le noyau tire un nom et une apparence neufs
 *  (`nomDEntite`, `ficheEditee`). MyEdO/game#5815 */
const aLaGraine = (ent: SceneEntity, graine: number): SceneEntity => ({ ...ent, id: `${ent.id}~${graine}` });

/** Le nom que le noyau tire à `ent` sur la graine `graine` (`nomDEntite`), son nom d'auteur retiré : celui d'un individu
 *  de son espèce et de son sexe, sinon celui de sa fiche. MyEdO/game#5815 */
export function nomTire(ent: SceneEntity, graine: number): string {
  const { label: _l, ...reste } = aLaGraine(ent, graine);
  return nomDEntite(reste, () => undefined, sourceDeLaGraine, catalogue()) ?? ent.id;
}

/** `ent` au nom fixé : le sien, sinon celui que le noyau lui donne (`nomDEntite`), qui le suit dans Mes personnages et au
 *  combat. MyEdO/game#5815 */
export const auNomFixe = (ent: SceneEntity): SceneEntity => (ent.label ? ent : nomme(ent, nomDEntite(ent, () => undefined, sourceDeLaGraine, catalogue()) ?? ''));

/** `ent` du sexe `sexe` (`appearance.sex`), son nom retiré : celui qu'on lui tirera sera de ce sexe. MyEdO/game#5815 */
export function duSexe(ent: SceneEntity, sexe: 'M' | 'F'): SceneEntity {
  const { label: _l, ...reste } = ent;
  return { ...reste, appearance: { ...ent.appearance, sex: sexe } };
}

/** L'apparence que le noyau tire à `ent` sur la graine `graine` (âge, taille, yeux, cheveux, `ficheEditee` d'un individu
 *  de race), en une ligne ; `undefined` s'il n'est pas d'une race qui en tire. MyEdO/game#5815 */
export function apparenceTiree(ent: SceneEntity, graine: number): string | undefined {
  const d = ficheEditee(aLaGraine(ent, graine), NARRATIF, catalogue())?.details;
  return d && physiqueEnUneLigne(d);
}

/** Le physique `d` (âge, taille, yeux, cheveux) en une ligne, vide sans aucun trait. */
export function physiqueEnUneLigne(d: Pick<CreatorDraft, 'age' | 'height' | 'yeux' | 'cheveux'>): string {
  const yeux = (d.yeux ?? []).map((x) => libelleDeCouleur('yeux', x, catalogue())).filter((x) => x).join(' et ');
  const cheveux = libelleDeCouleur('cheveux', d.cheveux, catalogue());
  return [d.age !== undefined && `${d.age} ans`, d.height !== undefined && `${d.height} cm`, yeux && `yeux ${yeux}`, cheveux && `cheveux ${cheveux}`].filter((x) => x).join(', ');
}

/** Le sous-titre d'office de l'encadré de `ent` : son espèce, ou son profil du bestiaire que son nom ne dit
 *  pas, son Niveau de carrière actuel (sa carrière accordée à son
 *  sexe et son rang), ses carrières passées, puis le Statut de ce Niveau. MyEdO/game#5815 */
export function sousTitreDOffice(ent: SceneEntity): string {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  const f = c && ficheDuCombattant(c, () => undefined);
  const porteur = { appearanceOverride: ent.appearance, creatureId: ent.creature?.id };
  const carriere = (id: string) => careerLabelFor({ career: id, ...porteur });
  const etapes = Object.entries(parcoursDuPersonnage(ent));
  const actuelle = etapes[etapes.length - 1] as [string, number] | undefined;
  const niveau = actuelle && levelsForCareer(actuelle[0], catalogue()).find((l) => l.niveau === actuelle[1]);
  const profil = entreeDe('creatures', ent.creature?.id, catalogue())?.label;
  const tete = [
    f?.espece?.libelle ?? (profil && !replier(ent.label ?? profil).includes(replier(profil)) ? profil : undefined),
    actuelle ? `${niveau ? displayLabelForSex(sexeDuPorteur(porteur, catalogue()), niveau.label, niveau.labelF) : carriere(actuelle[0])} (${carriere(actuelle[0])} ${actuelle[1]})` : f?.carriere?.libelle,
    ...etapes.slice(0, -1).map(([id]) => `ex-${carriere(id)}`),
  ].filter((x) => x).join(', ');
  return niveau ? `${tete} — ${libelleDuStatut(niveau.statut)}` : tete;
}

/** Le Bonus d'Endurance de la fiche de `ent` (`bonusDe`), `undefined` s'il est refusé. MyEdO/game#5817 */
export function bonusDEndurance(ent: SceneEntity): number | undefined {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  return c ? bonusDe(c, 'endurance', undefined, catalogue()) : undefined;
}

/** La valeur du PNJ `ent` (`valeurDuCombattant`), `undefined` s'il est refusé ou sans valeur. MyEdO/game#6552 */
export function valeurDuPersonnage(ent: SceneEntity): number | undefined {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  return c && valeurDuCombattant(c, catalogue());
}

/** Le parcours de `ent` : celui de sa fiche de héros, ou le sien. */
export const parcoursDuPersonnage = (ent: SceneEntity): Parcours => ent.heros?.carrieres ?? ent.carrieres ?? {};

/** Les Niveaux de la carrière actuelle de `ent` : ses Niveaux du catalogue, ceux dont les Compétences sont de carrière
 *  (`niveauxDeCompetence`) et le Niveau atteint, `undefined` sans carrière. */
function niveauActuel(ent: SceneEntity) {
  const actuelle = carriereActuelle({ carrieres: parcoursDuPersonnage(ent) });
  return actuelle && { levels: levelsForCareer(actuelle.id, catalogue()), deCompetence: niveauxDeCompetence({}, actuelle.id, catalogue()), niveau: actuelle.niveau };
}

/** Une Caractéristique de la grille de `ent` : son profil (avant ses carrières ; d'un héros, sa valeur stockée sans ses Augmentations), ses
 *  augmentations, ses modificateurs (Talents, Traits, mutations : la valeur effective moins le profil augmenté), son
 *  total (`effectiveChar`), et si sa carrière actuelle la fait progresser. MyEdO/game#5815 */
export interface CaracteristiqueDeLaGrille { cle: CharKey; abrege: string; libelle: string; profil: number; augm: number; modif: number; total: number; deCarriere: boolean }

/** La grille des Caractéristiques de `ent`, son Mouvement et ses Blessures, lues sur sa fiche (`ficheEditee`, `ficheDuCombattant`) ;
 *  `undefined` s'il est refusé. MyEdO/game#5815 */
export function grilleDuPersonnage(ent: SceneEntity): { caracteristiques: CaracteristiqueDeLaGrille[]; mouvement: number; blessures: number } | undefined {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return undefined;
  const f = ficheDuCombattant(c, () => undefined)!;
  const { carrieres: _c, talentsDeCarriere: _t, competencesDeCarriere: _k, dotationsDeCarriere: _d, ...sansParcours } = ent;
  const base = ent.heros ? tableTotale(CHAR_KEYS, (k) => c.characteristics[k] - (c.charAdvances?.[k] ?? 0)) : ficheEditee(auCombat(sansParcours, 'charAdvances', undefined), NARRATIF, catalogue())?.characteristics ?? c.characteristics;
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

/** Les sources des modificateurs des Caractéristiques de `ent` (`charModLines`) : chacune, la Caractéristique qu'elle
 *  porte, en abrégé, et sa valeur ; `[]` s'il est refusé. MyEdO/game#5815 */
export function sourcesDesModificateurs(ent: SceneEntity): { source: string; abrege: string; valeur: number }[] {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  return ficheDuCombattant(c, () => undefined)!.caracteristiques.flatMap((x) => charModLines(c, x.cle, catalogue()).map((l) => ({ source: l.label, abrege: x.abrege, valeur: l.value })));
}

/** `ent`, hors statbloc, où la Caractéristique `k` a `voulues` augmentations : celles qu'écrit l'auteur (`heros.charAdvances`
 *  d'un PNJ façon PJ, sinon `combat.charAdvances` par-dessus le profil du bestiaire et son parcours) changées de l'écart
 *  à celles que montre sa grille. MyEdO/game#5815 */
export function aLAugmentationDeCaracteristique(ent: SceneEntity, k: CharKey, voulues: number): SceneEntity {
  const montree = grilleDuPersonnage(ent)?.caracteristiques.find((x) => x.cle === k)?.augm ?? 0;
  const { [k]: actuelles = 0, ...autres } = (ent.heros ? ent.heros.charAdvances : ent.combat?.charAdvances) ?? {};
  const n = actuelles + voulues - montree;
  const avances = n > 0 ? { ...autres, [k]: n } : autres;
  if (ent.heros) return { ...ent, heros: { ...ent.heros, charAdvances: avances } };
  return auCombat(ent, 'charAdvances', Object.keys(avances).length ? avances : undefined);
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
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  const actuel = niveauActuel(ent);
  const deCarriere = new Set(actuel ? skillSlots(actuel.deCompetence, actuel.niveau, catalogue()).flatMap((s) => candidatsDuSlot(s, catalogue())) : []);
  const ecrites = competencesEcrites(ent);
  return [...ficheDuCombattant(c, () => undefined)!.competences].sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')).map((x) => ({
    id: x.id, ...(x.spec ? { spec: x.spec } : {}), libelle: x.libelle, caracteristique: x.caracteristique, augm: x.avances, valeur: x.valeur,
    deCarriere: deCarriere.has(refKey(x.id, x.spec)) || deCarriere.has(x.id), deLAuteur: ecrites.some((e) => e.id === x.id && e.spec === x.spec),
  }));
}

/** La valeur de Test imprimée de la Compétence `ref` au profil du bestiaire de `ent`, sinon celle de sa Caractéristique. */
function valeurImprimee(ent: SceneEntity, ref: { id: string; spec?: string }): number {
  const creature = entreeDe('creatures', ent.creature?.id, catalogue());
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

/** La Compétence ou le Talent `x` est-il celui que désigne `ref` ? */
const memeRef = (x: { id: string; spec?: string }, ref: { id: string; spec?: string }) => x.id === ref.id && x.spec === ref.spec;

const TYPE_DE_LA_SORTE = { skills: 'skill', talents: 'talent', traits: 'trait' } as const;
type SorteSpecialisable = keyof typeof TYPE_DE_LA_SORTE;
/** L'entrée `id` de `sorte` prend-elle une spécialisation hors de sa liste ? LDB 09 l.40 */
export const specialisationLibre = (sorte: SorteSpecialisable, id: string): boolean => entreeOuverte(TYPE_DE_LA_SORTE[sorte], id, catalogue());

/** Les spécialisations connues de l'entrée `id` de `sorte`, `undefined` si elle n'en prend
 *  aucune. MyEdO/game#5815 */
export function specialisationsDe(sorte: SorteSpecialisable, id: string): Choix[] | undefined {
  const type = TYPE_DE_LA_SORTE[sorte];
  return estSpecialisable(type, id, catalogue()) ? choixDeLaSpec({ type, id }, catalogue()) : undefined;
}

/** `ent` où la Compétence (`skills`) ou le Talent (`talents`) `ref` que son auteur écrit prend la spécialisation
 *  `spec`, aucune si elle est vide. MyEdO/game#5815 */
export function aLaSpecialisation(ent: SceneEntity, sorte: 'skills' | 'talents', ref: { id: string; spec?: string }, spec: string): SceneEntity {
  const specialise = <T extends { id: string; spec?: string }>(x: T): T => {
    if (!memeRef(x, ref)) return x;
    const { spec: _ancienne, ...sans } = x;
    return (spec ? { ...sans, spec } : sans) as T;
  };
  return sorte === 'skills' ? auxCompetencesEcrites(ent, competencesEcrites(ent).map(specialise)) : auxTalentsEcrits(ent, talentsEcrits(ent).map(specialise));
}

/** Un Talent de la fiche de `ent` : sa désignation, son nom, son rang, son maximum (`talentMaxById`, `null` sans
 *  maximum), si l'auteur peut changer son rang (sa fiche de héros, son profil du bestiaire ou ses Talents d'auteur
 *  l'écrivent, pas son parcours), si l'auteur le tient (et peut le retirer). MyEdO/game#5815 */
export interface TalentDuPersonnage { id: string; spec?: string; libelle: string; rang: number; max: number | null; rangEditable: boolean; deLAuteur: boolean }

/** Les Talents que `ent`, hors statbloc, écrit lui-même : ceux de sa fiche de héros, ou ses Talents d'auteur
 *  (`combat.talents`). */
const talentsEcrits = (ent: SceneEntity): readonly { id: string; spec?: string; times?: number }[] => (ent.heros ? ent.heros.talents : ent.combat?.talents ?? []);
/** `ent` aux Talents écrits `liste` (`talentsEcrits`), chacun pris une fois sans `times`. */
function auxTalentsEcrits(ent: SceneEntity, liste: readonly { id: string; spec?: string; times?: number }[]): SceneEntity {
  const propres = liste.map(({ times, ...t }) => (times && times > 1 ? { ...t, times } : t));
  return ent.heros ? { ...ent, heros: { ...ent.heros, talents: propres } } : auCombat(ent, 'talents', propres.length ? propres : undefined);
}

/** Les Talents de la fiche de `ent`, `[]` s'il est refusé. MyEdO/game#5815 */
export function talentsDuPersonnage(ent: SceneEntity): TalentDuPersonnage[] {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  const ecrits = talentsEcrits(ent);
  const imprimes = ent.heros ? [] : entreeDe('creatures', ent.creature?.id, catalogue())?.talents ?? [];
  return c.talents.map((x) => {
    const ref = { id: x.talentId, ...(x.spec ? { spec: x.spec } : {}) };
    const deLAuteur = ecrits.some((t) => memeRef(t, ref));
    return {
      ...ref, libelle: refLabelSousCatalogue('talents', ref, undefined, catalogue()), rang: x.times,
      max: talentMaxById(c, x.talentId, x.spec, catalogue()) ?? null, rangEditable: deLAuteur || imprimes.some((t) => memeRef(t, ref)), deLAuteur,
    };
  });
}

/** `ent`, hors statbloc, où le Talent `ref` est pris `demande` fois, au plus son Maxi (LDB 10 l.18), que les
 *  spécialisations d'un Talent se partagent sur une fiche de héros, sauf celles d'un Domaine (`grantsArcaneDomain`) ou d'un Maxi par spécialisation, que `talentMaxById` déduit : écrit
 *  à sa fiche de héros ou en Talent d'auteur par-dessus son profil (LDB 10 l.9) ; à 0, retiré de ce que l'auteur écrit. MyEdO/game#5815 */
export function auRangDuTalent(ent: SceneEntity, ref: { id: string; spec?: string }, demande: number): SceneEntity {
  const ecrits = talentsEcrits(ent);
  const c = ficheEditee(ent, NARRATIF, catalogue());
  const max = c && talentMaxById(c, ref.id, ref.spec, catalogue());
  const talent = entreeDe('talents', ref.id, catalogue());
  const parSpec = talent?.grantsArcaneDomain || (talent?.max != null && typeof talent.max === 'object' && 'parSpecialisation' in talent.max);
  const autres = ent.heros && !parSpec ? ecrits.filter((t) => t.id === ref.id && !memeRef(t, ref)).reduce((n, t) => n + (t.times ?? 1), 0) : 0;
  const rang = max == null ? demande : Math.min(demande, max - autres);
  if (rang <= 0) return auxTalentsEcrits(ent, ecrits.filter((t) => !memeRef(t, ref)));
  return auxTalentsEcrits(ent, ecrits.some((t) => memeRef(t, ref)) ? ecrits.map((t) => (memeRef(t, ref) ? { ...ref, times: rang } : t)) : [...ecrits, { ...ref, times: rang }]);
}

/** Les Talents de carrière de `ent` par carrière et Niveau atteint (`talentsDuParcours`) : chacun que ce Niveau offre et
 *  que sa fiche ne tient pas encore, et le maximum de chacun. MyEdO/game#5815 */
export function talentsDeCarriereNonPris(ent: SceneEntity): { carriere: string; niveau: number; libelle: string; talents: { cle: string; libelle: string }[] }[] {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  const tenus = new Set(c.talents.map((t) => refKey(t.talentId, t.spec)));
  const { niveaux } = talentsDuParcours({ carrieres: parcoursDuPersonnage(ent), talentsDeCarriere: ent.talentsDeCarriere }, catalogue());
  return Object.entries(niveaux).flatMap(([carriere, parNiveau]) => {
    const levels = levelsForCareer(carriere, catalogue());
    return parNiveau.map(({ niveau, offerts }) => ({
      carriere, niveau, libelle: levels.find((l) => l.niveau === niveau)!.label,
      talents: offerts.filter((k) => !tenus.has(k)).map((k) => {
        const r = parseRefKey(k);
        return { cle: k, libelle: refLabelSousCatalogue('talents', r, undefined, catalogue()) };
      }),
    }));
  });
}

/** `ent` qui prend le Talent `cle` (`refKey`), son rang augmenté s'il le tient (LDB 10 l.9) : choisi à son parcours de
 *  PNJ de carrière pour sa carrière `carriere` (`talentsDeCarriere`), sinon écrit à sa fiche de héros ou en Talent
 *  d'auteur. MyEdO/game#5815 */
export function avecLeTalent(ent: SceneEntity, cle: string, carriere?: string): SceneEntity {
  const ref = parseRefKey(cle);
  if (carriere && !ent.heros) return { ...ent, talentsDeCarriere: { ...ent.talentsDeCarriere, [carriere]: [...(ent.talentsDeCarriere?.[carriere] ?? []), ref] } };
  const tenu = talentsDuPersonnage(ent).find((t) => memeRef(t, ref));
  return auRangDuTalent(ent, ref, (tenu?.rang ?? 0) + 1);
}

/** Les talents de carrière d'un PNJ de carrière : un par Niveau, tiré par le noyau là où l'auteur n'en choisit pas
 *  (`porterAuParcours`), ou tous ceux que chaque Niveau offre. MyEdO/game#5815 */
export type TalentsDeCarriere = 'un' | 'tous';

/** Les Talents que chaque Niveau atteint du parcours de `ent` offre, par carrière, les choix `choisis` posés
 *  (`talentsDuParcours`). */
const offertsParCarriere = (ent: SceneEntity, choisis?: SceneEntity['talentsDeCarriere']): Record<string, string[]> =>
  Object.fromEntries(Object.entries(talentsDuParcours({ carrieres: parcoursDuPersonnage(ent), talentsDeCarriere: choisis }, catalogue()).niveaux)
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

/** Un Trait que l'auteur pose sur un profil du bestiaire (`combat.optionals`, LDB 76 l.45) : sa place dans la liste, son
 *  id et son nom, sa Précision et son Indice, s'il les a, et s'il en prend un. MyEdO/game#5815 */
export interface TraitDAuteur { rang: number; id: string; libelle: string; arg?: string; value?: string; aIndice: boolean }

/** Le libellé d'un Trait posé `t` : son nom, sa Précision, son Indice. */
const libelleDuTrait = (t: { id: string; arg?: string; value?: unknown }): string =>
  `${libelleDeDesignation('traits', { id: t.id, spec: t.arg })}${t.value !== undefined ? ` ${String(t.value)}` : ''}`;

/** Les Traits que l'auteur pose sur `ent` (`combat.optionals`), hors notes du Bestiaire. MyEdO/game#5815 */
export const traitsDAuteur = (ent: SceneEntity): TraitDAuteur[] => (ent.combat?.optionals ?? []).flatMap((o, rang) =>
  ('note' in o ? [] : [{ rang, id: o.id, libelle: libelleDe('traits', o.id), ...(o.arg ? { arg: o.arg } : {}), ...(o.value !== undefined ? { value: String(o.value) } : {}), aIndice: o.value !== undefined || !!entreeDe('traits', o.id, catalogue())?.indice }]));

/** `ent` aux options `optionals` (`combat.optionals`), retirées vides. */
const auxOptions = (ent: SceneEntity, optionals: NonNullable<NonNullable<SceneEntity['combat']>['optionals']>): SceneEntity =>
  auCombat(ent, 'optionals', optionals.length ? optionals : undefined);

/** `ent` où le Trait d'auteur de rang `rang` a `valeur` pour Précision (`arg`) ou Indice (`value`, chiffré s'il l'est),
 *  le champ retiré vide. MyEdO/game#5815 */
export function auTraitDAuteur(ent: SceneEntity, rang: number, champ: 'arg' | 'value', valeur: string): SceneEntity {
  const optionals = [...(ent.combat?.optionals ?? [])];
  const { [champ]: _v, ...reste } = optionals[rang] as Record<string, unknown>;
  const v = valeur.trim();
  optionals[rang] = (v === '' ? reste : { ...reste, [champ]: champ === 'value' && /^-?\d+$/.test(v) ? Number(v) : v }) as (typeof optionals)[number];
  return auxOptions(ent, optionals);
}

/** `ent` sans l'option de rang `rang`. MyEdO/game#5815 */
export const sansLOption = (ent: SceneEntity, rang: number): SceneEntity => auxOptions(ent, (ent.combat?.optionals ?? []).filter((_, i) => i !== rang));

/** `ent` qui porte de plus le Trait posé `pose`. MyEdO/game#5815 */
export const avecLeTrait = (ent: SceneEntity, pose: TraitPose): SceneEntity => auxOptions(ent, [...(ent.combat?.optionals ?? []), pose]);

/** Les Traits à proposer à `ent` en puces (LDB 76 l.11, l.35) : ceux dont son profil laisse le choix (`choixDeLArg`), à
 *  poser sans Précision, que l'auteur saisit ; ses Traits facultatifs, que son profil du bestiaire
 *  imprime, hors ceux que sa fiche porte à l'identique (`facultatifsOfferts`). MyEdO/game#5815 ; MyEdO/game#6006 */
export function traitsAProposer(ent: SceneEntity): { aPreciser: Choix[]; facultatifs: { pose: TraitPose; libelle: string }[] } {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  const facultatifs = facultatifsOfferts(entreeDe('creatures', ent.creature?.id, catalogue())?.optionals ?? [], c?.traits ?? []).map((pose) => ({ pose, libelle: libelleDuTrait(pose) }));
  const poses = (id: string) => traitsDAuteur(ent).filter((t) => t.id === id).length;
  const aPreciser = (c?.traits ?? []).filter((t) => poses(t.id) < choixDeLArg(t.arg)).map((t) => ({ id: t.id, label: libelleDuTrait(t) }));
  return { aPreciser, facultatifs };
}

/** `ent` où chaque Trait que son profil laisse au choix prend autant de précisions qu'il en laisse, de celles que son registre connaît,
 *  toutes différentes, tirées sur la graine `graine`. */
export function auxTraitsPrecises(ent: SceneEntity, graine: number): SceneEntity {
  const rng = makeRNG(graine);
  const restantes = (e: SceneEntity) => traitsAProposer(e).aPreciser.flatMap(({ id }) => {
    const prises = (e.combat?.optionals ?? []).flatMap((o) => ('id' in o && o.id === id ? [o.arg] : []));
    const libres = (specialisationsDe('traits', id) ?? []).filter((s) => !prises.includes(s.id));
    return libres.length ? [{ id, libres }] : [];
  });
  let precise = ent;
  for (let [a] = restantes(precise); a; [a] = restantes(precise)) precise = avecLeTrait(precise, { id: a.id, arg: a.libres[rng.int(0, a.libres.length - 1)].id });
  return precise;
}

/** L'objet d'auteur `id` de `ent` changé par `changer` (`InventaireDAuteur`), retiré s'il rend `undefined`. */
function aLObjet(ent: SceneEntity, id: string, changer: (v: ObjetDAuteur | undefined) => ObjetDAuteur | undefined): SceneEntity {
  const { [id]: v, ...autres } = ent.inventaire ?? {};
  const neuf = changer(v);
  const inventaire = neuf === undefined ? autres : { ...autres, [id]: neuf };
  const { inventaire: _i, ...reste } = ent;
  return Object.keys(inventaire).length ? { ...reste, inventaire } : reste;
}
/** L'objet d'auteur `v` à `nombre` exemplaires (unités d'une munition), son port et sa somme gardés. */
function auNombre(v: ObjetDAuteur | undefined, nombre: number): ObjetDAuteur {
  const objet = typeof v === 'object' ? v : { ...(v ? { porte: true as const } : {}) };
  return { ...objet, count: nombre };
}

/** Une possession du PNJ telle que sa fiche la compte (`ficheDuCombattant`) : l'objet du catalogue (`id`) ou le texte
 *  hors catalogue (`texte`), son nom, son nombre, si l'auteur l'écrit (`inventaire`, `objetsLibres`). MyEdO/game#5816 */
export interface PossessionDuPersonnage { id?: string; texte?: string; libelle: string; nombre: number; deLAuteur: boolean }

/** Les possessions de la fiche de `ent`, l'objet de la Bourse à part (`bourseDuPersonnage`), chacune une fois avec son
 *  nombre ; `[]` s'il est refusé. MyEdO/game#5816 */
export function possessionsDuPersonnage(ent: SceneEntity): PossessionDuPersonnage[] {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  const toutes = new Map<string, PossessionDuPersonnage>();
  for (const p of ficheDuCombattant(c, () => undefined)!.possessions) {
    if (p.argent) continue;
    const id = p.renvoi?.categorie === 'trappings' ? p.renvoi.id : undefined;
    const cle = id ? `id:${id}` : `texte:${p.libelle}`;
    const deja = toutes.get(cle);
    if (deja) deja.nombre += p.nombre;
    else toutes.set(cle, { ...(id ? { id } : { texte: p.libelle }), libelle: p.libelle, nombre: p.nombre, deLAuteur: id ? id in (ent.inventaire ?? {}) : (ent.objetsLibres ?? []).some((l) => l.texte === p.libelle) });
  }
  return [...toutes.values()];
}

/** `ent` aux objets hors catalogue `libres`, retirés vides. */
function auxObjetsLibres(ent: SceneEntity, libres: NonNullable<SceneEntity['objetsLibres']>): SceneEntity {
  const { objetsLibres: _l, ...reste } = ent;
  return libres.length ? { ...reste, objetsLibres: libres } : reste;
}
/** L'objet hors catalogue `texte` à `n` exemplaires. */
const libre = (texte: string, n: number) => ({ texte, ...(n > 1 ? { count: { fixed: n } } : {}) });

/** `ent` qui tient la possession `p` à `n` exemplaires (unités d'une munition), au moins un : l'objet d'auteur du
 *  catalogue qui redéfinit celui que sa fiche tient, ou l'objet hors catalogue. MyEdO/game#5816 */
export function aLaQuantite(ent: SceneEntity, p: Pick<PossessionDuPersonnage, 'id' | 'texte'>, n: number): SceneEntity {
  const k = Math.max(1, Math.trunc(n) || 1);
  if (p.id) return aLObjet(ent, p.id, (v) => auNombre(v, k));
  return auxObjetsLibres(ent, (ent.objetsLibres ?? []).map((l) => (l.texte === p.texte ? libre(l.texte, k) : l)));
}

/** `ent` qui tient de plus la possession `p` : un exemplaire de plus de celle que sa fiche tient déjà, sinon l'objet
 *  d'auteur du catalogue, porté, ou l'objet hors catalogue. MyEdO/game#5816 */
export function avecLaPossession(ent: SceneEntity, p: Pick<PossessionDuPersonnage, 'id' | 'texte'>): SceneEntity {
  const tenue = possessionsDuPersonnage(ent).find((x) => (p.id ? x.id === p.id : x.texte === p.texte));
  if (tenue) return aLaQuantite(ent, p, tenue.nombre + 1);
  if (p.id) return aLObjet(ent, p.id, () => true);
  return auxObjetsLibres(ent, [...(ent.objetsLibres ?? []), libre(p.texte!, 1)]);
}

/** `ent` sans la possession `p` : ce que son auteur en écrit, et l'objet que sa fiche tient sans lui, à zéro exemplaire.
 *  MyEdO/game#5816, #7800 */
export function sansLaPossession(ent: SceneEntity, { id, texte }: Pick<PossessionDuPersonnage, 'id' | 'texte'>): SceneEntity {
  if (!id) return auxObjetsLibres(ent, (ent.objetsLibres ?? []).filter((l) => l.texte !== texte));
  const sans = aLObjet(ent, id, () => undefined);
  return possessionsDuPersonnage(sans).some((x) => x.id === id) ? aLObjet(sans, id, () => ({ count: 0 })) : sans;
}

/** La bourse de `ent` : la somme que son auteur y écrit (`inventaire`, objet `BOURSE_TRAPPING_ID`), et celle de sa
 *  fiche (`bourseOf`). MyEdO/game#5816 */
export function bourseDuPersonnage(ent: SceneEntity): { ecrite?: Money; fiche: Money } {
  const v = ent.inventaire?.[BOURSE_TRAPPING_ID];
  const r = ficheDuPersonnage(ent);
  return { ...(typeof v === 'object' && v.money ? { ecrite: v.money } : {}), fiche: 'fiche' in r ? r.fiche.bourse : { gold: 0, silver: 0, brass: 0 } };
}

/** `ent` dont la Bourse tient `somme` (`ItemInstance.money`), ou la somme que sa fiche tire si elle est absente.
 *  MyEdO/game#5816 */
export const aLaBourse = (ent: SceneEntity, somme: Money | undefined): SceneEntity => aLObjet(ent, BOURSE_TRAPPING_ID, (v) => {
  const { money: _m, ...objet } = typeof v === 'object' ? v : { ...(v ? { porte: true as const } : {}) };
  const neuf = somme ? { ...objet, money: somme } : objet;
  return Object.keys(neuf).length ? neuf : typeof v === 'object' ? undefined : v;
});

/** Pourquoi la bourse de `ent` ne se tire pas, `undefined` si elle se tire : sans carrière, pas de Statut (EDO 11 l.44).
 *  MyEdO/game#5816 */
export const refusDeTirerLaBourse = (ent: SceneEntity): string | undefined =>
  (Object.keys(parcoursDuPersonnage(ent)).length ? undefined : 'Sans carrière, pas de Statut : saisissez la somme à la main.');

/** La somme que le noyau tire à la bourse de `ent` sur la graine `graine` : celle de la fiche d'un `ent` d'identifiant
 *  marqué de la graine, sans somme d'auteur (`argentDuPnj`, EDO 11 l.44). MyEdO/game#5816 */
export function bourseTiree(ent: SceneEntity, graine: number): Money {
  const r = ficheDuPersonnage(aLaBourse({ ...ent, id: `${ent.id}~${graine}` }, undefined));
  return 'fiche' in r ? r.fiche.bourse : { gold: 0, silver: 0, brass: 0 };
}

/** Le Talent de lanceur du catalogue de la famille d'incantation `kind` (`combat.castingKind`). */
const talentDeLanceur = (kind: string): string | undefined => entreesDe('talents').find((t) => entreeDe('talents', t.id, catalogue())?.combat?.castingKind === kind)?.id;
/** Les Talents de lanceur que règlent le Domaine (Magie des Arcanes) et le Dieu (Béni, Invocation). */
const TALENTS_DU_DOMAINE = ['arcane'] as const;
const TALENTS_DU_DIEU = ['beni', 'invocation'] as const;
const talentsDeLanceur = (kinds: readonly string[]): string[] => kinds.flatMap((k) => talentDeLanceur(k) ?? []);

/** Les Domaines des Arcanes, et les Dieux : les spécialisations connues de Magie des Arcanes et de Béni. MyEdO/game#5816 */
export const domainesDesArcanes = (): Choix[] => talentsDeLanceur(TALENTS_DU_DOMAINE).flatMap((id) => specialisationsDe('talents', id) ?? []);
export const dieux = (): Choix[] => talentsDeLanceur(TALENTS_DU_DIEU).slice(0, 1).flatMap((id) => specialisationsDe('talents', id) ?? []);

/** Les Talents que l'auteur écrit à `ent` (ceux de son statbloc, de sa fiche de héros ou ses Talents d'auteur), et
 *  l'écriture de leur liste. */
function talentsModifiables(ent: SceneEntity): { liste: readonly { id: string; spec?: string; times?: number }[]; ecrire: (l: readonly { id: string; spec?: string; times?: number }[]) => SceneEntity } {
  const sb = ent.statblock;
  if (sb) return { liste: sb.talents ?? [], ecrire: (l) => { const { talents: _t, ...autres } = sb; return auStatbloc(ent, l.length ? { ...autres, talents: [...l] } : autres); } };
  return { liste: talentsEcrits(ent), ecrire: (l) => auxTalentsEcrits(ent, l) };
}

/** La spécialisation des Talents de lanceur `ids` que tient la fiche de `ent`, `''` sans elle. */
function specDesTalents(ent: SceneEntity, ids: readonly string[]): string {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  return c?.talents.find((t) => ids.includes(t.talentId) && t.spec)?.spec ?? '';
}
/** Le Domaine et le Dieu que tient la fiche de `ent`, `''` sans eux. MyEdO/game#5816 */
export const domaineDuPersonnage = (ent: SceneEntity): string => specDesTalents(ent, talentsDeLanceur(TALENTS_DU_DOMAINE));
export const dieuDuPersonnage = (ent: SceneEntity): string => specDesTalents(ent, talentsDeLanceur(TALENTS_DU_DIEU));

/** `ent`, PNJ de carrière, dont chaque Talent `ids` que lui donne son parcours est choisi à la spécialisation `spec`, à
 *  la carrière dont un Niveau atteint l'offre ainsi (`talentsDuParcours`), à la place du choix ou du tirage de ce Talent ;
 *  rendu au tirage si `spec` est vide. MyEdO/game#5817 */
function aLaSpecDuParcours(ent: SceneEntity, ids: readonly string[], spec: string): SceneEntity {
  const c = ent.heros || ent.statblock || !ent.carrieres ? undefined : ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return ent;
  const ecrits = talentsEcrits(ent);
  const { niveaux } = talentsDuParcours({ carrieres: parcoursDuPersonnage(ent), talentsDeCarriere: ent.talentsDeCarriere }, catalogue());
  const choisis = Object.fromEntries(Object.entries(ent.talentsDeCarriere ?? {}).map(([k, refs]) => [k, refs.filter((r) => !ids.includes(r.id))]));
  for (const id of new Set(c.talents.map((t) => t.talentId).filter((t) => ids.includes(t) && !ecrits.some((e) => e.id === t)))) {
    const carriere = spec && Object.entries(niveaux).find(([, ns]) => ns.some((n) => n.offerts.includes(refKey(id, spec))))?.[0];
    if (carriere) choisis[carriere] = [...(choisis[carriere] ?? []), { id, spec }];
  }
  const { talentsDeCarriere: _t, ...reste } = ent;
  return Object.values(choisis).some((l) => l.length) ? { ...reste, talentsDeCarriere: Object.fromEntries(Object.entries(choisis).filter(([, l]) => l.length)) } : reste;
}

/** `ent` dont les Talents `ids` prennent la spécialisation `spec` : ceux de son parcours (`aLaSpecDuParcours`), ceux
 *  qu'écrit l'auteur, et ceux de son profil imprimés sans elle, que le Talent d'auteur précise ; le premier ajouté si sa
 *  fiche n'en tient aucun ; ceux de l'auteur retirés si `spec` est vide. */
function auxTalentsDeLanceur(ent: SceneEntity, ids: readonly string[], spec: string): SceneEntity {
  const parcouru = aLaSpecDuParcours(ent, ids, spec);
  const { liste, ecrire } = talentsModifiables(parcouru);
  const autres = liste.filter((t) => !ids.includes(t.id));
  if (!spec) return ecrire(autres);
  const tenus = liste.filter((t) => ids.includes(t.id)).map(({ spec: _s, ...t }) => ({ ...t, spec }));
  const imprimes = parcouru.heros || parcouru.statblock ? [] : (entreeDe('creatures', parcouru.creature?.id, catalogue())?.talents ?? []).filter((t) => ids.includes(t.id) && t.spec === undefined && !tenus.some((x) => x.id === t.id)).map((t) => ({ ...t, spec }));
  const parLeParcours = ficheEditee(parcouru, NARRATIF, catalogue())?.talents.some((t) => ids.includes(t.talentId) && t.spec === spec && !tenus.some((x) => x.id === t.talentId) && !imprimes.some((x) => x.id === t.talentId));
  return ecrire([...autres, ...tenus, ...imprimes, ...(tenus.length || imprimes.length || parLeParcours ? [] : [{ id: ids[0], spec }])]);
}

/** Les sorts que l'auteur écrit à `ent` : ceux de sa fiche de héros, de son statbloc, ou ses sorts choisis
 *  (`combat.spells`) ; `undefined` si son profil du bestiaire imprime les siens. MyEdO/game#5816 */
export function sortsEcrits(ent: SceneEntity): readonly string[] | undefined {
  if (ent.heros) return ent.heros.spells;
  if (ent.statblock) return ent.statblock.spells ?? [];
  return entreeDe('creatures', ent.creature?.id, catalogue())?.spells?.length ? undefined : ent.combat?.spells ?? [];
}
/** `ent` aux sorts écrits `sorts` (`sortsEcrits`). */
function auxSortsEcrits(ent: SceneEntity, sorts: readonly string[]): SceneEntity {
  if (ent.heros) return { ...ent, heros: { ...ent.heros, spells: [...sorts] as typeof ent.heros.spells } };
  const sb = ent.statblock;
  if (sb) {
    const { spells: _s, ...autres } = sb;
    return auStatbloc(ent, sorts.length ? { ...autres, spells: [...sorts] } : autres);
  }
  return auxSorts(ent, sorts);
}
/** `ent` qui écrit de plus les sorts `ids`, ou sans le sort `id`. MyEdO/game#5816 */
export const avecLesSorts = (ent: SceneEntity, ids: readonly string[]): SceneEntity => {
  const tenus = sortsEcrits(ent) ?? [];
  return auxSortsEcrits(ent, [...tenus, ...ids.filter((id) => !tenus.includes(id))]);
};
export const sansLeSort = (ent: SceneEntity, id: string): SceneEntity => auxSortsEcrits(ent, (sortsEcrits(ent) ?? []).filter((x) => x !== id));

/** `ent` sans ses sorts choisis qu'aucune liste de sorts de sa fiche n'admet plus (`listesDeSorts`), hors statbloc et
 *  fiche de héros, qui impriment les leurs. */
function sansLesSortsHorsListes(ent: SceneEntity): SceneEntity {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  const choisis = ent.combat?.spells;
  if (!c || !choisis || ent.heros || ent.statblock) return ent;
  const listes = listesDeSorts(c, catalogue(), quotasDesGabarits(ent.combat?.gabarits, catalogue()));
  return auxSorts(ent, choisis.filter((id) => { const sp = entreeDe('spells', id, catalogue()); return sp && listes.some((l) => l.admet(sp)); }));
}

/** `ent` au Domaine des Arcanes `domaine` (Magie des Arcanes, LDB 10 l.681), retiré s'il est vide. MyEdO/game#5816 */
export const auDomaine = (ent: SceneEntity, domaine: string): SceneEntity => sansLesSortsHorsListes(auxTalentsDeLanceur(ent, talentsDeLanceur(TALENTS_DU_DOMAINE), domaine));
/** `ent` au Dieu `dieu` (Béni, Invocation), Béni ajouté s'il ne tient ni l'un ni l'autre, ses sorts choisis qu'aucune
 *  liste n'admet plus retirés ; ses Bénédictions sont celles que la fiche donne à Béni (LDB 10, Béni). MyEdO/game#5816 */
export const auDieu = (ent: SceneEntity, dieu: string): SceneEntity => sansLesSortsHorsListes(auxTalentsDeLanceur(ent, talentsDeLanceur(TALENTS_DU_DIEU), dieu));

/** Une liste de sorts que la fiche de `ent` ouvre (`listesDeSorts`) : son nom, le nombre qu'elle donne d'office, ses
 *  sorts que la fiche connaît, et la réserve des autres qu'elle admet. MyEdO/game#5816 */
export interface ListeDeSortsDuPersonnage { cle: string; libelle: string; quota?: number; connus: string[]; reserve: string[] }

/** Les listes de sorts de `ent`, et ses sorts connus d'aucune liste (`autres`) ; aucune s'il est refusé. MyEdO/game#5816 */
export function sortsDuPersonnage(ent: SceneEntity): { listes: ListeDeSortsDuPersonnage[]; autres: string[] } {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return { listes: [], autres: [] };
  const connus = c.spells ?? [];
  const places = new Set<string>();
  const listes = listesDeSorts(c, catalogue(), quotasDesGabarits(ent.combat?.gabarits, catalogue())).map((l) => {
    const admis = entreesDe('spells').filter((s) => l.admet(entreeDe('spells', s.id, catalogue())!)).map((s) => s.id);
    const ici = connus.filter((id) => admis.includes(id) && !places.has(id));
    for (const id of ici) places.add(id);
    return { cle: l.cle, libelle: l.libelle, ...(l.quota === undefined ? {} : { quota: l.quota }), connus: ici, reserve: admis.filter((id) => !connus.includes(id)) };
  });
  return { listes, autres: connus.filter((id) => !places.has(id)) };
}

/** Les choix de magie que `ent` n'a pas faits : le Dieu de Béni ou d'Invocation, le Domaine de Magie des Arcanes, le type
 *  de magie d'un Trait Lanceur de Sorts. MyEdO/game#5816 */
export function aFaireEnMagie(ent: SceneEntity): string[] {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  const sans = (ids: readonly string[]) => c.talents.some((t) => ids.includes(t.talentId) && !t.spec);
  return [
    ...(sans(talentsDeLanceur(TALENTS_DU_DIEU)) ? ['choisissez le Dieu de Béni ou d’Invocation'] : []),
    ...(sans(talentsDeLanceur(TALENTS_DU_DOMAINE)) ? ['choisissez le Domaine de Magie des Arcanes'] : []),
    ...((c.traits ?? []).some((t) => entreeDe('traits', t.id, catalogue())?.capabilities?.spellcaster && !t.arg) ? ['précisez le type de magie du Trait Lanceur de Sorts'] : []),
  ];
}

export type { IssueDuCombat } from '../../src/hote/combat';
export { pionsDuPlacement } from '../../src/hote/editeur/placement';
export { texteDeLEtat } from '../../src/hote/journal';

/** La session d'édition de la scène `scene` de la rencontre `nom`, son projet d'une scène sans narratif
 *  (`documentDeProjet`), réservée au placement des personnages. MyEdO/game#6549, #6787 */
export const editionDeLaRencontre = (nom: string, scene: Scene): SessionDEdition =>
  ouvrirLEdition(documentDeProjet({ type: 'projet', id: 'atelier-des-pnj', label: nom, versionContenu: 1, maison: 'Rencontre de l’Atelier des PNJ' }, [scene], { narratif: NARRATIF }), { duDepot: false, placementDePersonnages: true }, catalogue());

/** Ouvre sur les `entrees` la rencontre `combat` de la scène `scene`, sans héros : ses membres alliés du camp du groupe.
 *  MyEdO/game#6549 */
const lancer = (scene: Scene, combat: string, entrees: EntreesDeLEntete): PartieOuverte =>
  ouvrirLeLancement(entrees, JEU_DE_L_ATELIER, () => ({ party: [], scene, projet: null, combatDirect: combat }), () => {});

/** La cadence d'une rencontre où le joueur dirige les camps d'`aLaMain` : Auto donne les alliés à l'IA, toute autre au
 *  joueur, à la sienne (`combat-cadence`). */
function cadenceDeLaRencontre({ allie }: Record<Equipe, boolean>): Cadence {
  const choisie = preferenceDef('combat-cadence')!.get() as Cadence;
  return !allie ? 'auto' : choisie === 'auto' ? 'manuel' : choisie;
}

/** Les cadences d'une rencontre, celle qu'elle tient (`cadenceDeLaRencontre`) et ce qu'elle fait. */
export function choixDeLaCadence(aLaMain: Record<Equipe, boolean>): { tenue: Cadence; offres: [string, string][]; aide: string } {
  const { libelles, aides } = preferenceDef('combat-cadence')!;
  const tenue = cadenceDeLaRencontre(aLaMain);
  return { tenue, offres: Object.entries(libelles!), aide: aides![tenue] };
}

/** Ouvre à la graine `graine` la rencontre `combat` de la scène `scene` (`lancer`), aux dés fixés des préférences
 *  (`entreesDuJeu`) et à la cadence de `cadenceDeLaRencontre`, chaque camp tenu par le joueur ou par l'IA (`aLaMain`) :
 *  les ennemis reviennent au siège de la page au rôle de MJ que le noyau offre
 *  (`offreDuRoleDeMJ`). Rend la partie, que l'appelant ferme à l'issue, et les résultats
 *  de ses appels. MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
export function ouvrirLaRencontre(scene: Scene, combat: string, graine: number, aLaMain: Record<Equipe, boolean>): { partie: PartieDeLHote; recus: ResultatDeLAppel[] } {
  const o = lancer(scene, combat, { ...entreesDuJeu(graine, JEU_DE_L_ATELIER.composition.regles), cadence: cadenceDeLaRencontre(aLaMain) });
  const recus = [o.lancement];
  if (aLaMain.ennemi) {
    const { net } = o.partie.etat();
    const auSiege = offreDuRoleDeMJ(net).choix.find((c) => c.siege === net.mySeat);
    if (auSiege) recus.push(o.partie.envoyer(auSiege.intention));
  }
  return { partie: { ...o, lignes: 0, jour: null }, recus };
}

/** Le bilan de N combats d'une rencontre (`BilanDesCombats`), ses issues lues pour le camp allié, ses pertes par camp, et
 *  ces combats, ce qui s'y est écrit compris (`joues`). */
export type MesureDeLaRencontre = Omit<BilanDesCombats, 'parCamp'> & { parCamp: Record<Equipe, PertesDuCamp>; joues: readonly CombatMesure[] };
type CombatMesure = Pick<IssueDuCombat, 'issue' | 'combattants' | 'faits'>;

/** Le bilan (`bilanDesCombats`) de la rencontre `combat` de la scène `scene` (`lancer`) après chacun des `combats`
 *  combats, joués un à un à la demande de l'appelant, en cadence automatique, aux graines `graine`, `graine + 1`…, chaque
 *  camp tenu par l'IA (`jouerLeCombat`) ; les alliés sont le camp du groupe. MyEdO/game#6546, MyEdO/game#6549,
 *  MyEdO/game#7507 */
export function* mesurerLaRencontre(scene: Scene, combat: string, graine: number, combats: number): Generator<MesureDeLaRencontre, void> {
  let joues: readonly CombatMesure[] = [];
  const aucune: PertesDuCamp = { engages: 0, horsDeCombat: 0, morts: 0 };
  while (joues.length < combats) {
    const { issue, combattants, faits } = dansUnePartieJetable(graine + joues.length, (entrees) => lancer(scene, combat, entrees), (o) => jouerLeCombat(o, [o.lancement]));
    joues = [...joues, { issue, combattants, faits }];
    const { parCamp, ...issuesComptees } = bilanDesCombats(joues, catalogue());
    yield { ...issuesComptees, parCamp: { allie: parCamp.heros ?? aucune, ennemi: parCamp.ennemi ?? aucune }, joues };
  }
}

/** Un combattant debout à l'issue d'une rencontre : son nom, ses Blessures restantes sur leur maximum, ses États. */
export interface Survivant { nom: string; blessures: [restantes: number, max: number]; etats: { id: string; valeur: number }[] }

/** Les survivants de chaque camp de la rencontre `issue`, lus sur l'état de chaque combattant de la bataille à sa fin
 *  (`IssueDuCombat.combattants`) : ceux qui ne sont pas hors de combat (`isOutOfAction`), les alliés du camp du groupe.
 *  MyEdO/game#5706 */
export function survivantsDeLaRencontre(issue: IssueDuCombat): Record<Equipe, Survivant[]> {
  const debout = (kind: 'heros' | 'ennemi'): Survivant[] => issue.combattants.filter((c) => c.kind === kind && !isOutOfAction(c, catalogue()))
    .map((c) => ({ nom: c.label, blessures: [c.wounds.current, c.wounds.max], etats: c.conditions.map((e) => ({ id: e.id, valeur: e.value })) }));
  return { allie: debout('heros'), ennemi: debout('ennemi') };
}
