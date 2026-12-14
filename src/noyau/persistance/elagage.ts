/**
 * ÉLAGAGE d'un document PERSISTÉ (#1463 LD.1, #2995) — sauvegarde, roster, export de héros, règles maison du
 * stockage : ce qui nomme une règle optionnelle, un État, la Cible d'un Trait psychologique ou une entrée de dataset
 * (`CHAMPS_A_ENTREE`) hors du catalogue de la partie qui le reprend (`cat`, MyEdO/game#5081) est retiré, le reste se
 * charge, et les ids retirés sont rendus pour être NOMMÉS au joueur. Le document n'est jamais jeté pour une
 * dérive du registre ; seul un changement de FORMAT le jette (`hote/sauvegardes.ts`, `hote/roster.ts`).
 *
 * SEUL juge de ce qui se refuse : `refusDesSurcharges` (`engine/policy`) pour les surcharges, `etatsPortesInconnus`
 * (`engine/conditions`) pour les États portés, `ciblesPsyInconnues` (`engine/psychology`) pour les Cibles de Traits
 * psychologiques. Aucun chargeur n'en garde de copie.
 */
import { elanLu } from '../../engine/elan';
import { refusDesSurcharges, type RuleValue } from '../../engine/policy';
import { etatsPortesInconnus } from '../../engine/conditions';
import { ciblesPsyInconnues, sansCiblesPsyInconnues } from '../../engine/psychology';
import type { Combatant, ConditionInstance } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type CleDeListe } from '../../data/schemas/catalogue/catalogue';
import { DATASET_DE_L_ESPACE } from '../../data/schemas/_cles-de-dataset.generated';
import { TYPES } from '../../data/schemas/grammaire/ref';
import { t } from '../../i18n';
import { lesChaines } from '../../lib/stockage';
import type { Compagnie } from '../etat';
import type { ProfilsDeCompagnie } from '../profilsDeCompagnie';
import type { Livre } from '../../data/schemas/catalogue/composition';

/** Les compagnies persistées `compagnies`, chacune sans le pilotage dont le profil est absent de `profils`, la
 *  configuration du jeu qui ouvre la partie, et les ids de ces profils retirés (`profils`, sans doublon).
 *  MyEdO/game#5214 */
export function sansPilotageInconnu(compagnies: readonly Compagnie[], profils: ProfilsDeCompagnie<Livre>): { compagnies: Compagnie[]; profils: string[] } {
  const connu = (profil: string) => Object.keys(profils).includes(profil);
  return {
    compagnies: compagnies.map(({ pilotage, ...c }) => (pilotage && connu(pilotage.profil) ? { ...c, pilotage } : c)),
    profils: [...new Set(compagnies.flatMap((c) => (c.pilotage && !connu(c.pilotage.profil) ? [c.pilotage.profil] : [])))],
  };
}

/** Les ids retirés d'un document : surcharges de règles refusées, États portés inconnus, Cibles inconnues de Traits
 *  psychologiques retirés, entrées de dataset inconnues par dataset, profils de compagnie inconnus dont le pilotage est
 *  retiré (`sansPilotageInconnu`), chaque liste sans doublon. */
export interface RetraitsDElagage {
  regles: string[];
  etats: string[];
  groupes: string[];
  entrees: Partial<Record<DatasetAEntree, string[]>>;
  profils: string[];
}

/** Les champs du combattant qui portent l'id d'une entrée de dataset, et ce dataset. */
const CHAMPS_A_ENTREE = { planDeCarriere: 'plansDeCarriere', aiDoctrine: 'doctrines', faction: 'factions' } as const satisfies Partial<Record<keyof Combatant, CleDeListe>>;
type ChampAEntree = keyof typeof CHAMPS_A_ENTREE;
type DatasetAEntree = (typeof CHAMPS_A_ENTREE)[ChampAEntree];
const DATASETS_A_ENTREE: readonly DatasetAEntree[] = Object.values(CHAMPS_A_ENTREE);

/** Un combattant persisté, tel qu'il arrive du stockage : ses États, ses Traits psychologiques et ses ids d'entrée de
 *  dataset sont lus sans être présumés. */
type Porteur = { readonly conditions?: readonly Readonly<ConditionInstance>[] } & Partial<Pick<Combatant, 'advantage' | 'psychTraits' | 'psychState' | 'activeEffects' | ChampAEntree>>;

/** Les champs de `p` dont l'id ne désigne aucune entrée de son dataset au catalogue `cat`. */
const champsInconnus = (p: Porteur, cat: Catalogue): ChampAEntree[] =>
  (Object.keys(CHAMPS_A_ENTREE) as ChampAEntree[]).filter((k) => p[k] !== undefined && !entreeDe(CHAMPS_A_ENTREE[k], p[k], cat));

/** `p` sans ses champs `champs`. */
const sansLesChamps = <P extends Porteur>(p: P, champs: readonly ChampAEntree[]): P =>
  champs.length ? (Object.fromEntries(Object.entries(p).filter(([k]) => !(champs as readonly string[]).includes(k))) as P) : p;

/** La table des ids retirés par dataset, chaque liste sans doublon, les listes vides omises. */
const tableDesEntrees = (listes: readonly (readonly [DatasetAEntree, readonly string[]])[]): RetraitsDElagage['entrees'] =>
  Object.fromEntries(listes.filter(([, ids]) => ids.length).map(([cle, ids]) => [cle, [...new Set(ids)]]));

