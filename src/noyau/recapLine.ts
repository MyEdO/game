import type { Equipe } from '../engine/relations';
import type { FaitApplique } from '../engine/faits';
import type { EntreeDuJournal, RecapTone } from '../engine/journal';
// VOCABULAIRE PARTAGÉ d'une ligne de récap structurée (#349) des chroniques
// (récap de voyage, note de cascade). Module LEAF (aucune dépendance de valeur) pour éviter tout
// cycle : `pendings/` et `rollSeam.ts` l'importent tous deux. Le ton est `RecapTone` (`engine/journal.ts`).

/** Les genres dont la hausse est une perte pour la cible : pions d'État, Corruption, Péché, privation, séquelles,
 *  maladie, mutation, jours de maladie, échecs à l'alcool, mètres de chute. */
const HAUSSE_EN_PERTE: ReadonlySet<FaitApplique['genre']> = new Set(['etat', 'corruption', 'peche', 'privation', 'sequelle', 'maladie', 'mutation', 'dureeDeMaladie', 'ivresse', 'chute']);

/** Le sens du fait pour sa cible : gain ou perte selon le signe de sa variation, inversé pour un genre dont la hausse
 *  est une perte (`HAUSSE_EN_PERTE`), pour les Salissures d'un navire et pour un prix d'achat ; perte pour la Localisation qu'une Blessure critique
 *  frappe et pour l'objet entamé, brisé, perdu ou lâché ; gain pour l'objet réparé, pour ce qu'un héros apprend d'un objet et pour la Corruption écartée ; `null` pour un fait sans
 *  variation, une op posée ou une affliction psychologique. */
function sensPourLaCible(f: FaitApplique): 'gain' | 'perte' | null {
  if (f.genre === 'localisation') return 'perte';
  if (f.genre === 'objet') return f.valeur < 0 || f.issue === 'lachee' ? 'perte' : f.valeur > 0 ? 'gain' : null;
  if (f.genre === 'corruption' && 'contre' in f) return 'gain';
  if (f.genre === 'effet' || f.genre === 'psychologie') return null;
  if (f.genre === 'pret') return f.geste === 'interetManque' || f.geste === 'interetMajore' ? 'perte' : null;
  if (f.valeur === 0) return null;
  const gain = HAUSSE_EN_PERTE.has(f.genre) || (f.genre === 'jauge' && f.jauge === 'salissures') || (f.genre === 'prix' && f.sens === 'achat') ? f.valeur < 0 : f.valeur > 0;
  return gain ? 'gain' : 'perte';
}

/** LE ton d'un fait appliqué, d'après le camp de sa cible (#4574) : un gain du groupe ou une perte d'un hostile est
 *  une `reussite`, l'inverse un `echec` ; un fait sans variation ou sur un neutre est `neutre`. Seule dérivation,
 *  lue par `tonnerLApplication` et par la projection des conséquences. */
export function tonDuFait(f: FaitApplique): RecapTone {
  const sens = sensPourLaCible(f);
  if (sens == null || f.camp === 'neutre') return 'neutre';
  return (sens === 'gain') === (f.camp === 'groupe') ? 'reussite' : 'echec';
}

/** Un MORCEAU de la ligne : du texte, éventuellement toné par le camp qu'il nomme (même vocabulaire que la
 *  narration de combat, `NarratedSegment.team`). L'hôte décide de la mise en forme. */
export interface RecapSegment {
  text: string;
  team?: Equipe;
}

export interface RecapLine {
  /** Ce que dit la ligne, ton et icône compris : l'hôte la rédige (`redigerLEntree`). */
  entree: EntreeDuJournal;
  /** Découpe TONÉE du même contenu que l'entrée (concaténation des `segment.text` = son texte) : porte la
   *  coloration par camp des noms. Absente → la ligne se rend en texte plat. */
  segments?: RecapSegment[];
  /** Phase du jour (clé de `DAY_PHASE_CATALOG`) — posée quand la ligne provient d'une étape de
   *  cascade (`kind` connu) ; absente pour les notes hors-cascade (météo, entretien, soins d'arrivée). */
  phase?: string;
}

/** Les lignes de récap des entrées `entrees` (#349, #4574) : une par entrée ; l'hôte
 *  rédige chacune et en lit le ton (`tonDeLEntree`). */
export function recapDe(entrees: readonly EntreeDuJournal[]): RecapLine[] {
  return entrees.map((entree) => ({ entree }));
}

/** Un ÉVÉNEMENT RACONTÉ du jour (#371, #4574) : un récit (titre et texte verbatim de l'entrée tirée, règle 5
 *  d'AGENTS.md), distinct d'une `RecapLine` de routine ; `source` : la table et l'id de son entrée, dont la fiche porte la
 *  prose adressée au livre quand l'entrée n'a pas de texte (`text`) ; `jet` : le dé naturel et le dé effectif du tirage
 *  (`CascadeTableResult.roll`, `.die`), absent d'un événement forcé. */
export interface RecapEvent {
  source: { table: string; id: string };
  title: string;
  text?: string;
  jet?: { naturel: number; effectif: number };
  tone?: RecapTone;
}

/** Une PHASE reconnue d'une journée de voyage TERRESTRE (#333) — catalogue GÉNÉRIQUE par PRÉFIXE de
 *  `CascadeStep.kind` (aucun id de mode nommé) : ajouter une phase = une entrée ici, jamais un branchement par
 *  mode. Lu par le sectionnement des jours CLOS (`noyau/travelFlow`, via `RecapLine.phase`, #349). */
interface DayPhaseDef {
  key: string;
  match: (kind: string) => boolean;
}

const DAY_PHASE_CATALOG: DayPhaseDef[] = [
  { key: 'activites', match: (k) => k.startsWith('etapePoste') || k.startsWith('etapeBilan') || k.startsWith('etapeCamp') || k === 'choixDActiviteSupplementaire' || k === 'etapeFinDEtape' || k === 'etapeExposition' },
  { key: 'rencontre', match: (k) => k.startsWith('rencontreDeVoyage') },
  { key: 'route', match: (k) => k.startsWith('rythmeForceATerre') || k.startsWith('rythmeEnSelle') || k === 'marche-forcee' },
];

/** Clé de phase d'un `kind` d'étape de cascade — `undefined` si aucune phase du catalogue ne
 *  matche (étape hors agenda terrestre, ex. cascades mer/fleuve : pas de sectionnement par phase). */
export function phaseOfKind(kind: string): string | undefined {
  return DAY_PHASE_CATALOG.find((p) => p.match(kind))?.key;
}
