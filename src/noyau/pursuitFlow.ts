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
 * GROUPE), rangée AUTO-ROULÉE à la construction sinon (coureur conduit par l'IA, cadence Auto/Rapide). On compare (l.93) le DR le plus BAS des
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
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import type { Combatant } from '../engine/types';
import {
  enCourse,
  FIN_DE_POURSUITE,
  porteurs,
  alaCourse,
  rangeeDeCourse,
  roleDansLaPoursuite,
  tenuParUnSiege,
  type CampsDePoursuite,
  type CoureurDePoursuite,
  type CoureurEnCourse,
  type SuiteDePoursuite,
  competenceDe,
  milieuxDeLaCourse,
  mouvementPar,
  type JeuLu,
} from './coureurs';
import { jouerLesClotures } from './effets/suites';
import { ouvrirLaPoursuiteComplexe, regleDeLaCourse, type DepartDuPlateau } from './poursuiteComplexe';
import { ouvrirLaCourseDObstacles } from './poursuiteParObstacles';
import { nomDe } from '../engine/nom';
import type { Get, Set } from './flowTypes';
import { entrepris } from './gardesDuTest';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { ficheDuVivant } from './monde/spawn';
import type { LivingRef } from '../engine/possession';
import { jetSurfaced } from './sieges';
import { bandStep, bandRowOfStep, choiceStep, dieStep, makeBandFactory } from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import {
  pursuitOutcome,
  pursuitMoveBonus,
  pursuitLaggard,
  npcSacrificeChoice,
  npcPursuerChoice,
  PURSUIT_ESCAPE_DISTANCE,
  type PursuitPolicy,
  type PursuitRunner,
  poursuivisRejoints,
  adversaireAGener,
  DR_DE_LA_GENE,
  meneurDeLaManche,
} from '../engine/pursuit';
import type { EpreuveDePoursuite } from '../data/schemas/grammaire/poursuite';
import { trouveDans } from '../engine/milieux';
import { testDeRegle } from '../engine/reglesChiffrees';
import { peutTenter, type TestDesigne } from '../engine/skills';
import { catalogueDu } from '../engine/catalogueDu';
import { avecSigne } from '../lib/avecSigne';
import { startSequence, sequenceScoreOf } from './sequenceCore';
import { SEQUENCE_MAX_ROUNDS, type SequenceRound, type SequenceState, type SequenceVerdict, type MancheClose } from './sequenceContract';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { CascadeStep } from './pendings/cascade';
import type { Jeu } from './etat';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { stepDetail, stepManche, stepPrecision, idDansLaSequence } from './rollSeam';
import type { PlayerText } from '../i18n/playerText';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDeCompte, entreeDeGeste, entreeDeJalon, entreeDeRefus, type Designe, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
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
   *  fiche par `ficheDuVivant`, qui leur pose leur identité de course. */
  foes: LivingRef[];
  /** Rencontre ouverte au RATTRAPAGE (Distance ≤ 0) — combat. Absente : la poursuite se dénoue au récit. */
  encounter?: string;
  /** Ce que joue le dénouement à la place de `encounter`. LSS 35 l.77 */
  suite?: SuiteDePoursuite;
  /** Les ops que subit chaque héros rejoint, sans rencontre. Salzenmund 65 l.66 */
  rattrapes?: GameOp[];
  /** Les dialogues qu'ouvre son issue, les poursuivis rejoints ou les poursuivants semés, sans rencontre. EDO 44 l.69 */
  recit?: { rejoints: string; semes: string };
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

/** Un rattrapage gelé le temps des décisions (l.94) : les DR TOTAUX de la manche par camp et
 *  la Distance d'AVANT la manche — le recalcul (d) rejoue l'étape 3 sur cette même Distance. */
interface PursuitPris {
  laggard: PursuitRunner;
  fleeing: PursuitRunner[];
  pursuers: PursuitRunner[];
  distanceAvant: number;
}

/** CHARGE UTILE de la séquence de poursuite (le socle la transporte sans jamais la lire). */
export interface PursuitPayload extends CampsDePoursuite {
  distance: number;
  escapeAt: number;
  policy: PursuitPolicy;
  /** Numéro de MANCHE DE COURSE (les fenêtres de décision n'en consomment pas). */
  manche: number;
  /** Ce que la prochaine fenêtre met en jeu : la course, l'une des deux décisions de l.94, ou l'Obstacle du meneur (l.117). */
  phase: 'terrain' | 'course' | 'choix-fuyards' | 'choix-poursuivants' | 'obstacle';
  /** L'épreuve de la manche, tirée du lieu ; absente, la manche se court. LDB 15 l.117 */
  epreuve?: string;
  /** Le coureur qu'un adversaire gêne à la manche suivante. LDB 15 l.115 */
  gene?: string;
  /** Le meneur de la manche, et ceux de l'autre camp qu'il peut gêner. LDB 15 l.115 */
  meneur?: { id: string; adversaires: string[] };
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
const DE_DU_TERRAIN = 'terrainDePoursuite';

/** La DISTANCE en cours, telle que les TITRES DE MANCHE la précisent (`SequenceRound.title`). */
const distanceDite = (p: PursuitPayload): PlayerText => t('pursuit.titreDistance', { distance: Math.max(0, p.distance), evasion: p.escapeAt });

/** La poursuite EN COURS (charge utile de la séquence), ou `null` — lecture partagée avec l'UI. */
export function pursuitOf(s: Jeu): PursuitPayload | null {
  const seq = s.sequence as PursuitSequence | null;
  return seq && seq.definition === PURSUIT_SEQUENCE ? seq.chargeUtile : null;
}

/** Les épreuves que la règle prête à une manche, selon le lieu. LDB 15 l.117 */
const epreuvesDuCatalogue = (cat: Catalogue): readonly EpreuveDePoursuite[] => entreeDe('regles', 'poursuite', cat)?.epreuvesDePoursuite?.epreuves ?? [];

/** Les épreuves du lieu parmi lesquelles se tire une manche, dès la deuxième, sous leur règle optionnelle. LDB 15 l.117 */
function epreuvesDuLieu(s: JeuLu, p: PursuitPayload): readonly EpreuveDePoursuite[] {
  if (!regleActive('poursuite-epreuves-du-terrain', catalogueDu(s))) return [];
  const role = roleDansLaPoursuite(s, p);
  const milieux = milieuxDeLaCourse(s, porteurs(s, p, role === 'fleeing' ? p.fuyards : p.poursuivants)[0]);
  return epreuvesDuCatalogue(catalogueDu(s)).filter((e) => !e.milieux || trouveDans(milieux, e.milieux, catalogueDu(s)));
}

/** La poursuite `p` rendue à sa manche suivante, dont le terrain se tire d'abord quand le lieu porte plusieurs épreuves.
 *  LDB 15 l.117 */
function reprendreLaCourse(s: JeuLu, p: PursuitPayload): PursuitPayload {
  const possibles = epreuvesDuLieu(s, p);
  return possibles.length > 1 ? { ...p, epreuve: undefined, phase: 'terrain' } : { ...p, epreuve: possibles[0]?.id, phase: 'course' };
}

/** Les Compétences au choix de `h` à l'`epreuve` ; en selle ou à l'attelage, sa Compétence de Mouvement
 *  (`undefined`) tient lieu de celle d'une course à pied. LDB 15 l.92, l.117 */
function voiesDeLEpreuve(s: JeuLu, h: Combatant, skill: string, epreuve: EpreuveDePoursuite | undefined): TestDesigne[] | undefined {
  if (!epreuve || epreuve.course) return undefined;
  const aPied = competenceDe(s, 'a-pied');
  const porte = mouvementPar(s, h, skill) !== aPied;
  const voies = epreuve.skills.filter((id) => !porte || id !== aPied).map((id): TestDesigne => ({ skill: { id } })).filter((v) => peutTenter(alaCourse(h), v, catalogueDu(s)));
  return voies.length ? voies : undefined;
}

/** Ouvre une manche de COURSE : UNE bande, une RANGÉE par coureur (LDB 15 l.92). `undefined` sans
 *  coureur. La POSSESSION est posée par le mint (`bandStep`) : plusieurs coureurs → fenêtre de GROUPE
 *  (l.92, « tout participant » — sans elle l'arbitre rend `undefined` et l'invité ne verrait jamais la
 *  manche où se tient son Test), un seul coureur → SON `actorId`. */
function pursuitRoundBand(get: Get, p: PursuitPayload): BuiltCascadeStep | undefined {
  const s = get();
  const epreuve = epreuvesDuCatalogue(s.catalogue).find((e) => e.id === p.epreuve);
  const label = epreuve ? dataLabel(epreuve.label) : testSkillLabel({ skill: { id: p.skill } }, s.catalogue);
  const participants = (['fleeing', 'pursuing'] as const).flatMap((role) => enCourse(s, p, role).map((c) => rangeeDeCourse(s, c.porteur, role, p.skill, {
    voies: c.teste ? [c.teste] : voiesDeLEpreuve(s, c.porteur, p.skill, epreuve),
    ...(c.id === p.gene ? { enPlus: [{ label: t('ecran.jet.gene'), dr: DR_DE_LA_GENE, famille: 'circonstance' as const, ref: { category: 'regles' as const, id: 'poursuite' } }] } : {}),
  })));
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

/** Le héros `h` peut-il courir ? */
const peutCourir = (h: Combatant): boolean => !h.dead && !h.outOfRencontre;

/** Pourquoi la poursuite ne démarre pas : aucun adversaire ou aucun coureur ; `null` sinon. PUR. */
export const refusDeLaPoursuite = (heros: readonly Combatant[], foes: readonly unknown[]): RaisonDuRefus | null =>
  (foes.length && heros.some(peutCourir) ? null : { motif: 'poursuiteSansParticipant' });

/** Démarre une poursuite terrestre (Effet `startPursuit`, op `poursuiteDeRoute`) entre les `heros` et les figurants de `spec`. */
export function startGroundPursuit(get: Get, set: Set, spec: PursuitSpec, heros: readonly Combatant[] = get().party): void {
  const s = get();
  const refus = refusDeLaPoursuite(heros, spec.foes);
  if (refus) return void s.ecrireAuJournal(entreeDeRefus(refus));
  const groupe = heros.filter(peutCourir).map((h) => ({ id: h.id }));
  const fiches = spec.foes.map((f, i) => ficheDuVivant(f, `foe-${i + 1}`, s.catalogue));
  const adversaires = fiches.map(({ id }) => ({ id }));
  const [fuyards, poursuivants] = spec.partyRole === 'pursuing' ? [adversaires, groupe] : [groupe, adversaires];
  ouvrirLaPoursuite(get, set, {
    fuyards, poursuivants, fiches, distance: spec.distance, escapeAt: spec.escapeAt, skill: spec.skill, policy: spec.policy,
    suite: spec.suite ?? (spec.encounter ? { verbe: 'ouvrirLaRencontre', encounter: spec.encounter } : spec.recit ? { verbe: 'direLaPoursuite', ...spec.recit } : spec.rattrapes ? { verbe: 'subirLeRattrapage', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: spec.rattrapes } }, label: refLabel('regles', { id: 'poursuite' }, undefined, s.catalogue) } : undefined),
  });
}

/** Ouvre la poursuite entre deux camps de coureurs : par ses Obstacles sous la règle qui en porte la table
 *  (`ouvrirLaCourseDObstacles`), par la position de chacun sous celle qui en porte la course (`ouvrirLaPoursuiteComplexe`),
 *  partie du `plateau` qui l'a mesurée, sinon la séquence de sa Distance, puis sa première manche. `skill` : la Compétence de
 *  Mouvement à pied, celle de la règle par défaut. LDB 15 l.90-92 ; CRB 032 l.79-126 */
export function ouvrirLaPoursuite(
  get: Get, set: Set,
  { fuyards, poursuivants, fiches, distance: depart, escapeAt = PURSUIT_ESCAPE_DISTANCE, skill, policy, suite, plateau }:
    Pick<PursuitPayload, 'fuyards' | 'poursuivants' | 'fiches' | 'distance' | 'suite'> & Partial<Pick<PursuitPayload, 'escapeAt' | 'skill' | 'policy'>> & { plateau?: DepartDuPlateau },
): void {
  const s = get();
  const camps: CampsDePoursuite = {
    fuyards, poursuivants, abandonnes: [], skill: skill ?? testDeRegle('poursuite', 'a-pied', s.catalogue).skill!.id, ...(fiches ? { fiches } : {}), ...(suite ? { suite } : {}),
  };
  if (entreeDe('regles', 'poursuite', s.catalogue)?.obstaclesDePoursuite) return ouvrirLaCourseDObstacles(get, set, camps);
  const politique: PursuitPolicy = { ...PURSUIT_POLICY_DEFAUT, ...policy };
  if (regleDeLaCourse(s.catalogue)) return ouvrirLaPoursuiteComplexe(get, set, camps, { distance: depart, escapeAt, policy: politique, ...(plateau ? { depart: plateau } : {}) });
  // Distance de départ bornée dans la course (1 .. escapeAt−1) — hors bornes = déjà rattrapé/semé.
  const distance = Math.max(1, Math.min(escapeAt - 1, Math.round(depart)));
  const chargeUtile: PursuitPayload = {
    ...camps, distance, escapeAt,
    policy: politique,
    manche: 0, phase: 'course',
  };
  s.ecrireAuJournal(entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', role: roleDansLaPoursuite(s, chargeUtile), distance, evasion: escapeAt }));
  startSequence(get, set, {
    definition: PURSUIT_SEQUENCE,
    // FORMULES DE SCORE EN DONNÉE (l.93) : les poursuivis comptent leur DR le plus BAS, les
    // poursuivants le plus HAUT — le socle applique, ce module ne compare pas à la main.
    // Le terrain se tire dans sa propre fenêtre, avant chaque manche.
    parametres: { score: { fleeing: 'min', pursuers: 'max' }, ...(regleActive('poursuite-epreuves-du-terrain', s.catalogue) ? { maxRounds: 2 * SEQUENCE_MAX_ROUNDS } : {}) },
    chargeUtile,
  });
}

/** Ouvre une manche : la fabrique DÉCLARÉE au socle. Une manche de COURSE est une bande ; une manche de
 *  DÉCISION (l.94) est une étape de choix portée par un héros du camp qui décide. */
function pursuitRoundFactory(get: Get, seq: PursuitSequence): SequenceRound<PursuitPayload> | undefined {
  const p = seq.chargeUtile;
  if (p.phase === 'terrain') {
    const de = dieStep({
      id: idDansLaSequence(get, 'pursuit-terrain'), kind: DE_DU_TERRAIN, icon: 'voyage/a-pied', label: t('step.poursuite.terrain'), worldOwner: true,
      spec: { n: 1, sides: epreuvesDuLieu(get(), p).length }, stake: combatStakeRef('poursuite-manche', { values: { distance: p.distance, evasion: p.escapeAt } }, get().catalogue),
    });
    return de && { title: stepPrecision(t('pursuit.titreManche', { n: p.manche + 1 }), distanceDite(p)), icon: 'voyage/a-pied', steps: [de] };
  }
  if (p.phase === 'course') {
    // Le rang de MANCHE DE COURSE avance ici et repart avec la charge utile (le socle l'applique) : les
    // fenêtres de décision de l.94 n'en consomment aucun.
    const manche = p.manche + 1;
    const couru: PursuitPayload = { ...p, manche };
    const band = pursuitRoundBand(get, couru);
    if (!band) return undefined;
    return {
      title: stepPrecision(t('pursuit.titreManche', { n: manche }), distanceDite(p)),
      icon: 'voyage/a-pied',
      steps: [band],
      chargeUtile: couru,
    };
  }
  if (p.phase === 'obstacle') {
    const step = choixDuMeneur(get, p);
    return step && { title: stepPrecision(t('pursuit.titreManche', { n: p.manche }), distanceDite(p)), icon: 'voyage/a-pied', steps: [step] };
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
  const camp = porteurs(s, p, p.fuyards).filter((h) => jetSurfaced(s, h));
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
      // AA 82 l.10
      ...camp.filter((h) => h.id !== pris.laggard.id).map((h) => ({ key: `laisser:${h.id}`, label: t('opt.seSacrifie', { who: nomDe(h) }), detail: t('opt.seSacrifieDetail') })),
      { key: 'affronter', label: t('opt.affronter'), detail: t('opt.affronterDetail') },
    ],
    defaultChoice: 'affronter',
  });
}

