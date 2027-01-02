import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { expositionDue } from '../engine/expositionDeMaladie';
import type { Difficulty } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { type CascadeApplier, denouerLaRangee } from './cascade';
import type { CascadeStep } from './pendings/cascade';
import type { Get, Set } from './flowTypes';
import { estMembreHorsGroupe } from './monde/combatants';
import { buildBand } from './bandes';
import {
  openSequence,
  idDansLaSequence,
} from './rollSeam';
import { stepPrecision } from './libellesDeJet';
import { worldStep } from './etapesSansTest';
import { contracterABord, porteursDeMaladies } from './shipCrew';
import { type PorteurABord } from './conseilDeBord';
import type { BuiltCascadeStep } from './stepBrand';

export interface ContagionSpec {
  porteurId: string;
  diseaseName: string;
  difficulty: Difficulty;
  nombre: number;
  /** Le jour (`dayIndex`) de l'exposition, celui dont une protection la rend sans objet. CRB 039 l.29, l.201 */
  jour: number;
  /** L'exposition n'a lieu que si un d100 tombe à ce pourcentage ou dessous. LDB 66 l.5 ; ACE 23 l.56 */
  pourcent?: number;
  /** L'exposition sort de celles que le porteur retenait (`Combatant.diseaseExposure`). VDM 83 l.159 ; LRCC 65 l.59 */
  retenue?: true;
}

/** LDB 20 l.200 ; MDG 75 l.7 */
function bandeDeContagion(
  get: Get,
  porteurs: readonly PorteurABord[],
  id: string,
  diseaseName: string,
  vague: number,
  dues: Iterable<ContagionSpec>,
): BuiltCascadeStep | undefined {
  const rangees = [...dues].flatMap(({ porteurId, difficulty, nombre, jour, retenue }) => {
    if (nombre <= 0) return [];
    const aLui = porteurs.find((p) => p.id === porteurId);
    if (!aLui || !expositionDue(aLui.porteur, diseaseName, jour, get().catalogue, retenue)) return [];
    return [{
      ...aLui.contraction(diseaseName),
      difficulty,
      meta: { contagionRestante: nombre - 1, jour, ...(retenue ? { retenue } : {}) },
    }];
  });
  if (!rangees.length) return undefined;
  const { catalogue } = get();
  return buildBand(get, {
    id: vague === 0 ? id : `${id}#w${vague}`,
    kind: 'contagion',
    icon: 'medical/infection',
    label: stepPrecision(t('step.contagion'), refLabel('maladies', { id: diseaseName }, undefined, catalogue)),
    stake: stakeRef('nuit', 'contagion', { entryId: diseaseName }, catalogue),
    meta: { diseaseName, vagueContagion: vague },
    difficulty: rangees[0].difficulty,
    porteurs: rangees,
  });
}

/** L'étape du d100 qui décide si `due` a lieu. LDB 66 l.5 ; ACE 23 l.56 */
const etapeDuRisque = (get: Get, due: ContagionSpec, rang: number): BuiltCascadeStep => {
  const { diseaseName, porteurId, pourcent, jour } = due;
  const { catalogue, gameTime } = get();
  return worldStep({
    id: idDansLaSequence(get, `risque-de-contagion-${porteurId}-${diseaseName}-j${jour}-${gameTime}-${rang}`, 'upkeep'), kind: 'risque-de-contagion', actorId: porteurId, icon: 'medical/infection',
    label: stepPrecision(t('step.risqueDeContagion', { pourcent: String(pourcent) }), refLabel('maladies', { id: diseaseName }, undefined, catalogue)),
    cible: garanti(pourcent, porteurId, 'pourcentage du risque'), verdict: { reussite: t('seuil.expose'), echec: t('seuil.nonExpose') }, meta: { expositionDue: due },
  });
};

