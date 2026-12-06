/**
 * LA MATRICE DES OPS POSÉES (#4574) : pour chaque op qu'`applyOps` pose sur sa cible, une op littérale, son contexte et
 * les faits `effet` qu'elle doit rendre — l'op APPLIQUÉE (formules résolues, sans durée ni échelle de DR) et la durée de
 * la pose. Partagée par le contrat du moteur (`fait-d-effet.test.ts`) et celui de la rédaction de l'hôte
 * (`src/hote/effet-nomme-a-l-ecran.hors-store.test.ts`).
 */
import { applyOps, type GameOp, type OpsCtx } from './ops';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { deitySkills } from './magic';
import { cibleDeRef } from './psych/ciblage';
import type { Applique, DureeDuFait, OpAppliquee } from './faits';
import type { Combatant } from './types';

/** Un fait `effet` attendu : son op appliquée, son sens et sa durée. */
interface EffetAttendu { op: OpAppliquee; valeur?: -1; duree?: DureeDuFait }

/** Un cas de la matrice : les ops jouées, le contexte et le porteur qu'elles supposent, et les faits `effet` attendus. */
interface CasDOpPosee {
  nom: string;
  ops: GameOp[];
  ctx?: Partial<OpsCtx>;
  porteur?: SurchargeDeCombattant;
  attendus: (porteur: Combatant) => EffetAttendu[];
}

const SOURCE = { kind: 'sort', id: 'sort-de-test' } as const;

/** Le porteur de la matrice : FM 40 (Bonus 4), le reste à 30. */
export const porteurDeLaMatrice = (over: SurchargeDeCombattant = {}): Combatant =>
  combattantDeTest({ id: 'cobaye', label: 'Aldric', kind: 'heros', ...over, characteristics: { 'force-mentale': 40, ...over.characteristics } });

/** Joue le cas `cas` sur un porteur neuf : le porteur après la pose, et ce que l'application a rendu. */
export function jouerLeCas(cas: CasDOpPosee): { porteur: Combatant; sortie: Applique } {
  const porteur = porteurDeLaMatrice(cas.porteur);
  const sortie = applyOps(porteur, cas.ops, {
    rng: desEnSuite([1], { boucle: true }), idNeuf: () => 'neuf', auteurId: null, label: 'Sort de test', source: SOURCE, now: 0, ...cas.ctx,
  });
  return { porteur, sortie };
}

const unique = (op: OpAppliquee, duree?: DureeDuFait): EffetAttendu[] => [{ op, ...(duree ? { duree } : {}) }];
const PENDANT_3_ROUNDS = { defaultDurationRounds: 3 } as const;

