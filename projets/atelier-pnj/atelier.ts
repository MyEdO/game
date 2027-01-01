/** La façade du noyau de l'Atelier des PNJ (`construire.mjs`) : ce que sa page lit du noyau, par sa porte et
 *  `src/hote`, sous le catalogue de la bibliothèque de l'hôte sans règle maison, et l'écriture de l'entité personnage
 *  du schéma de Scène que chaque geste de la page fait. Un outil sans partie : son état durable est son document ; la
 *  scène d'une rencontre s'édite dans une session d'édition du noyau, et sa rencontre s'ouvre dans une partie fermée à
 *  son issue, jouée par l'écran de combat des pions. MyEdO/game#5705, MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
import { bibliothequeDeLHote, composerLeJeu } from '../../src/hote/catalogue';
import { entite, ligne } from '../../src/hote/elements';
import { ficheSansPartie } from '../../src/hote/ficheEnScene';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import {
  entreesDuJeu,
  nouvellesEntrees,
  ouvrirAuGroupe,
  type EntreesDeLEntete,
  type JeuOuvert,
} from '../../src/hote/partie';
import { apparenceDuCombattant } from '../../src/hote/figurinesEnVue';
import { memoParIdentite } from '../../src/lib/memoParIdentite';
import { replier } from '../../src/lib/ordre.mjs';
import { tableTotale } from '../../src/lib/tableTotale';
import { AIDES, type Aide } from './aides';
import {
  availableChars,
  bonusDe,
  especesDuCorps,
  candidatsDuSlot,
  careerLabelForSousCatalogue,
  displayLabelForSex,
  sexeDuPorteur,
  charModLines,
  choixDeLaSpec,
  carriereActuelle,
  CHAR_KEYS,
  careersForSpecies,
  categoryByKey,
  documentDeProjet,
  emptyNarratif,
  entreeDe,
  libelleDe as libelleDuCatalogue,
  entreeOuverte,
  estSpecialisable,
  especesOffertes,
  fauteLisible,
  fautesDeLEntite,
  HORS_DE_LA_FICHE_DE_HEROS,
  refLabelSousCatalogue,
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
  couleursTirees,
  libelleDeCouleur,
  ouvrirLEdition,
  quantiteImprimee,
  valeurDuCombattant,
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
  predictionDuTalent,
  statblockDeLaCreature,
  talentMaxById,
  withCareer,
  withSpecies,
  type Catalogue,
  type CharKey,
  type CodexItem,
  type CreatorDraft,
  type Faute,
  type FicheDuPorteur,
  type ParcoursDeCarriere,
  type Scene,
  type SceneEntity,
  type SessionDEdition,
  type StepId,
  humanizeRefus,
  sourceDeLaGraine,
} from '../../src/noyau';

export {
  CHAR_KEYS,
  fauteLisible,
  parseSceneDeProjet,
  ProjetRefuse,
  sceneEditee,
  type CharKey,
  type CodexItem,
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
export const JEU_DE_L_ATELIER = {
  tailleDuGroupe: 1, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null,
  composition: { regles: { 'creation-peuples-du-bestiaire': true } },
} as const satisfies JeuOuvert;
/** Le catalogue de l'atelier, lu à l'appel sur la bibliothèque vivante (`composerLeJeu`, mémoïsé). #6006 */
export const catalogue = (): Catalogue => composerLeJeu(JEU_DE_L_ATELIER.composition);
/** L'atelier n'a aucun narratif de projet. */
export const NARRATIF = emptyNarratif();

/** Le parcours d'un PNJ : chaque carrière à son Niveau, dans l'ordre, la dernière actuelle. */
export type Parcours = ParcoursDeCarriere['carrieres'];
/** Un choix d'un menu : sa valeur et son libellé. */
export interface Choix { id: string; label: string; group?: string }

/** Les entrées de la catégorie `cle` du Compendium. */
export const entreesDe = (cle: string): readonly CodexItem[] => categoryByKey(cle, bibliothequeDeLHote(), catalogue())!.items;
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
export const libelleDe = (cle: 'gods' | 'careers' | 'species' | 'spells' | 'mutations' | 'trappings' | 'skills' | 'talents' | 'traits' | 'creatures' | 'books', id: string): string => entreeDe(cle, id, catalogue())?.label ?? id;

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
export function sansCorps({ creature: _c, carrieres: _p, talentsDeCarriere: _t, competencesDeCarriere: _k, dotationsDeCarriere: _d, heros, statblock: _s, ...reste }: SceneEntity): SceneEntity {
  const { important: _i, ...sansImportance } = reste;
  return heros ? sansImportance : reste;
}