/** Les étapes des expositions `dues` : le d100 de chacune qui n'est qu'un risque, puis une bande de Tests par maladie et par
 *  jour. Celles d'un membre hors du groupe (`estMembreHorsGroupe`) ne sont pas rendues : elles s'ouvrent ici par la porte des
 *  jets. MyEdO/game#5803 */
export function etapesDeContagion(get: Get, set: Set, dues: readonly ContagionSpec[]): BuiltCascadeStep[] {
  const etapesDe = (parties: readonly ContagionSpec[]) => [
    ...parties.flatMap((due, i) => (due.pourcent === undefined ? [] : etapeDuRisque(get, due, i))),
    ...bandesDeContagion(get, set, parties.filter((due) => due.pourcent === undefined)),
  ];
  const s = get();
  const dOffice = dues.filter(({ porteurId }) => estMembreHorsGroupe(s, porteurId));
  if (dOffice.length) openSequence(get, set, { title: t('step.contagion'), purpose: 'upkeep', steps: etapesDe(dOffice) });
  return etapesDe(dues.filter((due) => !dOffice.includes(due)));
}

function bandesDeContagion(get: Get, set: Set, dues: readonly ContagionSpec[]): BuiltCascadeStep[] {
  if (!dues.length) return [];
  const bandes = new Map<string, { maladie: string; jour: number; rangs: Map<string, ContagionSpec> }>();
  for (const due of dues) {
    const cle = `${due.diseaseName}|${due.jour}`;
    const bande = bandes.get(cle) ?? { maladie: due.diseaseName, jour: due.jour, rangs: new Map<string, ContagionSpec>() };
    bandes.set(cle, bande);
    const precedent = bande.rangs.get(due.porteurId);
    bande.rangs.set(due.porteurId, precedent ? { ...precedent, nombre: precedent.nombre + due.nombre } : due);
  }

  const porteurs = porteursDeMaladies(get, set);
  return [...bandes.values()].flatMap(({ maladie, jour, rangs }) =>
    bandeDeContagion(get, porteurs, idDansLaSequence(get, `contagion-${maladie}-j${jour}-${get().gameTime}`, 'upkeep'), maladie, 0, rangs.values()) ?? []);
}

/** Le d100 d'un risque tombé : l'exposition a lieu à son pourcentage ou dessous. LDB 66 l.5 ; ACE 23 l.56 */
export function appliquerLeRisqueDeContagion(get: Get, set: Set, step: CascadeStep): ReturnType<CascadeApplier> {
  const due = garanti(step.meta?.expositionDue, step.id, 'exposition du risque');
  if (!step.result?.success) return {};
  const bande = bandeDeContagion(get, porteursDeMaladies(get, set), `contagion-${step.id}`, due.diseaseName, 0, [due]);
  return { insert: bande ? [bande] : [] };
}

export function appliquerContagion(get: Get, set: Set, step: CascadeStep): ReturnType<CascadeApplier> {
  const diseaseName = step.meta?.diseaseName;
  if (diseaseName === undefined || !step.participants) return;
  const dues: ContagionSpec[] = [];
  for (const row of step.participants) {
    const jour = garanti(row.meta?.jour, row.id, 'jour de l’étape');
    const retenue = row.meta?.retenue === true;
    for (const l of denouerLaRangee(row, contracterABord(get, set, row, diseaseName, jour, { retenue }))) get().ecrireAuJournal(l.entree);
    const nombre = row.meta?.contagionRestante;
    if (nombre !== undefined && nombre > 0 && row.difficulty) {
      dues.push({ porteurId: row.id, diseaseName, difficulty: row.difficulty, nombre, jour, ...(retenue ? { retenue } : {}) });
    }
  }
  if (!dues.length) return {};
  const vague = (step.meta?.vagueContagion ?? 0) + 1;
  const suivante = bandeDeContagion(get, porteursDeMaladies(get, set), String(step.id).split('#w')[0], diseaseName, vague, dues);
  return { insert: suivante ? [suivante] : [] };
}
