import { combatStakeRef, dataLabel, refLabel } from '../data';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import type { CodexTarget } from '../engine/ruleRefs';
import { betesQuiPeuventLePorter } from '../engine/mountTravel';
import type { GameOp } from '../engine/ops';
import { possessionLabel, type Possession } from '../engine/possession';
import { peutTenter, refusNePeutTenter } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { pushStep, type CascadeApplier } from './cascade';
import { animauxDuHeros, specialisationDeLaBete, type EtatDesBetesDInterlude } from './dressageDInterlude';
import type { Get, Set } from './flowTypes';
import { detruireLaPossession } from './possessionsFlow';
import { choiceStep, idDansLaSequence, monoStep, stepDetail } from './rollSeam';

type IncidentDeBete = Extract<GameOp, { op: 'incidentDeBete' }>;
type Bete = Extract<Possession, { nature: 'bete' }>;
const PURPOSE = 'interlude';

/** LDB 22 l.24, l.103 ; LDB 09 l.200-204 */
function betesVisees(s: EtatDesBetesDInterlude, heros: Combatant, incident: IncidentDeBete): Bete[] {
  const betes = animauxDuHeros(s, heros);
  if (incident.cible === 'animal') return betes;
  return betesQuiPeuventLePorter(heros, betes).filter((bete) =>
    refCouvre(incident.skill, { id: incident.skill.id, spec: specialisationDeLaBete(bete) }),
  );
}

function testDeLaBete(get: Get, heros: Combatant, incident: IncidentDeBete, rangee: string, bete: Bete) {
  const test = { skill: incident.skill };
  return monoStep({
    id: idDansLaSequence(get, 'test-de-bete', PURPOSE),
    kind: 'testDeBeteDInterlude',
    label: stepDetail(dataLabel(refLabel('effectTableRows', { id: rangee })), dataLabel(possessionLabel(bete))),
    actor: heros,
    difficulty: incident.difficulty,
    ligne: { test, ...(peutTenter(heros, test) ? {} : { refus: refusNePeutTenter(heros, test) }) },
    stake: combatStakeRef('interlude-rangee-test', { entryId: rangee }),
    meta: { incidentDeBete: [incident], rangeeDeLIncident: rangee, beteDInterlude: bete.uid },
  });
}

/** LDB 22 l.24, l.103. L'op de la rangée vise une bête réellement possédée et présente. */
export function ouvrirLIncidentDeBete(get: Get, set: Set, heros: Combatant, incident: IncidentDeBete, rangee: string): void {
  const betes = betesVisees(get(), heros, incident);
  const [premiere] = betes;
  if (!premiere) return;
  if (betes.length === 1) {
    pushStep(set, () => testDeLaBete(get, heros, incident, rangee, premiere), PURPOSE);
    return;
  }
  pushStep(set, (i) => choiceStep({
    id: 'bete-d-interlude-' + heros.id + '-' + i,
    kind: 'choixDeBeteDInterlude',
    actorId: heros.id,
    label: t('step.choisirUneBeteDInterlude'),
    options: betes.map((bete) => ({ key: bete.uid, label: dataLabel(possessionLabel(bete)) })),
    defaultChoice: premiere.uid,
    stakeRule: { category: 'effectTableRows', id: rangee },
    meta: { incidentDeBete: [incident], rangeeDeLIncident: rangee },
  }), PURPOSE);
}

export const appliquerLeChoixDeBete: CascadeApplier = (get, _set, step, heros) => {
  const incident = step.meta?.incidentDeBete?.[0];
  const rangee = step.meta?.rangeeDeLIncident;
  if (!heros || !incident || !rangee) return;
  const bete = betesVisees(get(), heros, incident).find((b) => b.uid === step.chosen);
  const test = bete && testDeLaBete(get, heros, incident, rangee, bete);
  if (test) return { insert: [test] };
};

export const appliquerLeTestDeBete: CascadeApplier = (get, set, step, heros) => {
  const incident = step.meta?.incidentDeBete?.[0];
  const rangee = step.meta?.rangeeDeLIncident;
  if (!heros || !incident || !rangee || !step.result || step.result.success) return;
  const bete = betesVisees(get(), heros, incident).find((b) => b.uid === step.meta?.beteDInterlude);
  if (!bete) return;
  detruireLaPossession(set, bete.uid);
  return { applique: [entreeDeBetePerdue({ category: 'effectTableRows', id: rangee }, bete, incident.cible === 'monture' ? 'perdue' : 'morte')] };
};

/** L'entrée de la bête `bete` perdue ou morte, sous la donnée `cible` qui la cause. LDB 22 l.24 ; EDOC 08 l.233 */
export const entreeDeBetePerdue = (cible: CodexTarget, bete: Possession, issue: 'perdue' | 'morte'): EntreeDuJournal =>
  entreeDeDonnee(cible, { nature: 'betePerdue', animal: dataLabel(possessionLabel(bete)), issue });
