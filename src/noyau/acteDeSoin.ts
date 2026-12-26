/**
 * L'ACTE DE SOIN DE L'INFIRMERIE (#3612) : le soin que l'acte pose sur le patient courant (`soinDeLActe`), le refus
 * de l'acte hors combat (`refusDeLActeALInfirmerie`), le brouillon que la transition du jeu tient après chaque écriture
 * (`brouillonTenu`) et la passe de l'opération armée (`passeDeLOperation`). PUR, module FEUILLE : il ne lit que le
 * moteur, la ligne de jet (`ligneDeJet`) et la bourse ; `transitionDuJeu` le compose sans tirer aucun flux. Le lancer de
 * l'acte (`lancerLActeDeSoin`) vit côté flux, dans `medicFlow`.
 */
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Combatant, Difficulty, LigneDeSource, Trauma } from '../engine/types';
import type { IdDeHerosPlace, IdDePlaieDeLOperation } from './designations';
import { garanti } from '../lib/garanti';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { type FlowStakeId, type StakeRef, type SkillRef } from '../data';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { sourcesDAvantage } from '../engine/conditions';
import { conditionsTenues } from './soldeDuJet';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { cibleDe, cibleMesuree, ISSUE_AVANT_LE_JET, probabiliteDeReussite } from '../engine/tests';
import { maxBy } from '../engine/pick';
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { peutTenter, testValue, type SupportDetail } from '../engine/skills';
import { catalogueDu } from '../engine/catalogueDu';
import { testeurDOffice } from './rollSeam';
import { bonus, effectiveChar } from '../engine/characteristics';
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
import type { RaisonDuRefus } from '../engine/journal';
import type { PorteeDeCotisation } from '../data/schemas/grammaire/mecanique';
import type { Jeu } from './etat';
import type { PendingHeal, PendingSurgery } from './pendings';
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
  /** Le héros qui soigne, choisi par le réglage `soins.soigneur` ; absent : le meilleur du groupe (`bestHealerFor`). */
  soigneurId?: IdDeHerosPlace;
  /** Les soigneurs qui ont déjà agi dans le Round dont l'infirmerie tient le Test de sortie (`infirmerieDuRound`) ;
   *  absent hors d'un Round. MyEdO/game#7415 */
  soigneursDuRound?: readonly string[];
  /** Ceux qui ne soignent pas ici sans avoir agi : leur Action du Round va à leur propre État
   *  (`RepriseEntretienDesRounds.retenus`), ou un joueur les tient et le soin est d'office. MyEdO/game#7854 */
  retenus?: readonly string[];
  patientId: string | null;
  /** Opération armée. CRB 038 l.88 ; LDB 10 l.184 ; LDB 18 l.120/179 */
  surgery?: {
    kind: ActeOperatoire;
    difficulty: Difficulty;
    healerId?: string;
    healerName: PlayerText;
    skill: number;
    /** SOUTIEN (LDB 12) des assistants, déjà fondu dans `skill` — recopié sur chaque passe (affichage). */
    support?: SupportDetail;
    intBonus: number;
    /** La Blessure Critique visée, parmi `plaiesDeLOperation` ; absente quand l'opération n'en vise aucune (verrous
     *  d'État seuls). */
    traumaUid?: IdDePlaieDeLOperation;
    /** Sans seuil, le verdict du seul Test suffit. CRB 038 l.88 */
    drCible?: number;
    test?: TestDeSoin;
    cumDR: number;
    /** ENJEU d'une passe (#1117) — posé à l'ARMEMENT, où le `kind` et la cible de DR sont connus :
     *  opérer et rééduquer ne mettent pas la même chose en jeu (`stakes.json`, `chirurgie-test` vs
     *  `chirurgie-reeducation`). Rendu par la zone de jet embarquée (`MedicModal`). */
    stake: StakeRef;
    /** Dernière passe (affichage DrBar) — absent tant qu'aucune passe n'a été tentée. */
    last?: { roll: number; sl: number };
    /** Tarif débité au lancer de l'acte (PNJ), par payeur — rendu à chacun si on arrête AVANT la première passe. */
    debits?: Record<string, Money>;
  };
}

/** L'acte exige-t-il le Talent Chirurgie ? LDB 10 l.184 ; CRB 039 l.153 */
export const exigeUnChirurgien = (act: HealMode): boolean => act === 'chirurgie' || act === 'incision';

