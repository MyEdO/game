/**
 * L'ACTE DE SOIN DE L'INFIRMERIE (#3612) : l'acte qu'elle tient (`acteDeLInfirmerie`), le soin que cet acte pose sur le
 * patient courant (`soinDeLActe`) et le refus de l'acte hors combat (`refusDeLActeALInfirmerie`). PUR, module FEUILLE : il
 * ne lit que le moteur, la ligne de jet (`ligneDeJet`) et la bourse ; `transitionDuJeu` le compose sans tirer aucun flux.
 * L'étape qui joue le soin vit dans `combat/etapeDuSoin`, ses conséquences dans `medicFlow`.
 */
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Combatant, Difficulty, LigneDeSource, Trauma } from '../engine/types';
import type { IdDeHerosPlace, IdDePlaieDeLOperation } from './designations';
import { garanti } from '../lib/garanti';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { type FlowStakeId, type SkillRef } from '../data';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { sourcesDAvantage } from '../engine/porteeDUnTest';
import { conditionsTenues } from './soldeDuJet';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { cibleDe } from '../engine/tests';
import { probabiliteDeReussite } from '../engine/probabilitesDeTest';
import { maxBy } from '../engine/pick';
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { peutTenter, testValue, type SupportDetail } from '../engine/skills';
import { catalogueDu } from '../engine/catalogueDu';
import { testeurPrevu } from './jetDeGroupe';
import { bonusDe } from '../engine/characteristics';
import {
  acteDuBandage,
  actePanse,
  actesDeSoin,
  BANDAGES,
  soinSansTest,
  porteDesBandages,
  besoinDuMode,
  difficulteDuSoin,
  estUnAnimal,
  HEAL_SKILL,
  hasSurgerySkill,
  IDS_DU_TEST_DE_SOIN,
  isHealable,
  raisonDeModeDeSoin,
  refusDesFournitures,
  refusDuTestDeSoin,
  estActeImmediat,
  testDeSoinDe,
  voiesDuRemede,
  type HealMode,
  type ParametresDeSoin,
  type TestDeSoin,
} from '../engine/healing';
import type { Flow } from '../engine/flowCore';
import { extractionDe, surgeryTraumas, recoverableTraumas } from '../engine/trauma';
import type { Money } from '../engine/money';
import { refusDuMontant } from './bourseFlow';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { PorteeDeCotisation } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { SoinDeclare, SoinPret } from './pendings/soin';
import { placeDuHeros } from './compagnies';
import {
  actorIn,
  betesHorsRencontre,
  porteurParId,
  ecrireLePorteur,
} from './monde/combatants';
import { auChevetDe, estUnRemede, porteursDuSoin, remedeDe, remedesPour, traitementDuSoin, type Remede } from './remede';
import { porteurDeLObjet } from './monde/carrier';
import type { EtatDeConsommation } from './verdictDeConsommation';

/** PNJ soigneur payant (effet `medicalAid`) : sa compétence + son tarif PAR ACTE. La Compétence est
 *  une RÉFÉRENCE portant sa valeur de Test imprimée (`SkillRef`) — le PNJ n'a pas de fiche. */
export interface MedicNpc {
  id: string;
  label: NomDeDonnee;
  skill: SkillRef;
  soinAnimal?: number;
  intBonus: number;
  /** Le tarif de chaque acte, résolu à l'ouverture de l'infirmerie (`prixHorsChoix`). */
  acts: { act: HealMode; montant?: Money }[];
  /** Qui paie les actes : le groupe, ou la compagnie du groupe (`porteursDeLaCotisation`). */
  portee?: PorteeDeCotisation;
}

