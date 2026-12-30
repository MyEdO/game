/**
 * ÉLAGAGE d'un document PERSISTÉ (#1463 LD.1, #2995) — sauvegarde, roster, export de héros, règles maison du
 * stockage : ce qui nomme une règle optionnelle, un État, la Cible d'un Trait psychologique ou une entrée de dataset
 * (`CHAMPS_A_ENTREE`, `LISTES_A_ENTREE`) hors du catalogue de la partie qui le reprend (`cat`, MyEdO/game#5081) est retiré, le reste se
 * charge, et les ids retirés sont rendus pour être NOMMÉS au joueur. Le document n'est jamais jeté pour une
 * dérive du registre ; seul un changement de FORMAT le jette (`hote/sauvegardes.ts`, `hote/roster.ts`).
 *
 * SEUL juge de ce qui se refuse : `refusDesSurcharges` (`engine/policy`) pour les surcharges, `etatsPortesInconnus`
 * (`engine/conditions`) pour les États portés, `ciblesPsyInconnues` (`engine/psych/ciblesAcquises`) pour les Cibles de Traits
 * psychologiques. Aucun chargeur n'en garde de copie.
 */
import { elanLu } from '../../engine/elan';
import { refusDesSurcharges, type RuleValue } from '../../engine/policy';
import { etatsPortesInconnus } from '../../engine/conditions';
import { ciblesPsyInconnues, sansCiblesPsyInconnues } from '../../engine/psych/ciblesAcquises';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant, ConditionInstance, ItemInstance, QualityInstance, Weapon } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type CleDeListe } from '../../data/schemas/catalogue/catalogue';
import { DATASET_DE_L_ESPACE } from '../../data/schemas/_cles-de-dataset.generated';
import { TYPES } from '../../data/schemas/grammaire/ref';
import { t } from '../../i18n';
import { Introuvable } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { lesChaines } from '../../lib/stockage';
import type { Compagnie, EtatDeJeu } from '../etat';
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

/** Ce que `memoire` garde de son journal : chaque entrée que `rediger`, la phrase qu'en affiche l'hôte, écrit sans chercher une donnée absente
 *  (`Introuvable`), son repère avec elle, et les ids que citaient les autres. MyEdO/game#3065 */
export function sansEntreeIllisible<M extends Pick<EtatDeJeu, 'journal' | 'reperesDuJournal'>>(memoire: M, rediger: (e: EntreeDuJournal) => unknown): { memoire: M; cites: string[] } {
  const cites: string[] = [];
  const lisible = memoire.journal.map((e) => {
    try {
      rediger(e);
      return true;
    } catch (erreur) {
      if (!(erreur instanceof Introuvable)) throw erreur;
      cites.push(erreur.id);
      return false;
    }
  });
  if (!cites.length) return { memoire, cites };
  return { memoire: { ...memoire, journal: memoire.journal.filter((_, i) => lisible[i]), reperesDuJournal: memoire.reperesDuJournal.filter((_, i) => lisible[i]) }, cites: [...new Set(cites)] };
}

/** Les ids retirés d'un document : surcharges de règles refusées, États portés inconnus, Cibles inconnues de Traits
 *  psychologiques retirés, entrées de dataset inconnues par dataset, profils de compagnie inconnus dont le pilotage est
 *  retiré (`sansPilotageInconnu`), ids que citaient les entrées du journal retirées (`sansEntreeIllisible`), absents s'il n'y en a
 *  pas ; chaque liste sans doublon. */
export interface RetraitsDElagage {
  regles: string[];
  etats: string[];
  groupes: string[];
  entrees: Partial<Record<DatasetAEntree, string[]>>;
  profils: string[];
  journal?: string[];
}

/** Les champs du combattant qui portent l'id d'une entrée de dataset, et ce dataset. */
const CHAMPS_A_ENTREE = { planDeCarriere: 'plansDeCarriere', aiDoctrine: 'doctrines', faction: 'factions' } as const satisfies Partial<Record<keyof Combatant, CleDeListe>>;
type ChampAEntree = keyof typeof CHAMPS_A_ENTREE;

