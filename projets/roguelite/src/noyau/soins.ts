/**
 * Les soins, les maladies et les séquelles, par les primitives du moteur ; le soin d'un compagnon par l'infirmerie du
 * noyau.
 */
import {
  clockLabel,
  diseaseLabel,
  formatDiseaseTime,
  sansEcheance,
  skills,
  symptomLabel,
  type QualiteDeRepos,
  verbeDeJetDe,
  type GesteDuJeu,
  estOperation,
  soinAEngager,
  gesteDeSoins,
  brouillonTenu,
  refusDuPatient,
  VERBE_DE_CHOIX,
  VERBE_DE_REGLAGE,
  VERBE_DE_SORTIE,
  type Jeu,
  peutTenter,
  viseeDuSoinDeclare,
  corruptionThreshold,
  HEAL_SKILL,
  type HealMode,
  type Combatant,
  actesDuSoinPayant,
  membresDeLaCompagnieDuGroupe,
  fenetreDuJeu,
  type FlowDeScene,
  actesDeSoin,
  retraitParSoins,
  limiteDeCritiques,
  refusDeLActeALInfirmerie,
  humanizeRefus,
} from '../../../../src/noyau';
import type { Visee } from './epreuve';
import type { PartieAuGroupe } from '../../../../src/hote/partie';
import { NOM_DE_VERBE } from '../../../../src/hote/verbes.generated';
import { entrerEnAuto, lignesDuJournal, piloterLaPartie, type PartieEnAuto } from './partie';
import { gesteSur, sceneDeLaPlace, type Place } from './hameau';

export type { QualiteDeRepos };

/** Le nom d'une maladie de `maladies.json`. */
export const nomDeMaladie = (id: string): string => diseaseLabel(id);

/** Les maladies portées : libellé, phase, reste de la phase, ou jusqu'au traitement (aucun pour une séquelle, qui dure jusqu'à la perte de
 *  sa Localisation, ni pour un temps que la porte n'a pas tiré), symptômes. LDB 20 l.13, l.176 ; MSR 08 l.74 */
export const maladies = (c: Combatant): { id: string; label: string; phase: NonNullable<Combatant['diseases']>[number]['phase']; reste?: string; symptomes: string[] }[] =>
  (c.diseases ?? []).map((d) => ({
    id: d.id, label: diseaseLabel(d.id), phase: d.phase, ...(d.phase === 'sequelle' || d.tempsDus ? {} : { reste: d.phase === 'active' && sansEcheance(d) ? formatDiseaseTime('jusquAuTraitement') : clockLabel(d.minutesLeft) }),
    symptomes: d.symptoms.map((s) => symptomLabel(s.symptomId)),
  }));

/** La Corruption portée face à son seuil (`corruptionThreshold`, LDB 19 l.80), et les mutations subies par libellé. */
export const souillure = (c: Combatant): { points: number; seuil: number; mutations: string[] } =>
  ({ points: c.corruption ?? 0, seuil: corruptionThreshold(c), mutations: (c.mutations ?? []).map((m) => m.label) });

/** Les séquelles portées (`traumas`) et leur issue : jours de convalescence restants, chirurgie exigée (LDB 18 l.208,
 *  l.239), sinon permanente. */
export const sequelles = (c: Combatant): { label: string; jours?: number; chirurgie: boolean; desc?: string }[] =>
  (c.traumas ?? []).map((t) => ({ label: t.label, chirurgie: !!t.needsSurgery, ...(t.recoveryDays != null ? { jours: t.recoveryDays } : {}), ...(t.desc ? { desc: t.desc } : {}) }));

/** Le héros peut-il tenter la Guérison ? LDB 09 l.30 */
export const saitSoigner = (c: Combatant): boolean => peutTenter(c, { skill: { id: HEAL_SKILL } });

/** L'acte que l'infirmerie du noyau jouerait : le soigneur et le patient qu'elle retient, l'acte du brouillon et la cible
 *  de son Test de Guérison (`target`, Soutien et Difficulté de l'acte compris). Sinon
 *  `refus` : l'infirmerie refusée, le soin confié par le noyau à un autre que le soigneur choisi, ou une opération. */
