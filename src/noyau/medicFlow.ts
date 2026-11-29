/**
 * INFIRMERIE — flux de soins HORS COMBAT unifié (Guérison / Hémorragie / Déchirure / Chirurgie) :
 * une modale PERSISTANTE (MedicModal) — bandeau patients → dossier (actes) → zone de jet — qui ne
 * se ferme pas entre deux actes. Le RAW vit dans engine/healing + engine/trauma (sources uniques),
 * ici : orchestration seulement. En combat, le flux de la console reste (un acte = une Action).
 *
 * La CHIRURGIE (Test ÉTENDU, LDB 10 l.184 / 12 l.200) est « armée » sur l'infirmerie (`medic.surgery` :
 * chirurgien figé, patient verrouillé) ; chaque passe est un jet INFLUENÇABLE (`pendingSurgery` via
 * `FLOWS.chirurgie` — Chance/Pacte/Résilience comme tout jet de héros), qui inflige 1d10 PB + 1 Hémorragie
 * et cumule le DR (DrBar) à l'application (`jetValider('chirurgie')`). Le Test d'infection du patient (cible atteinte)
 * est un jet SUBI poussé en RÉVÉLATION témoin. Entre deux passes, Bander (wounds) et Hémorragie (bleed)
 * redeviennent des ACTES NORMAUX du même patient — jet complet (Chance/Résilience), sans interrompre le cumul.
 *
 * L'acte se choisit par le réglage `soins.mode` du brouillon que la transition du jeu tient (`acteDeSoin.ts`), et se
 * joue par `jetLancer('soins')`. Acte PAYANT (PNJ `medicalAid`, LDB 75 : l'aide médicale se paie à l'acte, 4-6
 * pistoles) : débit au lancer ; arrêter une opération jamais commencée rembourse.
 */
import { ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import { locationLabel } from '../engine/types';
import type { IdDePlaieDeLOperation } from './designations';
import { garanti } from '../lib/garanti';
import type { CloturesDuJet } from './rollFlowSpecs';
import { battleRng } from './battleRng';
import { d10 } from '../engine/dice';
import { applyOps } from '../engine/ops';
import { extendedTestStep } from '../engine/tests';
import { addCondition, faitsDesPoses, loseWounds, releaseConditionLocks } from '../engine/conditions';
import { constaterDans, type Applique } from '../engine/faits';
import { isHealable } from '../engine/healing';
import { removeSurgicalTrauma, recoverDisabledLimb } from '../engine/trauma';
import { toMoney } from '../engine/money';
import { t } from '../i18n';
import { distributeCredit, payFromGroup } from './bourseFlow';
import { touchActors } from './combatOrParty';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import { refusEnCombat } from './verrousDeFiche';
import { finishPlayerAction, openContractionCascade } from './combatFlow';
import {
  cibleDeLOperation,
  estOperation,
  HEAL_STAKE,
  passeDeLOperation,
  patientDe,
  plaiesDeLOperation,
  refusDeLActeALInfirmerie,
  refusDuPatient,
  type ActeOperatoire,
  type MedicCost,
  type MedicNpc,
  type MedicState,
} from './acteDeSoin';
import { flowStakeRef } from '../data';
import type { PendingHeal } from './pendings';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { GesteFermable } from './actionsDuNoyau';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import { nomDe } from '../engine/nom';
import { membresDeLaCompagnieDuGroupe, type EtatDesCompagnies } from './compagnies';

/** Refus d'ouvrir l'infirmerie, tenue par le PNJ `npc` s'il y en a un : la raison affichée, ou `null`. En combat, les
 *  soins passent par la console. Sur un patient DEMANDÉ (`heroId`), son refus (`refusDuPatient`) ; sinon, il faut un
 *  patient qui s'offre, et le refus dit pourquoi le premier blessé ne s'offre pas. Verdict UNIQUE du geste
 *  `ouvrirLeMedecin` et de son offre (`gesteDeSoins`). */
export function refusDeSoins(s: Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'compagnieDuGroupe'>, heroId?: string, npc?: MedicNpc): string | null {
  const enCombat = refusEnCombat('medic.inCombat')(s);
  if (enCombat) return enCombat;
  if (heroId != null) return refusDuPatient(s, heroId, { npc });
  if (patientParDefaut(s, npc)) return null;
  const blesse = membresDeLaCompagnieDuGroupe(s).find(isHealable);
  return blesse ? refusDuPatient(s, blesse.id, { npc }) : t('medic.personneASoigner');
}

/** L'offre de soigner le patient `patientId` (`ouvrirLeMedecin`) : son refus, `refusDeSoins`. PUR. */
export function gesteDeSoins(s: Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'compagnieDuGroupe'>, patientId: string): GesteFermable {
  return { geste: { verbe: 'ouvrirLeMedecin', args: [patientId] }, refus: refusDeSoins(s, patientId) };
}

/** Le premier membre de la compagnie du groupe que l'infirmerie soigne (`refusDuPatient`, MyEdO/game#5251). */
const patientParDefaut = (s: EtatDesCompagnies, npc?: MedicNpc): string | undefined =>
  membresDeLaCompagnieDuGroupe(s).find((h) => refusDuPatient(s, h.id, { npc }) === null)?.id;

/** Ouvre l'infirmerie (hors combat), tenue par le PNJ soigneur `npc` s'il y en a un (effet `medicalAid`), ou dit son
 *  refus (`refusDeSoins`). Patient : celui demandé, sinon le premier qui s'offre. */
export function ouvrirLeMedecin(get: Get, set: Set, patientId?: string, npc?: MedicNpc): void {
  const refus = refusDeSoins(get(), patientId, npc);
  if (refus) return void refuserGeste(get, set, refus);
  set({ medic: { npc, patientId: patientId ?? garanti(patientParDefaut(get(), npc), undefined, 'patient de l’infirmerie') } });
}

/** Les Blessures Critiques que le choix `infirmerie.plaie` ouvre (`plaiesDeLOperation`), chacune nommée avec sa
 *  Localisation. PUR. */
export function plaiesNommees(s: Jeu): { uid: IdDePlaieDeLOperation; libelle: string }[] {
  const patientId = s.medic?.patientId;
  const patient = patientDe(s, patientId ?? null);
  return patient ? plaiesDeLOperation(s).map((p) => ({ uid: p.uid, libelle: t('medic.plaie', { plaie: p.label, localisation: locationLabel(p.location, patient.bodyShape) }) })) : [];
}

/** APPLIQUE une passe de l'opération étendue (calque `jetValider('testEtendu')`) : prend le jet FIGÉ de `pendingSurgery`
 *  (déjà roulé + influencé en modale) et cumule le DR (repart à 0 sous 0, LDB 12 l.174).
 *  - `kind:'chirurgie'` : chaque passe inflige 1d10 PB + 1 Hémorragie (LDB 10 l.184). Cible atteinte, même à 0 PB →
 *    Blessure Critique réparée + Test d'infection du PATIENT (LDB 10 l.184) DIFFÉRÉ en ÉTAPE de cascade INFLUENÇABLE
 *    (`maladieDeFinDeCombat`, jumeau de fin de combat) ; cible manquée à 0 PB → interruption (#5173).
 *  - `kind:'reeducation'` (« Épaule luxée »/« Genou démis », LDB 18 l.120/179) : AUCUN dégât. Cible DR 6 atteinte →
 *    usage du membre rendu (séquelle « membre désactivé » retirée) + `recoveryPenalty` posé à la cible avec une
 *    durée d'horloge PARTAGÉE de 1d10 jours (charMod −10 / `moveScale` jambe) ; pas de Test d'infection.
 *  Sinon (les deux) → cumule sur `medic.surgery` et RÉOUVRE la passe suivante. */
function appliquerLaPasse(get: Get, set: Set): void {
  const ps = get().pendingSurgery;
  const m = get().medic;
  const sg = m?.surgery;
  if (!ps || !m || !sg) return;
  const patient = patientDe(get(), m.patientId);
  if (!patient) { set({ pendingSurgery: null, medic: { ...m, surgery: undefined } }); return; }
  const { total: cum } = extendedTestStep(sg.cumDR, { success: ps.success, sl: ps.sl }, sg.drCible); // Test étendu mutualisé (LDB 12)
  const recovery = sg.kind === 'reeducation';
  const verb = recovery ? t('medic.verbRecovery') : t('medic.verbSurgery');
  const harm = recovery ? 0 : battleRng().int(1, 10);
  const consequences: Applique = { lignes: [], faits: [] };
  if (!recovery) { // LDB 10 l.184
    loseWounds(patient, harm, consequences);
    for (const f of faitsDesPoses(patient, ['hemorragique'], () => addCondition(patient, 'hemorragique'))) constaterDans(consequences, f);
  }
  const log: EntreeDuJournal[] = [ligneDeTexte(t('medic.pass', { healer: sg.healerName, verb, patient: nomDe(patient), dr: `${ps.sl >= 0 ? '+' : ''}${ps.sl}`, cum, target: sg.drCible, suite: recovery ? t('medic.fragPassEnd') : t('medic.fragPassHarm', { harm }) })), ...consequences.lignes];
  if (cum >= sg.drCible) { // cible atteinte
    if (recovery) {
      const { penalty, log: recLog } = recoverDisabledLimb(patient, sg.traumaUid);
      log.push(...recLog.map((l) => ligneDeTexte(l)));
      // Pénalité 1d10 jours (LDB 18 l.120/179) : durée d'horloge PARTAGÉE (charMod −10 ET Mouvement ÷2 de la jambe
      // expirent ENSEMBLE) — `defaultUntilTime` fournit la même échéance à toutes les ops sans durée propre.
      if (penalty.length) {
        const now = get().gameTime;
        log.push(...applyOps(patient, penalty, { idNeuf: get().forgerUnId, rng: battleRng(), now, defaultUntilTime: now + d10(battleRng()) * 24 * 60 }).lignes);
      }
      set({ pendingSurgery: null, medic: { ...m, surgery: undefined } });
      finishPlayerAction(get, set, log, 'soin');
      return;
    }
    if (sg.traumaUid) log.push(...removeSurgicalTrauma(patient, sg.traumaUid).map((l) => ligneDeTexte(l))); // Chirurgie : Blessure Critique réparée (s'il y en a une à opérer)
    log.push(...releaseConditionLocks(patient, 'surgery').lignes); // verrous d'État « ne peut être retiré que par Chirurgie » (Hémorragie interne, LDB 18)
    set({ pendingSurgery: null, medic: { ...m, surgery: undefined } });
    finishPlayerAction(get, set, log, 'soin');
    // Test d'infection du PATIENT (LDB 10 l.184) : Résistance Accessible (+20) — plus un jet SILENCIEUX
    // mais une ÉTAPE INFLUENÇABLE (cascade `maladieDeFinDeCombat`, jumeau d'`openCombatEndCascade` :
    // Chance/Résilience + auto-succès Résistance (Menace : Maladie), LDB 17/10). La contraction
    // (`applyContraction`) est appliquée à la VALIDATION de l'étape, jamais avant l'influence.
    openContractionCascade(get, set, patient, 'infection-mineure', 'accessible', t('medic.afterSurgery'));
    return;
  }
  if (!recovery && patient.wounds.current <= 0) { // #5173
    log.push(ligneDeTexte(t('medic.patientSinks', { patient: nomDe(patient) })));
    set({ pendingSurgery: null, medic: { ...m, surgery: undefined } });
    finishPlayerAction(get, set, log, 'soin');
    return;
  }
  // Passe intermédiaire : cumule (medic.surgery), journalise, et RÉOUVRE la passe suivante (FLOWS.chirurgie).
  const medic = { ...m, surgery: { ...sg, cumDR: cum, last: { roll: garanti(ps.roll, ps.healerId, 'jet de la passe'), sl: ps.sl } } };
  set({ medic, pendingSurgery: passeDeLOperation({ ...get(), medic }), ...touchActors(get()) });
  get().ecrireAuJournal(log[0]);
}

/** Annule la Chirurgie : le cumul du Test étendu (LDB 12 l.170-174) est perdu. Jamais commencée
 *  (aucune passe appliquée) → l'acte PNJ, débité au lancer, est remboursé. Ferme la passe en cours
 *  (`pendingSurgery`) ET l'opération armée (`medic.surgery`). */
function abandonnerLOperation(get: Get, set: Set): void {
  const m = get().medic;
  const sg = m?.surgery;
  if (!m || !sg) { set({ pendingSurgery: null }); return; }
  if (!sg.last && sg.paidCost && m.patientId) distributeCredit(get, set, toMoney(sg.paidCost), undefined, { motif: 'soins', beneficiaires: { [m.patientId]: toMoney(sg.paidCost) } }); // remboursé au groupe (payeur), symétrique du débit `payFromGroup`
  set({ pendingSurgery: null, medic: { ...m, surgery: undefined } });
  if (sg.last) get().ecrireAuJournal(ligneDeTexte(t('medic.interrupted', { healer: sg.healerName })));
}

/** L'opération que le brouillon `p` arme, son prix `paidCost` débité. */
function operationArmee(s: Pick<Jeu, 'party' | 'compagnies'>, p: PendingHeal, kind: ActeOperatoire, paidCost: MedicCost | undefined): NonNullable<MedicState['surgery']> {
  const drCible = cibleDeLOperation(s, p, kind);
  return {
    kind, difficulty: p.difficulty, healerId: p.healerId, healerName: p.healerName, skill: p.skillValue, support: p.support,
    intBonus: p.intBonus, ...(p.plaie ? { traumaUid: p.plaie } : {}), drCible, cumDR: 0, paidCost,
    stake: flowStakeRef(HEAL_STAKE[kind], { values: { drCible } }),
  };
}

/**
 * Le LANCER de l'acte hors combat (`jetLancer('soins')`) : jugé par `refusDeLActeALInfirmerie` ; le tarif d'un PNJ se
 * débite ici, jamais au brouillon — DÉPENSE DE GROUPE (arbitrage user 2026-07-20 : « le groupe peut se cotiser pour
 * payer […] les soins »). Un acte d'opération arme l'opération (ou reprend l'opération armée, sans nouveau débit) et pose
 * sa passe à la place du brouillon. Rend `true` quand le jet du soin reste à tirer.
 */
export function lancerLActeDeSoin(get: Get, set: Set, p: PendingHeal): boolean {
  const refus = refusDeLActeALInfirmerie(get(), p.mode);
  if (refus) {
    refuserGesteDuSiege(get, set, refus);
    return false;
  }
  const m = garanti(get().medic, p.mode, 'infirmerie du lancer');
  const reprise = m.surgery?.kind === p.mode;
  const cout = reprise ? undefined : m.npc?.acts.find((a) => a.act === p.mode)?.cost;
  if (cout) payFromGroup(get, set, toMoney(cout), { motif: 'soins', ...(m.patientId ? { beneficiaires: { [m.patientId]: toMoney(cout) } } : {}) });
  if (!estOperation(p.mode)) return true;
  const medic = { ...garanti(get().medic, p.mode, 'infirmerie du lancer'), surgery: reprise ? m.surgery : operationArmee(get(), p, p.mode, cout) };
  set({ medic, pendingHeal: null, pendingSurgery: passeDeLOperation({ ...get(), medic }) });
  return false;
}

export function creerActionsDuMedecin(get: Get, set: Set) {
  return {
    ouvrirLeMedecin: (patientId) => ouvrirLeMedecin(get, set, patientId),
  } satisfies FabriqueDuNoyau;
}

/** Les choix de l'infirmerie (`CorpsDesChoix`) : le patient, verrouillé pendant un soin (`OUVERTS_DU_CHOIX`), le
 *  brouillon du soin suivant le patient (`brouillonTenu`) ; l'abandon de l'opération ; la Blessure Critique visée,
 *  celle de l'opération armée, sinon celle du brouillon d'une opération (`plaiesDeLOperation`). */
export function choixDuMedecin(get: Get, set: Set) {
  return {
    infirmerie: {
      patient: (id) => set({ medic: { ...garanti(get().medic, id, 'infirmerie du patient'), patientId: id } }),
      abandon: () => abandonnerLOperation(get, set),
      plaie: (uid) => {
        const m = garanti(get().medic, uid, 'infirmerie de la plaie');
        if (m.surgery) return void set({ medic: { ...m, surgery: { ...m.surgery, traumaUid: uid } } });
        set({ pendingHeal: { ...garanti(get().pendingHeal, uid, 'brouillon de l’opération'), plaie: uid } });
      },
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** L'infirmerie se ferme hors soin en cours (`MODAL_DEFS.infirmerie.sortieFermee`) ; son brouillon part avec elle
 *  (`brouillonTenu`). */
export function sortiesDuMedecin(_get: Get, set: Set) {
  return { infirmerie: () => set({ medic: null }) } satisfies Partial<SortiesDeFenetre>;
}

export function cloturesDuMedecin(get: Get, set: Set) {
  return { chirurgie: () => appliquerLaPasse(get, set) } satisfies Partial<CloturesDuJet>;
}
