/**
 * L'ACTE DE SOIN DE L'INFIRMERIE (#3612) : le soin que l'acte pose sur le patient courant (`soinDeLActe`), le refus
 * de l'acte hors combat (`refusDeLActeALInfirmerie`), le brouillon que la transition du jeu tient après chaque écriture
 * (`brouillonTenu`) et la passe de l'opération armée (`passeDeLOperation`). PUR, module FEUILLE : il ne lit que le
 * moteur, la ligne de jet (`ligneDeJet`) et la bourse ; `transitionDuJeu` le compose sans tirer aucun flux. Le lancer de
 * l'acte (`lancerLActeDeSoin`) vit côté flux, dans `medicFlow`.
 */
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Combatant, Difficulty, Trauma } from '../engine/types';
import type { IdDeHeros, IdDePlaieDeLOperation } from './designations';
import { garanti } from '../lib/garanti';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { type FlowStakeId, type StakeRef, type SkillRef } from '../data';
import { nomDe, nomOuAbsence } from '../engine/nom';
import type { PlayerText } from '../i18n/playerText';
import { cibleMesuree } from '../engine/tests';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { partyAssisted, peutTenter, soutenuPar, testValue, type SupportDetail } from '../engine/skills';
import { bonus, effectiveChar } from '../engine/characteristics';
import {
  besoinDuMode,
  hasSurgerySkill,
  isHealable,
  raisonDeModeDeSoin,
  estActeImmediat,
  healDifficulty,
  HEAL_MODES,
  HEAL_SKILL,
  type HealMode,
} from '../engine/healing';
import { surgeryTraumas, recoverableTraumas } from '../engine/trauma';
import { toMoney, canAfford, type Money } from '../engine/money';
import { t } from '../i18n';
import { porteursDeLaCotisation, totalDesBourses } from './bourseFlow';
import type { PorteeDeCotisation } from '../data/schemas/grammaire/mecanique';
import type { Jeu } from './etat';
import type { PendingHeal, PendingSurgery } from './pendings';
import { refusEnCombat } from './verrousDeFiche';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';

export interface MedicCost { gold?: number; silver?: number; brass?: number }

/** PNJ soigneur payant (effet `medicalAid`) : sa compétence + son tarif PAR ACTE. La Compétence est
 *  une RÉFÉRENCE portant sa valeur de Test imprimée (`SkillRef`) — le PNJ n'a pas de fiche. */
export interface MedicNpc {
  id: string;
  label: PlayerText;
  skill: SkillRef;
  intBonus: number;
  acts: { act: HealMode; cost?: MedicCost }[];
  /** Qui paie les actes : le groupe, ou la compagnie du groupe (`porteursDeLaCotisation`). */
  portee?: PorteeDeCotisation;
}