export type VerdictDuSoin = { soigneur: string; patient: string; acte: HealMode; cible: number } | { refus: string };

/** Un soin joué : le groupe tel que le noyau le laisse, son journal, et son verdict (`VerdictDuSoin`), aucun jet tiré
 *  sur un refus. */
export type IssueDuSoin = { groupe: Combatant[]; journal: string[] } & VerdictDuSoin;

/** Le soin que la fenêtre de l'infirmerie tiendrait sur son brouillon, sans ouvrir de partie ni tirer de dé, ou son refus : celui
 *  des Blessures quand il ne reste qu'un objet à engager, que le soin en route n'engage pas. */
function soinEnVue(soigneur: Combatant, patient: Combatant, monde: Parameters<typeof refusDuPatient>[0]): NonNullable<Jeu['pendingHeal']> | { refus: string } {
  const refus = refusDuPatient(monde, patient.id);
  if (refus) return { refus: humanizeRefus(refus) };
  const infirmerie = { ...monde, battle: null, medic: { patientId: patient.id }, pendingHeal: null, pendingSurgery: null };
  const { pendingHeal: soin } = brouillonTenu(infirmerie);
  if (!soin || soinAEngager(soin)) {
    const raison = soin && refusDeLActeALInfirmerie(infirmerie, 'blessures');
    return { refus: raison ? humanizeRefus(raison) : `${patient.label} : rien à soigner.` };
  }
  if (soin.healerId !== soigneur.id) {
    const nom = monde.party.find((c) => c.id === soin.healerId)?.label ?? soin.healerName;
    return { refus: `${nom} est meilleur·e en Guérison : à lui ou à elle de soigner.` };
  }
  if (estOperation(soin.mode)) return { refus: `Il ne reste à ${patient.label} qu’une opération, que le camp ne permet pas.` };
  return soin;
}

/** Le verdict du soin que l'infirmerie tiendrait (`soinEnVue`). */
export function verdictDuSoin(soigneur: Combatant, patient: Combatant, monde: Parameters<typeof soinEnVue>[2]): VerdictDuSoin {
  const soin = soinEnVue(soigneur, patient, monde);
  return 'refus' in soin ? soin : { soigneur: soin.healerId, patient: soin.targetId, acte: soin.mode, cible: soin.target };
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
    refus ??= humanizeRefus(r.refus ?? null, o.partie.etat().catalogue) ?? undefined;
  });
  const offre = gesteDeSoins(etat(), patient.id);
  if (offre.refus) return { groupe: etat().party, journal, refus: humanizeRefus(offre.refus, etat().catalogue) };
  envoyer(offre.geste.verbe, offre.geste.args);
  const soin = etat().pendingHeal;
  if (!refus && soin && soin.healerId !== soigneur.id) envoyer(VERBE_DE_REGLAGE, ['soins', 'soigneur', soigneur.id]);
  if (!refus && !etat().pendingHeal) refus = `${patient.label} : rien à soigner.`;
  if (!refus) jouerLeSoin({ partie: o.partie, envoyer, pomper, jouerDansLaFenetre });
  if (etat().medic) envoyer(VERBE_DE_SORTIE, ['infirmerie']);
  return { groupe: etat().party, journal, ...(refus ? { refus } : verdict) };
}

/** Ce que le `soigneur` vise au soin du `patient` : la Guérison, le seuil et les chances (`viseeDuSoinDeclare`) du soin
 *  que l'infirmerie du noyau retient (`soinEnVue`) ; sinon le refus du noyau. */
export function viseeDuSoin(soigneur: Combatant, patient: Combatant, monde: Jeu): Visee | { refus: string } {
  const soin = soinEnVue(soigneur, patient, monde);
  if ('refus' in soin) return soin;
  const { seuil, chances } = viseeDuSoinDeclare(monde, soin);
  return { competence: skills.find((s) => s.id === HEAL_SKILL)?.label ?? HEAL_SKILL, cible: seuil, chances: Math.round(100 * chances) };
}

