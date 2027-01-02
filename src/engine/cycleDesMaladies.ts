/** Le cours d’une maladie dans le temps : son cycle quotidien, sa mue, sa fin et les infections d’une plaie. */
import { perdreDeLaCaracteristique } from './pertesDeCaracteristique';
import type { Id } from '../data/schemas/grammaire/ref';
import { Combatant, UpkeepDeferTest, type EffectSource } from './types';
import { MINUTES_PER_DAY, dayIndex } from './clock';
import type { IssueDeTest } from './issueDeTest';
import { localisationDeLaZone } from './localisations';
import { sourceDuLot, type Applique } from './faits';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { causeDuDecesDe, fateSaveOrDie } from './fortune';
import { perteSansCritique } from './conditions';
import { poserLEtat } from './poseDesEtats';
import {
  activeSymptoms,
  maladieDeclaree,
  plusGrave,
  retarderParLeDestin,
  severiteDuSymptome,
  symptomSuppressed,
  type OrigineDeSymptome,
  type SymptomeActif,
} from './passifsDeMaladie';
import { estOpDuCycleCertain, type OpDuCycleCertain } from './opsDuCycleCertain';
import { infectionsDePlaie, plaiesOuvertesActives } from './plaiesOuvertes';
import { nomDe } from './nom';
import type { EntreeDuJournal, SourceDuFait } from './journal';
import { garanti } from '../lib/garanti';
import {
  accoutumer,
  aggravateDiseaseSymptom,
  aUnDestinContre,
  compterLeTemps,
  contractDiseaseOnce,
  contracter,
  contractionDue,
  type CycleDuJour,
  dansLaMaladie,
  declareDisease,
  declarerSurLeChamp,
  difficulteDePersistance,
  type Disease,
  diseaseHasCapability,
  diseaseLabel,
  diseaseTestModLines,
  dureJusquALaMort,
  enOpsCertaines,
  entreeDeLaContraction,
  epreuveAuDe,
  grantDiseaseSymptom,
  guerison,
  idsDuNoeud,
  idsDuSujet,
  inscrireLeTemps,
  localiserLaMaladie,
  maladieContractee,
  offrirLeDestin,
  opsDeLEchec,
  opsSansTest,
  type OuvreurDeTemps,
  ouvrirLeTempsDu,
  type PasDeMaladie,
  persistanceDe,
  perteDe,
  type PorteurDeMaladies,
  sansEcheance,
  suivieJusqua,
  symptomeAInciser,
  symptomesChez,
  symptomHasCapability,
  symptomOnTick,
  type TempsDeLaContraction,
  type TempsDu,
  type TempsVecu,
  TEST_RESISTANCE,
  tireSonEpreuve,
  contractionSansObjet,
} from './disease';
import { entreeDeDureeDeMaladie, entreeDeMaladie } from './faitsDeMaladie';
import { parasiteEprouve } from './parasites';

const symptomLabel = (id: string, cat: Catalogue): PlayerText => refLabel('symptoms', { id }, undefined, cat);

/** `dz` attend-elle un temps que la porte tire ou l'issue de son Test de fin de Durée ? LDB 20 l.10-14, l.194 */
const enSuspens = (dz: Disease): boolean => !!dz.tempsDus?.length || !!dz.endTestPending;
/** Les périodes complètes d'infection de `dz`, 0 d'une maladie qui n'en compte pas. MSRC 55 l.72 */
export function periodesDInfection(dz: Disease, cat: Catalogue): number {
  const jours = entreeDe('maladies', dz.id, cat)?.infectionPeriodeJours;
  return jours === undefined ? 0 : Math.floor((dz.infectedMinutes ?? 0) / (jours * MINUTES_PER_DAY));
}
/** MSRC 55 l.72 */
function snapshotInfectionResidual(c: Combatant, dz: Disease, cat: Catalogue): void {
  const periods = periodesDInfection(dz, cat);
  if (periods <= 0) return;
  let mag = 0;
  for (const op of entreeDe('maladies', dz.id, cat)?.infectionPassive ?? []) if (op.op === 'diseaseTestMod') mag += Math.abs(op.amount) * periods;
  if (mag > 0) c.residualDiseaseTestMod = (c.residualDiseaseTestMod ?? 0) + mag;
}
/** Les ops d'un cycle de l'instance d'origine `origine` : celles de sa maladie (`dansLaMaladie`), sinon telles quelles. */
const opsDeLOrigine = <O extends GameOp>(ops: readonly O[], origine: OrigineDeSymptome): O[] =>
  ('maladie' in origine ? dansLaMaladie(ops, origine.maladie.id) : [...ops]);
/** L'entité qui inflige ce que le cycle d'une instance d'origine `origine` applique : sa maladie, sinon la source de l'effet
 *  qui l'octroie. */
function entiteDeLOrigine(origine: OrigineDeSymptome): EffectSource | undefined {
  return 'maladie' in origine ? { kind: 'maladie', id: origine.maladie.id } : origine.effet.source;
}
/** La source du fait de ce que le cycle d'une instance d'origine `origine` applique. */
const sourceDeLOrigine = (origine: OrigineDeSymptome): SourceDuFait =>
  ('maladie' in origine ? { entite: { kind: 'maladie', id: origine.maladie.id } } : sourceDuLot({ source: origine.effet.source, label: origine.effet.label }));
/** Contracte la maladie `id`, aux temps `temps`, au fil d'un cycle. */
type ContracterAuCycle = (id: string, temps: TempsDeLaContraction) => void;

/** La conséquence certaine `onFail` du cycle de l'instance d'origine `origine`, appliquée sans jet ni `applyOps` (en-tête du
 *  module). MSRC 55 l.38, l.76 ; LDB 20 l.153 ; `OpDuCycleCertain` (engine/opsDuCycleCertain) */
