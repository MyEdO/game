/**
 * Les soins, les maladies et les séquelles, par les primitives du moteur ; le soin d'un compagnon par l'infirmerie du
 * noyau.
 */
import {
  diseaseLabel,
  skills,
  symptomLabel,
  type QualiteDeRepos,
  verbeDeJetDe,
  type GesteDuJeu,
  estOperation,
  gesteDeSoins,
  brouillonTenu,
  refusDuPatient,
  VERBE_DE_REGLAGE,
  VERBE_DE_SORTIE,
  type Jeu,
  peutTenter,
  probabiliteDeReussite,
  makeRNG,
  maladieDeclaree,
  MINUTES_PER_DAY,
  corruptionThreshold,
  cappedHealAmount,
  HEAL_SKILL,
  type HealMode,
  surgeryTraumas,
  type Combatant,
} from '../../../../src/noyau';
import { rollTest } from '../../../../src/engine/tests';
import { applyHealWounds } from '../../../../src/engine/healing';
import type { EntreeDuJournal } from '../../../../src/engine/journal';
import { cureCriticalWounds, hasTreatableTrauma, treatTrauma, removeSurgicalTrauma } from '../../../../src/engine/trauma';
import type { Visee } from './epreuve';
import type { PartieAuGroupe } from '../../../../src/hote/partie';
import { lignesDuJournal, piloterLaPartie } from './partie';

export type { QualiteDeRepos };

/** Le nom d'une maladie de `maladies.json`. */
export const nomDeMaladie = (id: string): string => diseaseLabel(id);

/** Les maladies portées : libellé, phase (incubation ou déclarée), jours restants dans la phase, symptômes. LDB 20 */
export const maladies = (c: Combatant): { label: string; declaree: boolean; jours: number; symptomes: string[] }[] =>
  (c.diseases ?? []).map((d) => ({
    label: diseaseLabel(d.id), declaree: maladieDeclaree(d), jours: Math.ceil(d.minutesLeft / MINUTES_PER_DAY),
    symptomes: d.symptoms.map((s) => symptomLabel(s.symptomId)),
  }));

/** La Corruption portée face à son seuil (`corruptionThreshold`, LDB 19 l.80), et les mutations subies par libellé. */
export const souillure = (c: Combatant): { points: number; seuil: number; mutations: string[] } =>
  ({ points: c.corruption ?? 0, seuil: corruptionThreshold(c), mutations: (c.mutations ?? []).map((m) => m.label) });

/** `pv` Points de Blessure regagnés par un soin (`applyHealWounds`) : un Inconscient guéri revient à lui. */
export const soigner = (c: Combatant, pv: number): EntreeDuJournal[] => applyHealWounds(c, pv);
/** Les Points de Blessure qu'un soin complet (`soigner(c, c.wounds.max)`) rend effectivement (`cappedHealAmount`). */
export const blessuresARendre = (c: Combatant): number => cappedHealAmount(c, c.wounds.max);

/** Les séquelles portées (`traumas`) et leur issue : jours de convalescence restants, chirurgie exigée (LDB 18 l.208,
 *  l.239), sinon permanente. */
export const sequelles = (c: Combatant): { label: string; jours?: number; chirurgie: boolean; desc?: string }[] =>
  (c.traumas ?? []).map((t) => ({ label: t.label, chirurgie: !!t.needsSurgery, ...(t.recoveryDays != null ? { jours: t.recoveryDays } : {}), ...(t.desc ? { desc: t.desc } : {}) }));

/** Ce qu'un soigneur peut encore faire des séquelles : des plaies à panser par la Guérison (LDB 18 l.204, l.222), des
 *  blessures à opérer (LDB 18 l.208, l.239). */
export const plaiesASoigner = (c: Combatant): { panser: boolean; operer: number } => ({ panser: panserSert(c), operer: surgeryTraumas(c).length });

/** Panser changerait-il une plaie ? Joué sur une copie, chaque Test réussi : une déchirure majeure n'est que
 *  diagnostiquée (LDB 18 l.231), une déchirure mineure raccourcit, une fracture est réduite. */
function panserSert(c: Combatant): boolean {
  if (!hasTreatableTrauma(c)) return false;
  const copie = structuredClone(c);
  const etatDe = (x: Combatant) => JSON.stringify((x.traumas ?? []).map((t) => [t.recoveryDays, t.fractureSet]));
  const avant = etatDe(copie);
  while (hasTreatableTrauma(copie)) treatTrauma(copie, 0, true);
  return etatDe(copie) !== avant;
}

/** Un soigneur de Guérison `valeur` panse chaque plaie qui le permet : un Test par plaie, le jet consommé même raté
 *  (`treatTrauma`). LDB 18 l.204, l.222 */
export function panserLesPlaies(c: Combatant, valeur: number, graine: number): string[] {
  const rng = makeRNG(graine);
  const lignes: string[] = [];
  while (hasTreatableTrauma(c)) {
    const r = rollTest({ porteur: null, teste: { skill: { id: HEAL_SKILL } } }, valeur, 'intermediaire', rng);
    lignes.push(...treatTrauma(c, r.sl, r.success));
  }
  return lignes;
}

