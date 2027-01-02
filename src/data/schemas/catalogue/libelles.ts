import { formatDice } from '../../../engine/dice';
import { ARG_TEMPLATE } from '../../../engine/indiceDeLInstance';
import { NARRATIVE_MARKERS } from '../../../engine/marqueursNarratifs';
import { formuleDeMonnaie } from '../../../engine/money';
import { nomDeLieu } from '../../../engine/nomDeLieu';
import { RULE_REF, type CibleEnVue, type CodexTarget } from '../../../engine/ruleRefs';
import { CHAR_LABELS, type CharKey, type QualityInstance } from '../../../engine/types';
import { listeEt, t, type MsgKey } from '../../../i18n';
import type { NomDeDonnee, PlayerText } from '../../../i18n/playerText';
import { garanti } from '../../../lib/garanti';
import { estObjet } from '../../../lib/objet.mjs';
import { dataLabel } from '../dataLabel';
import { CLES_CODEX, DATASET_DE_LA_CATEGORIE, DATASET_DE_L_ESPACE, type CategorieADataset, type CleCodex } from '../_cles-de-dataset.generated';
import { cleNichee, libelleDeLElement, lireCleDEspace, pasParId, suivreLeChemin } from '../grammaire/cle-d-espace';
import type { Avancement } from '../grammaire/avancement';
import type { RefASpecialisation } from '../grammaire/ref';
import { groupeDeSpecs, groupeDuChoix } from './marqueurs';
import type { ClasseDeQualite, DotationDePossession, Somme } from '../grammaire/reference';
import { LIBELLE_AU_LABEL, REGION_DU_PORTEUR, SOURCES_DE_SPECS, sourceAuCatalogue, type SourceDeCatalogue } from '../grammaire/sourcesDeSpecs';
import { libelleDeValeur } from '../grammaire/meta';
import { castingKindSchema, type CountSpec } from '../grammaire/valeurs/incantation';
import type { Sexe } from '../grammaire/valeurs/apparence';
import type { SourceRef } from '../grammaire/valeurs/source';
import type { SpecsSource } from '../grammaire/valeurs/sources';
import { VOCABULAIRES } from '../grammaire/vocabulaires';
import { collectionDuCatalogue, entreeDuCoeurDe, entreeDe, libelleDe, entreeDeLaCollection, type Catalogue, type EntreeDuDataset } from './catalogue';
import { carriereSousLEdition } from './carrieresAleatoires';
import { findArcanePhenomenonById } from './arcanePhenomena';
import { poolDeSpecs } from './ids';
import { cibleCodex } from './references';
import { rangeeDeSite } from './sites';
import { rangeesNommees } from './effectTables';
import { tablesDIncidentDeTir } from './oups';
import { rangeesDeCritiqueDeCoque } from './shipCriticals';
import { estDotationDArgent, estMention, type BrancheDeDotation, type ObjetMagiqueOffert } from './objets';
import type { SkillRef, TalentDeProfil } from './refFormatLivre';
import { enTexte } from '../../../lib/enTexte';

/** Nature d'une entité dont l'ABSENCE est atteignable en jeu (#1906) : héros sorti du groupe, combattant
 *  sorti du combat, lieu effacé de la carte, navire retiré du catalogue, saison sans fiche météo. */
export type NatureAbsente = 'heros' | 'combattant' | 'objet' | 'lieu' | 'navire' | 'saison' | 'mois' | 'race' | 'carriere' | 'classe' | 'rangee' | 'amelioration';
/** Le libellé d'une entité résolue, ou son ABSENCE nommée en français de joueur par sa nature (#1906) —
 *  jamais un littéral qui la masque. Une absence IMPOSSIBLE ne passe pas ici : elle lève. */
export function libelleOuAbsence(e: { label: string } | undefined, nature: NatureAbsente, id: string): NomDeDonnee {
  // eslint-disable-next-line murs/marques -- #1906 #6853 : minteur de `NomDeDonnee` — l'absence nommée tient la place du nom.
  return e ? dataLabel(e.label) : t(`absent.${nature}`, { id }) as NomDeDonnee;
}