export interface MedicState {
  /** Absent = soins entre héros. */
  npc?: MedicNpc;
  /** Le héros qui soigne, choisi par le réglage `cascade.soigneur` ; absent : le meilleur du groupe (`bestHealerFor`). */
  soigneurId?: IdDeHerosPlace;
  /** Les soigneurs qui ont déjà agi dans le Round dont l'infirmerie tient le Test de sortie (`infirmerieDuRound`) ;
   *  absent hors d'un Round. MyEdO/game#7415 */
  soigneursDuRound?: readonly string[];
  /** Ceux qui ne soignent pas ici sans avoir agi : leur Action du Round va à leur propre État
   *  (`RepriseEntretienDesRounds.retenus`), ou un joueur les tient et le soin est d'office. MyEdO/game#7854 */
  retenus?: readonly string[];
  patientId: string | null;
  /** L'acte choisi (choix `infirmerie.acte`), tenu tant qu'il s'offre (`acteDeLInfirmerie`). */
  acte?: HealMode;
  /** La Blessure Critique choisie pour l'opération à venir (choix `infirmerie.plaie`, `plaiesDeLOperation`). */
  plaie?: IdDePlaieDeLOperation;
  /** L'opération étendue en cours, armée à sa première passe. LDB 10 l.182 ; LDB 18 l.120/179 */
  surgery?: {
    kind: ActeOperatoire;
    difficulty: Difficulty;
    healerId: string;
    healerName: PlayerText;
    skillValue: number;
    /** SOUTIEN (LDB 12) des assistants, déjà fondu dans `skillValue` — recopié sur chaque passe (affichage). */
    support?: SupportDetail;
    intBonus: number;
    /** La Blessure Critique visée, parmi `plaiesDeLOperation` ; absente quand l'opération n'en vise aucune (verrous
     *  d'État seuls). */
    traumaUid?: IdDePlaieDeLOperation;
    drCible: number;
    test: TestDeSoin;
    cumDR: number;
    /** La dernière passe a rompu le Test étendu, qui ne garde rien (`test-etendu-rupture`) : l'opération se ferme. CRB 076 l.113 */
    rompue?: true;
    /** Dernière passe appliquée. */
    last: { roll: number; sl: number };
  };
}

/** L'acte exige-t-il le Talent Chirurgie ? LDB 10 l.182 ; CRB 039 l.153 */
export const exigeUnChirurgien = (act: HealMode): boolean => act === 'chirurgie' || act === 'incision';

/** Le soigneur `c`, héros ou PNJ, pratique-t-il l'acte `act` ? Opérer et inciser exigent le Talent Chirurgie
 *  (`hasSurgerySkill`) ; la récupération d'usage est un simple Test étendu de Guérison. LDB 18 l.120/179 */
export const pratiqueLActe = (c: Combatant, act: HealMode, cat: Catalogue): boolean => !exigeUnChirurgien(act) || hasSurgerySkill(c, cat);

/** Les Tests qu'un héros jette d'office à l'infirmerie, dans l'ordre où ils s'offrent ; la Dextérité sous Bandages ne
 *  s'y prend qu'au réglage `cascade.test`. LDB 09 l.255-261 ; LDB 09 l.519-526 */
export const TESTS_DE_L_INFIRMERIE = ['guerison', 'soin-aux-animaux'] as const satisfies readonly TestDeSoin[];

/** Le soigneur du groupe pour l'acte `act` sur `patient`, soutenu par les autres (LDB 12 l.187-200), et le Test qu'il
 *  jette : le premier des `TESTS_DE_L_INFIRMERIE` qu'un héros qui pratique l'acte (`pratiqueLActe`) ouvre sur le patient
 *  (`refusDuTestDeSoin`) ; le héros `soigneurId` s'il le jette, sinon celui que le groupe propose (`testeurPrevu`). Sous le remède
 *  engagé `remede`, le Test est la plus sûre de ses voies (`voiesDuRemede`, `probabiliteDeReussite`). */