export const MATRICE_DES_OPS_POSEES: readonly CasDOpPosee[] = [
  { nom: 'charMod', ops: [{ op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 }], attendus: () => unique({ op: 'charMod', characteristic: 'agilite', mod: -10 }, { rounds: 2 }) },
  { nom: 'grantPsychTrait', ops: [{ op: 'grantPsychTrait', psychType: { id: 'animosite' }, cible: { id: 'tout' }, durationHours: 2 }], attendus: () => unique({ op: 'grantPsychTrait', psychType: { id: 'animosite' }, cible: { id: 'tout' } }, { minutes: 120 }) },
  { nom: 'removePsychTrait', porteur: { psychTraits: [{ type: 'animosite', cible: cibleDeRef({ id: 'tout' }) }] }, ops: [{ op: 'removePsychTrait', psychType: { id: 'animosite' } }], attendus: () => unique({ op: 'removePsychTrait', psychType: { id: 'animosite' } }) },
  { nom: 'ap', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'ap', amount: -1 }], attendus: () => unique({ op: 'ap', amount: -1 }, { rounds: 3 }) },
  { nom: 'ap à la Localisation touchée', ctx: { ...PENDANT_3_ROUNDS, location: 'brasG' }, ops: [{ op: 'ap', amount: { bonusOf: 'force-mentale' }, atHitLocation: true }], attendus: () => unique({ op: 'ap', amount: 4, loc: 'brasG' }, { rounds: 3 }) },
  { nom: 'corruptionExposure (abri)', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'corruptionExposure', easeSteps: 2 }], attendus: () => unique({ op: 'corruptionExposure', easeSteps: 2 }, { rounds: 3 }) },
  { nom: 'castPenalty', ops: [{ op: 'castPenalty', mod: -10, rounds: 4 }], attendus: () => unique({ op: 'castPenalty', mod: -10 }, { rounds: 4 }) },
  { nom: 'statusMod', ops: [{ op: 'statusMod', amount: -1 }], attendus: () => unique({ op: 'statusMod', amount: -1 }) },
  { nom: 'grantReverseToken', ops: [{ op: 'grantReverseToken', skill: { id: 'calme' }, contexte: 'psych' }], attendus: () => unique({ op: 'grantReverseToken', skill: { id: 'calme' }, contexte: 'psych' }) },
  { nom: 'grantTrait', ops: [{ op: 'grantTrait', trait: { id: 'peur', value: 1 }, durationRounds: 7 }], attendus: () => unique({ op: 'grantTrait', trait: { id: 'peur', value: 1 } }, { rounds: 7 }) },
  {
    nom: 'removeTrait', ops: [{ op: 'grantTrait', trait: { id: 'peur', value: 1 } }, { op: 'removeTrait', trait: { id: 'peur' } }],
    attendus: () => [{ op: { op: 'grantTrait', trait: { id: 'peur', value: 1 } } }, { op: { op: 'grantTrait', trait: { id: 'peur', value: 1 } }, valeur: -1 }],
  },
  {
    nom: 'removeTrait de deux octrois de la source', ops: [{ op: 'grantTrait', trait: { id: 'peur', value: 1 } }, { op: 'grantTrait', trait: { id: 'peur', value: 2 } }, { op: 'removeTrait', trait: { id: 'peur' } }],
    attendus: () => [
      { op: { op: 'grantTrait', trait: { id: 'peur', value: 1 } } }, { op: { op: 'grantTrait', trait: { id: 'peur', value: 2 } } },
      { op: { op: 'grantTrait', trait: { id: 'peur', value: 1 } }, valeur: -1 }, { op: { op: 'grantTrait', trait: { id: 'peur', value: 2 } }, valeur: -1 },
    ],
  },
  {
    nom: 'removeTrait sous un Trait natif', porteur: { traits: [{ id: 'peur', value: 2 }] }, ops: [{ op: 'grantTrait', trait: { id: 'peur', value: 1 } }, { op: 'removeTrait', trait: { id: 'peur' } }],
    attendus: () => [{ op: { op: 'grantTrait', trait: { id: 'peur', value: 1 } } }, { op: { op: 'grantTrait', trait: { id: 'peur', value: 1 } }, valeur: -1 }],
  },
  { nom: 'preventInfection', porteur: { tookCriticalThisFight: true }, ops: [{ op: 'preventInfection' }], attendus: () => unique({ op: 'preventInfection' }) },
  { nom: 'grantTalent acquis', ops: [{ op: 'grantTalent', talent: { id: 'sorcier' } }], attendus: () => unique({ op: 'grantTalent', talent: { id: 'sorcier' } }) },
  { nom: 'grantTalent temporaire', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'grantTalent', talent: { id: 'sorcier' } }], attendus: () => unique({ op: 'grantTalent', talent: { id: 'sorcier' } }, { rounds: 3 }) },
  { nom: 'suppressTalents', ops: [{ op: 'suppressTalents', talents: [{ id: 'beni' }, { id: 'invocation' }], durationDays: 3 }], attendus: () => unique({ op: 'suppressTalents', talents: [{ id: 'beni' }, { id: 'invocation' }] }, { minutes: 3 * 24 * 60 }) },
  { nom: 'prayerForAction', ops: [{ op: 'prayerForAction', durationRounds: 5 }], attendus: () => unique({ op: 'prayerForAction' }, { rounds: 5 }) },
  { nom: 'forbidFlee', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'forbidFlee' }], attendus: () => unique({ op: 'forbidFlee' }, { rounds: 3 }) },
  { nom: 'ignoreStatePenalties', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'ignoreStatePenalties', count: 1 }], attendus: () => unique({ op: 'ignoreStatePenalties', count: 1 }, { rounds: 3 }) },
  { nom: 'freeReroll', ops: [{ op: 'freeReroll', competences: ['calme'], pourLaProchaineAventure: true }], attendus: () => unique({ op: 'freeReroll', competences: ['calme'], pourLaProchaineAventure: true }) },
  { nom: 'critTwice', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'critTwice' }], attendus: () => unique({ op: 'critTwice' }, { rounds: 3 }) },
  { nom: 'suppressPsych', ctx: PENDANT_3_ROUNDS, porteur: { psychTraits: [{ type: 'animosite', cible: cibleDeRef({ id: 'tout' }) }] }, ops: [{ op: 'suppressPsych' }], attendus: () => unique({ op: 'suppressPsych' }, { rounds: 3 }) },
  { nom: 'suffocate', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'suffocate' }], attendus: () => unique({ op: 'suffocate' }, { rounds: 3 }) },
  { nom: 'noHunger', ops: [{ op: 'noHunger' }], attendus: () => unique({ op: 'noHunger' }) },
  { nom: 'testMod', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'testMod', amount: -10, characteristic: 'agilite' }], attendus: () => unique({ op: 'testMod', amount: -10, characteristic: 'agilite' }, { rounds: 3 }) },
  { nom: 'attrMod', ops: [{ op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'force-mentale' } }], attendus: () => unique({ op: 'attrMod', attr: 'wounds', mod: 4 }) },
  { nom: 'diseaseTestMod', ops: [{ op: 'diseaseTestMod', amount: 30 }], attendus: () => unique({ op: 'diseaseTestMod', amount: 30 }) },
  { nom: 'diseaseTestMod ciblé', ops: [{ op: 'diseaseTestMod', amount: -10, diseases: ['peste-noire'] }], attendus: () => unique({ op: 'diseaseTestMod', amount: -10, diseases: ['peste-noire'] }) },
  { nom: 'suppressSymptom', ctx: { defaultUntilTime: 90 }, ops: [{ op: 'suppressSymptom', symptom: { id: 'bubons' } }], attendus: () => unique({ op: 'suppressSymptom', symptom: { id: 'bubons' } }, { minutes: 90 }) },
  { nom: 'testDAgir', ops: [{ op: 'testDAgir', characteristic: 'force-mentale' }], attendus: () => unique({ op: 'testDAgir', characteristic: 'force-mentale' }) },
  { nom: 'noBreath', ops: [{ op: 'noBreath' }], attendus: () => unique({ op: 'noBreath' }) },
  { nom: 'weatherWard', ops: [{ op: 'weatherWard' }], attendus: () => unique({ op: 'weatherWard' }) },
  { nom: 'deathWard', ops: [{ op: 'deathWard' }], attendus: () => unique({ op: 'deathWard' }) },
  { nom: 'charDamage', ops: [{ op: 'charDamage', amount: { bonusOf: 'force-mentale' }, characteristic: 'endurance' }], attendus: () => unique({ op: 'charDamage', amount: 4, characteristic: 'endurance' }) },
  { nom: 'grantNaturalWeapon', ops: [{ op: 'grantNaturalWeapon', label: 'Griffes', damage: { bonusOf: 'force-mentale' } }], attendus: () => unique({ op: 'grantNaturalWeapon', label: 'Griffes', damage: 4 }) },
  { nom: 'castWard', ctx: { sl: 4 }, ops: [{ op: 'castWard', radius: 4, mod: -20, perSL: { every: 2, radiusFormula: 1 } }], attendus: () => unique({ op: 'castWard', radius: 6, mod: -20 }) },
  { nom: 'attackWardFM', ops: [{ op: 'attackWardFM' }], attendus: () => unique({ op: 'attackWardFM' }) },
  {
    nom: 'transform', ops: [{ op: 'transform', tag: 'forme-de-test', ops: [{ op: 'moveMod', mod: 1 }] }],
    attendus: () => [{ op: { op: 'moveMod', mod: 1 } }, { op: { op: 'transform', tag: 'forme-de-test', ops: [] } }],
  },
  {
    nom: 'endTransform', ops: [{ op: 'transform', tag: 'forme-de-test', ops: [{ op: 'moveMod', mod: 1 }] }, { op: 'endTransform', tag: 'forme-de-test' }],
    attendus: () => [{ op: { op: 'moveMod', mod: 1 } }, { op: { op: 'transform', tag: 'forme-de-test', ops: [] } }, { op: { op: 'endTransform', tag: 'forme-de-test' } }],
  },
  { nom: 'skillMod', ops: [{ op: 'skillMod', skill: { id: 'calme' }, mod: 20 }], attendus: () => unique({ op: 'skillMod', skill: { id: 'calme' }, mod: 20 }) },
  {
    nom: 'deitySkillMod', porteur: { talents: [{ talentId: 'beni', spec: 'ulric', times: 1 }] }, ops: [{ op: 'deitySkillMod', pick: 'all', mod: -10, durationHours: 1 }],
    attendus: (c) => deitySkills(c).map((id) => ({ op: { op: 'skillMod', skill: { id }, mod: -10 }, duree: { minutes: 60 } })),
  },
  { nom: 'skillDRBonus (Compétence)', ops: [{ op: 'skillDRBonus', skill: { id: 'calme' }, bonus: -1 }], attendus: () => unique({ op: 'skillDRBonus', skill: { id: 'calme' }, bonus: -1 }) },
  { nom: 'skillDRBonus (type de Test)', ops: [{ op: 'skillDRBonus', testType: { id: 'progression' }, bonus: { bonusOf: 'force-mentale' } }], attendus: () => unique({ op: 'skillDRBonus', testType: { id: 'progression' }, bonus: 4 }) },
  { nom: 'crewTestMod', ops: [{ op: 'crewTestMod', mod: 10 }], attendus: () => unique({ op: 'crewTestMod', mod: 10 }) },
  { nom: 'light', ctx: { defaultUntilTime: 10 }, ops: [{ op: 'light', radiusM: 10 }], attendus: () => unique({ op: 'light', radiusM: 10 }, { minutes: 10 }) },
  { nom: 'moveScale', ops: [{ op: 'moveScale', num: 1, den: 2, durationRounds: 2 }], attendus: () => unique({ op: 'moveScale', num: 1, den: 2 }, { rounds: 2 }) },
  { nom: 'moveMod', ctx: { sl: 2 }, ops: [{ op: 'moveMod', mod: -1, perSL: { every: 1, amount: -1 } }], attendus: () => unique({ op: 'moveMod', mod: -3 }) },
  { nom: 'maxWeaponHands', ops: [{ op: 'maxWeaponHands', hands: 1 }], attendus: () => unique({ op: 'maxWeaponHands', hands: 1 }) },
  { nom: 'handGate', ctx: { location: 'brasD' }, ops: [{ op: 'handGate' }], attendus: () => unique({ op: 'handGate' }) },
  { nom: 'senseLoss', ops: [{ op: 'senseLoss', sense: 'vue' }], attendus: () => unique({ op: 'senseLoss', sense: 'vue' }) },
  { nom: 'loseTurn', ops: [{ op: 'loseTurn', what: 'action' }], attendus: () => unique({ op: 'loseTurn', what: 'action' }) },
  { nom: 'incomingAttackMod', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'incomingAttackMod', mode: 'melee', amount: -10 }], attendus: () => unique({ op: 'incomingAttackMod', mode: 'melee', amount: -10 }, { rounds: 3 }) },
  {
    nom: 'aura', ops: [{ op: 'aura', rangeChar: 'force-mentale', affects: 'ennemis', passive: [{ op: 'testMod', amount: -10 }] }],
    attendus: () => unique({ op: 'aura', rangeChar: 'force-mentale', affects: 'ennemis', passive: [{ op: 'testMod', amount: -10 }] }),
  },
  { nom: 'charDRBonus', ops: [{ op: 'charDRBonus', characteristic: 'force-mentale', bonus: { bonusOf: 'force-mentale' }, durationRounds: 2 }], attendus: () => unique({ op: 'charDRBonus', characteristic: 'force-mentale', bonus: 4 }, { rounds: 2 }) },
  { nom: 'chanceInterdite', ops: [{ op: 'chanceInterdite', characteristic: 'force-mentale', pourLaProchaineAventure: true }], attendus: () => unique({ op: 'chanceInterdite', characteristic: 'force-mentale', pourLaProchaineAventure: true }) },
  {
    nom: 'effetDurable puis sa levée', ops: [{ op: 'effetDurable', effet: 'accuse-de-sorcellerie' }, { op: 'leverLEffetDurable', effet: 'accuse-de-sorcellerie' }],
    attendus: () => [{ op: { op: 'effetDurable', effet: 'accuse-de-sorcellerie' } }, { op: { op: 'effetDurable', effet: 'accuse-de-sorcellerie' }, valeur: -1 }],
  },
  { nom: 'maladresseIgnoree', ops: [{ op: 'maladresseIgnoree' }], attendus: () => unique({ op: 'maladresseIgnoree' }) },
  { nom: 'expertTrouve', ops: [{ op: 'expertTrouve' }], attendus: () => unique({ op: 'expertTrouve' }) },
];