/** Le sigle du livre qui porte la source, ou son id si le catalogue ne le contient pas. */
export function bookAbr(id: string | null | undefined, cat: Catalogue): PlayerText {
  return dataLabel(id ? entreeDe('books', id, cat)?.abbr : '', id ?? '');
}

/** Titre du livre source et sa page (le titre seul sous un livre sans folio), ou id du livre s'il est absent. */
export function sourceRefLabel(ref: Pick<SourceRef, 'book' | 'page'>, cat: Catalogue): PlayerText {
  const livre = dataLabel(entreeDe('books', ref.book, cat)?.label, ref.book);
  return ref.page === undefined ? livre : t('ref.sourcePage', { livre, page: ref.page });
}

/** Libellé d’un Groupe d’appartenance, vide quand rien n'en nomme. */
export function groupLabel(id: string | null | undefined, cat: Catalogue): PlayerText {
  return id ? libelleDe('groups', id, cat) : dataLabel('');
}

/** Libellés des Groupes que vise le Test. */
export function groupesLabel(ids: readonly string[], cat: Catalogue): PlayerText {
  return dataLabel(ids.map((id) => groupLabel(id, cat)).join('/'));
}

export function charAbr(k: CharKey, cat: Catalogue): PlayerText {
  const caracteristique = entreeDe('characteristics', k, cat);
  const abr = caracteristique?.nature === 'roll' ? caracteristique.abr : undefined;
  return dataLabel(abr, k);
}

/** LDB 62 l.7 */
export function weaponGroupLabel(id: string | null | undefined, cat: Catalogue): PlayerText {
  return dataLabel(id ? entreeDuCoeurDe('weaponGroups', id, cat)?.label : '', id ?? '');
}

/** Choix d'AFFICHAGE masculin/féminin (source unique) : `labelF` si sexe F et disponible, sinon
 *  `label`. Le sexe vit dans l'apparence cosmétique (`Combatant.appearance.sex`), jamais dans le moteur. */
export function displayLabelForSex(sex: Sexe | undefined, label: string, labelF?: string): PlayerText {
  return dataLabel(sex === 'F' && labelF ? labelF : label);
}
/** Ce qui porte le sexe d'un personnage : son apparence résolue (héros), celle que pose l'auteur (`appearanceOverride`),
 *  sa fiche du bestiaire. */
export interface PorteurDeSexe { readonly appearance?: { readonly sex?: Sexe }; readonly appearanceOverride?: { readonly sex?: Sexe }; readonly creatureId?: string }
/** LE sexe d'un personnage, source unique du nom, du corps et du libellé de Carrière (#3724) : celui de son apparence
 *  résolue, sinon celui que pose l'auteur, sinon celui de sa fiche du bestiaire. */
export function sexeDuPorteur(c: PorteurDeSexe, cat: Catalogue): Sexe | undefined {
  return c.appearance?.sex ?? c.appearanceOverride?.sex ?? entreeDuCoeurDe('creatures', c.creatureId, cat)?.appearance?.sex;
}
/** Libellé de Carrière à AFFICHER pour un personnage (forme féminine si sexe F). Bord UI — le
 *  retour est du texte d'affichage, JAMAIS une clé. */
export function careerLabelFor(c: { career?: string } & PorteurDeSexe, cat: Catalogue): PlayerText {
  const career = entreeDuCoeurDe('careers', c.career, cat);
  if (!career) return dataLabel(c.career);
  return displayLabelForSex(sexeDuPorteur(c, cat), career.label, career.labelF);
}

type PorteurDePlan = { readonly career?: string; readonly planDeCarriere?: string };

/** Le plan que désigne `c.planDeCarriere`, s'il vise sa carrière sous l'édition de la partie (`carriereSousLEdition`). #1816 */
export function planDesigne(c: PorteurDePlan, cat: Catalogue): EntreeDuDataset<'plansDeCarriere'> | undefined {
  const plan = entreeDe('plansDeCarriere', c.planDeCarriere, cat);
  return plan && carriereSousLEdition(plan.carriere.id, cat) === c.career ? plan : undefined;
}

/** Le plan de `c` (`planDesigne`) s'il porte un titre (`titre`, `plans-de-carriere.json`). MyEdO/game#5215 */
export const planTitre = (c: PorteurDePlan, cat: Catalogue): EntreeDuDataset<'plansDeCarriere'> | undefined => {
  const plan = planDesigne(c, cat);
  return plan?.titre ? plan : undefined;
};

