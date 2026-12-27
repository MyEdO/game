/**
 * LE SOIN en étape de la cascade, en combat comme à l'infirmerie : le soin déclaré (`meta.soin`), réglé avant le dé
 * (`cascade.soigneur`, `cascade.acte`, `cascade.test`, `cascade.fourniture`), son Test, ou sa pose sans Test. Ses
 * conséquences vivent dans `medicFlow`. LDB 09 l.254-269 ; LDB 10 l.184 ; CRB 038 l.17-31, l.88 ; CRB 042 l.57
 */
import type { StakeRef } from '../data';
import { dataLabel } from '../data/schemas/dataLabel';
import { derivedStake, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { estActeDuCorps, IDS_DU_TEST_DE_SOIN, libelleDeLActe, soinSansTest } from '../engine/healing';
import { extractionDe } from '../engine/trauma';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { cibleDeLOperation, estOperation, HEAL_STAKE, patientDe, roundSansTest, soinAEngager, soinDeLEtape, type ActeOperatoire } from './acteDeSoin';
import { poserLaCourante } from './cascade';
import { entiteDAction } from './combatLog';
import type { Get, Set } from './flowTypes';
import { libelleDuSoin } from './jetsEnVue';
import { designeGaranti } from './ligneDeJet';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { SoinPret } from './pendings/soin';
import { tenuParUnHumain } from './sieges';
import { porteurDuJet } from './soldeDuJet';
import { displayStep, idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';

export const SOIN_KIND = 'soin' as const;

/** L'enjeu de la passe d'une opération et le cumul de son Test étendu, ou l'enjeu du seul Test d'une opération simple.
 *  LDB 10 l.184 ; LDB 18 l.120/179 ; RM 31 l.33 ; CRB 038 l.88 */
function passeDe(s: JeuDuNoyau, soin: SoinPret, acte: ActeOperatoire): { stake: StakeRef } & Pick<CascadeStep, 'extendedDrTarget' | 'extendedDrDone'> {
  const { catalogue } = s;
  const enCours = s.medic?.surgery?.kind === acte ? s.medic.surgery : undefined;
  const drCible = enCours?.drCible ?? cibleDeLOperation(s, soin, acte, catalogue);
  if (drCible == null) return { stake: stakeRef('flux', 'chirurgie-simple', undefined, catalogue) };
  const patient = garanti(patientDe(s, soin.targetId), soin.targetId, 'patient de l’opération');
  const enjeu = extractionDe(patient, soin.plaie, catalogue) ? 'chirurgie-extraction' : HEAL_STAKE[acte];
  return { stake: stakeRef('flux', enjeu, { values: { drCible } }, catalogue), extendedDrTarget: drCible, extendedDrDone: enCours?.cumDR ?? 0 };
}

/** L'étape qui joue `soin` : son Test, ou, sans Test, la pose ou le Round de traitement à valider ; un soin qui attend son
 *  objet (`soinAEngager`) ne se valide pas (`aEngager`). Le soigneur d'un lieu la porte à sa fiche de scène (`porteurDuJet`),
 *  ou au monde sans fiche. Celle de l'infirmerie garde ses réglages au joueur (`aLaMain`), celui du patient si aucun ne tient
 *  le soigneur (`decideur`). */
export function etapeDuSoin(get: Get<JeuDuNoyau>, soin: SoinPret, id = idDansLaSequence(get, SOIN_KIND)): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const { ligne, ...declare } = soin;
  const soigneur = porteurDuJet(s, { porteur: soin.healerId });
  const source = garanti(entiteDAction('soins'), SOIN_KIND, 'action de soin');
  const commun = { id, kind: SOIN_KIND, meta: { soin: declare, source }, annulable: {}, ...(s.battle ? {} : { aLaMain: true as const, ...(tenuParUnHumain(s, soin.healerId) ? {} : { decideur: soin.targetId }) }) } as const;
  const aEngager = soinAEngager(soin);
  const sansTest = soinSansTest(soin.test, cat, null, soin.mode);
  if (aEngager || sansTest || roundSansTest(s, soin)) {
    return displayStep({
      ...commun, ...(soigneur ? { actorId: soigneur.id } : { worldOwner: true }), ...(aEngager ? { aEngager } : {}),
      label: aEngager || sansTest ? dataLabel(libelleDuSoin(soin.test, cat, soin.mode)) : t('heal.traitementSansTest'),
    });
  }
  const test = {
    ...commun, label: dataLabel(libelleDeLActe(soin.mode, cat)), rollLabel: libelleDuSoin(soin.test, cat, soin.mode), difficulty: soin.difficulty,
    ...(soin.test === 'guerison' && soin.fourniture && soin.mode !== 'remede' ? { contexte: 'bandages' as const } : {}),
    ...(estOperation(soin.mode) ? passeDe(s, soin, soin.mode) : { stake: derivedStake(estActeDuCorps(soin.mode) ? source : { kind: 'etat', id: soin.mode }, cat) }),
  };
  return soigneur
    ? monoStep({ ...test, actor: soigneur, montee: ligne, teste: designeGaranti(IDS_DU_TEST_DE_SOIN[soin.test], soin.test) }, cat)
    : monoStep({ ...test, monde: soin.healerName, ligne: { test: IDS_DU_TEST_DE_SOIN[soin.test], valeur: soin.skillValue } }, cat);
}

/** Ouvre l'étape de `soin` (`etapeDuSoin`). */
export function ouvrirLeSoin(get: Get<JeuDuNoyau>, set: Set, soin: SoinPret): void {
  const step = etapeDuSoin(get, soin);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.soins'));
}

/** L'étape courante se refait pour `soin`, à son id : ce que son soigneur a pris avant le dé y reste. */
export function poserLeSoin(get: Get<JeuDuNoyau>, set: Set, soin: SoinPret): void {
  const { etape } = garanti(soinDeLEtape(get()) ?? undefined, SOIN_KIND, 'soin à régler');
  const refaite = etapeDuSoin(get, soin, etape.id);
  if (!refaite) return;
  const { avantageAchete, sansMalus, modificateurJoue } = etape;
  const prises = { ...(avantageAchete ? { avantageAchete } : {}), ...(sansMalus ? { sansMalus } : {}), ...(modificateurJoue ? { modificateurJoue } : {}) };
  poserLaCourante(get, set, refaite.actorId === etape.actorId ? { ...refaite, ...prises } : refaite);
}
