/**
 * LE SOIN DÉCLARÉ (`pendingHeal`) : le soigneur, le Test qu'il jette et les Bandages qu'il engage (LDB 09 l.255-261 ;
 * LDB 74 l.41 ; LDB 12), lus à l'identique par l'ouverture, les réglages `soins.soigneur`/`soins.test`/`soins.bandages`, le résolveur
 * (`FLOWS.soins`, `jetValider('soins')`) et la fenêtre (`fenetreDuSoin`). PUR.
 */
import type { RaisonDuRefus } from '../engine/journal';
import { unitesOffertes } from './drDuSoin';
import { avecSigne } from '../lib/avecSigne';
import type { Combatant, Trauma } from '../engine/types';
import type { SupportDetail } from '../engine/skills';
import { peutTenter, testValue } from '../engine/skills';
import {
  acteDuBandage,
  actePanse,
  actesDeSoinOfferts,
  bandageSeul,
  libelleDeLActe,
  difficulteDuSoin,
  IDS_DU_TEST_DE_SOIN,
  porteDesBandages,
  raisonDeModeDeSoinEnCombat,
  refusDuTestDeSoin,
  soinDOuverture,
  TESTS_DE_SOIN,
  type HealMode,
  type ParametresDeSoin,
  type TestDeSoin,
} from '../engine/healing';
import { t } from '../i18n';
import { regimeDesBlessures } from '../engine/regimeDesBlessures';
import { catalogueDu } from '../engine/catalogueDu';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { PendingHeal } from './pendings';
import type { IdDeHeros } from './designations';
import { gesteDuReglage, type ChoixNomme } from './reglages';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { actorIn } from './monde/combatants';
import { libelleDuSoin } from './jetsEnVue';
import { libelleDuReglage } from './libelles';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  exigeUnChirurgien,
  patientDe,
  patientDuSoin,
  poseurDeBandage,
  refusDeLActeALInfirmerie,
  testDuPraticien,
  TESTS_DE_L_INFIRMERIE,
  type ActeOperatoire,
  type EtatDesPatients,
  type MedicNpc,
} from './acteDeSoin';
import { porteursDeLaCotisation, totalDesBourses } from './bourseFlow';
import { surgeryTraumas, recoverableTraumas } from '../engine/trauma';
import { type Money } from '../engine/money';
import { nomDe, nomOuAbsence } from '../engine/nom';

/** Les paramètres déclarés du soin `ph`, que l'annonce et le résolveur lisent tous deux. */
const parametresDuSoin = (ph: Pick<PendingHeal, 'test' | 'bandagesDe'>): ParametresDeSoin => ({ test: ph.test, bandages: ph.bandagesDe != null });

/** Valeur, Difficulté et ligne du Test de soin `test` d'un soigneur combattant ; Guérison : Soutien `support` fondu
 *  (LDB 12). Lu par l'ouverture en combat et par les réglages `soins.test`/`soins.mode`. */
export function jetDuSoigneur(soigneur: Combatant, test: TestDeSoin, mode: HealMode, patient: Combatant, cat: CatalogueDeLaPartie['catalogue'], support?: SupportDetail): { skillValue: number; difficulty: PendingHeal['difficulty']; ligne: RollLineParts } {
  const ids = IDS_DU_TEST_DE_SOIN[test];
  const soutien = test === 'guerison' ? support : undefined;
  const skillValue = testValue(soigneur, ids, undefined, cat) + (soutien?.bonus ?? 0);
  const difficulty = difficulteDuSoin(test, mode, cat, patient);
  return { skillValue, difficulty, ligne: rollLine({ actor: soigneur, test: ids, difficulty, valeur: skillValue, soutien }, cat) };
}

/** Pourquoi le héros `porteurId` ne peut engager ses Bandages dans le soin en cours (`porteurId` `null` : les retirer),
 *  `null` s'il le peut. La propriété (seul le siège du porteur déclare) est jugée par la route du réglage `soins.bandages`
 *  (`netOwnership`). VERDICT UNIQUE du geste et de la fenêtre. */
export function refusDesBandages(s: Pick<Jeu, 'pendingHeal' | 'battle' | 'party'> & Partial<CatalogueDeLaPartie>, porteurId: string | null): RaisonDuRefus | null {
  const ph = garanti(s.pendingHeal, porteurId ?? undefined, 'soin des Bandages');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  if (porteurId == null && bandageSeul(ph.test, catalogueDu(s), ph.roll, ph.mode)) return { motif: 'bandageAEngager' };
  if (porteurId == null) return ph.test === 'dexterite' ? { motif: 'bandagesConditionDeLaDexterite' } : null;
  if (!actePanse(ph.mode, catalogueDu(s))) return { motif: 'bandagesSansEffet' };
  if (s.battle && (ph.mode === 'bandage' || regimeDesBlessures(catalogueDu(s)).regime === 'crb') && porteurId !== ph.healerId && porteurId !== ph.targetId) return { motif: 'bandagesHorsContact' };
  const porteur = actorIn(s as Jeu, porteurId);
  return porteur && porteDesBandages(porteur) ? null : { motif: 'bandagesAbsents', qui: nomOuAbsence(porteur, 'combattant', porteurId) };
}