function bestHealerFor(s: EtatDesPatients, party: Combatant[], act: HealMode, patient: Combatant, soigneurId?: IdDeHerosPlace, remede?: Flow): { actor: Combatant; value: number; support?: SupportDetail; test: TestDeSoin } | null {
  const cat = catalogueDu(s);
  const choisi = (h: Combatant) => soigneurId === undefined || h.id === soigneurId;
  const ouvre = (h: Combatant, test: TestDeSoin) => pratiqueLActe(h, act, cat) && refusDuTestDeSoin(h, act, { test, bandages: false, remede }, patient, cat, party) === null;
  const premier = TESTS_DE_L_INFIRMERIE.find((x) => party.some((h) => ouvre(h, x)));
  const voies = remede ? voiesDuRemede(remede, patient, cat).map((v) => v.test) : premier ? [premier] : [];
  const soigneurs = voies.flatMap((test) => {
    const pool = party.filter((h) => ouvre(h, test));
    const best = testeurPrevu({ membres: pool.filter(choisi), soutiens: () => pool }, IDS_DU_TEST_DE_SOIN[test], cat);
    return best ? pool.filter((h) => h.id === best.id).map((actor) => ({ actor, value: best.value, support: best.support, test })) : [];
  });
  const chance = (x: (typeof soigneurs)[number]) =>
    probabiliteDeReussite(cibleDe(ligneDuSoigneur({ ...x, skill: x.value }, difficulteDuSoin(x.test, act, cat, patient, remede), s)), undefined, cat);
  const soigneur = soigneurs.length > 1 ? maxBy(soigneurs, chance)?.item : soigneurs[0];
  if (soigneur) return soigneur;
  // CRB 042 l.57. Même sans Guérison, un membre valide peut panser, ou administrer un remède sans Test de soin.
  const poseurs = party.filter((h) => choisi(h) && (remede ? ouvre(h, 'dexterite') && peutTenter(h, {}, cat) : poseurDeBandage(h, [...party, patient], act, cat)));
  const actor = poseurs.find((h) => !remede && porteDesBandages(h)) ?? poseurs[0];
  return actor ? { actor, value: testValue(actor, IDS_DU_TEST_DE_SOIN.dexterite, undefined, cat), test: 'dexterite' } : null;
}

/** Le membre `h` peut-il panser sans Test, par l'acte `act`, avec les Bandages d'un des `porteurs` ? CRB 042 l.57 ; LDB 18 l.309 */
export function poseurDeBandage(h: Combatant, porteurs: readonly Combatant[], act: HealMode, cat: Catalogue): boolean {
  return acteDuBandage(act, cat) && soinSansTest('dexterite', cat, null, act) && porteurs.some(porteDesBandages) && peutTenter(h, {}, cat);
}

/** Le soigneur du groupe `party` qui administre un remède à `patient` et ce remède : celui d'uid `fourniture`, sinon le
 *  premier qu'un membre peut administrer (`remedesPour`). */
function soigneurAuRemede(s: EtatDesPatients, party: Combatant[], patient: Combatant, soigneurId?: IdDeHerosPlace, fourniture?: string | null): (NonNullable<ReturnType<typeof bestHealerFor>> & { remede: Remede }) | null {
  for (const remede of remedesPour(s, porteursDuSoin(s, null, patient), patient)) {
    if (fourniture && remede.item.uid !== fourniture) continue;
    const soigneur = bestHealerFor(s, party, 'remede', patient, soigneurId, remede.flow);
    if (soigneur) return { ...soigneur, remede };
  }
  return null;
}

/** Le soigneur du groupe `party` pour l'acte `act` sur `patient` (`bestHealerFor`), le remède d'uid `fourniture` engagé ;
 *  `null` : personne. */
const soigneurDuGroupe = (s: EtatDesPatients, party: Combatant[], act: HealMode, patient: Combatant, soigneurId?: IdDeHerosPlace, fourniture?: string | null): (NonNullable<ReturnType<typeof bestHealerFor>> & { remede?: Remede }) | null =>
  (act === 'remede' ? soigneurAuRemede(s, party, patient, soigneurId, fourniture) : bestHealerFor(s, party, act, patient, soigneurId));

/** Les actes de soin qui se jouent en opération (`MedicState['surgery']`). */
export type ActeOperatoire = Extract<HealMode, 'chirurgie' | 'reeducation'>;

/** Enjeu servi par chaque opération étendue. */
export const HEAL_STAKE: Record<ActeOperatoire, FlowStakeId> = { chirurgie: 'chirurgie-test', reeducation: 'chirurgie-reeducation' };
/** L'acte est-il une opération ? */
export const estOperation = (act: HealMode): act is ActeOperatoire => act === 'chirurgie' || act === 'reeducation';