/** Ce qu'est la personne `c` à côté de son nom : le titre de son plan (`planTitre`), sa Carrière, sinon la créature du Bestiaire qu'elle est ; `null` quand son nom le dit
 *  déjà, ou que rien ne le dit. MyEdO/game#7875 */
export function metierDe(c: { readonly career?: string; readonly planDeCarriere?: string; readonly label: string } & PorteurDeSexe, cat: Catalogue): PlayerText | null {
  const titre = planTitre(c, cat)?.titre;
  if (titre) return dataLabel(titre);
  if (c.career) return careerLabelFor(c, cat);
  const creature = entreeDe('creatures', c.creatureId, cat)?.label;
  return creature && creature !== c.label ? dataLabel(creature) : null;
}

/** L'id de ce métier (`metierDe`) : son plan titré, sa Carrière, sinon sa créature. */
export const idDuMetier = (c: PorteurDePlan & { readonly creatureId?: string }, cat: Catalogue): string | undefined => {
  const plan = planTitre(c, cat);
  return plan?.archetypeDe?.id ?? plan?.id ?? c.career ?? c.creatureId;
};

/** Les archétypes du plan `id` : lui d'abord, puis chaque plan qui en est un (`archetypeDe`), dans l'ordre du catalogue. MyEdO/game#5215 */
export function archetypesDe(id: string, cat: Catalogue): EntreeDuDataset<'plansDeCarriere'>[] {
  const souche = entreeDe('plansDeCarriere', id, cat);
  return souche ? [souche, ...collectionDuCatalogue('plansDeCarriere', cat).filter((p) => p.archetypeDe?.id === id)] : [];
}

/** Le nom du métier d'id `id` (`idDuMetier`), quand la personne n'est pas là pour le dire (`metierDe`). */
export const nomDuMetier = (id: string, cat: Catalogue): PlayerText => {
  const nom = entreeDe('plansDeCarriere', id, cat)?.titre ?? entreeDe('creatures', id, cat)?.label;
  return nom ? dataLabel(nom) : careerLabelFor({ career: id }, cat);
};

/** Le libellé d'authoring qui distingue deux entrées homonymes par le sigle de leur livre. */
export function libelleDAuteur(entree: { readonly label: string; readonly source?: { readonly book: string } | undefined }, cat: Catalogue): PlayerText {
  const label = dataLabel(entree.label);
  return entree.source ? t('ref.libelleAvecSigle', { label, sigle: bookAbr(entree.source.book, cat) }) : label;
}

/**
 * Libellé GÉNÉRIQUE d'une entrée de dataset : le `CodexItem.label` du registre du Codex, et le nom
 * courant de l'entrée éditée à l'atelier, qui la refuse vide (`validateEntry`). Précédence
 * `label → id`. Mesuré sur les 2 racines (`src/data`, `src/scenes`) : aucune entrée de premier niveau
 * ne porte `key` ni `name` (#1467 L1b V-P1).
 * EXCEPTION careerLevels : le libellé de niveau (« Recrue ») revient sur plusieurs carrières et
 * n'identifie rien seul → composite carrière + niveau, chaque niveau remplacé pour un alternatif.
 */
export function entryKey(e: Record<string, unknown>, cat: Catalogue): PlayerText {
  const remplaces = Array.isArray(e.alternatifA) ? e.alternatifA.map((id: string) => entreeDe('careerLevels', id, cat)) : [];
  const places = [e, ...remplaces].flatMap((n) => {
    const carriere = estObjet(n?.carriere) ? n.carriere.id : undefined;
    return typeof carriere === 'string' && typeof n?.niveau === 'number' ? [`${libelleDe('careers', carriere, cat)} · N${n.niveau}`] : [];
  });
  if (places.length) return dataLabel([ouListe(places), e.label].join(' ').trim());
  return dataLabel(enTexte(e.label ?? e.id));
}

export type SpecEntry = NonNullable<EntreeDuDataset<'skills'>['specs']>[number];