/** Les listes du combattant dont chaque rang nomme une entrée de dataset, ce dataset, et le champ du rang qui porte l'id (absent : le rang est l'id). MyEdO/game#3065 */
const LISTES_A_ENTREE = {
  skills: { cle: 'skills', id: 'id' }, talents: { cle: 'talents', id: 'talentId' }, spells: { cle: 'spells' }, traits: { cle: 'traits', id: 'id' }, liveTraits: { cle: 'traits', id: 'id' },
  mutations: { cle: 'mutations', id: 'id' }, diseases: { cle: 'maladies', id: 'id' }, psychTraits: { cle: 'psychologies', id: 'type' }, psychState: { cle: 'psychologies', id: 'type' },
} as const satisfies Partial<Record<keyof Combatant, { cle: CleDeListe; id?: string }>>;
type ListeAEntree = keyof typeof LISTES_A_ENTREE;
const LISTES = Object.keys(LISTES_A_ENTREE) as ListeAEntree[];

/** Les listes d'objets du combattant dont chaque objet porte des Qualités. */
const PORTEURS_DE_QUALITES = ['weapons', 'items'] as const satisfies readonly (keyof Combatant)[];
type ListeDObjets = (typeof PORTEURS_DE_QUALITES)[number];

type DatasetAEntree = (typeof CHAMPS_A_ENTREE)[ChampAEntree] | (typeof LISTES_A_ENTREE)[ListeAEntree]['cle'] | 'qualities';
const DATASETS_A_ENTREE: readonly DatasetAEntree[] = [...new Set<DatasetAEntree>([...Object.values(CHAMPS_A_ENTREE), ...LISTES.map((l) => LISTES_A_ENTREE[l].cle), 'qualities'])];

/** Un combattant persisté, tel qu'il arrive du stockage : ses États, ses Traits psychologiques et ses ids d'entrée de
 *  dataset sont lus sans être présumés. */
type Porteur = { readonly conditions?: readonly Readonly<ConditionInstance>[] } & Partial<Pick<Combatant, 'advantage' | 'activeEffects' | ChampAEntree | ListeAEntree | ListeDObjets>>;

/** Les champs de `p` dont l'id ne désigne aucune entrée de son dataset au catalogue `cat`. */
const champsInconnus = (p: Porteur, cat: Catalogue): ChampAEntree[] =>
  (Object.keys(CHAMPS_A_ENTREE) as ChampAEntree[]).filter((k) => p[k] !== undefined && !entreeDe(CHAMPS_A_ENTREE[k], p[k], cat));

/** `p` sans ses champs `champs`. */
const sansLesChamps = <P extends Porteur>(p: P, champs: readonly ChampAEntree[]): P =>
  champs.length ? (Object.fromEntries(Object.entries(p).filter(([k]) => !(champs as readonly string[]).includes(k))) as P) : p;

/** L'id que le rang `x` de la liste `liste` nomme, tel qu'il est écrit. */
const idDuRang = (liste: ListeAEntree, x: unknown): unknown => {
  const d = LISTES_A_ENTREE[liste];
  return 'id' in d ? (x as Record<string, unknown> | null)?.[d.id] : x;
};
/** Les rangs d'une liste persistée, aucun si elle n'en est pas une. */
const rangsDe = <T>(liste: readonly T[] | undefined): readonly T[] => (Array.isArray(liste) ? liste : []);
/** Le rang `x` nomme une entrée du catalogue `cat`, ou n'en nomme aucune. */
const rangConnu = (liste: ListeAEntree, x: unknown, cat: Catalogue): boolean => {
  const id = idDuRang(liste, x);
  return typeof id !== 'string' || entreeDe(LISTES_A_ENTREE[liste].cle, id, cat) !== undefined;
};
/** Les listes de `p` dont un rang au moins ne désigne aucune entrée au catalogue `cat`, et les ids de ces rangs. */
const rangsInconnus = (p: Porteur, cat: Catalogue): { liste: ListeAEntree; ids: string[] }[] => LISTES.flatMap((liste) => {
  const ids = rangsDe<unknown>(p[liste]).filter((x) => !rangConnu(liste, x, cat)).map((x) => String(idDuRang(liste, x)));
  return ids.length ? [{ liste, ids }] : [];
});
/** `p` sans les rangs inconnus de ses listes `inconnus`. */
const sansLesRangs = <P extends Porteur>(p: P, inconnus: readonly { liste: ListeAEntree }[], cat: Catalogue): P => (inconnus.length
  ? { ...p, ...Object.fromEntries(inconnus.map(({ liste }) => [liste, (p[liste] as readonly unknown[]).filter((x) => rangConnu(liste, x, cat))])) } : p);