/** Le soigneur d'un acte : `actor`, le soigneur JOUEUR, absent pour un PNJ payant (aucune fiche) — c'est lui qui
 *  permet de décomposer la valeur en Niveau de Compétence nu + composantes nommées (`rollLine`). */
interface Soigneur { id?: string; actor?: Combatant; label: PlayerText; skill: number; intBonus: number; support?: SupportDetail; test: TestDeSoin; remede?: Remede }

/** Ligne d'un jet de l'infirmerie, montée par le monteur canonique (`rollLine`, #1153) : la valeur est DÉCOMPOSABLE quand le
 *  soigneur est un héros (Guérison + Soutien LDB 12), et sans fiche pour un PNJ payant — la cible est alors le seuil
 *  fourni, écrêté comme `rollTest` l'écrêtera. */
export function ligneDuSoigneur(healer: { actor?: Combatant; skill: number; support?: SupportDetail; test: TestDeSoin }, difficulty: Difficulty, s: EtatDesPatients, sources?: LigneDeSource[]): RollLineParts {
  return rollLine({
    actor: healer.actor,
    ...(healer.actor ? { test: IDS_DU_TEST_DE_SOIN[healer.test] } : {}),
    valeur: healer.skill, soutien: healer.support, difficulty, whenHolds: conditionsTenues(s), sources,
  }, catalogueDu(s));
}

// CRB 038 l.27+88
export function testDuPraticien(patient: Combatant, cat: Catalogue): 'guerison' | 'soin-aux-animaux' {
  return entreeDe('regles', 'guerison-des-blessures', cat)?.soinDesAnimauxParSoinAuxAnimaux === true && estUnAnimal(patient, cat) ? 'soin-aux-animaux' : 'guerison';
}

/** Ceux qui soignent `patient` (`auChevetDe`) et que l'infirmerie ouverte laisse agir : ni ceux qui ont agi dans son Round, ni
 *  ses `retenus`. */
const soigneursLibres = (s: EtatDesPatients, patient: Combatant): Combatant[] =>
  auChevetDe(s, patient.id).filter((h) => !s.medic?.soigneursDuRound?.includes(h.id) && !s.medic?.retenus?.includes(h.id));

/** Le soigneur de l'acte `act` sur `patient` : le chirurgien figé de l'opération armée qu'il reprend, le PNJ payant
 *  (sa Guérison imprimée), sinon le meilleur de ceux qui le soignent (`soigneurDuGroupe`), avec le remède qu'il administre : celui d'uid
 *  `fourniture`, à défaut le sien quand il demande un Test de soin ; `null` : personne. */
function soigneurDeLActe(s: EtatDesPatients & Pick<Jeu, 'medic'>, act: HealMode, patient: Combatant, fourniture?: string | null): Soigneur | null {
  const m = s.medic;
  const sg = m?.surgery;
  if (sg?.kind === act) return { id: sg.healerId, label: sg.healerName, skill: sg.skillValue, intBonus: sg.intBonus, support: sg.support, test: sg.test };
  if (m?.npc) {
    const test = testDuPraticien(patient, catalogueDu(s));
    const skill = test === 'guerison' ? m.npc.skill.value : m.npc.soinAnimal;
    return skill == null ? null : { id: m.npc.id, label: m.npc.label, skill, intBonus: m.npc.intBonus, test };
  }
  const libres = soigneursLibres(s, patient);
  const best = soigneurDuGroupe(s, libres, act, patient, m?.soigneurId, fourniture) ?? soigneurDuGroupe(s, libres, act, patient, m?.soigneurId);
  if (!best) return null;
  const { actor, remede } = best;
  const soigneur = { id: actor.id, actor, label: nomDe(actor), intBonus: bonusDe(actor, 'intelligence', undefined, catalogueDu(s)) };
  if (remede && remede.item.uid !== fourniture && !(remede.porteur.id === actor.id && testDeSoinDe(remede.flow))) return { ...soigneur, skill: testValue(actor, IDS_DU_TEST_DE_SOIN.dexterite, undefined, catalogueDu(s)), test: 'dexterite' };
  return { ...soigneur, skill: best.value, support: best.support, test: best.test, ...(remede ? { remede } : {}) };
}

