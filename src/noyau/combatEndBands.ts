/**
 * BANDES de FIN DE COMBAT (#1117 L4) — fabrique UNIQUE des fenêtres de jets de bilan de combat
 * (Contraction de maladie, Exposition à la Corruption).
 *
 * « Une situation = une fenêtre » : les Tests que la MÊME entrée de règle réclame à N personnages
 * forment UNE bande dont les appelés sont les RANGÉES
 * (`BatchParticipant`, jets INDÉPENDANTS `aggregate:'none'`) — calque exact des bandes de Psychologie
 * (L1/L2) et de nuit (L3, `nightBands`).
 *
 * CLÉ d'une bande = (`kind`, ENTRÉE DE RÈGLE). L'entrée en fait partie, et la maladie SEULE ne suffit
 * pas : deux entrées DISTINCTES peuvent réclamer le MÊME id de maladie au MÊME personnage —
 * l'Infection Mineure d'après Blessure critique (LDB 20 l.86) et la Contagion d'une créature Infectée
 * (LDB 20 l.25/l.51) produisent toutes deux `infection-mineure` chez un blessé exposé. Les fondre
 * donnerait une bande à DEUX rangées de même id, injoignables (les surfaces de rangée keyent par id
 * nu : `fluxDeJet`, `CascadeModal`). Le dédoublement de clé du socle (`bandStepId`,
 * `makeBandFactory`) tient l'unicité de rangée : une rangée dont l'id est DÉJÀ pris dans la bande de
 * sa clé ouvre une bande de PLUS.
 */
import type { Applique } from '../engine/faits';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { denouerLaRangee, type CascadeApplier } from './cascade';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import type { Get, Set as SetState } from './flowTypes';
import { porteurParId } from './monde/combatants';
import type { CascadeStep, BatchParticipant } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { bandRowOfStep, bandCommonMeta, bandStep, makeBandFactory } from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';

/** Les `kind` d'étape que cette fabrique regroupe — ceux dont l'applier exige des RANGÉES. */
const COMBAT_END_KINDS: ReadonlySet<string> = new Set(['maladieDeFinDeCombat', 'expositionALaCorruption', 'seuilDeCorruption']);

/** Discriminants d'ENTRÉE DE RÈGLE d'une étape de fin de combat, lus dans son `meta` : l'entrée
 *  (`entry` — Infection post-critique vs Contagion vs suites d'opération), la maladie visée et le
 *  Degré d'exposition à la Corruption (`niveau`, seul discriminant d'une étape de Corruption, qui ne
 *  porte pas d'`entry`). */
const ENTRY_KEYS = ['entry', 'disease', 'niveau'] as const;

/** Fragments d'entrée de règle d'une étape, dans l'ordre de `ENTRY_KEYS`, puis ce que la source ajoute à un échec
 *  (`CorruptionDue.surEchec`), que l'enjeu de la bande chiffre ; vides à leur place. */
const entryKey = (meta: CascadeStepMeta | undefined): string[] =>
  [...ENTRY_KEYS.map((k) => meta?.[k]), meta?.corruption?.surEchec].map((v) => (v === undefined ? '' : String(v)));

/** Les fragments (`entryKey`) que porte l'étape. */
const entryParts = (meta: CascadeStepMeta | undefined): string[] => entryKey(meta).filter(Boolean);

/** CLÉ de bande d'une étape de fin de combat : (`kind`, entrée de règle). PRIVÉE — la clé n'est le
 *  vocabulaire de personne au-dehors ; la fabrique est la seule surface publique. */
function combatEndBandKey(step: CascadeStep): string {
  return `${step.kind}|${entryKey({ ...step.meta, ...step.participants?.[0]?.meta }).join('|')}`;
}

/** Une étape MONO peut-elle rejoindre une bande ? Test de bilan de combat à JET porté par un acteur —
 *  une étape déjà en bande, un choix, ou une étape sans cible passent telles quelles. */
function bandable(step: CascadeStep): boolean {
  return COMBAT_END_KINDS.has(step.kind) && !step.participants && !step.options
    && typeof step.actorId === 'string' && step.target != null;
}