/** DÉCISIONS (b)+(c) des poursuivants, l.94 — une voie par poursuivant qui peut s'arrêter, plus
 *  l'abandon pur et simple du retardataire. */
function choixPoursuivants(get: Get, p: PursuitPayload, pris: PursuitPris): BuiltCascadeStep | undefined {
  const s = get();
  const camp = porteurs(s, p, p.poursuivants);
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
    defaultChoice: 'ignorer',
  });
}

/** L'Obstacle que le meneur de la manche peut créer devant un adversaire. LDB 15 l.115 */
function choixDuMeneur(get: Get, p: PursuitPayload): BuiltCascadeStep | undefined {
  const s = get();
  const { id, adversaires } = garanti(p.meneur, PURSUIT_SEQUENCE, 'meneur de la manche');
  const [meneur] = porteurs(s, p, [{ id }]);
  return meneur && choiceStep({
    id: `pursuit-${p.manche}-obstacle`, kind: PURSUIT_CHOICE_KIND, icon: 'voyage/a-pied', label: t('step.poursuite.gener', { nom: nomDe(meneur) }), actorId: id,
    options: [
      ...porteurs(s, p, adversaires.map((x) => ({ id: x }))).map((h) => ({ key: `gener:${h.id}`, label: t('opt.poursuite.gener', { nom: nomDe(h) }), detail: t('opt.poursuite.generDetail', { dr: avecSigne(DR_DE_LA_GENE) }) })),
      { key: 'personne', label: t('opt.poursuite.nePasGener') },
    ],
    defaultChoice: 'personne', stakeRule: { category: 'regles', id: 'poursuite' },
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
    stake: garanti(step.stake, step.id, 'enjeu de la manche'),
    meta: { round: Number(monoPursuitRound(step)) },
  }),
});