function applyOnFailInline(
  c: Combatant, origine: OrigineDeSymptome, onFail: readonly OpDuCycleCertain[], contractOnce: ContracterAuCycle, sortie: Applique, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): void {
  const source = sourceDeLOrigine(origine);
  for (const op of opsDeLOrigine(onFail, origine)) {
    if (c.dead) return;
    switch (op.op) {
      case 'aggravateSymptom':
        if (aggravateDiseaseSymptom(c, op, source, sortie) === 'deja' && op.sinon?.length) applyOnFailInline(c, origine, op.sinon, contractOnce, sortie, cat, perdre);
        break;
      case 'grantSymptom': sortie.push(...grantDiseaseSymptom(c, op, source)); break;
      case 'contractDisease': contractOnce(op.disease.id, op); break;
      case 'kill': fateSaveOrDie(c, causeDuDecesDe(source.entite), null, false, sortie, cat); break;
      case 'wounds': perdre(c, { blessures: op.amount, lieu: 'corps', auteur: null, mitigation: 'sans', source }, sortie); break;
      case 'charDamage': sortie.push(...perdreDeLaCaracteristique(c, op, source, cat)); break;
      // LDB 16 l.115, l.7
      case 'condition': sortie.push(...poserLEtat(c, op.id.id, op.value ?? 1, cat, { auteur: null, source })); break;
    }
  }
}

/** Une Localisation est-elle due à `dz`, sans que son instance l'impose : un symptôme la lit (`visiblePassive`,
 *  `perteLocalisee`). MSRC 55 l.74 ; LDB 20 l.170 */
function localisationDue(dz: Disease, cat: Catalogue): boolean {
  return maladieDeclaree(dz) && !dz.localisation && dz.symptoms.some((s) => {
    const def = entreeDe('symptoms', s.symptom, cat);
    return !s.localisation && (!!def?.visiblePassive?.length || !!def?.perteLocalisee);
  });
}

/** L'issue du Test de Guérison jeté pour inciser `symptomeAInciser` : réussi, le symptôme cesse ; raté, `c` contracte la
 *  maladie qu'il nomme, instantanée. Mute `c`. CRB 039 l.65, l.153 */
export function inciserLeSymptome(c: Combatant, reussi: boolean, ouvrir: OuvreurDeTemps, cat: Catalogue): Applique {
  const vise = symptomeAInciser(c, cat);
  if (!vise) return [];
  if (!reussi) return contractDiseaseOnce(c, vise.incision.contracteSiRate.id, ouvrir, { incubation: 'instant' }, cat);
  vise.maladie.symptoms = vise.maladie.symptoms.map((s) => (s === vise.inst ? { ...s, incise: true as const } : s));
  return [entreeDeMaladie(c, vise.maladie.id, { issue: 'incisee', valeur: -1, symptome: vise.inst.symptom })];
}

/** La maladie `id` déclare-t-elle elle-même son Test de fin de Durée ? MDG 75 l.19 ; Lustria 79 l.126 */
const declareSaFin = (id: string, cat: Catalogue): boolean => {
  const def = entreeDe('maladies', id, cat);
  return !!(def?.endTestDifficulty ?? def?.epreuveTiree);
};

/** Réussite au Test de fin d'une maladie jusqu'à la mort : une Durée de plus. Échec à celui que déclare la maladie : une
 *  prolongation (`prolonger`), une Durée de plus, chaque Durée déjà écoulée devant le sien (`rejouerLAttente`). LRCC 65 l.74. Échec à celui de sa `persistance` : ses ops, à jouer au porteur ; l'une
 *  prolonge la maladie (`prolonger`), sinon elle prend fin, aggravée en celle qu'une autre contracte. Mute `c`. MDG 75 l.19 ; LDB 20 l.194 */
export function applyDiseasePersist(
  c: Combatant, diseaseName: string, issue: IssueDeTest, ouvrir: OuvreurDeTemps, cat: Catalogue = catalogueDuProcessus(),
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']> = perteSansCritique(cat),
): { applique: EntreeDuJournal[]; ops: GameOp[] } {
  const dz = (c.diseases ?? []).find((d) => d.id === diseaseName && d.endTestPending);
  if (!dz) return { applique: [], ops: [] };
  dz.endTestPending = undefined;
  const log: EntreeDuJournal[] = [];
  const remove = () => { c.diseases = (c.diseases ?? []).filter((d) => d !== dz); };
  const cure = () => {
    log.push(guerison(c, dz, cat));
    if (dz.phase !== 'sequelle') remove();
  };
  if (issue.reussi) {
    if (dureJusquALaMort(dz.id, cat)) {
      dz.minutesLeft += dz.durationMinutes;
      return { applique: log, ops: [] };
    }
    accoutumer(c, dz.id, cat);
    cure();
    return { applique: log, ops: [] };
  }
  if (declareSaFin(dz.id, cat)) {
    const suites = prolonger(c, dz, ouvrir, cat, perdre);
    dz.minutesLeft += dz.durationMinutes;
    return suites;
  }
  const { persistance } = garanti(persistanceDe(dz.symptoms, cat), dz.id, 'symptôme à persistance');
  const ops = dansLaMaladie(opsSansTest(persistance, { issue }, cat), dz.id);
  const contractions = ops.flatMap((op) => (op.op === 'contractDisease' ? [op] : []));
  if (contractions.some((op) => op.contraction === false && op.disease?.id === dz.id)) {
    const suites = prolonger(c, dz, ouvrir, cat, perdre);
    return { applique: suites.applique, ops: [...suites.ops, ...ops] };
  }
  const fille = contractions.find((op) => op.contraction !== false)?.disease;
  if (fille) {
    remove();
    log.push(entreeDeMaladie(c, dz.id, { issue: 'aggravee', valeur: 1, vers: fille.id }));
  } else cure();
  return { applique: log, ops };
}

