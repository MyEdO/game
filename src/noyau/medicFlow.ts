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
import { getTestPolicy } from '../engine/testPolicy';
import { COND, faitsDesPoses, hasCondition, poserEtatAAuteur, releaseConditionLocks } from '../engine/conditions';
import { entreeDeFait } from '../engine/faits';
import { isHealable } from '../engine/healing';
import { removeSurgicalTrauma, recoverDisabledLimb } from '../engine/trauma';
import { fromBrass, toBrass } from '../engine/money';
import { t } from '../i18n';
import { distributeCredit, payFromGroup } from './bourseFlow';
import { touchActors } from './combatOrParty';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import { refusEnCombat } from './verrousDeFiche';
import { finishPlayerAction, instantaneAvantLeCoup, openContractionCascade, perdreDesBlessures } from './combatFlow';
import { cloturer, comptePorteursDeSuite, MAIN_RENDUE, type SignalDeSuite } from './combatEffects';
import { TIME_COST } from '../engine/timeCost';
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
  type MedicNpc,
  type MedicState,
} from './acteDeSoin';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { PendingHeal } from './pendings';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { GesteFermable } from './actionsDuNoyau';
import type { FabriqueDuNoyau, JeuDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables } from './tablesPosees';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ChoixDesFenetres, CorpsDesChoix } from './choixDesFenetres';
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
 *  (déjà roulé + influencé en modale), cumule le DR (repart à 0 sous 0, LDB 12 l.174) dans `medic.surgery` avant toute
 *  conséquence, puis joue le Round de la passe et sa suite (`poursuivreLOperation`, LDB 12 l.172).
 *  - `kind:'chirurgie'` : chaque passe inflige 1 Hémorragie et 1d10 PB par `perdreDesBlessures`, à la Localisation de la
 *    plaie opérée, le Corps pour une opération interne (LDB 10 l.184 ; #5173 c.7261759180 Q2, valeur maison).
 *  - `kind:'reeducation'` (« Épaule luxée »/« Genou démis », LDB 18 l.120/179) : AUCUN dégât.
 *  Une Blessure critique létale ouvre le Destin du patient (`finalizeHeroDeath`) : la passe s'arrête là, et sa suite se
 *  joue à sa résolution (`reprendreLOperationApresLeDestin`). */
function appliquerLaPasse(get: Get, set: Set): void {
  const ps = garanti(get().pendingSurgery, 'pendingSurgery', 'passe validée');
  const m = garanti(get().medic, ps.targetId, 'infirmerie de la passe');
  const sg = garanti(m.surgery, ps.targetId, 'opération de la passe');
  const { total: cum } = extendedTestStep(sg.cumDR, { success: ps.success, sl: ps.sl }, sg.drCible, getTestPolicy(get().catalogue).coeur); // Test étendu mutualisé (LDB 12)
  set({ pendingSurgery: null, medic: { ...m, surgery: { ...sg, cumDR: cum, last: { roll: garanti(ps.roll, ps.healerId, 'jet de la passe'), sl: ps.sl } } } });
  const patient = patientDe(get(), m.patientId);
  if (!patient) return fermerLOperation(get, set);
  const recovery = sg.kind === 'reeducation';
  const verb = recovery ? t('medic.verbRecovery') : t('medic.verbSurgery');
  const harm = recovery ? 0 : battleRng().int(1, 10);
  const log: EntreeDuJournal[] = [ligneDeTexte(t('medic.pass', { healer: sg.healerName, verb, patient: nomDe(patient), dr: `${ps.sl >= 0 ? '+' : ''}${ps.sl}`, cum, target: sg.drCible }))];
  const avant = comptePorteursDeSuite(get());
  if (!recovery) { // LDB 10 l.184
    const avantLaPasse = instantaneAvantLeCoup(patient);
    const { catalogue } = get();
    const poserHemorragie = () => poserEtatAAuteur(patient, COND.hemorragique, 1, null, {}, undefined, catalogue);
    for (const f of faitsDesPoses(patient, [COND.hemorragique], poserHemorragie)) log.push(entreeDeFait(patient, f));
    const plaie = patient.traumas?.find((x) => x.uid === sg.traumaUid);
    perdreDesBlessures(get, set, patient, harm, plaie?.location ?? 'corps', log, avantLaPasse); // #5173 c.7261759180 Q2
  }
  finishPlayerAction(get, set, { auteur: sg.healerId ?? null }, log, 'soin');
  if (get().pendingFateSave?.heroId === patient.id) return;
  suivreLaPasse(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined);
}

/** Le Round de la passe écoulé (LDB 12 l.172), puis l'opération poursuivie (`poursuivreLOperation`), du bon côté d'un dé
 *  que la passe a ouvert (`cloturer`). */
function suivreLaPasse(get: Get, set: Set, applique: SignalDeSuite): void {
  cloturer(get, set, applique, [{ verbe: 'avancerHorloge', minutes: TIME_COST.combatRound }, { verbe: 'poursuivreLOperation' }]);
}

/** Ferme l'opération armée et sa passe : le cumul du Test étendu est perdu (LDB 12 l.170-174), dit au journal dès
 *  qu'une passe a été appliquée. */
function fermerLOperation(get: Get, set: Set): void {
  const m = garanti(get().medic, 'medic', 'infirmerie de l’opération fermée');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération fermée');
  set({ pendingSurgery: null, medic: { ...m, surgery: undefined } });
  if (sg.last) get().ecrireAuJournal(ligneDeTexte(t('medic.interrupted', { healer: sg.healerName })));
}

/** L'opération après le Round de sa passe : fermée quand le patient est mort ou absent, ou le chirurgien d'une fiche
 *  mort, Inconscient ou absent ; réussie à la cible atteinte ; sinon, armée sans passe posée, sa reprise offerte par le
 *  brouillon (`brouillonTenu`) parmi les actes immédiats. Un patient Inconscient
 *  ne ferme rien (LDB 10 l.184).
 *  - Chirurgie réussie : Blessure Critique réparée, verrous d'État « par Chirurgie » levés, Test d'infection du PATIENT
 *    (LDB 10 l.184) en ÉTAPE de cascade INFLUENÇABLE (`openContractionCascade`).
 *  - Rééducation réussie (cible DR 6) : usage du membre rendu + `recoveryPenalty` d'une durée d'horloge PARTAGÉE de
 *    1d10 jours (LDB 18 l.120/179). */
function poursuivreLOperation(get: Get, set: Set): void {
  const m = garanti(get().medic, 'medic', 'infirmerie de l’opération poursuivie');
  const sg = garanti(m.surgery, m.patientId ?? undefined, 'opération poursuivie');
  const patient = patientDe(get(), m.patientId);
  const chirurgien = m.npc ? undefined : patientDe(get(), sg.healerId ?? null);
  const chirurgienHorsDEtat = !m.npc && (!chirurgien || chirurgien.dead || hasCondition(chirurgien, COND.inconscient));
  if (!patient || patient.dead || chirurgienHorsDEtat) return fermerLOperation(get, set);
  if (sg.cumDR < 0) return fermerLOperation(get, set); // CRB 076 l.113
  if (sg.cumDR < sg.drCible) return void set(touchActors(get()));
  const log: EntreeDuJournal[] = [];
  set({ medic: { ...m, surgery: undefined } });
  if (sg.kind === 'reeducation') {
    const { penalty, log: recLog } = recoverDisabledLimb(patient, sg.traumaUid);
    log.push(...recLog.map((l) => ligneDeTexte(l)));
    // `defaultUntilTime` : la même échéance à toutes les ops sans durée propre.
    if (penalty.length) {
      const { gameTime: now, forgerUnId: idNeuf, catalogue } = get();
      log.push(...applyOps(patient, penalty, {
        idNeuf, rng: battleRng(), auteurId: null, now, defaultUntilTime: now + d10(battleRng()) * 24 * 60, catalogue,
        source: { kind: 'regle', id: 'blessures-critiques' },
      }));
    }
    return finishPlayerAction(get, set, { auteur: sg.healerId ?? null }, log, 'soin');
  }
  if (sg.traumaUid) log.push(...removeSurgicalTrauma(patient, sg.traumaUid).map((l) => ligneDeTexte(l)));
  log.push(...releaseConditionLocks(patient, 'surgery', get().catalogue)); // LDB 18
  finishPlayerAction(get, set, { auteur: sg.healerId ?? null }, log, 'soin');
  openContractionCascade(get, set, patient, 'infection-mineure', 'accessible', t('medic.afterSurgery'));
}

/** Le Destin du patient `heroId` qu'une passe a ouvert (LDB 17 l.29-32) : « Comment ça a pu rater ? » rejoue la suite
 *  de la passe ; « Meurs un autre jour » et la mort ferment l'opération. Sans opération dont la passe attend sur ce
 *  patient, rien. */
export function reprendreLOperationApresLeDestin(get: Get, set: Set, heroId: string, issue: ChoixDesFenetres['destin']['issue']): void {
  const m = get().medic;
  if (!m?.surgery || get().pendingSurgery || m.patientId !== heroId) return;
  if (issue === 'eviter') suivreLaPasse(get, set, undefined);
  else fermerLOperation(get, set);
}

/** Annule la Chirurgie : le cumul du Test étendu (LDB 12 l.170-174) est perdu. Jamais commencée
 *  (aucune passe appliquée) → l'acte PNJ, débité au lancer, est remboursé. Ferme la passe en cours
 *  (`pendingSurgery`) ET l'opération armée (`medic.surgery`). */
function abandonnerLOperation(get: Get, set: Set): void {
  const m = get().medic;
  const sg = m?.surgery;
  if (!m || !sg) { set({ pendingSurgery: null }); return; }
  if (!sg.last && sg.debits && m.patientId) {
    const tarif = fromBrass(Object.values(sg.debits).reduce((n, d) => n + toBrass(d), 0));
    distributeCredit(get, set, tarif, sg.debits, { motif: 'soins', beneficiaires: { [m.patientId]: tarif } });
  }
  fermerLOperation(get, set);
}

/** L'opération que le brouillon `p` arme. */
function operationArmee(s: Pick<JeuDuNoyau, 'party' | 'compagnies' | 'catalogue'>, p: PendingHeal, kind: ActeOperatoire): NonNullable<MedicState['surgery']> {
  const drCible = cibleDeLOperation(s, p, kind, s.catalogue);
  return {
    kind, difficulty: p.difficulty, healerId: p.healerId, healerName: p.healerName, skill: p.skillValue, support: p.support,
    intBonus: p.intBonus, ...(p.plaie ? { traumaUid: p.plaie } : {}), drCible, cumDR: 0,
    stake: stakeRef('flux', HEAL_STAKE[kind], { values: { drCible } }, s.catalogue),
  };
}

/**
 * Le LANCER de l'acte hors combat (`jetLancer('soins')`) : jugé par `refusDeLActeALInfirmerie` ; le tarif d'un PNJ se
 * débite ici, jamais au brouillon — DÉPENSE DE GROUPE (arbitrage user 2026-07-20 : « le groupe peut se cotiser pour
 * payer […] les soins »). Un acte d'opération arme l'opération (ou reprend l'opération armée, sans nouveau débit) et pose
 * sa passe à la place du brouillon. Rend `true` quand le jet du soin reste à tirer.
 */
export function lancerLActeDeSoin(get: Get, set: Set, p: PendingHeal): boolean {
  const etat = get();
  const refus = refusDeLActeALInfirmerie(etat, p.mode);
  if (refus) {
    refuserGesteDuSiege(get, set, refus);
    return false;
  }
  const m = garanti(etat.medic, p.mode, 'infirmerie du lancer');
  const reprise = m.surgery?.kind === p.mode ? m.surgery : undefined;
  const nouvelle = !reprise && estOperation(p.mode) ? operationArmee(etat, p, p.mode) : undefined;
  const montant = reprise ? undefined : m.npc?.acts.find((a) => a.act === p.mode)?.montant;
  const debits = montant ? payFromGroup(get, set, montant, { motif: 'soins', ...(m.patientId ? { beneficiaires: { [m.patientId]: montant } } : {}) }, m.npc?.portee) : null;
  const surgery = reprise ?? (nouvelle && (debits ? { ...nouvelle, debits } : nouvelle));
  if (!surgery) return true;
  const medic = { ...garanti(get().medic, p.mode, 'infirmerie du lancer'), surgery };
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

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    poursuivreLOperation: (get, set) => poursuivreLOperation(get, set),
  },
} satisfies FragmentDeTables;