/** Les deux camps de la manche, DR totaux compris (Test, et bonus de vitesse l.105-108 quand la manche se court, l.117). */
function campsOf(get: Get, p: PursuitPayload, done: MancheClose): { fleeing: PursuitRunner[]; pursuers: PursuitRunner[] } {
  const s = get();
  const drDesRangees = new Map(done.participants.filter((e) => e.kind === PURSUIT_MOVE_KIND).flatMap((e) => (e.participants ?? []).map((r) => [r.id, r.result?.sl ?? 0] as const)));
  const camps = { fleeing: enCourse(s, p, 'fleeing'), pursuers: enCourse(s, p, 'pursuing') };
  const epreuve = epreuvesDuCatalogue(s.catalogue).find((e) => e.id === p.epreuve);
  // Plus lent de la course = min des Mouvements de TOUS les participants.
  const slowest = Math.min(...[...camps.fleeing, ...camps.pursuers].map((c) => c.movement));
  const total = (camp: readonly CoureurEnCourse[]): PursuitRunner[] => camp.map((c) => ({ id: c.id, label: c.label, movement: c.movement, total: (drDesRangees.get(c.id) ?? 0) + (!epreuve || epreuve.course ? pursuitMoveBonus(c.movement, slowest) : 0) }));
  return { fleeing: total(camps.fleeing), pursuers: total(camps.pursuers) };
}

