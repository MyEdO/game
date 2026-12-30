/** Une fiche du Codex : ses formes, ses rangées et les sections que plusieurs catégories composent. */

import { garanti } from '../../lib/garanti';
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';
import type { LIBELLE_DE_FAMILLE } from './registry';
import type { SourceRef } from '../../data/schemas/grammaire/valeurs/source';
import type { PorteurDeRangee } from './porteur';
import {
  type AdvancementRef,
  advancementLabel,
  bookAbr,
  refLabel as refLabelAuCatalogue,
  testSkillLabel as testSkillLabelAuCatalogue,
  trappingRefLabel,
} from '../../data/schemas/catalogue/libelles';
import { type Catalogue, type EntreeDuDataset, coeurDeLaPartie, entreeDe, libelleDe } from '../../data/schemas/catalogue/catalogue';
import type { EnveloppeDocument } from '../../data/schemas/grammaire/document';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type MsgKey, t as tr } from '../../i18n';
import { type Money, formatMoney, priceToMoney } from '../../engine/money';
import { CHAR_LABELS, type CharKey, type Difficulty, libelleDeDifficulte } from '../../engine/types';
import { type BibliothequeDuCodex, libelleDUnEnginAuCodex, reverseGroups } from './relations';
import type { FoyerDeRegle } from '../../data/schemas/grammaire/valeurs/enjeu';
import { cibleCodex } from '../../data/schemas/catalogue/references';
import { refLueSous } from '../../data/schemas/catalogue/ids';
import type { TrappingRef } from '../../data/schemas/grammaire/reference';
import { estMention, mentionsParNature } from '../../data/schemas/catalogue/objets';
import type { NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { noeudDuChamp } from '../../data/schemas/validate';
import { temperatureSchema } from '../../data/schemas/grammaire/temperature';
import { traitArgSkeleton } from '../../engine/traits/dispatch';
import { effectsSection, passiveSection } from './describe';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { CrewTarget, ShipCrewHit } from '../../data/schemas/catalogue/shipCriticals';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { type FlowTest, type FlowTestNode, spellOps } from '../../engine/flowCore';
import { familleDEnginSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { isEchangeable } from '../../engine/cargo';
import { avecSigne } from '../../lib/avecSigne';
import { type PorteurDeDe, bandeAuDe, deDeLaTableTiree } from '../../engine/tables';
import { formatDice } from '../../engine/dice';


/** Les états de campagne du Codex : aucun. Le Codex ne projette que `src/data`, jamais une couche de
 *  campagne (#767) — ses conditions `etat` se disent par leur id. */
export const ETATS_DU_CODEX: readonly EtatDeclare[] = [];

export type CodexGroup = keyof typeof LIBELLE_DE_FAMILLE;

/** Projection de `SourceRef` pour le Codex. `bookAbr` fournit l’abréviation affichée dans `book`. */
export type CodexSource = Pick<SourceRef, 'page'> & { book: string };
export interface CodexFact {
  label: string;
  value: string;
  /** L'entité du Codex que le fait référence (facultatif), même forme que `CodexRow['kv'].kref` : la bande statbloc
   *  (profil M+carac+B), le Test d'un Talent. */
  kref?: { category: string; id: string; label: string };
}
/** Une ligne d'une section. */
export type CodexRow =
  /** Prose en rangée. `porteur` (cf. `PorteurDeRangee`) = le champ d'où sort `text`, VERBATIM
   *  (notation `scripts/source/adresses.mjs`) — `CodexRowView` le complète et le passe à `<Prose>`.
   *  ABSENT = texte SYNTHÉTISÉ ou DÉCORÉ : aucune mention n'y est liée (#1392 Lot E). */
  | { t: 'text'; text: string; porteur?: PorteurDeRangee }
  | { t: 'kv'; k: string; v: string; kref?: { category: string; id: string; label: string } }
  /** Lien vers une autre fiche. `id` = identité STABLE de la cible (navigation) ; `label` reste la clé
   *  de résolution (base, affichage/repli) ; `show` = libellé affiché, qui PORTE les Indices
   *  (« 8 Tentacules +8 ») et est transmis au Codex/popover comme instance.
   *  `badge` = annotation de fin NON cliquable (rang « N2 », « facultatif », « Bénédiction »…). */
  | { t: 'ref'; category: string; id: string; label: string; show: string; badge?: string }
  /** Pastille NUE : un libellé qui ne désigne AUCUNE entité du Codex (nom d'objet authoré en clair,
   *  libellé composite « A ou B »/« au choix »). Même boîte qu'un `t:'ref'` — la borne d'objet se
   *  voit — mais ni lien, ni popover, ni auto-liage : ce n'est pas de la prose de règle (#1392 Lot E,
   *  verdict juge vision : une Possession rendue en PARAGRAPHE inversait la hiérarchie de la section
   *  et fondait « Presse à imprimer » et « Chapeau impressionnant » en un seul objet). */
  | { t: 'chip'; label: string; badge?: string }
  /** CHOIX « A ou B » / « n parmi » d'un emplacement d'avancement (`{pick, of}`), rendu par `EntityChoice` sur
   *  la STRUCTURE : une option référence = un lien cross-réf par son `id`, une option sans id = une pastille. */
  | { t: 'choice'; category: 'skills' | 'talents'; advancement: Extract<AdvancementRef, { of: unknown }> }
  /** Mini sous-en-tête à l'intérieur d'une section (« Compétences », « Talents »…). */
  | { t: 'sub'; label: string }
  /** Bloc REPLIABLE (`<details class="fold">`) : `summary` visible, `text` (Markdown) dévoilé au clic.
   *  Porte la forme TECHNIQUE d'atelier (« Détail technique ») sous la phrase humaine — cf. `describe`. */
  | { t: 'fold'; summary: string; text: string }
  /** COULEUR d'une valeur de rendu (teinte d'aperçu, arrêt de rampe) : la pastille PEINTE + le code
   *  `#rrggbb` en texte — le hex reste lisible et copiable, la couleur cesse d'être à deviner.
   *  `v` est la couleur telle que la donnée l'écrit (`#rrggbb`), jamais un nom inventé. */
  | { t: 'couleur'; k: string; v: string }
  /** Note d'atelier NON cliquable, en fin de section (« se tranchent à l'étape 5 ») — jamais un lien,
   *  jamais une règle inventée : un simple repère de parcours (#393 P2, verdict juge vision P1 item 8). */
  | { t: 'nb'; text: string };
export interface CodexSection {
  /** Vide : section sans titre (la Description d'`InspectPanel`, sous l'onglet qui la nomme). */
  title: string;
  layout?: 'list' | 'chips' | 'grid';
  rows: CodexRow[];
  /** La catégorie des entrées qui désignent celle de la fiche, quand la section les réunit (`reverseSections`). */
  inverse?: string;
  /** Ce que le titre tait (« par rang »), absent sans lui. */
  note?: string;
  /** La raison maison d'une section que nul livre n'imprime : le guide l'écarte (`scripts/docs/guide/maison.mjs`). */
  maison?: string;
}
/** Regroupement EXPLICITE de sections en UN onglet de fiche (ex. « Profil » = carac+compétences+
 *  talents). Quand une catégorie le fournit, l'onglet groupe ses sections ; sinon = un onglet/section. */
export interface CodexTab {
  title: string;
  sections: CodexSection[];
}
/** Entrée normalisée, rendue uniformément par `CodexEntry`. */
export interface CodexItem {
  /** Identité STABLE (id de l'entité source ; slug dérivé du libellé pour les datasets sans id
   *  propre — cf. `CODEX_SPECS`) — la clé de navigation/comparaison ; `label` reste l'AFFICHAGE. */
  id: string;
  label: string;
  sub?: string;
  /** Groupe pour la liste hiérarchique (famille de race, classe de carrière, dossier de créature…). */
  group?: string;
  meta?: CodexFact[];
  /** Sections riches (statbloc, niveaux de carrière, bénédictions…) avec liens cross-réf. */
  sections?: CodexSection[];
  /** Regroupement EXPLICITE des sections en onglets (sinon : un onglet par section). */
  tabs?: CodexTab[];
  /** Corps prose en **Markdown** (verbatim de la source), rendu par `<Prose>` (auto-liage des règles). */
  desc?: string;
  /** Raison MAISON de l'entrée (clé d'enveloppe `maison`, `grammaire/document.ts`) : en clair,
   *  d'où vient une valeur qu'aucun folio n'imprime. Projetée par `depuisEnveloppe` et rendue UNE fois
   *  par `CodexEntry` — c'est la provenance des documents SANS livre (AGENTS.md règle 7). */
  maison?: string;
  source?: CodexSource | null;
  /** Statbloc COMPACT (bande parchemin en tête de fiche) : profil imprimé (M + 10 caracs + Blessures)
   *  + traits en chips cross-réf. Projection data-driven (catégorie créatures). */
  statblock?: { profile: CodexFact[]; traits: CodexRow[] };
}

export const src = (s: { book?: string; page?: number } | null | undefined, cat: Catalogue): CodexSource | null =>
  s && s.book ? { book: bookAbr(s.book, cat), ...(s.page === undefined ? {} : { page: s.page }) } : null;

/** Une fiche que `build` d'une spec projette : ses sections et ses onglets se bâtissent à leur première lecture (`aLaLecture`). */
export type FicheDeSpec = Omit<CodexItem, 'sections' | 'tabs'> & { sections?: () => CodexSection[]; tabs?: () => CodexTab[] };

/** La fiche `fiche` d'une spec, chacun de ses champs différés bâti à sa première lecture. */
export function aLaLecture(fiche: FicheDeSpec): CodexItem {
  const lue = { ...fiche } as CodexItem;
  for (const champ of ['sections', 'tabs'] as const) {
    const batir = fiche[champ];
    if (!batir) continue;
    const poser = (forme: PropertyDescriptor) => Object.defineProperty(lue, champ, { enumerable: true, configurable: true, ...forme });
    poser({
      get() {
        const value = batir();
        poser({ value, writable: true });
        return value;
      },
    });
  }
  return lue;
}

/**
 * DÉFAUT D'ENVELOPPE : l'entrée d'un document (`EnveloppeDocument`) projetée en fiche de spec.
 * Prend UNE entrée, jamais un dataset — la spec garde son `.map`/`.filter`/tri.
 *
 * `source` passe TOUJOURS par `src()` : `d.source` brut porte l'**id** du livre, et l'imprimer
 * afficherait `livre-de-base` au lieu de l'abréviation `LDB` (cf. `CodexSource` ci-dessus).
 * `desc`, `maison` ET `source` ne sont posées que si la donnée les porte : un champ absent reste ABSENT
 * (ni `undefined`, ni `null`) — la clé même est l'observable, gelée par `registry-enveloppe.test.ts`.
 * `extras` est fusionné APRÈS le défaut — un `label`/`desc` fourni par la spec l'emporte.
 */
export function depuisEnveloppe<E extends Partial<FicheDeSpec>>(
  d: Pick<EnveloppeDocument, 'id' | 'label' | 'desc' | 'source' | 'maison'>,
  extras: E | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): FicheDeSpec & E {
  const base: FicheDeSpec = { id: d.id, label: d.label };
  const s = src(d.source, cat);
  if (s) base.source = s;
  if (d.desc !== undefined) base.desc = d.desc;
  if (d.maison !== undefined) base.maison = d.maison;
  return { ...base, ...extras } as FicheDeSpec & E;
}

export const fact = (label: string, value: unknown): CodexFact | null =>
  value == null || value === '' || value === '–' ? null : { label, value: String(value) };

export const facts = (...xs: (CodexFact | null)[]): CodexFact[] => xs.filter((x): x is CodexFact => x != null);

/** Valeur d'un champ de charge rendue LISIBLE sans rien inventer : un booléen se lit « oui », une
 *  valeur simple s'imprime telle quelle. Un champ COMPOSITE (recette de détail) n'a PAS de fait :
 *  ses sous-clés (`courses`, `timber`…) sont des noms de moteur qu'aucune méta ne nomme en
 *  français — au régime `profondeur`, `libelleDuChamp` ne nomme que les sous-champs d'un nœud passé
 *  par `nommerChamps`, et rend la clé nue des autres — et le Codex est un
 *  écran de RÉFÉRENCE joueur (règle stricte 4). Le champ reste ÉDITABLE à l'atelier, sous-formulaire
 *  inféré ; c'est le FAIT de fiche qui exige un nom lisible. */
export const valeurDeCharge = (v: unknown): string | null => {
  if (v == null) return null;
  if (typeof v === 'boolean') return v ? tr('codex.fiche.oui') : null;
  if (typeof v === 'object') return null;
  return String(v);
};

export const join = (...parts: (string | null | undefined)[]): string | undefined => {
  const s = parts.filter(Boolean).join(' · ');
  return s || undefined;
};

/** Prix d'une possession → libellé monnaie canon. La MARQUE de la colonne Prix (`'ND'`, LDB 62 l.28/
 *  l.31, LDB 68 l.11) se rend TELLE QUELLE, comme la colonne Enc rend déjà la sienne (`fact('Enc',
 *  t.enc)`) — le Codex imprime ce que le livre imprime. Null si gratuit/absent. */
export const priceLabel = (p: Money | 'ND' | null | undefined): string | null => {
  if (typeof p === 'string') return p;
  return p && (p.gold || p.silver || p.brass) ? formatMoney(priceToMoney(p)) : null;
};

export const matiereLabel = (id: string, cat: Catalogue): string => libelleDe('materials', id, cat);

/** Rangées de référence d'une liste de Caractéristiques : `CharKey` EST l'id de `characteristics.json`
 *  (`charKeySchema`, `grammaire/valeurs/profil.ts`) — aucun round-trip par libellé, même patron
 *  qu'`opRows.ts` (`case 'charMod'`). */
export const charRefRows = (keys: readonly CharKey[]): CodexRow[] =>
  keys.map((k) => ({ t: 'ref', category: 'characteristics', id: k, label: CHAR_LABELS[k], show: CHAR_LABELS[k] }));
/** Lien cross-réf par `id` STABLE DÉJÀ CONNU, jamais re-résolu par libellé : `label` =
 *  libellé concret (`refLabel`, spécialisation comprise), `show` = texte affiché (valeur, Indice…). */
export const idRefRow = (category: string, id: string, spec: string | undefined, show: string | undefined, cat: Catalogue): CodexRow => {
  const label = category === 'siegeEngines' ? libelleDUnEnginAuCodex(id, cat) : refLabelAuCatalogue(category, { id, spec }, undefined, cat);
  return { t: 'ref', category, id, label, show: show ?? label };
};
/** Rangée du FOYER d'une règle (`{ id, type }`) : sa fiche Codex (`cibleCodex`). */
const foyerRow = (foyer: FoyerDeRegle, cat: Catalogue): CodexRow => {
  const { category, id } = cibleCodex(foyer);
  return idRefRow(category, id, undefined, undefined, cat);
};
/** Section « Règle » d'un porteur de foyer (`rule`). */
export const regleChips = (foyer: FoyerDeRegle | undefined, cat: Catalogue) => chips(tr('codex.fiche.regle'), foyer ? [foyerRow(foyer, cat)] : []);
/** Un `AdvancementRef` désigné sous `cat`, chaque référence lue par `refLueSous`. Q8 (#6163, 2026-12-07) */
const avancementLu = (category: 'skills' | 'talents', a: AdvancementRef, cat: Catalogue): AdvancementRef => {
  if ('of' in a) return { ...a, of: a.of.map((x) => avancementLu(category, x, cat)) } as AdvancementRef;
  return 'id' in a ? refLueSous(category, a, cat) : a;
};
/** Rangée d'un `AdvancementRef` lu par `avancementLu` : choix en liste, référence par id, tirage en pastille. */
export const advancementRow = (category: 'skills' | 'talents', brut: AdvancementRef, cat: Catalogue): CodexRow => {
  const a = avancementLu(category, brut, cat);
  if ('of' in a) return { t: 'choice', category, advancement: a };
  if ('id' in a) return idRefRow(category, a.id, a.spec, advancementLabel(category, a, cat), cat);
  return { t: 'chip', label: advancementLabel(category, a, cat) };
};
/** Section de pastilles (skip si vide). */
export const chips = (title: string, rows: CodexRow[]): CodexSection | null =>
  rows.length ? { title, layout: 'chips', rows } : null;
/** Ligne cross-réf d'une `TrappingRef` STRUCTURÉE (#904) : la FORME de la référence désigne SON
 *  foyer — `id`→Possessions, `{id, type}`→Créatures, Véhicules ou Engins de siège selon `type` — jamais une
 *  re-résolution par libellé. Une somme, une mention et un `{text}` ne désignent aucune entité ;
 *  `pick`/`wildcard` restent un texte composite (pas de `t:'choice'` multi-catégorie ici). */
const trappingRefRow = (ref: TrappingRef, cat: Catalogue): CodexRow => {
  const show = trappingRefLabel(ref, cat);
  if ('type' in ref)
    switch (ref.type) {
      case 'creature':
        return idRefRow('creatures', ref.id, undefined, show, cat);
      case 'vehicle':
        return { t: 'ref', category: 'vehicles', id: ref.id, label: libelleDe('vehicles', ref.id, cat), show };
      case 'engin':
        return idRefRow('siegeEngines', ref.id, undefined, show, cat);
    }
  if ('id' in ref) return idRefRow('trappings', ref.id, undefined, show, cat);
  // PASTILLE NUE, jamais de la prose : une somme, une mention ou un `{text}` est un NOM (« Grand hôtel particulier avec
  // jardins » y ferait lier « Grand »), et `pick`/`wildcard` sont des libellés composites. Aucune
  // entité du Codex n'est désignée — donc pas de `t:'ref'` non plus, et aucun porteur : le libellé
  // rendu n'est même pas toujours le champ (`trappingRefLabel` le DÉCORE du compte `ref.count` —
  // « Pamphlétaire (3) »). Même boîte que ses voisines de section.
  return { t: 'chip', label: show };
};
/** Les lignes des dotations `items` : les possessions, puis les mentions de premier niveau sous un sous-titre par nature
 *  (`mentionsParNature`). */
export const trappingRefRows = (items: TrappingRef[] | null | undefined, cat: Catalogue): CodexRow[] => [
  ...(items ?? []).filter((r) => !estMention(r)).map((ref) => trappingRefRow(ref, cat)),
  ...mentionsParNature((items ?? []).filter(estMention)).flatMap(({ titre, mentions }) => [{ t: 'sub', label: titre } as CodexRow, ...mentions.map((ref) => trappingRefRow(ref, cat))]),
];
/** Les possessions requises d'un Niveau, un « 1 parmi » par choix. DPG 20 l.25 */
export const possessionsRequisesDe = ({ possessionsRequises = [] }: Pick<NiveauDeCarriere, 'possessionsRequises'>): TrappingRef[] =>
  possessionsRequises.map(([id, ...autres]): TrappingRef => (autres.length ? { pick: 1, of: [id, ...autres].map((x) => ({ id: x })) } : { id }));
/** Section de pastilles de Possessions (skip si vide) — équivalent `chips` pour les `TrappingRef[]` STRUCTURÉES. */
export const trappingChips = (title: string, items: TrappingRef[] | null | undefined, cat: Catalogue): CodexSection | null =>
  items && items.length ? { title, layout: 'chips', rows: trappingRefRows(items, cat) } : null;

/** Compose des sections en écartant les vides/null. */
export const sections = (...xs: (CodexSection | null | undefined | false)[]): CodexSection[] =>
  xs.filter((s): s is CodexSection => !!s && s.rows.length > 0);

/** Ce qu'une section dit de l'une de ses parties : le nom qui la sous-titre (vide, sans sous-titre), et ses rangées. */
export interface Rubrique { readonly label: string; readonly de: readonly (CodexSection | null)[] }
/** Une section aux rubriques nommées ; une rubrique sans rangée se tait. */
export const sectionARubriques = (title: string, rubriques: readonly Rubrique[]): CodexSection => ({
  title, layout: 'list',
  rows: rubriques.flatMap(({ label, de }): CodexRow[] => {
    const rows = sections(...de).flatMap((s) => s.rows);
    return rows.length && label ? [{ t: 'sub', label }, ...rows] : rows;
  }),
});

/** Sections INVERSES d'une entité (« Créatures ayant ce trait », « Carrières par rang », « Talents le
 *  conférant »…) dérivées de la brique relationnelle id-based (`relations.ts`). Chaque groupe = une
 *  section de chips cross-réf cliquables ; le détail (rang/facultatif/Bénédiction) = badge non cliquable.
 *  Vide si l'entité n'est référencée nulle part. À SPREAD dans `sections(...)`. */
export const reverseSections = (category: string, id: string | readonly string[] | undefined, bibliotheque: BibliothequeDuCodex, cat: Catalogue): CodexSection[] =>
  id == null ? [] : reverseGroups(category, id, bibliotheque, cat).map((g) => ({
    title: g.title,
    ...(g.note === undefined ? {} : { note: g.note }),
    inverse: g.category,
    layout: 'chips' as const,
    rows: g.referrers.map((r) => ({ t: 'ref', category: r.category, id: r.id, label: r.label, show: r.label, badge: r.detail } as CodexRow)),
  }));

/**
 * Libellé FR d'une VALEUR d'un champ ÉNUMÉRÉ, lu SUR SON NŒUD (`enumNomme`, #1694) : les noms des
 * valeurs vivent à la déclaration du champ — le Codex les LIT, il n'en tient plus la table.
 */
export const valeurFR = (fichier: string, champ: string, valeur: string): string =>
  libelleDeValeur(noeudDuChamp(fichier, champ), valeur);

/** Le Test d'Exposition d'une température (`weather.json › temperatures[]`), lu par sa fiche et par la météo marine ;
 *  `null` sans Test. MDG 63 l.43-65 ; EDOC 052 l.43 ; Lustria 83 l.40 */
export const testDeTemperature = (t: EntreeDuDataset<'weatherTemperatures'>, cat: Catalogue): string | null =>
  t.difficulty && t.exposure
    ? tr(t.aLOuverture ? 'codex.fiche.testALOuverture' : 'codex.fiche.testToutesLesH', { testEveryHours: String(t.testEveryHours), v: libelleDeDifficulte(t.difficulty, coeurDeLaPartie(cat)), exposure: libelleDeValeur(temperatureSchema.shape.exposure, t.exposure) })
    : null;

/** Fiche d'un Trait, projetée par DEUX catégories (`traits` et le filtre `psychologie`). */
export const traitItem = (t: EntreeDuDataset<'traits'>, bibliotheque: BibliothequeDuCodex, cat: Catalogue): FicheDeSpec => {
  const cap = t.capabilities;
  const chasse = t.disciplineDeChasse;
  return depuisEnveloppe(t, {
    sub: traitArgSkeleton(t),
    meta: facts(
      cap?.psychType ? fact(tr('codex.fiche.psychologie'), refLabelAuCatalogue('psychologies', { id: cap.psychType }, undefined, cat)) : null,
      cap?.psychIndice != null ? fact(tr('codex.fiche.indice'), cap.psychIndice) : null,
      chasse ? fact(tr('codex.fiche.difficulte'), libelleDeDifficulte(chasse.difficulty, coeurDeLaPartie(cat))) : null,
      // DSLF 126 l.61 ; DSLF 127 l.43
      chasse ? fact(tr('codex.fiche.aideALaChasse'), tr('codex.fiche.aideALaChasse.texte')) : null,
    ),
    sections: () => sections(
      chips(tr('codex.fiche.competence'), (chasse?.specialisations ?? []).map((spec) => idRefRow('skills', 'dressage', spec, undefined, cat))),
      chips(tr('codex.fiche.manoeuvresConferees'), (t.grantsManeuvers ?? []).map((r) => idRefRow('maneuvers', r.id, undefined, undefined, cat))),
      chips(tr('codex.fiche.especes'), (t.species ?? []).map((id) => idRefRow('especes', id, undefined, undefined, cat))),
      chips(tr('codex.fiche.traitConfere'), t.confereTrait ? [idRefRow('traits', t.confereTrait.id, undefined, undefined, cat)] : []),
      passiveSection(t.passive, undefined, cat), passiveSection(t.aura && [{ op: 'aura', ...t.aura }], tr('codex.fiche.aura'), cat), effectsSection(t.effects, ETATS_DU_CODEX, undefined, cat),
      ...reverseSections('traits', t.id, bibliotheque, cat), // Créatures ayant ce trait · Mutations le conférant
    ),
  }, cat);
};

/** Spec d'une catégorie : projection `build` (exécutée paresseusement, re-exécutable) ; son identité
 *  est sa clé dans `CODEX_SPECS`. */
export interface CodexCategorySpec {
  /** Clé de catalogue du libellé, résolue à la lecture (`makeCategory`). */
  label: MsgKey;
  /** Clé de catalogue de ce qu'est une de ses entrées, quand son libellé en dit le pluriel. */
  genre?: MsgKey;
  group: CodexGroup;
  /** Sous-groupe FR : les catégories d'un même `cluster` se replient sous UN dépliable dans la barre
   *  de catégories (anti-avalanche des groupes touffus Effets/Tables). Absent = pastille à plat. Clé de catalogue. */
  cluster?: MsgKey;
  /** Réf de source de la table (« LDB 18 ») — hors du libellé, cf. `CodexCategory.sourceRef`. */
  sourceRef?: string;
  /** `livre` : la liste du Compendium garde l'ordre imprimé de ses entrées, celui d'une table au dé ou d'une échelle
   *  (critiques, paliers, mois) ; absent, elle les range dans l'ordre alphabétique de leur libellé, celui de son rail de
   *  lettres (`entreesListees`). */
  ordre?: 'livre';
  /** `libelleDe` : le libellé de la catégorie de cette clé. */
  build: (bibliotheque: BibliothequeDuCodex, cat: Catalogue, libelleDe: (cle: string) => string) => FicheDeSpec[];
}

/** Un Test en clair : ce qu'il teste, puis sa Difficulté. */
export const epreuveDite = (sujet: SujetDuJet, difficulty: Difficulty, cat: Catalogue): string =>
  [testSkillLabelAuCatalogue(sujet, cat), libelleDeDifficulte(difficulty, coeurDeLaPartie(cat))].join(' ');

/** Sections Codex d'un coup aux gens d'un véhicule, titrées `titre` (`sectionsDuCoupA`). */
export const sectionsDuCoup = (titre: string, coup: ShipCrewHit, cat: Catalogue) => sectionsDuCoupA(titre, crewTargetLabel(coup.crewTarget, cat), coup, cat);

/** Sections Codex d'un coup, titrées `titre` : la `cible` qu'il touche, son Test, puis ses conséquences. */
export function sectionsDuCoupA(titre: string, cible: string, coup: { test?: FlowTestNode; ops?: GameOp[] }, cat: Catalogue) {
  const jet: FlowTest | undefined = coup.test?.test;
  // lecture déclarée : la fiche décrit le Test tel que la donnée l'authore
  const difficulte = jet?.difficulty;
  const sujet = jet && (testSkillLabelAuCatalogue(jet, cat) ?? '');
  const rows: CodexRow[] = [
    { t: 'kv', k: tr('codex.fiche.jet'), v: jet ? `${sujet}${difficulte ? ` ${libelleDeDifficulte(difficulte, coeurDeLaPartie(cat))}` : ''}` : tr('codex.fiche.automatiqueAucunTest') },
    { t: 'kv', k: tr('codex.fiche.cible'), v: cible },
  ];
  return [
    { title: titre, layout: 'list' as const, rows },
    passiveSection(coup.ops, tr('codex.fiche.consequenceCertaine'), cat),
    coup.test ? passiveSection(spellOps(coup.test.echec, 'target'), tr('codex.fiche.consequenceEchecDuTest'), cat) : null,
  ];
}


function crewTargetLabel(cible: CrewTarget, cat: Catalogue): string {
  if ('poste' in cible) {
    const { familles, horsService } = cible.poste;
    const poste = familles ? tr('codex.crewTarget.poste', { familles: familles.map((f) => libelleDeValeur(familleDEnginSchema, f)).join(', ') }) : tr('codex.crewTarget.pieceSansFamille');
    return horsService ? tr('codex.crewTarget.horsService', { poste }) : poste;
  }
  if ('role' in cible) return refLabelAuCatalogue('crewRoles', cible.role, undefined, cat);
  if ('occupants' in cible) {
    const occupants = tr(`codex.crewTarget.occupants.${cible.occupants}`);
    return cible.bord ? tr('codex.crewTarget.aBord', { occupants, bord: cible.bord }) : occupants;
  }
  return cible.stations.map((id) => refLabelAuCatalogue('stations', { id }, undefined, cat)).join(' · ');
}

// ── LOT 1 #422 : famille NAVALE (MDG 54-58/59-70/78-81) — Ports, Progression, Navigation, Périls, Météo,
//    Construction navale. Ports & sous-tableaux de construction restent des CATÉGORIES-tableau (une
//    fiche par entité, patron `criticalsTete`) ; Navigation/Périls/Météo sont des FICHES DE RÈGLE
//    UNIQUES (dataset-objet, MÊME patron que `waterExposure`, #157 suite) — chaque config imbriquée
//    (Salissures, Orientation, Détroits, Tourbillons…) devient une section plutôt qu'une entité isolée. ──

/** Libellé FR d'une entrée de `production`/`surplus`/`demande` d'un Port (`naval-ports.json`) ou d'un Lieu relevé
 *  (`locations.json`), et sa précision, indice ou nature : le
 *  catalogue `cargoes.json` porte tout le vocabulaire de la colonne. Une MARCHANDISE ouvre un lien
 *  cross-réf vers sa fiche ; un MARQUEUR (`echangeable: false`, MDG 81 l.15) n'a pas de fiche — il
 *  s'annonce en texte simple, avec son qualificatif `hint` lu EN DONNÉE (« plaque tournante » /
 *  « rien à échanger »), jamais un suffixe codé ici ni un texte par id. */
export function cargoRow(id: string, qty: number | string | undefined, cat: Catalogue): CodexRow {
  const entry = garanti(entreeDe('cargoes', id, cat), id, 'marchandise');
  const { label } = entry;
  const nom = !isEchangeable(entry) && entry.hint ? `${label} (${entry.hint})` : label;
  const show = qty != null ? `${nom} (${qty})` : nom;
  // Repli : une cargaison NON échangeable n'a pas de fiche à ouvrir — pastille NUE, jamais un
  // paragraphe de prose au milieu des pastilles voisines (même classe que les Possessions).
  return entry && isEchangeable(entry) ? { t: 'ref', category: 'cargoes', id: entry.id, label, show } : { t: 'chip', label: show };
}

/** Fait signé (« +10 % », « −20 », « 0 ») — évite de dupliquer le ternaire de signe à chaque site. */
export const signedFact = (label: string, v: number | undefined, suffix = ''): CodexFact | null =>
  v == null ? null : fact(label, `${avecSigne(v)}${suffix}`);

/** La fiche d'une table tirée dont chaque rangée désigne une entrée de `category` à sa fourchette, au dé que porte `porteurDuDe`. */
export function ficheDeTableDeRefs(
  t: EntreeDuDataset<'talentsAleatoires' | 'carrieresAleatoires' | 'especesAleatoires' | 'cargaisonsAleatoires' | 'mutationNature' | 'imparfaites' | 'tablesDeSites'>,
  porteurDuDe: PorteurDeDe, category: string, cat: Catalogue,
) {
  return depuisEnveloppe(t, {
    sub: tr('codex.fiche.plages', { length: t.entries.length, die: formatDice(porteurDuDe.die) }),
    sections: () => sections({
      title: tr('codex.fiche.tirages'), layout: 'list',
      rows: t.entries.map((r) => {
        const label = refLabelAuCatalogue(category, { id: r.id }, undefined, cat);
        return { t: 'ref', category, id: r.id, label, show: label, badge: bandeAuDe(deDeLaTableTiree(porteurDuDe), r.min, r.max) } as CodexRow;
      }),
    }),
  }, cat);
}

/** Ce qu'on répare sur une coque, en route et au chantier (`reparationsDeCoqueSchema`) : le Test, le temps, et ce que
 *  chaque geste use, coûte ou rend. EER 014 l.115 ; DPG 28 l.25 ; EDOC 047 l.42-46 */
export function sectionDesReparations(reparations: EntreeDuDataset<'tablesDeCoque'>['reparations'], cat: Catalogue): CodexSection | undefined {
  if (!reparations) return undefined;
  const { critique, fortune, chantier, remorquage } = reparations;
  const dit = (r: NonNullable<typeof fortune> | NonNullable<typeof critique> | typeof chantier, suite: string) =>
    [testSkillLabelAuCatalogue(r, cat), 'difficulty' in r && r.difficulty && libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat)), tr('codex.reparations.minutes', { n: r.minutes }), suite].filter(Boolean).join(' · ');
  return {
    title: tr('codex.reparations.titre'), layout: 'list',
    rows: [
      ...(critique ? [{ t: 'kv', k: tr('codex.reparations.critique'), v: dit(critique, tr('codex.reparations.use', { objet: refLabelAuCatalogue('trappings', critique.materiel, undefined, cat) })) } as CodexRow] : []),
      ...(fortune ? [{ t: 'kv', k: tr('codex.reparations.fortune'), v: dit(fortune, tr('codex.reparations.rend', { degats: formatDice(fortune.blessures.dice) })) } as CodexRow] : []),
      { t: 'kv', k: tr(chantier.partout ? 'codex.reparations.partout' : 'codex.reparations.chantier'), v: dit(chantier, tr('codex.reparations.permanente', { degats: formatDice(chantier.blessures.dice), valeur: chantier.artisan, tarif: chantier.tarif })) },
      ...(remorquage ? [{ t: 'kv', k: tr('codex.reparations.remorquage'), v: tr('codex.reparations.betes', remorquage) } as CodexRow] : []),
    ],
  };
}