/** Compte une prolongation de `dz`, en applique les suites certaines et rend celles qui se tirent, à jouer au porteur ; un
 *  remède (`remedes`) écarte les évitables, et celles de la dernière frappent encore au-delà d'elle qui dure jusqu'à la mort.
 *  FOH 48 l.17, l.29, l.33 ; LRCC 65 l.76-82 */
function prolonger(c: Combatant, dz: Disease, ouvrir: OuvreurDeTemps, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>): { applique: EntreeDuJournal[]; ops: GameOp[] } {
  const compte = (dz.prolongee ?? 0) + 1;
  dz.prolongee = compte;
  const declarees = entreeDe('maladies', dz.id, cat)?.prolongations ?? [];
  const fois = dureJusquALaMort(dz.id, cat) ? Math.min(compte, Math.max(...declarees.map((p) => p.fois))) : compte;
  const dues = declarees.filter((p) => p.fois === fois && !(p.evitable && dz.remedes?.includes('suites'))).flatMap((p) => p.ops);
  const applique: Applique = [];
  applyOnFailInline(c, { maladie: dz }, dues.filter(estOpDuCycleCertain), (name, temps) => {
    applique.push(...contractDiseaseOnce(c, name, ouvrir, temps, cat));
  }, applique, cat, perdre);
  return { applique, ops: dansLaMaladie(dues.filter((op) => !estOpDuCycleCertain(op)), dz.id) };
}

/** Le remède `evite` pris par `c` contre sa maladie `id` : retenu par elle jusqu'à sa fin. FOH 48 l.29 */
export function prendreLeRemede(c: PorteurDeMaladies, id: string, evite: Extract<GameOp, { op: 'remedeDeMaladie' }>['evite']): boolean {
  const dz = maladieSansRemede(c, id, evite);
  if (dz) dz.remedes = [...(dz.remedes ?? []), evite];
  return !!dz;
}

/** La maladie `id` de `c` que le remède `evite` peut encore servir. */
export const maladieSansRemede = (c: PorteurDeMaladies, id: string, evite: Extract<GameOp, { op: 'remedeDeMaladie' }>['evite']): Disease | undefined =>
  (c.diseases ?? []).find((d) => d.id === id && d.phase !== 'sequelle' && !d.remedes?.includes(evite));

/** Mue la maladie `de` de `c` en `vers`, au point où elle en est : ses temps et ses prolongations demeurent, ses symptômes
 *  sont ceux de la nouvelle, aggravés de ce que valent ces prolongations, et gardent la gravité et l'atténuation de ceux
 *  qu'il portait déjà. FOH 48 l.33 */
export function muerLaMaladie(c: Combatant, de: string, vers: string, cat: Catalogue): Applique {
  const dz = (c.diseases ?? []).find((d) => d.id === de && d.phase !== 'sequelle');
  if (!dz || !contractionDue(c, vers, cat, true)) return [];
  dz.id = vers;
  const portes = dz.symptoms;
  dz.symptoms = symptomesChez(vers, c, cat).map((s) => {
    const porte = portes.find((p) => p.symptom === s.symptom);
    const severity = plusGrave(s.gravite, porte?.gravite);
    return { ...porte, ...s, ...(severity ? { gravite: severity } : {}) };
  });
  for (const e of c.activeEffects ?? []) if (e.attenuatedSymptom?.disease === de) e.attenuatedSymptom = { ...e.attenuatedSymptom, disease: vers };
  if (dz.fin !== 'echeance') dz.persistDifficulty = difficulteDePersistance(vers, dz.symptoms, cat);
  const sortie: Applique = [entreeDeMaladie(c, de, { issue: 'muee', valeur: 1, vers })];
  const passees = (entreeDe('maladies', vers, cat)?.prolongations ?? []).filter((p) => p.fois <= (dz.prolongee ?? 0)).sort((a, b) => a.fois - b.fois);
  for (const op of passees.flatMap((p) => p.ops)) if (op.op === 'aggravateSymptom') aggravateDiseaseSymptom(c, op, undefined, sortie);
  return sortie;
}

/** Ce que le cycle d'une FICHE ajoute à la vie de ses maladies (`vieDesMaladies`) ; un porteur sans fiche n'en a pas. */
export interface CycleDeFiche {
  /** Reçoit les Tests que doit la fiche, une fois ses maladies écrites (`vieDesMaladies`). */
  defer: UpkeepDeferTest;
  /** EDOC 055 l.13 */
  peutDeclarer?(maladieId: string): boolean;
  /** Le `minuit` d'une maladie déclarée, après l'incrément de `activeDaysElapsed` : Tests de cycle de la fiche, remis à
   *  `du`. `contractOnce` contracte une maladie à la fin du cycle. */
  journeeActive(dz: Disease, minuit: number, contractOnce: ContracterAuCycle, log: EntreeDuJournal[], du: UpkeepDeferTest): void;
  /** Fin de Durée : `true` = la maladie reste portée (Test de fin remis à `du`) ; sinon elle guérit. */
  finDeDuree(dz: Disease, du: UpkeepDeferTest): boolean;
}

/** Consomme au régime de `p` les minutes de vivre frais que couvre un pas de `pas` minutes ; RENVOIE les minutes de
 *  Durée au frais du pas, jamais plus que le pas. MDG 75 l.31 */