/** Les Blessures Critiques qu'une opération de genre `act` peut viser sur `patient` : à rééduquer
 *  (`recoverableTraumas`) ou à opérer (`surgeryTraumas`). */
const plaiesDeLActe = (patient: Combatant, act: ActeOperatoire): Trauma[] =>
  (act === 'reeducation' ? recoverableTraumas(patient) : surgeryTraumas(patient));

/** L'état où l'infirmerie trouve ses patients : la compagnie du groupe et les bêtes qui le suivent. */
export type EtatDesPatients = EtatDeConsommation & Pick<Jeu, 'possessions'> & Partial<Pick<Jeu, 'medic'>>;

/** Le patient `id` de l'infirmerie : un membre, à sa place (`placeDuHeros`, MyEdO/game#5251), ou une bête qui suit le
 *  groupe (#6145). */
export const patientDe = (s: EtatDesPatients, id: string | null): Combatant | undefined =>
  (id === null ? undefined : placeDuHeros(s, id)?.heros ?? betesHorsRencontre(s).find((c) => c.id === id));

/** Le remède engagé dans le soin `ph` (`SoinDeclare.fourniture`), `null` sans lui. */
export function remedeDuSoin(s: Jeu & { readonly catalogue?: Catalogue }, ph: Pick<SoinDeclare, 'mode' | 'targetId' | 'fourniture'>): Remede | null {
  const patient = patientDuSoin(s, ph.targetId);
  const porteur = ph.mode === 'remede' && ph.fourniture != null ? porteurParId(s, porteurDeLObjet(s, ph.fourniture) ?? '') : undefined;
  const item = porteur?.items?.find((i) => i.uid === ph.fourniture);
  const remede = patient && porteur && item && remedeDe(s, porteur, item, patient);
  return remede && estUnRemede(remede) ? remede : null;
}

/** Les paramètres déclarés du soin `ph`, que l'annonce et le résolveur lisent tous deux. */
export function parametresDuSoin(s: Jeu & { readonly catalogue?: Catalogue }, ph: Pick<SoinDeclare, 'mode' | 'targetId' | 'test' | 'fourniture'>): ParametresDeSoin {
  const remede = remedeDuSoin(s, ph)?.flow;
  return { test: ph.test, bandages: ph.mode !== 'remede' && ph.fourniture != null, ...(remede ? { remede } : {}) };
}

/** Le Round du traitement que joue le soin `ph` (`traitementDuSoin`), `null` sans remède engagé. */
export const traitementEnCours = (s: Jeu & { readonly catalogue?: Catalogue }, ph: SoinDeclare): ReturnType<typeof traitementDuSoin> =>
  (ph.mode === 'remede' ? traitementDuSoin(s, ph, porteurParId(s, ph.healerId), remedeDuSoin(s, ph)) : null);

/** Le soin `ph` attend-il qu'on engage l'objet dont il vit : un remède, ou les Bandages de la Dextérité ? */
export const soinAEngager = (ph: Pick<SoinDeclare, 'mode' | 'test' | 'fourniture'>): boolean =>
  ph.fourniture == null && (ph.mode === 'remede' || ph.test === 'dexterite');

/** Le soin `ph` joue-t-il un Round de traitement avant celui de son Test ? LDB 67 l.13 ; CRB 091 l.9 */
export function roundSansTest(s: Jeu & { readonly catalogue?: Catalogue }, ph: SoinDeclare): boolean {
  const traitement = traitementEnCours(s, ph);
  return !!traitement && traitement.n < traitement.sur;
}

/** L'étape courante de la séquence, quand elle joue un soin encore à lancer ou à valider, et ce soin ; `null` hors d'elle. */
export function soinDeLEtape(s: Pick<Jeu, 'pendingCascade'>): { etape: CascadeStep; soin: SoinDeclare } | null {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.meta?.soin && !etape.committed ? { etape, soin: etape.meta.soin } : null;
}