export function specEntryLabel(e: SpecEntry): PlayerText {
  return dataLabel(libelleDeLElement(e, LIBELLE_AU_LABEL.champs), e.id);
}

/** Libellé d'affichage d'un id selon la déclaration de sa source de spécialisation. */
export function libelleDeSource(
  decl: SourceDeCatalogue,
  entree: (id: string) => Readonly<Record<string, unknown>> | undefined,
): (id: string) => string {
  const libelle = decl.libelle;
  if ('vocabulaire' in libelle) {
    const table: Readonly<Record<string, string>> = VOCABULAIRES[libelle.vocabulaire];
    return (id) => table[id] ?? id;
  }
  return (id) => {
    const e = entree(id);
    return (e && libelleDeLElement(e, libelle.champs)) ?? id;
  };
}

type EntreeNommable = Readonly<Record<string, unknown>> & { readonly id: string };

const entreeDeCollection = (collection: unknown, id: string, cat: Catalogue): EntreeNommable | undefined =>
  Array.isArray(collection) ? entreeDeLaCollection<EntreeNommable>(collection, id, cat) : undefined;

/** L'entrée de l'univers au catalogue de la source `source` que nomme `id`, niche comprise ; aucune pour une source de lieux. */
export function entreeDeSpecSource(source: SpecsSource, id: string, cat: Catalogue): EntreeNommable | undefined {
  if (!sourceAuCatalogue(source)) return undefined;
  const { fichier, niche } = lireCleDEspace(SOURCES_DE_SPECS[source].univers);
  const d = DATASET_DE_L_ESPACE[fichier];
  return d && entreeDeCollection(suivreLeChemin(Reflect.get(cat, d.fichier), [...d.chemin, ...pasParId(niche ?? '')]), id, cat);
}

/** Libellé d'un id de la source de spécialisation : dans son univers au catalogue, ou, pour une source de lieux, le nom
 *  que le nommeur de lieu lui donne (`nomDeLieu`) ; l'id quand rien ne le nomme, comme une précision imprimée. */
export function libelleDeSpecSource(source: SpecsSource, specId: string, cat: Catalogue): string {
  if (!sourceAuCatalogue(source)) return specId === REGION_DU_PORTEUR ? t('ref.regionDuPorteur') : nomDeLieu(specId) ?? specId;
  return libelleDeSource(SOURCES_DE_SPECS[source], (id) => entreeDeSpecSource(source, id, cat))(specId);
}

/** Une valeur est-elle une source de spécialisations (`SOURCES_DE_SPECS`) ? */
const estSourceDeSpecs = (v: unknown): v is SpecsSource => typeof v === 'string' && Object.prototype.hasOwnProperty.call(SOURCES_DE_SPECS, v);

/** Libellé de spécialisation sous le catalogue passé : la définition `refId` de la catégorie `category` la résout par
 *  le registre qu'elle déclare (`specsSource`), sinon par ses `specs` inline ; sinon la spécialisation est la précision
 *  imprimée, rendue telle quelle. Celle d'un sort est le Domaine où il est retenu (HEPG 35 l.27). */
export function specLabel(category: string, refId: string, specId: string, cat: Catalogue): PlayerText {
  if (category === 'spells') return libelleDe('domains', specId, cat);
  const def = entreeDeLaCategorie(category, refId, cat);
  if (estSourceDeSpecs(def?.specsSource)) return dataLabel(libelleDeSpecSource(def.specsSource, specId, cat));
  const inline = category === 'skills' || category === 'talents' ? entreeDe(category, refId, cat)?.specs : undefined;
  const entry = inline?.find((s) => s.id === specId);
  return entry ? specEntryLabel(entry) : dataLabel(specId);
}

/** L'entrée d'id `id` de la catégorie Codex `category` sous `cat`, telle que sa collection la porte. */
function entreeDeLaCategorie(category: string, id: string, cat: Catalogue): EntreeNommable | undefined {
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_LA_CATEGORIE, category)) return undefined;
  const d = DATASET_DE_LA_CATEGORIE[category];
  return entreeDeCollection(suivreLeChemin(Reflect.get(cat, d.fichier), d.chemin), id, cat);
}

