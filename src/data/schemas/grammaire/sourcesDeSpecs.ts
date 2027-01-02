/**
 * SOURCES DE SPÉCIALISATIONS (#1897, #1463) — la DÉCLARATION UNIQUE de chaque `specsSource` : l'UNIVERS
 * qu'elle admet (validité d'une `spec`), le POOL qu'elle propose (choix joueur, ⊆ univers), chacun
 * une CLÉ D'ESPACE (`grammaire/cle-d-espace.ts`), dont les filtres sont les paramètres `espace` des defs
 * qui portent la donnée, et le LIBELLÉ d'un de ses ids. Lecteurs : `IDS_PAR_ESPACE` (`_ids.generated.ts`,
 * `scripts/gen-espaces.mts`), `SPEC_SOURCES` (`src/data/index.ts`), `lectureDeLEspace`
 * (`grammaire/collection-cle.ts`).
 *
 * FEUILLE : n'importe d'exécution que des feuilles (`cle-d-espace.ts`, `sousListes.ts`).
 */
import type { SpecsSource } from './valeurs/sources.ts';
import { cleDesSpecs, cleFiltree, lireCleDEspace, vocabulaireDuFichier } from './cle-d-espace.ts';
import { CIBLE_D_APPARTENANCE } from './sousListes.ts';
import type { NomDeVocabulaire } from './vocabulaires.ts';

/** D'où vient le LIBELLÉ d'un id de la source : les `champs` de son élément dans l'univers (le premier
 *  non vide), ou la table d'un VOCABULAIRE du moteur (`grammaire/vocabulaires.ts`). */
export type LibelleDeSource = { readonly champs: readonly string[] } | { readonly vocabulaire: NomDeVocabulaire };

/** Une source dont l'univers est un espace du catalogue. */
export interface SourceDeCatalogue {
  /** Espace des ids ADMIS comme spécialisation. */
  readonly univers: string;
  /** Espace des ids PROPOSÉS à un choix joueur (absent = l'univers). */
  readonly pool?: string;
  /** Espace des ids que le pool ne propose pas (⊆ univers), admis comme spécialisation (absent = aucun). HEPG 38 l.11 */
  readonly sauf?: string;
  /** La Compétence dont la source tire la liste `specs[]`, pool compris : une entrée `pool: false` n'est pas proposée. */
  readonly competence?: string;
  readonly libelle: LibelleDeSource;
}

/** Une source dont la spécialisation désigne un lieu de la carte du monde de la partie (une route ou une région) : sans
 *  univers au catalogue, la spécialisation se pose en jeu, à la naissance de l'objet (`ContexteDeNaissanceDObjet`,
 *  `engine/items/naissance.ts`), et se nomme par le nommeur de lieu (`engine/nomDeLieu.ts`). */
export interface SourceDeLieux {
  readonly lieuxDeLaCarte: true;
}

export type SourceDeSpecs = SourceDeCatalogue | SourceDeLieux;

/** Le libellé d'un élément de collection lu à son champ `label` : celui d'une source qui le déclare, d'une
 *  entrée `specs[]` inline (`specEntryLabel`, `src/data/index.ts`) et d'une clé de libellés sans champs
 *  (`lectureDeLEspace`, `grammaire/collection-cle.ts`). */
export const LIBELLE_AU_LABEL = { champs: ['label'] } as const satisfies LibelleDeSource;

/** La source qui tire sa liste de la Compétence `id`. */
const sourceDeCompetence = <I extends string>(id: I) => ({ univers: cleDesSpecs('skills.json', id), competence: id, libelle: LIBELLE_AU_LABEL });