/** Variation de Distance d'une manche (l.93) — par les FORMULES DE SCORE déclarées en donnée. */
function deltaOf(seq: PursuitSequence, camps: { fleeing: PursuitRunner[]; pursuers: PursuitRunner[] }): number {
  const totaux = (rs: PursuitRunner[]) => rs.map((r) => r.total);
  return sequenceScoreOf(seq.parametres.score?.fleeing, totaux(camps.fleeing))
    - sequenceScoreOf(seq.parametres.score?.pursuers, totaux(camps.pursuers));
}

/** RÉDUCTEUR DE CLÔTURE (enregistré sous `pursuit`) : lit les rangées closes,
 *  actualise la Distance (l.93), juge l'issue (l.94) et route les décisions de rattrapage. Ne mute rien. */
function pursuitClose(ctx: { get: Get; seq: PursuitSequence; mancheClose: MancheClose }): SequenceVerdict<PursuitPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  if (p.phase === 'terrain') {
    const { total } = garanti(mancheClose.participants.find((e) => e.kind === DE_DU_TERRAIN)?.de?.result, PURSUIT_SEQUENCE, 'dé du terrain');
    return { suite: 'poursuivre', chargeUtile: { ...p, phase: 'course', epreuve: epreuvesDuLieu(get(), p)[total - 1].id } };
  }
  if (p.phase === 'obstacle') return closeObstacle(get, p, mancheClose);
  if (p.phase !== 'course') return closeDecision(get, seq, mancheClose);

  const log: EntreeDuJournal[] = [];
  const camps = campsOf(get, p, mancheClose);
  const delta = deltaOf(seq, camps);
  const distance = p.distance + delta;
  log.push(entreeDeCompte({ flux: 'poursuite', quoi: 'manche', manche: p.manche, ecart: delta, distance, evasion: p.escapeAt }));
  const outcome = pursuitOutcome(distance, p.escapeAt);
  if (outcome === 'ongoing') return apresLaManche(get, { ...p, distance, phase: 'course' }, camps, log);
  if (outcome === 'escaped') return { suite: 'fin', issue: 'escaped', chargeUtile: { ...p, distance }, log };

  // RATTRAPÉS (l.94) — le camp des poursuivis décide d'abord.
  const laggard = pursuitLaggard(camps.fleeing);
  const apres: PursuitPayload = { ...p, distance, pris: laggard ? { laggard, fleeing: camps.fleeing, pursuers: camps.pursuers, distanceAvant: p.distance } : undefined };
  if (!laggard) return { suite: 'fin', issue: 'caught', chargeUtile: apres, log };
  if (tenuParUnSiege(get(), p, p.fuyards)) return { suite: 'poursuivre', chargeUtile: { ...apres, phase: 'choix-fuyards' }, log };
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