/** Le patient du soin en cours (`patientDuSoin`). */
const patientDuSoinEnCours = (s: EtatDesPatients, ph: PendingHeal): Combatant => garanti(patientDuSoin(s as Jeu, ph.targetId), ph.targetId, 'patient du soin');

/** Pourquoi le Test `test` est refusé au soin en cours, `null` s'il s'offre. VERDICT UNIQUE du réglage `soins.test` et de la fenêtre. */
export function refusDuTestDuSoin(s: EtatDesPatients & Pick<Jeu, 'pendingHeal'>, test: TestDeSoin): RaisonDuRefus | null {
  const ph = garanti(s.pendingHeal, test, 'soin du Test');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  return refusDuTestDeSoin(actorIn(s as Jeu, ph.healerId) ?? null, ph.mode, { test, bandages: ph.bandagesDe != null }, patientDuSoinEnCours(s, ph), catalogueDu(s), s.battle ? undefined : s.party);
}

/** Pourquoi le héros `soigneurId` ne peut pas prendre le soin en cours, `null` s'il le peut : seuls les héros soignent
 *  à l'infirmerie, avant le jet, hors d'une opération armée (son chirurgien est figé) ; et il doit pouvoir tenter l'acte
 *  (`refusDeLActeALInfirmerie`). VERDICT UNIQUE du réglage `soins.soigneur` et de la fenêtre. */
export function refusDuSoigneur(s: EtatDesPatients & Pick<Jeu, 'pendingHeal' | 'pendingSurgery' | 'medic'>, soigneurId: IdDeHeros): RaisonDuRefus | null {
  const ph = garanti(s.pendingHeal, soigneurId, 'soin du soigneur');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  if (s.battle || !s.medic) return { motif: 'soigneurEnCombat' };
  if (s.medic.npc) return { motif: 'soigneurPnj', qui: dataLabel(s.medic.npc.label) };
  if (s.medic.surgery) return { motif: 'operationEnCours' };
  return refusDeLActeALInfirmerie({ ...s, medic: { ...s.medic, soigneurId } }, ph.mode);
}

/** Pourquoi l'acte `mode` est refusé au soin en cours, `null` s'il s'offre : en combat, le patient
 *  (`raisonDeModeDeSoinEnCombat`) puis le Test déclaré (`refusDuTestDeSoin`) ; hors combat, l'infirmerie
 *  (`refusDeLActeALInfirmerie`). VERDICT UNIQUE du réglage `soins.mode`, de son lancer et de la fenêtre. */
export function refusDuModeDuSoin(s: EtatDesPatients & Pick<Jeu, 'pendingHeal' | 'pendingSurgery' | 'medic'>, mode: HealMode): RaisonDuRefus | null {
  const ph = garanti(s.pendingHeal, mode, 'soin de l’acte');
  if (ph.roll != null) return { motif: 'jetFerme', fermeture: 'jetLance' };
  if (!s.battle) return refusDeLActeALInfirmerie(s, mode);
  const patient = patientDuSoinEnCours(s, ph);
  const cat = catalogueDu(s);
  const refus = raisonDeModeDeSoinEnCombat(patient, mode, cat);
  if (refus) return refus;
  const soigneur = actorIn(s as Jeu, ph.healerId) ?? null;
  if (ph.mode !== mode && (ph.mode === 'bandage' || mode === 'bandage') && soigneur && soinDOuverture(soigneur, mode, patient, cat)) return null;
  return refusDuTestDeSoin(soigneur, mode, parametresDuSoin(ph), patient, cat);
}

/** La fenêtre du soin en données : le patient, le soigneur, l'acte, le Test et les Bandages engagés (réglages
 *  `soins.soigneur`, `soins.mode`, `soins.test`, `soins.bandages`), chaque option avec sa raison de refus ; `null` sans
 *  soin en attente. Les soigneurs offerts : à l’infirmerie sans PNJ, les héros qui peuvent tenter un des `TESTS_DE_L_INFIRMERIE` ; les
 *  porteurs offerts : les héros présents qui portent des Bandages. PUR. */