/** Corps à corps : `LDB 09 l.160` ; Projectiles : `LDB 09 l.426` ; Focalisation : `LDB 09 l.252` ;
 *  Corruption : `LDB 85 l.85`, `LDB 19 l.33-56` ; Venin : `LDB 85 l.423`, `LDB 12 l.143-151` ;
 *  Cibles psy : `LDB 21 l.19`, `l.75` ; Groupes d'appartenance (`CIBLE_D_APPARTENANCE`) : `LDB 10 l.1047`, #3045 ; Potions : `VDM 75 l.255` ; Remèdes : `CRB 097 l.37`, `CRB 039 l.211-215` ;
 *  Poisons : `ZI 47 l.113` ; Métiers : `LDB 69 l.5-30`, `LDB 08 l.1154`, `LDB 10 l.739`, `LDB 11 l.130` ; Arts : `LDB 10 l.68` ; Savoirs : `LDB 10 l.1057` ; Créatures visées : `ADE II 21 l.118-133` ; Créatures à dépecer : `ZI 46 l.66-120` ; Astres : `ADE II 21 l.167` ; Sorts : `VDM 74 l.5` ;
 *  Vices : `ADE II 08 l.156` ;
 *  Runes : `DPG 33 l.41`, `DPG 34 l.5-15`, `l.77` ;
 *  Métaux et gemmes : `DPG 34 l.289` ;
 *  Terrains d'élection : `LDB 10 l.117`, `CRB 115 l.292` ;
 *  Carrières : `LDB 10 l.568` ;
 *  Lieux de la carte : `EDOC 053 l.35`, `l.37`, `MDG 80 l.27`. */
export const SOURCES_DE_SPECS = {
  weaponGroupsMelee: { univers: 'weaponGroups.json?combat=melee', libelle: LIBELLE_AU_LABEL },
  weaponGroupsRanged: { univers: 'weaponGroups.json?combat=distance', libelle: LIBELLE_AU_LABEL },
  winds: { univers: 'domains.json', pool: 'domains.json?ventDeMagie', sauf: 'domains.json?plafondDeFocalisation', libelle: { champs: ['ventDeMagie', 'label'] } },
  cultBlessings: { univers: 'gods.json', pool: 'gods.json?blessings', libelle: LIBELLE_AU_LABEL },
  cultMiracles: { univers: 'gods.json', pool: 'gods.json?miracles|prieresAuChoix', libelle: LIBELLE_AU_LABEL },
  cultChaos: { univers: 'gods.json', pool: 'gods.json?chaosSpells|arcanesDuChaos', libelle: LIBELLE_AU_LABEL },
  seaShanties: { univers: 'sea-shanties.json', libelle: LIBELLE_AU_LABEL },
  careers: { univers: 'careers.json', libelle: LIBELLE_AU_LABEL },
  ciblesPsy: { univers: 'groups.json', libelle: LIBELLE_AU_LABEL },
  vices: { univers: 'groups.json?vice', libelle: LIBELLE_AU_LABEL },
  diseases: { univers: 'maladies.json', libelle: LIBELLE_AU_LABEL },
  sizes: { univers: 'sizes.json#cranCRB', libelle: { vocabulaire: 'tailles' } },
  mutations: { univers: 'mutations.json', libelle: LIBELLE_AU_LABEL },
  breathTypes: { univers: 'breath-types.json', libelle: LIBELLE_AU_LABEL },
  damageTypes: { univers: 'damage-types.json', libelle: LIBELLE_AU_LABEL },
  weaponsMelee: { univers: 'trappings.json?categorie=melee', libelle: LIBELLE_AU_LABEL },
  weaponsRanged: { univers: 'trappings.json?categorie=distance', libelle: LIBELLE_AU_LABEL },
  exposureLevels: { univers: 'vocabulaire:expositions', libelle: { vocabulaire: 'expositions' } },
  terrainsDElection: { univers: 'terrains-d-election.json', pool: 'terrains-d-election.json?auChoix', libelle: LIBELLE_AU_LABEL },
  astres: { univers: 'astres.json', libelle: LIBELLE_AU_LABEL },
  runes: { univers: 'qualities.json?rune.dr&!rune.majeure', libelle: LIBELLE_AU_LABEL },
  runesMajeures: { univers: 'qualities.json?rune.dr&rune.majeure', libelle: LIBELLE_AU_LABEL },
  groupesDAppartenance: { univers: cleFiltree('groups.json', CIBLE_D_APPARTENANCE), libelle: LIBELLE_AU_LABEL },
  metauxEtGemmes: { univers: 'vocabulaire:metauxEtGemmes', libelle: { vocabulaire: 'metauxEtGemmes' } },
  arts: sourceDeCompetence('art'),
  savoirs: sourceDeCompetence('savoir'),
  arcaneDomains: { univers: 'domains.json', pool: 'domains.json?arcane', libelle: LIBELLE_AU_LABEL },
  sorts: { univers: 'spells.json?cn', libelle: LIBELLE_AU_LABEL },
  potions: { univers: 'trappings.json?difficulteDesIngredients', libelle: LIBELLE_AU_LABEL },
  remedes: { univers: 'symptoms.json', pool: 'regles.json#[remedes-du-commerce].groupesDeSymptomes[].symptomes', libelle: LIBELLE_AU_LABEL },
  poisons: { univers: 'trappings.json', libelle: LIBELLE_AU_LABEL },
  metiers: sourceDeCompetence('metier'),
  lieuxDeLaCarte: { lieuxDeLaCarte: true },
  creaturesVisees: { univers: cleFiltree('groups.json', CIBLE_D_APPARTENANCE), libelle: LIBELLE_AU_LABEL },
  creatures: { univers: 'creatures.json', pool: 'creatures.json?harvest', libelle: LIBELLE_AU_LABEL },
  difficulties: { univers: 'vocabulaire:difficulties', libelle: { vocabulaire: 'difficulties' } },
} as const satisfies Record<SpecsSource, SourceDeSpecs>;