/** L’entrée nommable d’une catégorie Codex, lue par id sous `cat`. */
export function entreeDuCodex(category: string, id: string, cat: Catalogue): { id: string; label: string } | undefined {
  switch (category) {
    case 'etats': return entreeDe('etats', id, cat) ?? NARRATIVE_MARKERS.find((m) => m.id === id);
    case 'breathTypes': return entreeDe('breathTypes', id, cat);
    case 'damageTypes': return entreeDe('damageTypes', id, cat);
    case 'arcanePhenomena': return findArcanePhenomenonById(id, cat);
    case 'effectTableRows': {
      const rangee = rangeesNommees(cat).find((r) => r.rangee.id === id)?.rangee;
      return rangee && typeof rangee.label === 'string' ? { id, label: rangee.label } : undefined;
    }
    case 'rangeesDeSite': return rangeeDeSite(id, cat);
    case 'rangeesDeCritiqueDeCoque': return rangeesDeCritiqueDeCoque(cat).find((r) => r.rangee.id === id)?.rangee;
    case 'issuesDIncidentDeTir': return [...tablesDIncidentDeTir(cat).values()].flatMap((table) => table.entries).find((r) => r.id === id);
    case 'imparfaiteRows': {
      const rangee = collectionDuCatalogue('imparfaites', cat).flatMap((table) => table.entries).find((r) => r.id === id);
      return rangee && { id, label: rangee.label };
    }
  }
  const entree = entreeDeLaCategorie(category, id, cat);
  return entree && typeof entree.label === 'string' ? { id: entree.id, label: entree.label } : undefined;
}

/** Les collections nommables hors des catégories à dataset (`entreeDuCodex`). */
type CollectionNommable = 'breathTypes' | 'damageTypes' | 'arcanePhenomena' | 'effectTableRows' | 'rangeesDeSite' | 'rangeesDeCritiqueDeCoque' | 'issuesDIncidentDeTir' | 'imparfaiteRows';

/** La catégorie qu'un appel écrit en littéral est nommable ; celle qu'il lit à l'exécution se juge à la lecture (`refLabel`). MyEdO/game#3065 */
export type CategorieLue<C extends string> = string extends C ? C : CategorieADataset | CollectionNommable;

/** Le nom d'un id absent du catalogue : un objet peut venir de la campagne (`objetDuNarratif`), rien d'autre ne le peut. */
const repliDeLaCategorie = (category: string): string | undefined => (category === 'trappings' ? t('ref.objetDeCampagne') : undefined);

/** Le nom de ce que l'argument de l'instance désigne (`ARG_TEMPLATE`), par catégorie. ADE II 21 l.118-133 */
const CLE_DE_L_ARGUMENT: Readonly<Record<string, MsgKey>> = {
  domains: 'codex.fiche.domaineDeLObjet', groups: 'codex.op.aura.groupeVise', maladies: 'ref.argument.maladie', symptoms: 'ref.argument.symptome',
};

/** Libellé d'une référence, avec sa spécialisation ou son choix ; `repli` nomme l'exemplaire dont la fiche peut manquer. Un id
 *  inconnu sans `repli` lève, sauf d'un objet (`repliDeLaCategorie`). MyEdO/game#3065 */
export function refLabel<C extends string>(category: C & CategorieLue<C>, ref: RefASpecialisation, repli: string | undefined, cat: Catalogue): NomDeDonnee {
  const base = ref.id === ARG_TEMPLATE ? dataLabel(t(CLE_DE_L_ARGUMENT[category] ?? 'ref.argument')) : dataLabel(garanti(entreeDuCodex(category, ref.id, cat)?.label ?? repli ?? repliDeLaCategorie(category), ref.id, category));
  const precise = ref.choix != null ? choixLabel(category, ref.id, ref.choix, cat)
    : ref.spec ? t('ref.auChoix', { base, mot: specLabel(category, ref.id, ref.spec, cat) }) : null;
  // eslint-disable-next-line murs/marques -- #6853 : minteur de `NomDeDonnee` — le libellé d'une référence, sa spécialisation ou son choix compris.
  return precise === null ? base : precise as NomDeDonnee;
}