/** L'uid `fourniture` s'il est celui de Bandages que l'acte `mode` engage, sinon `null`. */
export function bandagesRepris(s: Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'detenus' | 'possessions'>, mode: HealMode, fourniture: string | null, cat: Catalogue): string | null {
  const porteur = fourniture && actePanse(mode, cat) ? porteurParId(s as Jeu, porteurDeLObjet(s, fourniture) ?? '') : undefined;
  return porteur?.items?.some((i) => i.uid === fourniture && i.trappingId === BANDAGES) ? fourniture : null;
}

/** Le patient `id` d'un soin, en combat comme à l'infirmerie (`patientDe`). */
export const patientDuSoin = (s: Jeu, id: string): Combatant | undefined => actorIn(s, id) ?? patientDe(s, id);

const plaiesDeLInfirmerieFermees = (s: Pick<Jeu, 'battle'>): boolean => !!s.battle;

/** Les Blessures Critiques que le choix `infirmerie.plaie` ouvre : celles de l'opération que l'infirmerie tient, avant sa
 *  première passe ; vide sinon. */
export function plaiesDeLOperation(s: EtatDesPatients & Pick<Jeu, 'medic'>): Trauma[] {
  const m = s.medic;
  const patient = m && !plaiesDeLInfirmerieFermees(s) ? patientDe(s, m.patientId) : undefined;
  const acte = patient && !m?.surgery ? acteDeLInfirmerie(s) : null;
  return patient && acte && estOperation(acte) ? plaiesDeLActe(patient, acte) : [];
}

const ID_DE_PLAIE_DU_MONDE = /^plaie-[1-9]\d*$/;

export function stabiliserLesPlaiesDuPatient(
  s: EtatDesPatients & Pick<Jeu, 'medic'>,
  idNeuf: FabriqueDId,
): Partial<Pick<Jeu, 'medic' | 'party' | 'compagnies' | 'detenus' | 'battle' | 'possessions'>> {
  if (plaiesDeLInfirmerieFermees(s)) return {};
  const medic = s.medic;
  const patient = medic && patientDe(s, medic.patientId);
  if (!medic || !patient) return {};

  const nouvellesPlaies = new Map<string, string>();
  for (const trauma of [...surgeryTraumas(patient), ...recoverableTraumas(patient)]) {
    if (!ID_DE_PLAIE_DU_MONDE.test(trauma.uid) && !nouvellesPlaies.has(trauma.uid)) {
      nouvellesPlaies.set(trauma.uid, idNeuf('plaie'));
    }
  }
  if (!nouvellesPlaies.size) return {};

  const traumas = patient.traumas?.map((trauma) => {
    const uid = nouvellesPlaies.get(trauma.uid);
    return uid === undefined ? trauma : { ...trauma, uid };
  });
  const operation = medic.surgery;
  const traumaUid = operation?.traumaUid !== undefined ? nouvellesPlaies.get(operation.traumaUid) : undefined;
  return {
    ...ecrireLePorteur(s, patient.id, () => ({ ...patient, traumas })),
    ...(operation && traumaUid ? { medic: { ...medic, surgery: { ...operation, traumaUid } } } : {}),
  };
}

/** Un remède à portée (`porteursDuSoin`) agirait-il sur `patient` ? */
const aUnRemede = (s: EtatDesPatients, patient: Combatant): boolean => remedesPour(s, porteursDuSoin(s, null, patient), patient).length > 0;

/** Pourquoi l'acte `act` est refusé sur le patient courant de l'infirmerie, `null` s'il s'offre. Pendant une opération
 *  armée, seuls les actes immédiats et la reprise de l'opération s'offrent ; la reprise garde son chirurgien et son
 *  tarif. Lu par le choix de l'acte (`infirmerie.acte`) et par l'ouverture de son soin. */