/** Les sources dont l'univers est un espace du catalogue. */
export type SourceAuCatalogue = { [K in SpecsSource]: (typeof SOURCES_DE_SPECS)[K] extends SourceDeCatalogue ? K : never }[SpecsSource];

/** La source `src` a-t-elle son univers au catalogue ? */
export const sourceAuCatalogue = (src: SpecsSource): src is SourceAuCatalogue => 'univers' in SOURCES_DE_SPECS[src];

/** La Compétence dont la source `src` tire la liste, `undefined` sous une autre source. */
export const competenceDeLaSource = (src: SpecsSource) => {
  const source = SOURCES_DE_SPECS[src];
  return 'competence' in source ? source.competence : undefined;
};

/** La valeur `src` d'un champ `specsSource` est-elle une source qui désigne un lieu de la carte du monde
 *  (`SourceDeLieux`) ? */
export const sourceDeLieux = (src: unknown): boolean =>
  typeof src === 'string' && Object.prototype.hasOwnProperty.call(SOURCES_DE_SPECS, src) && 'lieuxDeLaCarte' in SOURCES_DE_SPECS[src as SpecsSource];

/** La spécialisation d'une carte de la région de son porteur, que l'entrée en jeu change en cette région (`poserLesBiensDuHeros`).
 *  ADE I 40 l.98 */
export const REGION_DU_PORTEUR = 'regionDuPorteur';

/** Les sources au catalogue et leur déclaration. */
export const SOURCES_AU_CATALOGUE: readonly (readonly [SourceAuCatalogue, SourceDeCatalogue])[] = (Object.keys(SOURCES_DE_SPECS) as SpecsSource[])
  .filter(sourceAuCatalogue)
  .map((nom) => [nom, SOURCES_DE_SPECS[nom]]);

/** L'univers de la source `src` est-il la collection de RACINE d'un document (ni niche, ni vocabulaire), où
 *  une valeur se résout en ENTRÉE (`SPEC_SOURCES[src].entree`, `src/data/index.ts`) ? Une source de lieux n'a aucun
 *  univers au catalogue. */
export function resoutEnEntree(src: SpecsSource): boolean {
  if (!sourceAuCatalogue(src)) return false;
  const { fichier, niche } = lireCleDEspace(SOURCES_DE_SPECS[src].univers);
  return niche === undefined && vocabulaireDuFichier(fichier) === undefined;
}