/** Les choix de carrière de `ent` que le parcours `carrieres` tient encore : les Talents et les Compétences des carrières
 *  qu'il nomme, la dotation si la carrière actuelle reste. EDO 79 l.13-17 */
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
 *  (`choixTenus` ; PNJ de carrière, EDO 79 l.13-17). */
export const auProfil = (ent: SceneEntity, profil: string, carrieres?: Parcours): SceneEntity =>
  ({ ...sansCorps(ent), creature: { id: profil }, ...(carrieres && Object.keys(carrieres).length ? { carrieres, ...choixTenus(ent, carrieres) } : {}) });

/** Les entrées d'une partie jetable de graine `graine` : en cadence automatique et sans dés fixés. */
export const entreesJetables = (graine: number): EntreesDeLEntete =>
  nouvellesEntrees({ graine, regles: JEU_DE_L_ATELIER.composition.regles, cadence: 'auto', desFixes: false });

/** Le brouillon `depart` levé jusqu'à l'étape `jusqua`, chaque tirage par la porte des jets, dans une partie jetable de
 *  l'atelier à sa graine, fermée ensuite (`Partie.leverLeBrouillon`). #6118 */
export function leve(depart: CreatorDraft, jusqua: StepId): CreatorDraft {
  const { partie } = ouvrirAuGroupe(entreesJetables(depart.seed), JEU_DE_L_ATELIER, () => {});
  try {
    const leve = partie.leverLeBrouillon(depart, jusqua);
    if ('refus' in leve) throw new Error(humanizeRefus(leve.refus, partie.etat().catalogue));
    return leve;
  } finally {
    partie.fermer();
  }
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
/** Ce que l'auteur fige au tirage d'un PNJ au hasard : son espèce, sa carrière, ou la classe de sa carrière, sa divinité. */
export interface Figes { espece?: string; carriere?: string; classe?: string; divinite?: string }
/** Les divinités qu'offre la carrière `carriere` à l'espèce `espece` (`divinitesDeLaCarriere`), chacune son libellé. MyEdO/game#6622 */
export const divinitesOffertes = (carriere: string, espece: string): { id: string; label: string }[] =>
  divinitesDeLaCarriere(carriere, espece, catalogue()).map((id) => ({ id, label: libelleDuCatalogue('gods', id, catalogue()) }));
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

/** `ent` à l'identifiant `id`. */
export const aLIdentifiant = (ent: SceneEntity, id: string): SceneEntity => ({ ...ent, id });

/** Le PNJ nommé `ent` sous l'identité de ses tirages (`individu`) : sa fiche le suit sous un autre identifiant. */
export const memePersonne = (ent: SceneEntity): SceneEntity => (ent.label ? { ...ent, individu: ent.individu ?? ent.id } : ent);

/** `ent` nommé `nom` ; si `nom` est vide, individu anonyme (sans `label`), ou au libellé de son statbloc, qui n'a pas
 *  d'individu anonyme. */
export function nomme(ent: SceneEntity, nom: string): SceneEntity {
  const { label: _l, ...reste } = ent;
  const label = nom.trim() || ent.statblock?.label;
  return label ? { ...reste, label } : reste;
}

/** Le rôle de combat de `ent` où la clé `cle` vaut `valeur`, retirée si `valeur` est absente ; sans rôle vide. */
export function auCombat<K extends keyof NonNullable<SceneEntity['combat']>>(ent: SceneEntity, cle: K, valeur: NonNullable<SceneEntity['combat']>[K] | undefined): SceneEntity {
  const { combat, ...reste } = ent;
  const { [cle]: _v, ...autres } = combat ?? {};
  const neuf = valeur === undefined ? autres : { ...autres, [cle]: valeur };
  return Object.keys(neuf).length ? { ...reste, combat: neuf } : reste;
}

/** La fiche de `ent` est-elle celle d'un individu nommé, que la variation laisse telle (`ficheNommee`) ? LDB 77 l.83,
 *  MyEdO/game#5883 */
export const ficheDIndividuNomme = (ent: SceneEntity): boolean => ficheNommee(ent, () => undefined, catalogue());

/** `ent` aux Caractéristiques variées au spawn (`combat.randomChars`, LDB 77 l.107) si `oui`, tirées sur la graine
 *  `graine` (`combat.graineDuTirage`) si elle est donnée ; sinon au profil du livre. */
export function varie(ent: SceneEntity, oui: boolean, graine?: number): SceneEntity {
  const tire = auCombat(ent, 'randomChars', oui ? true : undefined);
  return oui && graine === undefined ? tire : auCombat(tire, 'graineDuTirage', oui ? graine : undefined);
}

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
  return c ? { fiche: ficheDuCombattant(c, () => undefined, catalogue()) } : { fautes: fautesDeLEntite(ent, catalogue()) };
}