/** La fiche que montre l'affichage pour la cible `ref` : la sienne, ou comment l'apprendre quand le groupe l'ignore. */
export function cibleEnVue(ref: CodexTarget): CibleEnVue;
export function cibleEnVue(ref: CodexTarget | undefined): CibleEnVue | undefined;
export function cibleEnVue(ref: CodexTarget | undefined): CibleEnVue | undefined {
  return ref?.tue ? RULE_REF['propriete-inconnue'] : ref && { category: ref.category, id: ref.id };
}

/** Le nom que montre l'affichage pour la cible `ref`, sa spécialisation comprise : le sien, tu quand le groupe l'ignore. */
export const libelleDeLaCible = (ref: CodexTarget & { spec?: string }, cat: Catalogue): PlayerText => (ref.tue ? t('ref.inconnue') : refLabel(ref.category, { id: ref.id, spec: ref.spec }, undefined, cat));

export function skillRefLabel(ref: SkillRef, cat: Catalogue): PlayerText {
  return dataLabel(refLabel('skills', ref, undefined, cat) + ' ' + ref.value);
}

export function talentRefLabel(ref: TalentDeProfil, cat: Catalogue): PlayerText {
  return dataLabel(refLabel('talents', { ...ref, spec: ref.spec ?? ref.prediction }, undefined, cat) + (ref.times && ref.times > 1 ? ` ${ref.times}` : ''));
}

export function skillInstanceLabel(s: { id: string; spec?: string }, cat: Catalogue): PlayerText {
  return refLabel('skills', { id: s.id, spec: s.spec }, undefined, cat);
}

/** L'emplacement dont la liste `choix` tient tout le pool de spécialisations de l'entrée (`poolDeSpecs`) se dit « Au choix », comme `choix: true`. */
const tientToutLePool = (category: string, id: string, choix: readonly string[], cat: Catalogue): boolean => {
  const def = category === 'skills' || category === 'talents' ? entreeDe(category, id, cat) : undefined;
  const pool = def ? poolDeSpecs(def, cat) : [];
  return pool.length > 0 && pool.every((s) => choix.includes(s));
};

export function choixLabel(category: string, id: string, choix: NonNullable<RefASpecialisation['choix']>, cat: Catalogue): PlayerText {
  const base = refLabel(category, { id }, undefined, cat);
  if (choix === 'toutes') return t('ref.auChoix', { base, mot: t('ref.motToutes') });
  const groupe = groupeDuChoix({ choix });
  if (groupe !== undefined) return t('ref.auChoix', { base, mot: dataLabel(groupeDeSpecs(category as Parameters<typeof groupeDeSpecs>[0], id, groupe, cat).label) });
  return Array.isArray(choix) && choix.length && !tientToutLePool(category, id, choix, cat)
    ? t('ref.auChoix', { base, mot: ouListe(choix.map((o) => specLabel(category, id, o, cat))) })
    : t('ref.auChoix', { base, mot: t('ref.motAuChoix') });
}

export function ouListe(options: readonly string[]): PlayerText {
  return dataLabel(options.join(` ${t('ref.ou')} `));
}

/** LDB 62 l.33, l.66 ; AA 51 l.28, AA 57 l.36 ; ADE II 21 l.118-133 */
export function qualityRefLabel(q: QualityInstance, cat: Catalogue): PlayerText {
  if (q.tue) return t('ref.inconnue');
  const base = refLabel('qualities', { id: q.id, spec: q.arg }, undefined, cat);
  if (q.majoration != null) return dataLabel(base + ' +' + q.majoration);
  if (q.value == null) return base;
  const unite = entreeDe('qualities', q.id, cat)?.indice?.unite;
  return dataLabel(unite ? base + ' (' + q.value + unite + ')' : base + ' ' + q.value);
}

/** Ce que déclare une voie d'un Test : sa Compétence par RÉFÉRENCE (la Spé vit DANS la référence, emplacement `choix`
 *  compris), le Savoir du lieu (`duLieu`) ou sa Caractéristique. */