export function refusDeLActeALInfirmerie(s: EtatDesPatients & Pick<Jeu, 'medic'>, act: HealMode): RaisonDuRefus | null {
  const m = s.medic;
  if (!m) return { motif: 'infirmerieFermee' };
  const reprise = m.surgery?.kind === act;
  if (m.surgery && !reprise && !estActeImmediat(act)) return { motif: 'operationEnCours' };
  if (m.soigneursDuRound && !estActeImmediat(act)) return { motif: 'acteAuDelaDuRound' };
  const patient = patientDe(s, m.patientId);
  if (!patient) return { motif: 'patientIntrouvable' };
  const duPatient = raisonDeModeDeSoin(patient, act, catalogueDu(s), act === 'remede' && aUnRemede(s, patient));
  if (duPatient || reprise) return duPatient;
  if (act === 'reeducation' && !recoverableTraumas(patient).length) return { motif: 'aideMedicaleRequise' }; // LDB 18 l.120/179
  if (m.npc) {
    const offer = m.npc.acts.find((a) => a.act === act);
    if (!offer || act === 'bandage' || act === 'remede') return { motif: 'acteNonPropose', qui: m.npc.label };
    const refus: RaisonDuRefus | null = testDuPraticien(patient, catalogueDu(s)) === 'soin-aux-animaux'
      ? m.npc.soinAnimal == null ? { motif: 'sansSoinAuxAnimaux' } : null
      : refusDuTestDeSoin(null, act, { test: 'guerison', bandages: false }, patient, catalogueDu(s));
    return refus ?? (offer.montant ? refusDuMontant(s, offer.montant, m.npc.portee) : null);
  }
  const chevet = auChevetDe(s, patient.id);
  const fournitures = refusDesFournitures(act, patient, chevet, catalogueDu(s));
  if (fournitures) return fournitures;
  if (soigneurDuGroupe(s, soigneursLibres(s, patient), act, patient, m.soigneurId)) return null;
  if ((m.soigneursDuRound?.length || m.retenus?.length) && soigneurDuGroupe(s, chevet, act, patient, m.soigneurId)) return { motif: 'soigneursDuRoundPris' };
  if (m.soigneurId !== undefined) return { motif: 'soigneurSansActe', qui: nomOuAbsence(chevet.find((h) => h.id === m.soigneurId), 'heros', m.soigneurId) };
  if (exigeUnChirurgien(act)) return { motif: 'aucunChirurgien' };
  return estUnAnimal(patient, catalogueDu(s)) ? { motif: 'aucunSoigneurDAnimal' } : { motif: 'nonTentable', qui: null, quoi: { skill: { id: HEAL_SKILL } } };
}

/** Pourquoi l'infirmerie, tenue par `tenue` (le PNJ, le soigneur choisi), ne soigne pas le héros `heroId`, `null` si un acte
 *  s'offre sur lui : rien à soigner (`isHealable`), sinon le refus du premier acte qui traite ce qu'il porte
 *  (`besoinDuMode`, `refusDeLActeALInfirmerie`). Verdict UNIQUE de l'ouverture (`refusDeSoins`) et du choix du patient. */
export function refusDuPatient(s: EtatDesPatients, patientId: string, tenue: Pick<MedicState, 'npc' | 'soigneurId' | 'soigneursDuRound' | 'retenus'> = {}): RaisonDuRefus | null {
  const patient = patientDe(s, patientId);
  if (!patient) return { motif: 'patientIntrouvable' };
  const infirmerie = { ...s, medic: { ...tenue, patientId } };
  const remede = aUnRemede(infirmerie, patient);
  if (!isHealable(patient, catalogueDu(s), remede)) return actesDeSoin(catalogueDu(s)).map((act) => raisonDeModeDeSoin(patient, act, catalogueDu(s), remede)).find((r) => r?.motif === 'soinMagiqueSeul' || r?.motif === 'guerisonReservee')
    ?? { motif: 'rienASoigner', qui: nomDe(patient) }; // VDM 83 l.189 ; CRB 115 l.366
  const refus = actesDeSoin(catalogueDu(s)).filter((act) => besoinDuMode(patient, act, catalogueDu(s), remede)).map((act) => refusDeLActeALInfirmerie(infirmerie, act));
  return refus.includes(null) ? null : refus[0];
}

/** L'acte que l'infirmerie ouverte tient : celui qu'on y a choisi (`MedicState.acte`) s'il s'offre, sinon la reprise de
 *  l'opération en cours, sinon le premier des actes qui s'offre ; `null` : aucun. */
