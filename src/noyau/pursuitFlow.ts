/**
 * POURSUITE TERRESTRE jouable (LDB 15 l.88-108 — « Poursuites » ; fiche `docs/raw/4e/deplacement.md`).
 *
 * INSTANCIATION DU SOCLE DE SÉQUENCE (`noyau/sequenceCore`, #1279) : l'état de manche, la persistance,
 * la borne anti-boucle et le cycle ouvrir→clore→rouvrir appartiennent au socle ; ce module ne fournit
 * que ce qui est PROPRE à la poursuite — sa charge utile (Distance, coureurs, adversaires), sa fabrique
 * de manche et son RÉDUCTEUR de clôture, déclarés sous l'id `pursuit`. Les jugements purs (issue,
 * bonus de vitesse, plus lent, politique de camp PNJ) vivent dans `engine/pursuit.ts`.
 *
 * DRAMATURGIE : une MANCHE par FENÊTRE. Une manche de course est UNE BANDE (`purpose` du socle,
 * `aggregate:'none'`) dont les coureurs sont les RANGÉES (`BatchParticipant`) — LDB 15 l.92 : « Tout
 * participant à la poursuite effectue un Test pour son Mouvement ». Compétence de Mouvement en DONNÉE
 * (`skill` : Athlétisme/Chevaucher/Conduite d'attelages, aucun nom en dur), rangée influençable
 * (Chance/Résilience/Pacte) pour tout coureur dont un siège tient le jet (`jetSurfaced`, fenêtre de
 * GROUPE), rangée AUTO-ROULÉE à la construction sinon (coureur conduit par l'IA, cadence Auto/Rapide) ;
 * un FIGURANT, sans porteur dans l'état, roule dans le réducteur de clôture. On compare (l.93) le DR le plus BAS des
 * poursuivis au DR le plus HAUT des poursuivants — par les FORMULES DE SCORE du socle (`min`/`max` en
 * donnée) —, la Distance varie de la différence, puis l'issue est jugée par `pursuitOutcome`.
 *
 * RATTRAPÉS (Distance ≤ 0, l.94) : la manche suivante n'est pas une course mais une DÉCISION —
 *  (a) les poursuivis sacrifient leur plus lent OU s'arrêtent et affrontent ;
 *  (b) les poursuivants décident qui s'arrête pour l'affronter et qui continue ;
 *  (c) ou bien le retardataire, qui n'est pas une cible prioritaire, est purement et simplement ignoré ;
 *  (d) la Distance se RECALCULE sans le sacrifié (exemple l.100-102).
 * Un camp dont un siège tient un coureur y ouvre une étape de CHOIX ; un autre tranche par sa POLITIQUE
 * (`PursuitPolicy`, valeur maison éditable à l'Effet `startPursuit` — règle 7, jamais un MJ implicite).
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { nomDe } from '../engine/nom';
import type { Get, Set } from './flowTypes';
import { rollTest } from '../engine/tests';
import { effectiveMovement } from '../engine/encumbrance';
import { pursuitTargetMovementBonus } from '../engine/combatFeatures/dispatch';
import { campOf } from '../engine/relations';
import type { Combatant, Difficulty } from '../engine/types';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { battleRng } from './battleRng';
import { rollBatchParticipant } from './cascade';
import { spawnEnemy } from './monde/spawn';
import { testValue, type TestDesigne } from '../engine/skills';
import type { LivingRef } from '../engine/possession';
import { jetSurfaced } from './sieges';
import { cadenceAuto } from '../engine/cadence';
import { bandStep, bandRowOfStep, choiceStep, makeBandFactory, rollStep } from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import {
  pursuitOutcome, pursuitMoveBonus, pursuitLaggard, npcSacrificeChoice, npcPursuerChoice,
  PURSUIT_ESCAPE_DISTANCE, type IssueDePoursuite, type PursuitFoe, type PursuitPolicy, type PursuitRunner, type RoleDansLaPoursuite, type VerdictDePoursuite,
} from '../engine/pursuit';
import { jouerLesClotures } from './combatEffects';
import { porteurParId } from './monde/combatants';
import { mountOf } from './mount';
import { testDeRegle } from '../engine/reglesChiffrees';
import { startSequence, sequenceScoreOf } from './sequenceCore';
import { SEQUENCE_BORNE, type SequenceRound, type SequenceState, type SequenceVerdict, type MancheClose } from './sequenceContract';
import type { RNG } from '../engine/dice';
import type { BatchParticipant, CascadeStep, Cloture } from './pendings';
import type { Jeu } from './etat';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { stepDetail, stepManche, stepPrecision, idDansLaSequence } from './rollSeam';
import type { PlayerText } from '../i18n/playerText';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { campDuJet, entreeDeCompte, entreeDeGeste, entreeDeJalon, entreeDeRefus, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { garanti } from '../lib/garanti';

/** Spécification d'auteur d'une poursuite (posée par l'Effet `startPursuit`). */
export interface PursuitSpec {
  /** Le GROUPE fuit (défaut) ou poursuit. */
  partyRole?: RoleDansLaPoursuite;
  /** Distance de départ (LDB 15 l.90 : 1 = presque à portée … 8 = presque hors de portée). */
  distance: number;
  /** Seuil d'évasion (défaut `PURSUIT_ESCAPE_DISTANCE` = 10, l.94). */
  escapeAt?: number;
  /** Compétence de Mouvement testée par le groupe (id STABLE : Athlétisme à pied / Chevaucher / Conduite d'attelages). */
  skill: string;
  /** Adversaires du groupe — des RÉFÉRENCES de vivant (bestiaire ou statbloc d'éditeur), résolues sur leur
   *  fiche par `resolvePursuitFoe`, qui leur pose leur identité de course. */
  foes: LivingRef[];
  /** Rencontre ouverte au RATTRAPAGE (Distance ≤ 0) — combat. Absente : la poursuite se dénoue au récit. */
  encounter?: string;
  /** Politique du camp PNJ pour les trois décisions de l.94 — valeurs maison, éditables par scène. */
  policy?: PursuitPolicy;
}