/** L'opération réussie de chaque blessure qui exige la Chirurgie (`removeSurgicalTrauma`). LDB 10 l.184 */
export function opererLesBlessures(c: Combatant): string[] {
  const lignes: string[] = [];
  while (surgeryTraumas(c).length) lignes.push(...removeSurgicalTrauma(c));
  return lignes;
}

/** Guérit `n` Blessures critiques de convalescence, jamais une amputation (`cureCriticalWounds`). LDB 42 */
export const guerirDesSequelles = (c: Combatant, n: number): string[] => cureCriticalWounds(c, n);

/** Le héros peut-il tenter la Guérison ? LDB 09 l.30 */
export const saitSoigner = (c: Combatant): boolean => peutTenter(c, { skill: { id: HEAL_SKILL } });

/** L'acte que l'infirmerie du noyau jouerait : le soigneur et le patient qu'elle retient, l'acte du brouillon et la cible
 *  de son Test de Guérison (`target`, Soutien et Difficulté de l'acte compris). Sinon
 *  `refus` : l'infirmerie refusée, le soin confié par le noyau à un autre que le soigneur choisi, ou une opération. */
export type VerdictDuSoin = { soigneur: string; patient: string; acte: HealMode; cible: number } | { refus: string };

/** Un soin joué : le groupe tel que le noyau le laisse, son journal, et son verdict (`VerdictDuSoin`), aucun jet tiré
 *  sur un refus. */
export type IssueDuSoin = { groupe: Combatant[]; journal: string[] } & VerdictDuSoin;

/** Le verdict repose sur le même brouillon que la fenêtre de l'infirmerie, sans ouvrir de partie ni tirer de dé. */
export function verdictDuSoin(soigneur: Combatant, patient: Combatant, monde: Pick<Jeu, 'party' | 'compagnies'>): VerdictDuSoin {
  const refus = refusDuPatient(monde, patient.id);
  if (refus) return { refus };
  const { pendingHeal: soin } = brouillonTenu({ ...monde, battle: null, medic: { patientId: patient.id }, pendingHeal: null, pendingSurgery: null });
  if (!soin) return { refus: `${patient.label} : rien à soigner.` };
  if (soin.healerId !== soigneur.id) {
    const nom = monde.party.find((c) => c.id === soin.healerId)?.label ?? soin.healerName;
    return { refus: `${nom} est meilleur·e en Guérison : à lui ou à elle de soigner.` };
  }
  if (estOperation(soin.mode)) return { refus: `Il ne reste à ${patient.label} qu’une opération, que le camp ne permet pas.` };
  return { soigneur: soin.healerId, patient: soin.targetId, acte: soin.mode, cible: soin.target };
}

/** Le soin en route se joue dans l'infirmerie de la partie, avec son soigneur effectivement choisi. LDB 09 l.30 */
export function soignerUnCompagnon(o: PartieAuGroupe, soigneur: Combatant, patient: Combatant): IssueDuSoin {
  const journal: string[] = [];
  const etat = () => o.partie.etat();
  const verdict = verdictDuSoin(soigneur, patient, etat());
  if ('refus' in verdict) return { groupe: etat().party, journal, ...verdict };
  let refus: string | undefined;
  const { envoyer, pomper, jouerDansLaFenetre } = piloterLaPartie(o, (r) => {
    journal.push(...lignesDuJournal(r));
    refus ??= r.refus;
  });
  const offre = gesteDeSoins(etat(), patient.id);
  if (offre.refus) return { groupe: etat().party, journal, refus: offre.refus };
  envoyer(offre.geste.verbe, offre.geste.args);
  const soin = etat().pendingHeal;
  if (!refus && soin && soin.healerId !== soigneur.id) envoyer(VERBE_DE_REGLAGE, ['soins', 'soigneur', soigneur.id]);
  if (!refus && !etat().pendingHeal) refus = `${patient.label} : rien à soigner.`;
  if (!refus) {
    const duSoin = (verbe: 'lancer' | 'valider') => (g: GesteDuJeu) => g.flux === 'soins' && verbeDeJetDe(g.verbe) === verbe;
    jouerDansLaFenetre(duSoin('lancer'));
    jouerDansLaFenetre(duSoin('valider'));
    pomper();
  }
  if (etat().medic) envoyer(VERBE_DE_SORTIE, ['infirmerie']);
  return { groupe: etat().party, journal, ...(refus ? { refus } : verdict) };
}

/** Ce que le `soigneur` vise au soin du `patient` : la Guérison, la cible du Test que l'infirmerie du noyau retient
 *  (`verdictDuSoin`) et ses chances ; sinon le refus du noyau. */
export function viseeDuSoin(soigneur: Combatant, patient: Combatant, monde: Pick<Jeu, 'party' | 'compagnies'>): Visee | { refus: string } {
  const v = verdictDuSoin(soigneur, patient, monde);
  return 'refus' in v ? v : {
    competence: skills.find((s) => s.id === HEAL_SKILL)?.label ?? HEAL_SKILL,
    cible: v.cible,
    chances: Math.round(100 * probabiliteDeReussite(v.cible)),
  };
}