/** Le soigneur `c`, héros ou PNJ, pratique-t-il l'acte `act` ? Opérer et inciser exigent le Talent Chirurgie
 *  (`hasSurgerySkill`) ; la récupération d'usage est un simple Test étendu de Guérison. LDB 18 l.120/179 */
export const pratiqueLActe = (c: Combatant, act: HealMode, cat: Catalogue): boolean => !exigeUnChirurgien(act) || hasSurgerySkill(c, cat);

/** Les Tests qu'un héros jette d'office à l'infirmerie, dans l'ordre où ils s'offrent ; la Dextérité sous Bandages ne
 *  s'y prend qu'au réglage `soins.test`. LDB 09 l.255-261 ; LDB 09 l.521-528 */
export const TESTS_DE_L_INFIRMERIE = ['guerison', 'soin-aux-animaux'] as const satisfies readonly TestDeSoin[];

/** Le soigneur du groupe pour l'acte `act` sur `patient`, soutenu par les autres (LDB 12 l.187-200), et le Test qu'il
 *  jette : le premier des `TESTS_DE_L_INFIRMERIE` qu'un héros qui pratique l'acte (`pratiqueLActe`) ouvre sur le patient
 *  (`refusDuTestDeSoin`) ; le héros `soigneurId` s'il le jette, sinon le testeur d'office (`testeurDOffice`). Sous le remède
 *  engagé `remede`, le Test est la plus sûre de ses voies (`voiesDuRemede`, `probabiliteDeReussite`). */