/**
 * POLITIQUE PNJ PAR DÉFAUT — valeur MAISON (le RAW l.94 confie ces choix aux camps ; sans MJ, un camp
 * joué par le moteur a besoin d'une politique, cf. règle 7). Chaque valeur est éditable à l'Effet
 * `startPursuit`, par scène.
 *  · `sacrifice:'toujours'` — les poursuivis PNJ abandonnent leur plus lent : « sacrifier le plus lent
 *    d'entre eux afin de RALENTIR les poursuivants et de poursuivre leur fuite » (l.94). Le sacrifié
 *    occupe la chasse ; sa vitesse propre n'entre pas dans ce calcul, et l'exemple canonique le joue
 *    sur un camp où aucun Mouvement ne distingue les trois cultistes (l.98-100). La retenue reste
 *    disponible en donnée (`sacrifice:'si-ecart'` + `ecartM`, ou `'jamais'`).
 *  · `arret:'le-plus-lent'` — le poursuivant le plus lent s'arrête pour l'affronter, les plus rapides
 *    restent en chasse (« les poursuivants décident de qui s'arrête pour l'affronter et qui continue »).
 *  · `prioritaires` non déclaré — aucune cible prioritaire nommée, donc personne n'est ignoré ; une
 *    scène qui nomme ses cibles rend l'abandon du retardataire possible (« Si le pauvre retardataire
 *    n'est pas une cible prioritaire, il se peut qu'il soit purement et simplement ignoré ! »).
 */
export const PURSUIT_POLICY_DEFAUT: Required<Pick<PursuitPolicy, 'sacrifice' | 'arret'>> = {
  sacrifice: 'toujours',
  arret: 'le-plus-lent',
};

/** Un coureur : un porteur de l'état, lu par son `id` (`porteurParId`), ou le figurant que porte sa fiche projetée ; `teste`, le
 *  Test qui lui tient lieu de Test de Mouvement. */
export interface CoureurDePoursuite { id: string; figurant?: PursuitFoe; teste?: TestDesigne }

/** Un rattrapage gelé le temps des décisions (l.94) : les DR TOTAUX de la manche par camp et
 *  la Distance d'AVANT la manche — le recalcul (d) rejoue l'étape 3 sur cette même Distance. */
interface PursuitPris {
  laggard: PursuitRunner;
  fleeing: PursuitRunner[];
  pursuers: PursuitRunner[];
  distanceAvant: number;
}

/** Ce que joue le dénouement d'une poursuite, sur son verdict (`VerdictDePoursuite`). */
export type SuiteDePoursuite = ClotureDePoursuite extends infer C ? C extends ClotureDePoursuite ? Omit<C, 'verdict'> : never : never;
type ClotureDePoursuite = Extract<Cloture, { verdict: VerdictDePoursuite }>;

/** CHARGE UTILE de la séquence de poursuite (le socle la transporte sans jamais la lire). */
export interface PursuitPayload {
  /** Les coureurs encore en course de chaque camp. */
  fuyards: CoureurDePoursuite[];
  poursuivants: CoureurDePoursuite[];
  /** Les poursuivis abandonnés à la course (l.94), et le poursuivant qui s'est arrêté pour chacun d'eux. */
  abandonnes: { id: string; face?: string }[];
  distance: number;
  escapeAt: number;
  skill: string;
  suite?: SuiteDePoursuite;
  policy: PursuitPolicy;
  /** Numéro de MANCHE DE COURSE (les fenêtres de décision n'en consomment pas). */
  manche: number;
  /** Ce que la prochaine fenêtre met en jeu : la course, ou l'une des deux décisions de l.94. */
  phase: 'course' | 'choix-fuyards' | 'choix-poursuivants';
  pris?: PursuitPris;
}

/** L'état de séquence d'une poursuite. */
export type PursuitSequence = SequenceState<PursuitPayload>;

/** Id de la définition de séquence de la poursuite (donnée : il est écrit dans les sauvegardes). */
export const PURSUIT_SEQUENCE = 'pursuit';

declare module './sequenceContract' {
  interface SequenceFamilies {
    [PURSUIT_SEQUENCE]: PursuitPayload;
  }
}

