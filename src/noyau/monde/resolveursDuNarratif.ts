// Résolveurs de la couche de campagne (#767) sur un narratif passé en ARGUMENT (#2817). Frontière RÉFÉRENCE
// vs NARRATIF (doctrine `user-doctrine-campagne-json-portable-frontiere-reference-narratif`) : le narratif
// d'un paquet de campagne (`state.campaignNarratif`, posé par `chargerLeProjet` ; ou celui du projet ÉDITÉ) est
// lu ICI par id STABLE, jamais copié dans `src/data` global. Les résolveurs d'indice/preset/document
// n'existent QUE dans la couche ; seul `objetDuNarratif` chaîne campagne-d'abord puis catalogue reçu
// (`trappingDesObjetsPuisDuCatalogue`). Aucune lecture du store : l'appelant passe son narratif.
import { memoByRef } from './sceneMemo';
import type { EntityAppearance } from '../../engine/authoringAppearance';
import { nomDuCorps } from '../../engine/nom';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import type { Ambition, DocumentNarratif, Indice, NarratifBlock, PresetPnj, ProfilDePreset } from '../../data/schemas/defs-scenes/narratif';
import { REGISTRES_NARRATIFS, type CleDeRegistreNarratif } from '../../data/schemas/defs-scenes/registres-narratifs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { trappingDesObjetsPuisDuCatalogue } from '../../data/schemas/catalogue/objets';
import { trappingsInstanciables } from '../../data/schemas/catalogue/trappingsInstanciables';
import { dansLaSousListe } from '../../data/schemas/grammaire/lectures-d-ids';
import { INSTANCIABLE_PAR_ID } from '../../data/schemas/grammaire/sousListes';
import { memoParIdentiteEtDeps } from '../../lib/memoParIdentite';

type CreatureData = EntreeDuDataset<'creatures'>;

/** Le narratif résolu : celui de la partie (`campaignNarratif`, `null` hors campagne) ou celui du projet édité. */
type Narratif = NarratifBlock | null | undefined;

/** Un index par id pour CHAQUE registre du narratif (`REGISTRES_NARRATIFS`). */
type TablesDuNarratif = { [K in CleDeRegistreNarratif]: Map<string, NarratifBlock[K][number]> };

const tablesDe = (n: NarratifBlock | null): TablesDuNarratif =>
  Object.fromEntries(
    REGISTRES_NARRATIFS.map((r) => [r.cle, new Map(((n?.[r.cle] ?? []) as readonly { id: string }[]).map((e) => [e.id, e]))]),
  ) as unknown as TablesDuNarratif;

const TABLES_VIDES = tablesDe(null);
// Mémoïsées par IDENTITÉ du narratif : un narratif est remplacé, jamais muté (chargement, édition).
const tablesDuNarratifConnu = memoByRef<NarratifBlock, TablesDuNarratif>(tablesDe);

const tablesDuNarratif = (n: Narratif): TablesDuNarratif => (n ? tablesDuNarratifConnu(n) : TABLES_VIDES);

/** Résout un preset de PNJ par son id. */
export type ResolveurDePreset = (id: string) => PresetPnj | undefined;

/** Le résolveur de preset d'un narratif donné : celui de la partie, ou celui du projet ÉDITÉ. */
export const presetDuNarratif = (n: Narratif): ResolveurDePreset => (id) => tablesDuNarratif(n).presetsPnj.get(id);

/** Le résolveur d'indice/rumeur d'un narratif donné. */
export const indiceDuNarratif = (n: Narratif) => (id: string): Indice | undefined => tablesDuNarratif(n).indices.get(id);

/** Le résolveur de document remis au joueur (#679) d'un narratif donné. */
export const documentDuNarratif = (n: Narratif) => (id: string): DocumentNarratif | undefined => tablesDuNarratif(n).documents.get(id);

const memoDesAmbitions = memoParIdentiteEtDeps<readonly EntreeDuDataset<'sortesDAmbition'>[], ReadonlyMap<string, Ambition>>();

/** Les Ambitions d'une partie, par leur id : celles du narratif `n`, puis les `exemples` de chaque sorte du catalogue `cat`,
 *  à leur sorte. Lecture UNIQUE des Ambitions d'une partie. MyEdO/game#7019 ; MyEdO/game#7492 */
