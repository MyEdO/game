/**
 * LA MATRICE DES OPS POSÉES (#4574) : pour chaque op qu'`applyOps` pose sur sa cible, une op littérale, son contexte et
 * les faits `effet` qu'elle doit rendre — l'op APPLIQUÉE (formules résolues, sans durée ni échelle de DR) et la durée de
 * la pose. Partagée par le contrat du moteur (`fait-d-effet.test.ts`) et celui de la rédaction de l'hôte
 * (`src/hote/effet-nomme-a-l-ecran.hors-store.test.ts`).
 */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { deitySkills, priestCult } from './canauxDeMagie';
import { cibleDeRef } from './psych/ciblage';
import type { Applique, DureeDuFait, ObjetTenu, OpAppliquee } from './faits';
import type { Designe } from './journal';
import { objetTenu } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import type { TriggeredEffect } from './flowCore';
import type { Combatant, ItemInstance } from './types';
import { dataLabel } from '../data/schemas/dataLabel';
import { issueDeMarge } from './issueDeTest';
import { opsAuxDes } from './opsAuxDes.testkit';
import { idDeMaladie } from './maladie.testkit';

/** Un fait `effet` attendu : son op appliquée, son sens, sa durée, l'arme qu'elle vise et celui envers qui elle tient. */
interface EffetAttendu { op: OpAppliquee; valeur?: -1; duree?: DureeDuFait; arme?: ObjetTenu; envers?: Designe }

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
  combattantDeTest({ id: 'cobaye', label: 'Aldric', camp: 'groupe', ...over, characteristics: { 'force-mentale': 40, ...over.characteristics } });

/** Joue le cas `cas` sur un porteur neuf : le porteur après la pose, et ce que l'application a rendu. */
export function jouerLeCas(cas: CasDOpPosee): { porteur: Combatant; sortie: Applique } {
  const porteur = porteurDeLaMatrice(structuredClone(cas.porteur));
  const sortie = opsAuxDes(porteur, cas.ops, {
    idNeuf: () => 'neuf', auteurId: null, label: 'Sort de test', source: SOURCE, now: 0, ...cas.ctx,
  }, desEnSuite([1], { boucle: true }));
  return { porteur, sortie };
}

const unique = (op: OpAppliquee, duree?: DureeDuFait, arme?: ObjetTenu): EffetAttendu[] => [{ op, ...(duree ? { duree } : {}), ...(arme ? { arme } : {}) }];
const PENDANT_3_ROUNDS = { defaultDurationRounds: 3 } as const;
const PRETRESSE_BENIE = combattantDeTest({ id: 'pretre', label: 'Mère Ilse', camp: 'groupe', talents: [{ talentId: 'beni', spec: 'ulric', times: 1 }] });
const GARDE: GameOp = { op: 'gardeDesCommandements', flow: { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'accessible' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } } };

/** L'épée que le porteur de la matrice tient en main, dans son set actif. */
const EPEE: ItemInstance = { uid: 'epee-de-la-matrice', label: 'Épée de la matrice', kind: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [], enc: 1, equipped: true };
const ARME = { items: [EPEE], loadouts: [{ id: 'set', main: EPEE.uid }], activeLoadoutId: 'set', weapons: [weaponFromItem(EPEE)] } satisfies SurchargeDeCombattant;
const EN_FLAMMES_A_LA_TOUCHE: TriggeredEffect[] = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } } }];
/** La forme d'arme que le lanceur choisit pour l'arme qu'il invoque, et son modèle. */
const FORME = { weapon: 'rapiere-de-la-matrice', group: 'escrime' } as const;
const ARME_DE_LA_MATRICE = 'Arme de la matrice';
const RAPIERE_DE_LA_MATRICE = 'Rapière de la matrice';
/** Le nom de l'arme invoquée sous la forme choisie, composé par `specDArmeInvoquee`. */
const ARME_EN_RAPIERE = `${ARME_DE_LA_MATRICE} (${RAPIERE_DE_LA_MATRICE})`;
const RAPIERE = { id: FORME.weapon, label: RAPIERE_DE_LA_MATRICE, reach: 'Longue', hands: 1 } as never;
/** Le lanceur que la matrice tient à part de la cible. */
export const LANCEUR_DE_LA_MATRICE = combattantDeTest({ id: 'pretre', label: 'Mère Ilse', camp: 'groupe' });
/** La Zone d'Effet d'un Sort de garde. LDB 47 l.28 */
const ZONE = { sourceSpell: { zde: { diametreM: 8, rayonM: 4 } } as never } as const;