export interface MedicState {
  /** Absent = soins entre héros. */
  npc?: MedicNpc;
  /** Le héros qui soigne, choisi par le réglage `soins.soigneur` ; absent : le meilleur du groupe (`bestHealerFor`). */
  soigneurId?: IdDeHeros;
  patientId: string | null;
  /** Opération ARMÉE (Test étendu, LDB 12 l.170-174). Deux `kind`, MÊME machinerie
   *  de passes (jet de Guérison influençable → cumul du DR) : `'chirurgie'` = Chirurgie d'une Blessure Critique
   *  (Talent Chirurgie, chaque passe inflige 1d10 PB + 1 Hémorragie, LDB 10 l.184) ; `'reeducation'` = Test étendu
   *  de Guérison qui rend l'usage d'un membre désactivé (« Épaule luxée »/« Genou démis », LDB 18 l.120/179 — aucun
   *  dégât, cible DR 6, Accessible +20, pénalité 1d10 j à la clé). */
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
    drCible: number;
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

const GUERISON = { skill: { id: HEAL_SKILL } } as const;

/** Le soigneur `c`, héros ou PNJ, pratique-t-il l'acte `act` ? Opérer exige le Talent Chirurgie (`hasSurgerySkill`) ;
 *  la récupération d'usage est un simple Test étendu de Guérison. LDB 10 l.184 ; LDB 18 l.120/179 */
export const pratiqueLActe = (c: Combatant, act: HealMode): boolean => act !== 'chirurgie' || hasSurgerySkill(c);

/** Le soigneur du groupe pour un acte, soutenu par les autres (LDB 12) : le héros `soigneurId` s'il le peut, sinon le
 *  meilleur, parmi ceux qui pratiquent l'acte (`pratiqueLActe`). */
export function bestHealerFor(party: Combatant[], act: HealMode, soigneurId?: IdDeHeros): { actor: Combatant; value: number; support: SupportDetail } | null {
  const pool = party.filter((h) => pratiqueLActe(h, act));
  if (soigneurId === undefined) return partyAssisted(pool, GUERISON);
  const choisi = pool.find((h) => h.id === soigneurId && peutTenter(h, GUERISON));
  return choisi ? soutenuPar(pool, { actor: choisi, value: testValue(choisi, GUERISON) }, GUERISON) : null;
}

/** Enjeu servi par chaque acte de soin ; `chirurgie`/`reeducation` : celui de l'opération que l'acte arme. */
export const HEAL_STAKE: Record<HealMode, FlowStakeId> = {
  blessures: 'soin-blessures', hemorragie: 'soin-hemorragie', traumatisme: 'soin-dechirure', munition: 'soin-munition-logee',
  chirurgie: 'chirurgie-test', reeducation: 'chirurgie-reeducation',
};

/** Les actes de soin qui arment une opération au long cours (`MedicState['surgery']`). */
export type ActeOperatoire = Extract<HealMode, 'chirurgie' | 'reeducation'>;
/** L'acte arme-t-il une opération étendue (`medic.surgery`) ? */
export const estOperation = (act: HealMode): act is ActeOperatoire => act === 'chirurgie' || act === 'reeducation';

/** Le soigneur d'un acte : `actor`, le soigneur JOUEUR, absent pour un PNJ payant (aucune fiche) — c'est lui qui
 *  permet de décomposer la valeur en Niveau de Compétence nu + composantes nommées (`rollLine`). */
interface Soigneur { id?: string; actor?: Combatant; label: PlayerText; skill: number; intBonus: number; support?: SupportDetail }

/** Ligne d'un jet de l'infirmerie — SOURCE UNIQUE des deux surfaces (acte `pendingHeal`, passe d'opération
 *  `pendingSurgery`), montée par le monteur canonique (`rollLine`, #1153) : la valeur est DÉCOMPOSABLE quand le
 *  soigneur est un héros (Guérison + Soutien LDB 12), et sans fiche pour un PNJ payant — la cible est alors le seuil
 *  fourni, écrêté comme `rollTest` l'écrêtera. */
function ligneDuSoigneur(healer: { actor?: Combatant; skill: number; support?: SupportDetail }, difficulty: Difficulty): RollLineParts {
  return rollLine({
    actor: healer.actor,
    ...(healer.actor ? { test: { skill: { id: HEAL_SKILL } } } : {}),
    valeur: healer.skill, soutien: healer.support, difficulty,
  });
}

/** Le soigneur de l'acte `act` : le chirurgien figé de l'opération armée qu'il reprend, le PNJ payant, sinon le
 *  meilleur du groupe ; `null` : personne. */
function soigneurDeLActe(s: Pick<Jeu, 'medic' | 'party'>, act: HealMode): Soigneur | null {
  const m = s.medic;
  const sg = m?.surgery;
  if (sg?.kind === act) return { id: sg.healerId, label: sg.healerName, skill: sg.skill, intBonus: sg.intBonus, support: sg.support };
  if (m?.npc) return { id: m.npc.id, label: m.npc.label, skill: m.npc.skill.value, intBonus: m.npc.intBonus };
  const best = bestHealerFor(s.party, act, m?.soigneurId);
  return best && { id: best.actor.id, actor: best.actor, label: nomDe(best.actor), skill: best.value, intBonus: bonus(effectiveChar(best.actor, 'intelligence')), support: best.support };
}

/** Les Blessures Critiques qu'une opération de genre `act` peut viser sur `patient` : à rééduquer
 *  (`recoverableTraumas`) ou à opérer (`surgeryTraumas`). */
const plaiesDeLActe = (patient: Combatant, act: ActeOperatoire): Trauma[] =>
  (act === 'reeducation' ? recoverableTraumas(patient) : surgeryTraumas(patient));

/** Le patient `id` de l'infirmerie, fermée en combat : un membre, à sa place (`placeDuHeros`, MyEdO/game#5251). */
export const patientDe = (s: Pick<Jeu, 'party' | 'compagnies'>, id: string | null): Combatant | undefined =>
  (id === null ? undefined : placeDuHeros(s, id)?.heros);

const plaiesDeLInfirmerieFermees = (s: Pick<Jeu, 'battle'>): boolean => refusEnCombat('medic.inCombat')(s) !== null;

/** Les Blessures Critiques que le choix `infirmerie.plaie` ouvre, par l'`uid` que `jetValider('chirurgie')` lit : celles de
 *  l'opération armée avant sa première passe, sinon celles du brouillon d'une opération ; vide sinon. */
export function plaiesDeLOperation(s: Pick<Jeu, 'battle' | 'medic' | 'party' | 'compagnies' | 'pendingHeal'>): Trauma[] {
  if (plaiesDeLInfirmerieFermees(s)) return [];
  const m = s.medic;
  const patient = m && patientDe(s, m.patientId);
  if (!m || !patient) return [];
  if (m.surgery) return m.surgery.last ? [] : plaiesDeLActe(patient, m.surgery.kind);
  const ph = s.pendingHeal;
  return ph && ph.roll == null && ph.targetId === patient.id && estOperation(ph.mode) ? plaiesDeLActe(patient, ph.mode) : [];
}

const ID_DE_PLAIE_DU_MONDE = /^plaie-[1-9]\d*$/;

export function stabiliserLesPlaiesDuPatient(
  s: Pick<Jeu, 'battle' | 'medic' | 'party' | 'compagnies' | 'pendingHeal'>,
  idNeuf: FabriqueDId,
): Partial<Pick<Jeu, 'medic' | 'party' | 'compagnies' | 'battle' | 'pendingHeal'>> {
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
    ...ecrireActeur(s, patient.id, (h) => ({ ...h, traumas })),
    ...(soin && plaie ? { pendingHeal: { ...soin, plaie } } : {}),
    ...(operation && traumaUid ? { medic: { ...medic, surgery: { ...operation, traumaUid } } } : {}),
  };
}