/**
 * FABRIQUE : regroupe des étapes MONO de fin de combat en BANDES, dans l'ordre de leur PREMIÈRE
 * émission. Les étapes hors périmètre (autre `kind`, bande déjà formée, pas de porteur ni de cible)
 * traversent INTACTES, à leur place. SOURCE UNIQUE de la conversion : personne ne redit ailleurs la
 * forme d'une bande de fin de combat.
 *
 * DÉCLARATION au socle (`makeBandFactory`, #1262 V2), comme `nightBands` : Map keyée, dédoublement de
 * clé (deux entrées DISTINCTES réclamant la même maladie au même personnage — Infection post-critique
 * `LDB 20 l.86` et Contagion `l.25`/`l.51` — ouvrent deux bandes), place réservée, `meta` commun et
 * mint (`bandStep`, qui pose la POSSESSION : plusieurs porteurs → `groupOwner`, un seul → SON
 * `actorId`). Le `meta` ENTIER de l'étape voyage sur la rangée : ce qui diverge d'un porteur à l'autre
 * (l'incubation « Instantanée » d'un Contagieux) n'est lisible que là.
 *
 * L'`id` de bande est dérivé de la CLÉ (jamais du premier `step.id`, qui nomme un porteur) : deux
 * bandes de la même séquence ne peuvent donc pas se confondre, et le rang de dédoublement (`#n`) du
 * filet d'id est porté à côté. Ids RUNTIME-ONLY : aucune sauvegarde ne les rejoue (elle restaure la
 * séquence telle quelle).
 *
 * ENTRE et SORT en étapes MINTÉES (#1262 V2) : ce qu'elle regroupe repasse par `bandStep`, ce qu'elle
 * laisse passer garde la marque de son propre mint.
 */
export const combatEndBands = makeBandFactory<BuiltCascadeStep>({
  passe: (step) => (bandable(step) ? null : step),
  cle: combatEndBandKey,
  rangee: bandRowOfStep,
  situation: (step, { rang }) => ({
    id: ['bande', step.kind, ...entryParts(step.meta)].join('-') + (rang > 1 ? `#${rang}` : ''),
    kind: step.kind,
    ...(step.label !== undefined ? { label: step.label } : {}),
    ...(step.icon ? { icon: step.icon } : {}),
    stake: garanti(step.stake, step.id, 'enjeu du jet'),
    ...(step.menace ? { menace: step.menace } : {}),
  }),
  meta: (steps) => bandCommonMeta(steps.map((s) => s.meta)),
});

/** CHARGE utile d'une rangée de bande de fin de combat : le `meta` de la BANDE (l'entrée de règle
 *  commune) enrichi de celui de la RANGÉE (ce qui diverge par porteur). SOURCE UNIQUE de lecture des
 *  appliers — une bande venue d'une save porte l'un, l'autre, ou les deux. */
export function combatEndRowMeta(band: CascadeStep, row: BatchParticipant): CascadeStepMeta {
  return { ...band.meta, ...row.meta };
}

/** Les rangées de la bande `neuve` jointes à celles de la bande `tenue`, de la même entrée de règle et qu'aucun dé n'a jetée ; `null` : `neuve` tient
 *  la sienne. MyEdO/game#7875 */
export function bandesReunies(tenue: CascadeStep, neuve: CascadeStep): BuiltCascadeStep | null {
  const [siennes, entrantes] = [tenue.participants, neuve.participants];
  if (!siennes || !entrantes || tenue.committed || combatEndBandKey(tenue) !== combatEndBandKey(neuve)) return null;
  if (siennes.some((r) => r.result || entrantes.some((x) => x.id === r.id))) return null;
  const { id, kind, label, icon, stake, menace } = tenue, rows = [...siennes, ...entrantes], meta = bandCommonMeta(rows.map((r) => r.meta));
  const reunie = bandStep({
    id, kind, ...(label === undefined ? {} : { label }), ...(icon ? { icon } : {}), stake: garanti(stake, id, 'enjeu de la bande'), ...(menace ? { menace } : {}), ...(meta ? { meta } : {}),
  }, rows);
  return reunie ? { ...reunie, ...(tenue.survitAuCombat ? { survitAuCombat: true } : {}), ...(tenue.attendLaFin ? { attendLaFin: true } : {}) } : null;
}

/**
 * La conséquence d'un `kind` de fin de combat SOUS FORME DE BANDE (#1117 L4) : la boucle PAR RANGÉE
 * (verdict sur SA rangée, conséquence attribuée à SON porteur) est écrite ICI une fois pour toutes —
 * calque de `bandeDeNuit`. Une étape sans rangées RENONCE (fail-closed) : un jet de bilan de combat
 * ne s'applique qu'en bande.
 *
 * Aucune `applique` d'étape : les lignes partent PAR RANGÉE au journal du combat qui se joue, sinon à celui de la partie (`denouerLaRangee`, `row.outcome` les rend
 * dans la fenêtre), jamais en bloc d'étape — deux porteurs ne partagent pas une issue.
 */
export function bandeDeFinDeCombat(
  rowFn: (get: Get, set: SetState, band: CascadeStep, row: BatchParticipant, hero: Combatant, meta: CascadeStepMeta) => Applique,
): CascadeApplier {
  return (get, set, step) => {
    if (!step.participants) return;
    for (const row of step.participants) {
      const hero = porteurParId(get(), row.id);
      if (!hero || !row.result) { row.outcome = []; continue; }
      const entrees = denouerLaRangee(row, rowFn(get, set, step, row, hero, combatEndRowMeta(step, row))).map((l) => l.entree);
      if (get().battle?.over) get().ecrireAuJournal(entrees, hero.id);
      else journaliser(get, set, entrees, 'information', { actorId: hero.id });
    }
    set(touchActors(get()));
    return {};
  };
}