type VoieDeclaree = { readonly skill?: RefASpecialisation; readonly characteristic?: CharKey; readonly duLieu?: true };
/** Ce que déclare un Test : sa voie, son Test d'équipage, ses voies au choix (`ou`), ou la seconde Compétence que lit le même dé (`combined`). */
export type TestDeclare = VoieDeclaree & { readonly crewTestType?: string; readonly ou?: readonly VoieDeclaree[]; readonly combined?: VoieDeclaree };
/** Le libellé d'un Test : sa voie, puis ses voies au choix, liées par « ou », ou sa seconde Compétence, par « et ». LDB 09 l.190 ; LDB 14 l.153 ; LDB 46 l.24 ;
 *  MDG 79 l.59 ; EDOC 050 l.9 */
export function testSkillLabel(test: { readonly skill: RefASpecialisation } | { readonly characteristic: CharKey }, cat: Catalogue): PlayerText;
export function testSkillLabel(test: TestDeclare, cat: Catalogue): PlayerText | undefined;
export function testSkillLabel(test: TestDeclare, cat: Catalogue): PlayerText | undefined {
  const premiere = libelleDeLaVoie(test, cat);
  const combinee = test.combined && libelleDeLaVoie(test.combined, cat);
  if (premiere !== undefined && combinee !== undefined) return dataLabel(listeEt([premiere, combinee]));
  return premiere !== undefined && test.ou
    ? ouListe([premiere, ...test.ou.flatMap((v) => libelleDeLaVoie(v, cat) ?? [])])
    : premiere;
}

/** Le libellé d'une voie : sa Compétence, son Test d'équipage, ou sa Caractéristique. */
function libelleDeLaVoie(test: TestDeclare, cat: Catalogue): PlayerText | undefined {
  if (test.skill) {
    const base = refLabel('skills', test.skill, undefined, cat);
    return test.duLieu ? t('ref.duLieu', { base }) : base;
  }
  if (test.crewTestType) {
    const typeDeTest = entreeDe('crewTestTypes', test.crewTestType, cat);
    return dataLabel(garanti(typeDeTest, test.crewTestType, 'type de Test d’équipage').label);
  }
  return test.characteristic ? dataLabel(CHAR_LABELS[test.characteristic]) : undefined;
}

/** Libellé d'un nœud `{ pick, of }` (`Parmi`) aux libellés d'options `options` : « 2 parmi : a, b », ou « a ou b ». */
export function libelleDuParmi(pick: number, options: PlayerText[]): PlayerText {
  return pick > 1 ? dataLabel(t('ref.parmi', { n: pick }) + ' ' + options.join(', ')) : ouListe(options);
}

/** EMPLACEMENT d'avancement (espèce/carrière) : un espace de CHOIX, pas une instance résolue — la
 *  composition de la grammaire (`schemas/grammaire/avancement.ts`), au type de sa sortie : Compétence ou Talent. */
export type AdvancementRef = Avancement<'skill'> | Avancement<'talent'>;

export function advancementLabel(category: string, a: AdvancementRef, cat: Catalogue): PlayerText {
  if ('id' in a) return 'formes' in a && a.formes
    ? t('ref.auChoix', { base: refLabel(category, { id: a.id }, undefined, cat), mot: listeEt(a.formes.map((f) => refLabel('artefacts', { id: f }, undefined, cat))) })
    : refLabel(category, a, undefined, cat);
  if ('of' in a) return libelleDuParmi(a.pick, a.of.map((x) => advancementLabel(category, x, cat)));
  return a.pick === 1 ? t('ref.talentAleatoire') : t('ref.talentsAleatoires', { n: a.pick });
}

/** Ce qu'est un Sort, puis ce qui le range : son Domaine, ou son dieu. LDB 46 l.180 ; VDM 12 l.5 */
export const natureDuSort = (s: Pick<EntreeDuDataset<'spells'>, 'famille' | 'isRitual' | 'domain' | 'dieu'>, cat: Catalogue): [string, string?] => [
  s.isRitual ? t('codex.fiche.rituel') : libelleDeValeur(castingKindSchema, s.famille),
  s.domain ? refLabel('domains', s.domain, undefined, cat) : s.dieu ? refLabel('gods', s.dieu, undefined, cat) : undefined,
];