export function ambitionsDeLaPartie(n: Narratif, cat: Catalogue): ReadonlyMap<string, Ambition> {
  const sortes = collectionDuCatalogue('sortesDAmbition', cat);
  return memoDesAmbitions(sortes, [n], () => new Map([
    ...tablesDuNarratif(n).ambitions,
    ...sortes.flatMap(({ id, exemples = [] }) => exemples.map((e) => [e.id, { ...e, sorte: { id } }] as const)),
  ]));
}

const memoDuResolveurDObjets = memoParIdentiteEtDeps<TablesDuNarratif['objets'], TrappingResolver>();

/** #767 ; #2817 */
export function objetDuNarratif(n: Narratif, cat?: Catalogue): TrappingResolver {
  const objets = tablesDuNarratif(n).objets;
  const lire = cat ?? catalogueDuProcessus;
  return memoDuResolveurDObjets(objets, [lire], () => (id) => trappingDesObjetsPuisDuCatalogue(objets, id, lire));
}

/** Les objets qu'une fiche d'auteur peut matérialiser pendant l'édition ou sa validation. #4257 */
export function objetInstanciableDuNarratif(narratif: Narratif, cat?: Catalogue): TrappingResolver {
  const resoudre = objetDuNarratif(narratif, cat);
  return (id) => {
    const objet = resoudre(id);
    return objet && dansLaSousListe(INSTANCIABLE_PAR_ID, objet) ? objet : undefined;
  };
}

/** #4257 */
export function objetsInstanciablesDuProjet(narratif: NarratifBlock, cat: Catalogue = catalogueDuProcessus()) {
  return [...trappingsInstanciables(cat), ...narratif.objets.filter((objet) => dansLaSousListe(INSTANCIABLE_PAR_ID, objet))];
}

/** Le NOM d'un preset : celui de son profil, sinon celui de sa créature de base, comme `mergeCreatureProfile`
 *  le pose ; `undefined` sans l'un ni l'autre. */
export function nomDePreset(p: PresetPnj, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const base = entreeDe('creatures', p.base?.id, cat);
  return p.profil?.label ?? (base && nomDuCorps(base));
}

/**
 * Fusion PURE base+surcharges d'un preset de PNJ (#671) — sémantique de surcharge AU NIVEAU CHAMP :
 * un champ présent dans `profil` REMPLACE celui de `base` ; `char` est fusionné caractéristique par
 * caractéristique (les caracs non-mentionnées gardent la base) ; les tableaux structurés
 * (`traits`/`skills`/`talents`/`spells`/`optionals`/`trappings`) sont REMPLACÉS EN BLOC dès que
 * `profil` en fournit un (pas de fusion par-élément — un profil qui liste des traits redéfinit la
 * liste).
 */
export function mergeCreatureProfile(base: CreatureData, profil?: ProfilDePreset): CreatureData {
  if (!profil) return base;
  const { char, ...rest } = profil;
  return {
    ...base,
    individu: undefined,
    label: nomDuCorps(base),
    ...rest, // surcharge au niveau champ (tableaux remplacés en bloc si présents)
    id: base.id,
    char: char ? { ...base.char, ...char } : base.char, // char fusionné par caractéristique
  };
}

/** Résout un preset de PNJ nommé en une `CreatureData` prête à spawner + son apparence embarquée.
 *  `base` présente → créature du catalogue surchargée (`mergeCreatureProfile`) ; sinon `profil` sert de
 *  profil ad hoc complet, sous l'identité du preset (son id ne collisionne avec aucune créature,
 *  `narratifSchema`). `undefined` si le preset est inconnu OU si sa `base` est introuvable
 *  (fail-doux : `narratifSchema` a déjà rejeté un projet à base invalide au parse). */
export function resolvePresetCreature(
  presetId: string, presetDe: ResolveurDePreset, cat: Catalogue = catalogueDuProcessus(),
): { creature: CreatureData; apparence?: EntityAppearance } | undefined {
  const preset = presetDe(presetId);
  if (!preset) return undefined;
  if (preset.base) {
    const base = entreeDe('creatures', preset.base.id, cat);
    if (!base) return undefined;
    return { creature: mergeCreatureProfile(base, preset.profil), apparence: preset.appearance };
  }
  return { creature: { ...preset.profil, id: preset.id } as CreatureData, apparence: preset.appearance };
}