function decompterLeFrais(p: PorteurDeMaladies, pas: number): number {
  const r = p.regimeDeBord;
  const auFrais = Math.min(pas, r?.minutesAuFrais ?? 0);
  if (!r || auFrais === 0) return 0;
  const { minutesAuFrais: _consommees, ...reste } = r;
  p.regimeDeBord = r.minutesAuFrais! > auFrais ? { ...reste, minutesAuFrais: r.minutesAuFrais! - auFrais } : reste;
  return auFrais;
}

/** Le temps de `depuis` à `jusqua`, en minutes d'horloge, vécu par chaque maladie de `p` à partir de ce qu'elle a déjà vécu
 *  (`Disease.vecueJusqua`) : incubation, éclosion, puis Durée, le reliquat du pas compris ; une maladie jamais suivie se date de
 *  `depuis`. Aucun cycle du jour (`journeeDesMaladies`). Mute `p`, rend le journal. LDB 20 l.10-14 ; MDG 75 l.31 */
export function vivreLesMaladies(
  p: PorteurDeMaladies, depuis: number, jusqua: number, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  if (!p.diseases?.length) return [];
  const vie = vieDesMaladies(p, fiche, cat);
  const debutDuPas = Math.min(depuis, jusqua);
  const auFrais = decompterLeFrais(p, jusqua - debutDuPas);
  const quittees = new Set(p.diseases.filter((dz) => {
    const debut = Math.max(suivieJusqua(dz) ?? depuis, debutDuPas);
    dz.vecueJusqua ??= debut;
    return debut < jusqua && !vie.suivre(dz, { depuis: debut, jusqua, auFrais: Math.max(0, auFrais - (debut - debutDuPas)) });
  }));
  p.diseases = p.diseases.filter((dz) => !quittees.has(dz));
  return vie.clore(ouvrir);
}

/** Le cycle du jour à `minuit`, une fois, de chaque maladie de `p` déclarée à cette minute : ses Tests quotidiens, sa mue, puis le
 *  soin du jour si `p` est `soigne`. Ce qu'il fait contracter naît à `minuit`. Mute `p`, rend le journal. LDB 20 l.139, l.206 ;
 *  EDOC 052 l.73 ; LDB 09 l.265 ; CRB 039 l.201 */
export function journeeDesMaladies(
  p: PorteurDeMaladies, minuit: number, soigne: boolean, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  if (!p.diseases?.length) return [];
  const vie = vieDesMaladies(p, fiche, cat);
  const dues = new Set(p.diseases.filter((dz) => (maladieDeclaree(dz) || enSuspens(dz)) && (suivieJusqua(dz) ?? minuit) <= minuit));
  const quittees = new Set([...dues].filter((dz) => !vie.suivre(dz, { minuit, ...(soigne ? { soigne: true } : {}) })));
  p.diseases = p.diseases.filter((dz) => !quittees.has(dz));
  return vie.clore(ouvrir);
}

/** Le temps de `depuis` à `jusqua` vécu par les maladies d'un porteur sans fiche, le cycle de chaque minuit atteint compris,
 *  `auMinuit` joué avant lui. Mute `p`, rend le journal. LDB 20 l.10-14 ; EDOC 052 l.73 ; MDG 75 l.7, l.31 */
export function avancerLesMaladies(
  p: PorteurDeMaladies, depuis: number, jusqua: number, ouvrir: OuvreurDeTemps, cat: Catalogue, auMinuit?: () => void,
): EntreeDuJournal[] {
  const log: EntreeDuJournal[] = [];
  for (let debut = depuis; debut < jusqua;) {
    const minuit = (dayIndex(debut) + 1) * MINUTES_PER_DAY;
    const fin = Math.min(jusqua, minuit);
    log.push(...vivreLesMaladies(p, debut, fin, ouvrir, undefined, cat));
    if (fin === minuit) {
      auMinuit?.();
      log.push(...journeeDesMaladies(p, minuit, false, ouvrir, undefined, cat));
    }
    debut = fin;
  }
  return log;
}

/** Le temps `sur` de la maladie `maladieId` de `p`, tombé à `total` à la porte : compté, puis, si aucun autre n'est dû, la
 *  maladie vit ce qui l'attendait (`rejouerLAttente`), sinon le suivant s'ouvre. Rien si `p` ne la porte plus ou ne doit plus ce
 *  temps. Mute `p`, rend le journal. LDB 20 l.10-14, l.194 ; EDOC 052 l.43 */
export function poserLeTemps(
  p: PorteurDeMaladies, maladieId: string, sur: TempsDu['sur'], total: number, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  const dz = (p.diseases ?? []).find((d) => d.id === maladieId && d.tempsDus?.length);
  if (!dz) return [];
  const [du, ...restent] = dz.tempsDus!;
  if (du.sur === 'destin' || du.sur !== sur) {
    ouvrirLeTempsDu(p, dz, ouvrir);
    return [];
  }
  const jours = compterLeTemps(dz, du, total, p, cat) / MINUTES_PER_DAY;
  const log = sur === 'allonge' ? [entreeDeDureeDeMaladie(p, dz.id, jours)] : [];
  if (restent.length) {
    dz.tempsDus = restent;
    ouvrirLeTempsDu(p, dz, ouvrir);
    return log;
  }
  delete dz.tempsDus;
  return [...log, ...rejouerLAttente(p, dz.id, ouvrir, fiche, cat)];
}

/** La réponse de `c` à l'offre du Destin contre la maladie `maladieId`, `paye` s'il a dépensé son Point : non contractée,
 *  il l'évite ou la contracte ; déjà portée, son échéance est repoussée (`retarderParLeDestin`) ou son Test de fin de Durée se
 *  joue. La maladie qui reste vit ce qui l'attendait. Mute `c`, rend le journal. LRCC 65 l.84 */