/** La course continue : sous « Esquive-moi ça ! », le meneur de la manche, parmi les coureurs restants de `camps`, gêne un
 *  adversaire ; son siège le choisit, sinon `adversaireAGener`. LDB 15 l.115 */
function apresLaManche(get: Get, p: PursuitPayload, camps: { fleeing: PursuitRunner[]; pursuers: PursuitRunner[] }, log: EntreeDuJournal[]): SequenceVerdict<PursuitPayload> {
  const s = get();
  const suite = reprendreLaCourse(s, { ...p, gene: undefined, meneur: undefined });
  const meneur = regleActive('poursuite-esquive-moi-ca', s.catalogue) ? meneurDeLaManche([...camps.fleeing, ...camps.pursuers]) : undefined;
  if (!meneur) return { suite: 'poursuivre', chargeUtile: suite, log };
  const [camp, adversaires] = camps.fleeing.includes(meneur) ? ['poursuivants', camps.pursuers] as const : ['poursuivis', camps.fleeing] as const;
  if (tenuParUnSiege(s, p, [{ id: meneur.id }])) return { suite: 'poursuivre', chargeUtile: { ...suite, phase: 'obstacle', meneur: { id: meneur.id, adversaires: adversaires.map((r) => r.id) } }, log };
  return gener(s, suite, { id: meneur.id, nom: meneur.label }, adversaireAGener(camp, adversaires), log);
}

