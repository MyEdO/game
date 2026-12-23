/**
 * LE PNJ DE SCÈNE QUI PRIE, en fixture : la prêtresse à statbloc, la Prière qu'elle invoque, les rangées de la Colère des
 * dieux et le soldat qu'elle soigne, tous déclarés ici, sans aucune entrée de `src/data/*.json`. LDB 40 l.46 ; LDB 43 l.97
 */
import type { Combatant, HitLocation, Trauma } from '../engine/types';
import type { CustomStatblock } from '../engine/statblock';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { SceneEntity } from './monde/scene';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { declarerLesSorties } from '../engine/sortiesDeTest.testkit';

/** Un profil de statbloc : chaque Caractéristique à 30 sauf `over`, Mouvement 4, 12 Blessures. */
export const profilDeStatbloc = (over: Partial<CustomStatblock['char']> = {}): CustomStatblock['char'] => ({
  M: 4, 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30,
  dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, B: 12, ...over,
});

/** La sœur : Prière 45, Guérison 50, Invocation sans culte nommé ; Bonus de Sociabilité 3, Bonus d'Endurance 3. */
export const SOEUR: SceneEntity = {
  id: 'soeur', kind: 'personnage', label: 'Sœur Hilde', pos: { x: 2, y: 2 },
  statblock: {
    type: 'statblock', label: 'Sœur Hilde', char: profilDeStatbloc({ endurance: 35, sociabilite: 35 }), followsCharacterRules: true,
    skills: [{ id: 'priere', value: 45 }, { id: 'guerison', value: 50 }, { id: 'resistance', value: 40 }],
    talents: [{ id: 'invocation' }],
  },
} as SceneEntity;

/** Un personnage de scène sans Talent de prière. */
export const sansPriere = (id: string, pos = { x: 15, y: 10 }): SceneEntity =>
  ({ id, kind: 'personnage', pos, statblock: { type: 'statblock', label: id, char: profilDeStatbloc() } }) as SceneEntity;

const SOURCE = { book: 'livre-de-base', page: 1 } as const;

/** Le Miracle de fixture : 1 Blessure Critique guérie, +1 par +2 DR. */
export const PRIERE: EntreeVivante<SpellData> = {
  id: 'larmes-de-fixture', type: 'spells', label: 'Larmes de fixture', ecole: 'Invocation', subType: null, cn: null,
  range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: '',
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'cureCriticalWound', count: 1, countPerSL: { every: 2, amount: 1 } }] } }] },
  source: SOURCE, family: 'invocation',
};

/** Une Bénédiction de fixture : +1 Blessure à la cible touchée. */
export const BENEDICTION: EntreeVivante<SpellData> = {
  id: 'benediction-de-fixture', type: 'spells', label: 'Bénédiction de fixture', ecole: 'Béni', subType: null, cn: null,
  range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: '',
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } }] },
  source: SOURCE, family: 'beni',
};

/** Les libellés des rangées de la Colère de fixture. */
export const COLERE = { vision: 'Vision de fixture', avertissement: 'Avertissement de fixture', chatiment: 'Châtiment de fixture' } as const;

/**
 * Pose, pour chaque test du fichier, les sorts de fixture, la Colère des dieux de fixture et les sorties d'État qu'elle
 * fait jouer :
 *  - 01-10 : un Test de Résistance, Sonné à l'échec ;
 *  - 11-80 : rien ;
 *  - 81-100 : 30 Blessures, puis un Test de Résistance, Inconscient 1d10 Rounds à −4 DR.
 */
export function poserLaPrierePnj(sorts: readonly EntreeVivante<SpellData>[] = []): void {
  poserLeDataset('spells', (livre) => [...livre, PRIERE, BENEDICTION, ...sorts]);
  poserLeDataset('imparfaites', (livre) => livre.map((t) => t.id !== 'miscast-colere' ? t : { ...t, entries: [
    {
      id: 'colere-vision-de-fixture', min: 1, max: 10, label: COLERE.vision, source: SOURCE,
      test: { test: { skill: { id: 'resistance' }, difficulty: 'accessible' }, onFail: [{ op: 'condition', id: { id: 'sonne' }, value: 1 }] },
    },
    { id: 'colere-avertissement-de-fixture', min: 11, max: 80, label: COLERE.avertissement, source: SOURCE },
    {
      id: 'colere-chatiment-de-fixture', min: 81, max: 100, label: COLERE.chatiment, source: SOURCE,
      ops: [{ op: 'wounds', amount: 30, ignoreTB: true, ignoreAP: true }],
      test: {
        test: { skill: { id: 'resistance' }, difficulty: 'difficile' }, onFail: [{ op: 'condition', id: { id: 'sonne' }, value: 1 }],
        onFailHard: { dr: -4, ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1, carried: true, durationRounds: { dice: { n: 1, sides: 10 } } }] },
      },
    },
  ] }));
  declarerLesSorties({ sonne: [{ op: 'condition', id: { id: 'extenue' } }] });
}

const LOCS: HitLocation[] = ['brasG', 'brasD', 'jambeG', 'jambeD'];

/** Le nombre de Blessures Critiques du soldat de `blesse`. */
export const CRITIQUES = LOCS.length;

/** Une déchirure mineure de fixture à `loc`. */
const dechirure = (loc: HitLocation): Trauma =>
  ({ uid: `dechirure-${loc}`, label: 'Déchirure de fixture', traumaId: loc.startsWith('jambe') ? 'dechirure-jambe-mineure' : 'dechirure-autre-mineure', location: loc, kind: 'dechirure', severity: 'mineur', recoveryDays: 10, recoveryTotal: 10 });

/** `hero` porteur de quatre Blessures Critiques (déchirures mineures). */
export function blesse(hero: Combatant): Combatant {
  return { ...hero, traumas: LOCS.map(dechirure), criticalWounds: LOCS.length };
}