export function repondreParLeDestin(
  c: Combatant, maladieId: string, paye: boolean, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche, cat: Catalogue,
): EntreeDuJournal[] {
  const dz = c.diseases?.find((d) => d.id === maladieId && (d.endTestPending || d.tempsDus?.[0]?.sur === 'destin'));
  if (!dz) return [];
  if (dz.endTestPending) {
    if (!paye) {
      differerLeTestDeFin(c, dz, (spec) => fiche.defer(spec, dz.vecueJusqua), cat);
      return [];
    }
    delete dz.endTestPending;
    retarderParLeDestin(c, maladieId, cat);
    return rejouerLAttente(c, maladieId, ouvrir, fiche, cat);
  }
  if (paye) {
    c.diseases = c.diseases!.filter((d) => d !== dz);
    return [];
  }
  const restent = dz.tempsDus!.slice(1);
  if (restent.length) dz.tempsDus = restent;
  else delete dz.tempsDus;
  ouvrirLeTempsDu(c, dz, ouvrir);
  return [...entreeDeLaContraction(c, dz), ...rejouerLAttente(c, maladieId, ouvrir, fiche, cat)];
}

/** La maladie `maladieId` de `p`, si plus rien ne la suspend, finit la Durée déjà écoulée puis vit dans l'ordre ce qui
 *  l'attendait (`Disease.attente`) ; ce qu'elle y fait contracter vit la suite de cette attente. Mute `p`, rend le journal.
 *  LDB 20 l.10-14, l.194 */
export function rejouerLAttente(
  p: PorteurDeMaladies, maladieId: string, ouvrir: OuvreurDeTemps, fiche: CycleDeFiche | undefined, cat: Catalogue,
): EntreeDuJournal[] {
  const dz = (p.diseases ?? []).find((d) => d.id === maladieId && d.phase !== 'sequelle');
  if (!dz || enSuspens(dz)) return [];
  const vie = vieDesMaladies(p, fiche, cat);
  if (!vie.rejouer(dz)) p.diseases = (p.diseases ?? []).filter((d) => d !== dz);
  return vie.clore(ouvrir);
}

/** Ce que les maladies de `p` vivent d'un même geste : un pas (`suivre`), temps (`vivre`) ou cycle du jour (`journee`), ou leur
 *  attente (`rejouer`), qui rendent `false` quand la maladie quitte `p` ; `clore` pose ce qu'il a contracté, remet à la fiche les
 *  Tests dus, ouvre les temps que ces maladies se sont mis à devoir et rend le journal. */