/** Le meneur `qui` gêne `cible` à la manche suivante. LDB 15 l.115 */
function gener(s: JeuLu, p: PursuitPayload, qui: Designe, cible: Pick<PursuitRunner, 'id' | 'label'> | undefined, log: EntreeDuJournal[]): SequenceVerdict<PursuitPayload> {
  if (cible) log.push(entreeDeGeste(qui, { verbe: 'gener', cible: { id: cible.id, nom: cible.label }, dr: DR_DE_LA_GENE }));
  return { suite: 'poursuivre', chargeUtile: reprendreLaCourse(s, { ...p, gene: cible?.id, meneur: undefined }), log };
}

/** Clôture du choix du meneur (`choixDuMeneur`). LDB 15 l.115 */
function closeObstacle(get: Get, p: PursuitPayload, done: MancheClose): SequenceVerdict<PursuitPayload> {
  const s = get();
  const { id } = garanti(p.meneur, PURSUIT_SEQUENCE, 'meneur de la manche');
  const chosen = done.participants.find((e) => e.kind === PURSUIT_CHOICE_KIND)?.chosen;
  const nomme = (x: string) => garanti(porteurs(s, p, [{ id: x }])[0], x, 'coureur');
  const vise = chosen?.startsWith('gener:') ? nomme(chosen.slice('gener:'.length)) : undefined;
  return gener(s, p, { id, nom: nomDe(nomme(id)) }, vise && { id: vise.id, label: nomDe(vise) }, []);
}