const PURSUIT_MOVE_KIND = 'mouvementDePoursuite';
const PURSUIT_CHOICE_KIND = 'choixDePoursuite';

/** Difficulté du Test de Mouvement d'une manche : LDB 15 l.92 n'en pose aucune — le Test est nu. */
const PURSUIT_DIFFICULTY: Difficulty = 'intermediaire';

/** La DISTANCE en cours, telle que les TITRES DE MANCHE la précisent (`SequenceRound.title`). */
const distanceDite = (p: PursuitPayload): PlayerText => t('pursuit.titreDistance', { distance: p.distance, evasion: p.escapeAt });

/** La poursuite EN COURS (charge utile de la séquence), ou `null` — lecture partagée avec l'UI. */
export function pursuitOf(s: Jeu): PursuitPayload | null {
  const seq = s.sequence as PursuitSequence | null;
  return seq && seq.definition === PURSUIT_SEQUENCE ? seq.chargeUtile : null;
}

/** Les porteurs des coureurs `camp`, morts exclus. */
const porteurs = (s: Jeu, camp: readonly CoureurDePoursuite[]): Combatant[] =>
  camp.flatMap((c) => (c.figurant ? [] : garanti(porteurParId(s, c.id), c.id, 'coureur'))).filter((h) => !h.dead);

/** Un siège tient-il un coureur de `camp` (`jetSurfaced`) : c'est lui qui décide pour ce camp. LDB 15 l.94 */
export const tenuParUnSiege = (s: Jeu, camp: readonly CoureurDePoursuite[]): boolean => porteurs(s, camp).some((h) => jetSurfaced(s, h));

/** Le rôle du camp que tient un siège dans la poursuite `p`, la fuite s'ils en tiennent un chacun ; sans siège, celui du
 *  camp du groupe. */
export const roleDansLaPoursuite = (s: Jeu, p: Pick<PursuitPayload, 'fuyards' | 'poursuivants'>): RoleDansLaPoursuite =>
  (tenuParUnSiege(s, p.fuyards) || (!tenuParUnSiege(s, p.poursuivants) && porteurs(s, p.fuyards).some((h) => campOf(h) === 'groupe')) ? 'fleeing' : 'pursuing');

/** Le Mouvement d'un porteur DANS la course (LDB 15 l.104-108) : celui de `corps`, sa monture en selle (LDB 14 l.179), sinon le sien, +1 pour la Cible
 *  d'une Poursuite quand une capacité le confère (Fuite ! variante AA 13 l.68 — `pursuitTargetBonus`,
 *  active en mode « Avantage de groupe »). SOURCE UNIQUE du M de
 *  poursuite : le plus lent de la course et le DR de vitesse en découlent tous deux. */
export function pursuedMovement(h: Combatant, role: RoleDansLaPoursuite, cat: Catalogue, corps: Combatant = h): number {
  return effectiveMovement(corps, cat) + (role === 'fleeing' ? pursuitTargetMovementBonus(h, cat) : 0);
}

/** RANGÉE d'un coureur dans la manche : son Test de Mouvement, monté par le MONTEUR CANONIQUE
 *  (`rollSeam.rollStep`, hors canal combat — la poursuite se joue hors arène) : `base` NUE, tout écart
 *  en `mods` NOMMÉS, cible dérivée.
 *
 *  SURFAÇAGE par `jetSurfaced` (SEAT-AGNOSTIQUE, patron `combatFlow.ts` — rangées de Contre-sort et
 *  d'opposition de cible) : le coureur d'un AUTRE siège garde une rangée à JOUER, c'est son joueur qui
 *  la roulera (`pilotedByHuman`/`humanControlled` sont des prédicats d'affordance LOCALE : ils
 *  voleraient le jet de l'invité). Reste TÉMOIN (`interactive:false`) le coureur qu'aucun siège ne
 *  tient — héros conduit par l'IA — et toute rangée en cadence Auto/Rapide, où les jets se lancent
 *  sans influence. Une rangée témoin NAÎT avec son `result` (roulé ici) : son DR compte dans la
 *  comparaison de la manche et `stepReady` ne l'attend jamais. */
function pursuitRow(s: Jeu, h: Combatant, skill: string, cat: Catalogue, propre?: TestDesigne): BatchParticipant {
  const teste: TestDesigne = propre ?? { skill: { id: monture(s, h) ? testDeRegle('poursuite', 'en-selle', cat).skill!.id : skill } };
  const row: BatchParticipant = {
    id: h.id, label: testSkillLabel(teste, cat), teste, difficulty: PURSUIT_DIFFICULTY, result: null, interactive: true,
    ...rollStep({ actor: h, test: teste, difficulty: PURSUIT_DIFFICULTY }, cat),
  };
  if (!cadenceAuto() && jetSurfaced(s, h)) return row;
  return { ...row, interactive: false, result: rollBatchParticipant(row, battleRng()) };
}

/** La monture de `h` en bataille, ou `undefined`. */
const monture = (s: Pick<Jeu, 'battle'>, h: Combatant): Combatant | undefined => (s.battle ? mountOf(s.battle, h) : undefined);