function vieDesMaladies(p: PorteurDeMaladies, fiche: CycleDeFiche | undefined, cat: Catalogue) {
  const log: EntreeDuJournal[] = [];
  const contracted: Disease[] = [];
  const enPhaseNeuve: Disease[] = [];
  const dus: Parameters<UpkeepDeferTest>[] = [];
  const du: UpkeepDeferTest = (...test) => { dus.push(test); };
  let minuitDuCycle: number | undefined;
  const contractOnce: ContracterAuCycle = (name, temps) => {
    log.push(...declarerSurLeChamp(p, name, temps));
    if (!contractionDue(p, name, cat, true) || contracted.some((d) => d.id === name)) return; // LDB 20 l.123
    const dz = maladieContractee(p, name, temps, cat);
    if (dz) {
      dz.vecueJusqua = minuitDuCycle;
      contracted.push(dz);
      log.push(...entreeDeLaContraction(p, dz));
    }
  };

  const suivre = (dz: Disease, pas: PasDeMaladie): boolean => {
    if (enSuspens(dz)) {
      dz.attente = [...(dz.attente ?? []), pas];
      return true;
    }
    return 'minuit' in pas ? journee(dz, pas) : vivre(dz, pas);
  };

  const vivre = (dz: Disease, { depuis, jusqua, auFrais }: TempsVecu): boolean => {
    const minutes = jusqua - depuis;
    dz.vecueJusqua = jusqua;
    dz.infectedMinutes = (dz.infectedMinutes ?? 0) + minutes; // MSRC 55 l.72
    let incubees = 0;
    if (dz.phase === 'incubation') {
      incubees = Math.min(minutes, dz.minutesLeft);
      dz.minutesLeft -= incubees;
      // EDOC 055 l.13
      if (dz.minutesLeft > 0 || fiche?.peutDeclarer?.(dz.id) === false) return true;
      log.push(...declareDisease(p, dz));
    }
    const endurance = fiche && parasiteEprouve(dz, cat);
    if (endurance) {
      dz.roundsDePoison = 0;
      du({ kind: 'epreuve-du-parasite', label: diseaseLabel(dz.id, cat), pourcent: endurance, meta: { diseaseName: dz.id } }, jusqua);
    }
    const ecoule = dz.phase === 'sequelle' || sansEcheance(dz) ? 0 : decompteLeFrais(dz) ? Math.max(0, auFrais - incubees) : minutes - incubees;
    dz.minutesLeft -= ecoule;
    return ecoule === 0 || dz.minutesLeft > 0 || aboutir(dz);
  };

  const journee = (dz: Disease, { minuit, soigne }: CycleDuJour): boolean => {
    if (!maladieDeclaree(dz)) return true;
    minuitDuCycle = minuit;
    dz.activeDaysElapsed = (dz.activeDaysElapsed ?? 0) + 1; // MSRC 55 l.27, l.76
    fiche?.journeeActive(dz, minuit, contractOnce, log, du);
    // EDOC 052 l.73
    const mut = dz.phase === 'active' ? entreeDe('maladies', dz.id, cat)?.mutation : undefined;
    if (mut && dz.activeDaysElapsed > mut.afterDays) {
      const cause = contractionSansObjet(p, mut.into, cat, true)?.cause;
      log.push(entreeDeMaladie(p, dz.id, cause && cause !== 'porteur' ? { issue: 'guerie', valeur: -1 } : { issue: 'muee', valeur: 1, vers: mut.into })); // EDOC 052 l.73 ; LDB 20 l.123
      contractOnce(mut.into, { incubation: 'instant' });
      return false;
    }
    // LDB 09 l.265 ; CRB 039 l.201 ; MDG 75 l.31
    const court = dz.phase === 'active' && !sansEcheance(dz) && !dureJusquALaMort(dz.id, cat) && (!decompteLeFrais(dz) || !!p.regimeDeBord?.minutesAuFrais);
    if (!soigne || !court) return true;
    const plancher = plancherDuSoin(cat);
    if (dz.minutesLeft <= plancher) return true;
    dz.minutesLeft = Math.max(plancher, dz.minutesLeft - MINUTES_PER_DAY);
    return dz.minutesLeft > 0 || aboutir(dz);
  };

  /** La Durée de `dz` ne se décompte-t-elle que des minutes au frais ? MDG 75 l.31 */
  const decompteLeFrais = (dz: Disease): boolean => dz.fin !== 'echeance' && !!entreeDe('maladies', dz.id, cat)?.dureeAuFrais;

  const rejouer = (dz: Disease): boolean => {
    if (dz.phase === 'active' && dz.minutesLeft <= 0 && !sansEcheance(dz) && !aboutir(dz)) return false;
    while (dz.attente?.length && !enSuspens(dz)) {
      const [pas, ...apres] = dz.attente;
      if (apres.length) dz.attente = apres;
      else delete dz.attente;
      const nees = contracted.length;
      const portee = suivre(dz, pas);
      if (apres.length) for (const nee of contracted.slice(nees)) nee.attente = [...apres];
      if (!portee) return false;
    }
    return true;
  };

  const aboutir = (dz: Disease): boolean => {
    // Lustria 79 l.17-19
    const phase = dz.fin === 'echeance' ? undefined : entreeDe('maladies', dz.id, cat)?.suite?.[dz.etape ?? 0];
    if (phase) {
      dz.etape = (dz.etape ?? 0) + 1;
      dz.symptoms = phase.symptoms.map((symptom) => ({ symptom }));
      dz.persistDifficulty = difficulteDePersistance(dz.id, dz.symptoms, cat);
      dz.durationMinutes = 0;
      inscrireLeTemps(dz, { sur: 'duree', temps: phase.duration }, p, cat);
      enPhaseNeuve.push(dz);
      return enSuspens(dz) || dz.minutesLeft > 0 || aboutir(dz);
    }
    // MSRC 55 l.27-38
    if (dz.fin !== 'echeance' && diseaseHasCapability(dz, 'persistentActive', cat)) {
      dz.minutesLeft = (dz.minutesLeft % dz.durationMinutes) + dz.durationMinutes;
      return true;
    }
    if (fiche?.finDeDuree(dz, du)) return true;
    log.push(guerison(p, dz, cat));
    return dz.phase === 'sequelle';
  };

  const clore = (ouvrir: OuvreurDeTemps): EntreeDuJournal[] => {
    // La liste grandit de ce que le rejeu fait contracter.
    const portees = new Set<Disease>();
    for (const dz of contracted) if (!dz.attente || enSuspens(dz) || rejouer(dz)) portees.add(dz);
    if (portees.size) p.diseases = [...(p.diseases ?? []), ...portees];
    if (fiche) for (const test of dus) fiche.defer(...test);
    for (const dz of new Set([...enPhaseNeuve, ...portees])) if (p.diseases?.includes(dz)) ouvrirLeTempsDu(p, dz, ouvrir);
    return log;
  };
  return { suivre, rejouer, clore };
}

/** Ce qui reste d'une Durée sous quoi le soin du jour n'en retire plus. LDB 09 l.265 ; CRB 039 l.201 */
const plancherDuSoin = (cat: Catalogue): number =>
  garanti(entreeDe('regles', 'traitement-des-maladies', cat)?.plancherDuSoin, 'traitement-des-maladies', 'plancher du soin') * MINUTES_PER_DAY;

/**
 * Le cycle des maladies de la fiche `c` ; `bonusDEndurance`, son Bonus d'Endurance (seuil de `perteLocalisee`, LDB 20 l.170),
 * vient de l'appelant (cycle évité). AUCUNE valeur de Test n'entre ici : le nœud NOMME ce qu'il teste, la porte le calcule.
 *
 *  - déclarée, à chaque minuit : dès qu'un symptôme la lit, la Localisation imposée par l'instance, sinon son tirage différé
 *    (`localisation-de-maladie`) ; symptômes à `onTick` (Blessé, Toxine) → Test de cycle quotidien,
 *    `dailyTest` de la maladie, `perteLocalisee` localisée → Test journalier ;
 *  - fin de Durée : `persistance` d'un symptôme ou `persistDifficulty` (l.200) → Test de fin, sinon guérison avec
 *    résidu d'infection.
 *
 * `defer` (#1657 B3-3) : TOUT Test du cycle (`onTick` de symptôme, `dailyTest` de maladie, `perteLocalisee`,
 * fin de Durée) et le tirage de Localisation sont COLLECTÉS, à la minute où ils sont dus — le moteur n'en roule AUCUN. Il DIT ce
 * qui est testé (`test`, ids lus au nœud) et ses modificateurs NOMMÉS (`mods`) ; la porte calcule la valeur (`testValue`),
 * ouvre la fenêtre et applique. La maladie en fin de Durée reste `endTestPending` jusqu'à la validation de son étape. La
 * conséquence d'un `onTick` (GameOp `onFail`) est appliquée par l'applier `maladie-test-quotidien` côté state (restFlow) ;
 * perte/persistant par `compterLaPerteLocalisee`/`applyDiseasePersist`.
 */