/** Étape (b)/(c) : le camp des poursuivants décide — fenêtre de CHOIX si un siège y tient un
 *  coureur, POLITIQUE sinon. Puis le recalcul (d). */
function decisionPoursuivants(get: Get, seq: PursuitSequence, p: PursuitPayload, log: EntreeDuJournal[]): SequenceVerdict<PursuitPayload> {
  const pris = p.pris!;
  if (tenuParUnSiege(get(), p, p.poursuivants)) return { suite: 'poursuivre', chargeUtile: p, log };
  const choix = npcPursuerChoice(p.policy, pris.laggard, pris.pursuers);
  if (choix.go === 'ignorer') {
    // LDB 15 l.94
    log.push(entreeDeGeste(null, { verbe: 'poursuite', choix: 'ignorer', camp: 'adversaires', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
    return recalcul(get, seq, p, undefined, log);
  }
  // LDB 15 l.94
  log.push(entreeDeGeste({ id: choix.who.id, nom: choix.who.label }, { verbe: 'poursuite', choix: 'affronter', camp: 'adversaires', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
  return recalcul(get, seq, p, choix.who.id, log);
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
    return recalcul(get, seq, p, undefined, log);
  }
  const whoId = chosen.slice('arreter:'.length);
  const who = garanti(pris.pursuers.find((r) => r.id === whoId), whoId, 'poursuivant qui s’arrête');
  // LDB 15 l.94
  log.push(entreeDeGeste({ id: who.id, nom: who.label }, { verbe: 'poursuite', choix: 'affronter', camp: 'groupe', retardataire: { id: pris.laggard.id, nom: pris.laggard.label } }));
  return recalcul(get, seq, p, whoId, log);
}

/**
 * RECALCUL (d) de la Distance après l'abandon du plus lent (exemple l.100-102) : l'étape 3 se REJOUE
 * sur la Distance d'AVANT la manche, le sacrifié retiré du pool des poursuivis ; le poursuivant qui
 * s'arrête quitte la chasse pour les manches suivantes (il est déjà compté dans CE recalcul, comme
 * Sigrid dans l'exemple). Si la Distance reste ≤ 0, les poursuivis sont rejoints — le RAW n'ouvre la
 * manœuvre qu'une fois « pour ce Round ».
 */
function recalcul(get: Get, seq: PursuitSequence, p: PursuitPayload, arreteId: string | undefined, log: EntreeDuJournal[]): SequenceVerdict<PursuitPayload> {
  const pris = p.pris!;
  const fleeing = pris.fleeing.filter((r) => r.id !== pris.laggard.id);
  const delta = deltaOf(seq, { fleeing, pursuers: pris.pursuers });
  const distance = pris.distanceAvant + delta;
  // LDB 15 l.100-102
  log.push(entreeDeCompte({ flux: 'poursuite', quoi: 'recalcul', sans: { id: pris.laggard.id, nom: pris.laggard.label }, ecart: delta, distance, evasion: p.escapeAt }));
  // Sorties de course : le sacrifié, et le poursuivant qui s'est arrêté.
  const restent = (camp: readonly CoureurDePoursuite[], sorti: string | undefined) => camp.filter((c) => c.id !== sorti);
  const suite: PursuitPayload = {
    ...p, distance, fuyards: restent(p.fuyards, pris.laggard.id), poursuivants: restent(p.poursuivants, arreteId),
    abandonnes: [...p.abandonnes, { id: pris.laggard.id, ...(arreteId ? { face: arreteId } : {}) }], phase: 'course', pris: undefined,
  };
  if (pursuitOutcome(distance, p.escapeAt) === 'caught') return { suite: 'fin', issue: 'caught', chargeUtile: suite, log };
  if (!suite.poursuivants.length || pursuitOutcome(distance, p.escapeAt) === 'escaped') return { suite: 'fin', issue: 'escaped', chargeUtile: suite, log };
  return apresLaManche(get, suite, { fleeing, pursuers: pris.pursuers.filter((r) => r.id !== arreteId) }, log);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [PURSUIT_MOVE_KIND, PURSUIT_CHOICE_KIND, DE_DU_TERRAIN] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Applier de la BANDE de manche : l'issue est GLOBALE, le réducteur de séquence compare tous les DR à la clôture ;
     *  chaque dé est dit par sa rangée. */
    [PURSUIT_MOVE_KIND]: entrepris(() => ({})),
    /** Applier de l'étape de DÉCISION (l.94) : il n'applique rien, la voie choisie est lue par le réducteur de clôture
     *  (`closeDecision`). */
    [PURSUIT_CHOICE_KIND]: () => ({}),
    /** Le dé du terrain se lit à la clôture (`pursuitClose`). LDB 15 l.117 */
    [DE_DU_TERRAIN]: () => ({}),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    subirLeRattrapage: (get, set, { flow, label, verdict }) => jouerLesClotures(get, set, poursuivisRejoints(verdict).map((heroId) => ({ verbe: 'reprendreFlow', flow, label, porteur: { heroId } }))),
    direLaPoursuite: (get, set, { rejoints, semes, verdict }) => jouerLesClotures(get, set, [{ verbe: 'reprendreFlow', flow: { kind: 'effet', effet: { type: 'startDialogue', dialogue: { id: poursuivisRejoints(verdict).length ? rejoints : semes } } } }]),
    ouvrirLaRencontre: (get, _set, { encounter, verdict }) => { if (poursuivisRejoints(verdict).length) get().lancerLeCombat(encounter, undefined, { poursuite: verdict, ...(verdict.rejoints ? {} : { noSurprise: true }) }); },
  },
  sequences: {
    [PURSUIT_SEQUENCE]: {
      manche: (get, seq) => pursuitRoundFactory(get, seq),
      clore: (ctx) => pursuitClose(ctx),
      ...FIN_DE_POURSUITE,
    },
  },
} satisfies FragmentDeTables;