/** Une des listes de Qualités d'un objet, sans celles que `cat` ignore. */
const qualitesConnues = (qualites: readonly QualityInstance[] | undefined, cat: Catalogue): QualityInstance[] => rangsDe(qualites).filter((q) => entreeDe('qualities', q.id, cat));
/** Les Qualités des objets de `p` hors du catalogue `cat`. */
const qualitesInconnues = (p: Porteur, cat: Catalogue): string[] => PORTEURS_DE_QUALITES.flatMap((liste) =>
  rangsDe<Weapon | ItemInstance>(p[liste]).flatMap((o) => [...rangsDe(o.qualities), ...('atoutsPayants' in o ? rangsDe(o.atoutsPayants) : [])]).map((q) => q.id).filter((id) => !entreeDe('qualities', id, cat)));
/** `p`, ses objets sans les Qualités hors du catalogue `cat`. */
const sansQualitesInconnues = <P extends Porteur>(p: P, cat: Catalogue): P => (qualitesInconnues(p, cat).length
  ? { ...p, ...tableTotale(PORTEURS_DE_QUALITES.filter((liste) => p[liste]), (liste) => rangsDe<Weapon | ItemInstance>(p[liste]).map((o) => ({
    ...o, qualities: qualitesConnues(o.qualities, cat), ...('atoutsPayants' in o ? { atoutsPayants: qualitesConnues(o.atoutsPayants, cat) } : {}),
  }))) } : p);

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
  const rangs = (entree.porteurs ?? []).map((p) => rangsInconnus(p, cat));
  const entrees = tableDesEntrees(DATASETS_A_ENTREE.map((cle) => [cle, (entree.porteurs ?? []).flatMap((p, i) => [
    ...inconnus[i].filter((k) => CHAMPS_A_ENTREE[k] === cle).map((k) => (typeof p[k] === 'string' ? p[k] : JSON.stringify(p[k]))),
    ...rangs[i].filter(({ liste }) => LISTES_A_ENTREE[liste].cle === cle).flatMap(({ ids }) => ids),
    ...(cle === 'qualities' ? qualitesInconnues(p, cat) : []),
  ])]));
  const porteurs = (entree.porteurs ?? []).map((p, i) =>
    sansQualitesInconnues(sansLesRangs(sansLesChamps(sansCiblesPsyInconnues(etatsPortesInconnus([p], cat).length ? { ...p, conditions: (p.conditions ?? []).filter((x) => !etats.includes(x.id)) } : p, cat), inconnus[i]), rangs[i], cat), cat),
  ).map((p) => (p.advantage === undefined ? p : { ...p, advantage: elanLu(p.advantage) }));
  return { regles, porteurs, retraits: { regles: reglesRefusees, etats, groupes, entrees, profils: [] } };
}

/** Le champ `journal` des retraits, omis sans id. */
const citesAuJournal = (journal: string[]): Pick<RetraitsDElagage, 'journal'> => (journal.length ? { journal } : {});

/** Les retraits relus de `v`, un témoin venu d'un stockage : chaque liste réduite à ses chaînes ; `null` si `v` n'est
 *  pas un objet. */
export function lireLesRetraits(v: unknown): RetraitsDElagage | null {
  if (v === null || typeof v !== 'object') return null;
  const r = v as Partial<Record<keyof RetraitsDElagage, unknown>>;
  const entrees = (r.entrees !== null && typeof r.entrees === 'object' ? r.entrees : {}) as Partial<Record<DatasetAEntree, unknown>>;
  return {
    regles: lesChaines(r.regles), etats: lesChaines(r.etats), groupes: lesChaines(r.groupes),
    entrees: tableDesEntrees(DATASETS_A_ENTREE.map((cle) => [cle, lesChaines(entrees[cle])])), profils: lesChaines(r.profils),
    ...citesAuJournal(lesChaines(r.journal)),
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
    ...citesAuJournal(union(a.journal ?? [], b.journal ?? [])),
  };
}

/** Rien n'a été retiré. */
export const rienDElague = (r: RetraitsDElagage): boolean =>
  r.regles.length === 0 && r.etats.length === 0 && r.groupes.length === 0 && Object.keys(r.entrees).length === 0 && r.profils.length === 0 && !r.journal?.length;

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
    ...(r.journal?.length ? [t('elagage.journal', { ids: r.journal.join(', ') })] : []),
  ].join(' ; ');
}