/** Les Blessures qu'une passe d'opération peut ôter au plus (1d10). LDB 10 l.184 */
const DEGATS_MAX_D_UNE_PASSE = 10;
/** Sous ce seuil de Blessures, le soigneur rend des Blessures entre deux passes : la moyenne d'une passe (1d10). Valeur
 *  d'adaptation, #5485. */
const SEUIL_DU_SOIN_DES_BLESSURES = 5;

/** Joue le soin que l'infirmerie tient : son Test lancé puis validé, un traitement de plusieurs Rounds jusqu'au bout ; une opération, passe après passe, chaque fenêtre
 *  qu'une passe ouvre (critique) refermée, jusqu'à son issue. Entre deux passes, le soigneur tente l'acte de chaque État
 *  qu'un Test de soin retire (`retraitParSoins`), rend des Blessures au patient affaibli, et n'abandonne que si une
 *  Blessure critique de plus pouvait le tuer ; l'opération finie, il tente ceux qui restent.
 *  LDB 09 l.258-259 ; LDB 10 l.184 ; LDB 18 l.34 ; #5485 */
function jouerLeSoin({ partie, envoyer, pomper, jouerDansLaFenetre }: Pick<PartieEnAuto, 'partie' | 'envoyer' | 'pomper' | 'jouerDansLaFenetre'>): void {
  const jouer = (choisi: (g: GesteDuJeu) => boolean) => { jouerDansLaFenetre(choisi); pomper(); };
  const duJet = (flux: string, verbe: 'lancer' | 'valider') => (g: GesteDuJeu) => g.flux === flux && verbeDeJetDe(g.verbe) === verbe;
  const fermerLaPasse = () => {
    for (let cle = fenetreDuJeu(partie.etat() as never)?.cle; cle && cle !== 'infirmerie'; cle = fenetreDuJeu(partie.etat() as never)?.cle) {
      jouer((g) => g.fenetre === cle);
    }
  };
  const lancerLeSoin = () => {
    jouer(duJet('soins', 'lancer'));
    if (partie.etat().pendingHeal) jouer(duJet('soins', 'valider'));
    fermerLaPasse();
  };
  /** Règle l'acte et le lance, s'il s'offre (`refusDeLActeALInfirmerie`). */
  const tenter = (acte: HealMode): boolean => {
    if (refusDeLActeALInfirmerie(partie.etat(), acte)) return false;
    envoyer(VERBE_DE_REGLAGE, ['soins', 'mode', acte]);
    pomper();
    if (partie.etat().pendingHeal?.mode !== acte) return false;
    lancerLeSoin();
    return true;
  };
  /** Tente l'acte du premier État porté qu'un Test de soin retire et que l'infirmerie offre. */
  const soignerUnEtat = (): boolean => {
    const cat = partie.etat().catalogue;
    return actesDeSoin(cat).some((acte) => retraitParSoins(acte, cat) !== undefined && tenter(acte));
  };
  const patient = () => { const s = partie.etat(); return membresDeLaCompagnieDuGroupe(s).find((c) => c.id === s.medic?.patientId); };
  lancerLeSoin();
  // LDB 67 l.13. Un traitement de plusieurs Rounds se mène jusqu'à son Test réussi.
  while (membresDeLaCompagnieDuGroupe(partie.etat()).some((c) => c.traitement && c.traitement.patientId === patient()?.id) && tenter('remede'));
  const opere = Boolean(partie.etat().medic?.surgery);
  while (partie.etat().medic?.surgery) {
    if (partie.etat().pendingSurgery) {
      jouer(duJet('chirurgie', 'lancer'));
      jouer(duJet('chirurgie', 'valider'));
      fermerLaPasse();
      continue;
    }
    const c = patient();
    const operation = partie.etat().medic?.surgery;
    if (!c || !operation) break;
    if (soignerUnEtat()) continue;
    if (c.wounds.current <= SEUIL_DU_SOIN_DES_BLESSURES && tenter('blessures')) continue;
    const critiqueFatale = (c.criticalWounds ?? 0) >= limiteDeCritiques(c) && c.wounds.current < DEGATS_MAX_D_UNE_PASSE;
    if (critiqueFatale || !tenter(operation.kind)) {
      envoyer(VERBE_DE_CHOIX, ['infirmerie', 'abandon', true]);
      pomper();
      break;
    }
  }
  while (opere && soignerUnEtat());
  fermerLaPasse();
}