export function cycleDeFiche(
  c: Combatant, defer: UpkeepDeferTest, bonusDEndurance: () => number, peutDeclarer: CycleDeFiche['peutDeclarer'], cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): CycleDeFiche {
  return {
    defer,
    peutDeclarer,
    journeeActive(dz, minuit, contractOnce, log, du) {
      const defer: UpkeepDeferTest = (spec) => du(spec, minuit);
      const mods = diseaseTestModLines(c, dz.id, cat);
      // MSRC 55 l.74 ; LDB 20 l.170 ; Lustria 79 l.105
      const imposee = dz.localisation ? undefined : dz.symptoms.find((s) => s.localisation)?.localisation;
      if (imposee) applyOnFailInline(c, { maladie: dz }, enOpsCertaines(localiserLaMaladie(c, dz.id, localisationDeLaZone(imposee), cat), dz.id), contractOnce, log, cat, perdre);
      else if (!dz.localisationDemandee && localisationDue(dz, cat)) {
        dz.localisationDemandee = true;
        defer({ kind: 'localisation-de-maladie', label: diseaseLabel(dz.id, cat), tirage: { forme: c.bodyShape ?? 'humanoide' }, meta: { diseaseName: dz.id } });
      }
      for (const s of activeSymptoms(c)) if ('maladie' in s.origine && s.origine.maladie === dz) cycleDuSymptome(c, s, contractOnce, log, defer, cat, perdre);
      // CRB 039 l.153
      for (const { symptom: symptomId, incise } of dz.symptoms) {
        const test = incise && structuredClone(entreeDe('symptoms', symptomId, cat)?.incision?.test); // #2097
        if (!test || symptomSuppressed(c, symptomId)) continue;
        defer({
          kind: 'maladie-test-quotidien',
          label: t('step.sujetPrecision', { sujet: symptomLabel(symptomId, cat), precision: diseaseLabel(dz.id, cat) }),
          test: { skill: test.skill },
          difficulty: test.difficulty,
          ...mods,
          meta: { source: { kind: 'maladie', id: dz.id }, symptom: symptomId, opsEchec: [{ op: 'grantSymptom', symptom: { id: symptomId as Id<'symptome'> }, disease: { id: dz.id as Id<'maladie'> } }] },
        });
      }
      // LDB 20 l.170 ; CRB 039 l.181
      const de = perteDe(dz, cat);
      if (de && dz.localisation && !symptomSuppressed(c, de.inst.symptom)) {
        defer({
          kind: 'maladie-perte-localisee',
          label: t('step.sujetPrecision', { sujet: symptomLabel(de.inst.symptom, cat), precision: diseaseLabel(dz.id, cat) }),
          test: idsDuNoeud(de.perte.test, cat),
          difficulty: de.perte.test.test.difficulty,
          ...mods,
          meta: { diseaseName: dz.id, symptom: de.inst.symptom, be: bonusDEndurance(), localisation: dz.localisation },
        });
      }
      // EDOC 052 l.55-59 ; #674
      const daily = dz.phase === 'active' ? structuredClone(entreeDe('maladies', dz.id, cat)?.dailyTest) : undefined; // #2097
      if (daily && !symptomSuppressed(c, daily.symptom)) {
        const difficulty = daily.test.test.difficulty;
        const onFail = opsDeLEchec(daily.test);
        defer({
          kind: 'maladie-test-quotidien',
          label: t('step.sujetPrecision', { sujet: symptomLabel(daily.symptom, cat), precision: diseaseLabel(dz.id, cat) }),
          test: idsDuNoeud(daily.test, cat),
          difficulty,
          ...mods,
          meta: { source: { kind: 'maladie', id: dz.id }, symptom: daily.symptom, opsEchec: dansLaMaladie(onFail, dz.id) },
        });
      }
    },
    finDeDuree(dz, du) {
      if (dz.endTestPending) return true;
      if (dz.remedes?.includes('prolongation')) return false; // FOH 48 l.29
      if (dz.persistDifficulty || (dz.fin !== 'echeance' && declareSaFin(dz.id, cat))) {
        dz.endTestPending = true;
        if (aUnDestinContre(c, dz.id, cat)) offrirLeDestin(du, dz.id, true, cat, dz.vecueJusqua);
        else differerLeTestDeFin(c, dz, (spec) => du(spec, dz.vecueJusqua), cat);
        return true;
      }
      snapshotInfectionResidual(c, dz, cat); // MSRC 55 l.72
      return false;
    },
  };
}

/** Le cycle quotidien de l'instance active `s` de `c` : sa conséquence certaine appliquée dans `log`, ou son Test différé
 *  à `defer`, dont l'échec s'applique au nom de l'origine de `s`. LDB 20 l.139, l.206-209 ; MSRC 55 l.27, l.76 ;
 *  CRB 039 l.195 */