export const MATRICE_DES_OPS_POSEES: readonly CasDOpPosee[] = [
  { nom: 'charMod', ops: [{ op: 'charMod', characteristic: 'agilite', mod: -10, durationRounds: 2 }], attendus: () => unique({ op: 'charMod', characteristic: 'agilite', mod: -10 }, { rounds: 2 }) },
  { nom: 'grantPsychTrait', ops: [{ op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { id: 'tout' }, durationHours: 2 }], attendus: () => unique({ op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { id: 'tout' } }, { minutes: 120 }) },
  { nom: 'removePsychTrait', porteur: { psychTraits: [{ type: 'animosite', cible: cibleDeRef({ id: 'tout' }) }] }, ops: [{ op: 'removePsychTrait', psychType: { id: 'animosite' } }], attendus: () => unique({ op: 'removePsychTrait', psychType: { id: 'animosite' } }) },
  { nom: 'ap', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'ap', amount: -1 }], attendus: () => unique({ op: 'ap', amount: -1 }, { rounds: 3 }) },
  { nom: 'ap à une Localisation', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'ap', amount: { bonusOf: 'force-mentale' }, localisation: 'brasG' }], attendus: () => unique({ op: 'ap', amount: 4, localisation: 'brasG' }, { rounds: 3 }) },
  { nom: 'corruptionExposure (abri)', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'corruptionExposure', easeSteps: 2 }], attendus: () => unique({ op: 'corruptionExposure', easeSteps: 2 }, { rounds: 3 }) },
  { nom: 'castPenalty', ops: [{ op: 'castPenalty', mod: -10, rounds: 4 }], attendus: () => unique({ op: 'castPenalty', mod: -10 }, { rounds: 4 }) },
  { nom: 'statusMod', ops: [{ op: 'statusMod', amount: -1 }], attendus: () => unique({ op: 'statusMod', amount: -1 }) },
  { nom: 'dette', ops: [{ op: 'dette', montant: 30 }], attendus: () => unique({ op: 'dette', montant: 30 }) },
  { nom: 'identiteDEmprunt', ops: [{ op: 'identiteDEmprunt', statut: { tier: 'or', standing: 1 } } as never], attendus: () => unique({ op: 'identiteDEmprunt', statut: { tier: 'or', standing: 1 } } as never) },
  { nom: 'grantReverseToken', ops: [{ op: 'grantReverseToken', skill: { id: 'calme' }, contexte: 'psych' }], attendus: () => unique({ op: 'grantReverseToken', skill: { id: 'calme' }, contexte: 'psych' }) },
  { nom: 'indiceMod', porteur: { traits: [{ id: 'demoniaque', value: 8 }] }, ops: [{ op: 'indiceMod', trait: { id: 'demoniaque' }, amount: { dice: { n: 1, sides: 10 } }, max: 10, durationRounds: 1 }], attendus: () => unique({ op: 'indiceMod', trait: { id: 'demoniaque' }, amount: 1, max: 10 }, { rounds: 1 }) },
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
  { nom: 'grantTalent renforçant le Talent possédé', ops: [{ op: 'grantTalent', talent: { id: 'sorcier' }, enPlus: 2 }], attendus: () => unique({ op: 'grantTalent', talent: { id: 'sorcier' }, enPlus: 2 }) },
  { nom: 'suppressTalents', ops: [{ op: 'suppressTalents', talents: [{ id: 'beni' }, { id: 'invocation' }], durationDays: 3 }], attendus: () => unique({ op: 'suppressTalents', talents: [{ id: 'beni' }, { id: 'invocation' }] }, { minutes: 3 * 24 * 60 }) },
  { nom: 'suppressTalents à lever par Pénitence', ops: [{ op: 'suppressTalents', talents: [{ id: 'beni' }], penitences: 2 }], attendus: () => unique({ op: 'suppressTalents', talents: [{ id: 'beni' }] }, { penitences: 2 }) },
  { nom: 'suppressTalents sans échéance', ops: [{ op: 'suppressTalents', talents: [{ id: 'beni' }], sansEcheance: true }], attendus: () => unique({ op: 'suppressTalents', talents: [{ id: 'beni' }] }) },
  { nom: 'augmentationsPerdues', ops: [{ op: 'augmentationsPerdues', skill: { id: 'priere' } }], attendus: () => unique({ op: 'augmentationsPerdues', skill: { id: 'priere' } }) },
  { nom: 'oublierLesCauchemars', porteur: { nightmares: true }, ops: [{ op: 'oublierLesCauchemars' }], attendus: () => unique({ op: 'oublierLesCauchemars' }) },
  {
    nom: 'penitenceAchevee', ops: [{ op: 'suppressTalents', talents: [{ id: 'beni' }], penitences: 2 }, { op: 'penitenceAchevee' }],
    attendus: () => [{ op: { op: 'suppressTalents', talents: [{ id: 'beni' }] }, duree: { penitences: 2 } }, { op: { op: 'penitenceAchevee' } }],
  },
  { nom: 'prayerForAction', ops: [{ op: 'prayerForAction', durationRounds: 5 }], attendus: () => unique({ op: 'prayerForAction' }, { rounds: 5 }) },
  { nom: 'forbidFlee', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'forbidFlee' }], attendus: () => unique({ op: 'forbidFlee' }, { rounds: 3 }) },
  { nom: 'frappeEnDernier', porteur: { conditions: [{ id: 'extenue', value: 1 }] }, ops: [{ op: 'frappeEnDernier', tantQue: { id: 'extenue' }, drAdverse: 1 }], attendus: () => unique({ op: 'frappeEnDernier', tantQue: { id: 'extenue' }, drAdverse: 1 }) },
  { nom: 'ignoreStatePenalties', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'ignoreStatePenalties', count: 1 }], attendus: () => unique({ op: 'ignoreStatePenalties', count: 1 }, { rounds: 3 }) },
  { nom: 'freeReroll', ops: [{ op: 'freeReroll', skills: ['calme'], pourLaProchaineAventure: 'pendant' }], attendus: () => unique({ op: 'freeReroll', skills: ['calme'], pourLaProchaineAventure: 'pendant' }) },
  { nom: 'freeReroll par Round', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'freeReroll', attaque: true, cadence: 'round' }], attendus: () => unique({ op: 'freeReroll', attaque: true, cadence: 'round' }, { rounds: 3 }) },
  { nom: 'freeReroll trompeuse, qui se tait', ops: [{ op: 'freeReroll', trompeuse: true }], attendus: () => unique({ op: 'freeReroll' }) },
  { nom: 'critTwice', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'critTwice' }], attendus: () => unique({ op: 'critTwice' }, { rounds: 3 }) },
  { nom: 'suppressPsych', ctx: PENDANT_3_ROUNDS, porteur: { psychTraits: [{ type: 'animosite', cible: cibleDeRef({ id: 'tout' }) }] }, ops: [{ op: 'suppressPsych' }], attendus: () => unique({ op: 'suppressPsych' }, { rounds: 3 }) },
  { nom: 'suffocate', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'suffocate' }], attendus: () => unique({ op: 'suffocate' }, { rounds: 3 }) },
  { nom: 'noHunger', ops: [{ op: 'noHunger' }], attendus: () => unique({ op: 'noHunger' }) },
  { nom: 'testMod', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'testMod', amount: -10, characteristic: 'agilite' }], attendus: () => unique({ op: 'testMod', amount: -10, characteristic: 'agilite' }, { rounds: 3 }) },
  { nom: 'attrMod', ops: [{ op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'force-mentale' } }], attendus: () => unique({ op: 'attrMod', attr: 'wounds', mod: 4 }) },
  { nom: 'diseaseTestMod', ops: [{ op: 'diseaseTestMod', amount: 30 }], attendus: () => unique({ op: 'diseaseTestMod', amount: 30 }) },
  { nom: 'diseaseTestMod ciblé', ops: [{ op: 'diseaseTestMod', amount: -10, diseases: [idDeMaladie('grande-peste-de-test')] }], attendus: () => unique({ op: 'diseaseTestMod', amount: -10, diseases: [idDeMaladie('grande-peste-de-test')] }) },
  { nom: 'diseaseTestMod d’une source nommée', ops: [{ op: 'diseaseTestMod', amount: 20, transmise: { groupe: { id: 'mort-vivant' } } }], attendus: () => unique({ op: 'diseaseTestMod', amount: 20, transmise: { groupe: { id: 'mort-vivant' } } }) },
  { nom: 'testMod contre une menace', ops: [{ op: 'testMod', amount: 10, menace: 'magie' }], attendus: () => unique({ op: 'testMod', amount: 10, menace: 'magie' }) },
  { nom: 'guerisonDuJour', ops: [{ op: 'guerisonDuJour', difficulty: 'tresFacile' }], attendus: () => unique({ op: 'guerisonDuJour', difficulty: 'tresFacile' }) },
  { nom: 'suppressSymptom', ctx: { defaultUntilTime: 90 }, ops: [{ op: 'suppressSymptom', symptom: { id: 'bubons' } }], attendus: () => unique({ op: 'suppressSymptom', symptom: { id: 'bubons' } }, { minutes: 90 }) },
  { nom: 'suspendreLObjet', ctx: { defaultUntilTime: 90 }, ops: [{ op: 'suspendreLObjet', origine: { id: 'epee' } }], attendus: () => unique({ op: 'suspendreLObjet', origine: { id: 'epee' } }, { minutes: 90 }) },
  { nom: 'testDAgir', ops: [{ op: 'testDAgir', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' } }], attendus: () => unique({ op: 'testDAgir', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' } }) },
  { nom: 'sansVoix', ops: [{ op: 'sansVoix', durationRounds: 2 }], attendus: () => unique({ op: 'sansVoix' }, { rounds: 2 }) },
  { nom: 'noBreath', ops: [{ op: 'noBreath' }], attendus: () => unique({ op: 'noBreath' }) },
  { nom: 'weatherWard', ops: [{ op: 'weatherWard' }], attendus: () => unique({ op: 'weatherWard' }) },
  { nom: 'conditionWard', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'conditionWard', etats: ['en-flammes'] }], attendus: () => unique({ op: 'conditionWard', etats: ['en-flammes'] }, { rounds: 3 }) },
  { nom: 'ranimer', porteur: { dead: true, deces: { genre: 'agonie' } }, ops: [{ op: 'ranimer', depuis: { minutes: 1 }, blessures: 2 }], attendus: () => unique({ op: 'ranimer', depuis: { minutes: 1 }, blessures: 2 }) },
  { nom: 'assiseFerme', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'assiseFerme' }], attendus: () => unique({ op: 'assiseFerme' }, { rounds: 3 }) },
  { nom: 'sequelleRefusee', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'sequelleRefusee', traumas: ['cicatrice-spectaculaire'] }], attendus: () => unique({ op: 'sequelleRefusee', traumas: ['cicatrice-spectaculaire'] }, { rounds: 3 }) },
  { nom: 'caracteristiqueNulle', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'caracteristiqueNulle', characteristic: 'dexterite' }], attendus: () => unique({ op: 'caracteristiqueNulle', characteristic: 'dexterite' }, { rounds: 3 }) },
  { nom: 'coupsDetournes', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'coupsDetournes', de: 'corps', vers: 'tete' }], attendus: () => unique({ op: 'coupsDetournes', de: 'corps', vers: 'tete' }, { rounds: 3 }) },
  { nom: 'localisationAbsente', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'localisationAbsente', localisations: ['tete'] }], attendus: () => unique({ op: 'localisationAbsente', localisations: ['tete'] }, { rounds: 3 }) },
  { nom: 'bonusMod', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'bonusMod', characteristic: 'force', amount: 1 }], attendus: () => unique({ op: 'bonusMod', characteristic: 'force', amount: 1 }, { rounds: 3 }) },
  { nom: 'deathWard', ops: [{ op: 'deathWard' }], attendus: () => unique({ op: 'deathWard' }) },
  { nom: 'localisationVisee', ctx: { ...PENDANT_3_ROUNDS, victime: { id: 'v' } as never }, ops: [{ op: 'localisationVisee', cibleDuSort: true }], attendus: () => unique({ op: 'localisationVisee', cibleDuSort: 'v' }, { rounds: 3 }) },
  { nom: 'relanceTenue', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'relanceTenue', jets: ['defense'] }], attendus: () => unique({ op: 'relanceTenue', jets: ['defense'] }, { rounds: 3 }) },
  { nom: 'fouleComptee', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'fouleComptee', isole: true }], attendus: () => unique({ op: 'fouleComptee', isole: true }, { rounds: 3 }) },
  { nom: 'drDeFocalisationDouble', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'drDeFocalisationDouble', domains: ['dhar'] }], attendus: () => unique({ op: 'drDeFocalisationDouble', domains: ['dhar'] }, { rounds: 3 }) },
  { nom: 'partagerLesTraitsPsy', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'partagerLesTraitsPsy' }], attendus: () => unique({ op: 'partagerLesTraitsPsy' }, { rounds: 3 }) },
  { nom: 'perdreUnAcquis', porteur: { talents: [{ talentId: 'beni', times: 1 }] }, ops: [{ op: 'perdreUnAcquis', parmi: ['talent'], talent: { id: 'beni' } }], attendus: () => unique({ op: 'perdreUnAcquis', parmi: ['talent'], talent: { id: 'beni' } }) },
  { nom: 'copierCaracteristique', ops: [{ op: 'copierCaracteristique', characteristics: ['force-mentale'] }], attendus: () => unique({ op: 'copierCaracteristique', characteristics: ['force-mentale'] }) },
  { nom: 'charDamage', ops: [{ op: 'charDamage', amount: { bonusOf: 'force-mentale' }, characteristic: 'endurance' }], attendus: () => unique({ op: 'charDamage', amount: 4, characteristic: 'endurance' }) },
  { nom: 'grantNaturalWeapon', ops: [{ op: 'grantNaturalWeapon', label: 'Griffes', damage: { bonusOf: 'force-mentale' } }], attendus: () => unique({ op: 'grantNaturalWeapon', label: 'Griffes', damage: 4 }) },
  { nom: 'castWard', ctx: { issue: issueDeMarge(4) }, ops: [{ op: 'castWard', radiusM: 4, mod: -20, parDR: { every: 2, formule: 1 } }], attendus: () => unique({ op: 'castWard', radiusM: 6, mod: -20 }) },
  { nom: 'ignorerLesRegles', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'ignorerLesRegles', regles: ['espace-clos'] }], attendus: () => unique({ op: 'ignorerLesRegles', regles: ['espace-clos'] }, { rounds: 3 }) },
  { nom: 'taireLesMaux', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'taireLesMaux', maux: ['mutations'] }], attendus: () => unique({ op: 'taireLesMaux', maux: ['mutations'] }, { rounds: 3 }) },
  { nom: 'coupsMenages', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'coupsMenages', groupes: ['mort-vivant'] }], attendus: () => unique({ op: 'coupsMenages', groupes: ['mort-vivant'] }, { rounds: 3 }) },
  { nom: 'inattaquable', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'inattaquable', groupes: ['mort-vivant'] }], attendus: () => unique({ op: 'inattaquable', groupes: ['mort-vivant'] }, { rounds: 3 }) },
  { nom: 'attackWardFM', ops: [{ op: 'attackWardFM', difficulty: 'accessible' }], attendus: () => unique({ op: 'attackWardFM', difficulty: 'accessible' }) },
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
    attendus: (c) => deitySkills(priestCult(c)).map((id) => ({ op: { op: 'skillMod', skill: { id }, mod: -10 }, duree: { minutes: 60 } })),
  },
  { nom: 'skillDRBonus (Compétence)', ops: [{ op: 'skillDRBonus', skill: { id: 'calme' }, bonus: -1 }], attendus: () => unique({ op: 'skillDRBonus', skill: { id: 'calme' }, bonus: -1 }) },
  { nom: 'skillDRBonus à durée propre', ops: [{ op: 'skillDRBonus', skill: { id: 'calme' }, bonus: -1, durationHours: 2 }], attendus: () => unique({ op: 'skillDRBonus', skill: { id: 'calme' }, bonus: -1 }, { minutes: 120 }) },
  { nom: 'skillDRBonus (type de Test)', ops: [{ op: 'skillDRBonus', crewTestType: { id: 'progression' }, bonus: { bonusOf: 'force-mentale' } }], attendus: () => unique({ op: 'skillDRBonus', crewTestType: { id: 'progression' }, bonus: 4 }) },
  { nom: 'crewTestMod', ops: [{ op: 'crewTestMod', mod: 10 }], attendus: () => unique({ op: 'crewTestMod', mod: 10 }) },
  { nom: 'light', ctx: { defaultUntilTime: 10 }, ops: [{ op: 'light', radiusM: 10 }], attendus: () => unique({ op: 'light', radiusM: 10 }, { minutes: 10 }) },
  { nom: 'moveScale', ops: [{ op: 'moveScale', num: 1, den: 2, durationRounds: 2 }], attendus: () => unique({ op: 'moveScale', num: 1, den: 2 }, { rounds: 2 }) },
  { nom: 'moveMod', ctx: { issue: issueDeMarge(2) }, ops: [{ op: 'moveMod', mod: -1, parDR: { every: 1, amount: -1 } }], attendus: () => unique({ op: 'moveMod', mod: -3 }) },
  { nom: 'maxWeaponHands', ops: [{ op: 'maxWeaponHands', hands: 1 }], attendus: () => unique({ op: 'maxWeaponHands', hands: 1 }) },
  { nom: 'handGate', ctx: { location: 'brasD' }, ops: [{ op: 'handGate', tantQue: { id: 'hemorragique' } }], attendus: () => unique({ op: 'handGate', tantQue: { id: 'hemorragique' } }) },
  { nom: 'senseLoss', ops: [{ op: 'senseLoss', sense: 'vue' }], attendus: () => unique({ op: 'senseLoss', sense: 'vue' }) },
  { nom: 'loseTurn', ops: [{ op: 'loseTurn', what: 'action' }], attendus: () => unique({ op: 'loseTurn', what: 'action' }) },
  { nom: 'loseTurn (ce Round)', ops: [{ op: 'loseTurn', ceRound: true }], attendus: () => unique({ op: 'loseTurn', ceRound: true }) },
  { nom: 'premierEvite', ctx: { now: 600 }, ops: [{ op: 'premierEvite', quoi: 'blessureCritique', periode: 'jour' }], attendus: () => unique({ op: 'premierEvite', quoi: 'blessureCritique', periode: 'jour' }, { minutes: 840 }) },
  { nom: 'premierEvite sous une durée', ctx: { now: 600, defaultUntilTime: 900 }, ops: [{ op: 'premierEvite', quoi: 'testDePsy', psychType: { id: 'peur' }, periode: 'jour' }], attendus: () => unique({ op: 'premierEvite', quoi: 'testDePsy', psychType: { id: 'peur' }, periode: 'jour' }, { minutes: 300 }) },
  { nom: 'issueDuTest', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'issueDuTest', plancher: 0 }], attendus: () => unique({ op: 'issueDuTest', plancher: 0 }, { rounds: 3 }) },
  { nom: 'offTerrainMod', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'offTerrainMod', terrain: { id: 'eau' } }], attendus: () => unique({ op: 'offTerrainMod', terrain: { id: 'eau' } }, { rounds: 3 }) },
  { nom: 'deuxJets', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'deuxJets', contexte: 'incantation' }], attendus: () => unique({ op: 'deuxJets', contexte: 'incantation' }, { rounds: 3 }) },
  { nom: 'severiteSubie', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'severiteSubie', amount: 20 }], attendus: () => unique({ op: 'severiteSubie', amount: 20 }, { rounds: 3 }) },
  { nom: 'gainMultiplie', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'gainMultiplie', etat: { id: 'extenue' }, facteur: 2 }], attendus: () => unique({ op: 'gainMultiplie', etat: { id: 'extenue' }, facteur: 2 }, { rounds: 3 }) },
  { nom: 'retraitDiffere', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'retraitDiffere', etat: { id: 'surpris' } }], attendus: () => unique({ op: 'retraitDiffere', etat: { id: 'surpris' } }, { rounds: 3 }) },
  { nom: 'psychDevient', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'psychDevient', de: { id: 'prejuge' }, vers: { id: 'haine' } }], attendus: () => unique({ op: 'psychDevient', de: { id: 'prejuge' }, vers: { id: 'haine' } }, { rounds: 3 }) },
  { nom: 'jaugeSurete', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'jaugeSurete', jauge: { id: 'points-de-vapeur' }, amount: -1 }], attendus: () => unique({ op: 'jaugeSurete', jauge: { id: 'points-de-vapeur' }, amount: -1 }, { rounds: 3 }) },
  { nom: 'reserveDeChance', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'reserveDeChance', partage: 'commune' }], attendus: () => unique({ op: 'reserveDeChance', partage: 'commune' }, { rounds: 3 }) },
  { nom: 'gainMultiplie du soin', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'gainMultiplie', soin: true, facteur: 2 }], attendus: () => unique({ op: 'gainMultiplie', soin: true, facteur: 2 }, { rounds: 3 }) },
  { nom: 'gainMultiplie des Blessures d’un État', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'gainMultiplie', blessuresDe: { id: 'en-flammes' }, facteur: 2 }], attendus: () => unique({ op: 'gainMultiplie', blessuresDe: { id: 'en-flammes' }, facteur: 2 }, { rounds: 3 }) },
  { nom: 'fuiteSansRiposte', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'fuiteSansRiposte' }], attendus: () => unique({ op: 'fuiteSansRiposte' }, { rounds: 3 }) },
  { nom: 'disponibiliteAuTroc', ctx: { defaultUntilTime: 60 }, ops: [{ op: 'disponibiliteAuTroc', crans: 1 }], attendus: () => unique({ op: 'disponibiliteAuTroc', crans: 1 }, { minutes: 60 }) },
  { nom: 'reportDesBlessures', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'reportDesBlessures' }], attendus: () => unique({ op: 'reportDesBlessures' }, { rounds: 3 }) },
  { nom: 'altitude', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'altitude', m: { bonusOf: 'force-mentale' } }], attendus: () => unique({ op: 'altitude', m: 4 }, { rounds: 3 }) },
  { nom: 'visionNocturne', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'visionNocturne', facteur: 2 }], attendus: () => unique({ op: 'visionNocturne', facteur: 2 }, { rounds: 3 }) },
  { nom: 'grantCareerTalent', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'grantCareerTalent', talent: { id: 'destinee' } }], attendus: () => unique({ op: 'grantCareerTalent', talent: { id: 'destinee' } }, { rounds: 3 }) },
  { nom: 'relanceImposee', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'relanceImposee' }], attendus: () => unique({ op: 'relanceImposee' }, { rounds: 3 }) },
  { nom: 'reserveFermee', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'reserveFermee', reserve: 'fortune' }], attendus: () => unique({ op: 'reserveFermee', reserve: 'fortune' }, { rounds: 3 }) },
  { nom: 'restriction', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'restriction', gating: { action: 'none' } }], attendus: () => unique({ op: 'restriction', gating: { action: 'none' } }, { rounds: 3 }) },
  { nom: 'tourImpose', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'tourImpose', geste: 'errer' }], attendus: () => unique({ op: 'tourImpose', geste: 'errer' }, { rounds: 3 }) },
  { nom: 'allegeance', ctx: { ...PENDANT_3_ROUNDS, caster: LANCEUR_DE_LA_MATRICE }, ops: [{ op: 'allegeance', conduite: 'lanceur' }], attendus: () => unique({ op: 'allegeance', conduite: 'lanceur' }, { rounds: 3 }) },
  { nom: 'incomingTestMod', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'incomingTestMod', skills: [{ id: 'pistage' }], amount: -30, environments: ['rural'] }], attendus: () => unique({ op: 'incomingTestMod', skills: [{ id: 'pistage' }], amount: -30, environments: ['rural'] }, { rounds: 3 }) },
  { nom: 'detourneDeLAuteur', ctx: { ...PENDANT_3_ROUNDS, auteurId: 'auteur' }, ops: [{ op: 'detourneDeLAuteur' }], attendus: () => unique({ op: 'detourneDeLAuteur' }, { rounds: 3 }) },
  { nom: 'incomingAttackMod', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'incomingAttackMod', mode: 'melee', amount: -10 }], attendus: () => unique({ op: 'incomingAttackMod', mode: 'melee', amount: -10 }, { rounds: 3 }) },
  {
    nom: 'aura', ops: [{ op: 'aura', rangeChar: 'force-mentale', affects: 'ennemis', passive: [{ op: 'testMod', amount: -10 }] }],
    attendus: () => unique({ op: 'aura', rangeChar: 'force-mentale', affects: 'ennemis', passive: [{ op: 'testMod', amount: -10 }] }),
  },
  { nom: 'inapercu', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'inapercu', forme: 'invisible' }], attendus: () => unique({ op: 'inapercu', forme: 'invisible' }, { rounds: 3 }) },
  { nom: 'immunitePsy', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'immunitePsy', psychTypes: ['peur'] }], attendus: () => unique({ op: 'immunitePsy', psychTypes: ['peur'] }, { rounds: 3 }) },
  { nom: 'peurInspiree', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'peurInspiree', indice: 1, groupes: ['peau-verte'] }], attendus: () => unique({ op: 'peurInspiree', indice: 1, groupes: ['peau-verte'] }, { rounds: 3 }) },
  { nom: 'tempsSuspendu', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'tempsSuspendu' }], attendus: () => unique({ op: 'tempsSuspendu' }, { rounds: 3 }) },
  { nom: 'regardDepuis', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'regardDepuis', corps: 'lanceur' }], attendus: () => unique({ op: 'regardDepuis', corps: 'lanceur' }, { rounds: 3 }) },
  { nom: 'percer', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'percer', quoi: ['fumee'] }], attendus: () => unique({ op: 'percer', quoi: ['fumee'] }, { rounds: 3 }) },
  { nom: 'porteeDeVoix', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'porteeDeVoix', facteur: 3 }], attendus: () => unique({ op: 'porteeDeVoix', facteur: 3 }, { rounds: 3 }) },
  { nom: 'amplifieLesLumieres', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'amplifieLesLumieres', radiusM: 20, plusM: 2 }], attendus: () => unique({ op: 'amplifieLesLumieres', radiusM: 20, plusM: 2 }, { rounds: 3 }) },
  { nom: 'defenseParCaracteristique', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'defenseParCaracteristique', characteristic: 'force-mentale', contre: [{ id: 'loup' }] }], attendus: () => unique({ op: 'defenseParCaracteristique', characteristic: 'force-mentale', contre: [{ id: 'loup' }] }, { rounds: 3 }) },
  { nom: 'porteeDuLien', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'porteeDuLien', metres: 100 }], attendus: () => unique({ op: 'porteeDuLien', metres: 100 }, { rounds: 3 }) },
  { nom: 'sensDeLaMagie', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'sensDeLaMagie', champs: ['magie'], test: { skill: { id: 'intuition' }, difficulty: 'intermediaire' } }], attendus: () => unique({ op: 'sensDeLaMagie', champs: ['magie'], test: { skill: { id: 'intuition' }, difficulty: 'intermediaire' } }, { rounds: 3 }) },
  { nom: 'vent', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'vent', cran: 1 }], attendus: () => unique({ op: 'vent', cran: 1 }, { rounds: 3 }) },
  { nom: 'revele', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'revele' }], attendus: () => unique({ op: 'revele' }, { rounds: 3 }) },
  {
    nom: 'tantQue', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'tantQue', when: { kind: 'pleinAir' }, passive: [{ op: 'testMod', amount: 10 }] }],
    attendus: () => unique({ op: 'tantQue', when: { kind: 'pleinAir' }, passive: [{ op: 'testMod', amount: 10 }] }, { rounds: 3 }),
  },
  { nom: 'charDRBonus', ops: [{ op: 'charDRBonus', characteristic: 'force-mentale', bonus: { bonusOf: 'force-mentale' }, durationRounds: 2 }], attendus: () => unique({ op: 'charDRBonus', characteristic: 'force-mentale', bonus: 4 }, { rounds: 2 }) },
  { nom: 'chanceInterdite', ops: [{ op: 'chanceInterdite', characteristic: 'force-mentale', pourLaProchaineAventure: 'pendant' }], attendus: () => unique({ op: 'chanceInterdite', characteristic: 'force-mentale', pourLaProchaineAventure: 'pendant' }) },
  {
    nom: 'effetDurable puis sa levée', ops: [{ op: 'effetDurable', effet: 'accuse-de-sorcellerie' }, { op: 'leverLEffetDurable', effet: 'accuse-de-sorcellerie' }],
    attendus: () => [{ op: { op: 'effetDurable', effet: 'accuse-de-sorcellerie' } }, { op: { op: 'effetDurable', effet: 'accuse-de-sorcellerie' }, valeur: -1 }],
  },
  { nom: 'premierCoupAmorti', ops: [{ op: 'premierCoupAmorti', durationHours: 2 }], attendus: () => unique({ op: 'premierCoupAmorti' }, { minutes: 120 }) },
  { nom: 'maladresseIgnoree', ops: [{ op: 'maladresseIgnoree' }], attendus: () => unique({ op: 'maladresseIgnoree' }) },
  {
    nom: 'poserDesQualites', porteur: { ...ARME, items: [{ ...EPEE }] }, ctx: { objet: EPEE.uid }, ops: [{ op: 'poserDesQualites', qualities: [{ id: 'solide', value: 1 }, { id: 'laid' }] }],
    attendus: () => unique({ op: 'poserDesQualites', qualities: [{ id: 'solide', value: 1 }, { id: 'laid' }] }, undefined, objetTenu(EPEE)),
  },
  {
    nom: 'prixFeint', porteur: { ...ARME, items: [{ ...EPEE }] }, ctx: { objet: EPEE.uid }, ops: [{ op: 'prixFeint', facteur: 5, durationHours: 2 }],
    attendus: () => unique({ op: 'prixFeint', facteur: 5 }, { minutes: 120 }, objetTenu(EPEE)),
  },
  {
    nom: 'horsDuMonde', porteur: { ...ARME, items: [{ ...EPEE }] }, ctx: { objet: EPEE.uid, sourceSpellId: 'sort-de-fixture' }, ops: [{ op: 'horsDuMonde' }],
    attendus: () => unique({ op: 'horsDuMonde' }, undefined, objetTenu(EPEE)),
  },
  {
    nom: 'poserLEtatDeLObjet', porteur: { ...ARME, items: [{ ...EPEE }] }, ctx: { objet: EPEE.uid, defaultUntilTime: 120 }, ops: [{ op: 'poserLEtatDeLObjet', etat: { id: 'conserve' } }],
    attendus: () => unique({ op: 'poserLEtatDeLObjet', etat: { id: 'conserve' } }, { minutes: 120 }, objetTenu(EPEE)),
  },
  {
    nom: 'transformerLObjet', porteur: { ...ARME, items: [{ ...EPEE }] }, ctx: { objet: EPEE.uid }, ops: [{ op: 'transformerLObjet', en: { memeObjet: true }, count: 2 }],
    attendus: () => unique({ op: 'transformerLObjet', en: { memeObjet: true }, count: 2 }, undefined, objetTenu(EPEE)),
  },
  {
    nom: 'prendreEnMain', porteur: { ...ARME, items: [{ ...EPEE }] }, ctx: { objet: EPEE.uid }, ops: [{ op: 'prendreEnMain' }],
    attendus: () => unique({ op: 'prendreEnMain' }, undefined, objetTenu(EPEE)),
  },
  {
    nom: 'taillerLObjet', porteur: { ...ARME, items: [{ ...EPEE }] }, ctx: { objet: EPEE.uid }, ops: [{ op: 'taillerLObjet', pour: 'petite' }],
    attendus: () => unique({ op: 'taillerLObjet', pour: 'petite' }, undefined, objetTenu(EPEE)),
  },
  {
    nom: 'augmentWeapon', porteur: ARME, ctx: PENDANT_3_ROUNDS, ops: [{ op: 'augmentWeapon', addQualities: ['magique'], damageBonus: { bonusOf: 'force-mentale' } }],
    attendus: () => unique({ op: 'augmentWeapon', addQualities: ['magique'], damageBonus: 4 }, { rounds: 3 }, objetTenu(EPEE)),
  },
  {
    nom: 'augmentWeapon à la touche et aux retraits', porteur: ARME, ctx: PENDANT_3_ROUNDS,
    ops: [{ op: 'augmentWeapon', onHitEffects: EN_FLAMMES_A_LA_TOUCHE, removeQualities: ['pointue'], suppressEnchants: true, passive: [{ op: 'testMod', amount: -10 }] }],
    attendus: () => unique({ op: 'augmentWeapon', onHitEffects: EN_FLAMMES_A_LA_TOUCHE, removeQualities: ['pointue'], suppressEnchants: true, passive: [{ op: 'testMod', amount: -10 }] }, { rounds: 3 }, objetTenu(EPEE)),
  },
  {
    nom: 'grantWeapon', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'grantWeapon', label: ARME_DE_LA_MATRICE, damage: { bonusOf: 'force-mentale' }, damagePlus: 1, qualities: ['magique'] }],
    attendus: () => unique({ op: 'grantWeapon', label: ARME_DE_LA_MATRICE, damage: 5, damagePlus: 1, qualities: ['magique'] }, { rounds: 3 }, { id: 'conjure-neuf', nom: dataLabel(ARME_DE_LA_MATRICE) }),
  },
  {
    nom: 'grantWeapon d’une forme choisie', ctx: { ...PENDANT_3_ROUNDS, formeChoisie: FORME.weapon, resolveTrapping: (id) => (id === FORME.weapon ? RAPIERE : undefined) },
    ops: [{ op: 'grantWeapon', label: ARME_DE_LA_MATRICE, damage: 3, chooseForm: true }],
    attendus: () => unique({ op: 'grantWeapon', label: ARME_DE_LA_MATRICE, damage: 3, chooseForm: true }, { rounds: 3 }, { id: 'conjure-neuf', nom: dataLabel(ARME_EN_RAPIERE) }),
  },
  { nom: 'phenomene', ctx: PENDANT_3_ROUNDS, ops: [{ op: 'phenomene', pose: { id: 'faille-du-warp', dr: 2 }, durationRounds: 1 }], attendus: () => unique({ op: 'phenomene', pose: { id: 'faille-du-warp', dr: 2 } }, { rounds: 1 }) },
  { nom: 'arrowWard', ctx: { ...PENDANT_3_ROUNDS, ...ZONE }, ops: [{ op: 'arrowWard' }], attendus: () => unique({ op: 'arrowWard' }, { rounds: 3 }) },
  {
    nom: 'domeWard', ctx: { ...PENDANT_3_ROUNDS, ...ZONE, caster: LANCEUR_DE_LA_MATRICE }, ops: [{ op: 'domeWard', trait: { id: 'protection', value: 6 } }],
    attendus: () => unique({ op: 'domeWard', trait: { id: 'protection', value: 6 } }, { rounds: 3 }),
  },
  { nom: 'martyr', ctx: { ...PENDANT_3_ROUNDS, caster: LANCEUR_DE_LA_MATRICE }, ops: [{ op: 'martyr', ajoutAuBE: { bonusOf: 'endurance' } }], attendus: () => unique({ op: 'martyr', ajoutAuBE: 3 }, { rounds: 3 }) },
  {
    nom: 'deityBan', ctx: { caster: PRETRESSE_BENIE },
    ops: [{ op: 'deityBan', durationDays: 2 }], attendus: () => unique({ op: 'deityBan' }, { minutes: 2 * 24 * 60 }),
  },
  {
    nom: 'gardeDesCommandements', ctx: { ...PENDANT_3_ROUNDS, caster: PRETRESSE_BENIE }, ops: [GARDE],
    attendus: () => [{ op: GARDE, duree: { rounds: 3 }, envers: { id: 'ulric', nom: 'Ulric' } }], // LDB 41 l.76
  },
];