/** Ce qu'un soin, un geste ou une prière d'un PNJ de la place laisse : le journal du noyau, et son refus s'il y en a un. */
export interface IssueDuPnj { journal: string[]; refus?: string }

/** Joue `jouer` dans la place `place`, la partie entrée en cadence automatique, en relève le journal et le premier refus. */
function aLaPlace(o: PartieAuGroupe, place: Place, jouer: (p: PartieEnAuto, refus: () => string | undefined) => string | undefined): IssueDuPnj {
  const journal: string[] = [];
  let refus: string | undefined;
  const p = entrerEnAuto(o, { scene: sceneDeLaPlace(o.partie.etat().forgerUnId('scene'), place) }, (r) => {
    journal.push(...lignesDuJournal(r));
    refus ??= humanizeRefus(r.refus ?? null, o.partie.etat().catalogue) ?? undefined;
  });
  refus ??= jouer(p, () => refus);
  return { journal, ...(refus ? { refus } : {}) };
}

/** L'action de PNJ `action` de l'entité `entite` de la place, son refus d'offre compris (`gesteSur`). */
function jouerLAction(p: PartieEnAuto, entite: string, action: string): string | undefined {
  const offre = gesteSur(entite, action)(p.partie.etat());
  if (!offre) return `${entite} n’offre pas « ${action} ».`;
  if (offre.refus) return humanizeRefus(offre.refus, p.partie.etat().catalogue);
  p.envoyer(offre.geste.verbe, offre.geste.args);
  p.pomper();
  return undefined;
}

/** Le soin que le PNJ `entite` de la place vend par son action `action` (effet `medicalAid`) : l'acte `acte` sur le
 *  membre `patientId` de la compagnie, joué par l'infirmerie du noyau, qui en débite le tarif ; l'infirmerie refermée.
 *  LDB 09 l.30 ; LDB 75 */
export function soignerParUnPnj(o: PartieAuGroupe, place: Place, entite: string, action: string, patientId: string, acte: HealMode): IssueDuPnj {
  return aLaPlace(o, place, (p, refus) => {
    const offert = jouerLAction(p, entite, action);
    if (offert) return offert;
    if (!refus()) p.envoyer(VERBE_DE_CHOIX, ['infirmerie', 'patient', patientId]);
    if (!refus()) p.envoyer(VERBE_DE_REGLAGE, ['soins', 'mode', acte]);
    if (!refus()) jouerLeSoin(p);
    if (p.partie.etat().medic) p.envoyer(VERBE_DE_SORTIE, ['infirmerie']);
    return undefined;
  });
}

/** La prière que le PNJ `entite` de la place dit par son action `action` (effet `castSpell`) sur le membre `heroId` de
 *  la réserve, qui la reçoit engagé le temps de la prière, puis rendu à la réserve. LDB 40 l.13 ; LDB 43 l.93-97 */
export function prierParUnPnj(o: PartieAuGroupe, place: Place, entite: string, action: string, heroId: string): IssueDuPnj {
  return aLaPlace(o, place, (p) => {
    p.envoyer(NOM_DE_VERBE.engagerLeHeros, [heroId]);
    const refus = jouerLAction(p, entite, action);
    p.envoyer(NOM_DE_VERBE.mettreEnReserve, [heroId]);
    return refus;
  });
}

/** Les actes que le soin `effet` (`medicalAid`) d'un PNJ de la place offre au membre `patientId` : chacun avec son
 *  tarif et son refus (`actesDuSoinPayant`), lus sur la partie `etat` posée dans la place ; ou le refus du soigneur. */
export const actesALaPlace = (etat: Jeu, place: Place, effet: Extract<Extract<FlowDeScene, { kind: 'effet' }>['effet'], { type: 'medicalAid' }>, patientId: string) =>
  actesDuSoinPayant({ ...etat, scene: sceneDeLaPlace('place-du-soin', place) }, effet, patientId);