/** Ouvre une manche de COURSE : UNE bande, une RANGÉE par coureur (LDB 15 l.92). `undefined` sans
 *  coureur. La POSSESSION est posée par le mint (`bandStep`) : plusieurs coureurs → fenêtre de GROUPE
 *  (l.92, « tout participant » — sans elle l'arbitre rend `undefined` et l'invité ne verrait jamais la
 *  manche où se tient son Test), un seul coureur → SON `actorId`. */
function pursuitRoundBand(get: Get, p: PursuitPayload): BuiltCascadeStep | undefined {
  const s = get();
  const label = testSkillLabel({ skill: { id: p.skill } }, s.catalogue);
  const participants = [...p.fuyards, ...p.poursuivants].flatMap((c) => porteurs(s, [c]).map((h) => pursuitRow(s, h, p.skill, s.catalogue, c.teste)));
  return bandStep({
    // L'id est une ADRESSE (rang dans la séquence) ; la MANCHE, elle, voyage sur `meta.round` (#1852).
    id: idDansLaSequence(get, 'pursuit'),
    kind: PURSUIT_MOVE_KIND,
    icon: 'voyage/a-pied',
    label: stepManche(p.manche, label),
    stake: combatStakeRef('poursuite-manche', { values: { distance: p.distance, evasion: p.escapeAt } }, s.catalogue),
    meta: { round: p.manche },
  }, participants);
}

/** RÉSOUT un adversaire authoré en coureur : sa fiche est projetée par la couture UNIQUE de spawn
 *  (bestiaire ou statbloc — les deux canaux de `spawnEnemy`), puis LUE : Mouvement effectif et valeur
 *  de Test de LA Compétence de la course (`skillId`, la même que celle des héros, `LDB 15 l.92`). */
function resolvePursuitFoe(ref: LivingRef, index: number, skillId: string, cat: Catalogue): CoureurDePoursuite {
  const id = `foe-${index + 1}`;
  const fiche = spawnEnemy('id' in ref ? { ref: ref.id } : { statblock: ref.custom }, id, { x: 0, y: 0 }, undefined, cat);
  return { id, figurant: { label: nomDe(fiche), movement: effectiveMovement(fiche, cat), skill: testValue(fiche, { skill: { id: skillId } }, undefined, cat) } };
}

/** Les héros du groupe qui peuvent courir. */
const herosDuGroupe = (s: Pick<Jeu, 'party'>): Combatant[] => s.party.filter((h) => !h.dead && !h.outOfRencontre);

/** Pourquoi la poursuite ne démarre pas : aucun adversaire ou aucun coureur ; `null` sinon. PUR. */
export const refusDeLaPoursuite = (s: Pick<Jeu, 'party'>, foes: readonly unknown[]): RaisonDuRefus | null =>
  (foes.length && herosDuGroupe(s).length ? null : { motif: 'poursuiteSansParticipant' });

/** Démarre une poursuite terrestre (Effet `startPursuit`) entre le groupe et les figurants de `spec`. */
export function startGroundPursuit(get: Get, set: Set, spec: PursuitSpec): void {
  const s = get();
  const refus = refusDeLaPoursuite(s, spec.foes);
  if (refus) return void s.ecrireAuJournal(entreeDeRefus(refus));
  const groupe = herosDuGroupe(s).map((h) => ({ id: h.id }));
  const figurants = spec.foes.map((f, i) => resolvePursuitFoe(f, i, spec.skill, s.catalogue));
  const [fuyards, poursuivants] = spec.partyRole === 'pursuing' ? [figurants, groupe] : [groupe, figurants];
  ouvrirLaPoursuite(get, set, {
    fuyards, poursuivants, distance: spec.distance, escapeAt: spec.escapeAt, skill: spec.skill, policy: spec.policy,
    ...(spec.encounter ? { suite: { verbe: 'ouvrirLaRencontre', encounter: spec.encounter } } : {}),
  });
}

/** Ouvre la poursuite entre deux camps de coureurs : la séquence, puis sa première manche. `skill` : la Compétence de
 *  Mouvement à pied, celle de la règle par défaut. LDB 15 l.90-92 */