/** Pourquoi l'acte `act` est refusé sur le patient courant de l'infirmerie, `null` s'il s'offre. Pendant une opération
 *  armée, seuls les actes immédiats et la reprise de l'opération s'offrent ; la reprise garde son chirurgien et son
 *  tarif. Lu par `refusDuModeDuSoin` hors combat, par le brouillon et par le lancer. */
export function refusDeLActeALInfirmerie(s: Pick<Jeu, 'medic' | 'party' | 'compagnies' | 'compagnieDuGroupe' | 'pendingSurgery'>, act: HealMode): string | null {
  const m = s.medic;
  if (!m) return t('medic.fermee');
  if (s.pendingSurgery) return t('medic.jetEnCours');
  const reprise = m.surgery?.kind === act;
  if (m.surgery && !reprise && !estActeImmediat(act)) return t('medic.operationEnCours');
  const patient = patientDe(s, m.patientId);
  if (!patient) return t('medic.patientIntrouvable');
  const duPatient = raisonDeModeDeSoin(patient, act);
  if (duPatient || reprise) return duPatient;
  if (act === 'reeducation' && !recoverableTraumas(patient).length) return t('medic.aidRequired'); // LDB 18 l.120/179
  if (m.npc) {
    const offer = m.npc.acts.find((a) => a.act === act);
    if (!offer) return t('medic.acteNonPropose', { pnj: m.npc.label });
    return offer.cost && !canAfford(totalDesBourses(porteursDeLaCotisation(s, m.npc.portee)), toMoney(offer.cost)) ? t('medic.tooExpensive') : null;
  }
  if (bestHealerFor(s.party, act, m.soigneurId)) return null;
  if (m.soigneurId !== undefined) return t('medic.soigneurSansActe', { name: nomOuAbsence(s.party.find((h) => h.id === m.soigneurId), 'heros', m.soigneurId) });
  return act === 'chirurgie' ? t('medic.aucunChirurgien') : t('medic.aucunSoigneur');
}

/** Pourquoi l'infirmerie, tenue par `tenue` (le PNJ, le soigneur choisi), ne soigne pas le héros `heroId`, `null` si un acte
 *  s'offre sur lui : rien à soigner (`isHealable`), sinon le refus du premier acte qui traite ce qu'il porte
 *  (`besoinDuMode`, `refusDeLActeALInfirmerie`). Verdict UNIQUE de l'ouverture (`refusDeSoins`) et du choix du patient. */
export function refusDuPatient(s: Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe'>, heroId: string, tenue: Pick<MedicState, 'npc' | 'soigneurId'> = {}): string | null {
  const patient = patientDe(s, heroId);
  if (!patient) return t('medic.patientIntrouvable');
  if (!isHealable(patient)) return t('medic.rienASoigner', { name: nomDe(patient) });
  const infirmerie = { party: s.party, compagnies: s.compagnies, compagnieDuGroupe: s.compagnieDuGroupe, medic: { ...tenue, patientId: heroId }, pendingSurgery: null };
  const refus = HEAL_MODES.filter((act) => besoinDuMode(patient, act)).map((act) => refusDeLActeALInfirmerie(infirmerie, act));
  return refus.includes(null) ? null : refus[0];
}