/** Élague `regles` et `porteurs`, leurs ids jugés sous `cat` et leur élan relu par sa porte (`elanLu`) : rend ce qui se
 *  charge, et les ids élagués (`retraits`). */
export function elaguerLePersiste<P extends Porteur>(entree: { regles?: Readonly<Record<string, unknown>>; porteurs?: readonly P[] }, cat: Catalogue = catalogueDuProcessus()): {
  regles: Record<string, RuleValue>;
  porteurs: P[];
  retraits: RetraitsDElagage;
} {
  const brutes = entree.regles ?? {};
  const reglesRefusees = refusDesSurcharges(brutes).map((r) => r.id);
  const regles = Object.fromEntries(Object.entries(brutes).filter(([id]) => !reglesRefusees.includes(id))) as Record<string, RuleValue>;
  const etats = [...new Set(etatsPortesInconnus(entree.porteurs ?? [], cat))];
  const groupes = [...new Set(ciblesPsyInconnues(entree.porteurs ?? [], cat))];
  const inconnus = (entree.porteurs ?? []).map((p) => champsInconnus(p, cat));
  const entrees = tableDesEntrees(DATASETS_A_ENTREE.map((cle) => [cle, (entree.porteurs ?? []).flatMap((p, i) =>
    inconnus[i].filter((k) => CHAMPS_A_ENTREE[k] === cle).map((k) => (typeof p[k] === 'string' ? p[k] : JSON.stringify(p[k]))))]));
  const porteurs = (entree.porteurs ?? []).map((p, i) =>
    sansLesChamps(sansCiblesPsyInconnues(etatsPortesInconnus([p], cat).length ? { ...p, conditions: (p.conditions ?? []).filter((x) => !etats.includes(x.id)) } : p, cat), inconnus[i]),
  ).map((p) => (p.advantage === undefined ? p : { ...p, advantage: elanLu(p.advantage) }));
  return { regles, porteurs, retraits: { regles: reglesRefusees, etats, groupes, entrees, profils: [] } };
}

/** Les retraits relus de `v`, un témoin venu d'un stockage : chaque liste réduite à ses chaînes ; `null` si `v` n'est
 *  pas un objet. */
export function lireLesRetraits(v: unknown): RetraitsDElagage | null {
  if (v === null || typeof v !== 'object') return null;
  const r = v as Partial<Record<keyof RetraitsDElagage, unknown>>;
  const entrees = (r.entrees !== null && typeof r.entrees === 'object' ? r.entrees : {}) as Partial<Record<DatasetAEntree, unknown>>;
  return {
    regles: lesChaines(r.regles), etats: lesChaines(r.etats), groupes: lesChaines(r.groupes),
    entrees: tableDesEntrees(DATASETS_A_ENTREE.map((cle) => [cle, lesChaines(entrees[cle])])), profils: lesChaines(r.profils),
  };
}

/** L'union de `a` et `b`, sans doublon ; `null` si les deux le sont. */
export function cumulerLesRetraits(a: RetraitsDElagage | null, b: RetraitsDElagage | null): RetraitsDElagage | null {
  if (!a || !b) return a ?? b;
  const union = (x: string[], y: string[]) => [...new Set([...x, ...y])];
  return {
    regles: union(a.regles, b.regles), etats: union(a.etats, b.etats), groupes: union(a.groupes, b.groupes),
    entrees: tableDesEntrees(DATASETS_A_ENTREE.map((cle) => [cle, [...(a.entrees[cle] ?? []), ...(b.entrees[cle] ?? [])]])),
    profils: union(a.profils, b.profils),
  };
}

/** Rien n'a été retiré. */
export const rienDElague = (r: RetraitsDElagage): boolean =>
  r.regles.length === 0 && r.etats.length === 0 && r.groupes.length === 0 && Object.keys(r.entrees).length === 0 && r.profils.length === 0;

/** Le nom au joueur du catalogue `cle`, celui du type d'entité dont l'espace est porté par ce dataset (`TYPES`, `DATASET_DE_L_ESPACE`). */
const nomDuCatalogue = (cle: DatasetAEntree): string =>
  Object.values(TYPES).find((x) => DATASET_DE_L_ESPACE[x.espace]?.cle === cle)?.catalogue ?? cle;

/** Les ids retirés, NOMMÉS pour le message au joueur : « règles optionnelles a, b ; États x ; … ». */
export function nommerLesRetraits(r: RetraitsDElagage): string {
  return [
    ...(r.regles.length ? [t('elagage.regles', { ids: r.regles.join(', ') })] : []),
    ...(r.etats.length ? [t('elagage.etats', { ids: r.etats.join(', ') })] : []),
    ...(r.groupes.length ? [t('elagage.groupes', { ids: r.groupes.join(', ') })] : []),
    ...DATASETS_A_ENTREE.flatMap((cle) => (r.entrees[cle]?.length ? [t('elagage.entrees', { catalogues: nomDuCatalogue(cle), ids: r.entrees[cle].join(', ') })] : [])),
    ...(r.profils.length ? [t('elagage.profils', { ids: r.profils.join(', ') })] : []),
  ].join(' ; ');
}