function bestHealerFor(s: EtatDesPatients, party: Combatant[], act: HealMode, patient: Combatant, soigneurId?: IdDeHerosPlace, remede?: Flow): { actor: Combatant; value: number; support?: SupportDetail; test: TestDeSoin } | null {
  const cat = catalogueDu(s);
  const choisi = (h: Combatant) => soigneurId === undefined || h.id === soigneurId;
  const ouvre = (h: Combatant, test: TestDeSoin) => pratiqueLActe(h, act, cat) && refusDuTestDeSoin(h, act, { test, bandages: false, remede }, patient, cat, party) === null;
  const premier = TESTS_DE_L_INFIRMERIE.find((x) => party.some((h) => ouvre(h, x)));
  const voies = remede ? voiesDuRemede(remede, patient, cat).map((v) => v.test) : premier ? [premier] : [];
  const soigneurs = voies.flatMap((test) => {
    const pool = party.filter((h) => ouvre(h, test));
    const best = testeurDOffice({ membres: pool.filter(choisi), soutiens: () => pool }, IDS_DU_TEST_DE_SOIN[test], 'role', cat);
    return best ? [{ actor: best.actor, value: best.value, support: best.support, test }] : [];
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

/** Le membre `h` peut-il panser sans Test, par l'acte `act`, avec les Bandages d'un des `porteurs` ? CRB 042 l.57 ; LDB 18 l.311 */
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

/** Les actes de soin qui arment une opération au long cours (`MedicState['surgery']`). */
export type ActeOperatoire = Extract<HealMode, 'chirurgie' | 'reeducation'>;

/** Enjeu servi par chaque opération que l'acte arme. */
export const HEAL_STAKE: Record<ActeOperatoire, FlowStakeId> = { chirurgie: 'chirurgie-test', reeducation: 'chirurgie-reeducation' };
/** L'acte arme-t-il une opération étendue (`medic.surgery`) ? */
export const estOperation = (act: HealMode): act is ActeOperatoire => act === 'chirurgie' || act === 'reeducation';

/** Le soigneur d'un acte : `actor`, le soigneur JOUEUR, absent pour un PNJ payant (aucune fiche) — c'est lui qui
 *  permet de décomposer la valeur en Niveau de Compétence nu + composantes nommées (`rollLine`). */
interface Soigneur { id?: string; actor?: Combatant; label: PlayerText; skill: number; intBonus: number; support?: SupportDetail; test: TestDeSoin; remede?: Remede }

/** Ligne d'un jet de l'infirmerie — SOURCE UNIQUE des deux surfaces (acte `pendingHeal`, passe d'opération
 *  `pendingSurgery`), montée par le monteur canonique (`rollLine`, #1153) : la valeur est DÉCOMPOSABLE quand le
 *  soigneur est un héros (Guérison + Soutien LDB 12), et sans fiche pour un PNJ payant — la cible est alors le seuil
 *  fourni, écrêté comme `rollTest` l'écrêtera. */
function ligneDuSoigneur(healer: { actor?: Combatant; skill: number; support?: SupportDetail; test: TestDeSoin }, difficulty: Difficulty, s: EtatDesPatients, sources?: LigneDeSource[]): RollLineParts {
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
  if (sg?.kind === act) return { id: sg.healerId, label: sg.healerName, skill: sg.skill, intBonus: sg.intBonus, support: sg.support, test: sg.test ?? 'guerison' };
  if (m?.npc) {
    const test = testDuPraticien(patient, catalogueDu(s));
    const skill = test === 'guerison' ? m.npc.skill.value : m.npc.soinAnimal;
    return skill == null ? null : { id: m.npc.id, label: m.npc.label, skill, intBonus: m.npc.intBonus, test };
  }
  const libres = soigneursLibres(s, patient);
  const best = soigneurDuGroupe(s, libres, act, patient, m?.soigneurId, fourniture) ?? soigneurDuGroupe(s, libres, act, patient, m?.soigneurId);
  if (!best) return null;
  const { actor, remede } = best;
  const soigneur = { id: actor.id, actor, label: nomDe(actor), intBonus: bonus(effectiveChar(actor, 'intelligence', catalogueDu(s))) };
  if (remede && remede.item.uid !== fourniture && !(remede.porteur.id === actor.id && testDeSoinDe(remede.flow))) return { ...soigneur, skill: testValue(actor, IDS_DU_TEST_DE_SOIN.dexterite, undefined, catalogueDu(s)), test: 'dexterite' };
  return { ...soigneur, skill: best.value, support: best.support, test: best.test, ...(remede ? { remede } : {}) };
}

/** Les Blessures Critiques qu'une opération de genre `act` peut viser sur `patient` : à rééduquer
 *  (`recoverableTraumas`) ou à opérer (`surgeryTraumas`). */
const plaiesDeLActe = (patient: Combatant, act: ActeOperatoire): Trauma[] =>
  (act === 'reeducation' ? recoverableTraumas(patient) : surgeryTraumas(patient));

/** L'état où l'infirmerie trouve ses patients : la compagnie du groupe et les bêtes qui le suivent. */
export type EtatDesPatients = EtatDeConsommation & Pick<Jeu, 'possessions' | 'detenus' | 'tourDeCampagne' | 'battle' | 'scene' | 'partyPos'> & Partial<Pick<Jeu, 'medic'>>;

/** Le patient `id` de l'infirmerie : un membre, à sa place (`placeDuHeros`, MyEdO/game#5251), ou une bête qui suit le
 *  groupe (#6145). */
export const patientDe = (s: EtatDesPatients, id: string | null): Combatant | undefined =>
  (id === null ? undefined : placeDuHeros(s, id)?.heros ?? betesHorsRencontre(s).find((c) => c.id === id));

/**
 * CRB 038 l.17+27. Un brouillon ancien peut ne plus remplir les conditions
 * d'accès. Une fois le dé posé, son issue reste acquise.
 */
export function soinSansAcces(s: Jeu & { readonly catalogue?: Catalogue }, p: PendingHeal): boolean {
  if (p.roll != null || p.test === 'dexterite' || s.medic?.surgery?.kind === p.mode) return false;
  const cat = catalogueDu(s);
  if (entreeDe('regles', 'guerison-des-blessures', cat)?.soinDesAnimauxParSoinAuxAnimaux !== true) return false;
  const cible = patientDuSoin(s, p.targetId);
  const soigneur = porteurParId(s, p.healerId) ?? null;
  if (!cible || (!soigneur && !s.medic?.npc)) return true;
  if (s.medic?.npc) return p.test !== testDuPraticien(cible, cat) || (p.test === 'soin-aux-animaux' && s.medic.npc.soinAnimal == null);
  return !!refusDuTestDeSoin(soigneur, p.mode, parametresDuSoin(s, p), cible, cat, s.battle ? undefined : auChevetDe(s, cible.id));
}

/** Le remède engagé dans le soin `ph` (`PendingHeal.fourniture`), `null` sans lui. */
export function remedeDuSoin(s: Jeu & { readonly catalogue?: Catalogue }, ph: Pick<PendingHeal, 'mode' | 'targetId' | 'fourniture'>): Remede | null {
  const patient = patientDuSoin(s, ph.targetId);
  const porteur = ph.mode === 'remede' && ph.fourniture != null ? porteurParId(s, porteurDeLObjet(s, ph.fourniture) ?? '') : undefined;
  const item = porteur?.items?.find((i) => i.uid === ph.fourniture);
  const remede = patient && porteur && item && remedeDe(s, porteur, item, patient);
  return remede && estUnRemede(remede) ? remede : null;
}

/** Les paramètres déclarés du soin `ph`, que l'annonce et le résolveur lisent tous deux. */
export function parametresDuSoin(s: Jeu & { readonly catalogue?: Catalogue }, ph: Pick<PendingHeal, 'mode' | 'targetId' | 'test' | 'fourniture'>): ParametresDeSoin {
  const remede = remedeDuSoin(s, ph)?.flow;
  return { test: ph.test, bandages: ph.mode !== 'remede' && ph.fourniture != null, ...(remede ? { remede } : {}) };
}

/** Le Round du traitement que joue le soin `ph` (`traitementDuSoin`), `null` sans remède engagé. */
export const traitementEnCours = (s: Jeu & { readonly catalogue?: Catalogue }, ph: PendingHeal): ReturnType<typeof traitementDuSoin> =>
  (ph.mode === 'remede' ? traitementDuSoin(s, ph, porteurParId(s, ph.healerId), remedeDuSoin(s, ph)) : null);

/** Le soin `ph`, avant son dé, attend-il qu'on engage l'objet dont il vit : un remède, ou les Bandages de la Dextérité ? */
export const soinAEngager = (ph: Pick<PendingHeal, 'mode' | 'test' | 'fourniture' | 'roll'>): boolean =>
  ph.roll == null && ph.fourniture == null && (ph.mode === 'remede' || ph.test === 'dexterite');

/** Le soin `ph` joue-t-il un Round de traitement avant celui de son Test ? LDB 67 l.13 ; CRB 091 l.9 */
export function roundSansTest(s: Jeu & { readonly catalogue?: Catalogue }, ph: PendingHeal): boolean {
  const traitement = ph.roll == null ? traitementEnCours(s, ph) : null;
  return !!traitement && traitement.n < traitement.sur;
}

/** L'uid `fourniture` s'il est celui de Bandages que l'acte `mode` engage, sinon `null`. */
export function bandagesRepris(s: Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'detenus' | 'possessions'>, mode: HealMode, fourniture: string | null, cat: Catalogue): string | null {
  const porteur = fourniture && actePanse(mode, cat) ? porteurParId(s as Jeu, porteurDeLObjet(s, fourniture) ?? '') : undefined;
  return porteur?.items?.some((i) => i.uid === fourniture && i.trappingId === BANDAGES) ? fourniture : null;
}

/** Le patient `id` d'un soin, en combat comme à l'infirmerie (`patientDe`). */
export const patientDuSoin = (s: Jeu, id: string): Combatant | undefined => actorIn(s, id) ?? patientDe(s, id);

const plaiesDeLInfirmerieFermees = (s: Pick<Jeu, 'battle'>): boolean => !!s.battle;

/** Les Blessures Critiques que le choix `infirmerie.plaie` ouvre, par l'`uid` que `jetValider('chirurgie')` lit : celles de
 *  l'opération armée avant sa première passe, sinon celles du brouillon d'une opération ; vide sinon. */
export function plaiesDeLOperation(s: EtatDesPatients & Pick<Jeu, 'medic' | 'pendingHeal'> & Partial<Pick<Jeu, 'pendingSurgery'>>): Trauma[] {
  if (plaiesDeLInfirmerieFermees(s)) return [];
  const m = s.medic;
  const patient = m && patientDe(s, m.patientId);
  if (!m || !patient) return [];
  if (m.surgery) return m.surgery.last || (m.surgery.drCible == null && s.pendingSurgery?.roll != null) ? [] : plaiesDeLActe(patient, m.surgery.kind);
  const ph = s.pendingHeal;
  return ph && ph.roll == null && ph.targetId === patient.id && estOperation(ph.mode) ? plaiesDeLActe(patient, ph.mode) : [];
}

const ID_DE_PLAIE_DU_MONDE = /^plaie-[1-9]\d*$/;

export function stabiliserLesPlaiesDuPatient(
  s: EtatDesPatients & Pick<Jeu, 'medic' | 'pendingHeal'>,
  idNeuf: FabriqueDId,
): Partial<Pick<Jeu, 'medic' | 'party' | 'compagnies' | 'detenus' | 'battle' | 'pendingHeal' | 'possessions'>> {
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
  const soin = s.pendingHeal;
  const operation = medic.surgery;
  const plaie = soin?.targetId === patient.id && soin.plaie !== undefined ? nouvellesPlaies.get(soin.plaie) : undefined;
  const traumaUid = operation?.traumaUid !== undefined ? nouvellesPlaies.get(operation.traumaUid) : undefined;
  return {
    ...ecrireLePorteur(s, patient.id, () => ({ ...patient, traumas })),
    ...(soin && plaie ? { pendingHeal: { ...soin, plaie } } : {}),
    ...(operation && traumaUid ? { medic: { ...medic, surgery: { ...operation, traumaUid } } } : {}),
  };
}

/** Un remède à portée (`porteursDuSoin`) agirait-il sur `patient` ? */
const aUnRemede = (s: EtatDesPatients, patient: Combatant): boolean => remedesPour(s, porteursDuSoin(s, null, patient), patient).length > 0;

/** Pourquoi l'acte `act` est refusé sur le patient courant de l'infirmerie, `null` s'il s'offre. Pendant une opération
 *  armée, seuls les actes immédiats et la reprise de l'opération s'offrent ; la reprise garde son chirurgien et son
 *  tarif. Lu par `refusDuModeDuSoin` hors combat, par le brouillon et par le lancer. */
export function refusDeLActeALInfirmerie(s: EtatDesPatients & Pick<Jeu, 'medic' | 'pendingSurgery'>, act: HealMode): RaisonDuRefus | null {
  const m = s.medic;
  if (!m) return { motif: 'infirmerieFermee' };
  if (s.pendingSurgery) return { motif: 'jetDeSoinEnCours' };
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
  const infirmerie = { ...s, medic: { ...tenue, patientId }, pendingSurgery: null };
  const remede = aUnRemede(infirmerie, patient);
  if (!isHealable(patient, catalogueDu(s), remede)) return actesDeSoin(catalogueDu(s)).map((act) => raisonDeModeDeSoin(patient, act, catalogueDu(s), remede)).find((r) => r?.motif === 'soinMagiqueSeul' || r?.motif === 'guerisonReservee')
    ?? { motif: 'rienASoigner', qui: nomDe(patient) }; // VDM 13 l.548 ; CRB 115 l.366
  const refus = actesDeSoin(catalogueDu(s)).filter((act) => besoinDuMode(patient, act, catalogueDu(s), remede)).map((act) => refusDeLActeALInfirmerie(infirmerie, act));
  return refus.includes(null) ? null : refus[0];
}

/** Le soin de l'acte `act` sur le patient courant, sans jet ni débit : son soigneur, sa ligne, sa Difficulté et, pour
 *  une opération, la Blessure Critique visée par défaut ; l'objet d'uid `fourniture` reste engagé là où l'acte l'admet, et
 *  un remède à prendre à un autre que le soigneur attend qu'on l'engage. PUR. */
export function soinDeLActe(s: EtatDesPatients & Pick<Jeu, 'medic'>, act: HealMode, fourniture: string | null = null): PendingHeal {
  const m = garanti(s.medic, act, 'infirmerie de l’acte');
  const patient = garanti(patientDe(s, m.patientId), m.patientId ?? undefined, 'patient de l’acte');
  const soigneur = garanti(soigneurDeLActe(s, act, patient, fourniture), act, 'soigneur de l’acte');
  const reprise = m.surgery?.kind === act ? m.surgery : undefined;
  // Chirurgie : Intermédiaire +0 (LDB 10). Récupération d'usage : Accessible +20 (LDB 18 l.120/179).
  const difficulty: Difficulty = reprise ? reprise.difficulty : act === 'reeducation' ? 'accessible' : act === 'chirurgie' ? 'intermediaire' : difficulteDuSoin(soigneur.test, act, catalogueDu(s), patient, soigneur.remede?.flow);
  const plaie = estOperation(act) && !reprise ? plaiesDeLActe(patient, act)[0]?.uid : undefined;
  const ligne = ligneDuSoigneur(soigneur, difficulty, s);
  return {
    healerId: soigneur.id ?? 'pnj-soigneur', healerName: soigneur.label, targetId: patient.id,
    mode: act, intBonus: soigneur.intBonus, test: soigneur.test, fourniture: act === 'remede' ? soigneur.remede?.item.uid ?? null : bandagesRepris(s, act, fourniture, catalogueDu(s)), skillValue: soigneur.skill, support: soigneur.support,
    difficulty, ligne, ...cibleMesuree(ligne), roll: null, ...ISSUE_AVANT_LE_JET, ...(plaie ? { plaie } : {}),
  };
}

/**
 * LE BROUILLON DU SOIN, tenu par la transition du jeu (`transitionDuJeu`) dans les deux sens. Hors combat, un soin
 * sans jet existe si et seulement si l'infirmerie est ouverte sans passe ni soin dont le dé attend, sur son patient courant et
 * un acte ouvert : posé au premier acte ouvert (la reprise de l'opération armée d'abord) quand il manque, effacé quand
 * il est en trop, reposé quand le patient change ou que son acte se ferme. Un soin lancé et le combat n'y sont jamais
 * touchés.
 */
export function brouillonTenu(s: EtatDesPatients & Pick<Jeu, 'medic' | 'pendingHeal' | 'pendingSurgery'> & Partial<Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>>): Partial<Pick<Jeu, 'pendingHeal'>> {
  const ph = s.pendingHeal;
  if (s.battle || ph?.roll != null) return {};
  const m = s.medic;
  if (!m || s.pendingSurgery) return ph ? { pendingHeal: null } : {};
  const attente = [s.pendingCascade, ...(s.suspendedCascades ?? [])].some((suite) =>
    suite?.participants.some((e) => e.meta?.soinEnAttente && !e.committed));
  if (attente) return ph ? { pendingHeal: null } : {};
  if (ph?.targetId === m.patientId && !m.soigneursDuRound?.includes(ph.healerId) && refusDeLActeALInfirmerie(s, ph.mode) === null) return {};
  const acte = (m.surgery ? [m.surgery.kind, ...actesDeSoin(catalogueDu(s))] : actesDeSoin(catalogueDu(s))).find((a) => refusDeLActeALInfirmerie(s, a) === null);
  if (acte) return { pendingHeal: soinDeLActe(s, acte) };
  return ph ? { pendingHeal: null } : {};
}

/** La passe d'opération que pose l'opération armée (`medic.surgery`), sur la valeur FIGÉE à l'armement : la ligne se
 *  monte sans fiche vivante. */
export function passeDeLOperation(s: EtatDesPatients & Pick<Jeu, 'medic'>): PendingSurgery {
  const m = garanti(s.medic, 'medic', 'infirmerie de la passe');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération armée');
  const patient = garanti(patientDe(s, m.patientId), m.patientId ?? undefined, 'patient opéré');
  const test = sg.test ?? 'guerison';
  const chirurgien = porteurParId(s as Jeu, sg.healerId ?? '');
  const ligne = ligneDuSoigneur({ skill: sg.skill, support: sg.support, test }, sg.difficulty, s,
    chirurgien && sourcesDAvantage(chirurgien, IDS_DU_TEST_DE_SOIN[test], conditionsTenues(s), catalogueDu(s)));
  return {
    healerId: sg.healerId ?? 'pnj-soigneur', targetId: patient.id,
    intBonus: sg.intBonus, ligne, ...cibleMesuree(ligne), roll: null, ...ISSUE_AVANT_LE_JET,
    ...(sg.drCible == null ? { test } : { drCible: sg.drCible, cumDR: sg.cumDR, ...(sg.test && { test }) }),
  };
}

/** LDB 10 l.184 ; LDB 18 l.120/179 ; RM 31 l.33 */
export function cibleDeLOperation(
  s: EtatDesPatients, p: Pick<PendingHeal, 'targetId' | 'plaie'>, kind: ActeOperatoire, cat: Catalogue,
): number | undefined {
  const patient = garanti(patientDe(s, p.targetId), p.targetId, 'patient de l’opération');
  if (kind === 'chirurgie') return extractionDe(patient, p.plaie, cat)?.drCible ?? regleActive('chirurgie-dr-cible', cat);
  const aReeduquer = recoverableTraumas(patient);
  return garanti(aReeduquer.find((x) => x.uid === p.plaie) ?? aReeduquer[0], patient.id, 'membre à rééduquer').drCible;
}