/** Clé du libellé d'un emplacement « Atouts au choix », par classe de qualité. */
const CLE_DE_QUALITE_AU_CHOIX = { qualite: 'ref.qualiteAuChoix', haute: 'ref.hauteQualiteAuChoix', rune: 'ref.runeAuChoix', runeMaitresse: 'ref.runeMaitresseAuChoix', magique: 'ref.capaciteMagiqueAuChoix' } as const satisfies Record<ClasseDeQualite | 'magique', MsgKey>;
/** Le libellé d'une dotation de possession : celui qu'elle imprime, sinon celui de sa fiche (`cibleCodex`). */
const libelleDeLaPossession = (ref: DotationDePossession, cat: Catalogue): PlayerText =>
  (ref.label ? dataLabel(ref.label) : refLabel(cibleCodex(ref).category, { id: ref.id }, undefined, cat));
/** LDB 08 l.1154 */
export function trappingRefLabel(ref: BrancheDeDotation | ObjetMagiqueOffert, cat: Catalogue): PlayerText {
  if ('pick' in ref) return libelleDuParmi(ref.pick, ref.of.map((option) => trappingRefLabel(option, cat)));
  if ('lot' in ref) {
    const base = dataLabel(listeEt(ref.lot.map((objet) => trappingRefLabel(objet, cat))));
    return 'qualityChoice' in ref ? t(CLE_DE_QUALITE_AU_CHOIX[ref.qualityChoice], { base }) : base;
  }
  if (estDotationDArgent(ref)) return dataLabel(libelleDeLaSomme(ref));
  const base = 'wildcard' in ref
    ? ref.wildcard !== 'arme' ? t(ref.wildcard === 'armeMagique' ? 'ref.armeMagiqueAuChoix' : 'ref.objetMagiqueAuChoix') : (ref.groupe ? t('ref.armeDuGroupeAuChoix', { groupe: libelleDe('weaponGroups', ref.groupe.id, cat) }) : t('ref.armeAuChoix'))
    : estMention(ref)
      ? ref.label
      : !('type' in ref)
        ? refLabel('trappings', ref, undefined, cat)
        : libelleDeLaPossession(ref, cat);
  const quantite: CountSpec | undefined = 'count' in ref ? ref.count : undefined;
  const count = quantite ? ('fixed' in quantite ? ` (${quantite.fixed})` : ` (${formatDice(quantite.roll)})`) : '';
  if ('qualityChoice' in ref && ref.qualityChoice) return t(CLE_DE_QUALITE_AU_CHOIX[ref.qualityChoice], { base: base + count });
  const quality = 'qualities' in ref && ref.qualities?.length ? ` (${ref.qualities.map((q) => qualityRefLabel(q, cat)).join(', ')})` : '';
  const libelle = base + count + quality;
  return 'value' in ref && ref.value ? t('ref.valant', { base: libelle, somme: libelleDeLaSomme(ref.value) }) : dataLabel(libelle);
}
/** Le nom de la dotation `ref` au jet de son dé, qui se dit à part (`trappingRefLabel` sans son nombre) ; une somme garde sa formule. */
export const nomAuDeDeLaDotation = (ref: BrancheDeDotation, cat: Catalogue): PlayerText =>
  trappingRefLabel('count' in ref && !estDotationDArgent(ref) ? { ...ref, count: undefined } : ref, cat);
/** La formule joueur d'une somme (« 3d10 pistoles d'argent », « 20 couronnes d'or »). */
const libelleDeLaSomme = (s: Somme): string => formuleDeMonnaie('fixed' in s.count ? { n: 0, sides: 0, plus: s.count.fixed } : s.count.roll, s.monnaie);

/** CATÉGORIE CODEX de la collection nichée au bout de `suite` dans `fichier` (`[id].entries`, `tables.coque`) :
 *  celle dont le dataset porte l'espace `fichier#suite` (`DATASET_DE_L_ESPACE` → `DATASET_DE_LA_CATEGORIE`),
 *  tables générées depuis le `niche.categories` du def ; `undefined` pour une collection que le Codex n'expose pas. */
export function categorieDeLaNiche(fichier: string, suite: string): CleCodex | undefined {
  const espace = cleNichee(fichier, suite);
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_L_ESPACE, espace)) return undefined;
  const { cle } = DATASET_DE_L_ESPACE[espace];
  return CLES_CODEX.find((c) => c in DATASET_DE_LA_CATEGORIE && DATASET_DE_LA_CATEGORIE[c].cle === cle);
}
