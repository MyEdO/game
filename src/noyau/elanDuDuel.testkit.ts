/** Les porteurs et les entrées de fixture des duels d'élan (#6163). */
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { bibliothequeDe, composer, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { HAST_FX, QUALITE_SANGLE_FX, TALENT_SHIELDSMAN_FX } from '../engine/bouclierDuCrb.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import type { Banc } from './banc.testkit';
import { combatReduit } from './combatDeTest.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
const CRB = { book: 'core-rulebook-5e', page: 1 };
const LAME = idDeFixture('trapping', 'lame-du-duel');
const talent = (id: string, variante: object, combat = {}) => ({
  id, type: 'talents', label: id, desc: 'Texte.', source: SOURCE, max: 1, test: null, combat,
  variants: [{ when: { coeur: '5e' }, source: CRB, ...variante }],
});
const ops = (on: 'caster' | 'target', op: object) => ({ kind: 'effet', effet: { type: 'ops', on, ops: [op] } });
const gain = ops('caster', { op: 'gainAdvantage', amount: 1 });
const perte = ops('caster', { op: 'spendAdvantage' });

export const TUEUR = 'tueur-du-duel';
export const RENVERSEMENT = 'renversement-du-duel';
export const DETERMINE = 'determine-du-duel';
export const ASSAUT = 'assaut-du-duel';
export const FEINTE = 'feinte-du-duel';
export const INTUITION = { id: 'intuition-du-duel', label: 'Intuition du duel', type: 'skills', characteristic: 'initiative', acces: 'base', specs: [], source: SOURCE };
export const RANG = 'rang-du-duel';
export const BATTEMENT = 'battement-du-duel';
export const DESARMER = 'desarmer-du-duel';
export const MORSURE = 'morsure-du-duel';
export const ENFLAMMEE = 'enflammee-du-duel';

const talents = [
  // CRB 021 l.600, l.522, l.518, l.294
  talent(TUEUR, { combat: {}, effects: [{ trigger: 'onCharged', on: 'victime', flow: {
    kind: 'si', condition: { kind: 'compare', subject: { who: 'target', field: 'cranDeTaille' }, op: '>', value: { who: 'caster', field: 'cranDeTaille' } }, alors: gain,
  } }] }, { slayer: true }),
  talent(RENVERSEMENT, { combat: {}, effects: [{ trigger: 'onToucheMalgreLaDefense', on: 'soi', flow: {
    kind: 'si', condition: { kind: 'elanEnJeu' }, alors: gain,
  } }] }, { stealAdvantage: true }),
  talent(DETERMINE, { combat: {}, effects: [{ trigger: 'onGainCondition', on: 'soi', flow: {
    kind: 'si', condition: { kind: 'elanEnJeu' }, alors: { kind: 'choix', invite: 'Déterminé', options: [{ id: 'oui', label: 'Oui', flow: {
        kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: perte,
      } }, { id: 'non', label: 'Non', flow: perte }] },
  } }] }, { degatsEnPlus: [{ canal: 'melee', circonstance: 'charge', damage: 1 }] }),
  talent(ASSAUT, { effects: [{ trigger: 'onHit', on: 'soi', attackType: 'melee', flow: {
    kind: 'si', condition: { kind: 'compare', subject: { who: 'caster', field: 'advantage' }, op: '>=', value: 1 },
    alors: { kind: 'choix', invite: 'Assaut', options: [{ id: 'oui', label: 'Oui', flow: ops('caster', { op: 'grantFreeAttack', weapon: 'held', when: 'immediate', coutEnAvantage: 1 }) }, { id: 'non', label: 'Non' }] },
  } }] }),
  // CRB 021 l.262, l.228, l.63, l.195, l.592
  talent(FEINTE, { combat: { feinte: { id: INTUITION.id } } }),
  talent(RANG, { combat: { couvreLeDesengagement: true, transmetLElanAuRang: true } }),
  talent(BATTEMENT, { combat: { armeLeModeDeTouche: 'battement' }, effects: [
    { trigger: 'onBattement', on: 'victime', flow: ops('target', { op: 'effetDurable', effet: 'battue', jusquALaFinDuProchainTour: true }) },
  ] }, { battement: true }),
  talent(DESARMER, { combat: { armeLeModeDeTouche: 'desarmement', drDuDesarmement: 4, volDeLArmeDesarmee: { n: 1, sides: 10 } }, effects: [
    { trigger: 'onDesarmement', on: 'victime', flow: ops('target', { op: 'disarm' }) },
    { trigger: 'onSaisieEnLAir', on: 'victime', flow: { kind: 'sequence', etapes: [
      ops('caster', { op: 'spendAdvantage', amount: 1 }), ops('target', { op: 'disarm', saisie: true }),
    ] } },
  ] }, { desarmer: { distance: 2, direction: 4, saisie: 6 }, volDeLArmeDesarmee: { n: 1, sides: 10 } }),
  { ...TALENT_SHIELDSMAN_FX, variants: [{ ...TALENT_SHIELDSMAN_FX.variants[0], effects: [
    { trigger: 'onProtectionPretee', on: 'victime', flow: ops('target', { op: 'ap', amount: { paDuBouclier: true }, durationRounds: 1 }) },
  ] }] },
];

export function catalogueDuDuel(composition: Composition = { regles: {} }, ajouts: { talents?: object[]; traits?: object[]; qualities?: object[] } = {}): Catalogue {
  return catalogueAvec({
    'skills.json': [INTUITION],
    'talents.json': [...talents, ...(ajouts.talents ?? [])],
    'traits.json': [
      { id: ENFLAMMEE, type: 'traits', label: 'Flamme', source: SOURCE, effects: [
        { trigger: 'onHit', on: 'victime', flow: ops('target', { op: 'condition', id: { id: 'en-flammes' }, value: 1 }) },
      ] },
      { id: MORSURE, type: 'traits', label: 'Morsure', source: SOURCE, grantsManeuvers: [{ id: MORSURE }], capabilities: { naturalWeapon: {} }, attaque: true, bfInclus: true },
      ...(ajouts.traits ?? []),
    ],
    'maneuvers.json': [{ id: MORSURE, type: 'maneuvers', label: 'Morsure', kind: 'morsure', activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-combat',
      defense: 'auto', ciblage: 'melee', effects: [], source: SOURCE, stake: 'Morsure', stakeForm: 'descripteur' }],
    'weaponGroups.json': [HAST_FX],
    'qualities.json': [QUALITE_SANGLE_FX, ...(ajouts.qualities ?? [])],
    'trappings.json': [{ id: LAME, type: 'trappings', label: 'Lame du duel', accord: 'feminin', categorie: 'melee', subType: { id: 'base' }, reach: 'Moyenne', enc: 0,
      damage: { plusBF: true, flat: 3 }, qualities: [], availability: null, price: null, source: SOURCE }],
  } as never, composition);
}

/** `cat` dont les États `ids` sont des Conditions du livre (`EtatData.condition`), sa composition gardée. CRB 042 l.15-29 */
export function avecLesConditions(cat: Catalogue, ids: readonly string[]): Catalogue {
  const bibliotheque = bibliothequeDe(cat);
  const etats = (bibliotheque['etats.json'] as readonly { id: string }[]).map((e) => (ids.includes(e.id) ? { ...e, condition: true } : e));
  return composer({ ...bibliotheque, 'etats.json': etats }, cat.composition);
}

export const DUEL_4E = catalogueDuDuel();
export const DUEL_5E = avecLesConditions(catalogueDuDuel({ regles: {}, coeur: '5e' }), ['empoisonne', 'sonne']);

export function herosDeLElan(label = 'H'): Combatant {
  const id = idsDeTest('hero');
  const lame = itemFromTrappingById(LAME, idsDeTest, undefined, undefined, DUEL_4E)!;
  const h = combattantDeTest({
    id, camp: 'groupe', label, size: 'moyenne', characteristics: { 'capacite-de-combat': 42, initiative: 42, endurance: 40, 'force-mentale': 40 },
    fortune: 0, resilience: 0, items: [lame], loadouts: [{ id: `set-${id}`, main: lame.uid }], activeLoadoutId: `set-${id}`,
  });
  recomputeLoadout(h, DUEL_4E);
  return h;
}

export function combatDeLElan(banc: Banc, scene: Scene, party: Combatant[], n: number): { H: Combatant[]; E: Combatant[] } {
  for (const e of scene.entities) {
    if (e.kind !== 'personnage') continue;
    delete e.creature;
    e.statblock = { type: 'statblock', label: 'Adversaire', char: { M: 4, B: 18, 'capacite-de-combat': 40, force: 30, endurance: 30, initiative: 25, agilite: 25, 'force-mentale': 30 },
      trappings: [{ id: LAME }] };
  }
  return combatReduit(banc, scene, party, n);
}

export function apprendre(c: Combatant, talentId: string): void {
  c.talents = [...(c.talents ?? []), { talentId, times: 1 }];
}