/** La fiche en scène de `ent`, ouverte à sa chose `objet`, et sous ses pages les `notes` que l'Atelier en garde, chacune
 *  sous son titre ; ou ses fautes. */
export function ficheDeSceneDe(ent: SceneEntity, notes: readonly { titre: string; texte: string }[], objet?: string): ReturnType<typeof ficheSansPartie> | { fautes: string[] } {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return { fautes: fautesDuPersonnage(ent).map(fauteLisible) };
  const { zones, scene } = ficheSansPartie(c, catalogue(), objet);
  return { scene, zones: { ...zones, 'fiche.sections': [...zones['fiche.sections'], ...(notes.length ? [entite('section/notes', 'Notes', notes.map((x, i) => entite(`note/${i}`, x.titre, [ligne(`note/${i}/texte`, x.texte)])))] : [])] } };
}

/** Ce que montre le personnage `ent` hors d'une partie : l'apparence de sa fiche ; `undefined` s'il est refusé. */
export const figureDuPersonnage = memoParIdentite((ent: SceneEntity) => {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return undefined;
  const { portee, forme } = apparenceDuCombattant(c, catalogue());
  return { portee, forme, camp: 'groupe' as const };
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
export const valeur = (char: Statbloc['char'], k: CharKey): number => char[k] ?? 0;

/** La valeur de test de la Compétence `id` au profil `char`, à `avances` avances sur sa Caractéristique. */
export const valeurDeLaCompetence = (char: Statbloc['char'], id: string, avances: number): number => valeur(char, caracteristiqueDeLaCompetence(id)) + avances;

/** Les aides de création, par sorte. */
export const aidesDeCreation = (): readonly Aide[] => AIDES;

/** La fiche de `ent` est-elle celle d'un profil du bestiaire seul ou d'un statbloc, et non d'un parcours de carrière ou
 *  d'une fiche de héros ? Les aides de création et les gabarits de créature ne s'offrent qu'à elle. CRB 113 ;
 *  MyEdO/game#6005, MyEdO/game#6541 */
export const ficheDeProfil = (ent: SceneEntity): boolean => !!(ent.statblock || (ent.creature && !ent.carrieres));

/** `ent` à l'identifiant `ent.id` marqué de la graine `graine` : ce sur quoi le noyau tire un nom et une apparence neufs
 *  (`nomDEntite`, `ficheEditee`). MyEdO/game#5815 */
export const aLaGraine = (ent: SceneEntity, graine: number): SceneEntity => ({ ...ent, id: `${ent.id}~${graine}`, individu: undefined });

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

/** `ent` de sexe `sexe`, nommé `nom`, sinon du nom que lui tire la graine `graine`. */
export function identifie(ent: SceneEntity, sexe: 'M' | 'F', graine: number, nom?: string): SceneEntity {
  const sexue = duSexe(ent, sexe);
  return nomme(sexue, nom || nomTire(sexue, graine));
}

/** L'apparence que le noyau tire à `ent` sur la graine `graine` (âge, taille, yeux, cheveux, `ficheEditee` d'un individu
 *  de race), en une ligne, et `ent` dessiné à ses couleurs ; `undefined` s'il n'est pas d'une race qui en tire.
 *  MyEdO/game#5815, #7945 */
export function avecApparenceTiree(ent: SceneEntity, graine: number): { ent: SceneEntity; apparence: string } | undefined {
  const details = ficheEditee(aLaGraine(ent, graine), NARRATIF, catalogue())?.details;
  if (!details) return undefined;
  const couleurs = { ...ent.appearance?.couleurs, ...couleursTirees({ details }, catalogue()) };
  return { ent: { ...ent, appearance: { ...ent.appearance, couleurs } }, apparence: physiqueEnUneLigne(details) };
}

/** Le physique `d` (âge, taille, yeux, cheveux) en une ligne, vide sans aucun trait, sans la couleur que sa rangée laisse au
 *  choix. */
export function physiqueEnUneLigne(d: Pick<CreatorDraft, 'age' | 'height' | 'yeux' | 'cheveux'>): string {
  const auChoix = (x: NonNullable<typeof d.yeux>[number]) => 'id' in x && !!entreeDe('races', x.colonne, catalogue())?.yeux.entries.find((r) => r.id === x.id)?.choixLibre;
  const yeux = (d.yeux ?? []).filter((x) => !auChoix(x)).map((x) => libelleDeCouleur('yeux', x, catalogue())).filter((x) => x).join(' et ');
  const cheveux = libelleDeCouleur('cheveux', d.cheveux, catalogue());
  return [d.age !== undefined && `${d.age} ans`, d.height !== undefined && `${d.height} cm`, yeux && `yeux ${yeux}`, cheveux && `cheveux ${cheveux}`].filter((x) => x).join(', ');
}

const porteurDuPnj = (ent: SceneEntity) => ({ appearanceOverride: ent.appearance, creatureId: ent.creature?.id });
/** Le titre du Niveau de carrière actuel de `ent` (`niveauActuel`), accordé à son sexe, et son Statut ; aucun sans carrière connue. */
export function titreDeCarriere(ent: SceneEntity) {
  const actuel = niveauActuel(ent);
  const niveau = actuel?.levels.find((l) => l.niveau === actuel.niveau);
  return niveau && { titre: displayLabelForSex(sexeDuPorteur(porteurDuPnj(ent), catalogue()), niveau.label, niveau.labelF), statut: niveau.statut };
}

/** Le Niveau de carrière actuel de `ent` : sa carrière accordée à son sexe et son rang ; `undefined` sans parcours.
 *  MyEdO/game#7945 */
export function sousTitreDeCarriere(ent: SceneEntity): string | undefined {
  const actuelle = carriereActuelle({ carrieres: parcoursDuPersonnage(ent) });
  if (!actuelle) return undefined;
  const carriere = careerLabelForSousCatalogue({ career: actuelle.id, ...porteurDuPnj(ent) }, catalogue());
  const titre = titreDeCarriere(ent)?.titre ?? carriere;
  return titre === carriere ? `${carriere} ${actuelle.niveau}` : `${titre} (${carriere} ${actuelle.niveau})`;
}

/** Le sous-titre d'office de l'encadré de `ent` : son espèce, ou son profil du bestiaire que son nom ne dit
 *  pas, son Niveau de carrière actuel (`sousTitreDeCarriere`), ses carrières passées, puis le Statut de ce Niveau. MyEdO/game#5815 */
export function sousTitreDOffice(ent: SceneEntity): string {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  const f = c && ficheDuCombattant(c, () => undefined, catalogue());
  const carriere = (id: string) => careerLabelForSousCatalogue({ career: id, ...porteurDuPnj(ent) }, catalogue());
  const etapes = Object.entries(parcoursDuPersonnage(ent));
  const niveau = titreDeCarriere(ent);
  const profil = entreeDe('creatures', ent.creature?.id, catalogue())?.label;
  const tete = [
    f?.espece?.libelle ?? (profil && !replier(ent.label ?? profil).includes(replier(profil)) ? profil : undefined),
    sousTitreDeCarriere(ent) ?? f?.carriere?.libelle,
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
 *  total (`effectiveChar`, `null` sans elle), et si sa carrière actuelle la fait progresser. MyEdO/game#5815 */
export interface CaracteristiqueDeLaGrille { cle: CharKey; abrege: string; libelle: string; profil: number; augm: number; modif: number; total: number | null; deCarriere: boolean }

/** La grille des Caractéristiques de `ent`, son Mouvement et ses Blessures, lues sur sa fiche (`ficheEditee`, `ficheDuCombattant`) ;
 *  `undefined` s'il est refusé. MyEdO/game#5815 */
export function grilleDuPersonnage(ent: SceneEntity): { caracteristiques: CaracteristiqueDeLaGrille[]; mouvement: number; blessures: number } | undefined {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return undefined;
  const f = ficheDuCombattant(c, () => undefined, catalogue());
  const { carrieres: _c, talentsDeCarriere: _t, competencesDeCarriere: _k, dotationsDeCarriere: _d, ...sansParcours } = ent;
  const base = ent.heros ? tableTotale(CHAR_KEYS, (k) => c.characteristics[k] - (c.charAdvances?.[k] ?? 0)) : ficheEditee(auCombat(sansParcours, 'charAdvances', undefined), NARRATIF, catalogue())?.characteristics ?? c.characteristics;
  const actuel = niveauActuel(ent);
  const deCarriere = new Set(actuel ? availableChars(actuel.levels, actuel.niveau) : []);
  return {
    caracteristiques: f.caracteristiques.map((x) => {
      const profil = base[x.cle] ?? 0;
      return { cle: x.cle, abrege: x.abrege, libelle: x.libelle, profil, augm: c.characteristics[x.cle] - profil, modif: (x.valeur ?? 0) - c.characteristics[x.cle], total: x.valeur, deCarriere: deCarriere.has(x.cle) };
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
  return ficheDuCombattant(c, () => undefined, catalogue()).caracteristiques.flatMap((x) => charModLines(c, x.cle, catalogue()).map((l) => ({ source: l.label, abrege: x.abrege, valeur: l.value })));
}

/** `ent`, hors statbloc, où la Caractéristique `k` a `voulues` augmentations : celles qu'écrit l'auteur, changées de
 *  l'écart à celles que montre sa grille ; inchangé, sans cette Caractéristique. MyEdO/game#5815, #5912 */
export function aLAugmentationDeCaracteristique(ent: SceneEntity, k: CharKey, voulues: number): SceneEntity {
  const { total, augm: montree } = grilleDuPersonnage(ent)?.caracteristiques.find((x) => x.cle === k) ?? { total: 0, augm: 0 };
  if (total === null) return ent;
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
  return [...ficheDuCombattant(c, () => undefined, catalogue()).competences].sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')).map((x) => ({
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
export type SorteSpecialisable = keyof typeof TYPE_DE_LA_SORTE;
/** L'entrée `id` de `sorte` prend-elle une spécialisation hors de sa liste ? LDB 09 l.40 */
export const specialisationLibre = (sorte: SorteSpecialisable, id: string): boolean => entreeOuverte(TYPE_DE_LA_SORTE[sorte], id, catalogue());

/** Les spécialisations connues de l'entrée `id` de `sorte`, `undefined` si elle n'en prend
 *  aucune. MyEdO/game#5815 */
export function specialisationsDe(sorte: SorteSpecialisable, id: string): Choix[] | undefined {
  const type = TYPE_DE_LA_SORTE[sorte];
  return estSpecialisable(type, id, catalogue()) ? choixDeLaSpec({ type, id }, catalogue()) : undefined;
}

/** Le Talent `id` prédit-il la mort de son porteur ? LDB 10 l.313 ; MyEdO/game#1621 */
const preditUneMort = (id: string): boolean => entreeDe('talents', id, catalogue())?.destinee !== undefined;

/** `ent` où la Compétence (`skills`) ou le Talent (`talents`) `ref` que son auteur écrit prend la spécialisation
 *  `spec`, ou la prédiction d'un Talent qui en porte une (`preditUneMort`), aucune si elle est vide. MyEdO/game#5815 */
export function aLaSpecialisation(ent: SceneEntity, sorte: 'skills' | 'talents', ref: { id: string; spec?: string }, spec: string): SceneEntity {
  const champ = sorte === 'talents' && preditUneMort(ref.id) ? 'prediction' : 'spec';
  const specialise = <T extends { id: string; spec?: string }>(x: T): T => {
    if (!memeRef(x, ref)) return x;
    const { [champ]: _ancienne, ...sans } = x as T & { prediction?: string };
    return (spec ? { ...sans, [champ]: spec } : sans) as T;
  };
  return sorte === 'skills' ? auxCompetencesEcrites(ent, competencesEcrites(ent).map(specialise)) : auxTalentsEcrits(ent, talentsEcrits(ent).map(specialise));
}

/** Un Talent de la fiche de `ent` : la mort qu'il prédit (`''` avant qu'elle soit écrite, absente d'un Talent qui n'en
 *  prédit pas), son rang, son maximum (`talentMaxById`, `null` sans maximum), si l'auteur peut changer ce rang (sa fiche de
 *  héros, son profil du bestiaire ou ses Talents d'auteur l'écrivent), s'il le tient et peut le retirer. MyEdO/game#5815 */
export interface TalentDuPersonnage { id: string; spec?: string; prediction?: string; libelle: string; rang: number; max: number | null; rangEditable: boolean; deLAuteur: boolean }

/** Un Talent écrit : sa désignation, son rang, la mort qu'il prédit. */
export interface TalentEcrit { id: string; spec?: string; times?: number; prediction?: string }

/** Les Talents que `ent`, hors statbloc, écrit lui-même : ceux de sa fiche de héros, ou ses Talents d'auteur
 *  (`combat.talents`). */
export const talentsEcrits = (ent: SceneEntity): readonly TalentEcrit[] => (ent.heros ? ent.heros.talents : ent.combat?.talents ?? []);
/** `ent` aux Talents écrits `liste` (`talentsEcrits`), chacun pris une fois sans `times`. */
export function auxTalentsEcrits(ent: SceneEntity, liste: readonly TalentEcrit[]): SceneEntity {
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
    const prediction = predictionDuTalent(c, x.talentId, catalogue());
    return {
      ...ref, ...(preditUneMort(x.talentId) ? { prediction: prediction ?? '' } : {}),
      libelle: refLabelSousCatalogue('talents', { id: x.talentId, spec: x.spec ?? prediction }, undefined, catalogue()), rang: x.times,
      max: talentMaxById(c, x.talentId, x.spec, catalogue()) ?? null, rangEditable: deLAuteur || imprimes.some((t) => (t.choix === undefined ? memeRef(t, ref) : t.id === ref.id)), deLAuteur,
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
  const prediction = c && predictionDuTalent(c, ref.id, catalogue());
  const ecrit = { ...ref, ...(prediction ? { prediction } : {}), times: rang };
  return auxTalentsEcrits(ent, ecrits.some((t) => memeRef(t, ref)) ? ecrits.map((t) => (memeRef(t, ref) ? ecrit : t)) : [...ecrits, ecrit]);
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

/** Les Talents de carrière de `ent`, PNJ de carrière, par carrière : ceux qu'il choisit, et celui que le noyau a tiré à
 *  chaque Niveau sans choix (`porterAuParcours`). MyEdO/game#7945 */
function talentsChoisisEtTires(ent: SceneEntity): NonNullable<SceneEntity['talentsDeCarriere']> {
  const { niveaux } = talentsDuParcours({ carrieres: parcoursDuPersonnage(ent), talentsDeCarriere: ent.talentsDeCarriere }, catalogue());
  const choisis = Object.values(ent.talentsDeCarriere ?? {}).flat();
  const tires = talentsDuPersonnage(ent).filter((t) => !t.rangEditable && !choisis.some((r) => memeRef(r, t))).map((t) => refKey(t.id, t.spec));
  return Object.fromEntries(Object.entries(niveaux).map(([carriere, ns]) => [carriere, ns.flatMap((n) => {
    const rang = n.choisis.length ? -1 : tires.findIndex((k) => n.offerts.includes(k));
    return rang < 0 ? n.choisis : tires.splice(rang, 1).map(parseRefKey);
  })]));
}

/** `ent` qui prend le Talent `cle` (`refKey`) en plus des siens, son rang augmenté s'il le tient (LDB 10 l.9) : choisi à son parcours de
 *  PNJ de carrière pour sa carrière `carriere` (`talentsChoisisEtTires`), sinon écrit à sa fiche de héros ou en Talent
 *  d'auteur. MyEdO/game#5815 */
export function avecLeTalent(ent: SceneEntity, cle: string, carriere?: string): SceneEntity {
  const ref = parseRefKey(cle);
  if (carriere && !ent.heros) {
    const tenus = talentsChoisisEtTires(ent);
    return { ...ent, talentsDeCarriere: { ...tenus, [carriere]: [...tenus[carriere], ref] } };
  }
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

export { pionsDuPlacement } from '../../src/hote/editeur/placement';
export { texteDeLEtat } from '../../src/hote/journal';

/** La session d'édition de la scène `scene` de la rencontre `nom`, son projet d'une scène sans narratif
 *  (`documentDeProjet`), réservée au placement des personnages. MyEdO/game#6549, #6787 */
export const editionDeLaRencontre = (nom: string, scene: Scene): SessionDEdition =>
  ouvrirLEdition(documentDeProjet({ type: 'projet', id: 'atelier-des-pnj', label: nom, versionContenu: 1, maison: 'Rencontre de l’Atelier des PNJ' }, [scene], { narratif: NARRATIF }), { duDepot: false, placementDePersonnages: true }, catalogue());