export function cycleDuSymptome(
  c: Combatant, s: SymptomeActif, contractOnce: ContracterAuCycle, log: EntreeDuJournal[], defer: UpkeepDeferTest, cat: Catalogue,
  perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): void {
  const tick = symptomOnTick({ ...s.inst, gravite: severiteDuSymptome(c, s) }, cat);
  if (!tick) return;
  const { origine } = s;
  if ('maladie' in origine) {
    const activeDay = origine.maladie.activeDaysElapsed ?? 0;
    if (tick.afterDays != null && activeDay < tick.afterDays) return;
    if (tick.once && activeDay !== tick.afterDays) return;
  }
  if (tick.difficulty == null) {
    const sortie: Applique = [];
    applyOnFailInline(c, origine, tick.onFail, contractOnce, sortie, cat, perdre);
    log.push(...sortie);
    return;
  }
  const entite = entiteDeLOrigine(origine);
  defer({
    kind: 'maladie-test-quotidien',
    label: t('step.sujetPrecision', {
      sujet: symptomLabel(s.inst.symptom, cat),
      precision: 'maladie' in origine ? diseaseLabel(origine.maladie.id, cat) : dataLabel(origine.effet.label),
    }),
    test: tick.test,
    difficulty: tick.difficulty,
    ...('maladie' in origine ? diseaseTestModLines(c, origine.maladie.id, cat) : {}),
    meta: { ...(entite ? { source: entite } : {}), symptom: s.inst.symptom, opsEchec: opsDeLOrigine(tick.onFail, origine) },
  });
}

/** Le Test de fin de Durée de `dz`, que `c` doit : celui que déclare la maladie (MDG 75 l.19), tiré au dé si elle le tire
 *  (Lustria 79 l.126), sinon celui de son symptôme à `persistance` (LDB 20 l.194). `dz` l'attend jusqu'à son issue (`applyDiseasePersist`). */
function differerLeTestDeFin(c: Combatant, dz: Disease, defer: UpkeepDeferTest, cat: Catalogue): void {
  const label = t('dz.endStep', { disease: diseaseLabel(dz.id, cat) });
  if (tireSonEpreuve(dz.id, cat)) {
    defer({ kind: 'epreuve-de-maladie', label, tirage: { epreuve: dz.id }, meta: { diseaseName: dz.id } });
    return;
  }
  const declare = declareSaFin(dz.id, cat);
  defer({
    kind: declare ? 'maladie-fin-de-duree' : 'maladie-persistance',
    label,
    test: TEST_RESISTANCE,
    difficulty: garanti(dz.persistDifficulty, dz.id, 'difficulté du Test de fin de Durée'),
    ...diseaseTestModLines(c, dz.id, cat),
    meta: declare ? { diseaseName: dz.id } : { diseaseName: dz.id, symptom: garanti(persistanceDe(dz.symptoms, cat), dz.id, 'symptôme à persistance').inst.symptom },
  });
}

/** Le Test de fin de Durée que `c` doit à la maladie `maladieId`, son épreuve tombée à `total` ; rien si `c` ne l'attend plus.
 *  Lustria 79 l.126 */
export function differerLeTestDeFinTire(c: Combatant, maladieId: string, total: number, defer: UpkeepDeferTest, cat: Catalogue): void {
  if (!(c.diseases ?? []).some((d) => d.id === maladieId && d.endTestPending)) return;
  const { sujet, difficulty } = epreuveAuDe(maladieId, total, cat);
  defer({
    kind: 'maladie-epreuve-tiree', label: t('dz.endStep', { disease: diseaseLabel(maladieId, cat) }),
    test: idsDuSujet(sujet), difficulty, ...diseaseTestModLines(c, maladieId, cat), meta: { diseaseName: maladieId },
  });
}

/** CRB 039 l.173-175. La plaie porte sa propre Infection. Celle d'une maladie cesse
 *  avec la maladie et ne se soigne pas en pansant la plaie. */
export function infectionsActives(c: Combatant, cat: Catalogue): number {
  if (!plaiesOuvertesActives(cat)) return 0;
  let nombre = infectionsDePlaie(c);
  for (const s of activeSymptoms(c)) if (symptomHasCapability(s.inst.symptom, 'infectionDePlaie', cat)) nombre++;
  return nombre;
}

/** CRB 038 l.31. L'exposition est consommée à la mise en file. La validation
 *  ne doit surtout pas effacer une nouvelle perte intervenue après minuit. */
export function issueDeLaPlaie(c: Combatant, reussite: boolean): Applique {
  if (reussite || c.dead) return [];
  c.infectionsDePlaie = infectionsDePlaie(c) + 1;
  return [{ sorte: 'plaie', issue: 'infectee', nom: nomDe(c) }];
}

/** CRB 039 l.63-69+173. Une Blessure Purulente déjà contractée compte aussi en incubation. */
export function aggravationDeLInfection(c: Combatant, cat: Catalogue): string | undefined {
  for (const maladie of c.diseases ?? []) {
    const aggravation = entreeDe('maladies', maladie.id, cat)?.aggravationInfection;
    if (aggravation) return aggravation.id;
  }
}

/** L'échec au Test quotidien contre l'Infection : `c` contracte, instantanée, l'`aggravationInfection` d'une maladie qu'il
 *  porte, sinon la maladie que nomme l'`infectionDePlaie` d'un symptôme qu'il subit, sinon celle du catalogue : la plaie
 *  n'a pas de symptôme à elle. Formée hors aggravation, elle résorbe une Infection de plaie. Mute `c`. CRB 039 l.65,
 *  l.173-175 */
export function issueDeLInfection(c: Combatant, ouvrir: OuvreurDeTemps, cat: Catalogue): Applique {
  if (c.dead || !infectionsActives(c, cat)) return [];
  const aggravation = aggravationDeLInfection(c, cat);
  const symptomes = [...activeSymptoms(c).map((s) => entreeDe('symptoms', s.inst.symptom, cat)), ...collectionDuCatalogue('symptoms', cat)];
  const formee = aggravation ?? garanti(symptomes.find((s) => s?.capabilities?.infectionDePlaie)?.capabilities?.infectionDePlaie, 'infectionDePlaie', 'maladie que forme l’Infection').id;
  const sortie = contracter(c, formee, ouvrir, { incubation: 'instant' }, cat);
  if (sortie.length && aggravation == null && c.infectionsDePlaie) c.infectionsDePlaie--;
  return sortie;
}
