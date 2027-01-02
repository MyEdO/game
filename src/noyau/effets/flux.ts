import { passagesDuFlow, tiragesDuFlow } from '../../engine/tiragesDeFlow';
import type { IconId } from '../../data/schemas/icons';
import type { EtatDeJeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import type { PorteurDuFlow } from '../pendings/dialogue';
import type { Combatant } from '../../engine/types';
import { catalogueDu } from '../../engine/catalogueDu';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { talentQuiDispense } from '../../engine/talentsPossedes';
import { condCtx, ccDuTesteur, conditionCtxDe } from '../bourseFlow';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { FlowTest } from '../../engine/flowCore';
import type { ConditionCtx } from '../../engine/conditionsDuFlux';
import { optionDOffice } from '../../engine/flowCore';
import { resolveFormula } from '../../engine/formule';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { choiceStep, idDansLaSequence, openSequence } from '../rollSeam';
import { stepPrecision } from '../libellesDeJet';
import type { BuiltCascadeStep } from '../stepBrand';
import { offreDesOptions } from '../noeudDeChoix';
import type { OptionDuNoeud } from '../noeudDeChoix';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { faitsDuLieu } from '../faitsDuLieu';
import { compagnieDeLaPlace, membreParId, placeDuHeros, detentionDe } from '../compagnies';
import type { PlaceDuHeros } from '../compagnies';
import { entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { conditionsTenues } from '../soldeDuJet';

/** Les passages du nœud `noeud`, son nombre lu sur `referent`, et s'ils tirent des valeurs liées (`tires`) : ils rentrent
 *  alors par la porte des dés. PUR. Lustria 83 l.145 */
export function passagesDuNoeud(noeud: Extract<Flow, { kind: 'repeter' }>, referent: Combatant, catalogue: Catalogue): { passages: Flow; tires: boolean } {
  const passages: Flow = { kind: 'sequence', etapes: passagesDuFlow(noeud, resolveFormula(noeud.fois, referent, undefined, undefined, undefined, undefined, undefined, {}, catalogue)) };
  return { passages, tires: tiragesDuFlow(passages).definitions.size > 0 };
}

/** Le contexte des Conditions et des Tests d'un Flow : son porteur jugé seul (`ccDuTesteur`), sa bourse, ses objets, ses
 *  compétences, sous le contexte et les drapeaux de la compagnie de sa place (`conditionCtxDe`) ; porté pour sa compagnie
 *  (`pourSaCompagnie`), jugé sur elle. MyEdO/game#7012 ; MyEdO/game#7105 */
export function ccDuPorteurDuFlow(get: Get, porteur: PorteurDuFlow | undefined): ConditionCtx {
  const s = get();
  const place = porteur !== undefined ? placeDuHeros(s, porteur.heroId) : undefined;
  const cc = !place ? condCtx(get) : porteur?.pourSaCompagnie ? conditionCtxDe(s, compagnieDeLaPlace(s, place)) : ccDuHeros(s, place);
  const pose = porteur?.ouvrage === undefined ? undefined : membreParId(s, porteur.heroId)?.ouvrages?.find((o) => o.uid === porteur.ouvrage)?.pose;
  const cuvee = porteur?.cuvee;
  return { ...cc, ...(pose ? { ouvrage: pose } : {}), ...(cuvee ? { cuvee } : {}) };
}

/** Ce que le journal dit du premier de `heros` qu'un Talent dispense du Test `test` (`talentQuiDispense`) ; `undefined` : il se jette. CRB 021 l.93 */
export function dispenseDuFlow(s: EtatDeJeu & CatalogueDeLaPartie, heros: readonly Combatant[], test: FlowTest, cc: ConditionCtx): EntreeDuJournal | undefined {
  for (const h of heros) {
    const { sujet, difficulty } = resoudreFlowTest(test, { cc: ccDuTesteur(cc, h, s.catalogue), sujet: h, catalogue: s.catalogue });
    const talent = talentQuiDispense(h, { ...sujet, contexte: test.contexte }, difficulty, conditionsTenues(s), s.catalogue);
    if (talent) return entreeDeSansObjet(nomDe(h), { motif: 'dispenseDuTest', talent });
  }
  return undefined;
}

/** Le contexte de Condition du héros de la place `place`, jugé sur lui seul (`ccDuTesteur`) sous le contexte de la
 *  compagnie de sa place (`compagnieDeLaPlace`) : le Flow qu'il porte, l'étape d'Ambition qu'il porte, l'offre qu'il
 *  prend, aux faits du lieu où il se tient ; un détenu y est au lieu de sa geôle, hors de l'Événement d'un établissement. MyEdO/game#7012 ; MyEdO/game#7019 ; MyEdO/game#7105 */
export function ccDuHeros(s: EtatDeJeu & Partial<CatalogueDeLaPartie>, place: PlaceDuHeros): ConditionCtx {
  const cc = { ...ccDuTesteur(conditionCtxDe(s, compagnieDeLaPlace(s, place)), place.heros, catalogueDu(s)), faitsDuLieu: () => faitsDuLieu(() => s).duCorps(place.heros) };
  const geole = s.interlude?.bienEnJeu ? undefined : detentionDe(s, place.heros.id)?.lieu.lieu;
  return geole === undefined || !cc.monde ? cc : { ...cc, monde: { ...cc.monde, lieuEvalue: geole } };
}

/** La série à laquelle vote l'étape `volontaireDeFlux` `step` : son id sans celui de son votant. PUR. */
export const serieDuVote = (step: Pick<CascadeStep, 'id' | 'actorId'>): string => step.id.slice(0, step.id.length - (step.actorId ?? '').length);

/**
 * Pose la question `question` à chacun des `votants`, en série, à son siège (étapes `volontaireDeFlux`, la dernière des
 * `options` par défaut : l'auto-pilote renonce) ; l'applier de la dernière, porteuse de la suite (`differeLaSuite`) et de
 * `suite`, en joue l'agrégat : la feuille de la première option sur ceux qui l'ont prise, ou, au vote unanime
 * (`flowUnanime`), l'option que tous ont prise, sinon la dernière ; à chacun (`flowDeChacun`), la
 * sienne. `false` sans votant. MDG 79 l.75 ; ADE3 09 l.139 ; HEPG 49 l.45
 */
export function demanderLesVolontaires(
  get: Get, set: SetFn, votants: readonly Combatant[], question: string,
  suite: Pick<CascadeStepMeta, 'flowUnanime' | 'flowDeChacun' | 'flowPorteur'>, options: readonly OptionDuNoeud[],
  label: string, icon: IconId | undefined, issue?: IssueDeTest,
): boolean {
  if (!votants.length) { get().ecrireAuJournal(entreeDeSansObjet(dataLabel(question), { motif: 'sansVolontaire' })); return false; }
  const offre = offreDesOptions(options.map((option) => ({ option })), get().catalogue);
  const meta = { differeLaSuite: true as const, ...suite, optionsDuChoix: offre.optionsDuChoix, flowLabel: label, ...(issue !== undefined ? { issue } : {}) };
  const serie = idDansLaSequence(get, `volontaireDeFlux-${question}`, 'test');
  const etapes = votants.map((h, i) => choiceStep({
    id: `${serie}-${h.id}`, kind: 'volontaireDeFlux', actorId: h.id, icon: icon ?? 'interface/reflexion',
    label: stepPrecision(dataLabel(question), nomDe(h)),
    options: offre.options,
    defaultChoice: optionDOffice(options).id,
    ...(i === votants.length - 1 ? { meta } : {}),
  }));
  openSequence(get, set, { title: dataLabel(label), purpose: 'test', icon: 'interface/reflexion', steps: etapes.filter((x): x is BuiltCascadeStep => !!x) });
  return true;
}