/** Le soin de l'acte `act` sur le patient courant, sans jet ni débit : son soigneur, sa ligne, sa Difficulté et, pour
 *  une opération, la Blessure Critique visée par défaut. PUR. */
export function soinDeLActe(s: Pick<Jeu, 'medic' | 'party' | 'compagnies'>, act: HealMode): PendingHeal {
  const m = garanti(s.medic, act, 'infirmerie de l’acte');
  const patient = garanti(patientDe(s, m.patientId), m.patientId ?? undefined, 'patient de l’acte');
  const soigneur = garanti(soigneurDeLActe(s, act), act, 'soigneur de l’acte');
  const reprise = m.surgery?.kind === act ? m.surgery : undefined;
  // Chirurgie : Intermédiaire +0 (LDB 10). Récupération d'usage : Accessible +20 (LDB 18 l.120/179).
  const difficulty: Difficulty = reprise ? reprise.difficulty : act === 'reeducation' ? 'accessible' : act === 'chirurgie' ? 'intermediaire' : healDifficulty(act);
  const plaie = estOperation(act) && !reprise ? plaiesDeLActe(patient, act)[0]?.uid : undefined;
  const ligne = ligneDuSoigneur(soigneur, difficulty);
  return {
    healerId: soigneur.id ?? 'pnj-soigneur', healerName: soigneur.label, targetId: patient.id,
    mode: act, intBonus: soigneur.intBonus, test: 'guerison', bandagesDe: null, skillValue: soigneur.skill, support: soigneur.support,
    difficulty, ligne, ...cibleMesuree(ligne), roll: null, success: false, sl: 0, ...(plaie ? { plaie } : {}),
  };
}

/**
 * LE BROUILLON DU SOIN, tenu par la transition du jeu (`transitionDuJeu`) dans les deux sens. Hors combat, un soin
 * sans jet existe si et seulement si l'infirmerie est ouverte sans passe d'opération posée, sur son patient courant et
 * un acte ouvert : posé au premier acte ouvert (la reprise de l'opération armée d'abord) quand il manque, effacé quand
 * il est en trop, reposé quand le patient change ou que son acte se ferme. Un soin lancé et le combat n'y sont jamais
 * touchés.
 */
export function brouillonTenu(s: Pick<Jeu, 'medic' | 'battle' | 'party' | 'compagnies' | 'compagnieDuGroupe' | 'pendingHeal' | 'pendingSurgery'>): Partial<Pick<Jeu, 'pendingHeal'>> {
  const ph = s.pendingHeal;
  if (s.battle || ph?.roll != null) return {};
  const m = s.medic;
  if (!m || s.pendingSurgery) return ph ? { pendingHeal: null } : {};
  if (ph?.targetId === m.patientId && refusDeLActeALInfirmerie(s, ph.mode) === null) return {};
  const acte = (m.surgery ? [m.surgery.kind, ...HEAL_MODES] : HEAL_MODES).find((a) => refusDeLActeALInfirmerie(s, a) === null);
  if (acte) return { pendingHeal: soinDeLActe(s, acte) };
  return ph ? { pendingHeal: null } : {};
}

/** La passe d'opération que pose l'opération armée (`medic.surgery`), sur la valeur FIGÉE à l'armement : la ligne se
 *  monte sans fiche vivante. */
export function passeDeLOperation(s: Pick<Jeu, 'medic' | 'party' | 'compagnies'>): PendingSurgery {
  const m = garanti(s.medic, 'medic', 'infirmerie de la passe');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération armée');
  const patient = garanti(patientDe(s, m.patientId), m.patientId ?? undefined, 'patient opéré');
  const ligne = ligneDuSoigneur({ skill: sg.skill, support: sg.support }, sg.difficulty);
  return {
    healerId: sg.healerId ?? 'pnj-soigneur', targetId: patient.id,
    intBonus: sg.intBonus, ligne, ...cibleMesuree(ligne), roll: null, success: false, sl: 0, drCible: sg.drCible, cumDR: sg.cumDR,
  };
}

/** LDB 10 l.184 ; LDB 18 l.120/179 */
export function cibleDeLOperation(
  s: Pick<Jeu, 'party' | 'compagnies'>, p: Pick<PendingHeal, 'targetId' | 'plaie'>, kind: ActeOperatoire, cat: Catalogue,
): number {
  if (kind === 'chirurgie') return regle('chirurgie-dr-cible', cat);
  const patient = garanti(patientDe(s, p.targetId), p.targetId, 'patient de l’opération');
  const aReeduquer = recoverableTraumas(patient);
  return garanti(aReeduquer.find((x) => x.uid === p.plaie) ?? aReeduquer[0], patient.id, 'membre à rééduquer').drCible;
}