export function fenetreDuSoin(s: Jeu & Partial<CatalogueDeLaPartie>): { patientId: string; soigneur: ChoixNomme<IdDeHeros> | null; mode: ChoixNomme<HealMode>; test: ChoixNomme<TestDeSoin>; bandages: ChoixNomme<string> | null } | null {
  const ph = s.pendingHeal;
  if (!ph) return null;
  const pool = (s.battle?.combatants ?? s.party).filter((c) => c.kind === 'heros');
  const porteurs = pool.filter((c) => porteDesBandages(c) || c.id === ph.bandagesDe);
  const soigneurs = s.battle || !s.medic || s.medic.npc ? [] : s.party.filter((h) => (acteDuBandage(ph.mode, catalogueDu(s)) && poseurDeBandage(h, catalogueDu(s), ph.mode)) || TESTS_DE_L_INFIRMERIE.some((test) => peutTenter(h, IDS_DU_TEST_DE_SOIN[test], catalogueDu(s))));
  return {
    patientId: ph.targetId,
    soigneur: soigneurs.length ? {
      geste: gesteDuReglage('soins', 'soigneur'), libelle: libelleDuReglage('soins', 'soigneur', catalogueDu(s)), choisie: ph.healerId,
      options: soigneurs.map((h) => ({ valeur: h.id, libelle: nomDe(h), refus: h.id === ph.healerId ? null : refusDuSoigneur(s, h.id) })),
    } : null,
    mode: {
      geste: gesteDuReglage('soins', 'mode'), libelle: libelleDuReglage('soins', 'mode', catalogueDu(s)), choisie: ph.mode,
      options: actesDeSoinOfferts(catalogueDu(s)).map((mode) => ({ valeur: mode, libelle: libelleDeLActe(mode, catalogueDu(s)), refus: refusDuModeDuSoin(s, mode) })),
    },
    test: {
      geste: gesteDuReglage('soins', 'test'), libelle: libelleDuReglage('soins', 'test', catalogueDu(s)), choisie: ph.test,
      options: TESTS_DE_SOIN.map((test) => ({ valeur: test, libelle: libelleDuSoin(test, catalogueDu(s), ph.roll, ph.mode), refus: test === ph.test ? null : refusDuTestDuSoin(s, test) })),
    },
    bandages: actePanse(ph.mode, catalogueDu(s)) && porteurs.length ? {
      geste: gesteDuReglage('soins', 'bandages'), libelle: libelleDuReglage('soins', 'bandages', catalogueDu(s)), choisie: ph.bandagesDe,
      options: [
        { valeur: null, libelle: t('heal.sansBandages'), refus: ph.bandagesDe == null ? null : refusDesBandages(s, null) },
        ...porteurs.map((c) => ({ valeur: c.id, libelle: t('heal.bandagesDe', { name: nomDe(c) }), refus: c.id === ph.bandagesDe ? null : refusDesBandages(s, c.id) })),
      ],
    } : null,
  };
}

/** L'infirmerie ouverte hors combat : son `patient`, chaque plaie qui y attend une opération et l'acte qui la traite ; le
 *  praticien qui la tient (`null` : les héros se soignent entre eux), le Test qu'il jette et sa valeur ; pour chaque acte
 *  offert, ce qu'il exige (son Test, ou le Talent d'un chirurgien) et son tarif ; ce que les bourses qui paient tiennent.
 *  `null` sans infirmerie ouverte. PUR. */
export function infirmerieEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): {
  patient: Combatant;
  plaies: { plaie: Trauma; acte: ActeOperatoire }[];
  praticien: { nom: MedicNpc['label']; test: string; valeur: number | null } | null;
  actes: ReadonlyMap<HealMode, { exige: string; prix: Money | null }>;
  bourse: Money;
} | null {
  const m = s.medic, cat = catalogueDu(s);
  const patient = m && !s.battle ? patientDe(s, m.patientId) : undefined;
  if (!m || !patient) return null;
  const test = testDuPraticien(patient, cat);
  return {
    patient,
    plaies: [...surgeryTraumas(patient).map((plaie) => ({ plaie, acte: 'chirurgie' as const })), ...recoverableTraumas(patient).map((plaie) => ({ plaie, acte: 'reeducation' as const }))],
    praticien: m.npc ? { nom: m.npc.label, test: libelleDuSoin(test, cat), valeur: (test === 'guerison' ? m.npc.skill.value : m.npc.soinAnimal) ?? null } : null,
    actes: new Map(actesDeSoinOfferts(cat).map((acte) => [acte, { exige: exigeUnChirurgien(acte) ? t('medic.chirurgie') : libelleDuSoin(test, cat), prix: m.npc?.acts.find((a) => a.act === acte)?.montant ?? null }])),
    bourse: totalDesBourses(porteursDeLaCotisation(s, m.npc?.portee)),
  };
}

/** CRB 021 l.680. Le même choix sur le soin et sur une passe de Guérison. */
export function fenetreDuDRDuSoin(s: Jeu & Partial<CatalogueDeLaPartie>): { unites: ChoixNomme<boolean> } | null {
  const p = s.pendingSurgery ?? s.pendingHeal;
  const unites = unitesOffertes(s, p);
  if (!p || unites == null) return null;
  const flux = s.pendingSurgery ? 'chirurgie' : 'soins';
  return { unites: {
    geste: gesteDuReglage(flux, 'unites'), libelle: libelleDuReglage(flux, 'unites', catalogueDu(s)),
    choisie: p.unitesDuJet === p.roll,
    options: [
      { valeur: false, libelle: t('heal.drDuJet', { dr: avecSigne(p.sl) }) },
      { valeur: true, libelle: t('heal.drDesUnites', { dr: avecSigne(unites) }) },
    ],
  } };
}