export function ouvrirLaPoursuite(
  get: Get, set: Set,
  { fuyards, poursuivants, distance: depart, escapeAt = PURSUIT_ESCAPE_DISTANCE, skill, policy, suite }:
    Pick<PursuitPayload, 'fuyards' | 'poursuivants' | 'distance' | 'suite'> & Partial<Pick<PursuitPayload, 'escapeAt' | 'skill' | 'policy'>>,
): void {
  const s = get();
  // Distance de départ bornée dans la course (1 .. escapeAt−1) — hors bornes = déjà rattrapé/semé.
  const distance = Math.max(1, Math.min(escapeAt - 1, Math.round(depart)));
  const chargeUtile: PursuitPayload = {
    fuyards, poursuivants, abandonnes: [], distance, escapeAt, skill: skill ?? testDeRegle('poursuite', 'a-pied', s.catalogue).skill!.id,
    ...(suite ? { suite } : {}),
    policy: { ...PURSUIT_POLICY_DEFAUT, ...policy },
    manche: 0, phase: 'course',
  };
  s.ecrireAuJournal(entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', role: roleDansLaPoursuite(s, chargeUtile), distance, evasion: escapeAt }));
  startSequence(get, set, {
    definition: PURSUIT_SEQUENCE,
    // FORMULES DE SCORE EN DONNÉE (l.93) : les poursuivis comptent leur DR le plus BAS, les
    // poursuivants le plus HAUT — le socle applique, ce module ne compare pas à la main.
    parametres: { score: { fleeing: 'min', pursuers: 'max' } },
    chargeUtile,
  });
}

/** Ouvre une manche : la fabrique DÉCLARÉE au socle. Une manche de COURSE est une bande ; une manche de
 *  DÉCISION (l.94) est une étape de choix portée par un héros du camp qui décide. */
function pursuitRoundFactory(get: Get, seq: PursuitSequence): SequenceRound<PursuitPayload> | undefined {
  const p = seq.chargeUtile;
  if (p.phase === 'course') {
    // Le rang de MANCHE DE COURSE avance ici et repart avec la charge utile (le socle l'applique) : les
    // fenêtres de décision de l.94 n'en consomment aucun.
    const manche = p.manche + 1;
    const band = pursuitRoundBand(get, { ...p, manche });
    if (!band) return undefined;
    return {
      title: stepPrecision(t('pursuit.titreManche', { n: manche }), distanceDite(p)),
      icon: 'voyage/a-pied',
      steps: [band],
      chargeUtile: { ...p, manche },
    };
  }
  const pris = p.pris;
  if (!pris) return undefined;
  const step = p.phase === 'choix-fuyards' ? choixFuyards(get, p, pris) : choixPoursuivants(get, p, pris);
  if (!step) return undefined;
  return { title: stepPrecision(t('pursuit.titreRattrapes'), distanceDite(p)), icon: 'voyage/a-pied', steps: [step] };
}

/** DÉCISION (a) des poursuivis, l.94 — portée par un coureur du camp AUTRE que le retardataire (on ne
 *  demande pas à l'abandonné de décider de son sort). */
function choixFuyards(get: Get, p: PursuitPayload, pris: PursuitPris): BuiltCascadeStep | undefined {
  const s = get();
  const camp = porteurs(s, p.fuyards).filter((h) => jetSurfaced(s, h));
  const porteur = camp.find((h) => h.id !== pris.laggard.id) ?? camp[0];
  if (!porteur) return undefined;
  return choiceStep({
    id: `pursuit-${p.manche}-fuyards`,
    kind: PURSUIT_CHOICE_KIND,
    icon: 'voyage/a-pied',
    label: t('step.pursuitRattrapes'),
    actorId: porteur.id,
    // LDB 15 l.94
    options: [
      { key: `laisser:${pris.laggard.id}`, label: t('opt.abandonner', { who: pris.laggard.label }), detail: t('opt.abandonnerDetail') },
      // AA 10 l.301
      ...camp.filter((h) => h.id !== pris.laggard.id).map((h) => ({ key: `laisser:${h.id}`, label: t('opt.seSacrifie', { who: nomDe(h) }), detail: t('opt.seSacrifieDetail') })),
      { key: 'affronter', label: t('opt.affronter'), detail: t('opt.affronterDetail') },
    ],
  });
}

/** DÉCISIONS (b)+(c) des poursuivants, l.94 — une voie par poursuivant qui peut s'arrêter, plus
 *  l'abandon pur et simple du retardataire. */
function choixPoursuivants(get: Get, p: PursuitPayload, pris: PursuitPris): BuiltCascadeStep | undefined {
  const s = get();
  const camp = porteurs(s, p.poursuivants);
  const decideur = camp.find((h) => jetSurfaced(s, h));
  if (!decideur) return undefined;
  return choiceStep({
    id: `pursuit-${p.manche}-poursuivants`,
    kind: PURSUIT_CHOICE_KIND,
    icon: 'voyage/a-pied',
    label: stepDetail(t('step.abandonne', { who: pris.laggard.label }), t('step.quiSarrete')),
    actorId: decideur.id,
    // LDB 15 l.94
    options: [
      ...camp.map((h) => ({ key: `arreter:${h.id}`, label: t('opt.sarrete', { who: nomDe(h) }), detail: t('opt.sarreteDetail') })),
      { key: 'ignorer', label: t('opt.ignorer', { who: pris.laggard.label }), detail: t('opt.ignorerDetail') },
    ],
  });
}

/** Rang de manche d'une étape MONO de poursuite (`pursuit-<manche>-<coureur>`), `null` si l'étape n'en
 *  est pas une (autre kind, bande déjà formée, pas de porteur ni de cible). */
function monoPursuitRound(step: CascadeStep): string | null {
  if (step.kind !== PURSUIT_MOVE_KIND || step.participants || typeof step.actorId !== 'string' || step.target == null) return null;
  // La manche est une DONNÉE de l'étape (`meta.round`), jamais un rang parsé dans son id (#1852).
  return String(step.meta?.round ?? 0);
}

/**
 * FABRIQUE de bandification des étapes MONO de manche — SOURCE UNIQUE de la conversion : une manche
 * où chaque coureur porterait SA propre étape redevient UNE bande par manche, sans quoi son applier —
 * qui exige des RANGÉES — l'abandonnerait, et la clôture comparerait une manche SANS aucun DR de
 * groupe. Les étapes hors périmètre traversent INTACTES, à leur place (MÊME référence : l'appelant
 * peut comparer pour savoir si rien n'a bougé).
 *
 * DÉCLARATION au socle (`makeBandFactory`, #1262 V2) : la manche restaurée sort MINTÉE comme la manche
 * vive (`pursuitRoundBand`) — même clé de regroupement, même possession posée par `bandStep`. Avant ce
 * mint, une manche venue d'une save n'en portait AUCUNE : l'arbitre rendait la fenêtre au siège du monde
 * et l'invité ne voyait pas la manche où se tient son Test (classe #1268).
 */
export const pursuitBands = makeBandFactory<BuiltCascadeStep>({
  passe: (step) => (monoPursuitRound(step) == null ? step : null),
  cle: (step) => monoPursuitRound(step)!,
  rangee: bandRowOfStep,
  situation: (step) => ({
    id: `pursuit-${monoPursuitRound(step)}`, kind: PURSUIT_MOVE_KIND, icon: step.icon,
    label: stepManche(String(monoPursuitRound(step)), step.rollLabel ? dataLabel(step.rollLabel) : t('step.pursuitMouvement')),
    ...(step.stake ? { stake: step.stake } : {}),
    meta: { round: Number(monoPursuitRound(step)) },
  }),
});

/** Les deux camps de la manche, DR totaux compris (Test + bonus de vitesse l.105-108). */
function campsOf(get: Get, p: PursuitPayload, done: MancheClose, rng: RNG, log: EntreeDuJournal[]): { fleeing: PursuitRunner[]; pursuers: PursuitRunner[] } {
  const s = get();
  const drDesRangees = new Map(done.participants.filter((e) => e.kind === PURSUIT_MOVE_KIND).flatMap((e) => (e.participants ?? []).map((r) => [r.id, r.result?.sl ?? 0] as const)));
  const courent = (camp: readonly CoureurDePoursuite[], role: RoleDansLaPoursuite) => [
    ...porteurs(s, camp).map((h) => ({ id: h.id, label: nomDe(h), movement: pursuedMovement(h, role, s.catalogue, monture(s, h)), sl: () => drDesRangees.get(h.id) ?? 0 })),
    // Un figurant n'a de rangée nulle part : le journal est la SEULE surface de son jet.
    ...camp.flatMap(({ id, figurant: f }) => (f ? [{
      id, label: f.label, movement: f.movement, sl: () => {
        const teste = { skill: { id: p.skill } };
        const jet = rollTest({ porteur: id, teste }, f.skill, PURSUIT_DIFFICULTY, rng, 0, undefined, s.catalogue);
        log.push({ sorte: 'jet', camp: campDuJet(f.label, { teste, difficulte: PURSUIT_DIFFICULTY }, jet), reussi: jet.success });
        return jet.sl;
      },
    }] : [])),
  ];
  const camps = { fleeing: courent(p.fuyards, 'fleeing'), pursuers: courent(p.poursuivants, 'pursuing') };
  // Plus lent de la course = min des Mouvements de TOUS les participants.
  const slowest = Math.min(...[...camps.fleeing, ...camps.pursuers].map((c) => c.movement));
  const total = (camp: typeof camps.fleeing): PursuitRunner[] => camp.map(({ id, label, movement, sl }) => ({ id, label, movement, total: sl() + pursuitMoveBonus(movement, slowest) }));
  return { fleeing: total(camps.fleeing), pursuers: total(camps.pursuers) };
}

/** Variation de Distance d'une manche (l.93) — par les FORMULES DE SCORE déclarées en donnée. */
function deltaOf(seq: PursuitSequence, camps: { fleeing: PursuitRunner[]; pursuers: PursuitRunner[] }): number {
  const totaux = (rs: PursuitRunner[]) => rs.map((r) => r.total);
  return sequenceScoreOf(seq.parametres.score?.fleeing, totaux(camps.fleeing))
    - sequenceScoreOf(seq.parametres.score?.pursuers, totaux(camps.pursuers));
}

/** RÉDUCTEUR DE CLÔTURE (enregistré sous `pursuit`) : lit les rangées closes, roule les adversaires,
 *  actualise la Distance (l.93), juge l'issue (l.94) et route les décisions de rattrapage. Ne mute rien. */
function pursuitClose(ctx: { get: Get; seq: PursuitSequence; mancheClose: MancheClose; rng: RNG }): SequenceVerdict<PursuitPayload> {
  const { get, seq, mancheClose, rng } = ctx;
  const p = seq.chargeUtile;
  if (p.phase !== 'course') return closeDecision(get, seq, mancheClose);

  const log: EntreeDuJournal[] = [];
  const camps = campsOf(get, p, mancheClose, rng, log);
  const delta = deltaOf(seq, camps);
  const distance = p.distance + delta;
  log.push(entreeDeCompte({ flux: 'poursuite', quoi: 'manche', manche: p.manche, ecart: delta, distance, evasion: p.escapeAt }));
  const outcome = pursuitOutcome(distance, p.escapeAt);
  if (outcome === 'ongoing') return { suite: 'poursuivre', chargeUtile: { ...p, distance, phase: 'course' }, log };
  if (outcome === 'escaped') return { suite: 'fin', issue: 'escaped', chargeUtile: { ...p, distance }, log };

  // RATTRAPÉS (l.94) — le camp des poursuivis décide d'abord.
  const laggard = pursuitLaggard(camps.fleeing);
  const apres: PursuitPayload = { ...p, distance, pris: laggard ? { laggard, fleeing: camps.fleeing, pursuers: camps.pursuers, distanceAvant: p.distance } : undefined };
  if (!laggard) return { suite: 'fin', issue: 'caught', chargeUtile: apres, log };
  if (tenuParUnSiege(get(), p.fuyards)) return { suite: 'poursuivre', chargeUtile: { ...apres, phase: 'choix-fuyards' }, log };
  // Camp sans siège : sa POLITIQUE tranche (a), puis on enchaîne sur (b)/(c).
  if (npcSacrificeChoice(p.policy, laggard, camps.fleeing) === 'affronter') {
    // LDB 15 l.94
    log.push(entreeDeGeste(null, { verbe: 'poursuite', choix: 'faireFace', camp: 'adversaires', retardataire: { id: laggard.id, nom: laggard.label } }));
    return { suite: 'fin', issue: 'caught', chargeUtile: apres, log };
  }
  // LDB 15 l.94
  log.push(entreeDeGeste(null, { verbe: 'poursuite', choix: 'abandonner', camp: 'adversaires', retardataire: { id: laggard.id, nom: laggard.label } }));
  return decisionPoursuivants(get, seq, { ...apres, phase: 'choix-poursuivants' }, log);
}

/** Étape (b)/(c) : le camp des poursuivants décide — fenêtre de CHOIX si un siège y tient un
 *  coureur, POLITIQUE sinon. Puis le recalcul (d). */
function decisionPoursuivants(get: Get, seq: PursuitSequence, p: PursuitPayload, log: EntreeDuJournal[]): SequenceVerdict<PursuitPayload> {
  const pris = p.pris!;
  if (tenuParUnSiege(get(), p.poursuivants)) return { suite: 'poursuivre', chargeUtile: p, log };
  const choix = npcPursuerChoice(p.policy, pris.laggard, pris.pursuers);
  if (choix.go === 'ignorer') {
    // LDB 15 l.94
    log.push(entreeDeGeste(null, { verbe: 'poursuite', choix: 'ignorer', camp: 'adversaires', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
    return recalcul(seq, p, undefined, log);
  }
  // LDB 15 l.94
  log.push(entreeDeGeste({ id: choix.who.id, nom: choix.who.label }, { verbe: 'poursuite', choix: 'affronter', camp: 'adversaires', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
  return recalcul(seq, p, choix.who.id, log);
}

/** Clôture d'une fenêtre de DÉCISION : la voie choisie par le joueur. */
function closeDecision(get: Get, seq: PursuitSequence, done: MancheClose): SequenceVerdict<PursuitPayload> {
  const p = seq.chargeUtile;
  const pris = p.pris;
  const chosen = done.participants.find((s) => s.kind === PURSUIT_CHOICE_KIND)?.chosen;
  if (!pris) return { suite: 'fin', issue: 'caught' };
  const log: EntreeDuJournal[] = [];
  if (p.phase === 'choix-fuyards') {
    const resteId = chosen?.startsWith('laisser:') ? chosen.slice('laisser:'.length) : undefined;
    if (resteId === undefined) {
      // LDB 15 l.94
      log.push(entreeDeGeste(null, { verbe: 'poursuite', choix: 'faireFace', camp: 'groupe', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
      return { suite: 'fin', issue: 'caught', chargeUtile: p, log };
    }
    // LDB 15 l.94
    const laggard = garanti(pris.fleeing.find((r) => r.id === resteId), resteId, 'poursuivi qui s’arrête');
    log.push(entreeDeGeste(null, { verbe: 'poursuite', choix: 'abandonner', camp: 'groupe', retardataire: { id: laggard.id, nom: laggard.label } }));
    return decisionPoursuivants(get, seq, { ...p, pris: { ...pris, laggard }, phase: 'choix-poursuivants' }, log);
  }
  // (b)/(c) tranchées par le groupe poursuivant.
  if (chosen === 'ignorer' || !chosen) {
    // LDB 15 l.94
    log.push(entreeDeGeste(null, { verbe: 'poursuite', choix: 'ignorer', camp: 'groupe', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
    return recalcul(seq, p, undefined, log);
  }
  const whoId = chosen.slice('arreter:'.length);
  const who = garanti(pris.pursuers.find((r) => r.id === whoId), whoId, 'poursuivant qui s’arrête');
  // LDB 15 l.94
  log.push(entreeDeGeste({ id: who.id, nom: who.label }, { verbe: 'poursuite', choix: 'affronter', camp: 'groupe', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
  return recalcul(seq, p, whoId, log);
}

/**
 * RECALCUL (d) de la Distance après l'abandon du plus lent (exemple l.100-102) : l'étape 3 se REJOUE
 * sur la Distance d'AVANT la manche, le sacrifié retiré du pool des poursuivis ; le poursuivant qui
 * s'arrête quitte la chasse pour les manches suivantes (il est déjà compté dans CE recalcul, comme
 * Sigrid dans l'exemple). Si la Distance reste ≤ 0, les poursuivis sont rejoints — le RAW n'ouvre la
 * manœuvre qu'une fois « pour ce Round ».
 */
function recalcul(seq: PursuitSequence, p: PursuitPayload, arreteId: string | undefined, log: EntreeDuJournal[]): SequenceVerdict<PursuitPayload> {
  const pris = p.pris!;
  const fleeing = pris.fleeing.filter((r) => r.id !== pris.laggard.id);
  const delta = deltaOf(seq, { fleeing, pursuers: pris.pursuers });
  const distance = pris.distanceAvant + delta;
  // LDB 15 l.100-102
  log.push(entreeDeCompte({ flux: 'poursuite', quoi: 'recalcul', sans: { id: pris.laggard.id, nom: pris.laggard.label }, ecart: delta, distance, evasion: p.escapeAt }));
  // Sorties de course : le sacrifié, et le poursuivant qui s'est arrêté.
  const enCourse = (camp: readonly CoureurDePoursuite[], sorti: string | undefined) => camp.filter((c) => c.id !== sorti);
  const suite: PursuitPayload = {
    ...p, distance, fuyards: enCourse(p.fuyards, pris.laggard.id), poursuivants: enCourse(p.poursuivants, arreteId),
    abandonnes: [...p.abandonnes, { id: pris.laggard.id, ...(arreteId ? { face: arreteId } : {}) }], phase: 'course', pris: undefined,
  };
  if (pursuitOutcome(distance, p.escapeAt) === 'caught') return { suite: 'fin', issue: 'caught', chargeUtile: suite, log };
  if (!suite.poursuivants.length || pursuitOutcome(distance, p.escapeAt) === 'escaped') return { suite: 'fin', issue: 'escaped', chargeUtile: suite, log };
  return { suite: 'poursuivre', chargeUtile: suite, log };
}

/** DÉNOUEMENT de la poursuite (l.94) — l'état est déjà retiré : on ne fait que raconter et enchaîner. */
function pursuitSettle(get: Get, set: Set, seq: PursuitSequence, outcome: string): void {
  const p = seq.chargeUtile;
  const s = get();
  // LDB 15 l.94. La borne de manches vaut les poursuivis semés : valeur maison, #511.
  const issue: IssueDePoursuite = outcome === 'escaped' || outcome === SEQUENCE_BORNE ? 'escaped' : outcome === 'abandon' ? 'abandon' : 'caught';
  const role = roleDansLaPoursuite(s, p);
  s.ecrireAuJournal(entreeDeJalon({ flux: 'poursuite', moment: 'cloture', role, issue }));
  if (!p.suite) return;
  const ids = (camp: readonly CoureurDePoursuite[]) => camp.map((c) => c.id);
  // Une fuite abandonnée fait face, une poursuite abandonnée laisse sa proie. LDB 15 l.94
  const rejoints = issue === 'caught' || (issue === 'abandon' && role === 'fleeing');
  const verdict: VerdictDePoursuite = { rejoints, fuyards: ids(p.fuyards), poursuivants: ids(p.poursuivants), abandonnes: p.abandonnes };
  jouerLesClotures(get, set, [{ ...p.suite, verdict }]);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [PURSUIT_MOVE_KIND, PURSUIT_CHOICE_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Applier de la BANDE de manche : l'issue est GLOBALE, le réducteur de séquence compare tous les DR à la clôture ;
     *  chaque dé est dit par sa rangée. */
    [PURSUIT_MOVE_KIND]: () => ({}),
    /** Applier de l'étape de DÉCISION (l.94) : il n'applique rien, la voie choisie est lue par le réducteur de clôture
     *  (`closeDecision`). */
    [PURSUIT_CHOICE_KIND]: () => ({}),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    ouvrirLaRencontre: (get, _set, { encounter, verdict }) => { if (verdict.rejoints) get().lancerLeCombat(encounter); },
  },
  sequences: {
    [PURSUIT_SEQUENCE]: {
      manche: (get, seq) => pursuitRoundFactory(get, seq),
      clore: (ctx) => pursuitClose(ctx),
      denouer: (get, set, seq, outcome) => pursuitSettle(get, set, seq, outcome),
      // `pursuitSettle` joue l'issue `abandon`.
      abandon: (seq, { etat: s }) => ({
        label: t(roleDansLaPoursuite(s, seq.chargeUtile) === 'pursuing' ? 'pursuit.abandonPoursuite' : 'pursuit.abandonFuite'),
        title: t(roleDansLaPoursuite(s, seq.chargeUtile) === 'pursuing' ? 'pursuit.abandonPoursuiteTitre'
          : seq.chargeUtile.suite ? 'pursuit.abandonFuiteCombatTitre' : 'pursuit.abandonFuiteTitre'),
        issue: 'abandon',
      }),
    },
  },
} satisfies FragmentDeTables;
