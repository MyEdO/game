/**
 * Brique RELATIONNELLE du Codex — SOURCE UNIQUE des références INVERSES (« qui pointe vers cette
 * entité ? ») et de l'index par livre. Construite en inversant les références DÉJÀ STRUCTURÉES de
 * `src/data`, publiées par les métas de leurs champs, et des résultats des résolveurs métier.
 *
 * **100 % id-based → langue-agnostique** : on inverse des `id` STABLES, jamais des libellés. Le
 * `label` porté par un `Referrer` n'est QUE l'affichage (= `CodexItem.label`). Aucune regex, aucune
 * logique branchée sur du texte.
 *
 * Les références inverses, le catalogue par livre et l'auto-liage sont mémoïsés par identité
 * de la bibliothèque auteur et du catalogue effectif. Une nouvelle composition rebâtit ces index.
 *
 * Le registre (`src/noyau/codex/registry.ts`) en tire les SECTIONS inverses, seule émission des renvois d'une fiche ; les refs AVANT restent projetées par
 * le registre (rendu riche : choix « A ou B », Indices d'instance) — ici, c'est la couche d'INVERSION
 * et d'INDEX, pas une seconde copie des refs avant.
 */
import type { z } from 'zod';
import { careersForSpecies } from '../../data/schemas/catalogue/carrieresAleatoires';
import { deDeLaTableTiree, facesDuDe, fourchette } from '../../engine/tables';
import { flowFromEffects, spellEffectOps, type TriggeredEffect } from '../../engine/flowCore';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { DATASET_DE_LA_CATEGORIE, DATASET_DE_L_ESPACE, type CleCodex } from '../../data/schemas/_cles-de-dataset.generated';
import { SCHEMA_DEFS } from '../../data/schemas/_registry.generated';
import { rangee as rangeeDeCorruption } from '../../data/schemas/defs/sante/mutationTables';
import { baseDe, lireCleDEspace, suivreLeChemin } from '../../data/schemas/grammaire/cle-d-espace';
import { ouverts, pasDeDonnee } from '../../data/schemas/grammaire/descente';
import { espaceDe, reperesDuParse, TYPES, type TypeEntite } from '../../data/schemas/grammaire/ref';
import { documentsDe, collectionDuCatalogue, entreeDe, type Catalogue, type CleDeListe, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { libelleDAuteur } from '../../data/schemas/catalogue/libelles';
import { projectionsDuNiveau } from '../../data/schemas/catalogue/porteurs';
import { resoutEnEntree, sourceAuCatalogue, SOURCES_DE_SPECS } from '../../data/schemas/grammaire/sourcesDeSpecs';
import type { SourceRef } from '../../data/schemas/grammaire/valeurs/source';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { auChemin } from '../../lib/objet.mjs';
import { projeterInversesCodex } from './projectionInverse';
import { replier } from '../../lib/ordre.mjs';
import { resolveQualities } from '../../engine/qualities/dispatch';

/** Libellé de la fiche Codex d’un engin, qualifié par son livre. */
export function libelleDUnEnginAuCodex(id: string, cat: Catalogue = catalogueDuProcessus()): string {
  const engin = entreeDe('siegeEngines', id, cat);
  return engin ? libelleDAuteur(engin, cat) : id;
}

/** Un référant (entité QUI pointe vers la cible) — ouvrable au Codex via (category, id). */
export interface Referrer {
  /** Catégorie Codex du référant (clé de `CODEX`) — pour le lien `CodexRef`. */
  category: string;
  /** Identité STABLE du référant (`CodexItem.id`) — clé de dédoublonnage/navigation. */
  id: string;
  /** Libellé d'affichage = `CodexItem.label`. */
  label: string;
  /** Contexte optionnel (« N2 », « facultatif »…) — fusionné en cas de doublon. */
  detail?: string;
}
/** Un groupe de référants de MÊME catégorie (rendu en UNE section inverse). */
export interface ReverseGroup {
  category: string;
  /** Titre FR de la section (display — « Créatures ayant ce trait »…). */
  title: string;
  /** Ce que le titre tait du lien (« par rang »), absent sans lui. */
  note?: string;
  referrers: Referrer[];
}

/** Les documents auteur du Codex, indexés par fichier. */
export type BibliothequeDuCodex = Readonly<Record<string, unknown>>;

export type PaireDuCodex = [bibliotheque: BibliothequeDuCodex, cat: Catalogue];
export type ContexteDuCodex = [] | PaireDuCodex;

export function paireDuCodex(contexte: ContexteDuCodex): PaireDuCodex {
  if (contexte.length) return contexte;
  const cat = catalogueDuProcessus();
  return [documentsDe(cat), cat];
}

/** Une projection par couple d'identités de bibliothèque et de catalogue. */
export function memoDuCodex<T>(
  construire: (bibliotheque: BibliothequeDuCodex, cat: Catalogue) => T,
): (bibliotheque: BibliothequeDuCodex, cat: Catalogue) => T {
  const parBibliotheque = memoParIdentite((bibliotheque: BibliothequeDuCodex) =>
    memoParIdentite((cat: Catalogue) => construire(bibliotheque, cat)));
  return (bibliotheque, cat) => parBibliotheque(bibliotheque)(cat);
}

// ── Construction du graphe inverse ─────────────────────────────────────────────
const rkey = (cat: string, id: string): string => `${cat}:${id}`;
const categorieParDataset = new Map(Object.entries(DATASET_DE_LA_CATEGORIE).map(([categorie, { cle }]) => [cle, categorie]));

function categorieDeLEspace(espace: string): string | undefined {
  const dataset = DATASET_DE_L_ESPACE[espace];
  return dataset && categorieParDataset.get(dataset.cle);
}

const categorieParType = new Map(
  (Object.keys(TYPES) as TypeEntite[]).map((type) => [type, categorieDeLEspace(baseDe(lireCleDEspace(espaceDe(type))))]),
);

type EntreeNommee = { id: string; label: string };

type EntreeDAuteur = EntreeNommee & { source?: SourceRef | null };

function publicationsDAuteur<E extends EntreeNommee = EntreeDAuteur>(
  categorie: CleCodex,
  bibliotheque: BibliothequeDuCodex,
): readonly E[] {
  const { fichier, chemin } = DATASET_DE_LA_CATEGORIE[categorie];
  return (suivreLeChemin(bibliotheque[fichier], chemin) as readonly E[] | undefined) ?? [];
}

/** L'entrée d'auteur `entree` de `categorie` sous sa forme EFFECTIVE dans `cat` (`composer`), elle-même hors de `cat`. */
const effectiveDans = <E extends EntreeNommee>(categorie: string, entree: E, cat: Catalogue): E =>
  (entreeDe(DATASET_DE_LA_CATEGORIE[categorie].cle as CleDeListe, entree.id, cat) as E | undefined) ?? entree;

/** Les publications d'auteur de `categorie` (`publicationsDAuteur`), chacune sous sa forme EFFECTIVE dans `cat`. */
const publicationsEffectives = <E extends EntreeNommee>(categorie: CleCodex, bibliotheque: BibliothequeDuCodex, cat: Catalogue): readonly E[] =>
  publicationsDAuteur<E>(categorie, bibliotheque).map((e) => effectiveDans(categorie, e, cat));

const equipementsAuCatalogue = (cat: Catalogue) => ({
  trappings: collectionDuCatalogue('trappings', cat),
  siegeEngines: collectionDuCatalogue('siegeEngines', cat),
});

const sourcesDesReferences = SCHEMA_DEFS.flatMap(({ file, famille, schema, meta }) => {
  const categorie = categorieDeLEspace(file);
  if (!categorie || famille !== 'entite' || !Object.values(meta ?? {}).some((champ) => champ.inverseCodex)) return [];
  const [entree] = pasDeDonnee(ouverts([schema]), 0) as z.ZodType[];
  return [{ categorie, fichier: file, schema: entree }];
});

/** Les référents de l'entrée `entree` : un par carrière d'un Niveau (`projectionsDuNiveau`), elle-même ailleurs. */
function referantsDe(categorie: string, entree: EntreeNommee, cat: Catalogue): Referrer[] {
  if (categorie === 'careerLevels')
    return projectionsDuNiveau(entree as EntreeDuDataset<'careerLevels'>, cat).flatMap(({ carriere: career, niveau: level }) => {
      const carriere = entreeDe('careers', career.id, cat);
      return carriere ? [{ category: 'careers', id: carriere.id, label: carriere.label, detail: `N${level}` }] : [];
    });
  const label = categorie === 'siegeEngines' ? libelleDUnEnginAuCodex(entree.id, cat) : entree.label;
  return [{ category: categorie, id: entree.id, label }];
}

/** États INFLIGÉS — ops `condition` des effets, et arrivée d'une invocation (Sort = Flow ; Trait/Qualité/Talent/Domaine =
 *  TriggeredEffect[].flow). On réutilise le walker `spellEffectOps` (zéro parsing maison). */
const conditionIdsInFlow = (flow: Flow | undefined): string[] =>
  spellEffectOps(flow).flatMap((o) => (o.op === 'condition' ? [o.id.id] : o.op === 'summon' ? o.etats ?? [] : []));
/** Ceux des options de Surincantation, prix compris. LDB 47 l.17 */
const conditionIdsInSurincantation = (groupes: EntreeDuDataset<'spells'>['surincantation']): string[] =>
  (groupes ?? []).flatMap(({ price: prix, options }) => [
    ...(prix ? conditionIdsInFlow(flowFromEffects([{ type: 'ops', on: 'caster', ops: prix }])) : []),
    ...(options ?? []).flatMap((o) => [...conditionIdsInFlow(o.effects), ...conditionIdsInFlow(o.epreuve?.effects), ...conditionIdsInFlow(o.epreuve?.echec)]),
  ]);
const conditionIdsInEffects = (effects: readonly TriggeredEffect[] | undefined): string[] =>
  (effects ?? []).flatMap((e) => conditionIdsInFlow(e.flow));

/** Graphe des références publiques sous la bibliothèque et le catalogue reçus. */
const graph = memoDuCodex((bibliotheque, cat) => {
  const reverse = new Map<string, Referrer[]>();
  const equipements = equipementsAuCatalogue(cat);
  const vuesDEquipement = new Map<string, readonly EntreeNommee[]>(Object.entries(equipements));
  const inverser = (type: TypeEntite, id: string, by: Referrer, detail?: string): void => inverserVers(categorieParType.get(type), id, by, detail);
  const inverserVers = (categorie: string | undefined, id: string, by: Referrer, detail?: string): void => {
    if (!categorie) return;
    const cle = rkey(categorie, id);
    const referants = reverse.get(cle) ?? [];
    referants.push(detail === undefined ? by : { ...by, detail });
    reverse.set(cle, referants);
  };

  for (const { categorie, fichier, schema } of sourcesDesReferences) {
    const entrees = vuesDEquipement.get(categorie)
      ?? ((bibliotheque[fichier] as readonly EntreeNommee[] | undefined) ?? []).map((e) => effectiveDans(categorie, e, cat));
    const ciblesParEntree = projeterInversesCodex(schema, entrees, cat);
    ciblesParEntree.forEach((cibles, rang) => {
      for (const by of referantsDe(categorie, entrees[rang], cat))
        for (const { type, id, detail } of cibles) inverser(type, id, by, detail);
    });
  }

  for (const niveau of collectionDuCatalogue('careerLevels', cat)) {
    for (const ref of niveau.talents.flatMap((x) => ('of' in x ? x.of : [x]))) {
      if (!('id' in ref)) continue;
      const source = entreeDe('talents', ref.id, cat)?.specsSource;
      if (!source || !resoutEnEntree(source) || !sourceAuCatalogue(source)) continue;
      const categorie = categorieDeLEspace(baseDe(lireCleDEspace(SOURCES_DE_SPECS[source].univers)));
      const nommees = [...(ref.spec ? [ref.spec] : []), ...(Array.isArray(ref.choix) ? ref.choix : [])];
      for (const by of referantsDe('careerLevels', niveau, cat)) for (const id of nommees) inverserVers(categorie, id, by, by.detail);
    }
  }

  for (const s of collectionDuCatalogue('species', cat)) {
    const by = { category: 'especes', id: s.id, label: s.label };
    for (const c of careersForSpecies(s, false, cat)) inverser('career', c.id, by);
  }

  for (const [category, objets] of Object.entries(equipements)) {
    for (const t of objets) {
      const [by] = referantsDe(category, t, cat);
      for (const q of resolveQualities({ qualities: t.qualities, subType: t.subType?.id }, cat)) inverser('quality', q.id, by);
    }
  }

  const talents = publicationsEffectives<EntreeDuDataset<'talents'>>('talents', bibliotheque, cat);
  for (const t of talents) {
    const by = { category: 'talents', id: t.id, label: t.label };
    for (const op of t.passive ?? []) if (op.op === 'charMod') inverser('characteristic', op.characteristic, by);
    for (const id of conditionIdsInSurincantation(t.surincantation?.groupes)) inverser('etat', id, by);
  }

  for (const s of collectionDuCatalogue('spells', cat)) {
    const by = { category: 'spells', id: s.id, label: s.label };
    for (const id of [...conditionIdsInFlow(s.effects), ...conditionIdsInSurincantation(s.surincantation)]) inverser('etat', id, by);
  }
  type EntreeAvecEffets = EntreeNommee & { effects?: readonly TriggeredEffect[] };
  const sourcesDeffets = {
    traits: publicationsEffectives<EntreeAvecEffets>('traits', bibliotheque, cat),
    qualities: publicationsEffectives<EntreeAvecEffets>('qualities', bibliotheque, cat),
    talents,
    domains: publicationsEffectives<EntreeAvecEffets>('domains', bibliotheque, cat),
  };
  for (const [category, entrees] of Object.entries(sourcesDeffets)) {
    for (const e of entrees) {
      const by = { category, id: e.id, label: e.label };
      for (const id of conditionIdsInEffects(e.effects)) inverser('etat', id, by);
    }
  }

  for (const t of publicationsDAuteur<EntreeDuDataset<'mutationTables'>>('mutationTables', bibliotheque)) {
    const by = { category: 'mutationTables', id: t.id, label: t.label };
    const faces = facesDuDe(deDeLaTableTiree(t));
    for (const r of t.entries) {
      for (const repere of jugerSousCatalogue(cat, () => reperesDuParse(rangeeDeCorruption, r))) {
        const id = auChemin(r, repere.path);
        if (repere.type === 'mutation' && typeof id === 'string') inverser(repere.type, id, by, fourchette(r.min, r.max, faces));
      }
    }
  }

  return reverse;
});

// ── Titres éditoriaux des sections, par catégorie de cible puis de référant, et ce qu'ils taisent du lien ─────
type TitreInverse = string | { titre: string; note: string };
const TITRES_INVERSES: Readonly<Record<string, Readonly<Record<string, TitreInverse>>>> = {
  careers: { especes: 'Races y accédant' },
  classes: { careers: 'Carrières de la classe' },
  skills: { careers: { titre: 'Carrières', note: 'par rang' }, talents: 'Talents le conférant' },
  talents: { careers: { titre: 'Carrières', note: 'par rang' }, talents: 'Talents le conférant', traits: 'Traits le conférant', mutations: 'Mutations le conférant', qualities: 'Qualités le conférant' },
  characteristics: { careers: { titre: 'Carrières', note: 'avancée' }, skills: 'Compétences liées', talents: { titre: 'Talents', note: 'bonus de départ' } },
  trappings: { careers: { titre: 'Carrières', note: 'par rang' }, creatures: 'Créatures la possédant', trappings: 'Armes qui la tirent', siegeEngines: 'Armes qui la tirent', classes: 'Possession de classe' },
  traits: { creatures: 'Créatures ayant ce trait', mutations: 'Mutations conférant ce trait' },
  spells: { creatures: 'Créatures la lançant', gods: { titre: 'Cultes', note: 'Bénédictions / Miracles' } },
  qualities: { trappings: 'Équipements ayant cette qualité', siegeEngines: 'Équipements ayant cette qualité' },
  artefacts: { qualities: 'Capacités magiques qu’il peut recevoir' },
  astres: { qualities: 'Qualités qui en dépendent' },
  weaponGroups: { trappings: 'Objets du groupe', siegeEngines: 'Objets du groupe' },
  maneuvers: { traits: 'Traits l’accordant' },
  domains: { spells: 'Sorts du domaine', petitsProdiges: 'Petits prodiges du domaine' },
  etats: {
    spells: 'Sorts l’infligeant', traits: 'Traits l’infligeant', qualities: 'Qualités d’arme l’infligeant',
    talents: 'Talents l’infligeant', domains: 'Domaines l’infligeant',
  },
  mutations: { mutationTables: 'Tables de Corruption la tirant' },
  locations: { locations: 'Sous-lieux' },
  merchants: { lieuxServices: 'Établissements qui l’ouvrent' },
};

const GENERIC_PLURAL: Record<string, string> = {
  especes: 'Races', especesCrb: 'Races du livre de base 5e', careers: 'Carrières', classes: 'Classes', skills: 'Compétences', talents: 'Talents',
  trappings: 'Équipements', siegeEngines: 'Engins de siège', qualities: 'Qualités', creatures: 'Créatures', traits: 'Traits',
  mutations: 'Mutations', spells: 'Sorts', domains: 'Domaines', gods: 'Cultes', maneuvers: 'Manœuvres',
  optionsDeCreation: 'Options de création', weaponGroups: 'Groupes d’objet', artefacts: 'Genres d’artefact', astres: 'Astres', petitsProdiges: 'Petits prodiges', characteristics: 'Caractéristiques', etats: 'États',
};
const reverseTitle = (targetCat: string, refCat: string): { titre: string; note?: string } => {
  const titre = TITRES_INVERSES[targetCat]?.[refCat] ?? GENERIC_PLURAL[refCat] ?? refCat;
  return typeof titre === 'string' ? { titre } : titre;
};

/** Ordre stable des catégories (référants d'une fiche ET contenu d'un livre) — les plus parlantes
 *  d'abord ; une catégorie hors liste est repoussée en fin (via `orderOf`). */
const REF_CAT_ORDER = ['especes', 'classes', 'careers', 'characteristics', 'skills', 'talents', 'creatures', 'mutations', 'mutationTables', 'trappings', 'siegeEngines', 'qualities', 'weaponGroups', 'spells', 'domains', 'gods', 'traits', 'maneuvers', 'etats', 'maladies', 'stars', 'locations'];
const orderOf = (cat: string): number => (REF_CAT_ORDER.indexOf(cat) + 1) || 99;

/**
 * Références INVERSES d'une entité (category, id), ou des entités `id` réunies — GROUPÉES par catégorie de référant, dédupliquées
 * (un même référant à plusieurs rangs fusionne ses détails), triées (ordre stable puis alpha).
 * Vide si l'entité n'est référencée nulle part. Source unique des sections « inverses » du Codex.
 */
export function reverseGroups(
  category: string,
  id: string | readonly string[],
  ...contexte: ContexteDuCodex
): ReverseGroup[] {
  const g = graph(...paireDuCodex(contexte));
  const raw = (typeof id === 'string' ? [id] : id).flatMap((x) => g.get(rkey(category, x)) ?? []);
  if (!raw.length) return [];
  const byCat = new Map<string, Map<string, Referrer>>(); // refCat → (id → référant fusionné)
  for (const r of raw) {
    const m = byCat.get(r.category) ?? new Map<string, Referrer>();
    const prev = m.get(r.id);
    if (prev) {
      // Fusion des détails distincts (« N1 » + « N2 » → « N1, N2 »).
      const details = new Set([...(prev.detail ? prev.detail.split(', ') : []), ...(r.detail ? [r.detail] : [])]);
      prev.detail = details.size ? [...details].join(', ') : undefined;
    } else m.set(r.id, { ...r });
    byCat.set(r.category, m);
  }
  const groups: ReverseGroup[] = [];
  for (const refCategory of [...byCat.keys()].sort((a, b) => orderOf(a) - orderOf(b))) {
    const referrers = [...byCat.get(refCategory)!.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    const { titre, note } = reverseTitle(category, refCategory);
    groups.push({ category: refCategory, title: titre, ...(note === undefined ? {} : { note }), referrers });
  }
  return groups;
}

// ── Index par LIVRE + index de libellés (auto-liage) ────────────────────────────────────────────
/** Une entité cataloguée : sa catégorie Codex, son identité STABLE, son libellé, son livre source. */
interface CatalogEntry { category: string; id: string; label: string; book?: string; }

const CATEGORIES_DU_CATALOGUE = [
  'especes', 'careers', 'classes', 'skills', 'talents', 'trappings', 'siegeEngines', 'qualities', 'etats',
  'maneuvers', 'domains', 'spells', 'creatures', 'traits', 'mutations', 'stars', 'locations', 'characteristics',
  'gods', 'maladies',
] as const satisfies readonly CleCodex[];

/** Liste plate partagée par le contenu des livres et l'auto-liage. */
const catalog = memoDuCodex<CatalogEntry[]>((bibliotheque, cat) => {
  const { trappings, siegeEngines } = equipementsAuCatalogue(cat);
  return CATEGORIES_DU_CATALOGUE.flatMap((category): CatalogEntry[] => {
    switch (category) {
      case 'maladies':
        return publicationsDAuteur(category, bibliotheque).map(({ id, label }) => ({ category, id, label }));
      case 'siegeEngines':
        return siegeEngines.map(({ id, source }) => ({
          category, id, label: libelleDUnEnginAuCodex(id, cat), book: source?.book,
        }));
      default: {
        const entrees = category === 'trappings' ? trappings : publicationsDAuteur(category, bibliotheque);
        return entrees.map(({ id, label, source }) => ({ category, id, label, book: source?.book }));
      }
    }
  });
});

/** Contenu d'un livre, GROUPÉ par catégorie (« par type ») — pour la fiche Livre. Les entités portent
 *  leur livre dans `source.book` = l'`id` STABLE du livre (jamais un libellé) ; on matche par cet id
 *  (relation id-pure, i18n-safe). Trié par catégorie (`orderOf`) puis alpha. */
export function bookContents(
  bookId: string | undefined,
  ...contexte: ContexteDuCodex
): { category: string; entries: { id: string; label: string }[] }[] {
  if (!bookId) return [];
  const byCat = new Map<string, { id: string; label: string }[]>();
  for (const e of catalog(...paireDuCodex(contexte))) {
    if (e.book !== bookId) continue;
    const arr = byCat.get(e.category) ?? [];
    arr.push({ id: e.id, label: e.label });
    byCat.set(e.category, arr);
  }
  return [...byCat.entries()]
    .map(([category, entries]) => ({ category, entries: entries.sort((a, b) => a.label.localeCompare(b.label, 'fr')) }))
    .sort((a, b) => orderOf(a.category) - orderOf(b.category));
}

/**
 * Index d'auto-liage (LOCALE-SCOPED) : libellé replié (`replier`) → (category, label)
 * de l'entité à lier. Construit depuis les libellés de la LOCALE active (ici FR) → 100 %
 * langue-agnostique de principe (dérivé des données, jamais une chaîne FR en dur). Les libellés
 * ambigus (même texte pour 2 entités) et trop courts (< 4) sont ÉCARTÉS pour ne pas sur-lier.
 * Mémoïsé par bibliothèque et catalogue.
 */
const labelIndexCached = memoDuCodex<Map<string, { category: string; label: string }>>((bibliotheque, cat) => {
  const seen = new Map<string, { category: string; label: string } | null>();
  for (const e of catalog(bibliotheque, cat)) {
    const key = replier(e.label);
    if (key.length < 4) continue;
    seen.set(key, seen.has(key) ? null : { category: e.category, label: e.label }); // collision → null (ambigu)
  }
  return new Map([...seen.entries()].filter((x): x is [string, { category: string; label: string }] => x[1] != null));
});
export function labelIndex(
  ...contexte: ContexteDuCodex
): Map<string, { category: string; label: string }> {
  return labelIndexCached(...paireDuCodex(contexte));
}

/** Catégories dont le VOCABULAIRE apparaît en prose (règles) → auto-liées dans les descriptions.
 *  On EXCLUT les noms propres (créatures/sorts/objets/lieux…) : ils bloatent le matcher et sur-lient. */
const LINKABLE_CATS = new Set(['characteristics', 'skills', 'talents', 'etats', 'maneuvers', 'traits', 'qualities', 'domains']);

/** ── HOMONYMES du vocabulaire auto-liable (même libellé NU, catégories DIFFÉRENTES) ──
 *  Collisions RÉELLES du catalogue (relevées 2026-07-13, `replier` sur libellé entier), classées
 *  par NATURE — c'est elle qui DÉCIDE la résolution d'un match NU (sans contexte de fiche) :
 *
 *   A. MÊME concept, deux REPRÉSENTATIONS (un match nu tombe TOUJOURS juste — on LIE, priorité à la
 *      représentation canonique via `PRIORITY_CAT_ORDER`, cf. `SAME_CONCEPT_GROUPS`) :
 *      · talents⇄traits : un Talent joueur miroité en Trait de créature — `Béni`, `Frénésie`,
 *        `Haine`, `Résistance à la Magie`, `Vision nocturne` → on lie le TALENT (règle joueur).
 *      · maneuvers⇄traits : une attaque de créature = Trait passif + Manœuvre jouable — `Morsure`,
 *        `Attaque caudale`, `Cornes`, `Tentacules`, `Langue préhensile`, `Étreinte glaciale`,
 *        `Regard pétrifiant`, `Vomissement`, `Hurlement fantomatique`, `Hurlement de la Bête
 *        indomptable`, `Frisson paralysant` → on lie le TRAIT (forme descriptive citée en prose).
 *
 *   B. Concepts GENUINEMENT DIFFÉRENTS partageant un nom (un match nu n'est JAMAIS tranchable → on NE
 *      LIE PAS ; comportement sûr — la forme PRÉFIXÉE cible chaque sens sans ambiguïté, cf.
 *      `prefixedForms`) :
 *      · characteristics⇄traits : `Corruption` — la JAUGE d'âme (LDB 182) ≠ le Trait de créature.
 *        Nu → aucun lien ; « Points de Corruption » → la jauge.
 *      · skills⇄talents : `Résistance` — la Compétence ≠ le Talent. Nu → aucun lien ;
 *        « Compétence Résistance »/« Talent Résistance » tranche.
 *      · traits⇄qualities : `Infecté`, `Magique`, `Rapide`, `Taille` — Qualité d'arme ≠ Trait de
 *        créature. Nu → aucun lien.
 *
 *  `selfCategory` (catégorie de la fiche affichante) tranche AVANT cette politique (cf. `resolveLink`). */
const PRIORITY_CAT_ORDER = ['talents', 'traits', 'maneuvers'];
/** Groupes d'homonymes de NATURE A (cf. la table ci-dessus) : un match NU dont TOUTES les catégories
 *  candidates tiennent dans un même groupe est résolu par `PRIORITY_CAT_ORDER` (représentation
 *  canonique). Toute autre collision (nature B, ou débordant un groupe) reste NON liée (sûr). */
const SAME_CONCEPT_GROUPS: ReadonlySet<string>[] = [new Set(['talents', 'traits']), new Set(['maneuvers', 'traits'])];

/** Préfixe de catégorie au SINGULIER, pour les formes préfixées toujours non ambiguës (« Trait Vol »,
 *  « Sort Vol »). Dérivé du libellé PLURIEL déjà déclaré (`GENERIC_PLURAL`) — jamais une table en
 *  dur nouvelle : « Compétences » → « Compétence ». */
const catPrefix = (cat: string): string => { const p = GENERIC_PLURAL[cat] ?? cat; return p.endsWith('s') ? p.slice(0, -1) : p; };

/** Formes PRÉFIXÉES non ambiguës d'une entité liable — clés d'index toujours mono-catégorie :
 *  « Trait X »/« Sort X »/« Compétence X » (préfixe de catégorie au singulier), et pour les
 *  CARACTÉRISTIQUES la forme de JAUGE « Points de X »/« Point de X » : le labelItem naturel d'une
 *  jauge est « Points de … » (LDB 182 « Points de Corruption », caractéristique `corruption` —
 *  jamais « Caractéristique … »). Ces formes tranchent les homonymes de concepts distincts (nature B
 *  ci-dessus) sans ambiguïté. */
const prefixedForms = (cat: string, label: string): string[] =>
  cat === 'characteristics' ? [`Points de ${label}`, `Point de ${label}`] : [`${catPrefix(cat)} ${label}`];

interface LinkCandidate { category: string; id: string; label: string; }

/** Racines de surface (CASSE ORIGINALE conservée — c'est elle qui doit matcher le texte) qui
 *  alimentent le matcher : le libellé lui-même + sa forme préfixée par catégorie, dédupliquées,
 *  plus longues d'abord (« Magie des Arcanes » avant « Magie », « Talent Résistance » avant
 *  « Résistance »). */
const linkRootsCached = memoDuCodex<string[]>((bibliotheque, cat) => {
  const roots = new Set<string>();
  for (const e of catalog(bibliotheque, cat)) {
    if (!LINKABLE_CATS.has(e.category) || e.label.length < 4) continue;
    roots.add(e.label);
    for (const form of prefixedForms(e.category, e.label)) roots.add(form);
  }
  return [...roots].sort((a, b) => b.length - a.length);
});

/** Index d'auto-liage LINKABLE (LOCALE-SCOPED), MULTI-VALUÉ — à la différence de `labelIndex`
 *  (général, une collision = écartée), un même libellé peut résoudre PLUSIEURS entités (homonymes
 *  RÉELS, cf. `PRIORITY_CAT_ORDER`) : on ne jette plus, la désambiguïsation se fait à la RÉSOLUTION
 *  (`resolveLink`). Clés : libellé + formes préfixées par catégorie (le pluriel FR régulier est géré
 *  au MATCH par le pattern `linkRe` — chaque mot y accepte un « s » — et ramené au singulier à la
 *  résolution, cf. `lookupCandidates` ; l'index reste keyé au SINGULIER, pas de clés absurdes).
 *  Mémoïsé par bibliothèque et catalogue. */
const linkCandidatesCached = memoDuCodex<Map<string, LinkCandidate[]>>((bibliotheque, cat) => {
  const idx = new Map<string, LinkCandidate[]>();
  const add = (key: string, c: LinkCandidate): void => {
    if (key.length < 4) return;
    const arr = idx.get(key);
    if (arr) { if (!arr.some((x) => x.category === c.category && x.id === c.id)) arr.push(c); }
    else idx.set(key, [c]);
  };
  for (const e of catalog(bibliotheque, cat)) {
    if (!LINKABLE_CATS.has(e.category)) continue;
    const c: LinkCandidate = { category: e.category, id: e.id, label: e.label };
    add(replier(e.label), c);
    for (const form of prefixedForms(e.category, e.label)) add(replier(form), c);
  }
  return idx;
});

/** Candidats d'un fragment matché : lookup direct, puis repli PLURIEL en retirant un « s » final par
 *  mot — le pattern `linkRe` tolère le pluriel FR régulier par mot ; l'index reste keyé au SINGULIER,
 *  la résolution y ramène (« Attaques caudales » → « attaque caudale »). */
const lookupCandidates = (rawText: string, idx: ReadonlyMap<string, LinkCandidate[]>): LinkCandidate[] | undefined => {
  const key = replier(rawText);
  const direct = idx.get(key);
  if (direct?.length) return direct;
  const singular = key.split(/\s+/).map((w) => (w.endsWith('s') ? w.slice(0, -1) : w)).join(' ');
  return singular !== key ? idx.get(singular) : undefined;
};

/** Résout un fragment de texte matché (déjà littéral, casse d'origine) vers SON entité : 1 seul
 *  candidat → direct ; HOMONYME → la catégorie de la fiche affichante (`selfCategory`) tranche EN
 *  PREMIER (dans une desc de trait, « Vol » → le trait) ; sans contexte, seuls les homonymes de
 *  NATURE A (même concept, deux représentations — `SAME_CONCEPT_GROUPS`) sont liés (représentation
 *  canonique via `PRIORITY_CAT_ORDER`) ; toute autre collision reste NON liée (comportement sûr). */
const resolveLink = (
  rawText: string,
  index: ReadonlyMap<string, LinkCandidate[]>,
  selfCategory: string | undefined,
): LinkCandidate | undefined => {
  const candidates = lookupCandidates(rawText, index);
  if (!candidates?.length) return undefined;
  if (candidates.length === 1) return candidates[0];
  if (selfCategory) {
    const own = candidates.find((c) => c.category === selfCategory);
    if (own) return own;
  }
  const cats = new Set(candidates.map((c) => c.category));
  const group = SAME_CONCEPT_GROUPS.find((g) => [...cats].every((c) => g.has(c)));
  if (!group) return undefined; // concepts genuinement différents (nature B) → pas de lien nu
  for (const cat of PRIORITY_CAT_ORDER) {
    const hit = candidates.find((c) => c.category === cat);
    if (hit) return hit;
  }
  return undefined;
};

/** Un fragment de prose tokenisé : texte brut, OU une mention d'entité à lier (category+id+label) —
 *  `spec` porte la spécialisation LIBRE absorbée entre parenthèses (« Art (Écriture)» → spec
 *  `Écriture`) ; `text` garde le libellé et sa parenthèse verbatim. */
export type LinkToken = string | { category: string; id: string; label: string; spec?: string; text: string };
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Regex des racines auto-liables : chaque MOT de la racine accepte un
 *  « s » optionnel (pluriel FR régulier par mot ; le singulier est reformé au lookup, cf.
 *  `lookupCandidates`), plus longues d'abord, bornée aux frontières
 *  de mot Unicode (gère accents/apostrophes français). SENSIBLE À LA CASSE (pas de flag `i`) : la
 *  convention typographique des livres CAPITALISE les termes de jeu (« un test d'Art ») — la casse
 *  discrimine le terme de règle du mot commun (« une œuvre d'art » ne doit pas lier « Art »). Le
 *  lookup (`linkCandidatesCached`) reste normalisé côté index ; seule la CAPTURE dans le texte
 *  respecte la casse (et le pluriel réel) de la source. */
const linkRe = memoDuCodex<RegExp | undefined>((bibliotheque, cat) => {
  const racines = linkRootsCached(bibliotheque, cat);
  if (racines.length === 0) return undefined;
  const patterns = racines.map((root) => root.split(' ').map((w) => `${escapeRe(w)}s?`).join('\\s+'));
  return new RegExp(`(?<![\\p{L}\\p{N}])(${patterns.join('|')})(?![\\p{L}\\p{N}])`, 'gu');
});

/** Parenthèse de spécialisation absorbée immédiatement APRÈS un libellé matché (« Art (Écriture) »)
 *  → une seule mention, avec un contenu libre. */
const SPEC_TAIL = /^\s*\(([^()]{1,60})\)/;

/**
 * Tokenise une prose en texte brut et mentions d'entité à lier. Les libellés de la locale active
 * déterminent le vocabulaire liant. Écarte les liens vers SOI et les libellés
 * inconnus/courts — la fiche affichante s'écarte par sa catégorie et son id STABLE (`selfCategory`, `selfId`), jamais par son libellé.
 * `selfCategory` (catégorie de la fiche affichante) tranche les homonymes en priorité — cf.
 * `resolveLink`/`PRIORITY_CAT_ORDER`. Seul le vocabulaire de RÈGLES est lié.
 */
export function tokenizeLinks(
  text: string,
  selfCategory: string | undefined = undefined,
  selfId: string | undefined = undefined,
  ...contexte: ContexteDuCodex
): LinkToken[] {
  const paire = paireDuCodex(contexte);
  const re = linkRe(...paire);
  if (!re) return text ? [text] : [];
  const index = linkCandidatesCached(...paire);
  re.lastIndex = 0;
  const out: LinkToken[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const hit = resolveLink(m[1], index, selfCategory);
    if (!hit || (hit.id === selfId && hit.category === selfCategory)) continue; // inconnu / auto-référence → laissé en texte
    if (m.index > last) out.push(text.slice(last, m.index));
    let end = m.index + m[1].length;
    let display = m[1];
    let spec: string | undefined;
    const tail = SPEC_TAIL.exec(text.slice(end));
    if (tail) { spec = tail[1]; display += tail[0]; end += tail[0].length; }
    out.push({ category: hit.category, id: hit.id, label: hit.label, spec, text: display });
    last = end;
    re.lastIndex = end;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