export function acteDeLInfirmerie(s: EtatDesPatients & Pick<Jeu, 'medic'>): HealMode | null {
  const m = s.medic;
  if (!m || s.battle) return null;
  const actes = [...(m.acte ? [m.acte] : []), ...(m.surgery ? [m.surgery.kind] : []), ...actesDeSoin(catalogueDu(s))];
  return actes.find((a) => refusDeLActeALInfirmerie(s, a) === null) ?? null;
}

/** Le soin que l'infirmerie ouvrirait maintenant (`acteDeLInfirmerie`) ; `null` : aucun acte ne s'offre. */
export function soinDeLInfirmerie(s: EtatDesPatients & Pick<Jeu, 'medic'>): SoinPret | null {
  const acte = acteDeLInfirmerie(s);
  return acte && soinDeLActe(s, acte);
}

/** Le soin de l'acte `act` sur le patient courant, sans jet ni débit : son soigneur, sa ligne, sa Difficulté et, pour
 *  une opération, la Blessure Critique visée, celle qui est choisie ou la première ; l'objet d'uid `fourniture` reste engagé
 *  là où l'acte l'admet, et un remède à prendre à un autre que le soigneur attend qu'on l'engage. L'opération en cours se
 *  reprend sur les valeurs figées à sa première passe. PUR. */
export function soinDeLActe(s: EtatDesPatients & Pick<Jeu, 'medic'>, act: HealMode, fourniture: string | null = null): SoinPret {
  const m = garanti(s.medic, act, 'infirmerie de l’acte');
  const patient = garanti(patientDe(s, m.patientId), m.patientId ?? undefined, 'patient de l’acte');
  const soigneur = garanti(soigneurDeLActe(s, act, patient, fourniture), act, 'soigneur de l’acte');
  const reprise = m.surgery?.kind === act ? m.surgery : undefined;
  // Chirurgie : Intermédiaire +0 (LDB 10). Récupération d'usage : Accessible +20 (LDB 18 l.120/179).
  const difficulty: Difficulty = reprise ? reprise.difficulty : act === 'reeducation' ? 'accessible' : act === 'chirurgie' ? 'intermediaire' : difficulteDuSoin(soigneur.test, act, catalogueDu(s), patient, soigneur.remede?.flow);
  const plaies = estOperation(act) && !reprise ? plaiesDeLActe(patient, act) : [];
  const plaie = reprise ? reprise.traumaUid : (plaies.find((x) => x.uid === m.plaie) ?? plaies[0])?.uid;
  const chirurgien = reprise && porteurParId(s as Jeu, reprise.healerId);
  const ligne = ligneDuSoigneur(soigneur, difficulty, s, chirurgien && sourcesDAvantage(chirurgien, IDS_DU_TEST_DE_SOIN[soigneur.test], conditionsTenues(s), catalogueDu(s)));
  return {
    healerId: soigneur.id ?? 'pnj-soigneur', healerName: soigneur.label, targetId: patient.id,
    mode: act, intBonus: soigneur.intBonus, test: soigneur.test, fourniture: act === 'remede' ? soigneur.remede?.item.uid ?? null : bandagesRepris(s, act, fourniture, catalogueDu(s)), skillValue: soigneur.skill, support: soigneur.support,
    difficulty, ligne, ...(plaie ? { plaie } : {}),
  };
}

/** LDB 10 l.182 ; LDB 18 l.120/179 ; RM 31 l.33 */
export function cibleDeLOperation(
  s: EtatDesPatients, p: Pick<SoinDeclare, 'targetId' | 'plaie'>, kind: ActeOperatoire, cat: Catalogue,
): number | undefined {
  const patient = garanti(patientDe(s, p.targetId), p.targetId, 'patient de l’opération');
  if (kind === 'chirurgie') return extractionDe(patient, p.plaie, cat)?.drCible ?? regleActive('chirurgie-dr-cible', cat);
  const aReeduquer = recoverableTraumas(patient);
  return garanti(aReeduquer.find((x) => x.uid === p.plaie) ?? aReeduquer[0], patient.id, 'membre à rééduquer').drCible;
}
