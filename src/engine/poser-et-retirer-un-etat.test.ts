/**
 * Les portes de pose et de retrait d'un État (#6842) : chaque variation rend son fait, l'élan que la pose fait perdre
 * et ses suites. LDB 16 l.7 ; LDB 16 l.139 ; CRB 042 l.55 ; CRB 021 l.518
 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { appliquerMortSubite, poserInconscientDeSaignement, removeActiveEffects, syncDerivedConditions } from './conditions';
import { poserLEtat, retirerLEtat } from './poseDesEtats';
import { stacks } from './pionsDEtat';
import { elanDe, poserLElan } from './elan';
import type { Applique } from './faits';
import { applyOps } from './ops';
import { idsDeTest } from './idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { carryOverState } from './persistence';
import type { ActiveEffect, Combatant } from './types';
import { TAILLES_DU_BANC } from './tailles.testkit';

const etat = (id: string, x: object = {}) => ({ id, type: 'etats', label: id, marqueCouleur: '#6a6a90', source: { book: 'livre-de-base', page: 1 }, ...x });
const SORTIE_EXTENUE = { aLaSortie: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] };
const DELEGUE = {
  id: 'talent-delegue', type: 'talents', label: 'Délégué', max: '1', source: { book: 'livre-de-base', page: 1 },
  effects: [{ trigger: 'onGainCondition', on: 'soi', flow: { kind: 'si', condition: { kind: 'elanEnJeu' }, alors: { kind: 'sequence', etapes: [] } } }],
};
const LDB = composer({
  'sizes.json': TAILLES_DU_BANC,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': [
    etat('sonne', SORTIE_EXTENUE), etat('extenue', { persistsAfterCombat: true }), etat('empetre'), etat('brise', SORTIE_EXTENUE),
    etat('inconscient', { nonCumulable: true }), etat('hemorragique'),
  ],
  'talents.json': [DELEGUE],
}, { coeur: '4e', regles: {} });
const CRB = composer({
  'sizes.json': TAILLES_DU_BANC,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': [etat('inconscient', { nonCumulable: true, persistsAfterCombat: true }), etat('hemorragique', { persistsAfterCombat: true })],
}, { coeur: '5e', regles: {} });

const CTX = { auteurId: null, idNeuf: idsDeTest, catalogue: LDB };
const NOM = 'Combattant de test';
const SRC = { category: 'spells', id: 'sort-x' } as const;
const fait = (f: object, source?: object) => ({ sorte: 'fait', fait: { cible: 'p', camp: 'neutre', ...f }, nom: NOM, ...(source ? { source } : {}) });
const etatDe = (id: string, valeur: number, x: object = {}, source?: object) => fait({ genre: 'etat', id, valeur, ...x }, source);
/** La source d'un fait que joue la sortie de l'État `id`. */
const suiteDe = (id: string) => ({ entite: { kind: 'etat', id } });
const avantage = (valeur: number, source?: object) => fait({ genre: 'avantage', unite: 'avantage', valeur, total: 0 }, source);

const porteur = (over: Parameters<typeof combattantDeTest>[0] = {}, elan = 0): Combatant => {
  const c = combattantDeTest({ id: 'p', ...over });
  poserLElan(c, elan);
  return c;
};
/** Un effet actif qui porte `n` pions de `id` (`passive`, #1695), pour 3 Rounds. */
const effetPorteur = (id: string): ActiveEffect =>
  ({ label: 'Sort porteur', bonus: 0, duration: { scale: 'rounds', left: 3 }, sourceSpellId: 'sort-x', passive: [{ op: 'condition', id: { id }, value: 1 }] }) as ActiveEffect;

describe('la porte de la pose dit son fait, l’élan perdu, puis ses suites (LDB 16 l.7 ; CRB 042 l.55)', () => {
  it('pose sur un porteur à 3 Avantages : l’État, puis l’Avantage perdu, à la même source', () => {
    expect(poserLEtat(porteur({}, 3), 'sonne', 2, LDB)).toEqual([etatDe('sonne', 2), avantage(-3)]);
    const source = { libelle: fixtureText('Nausée') };
    expect(poserLEtat(porteur({}, 3), 'sonne', 2, LDB, { source })).toEqual([etatDe('sonne', 2, {}, source), avantage(-3, source)]);
  });

  it('perte déléguée au Talent qui lit `elanEnJeu` : la porte ne la dit pas (CRB 021 l.518)', () => {
    const c = porteur({ talents: [{ talentId: DELEGUE.id, times: 1 }] }, 3);
    expect(poserLEtat(c, 'sonne', 2, LDB)).toEqual([etatDe('sonne', 2)]);
  });

  it('la durée de la pose est dite par son fait, l’échéance d’horloge portée par le pion', () => {
    expect(poserLEtat(porteur(), 'sonne', 1, LDB, { duree: { roundsLeft: 3 } })).toEqual([etatDe('sonne', 1, { duree: { rounds: 3 } })]);
    const c = porteur();
    expect(poserLEtat(c, 'extenue', 1, LDB, { duree: { depuis: 600, minutes: 120 } })).toEqual([etatDe('extenue', 1, { duree: { minutes: 120 } })]);
    expect(c.conditions).toEqual([{ id: 'extenue', value: 1, pionsLies: [{ rang: 1, jusquA: 720 }] }]);
    expect(poserLEtat(porteur(), 'sonne', 1, LDB, { duree: { finDeRencontre: true } })).toEqual([etatDe('sonne', 1, { duree: { rencontre: true } })]);
  });

  it('cœur CRB, 0 PB, 10 Hémorragique, sans Destin : l’Inconscient puis le décès qu’il cause (CRB 042 l.55)', () => {
    const c = combattantDeTest({ id: 'p', fate: 0, wounds: blessuresDeBase(10, 0), conditions: [{ id: 'hemorragique', value: 10 }] });
    expect(poserLEtat(c, 'inconscient', 1, CRB, { auteur: null })).toEqual([etatDe('inconscient', 1), fait({ genre: 'mort', cause: 'hemorragie', valeur: -1 })]);
    expect(c.dead).toBe(true);
  });

  it('la mort subite par défaut (sans décès immédiat) dit aussi ce décès (CRB 038 l.96-98 ; CRB 042 l.55)', () => {
    const c = combattantDeTest({ id: 'p', fate: 0, wounds: blessuresDeBase(10, 0), conditions: [{ id: 'hemorragique', value: 10 }] });
    const log: Applique = [];
    appliquerMortSubite(c, null, log, CRB);
    expect(log).toEqual([etatDe('inconscient', 1), fait({ genre: 'mort', cause: 'hemorragie', valeur: -1 })]);
  });

  it('la pose portée par un effet dit aussi l’Avantage qu’elle fait perdre (LDB 16 l.7)', () => {
    const c = porteur({ activeEffects: [effetPorteur('sonne')] }, 2);
    expect(syncDerivedConditions(c, LDB)).toEqual([etatDe('sonne', 1, { porte: { src: SRC }, duree: { rounds: 3 } }), avantage(-2)]);
    expect(elanDe(c)).toBe(0);
  });
});

describe('la porte du retrait dit son fait, `tous` lu au résultat, puis ses suites', () => {
  it('tout l’Empêtré : `tous`', () => {
    expect(retirerLEtat(porteur({ conditions: [{ id: 'empetre', value: 3 }] }), 'empetre', 'tous', LDB)).toEqual([etatDe('empetre', -3, { tous: true })]);
  });

  it('tout l’Exténué natif, sous un pion porté qui reste : pas de `tous`', () => {
    const c = porteur({ activeEffects: [effetPorteur('extenue')] });
    syncDerivedConditions(c, LDB);
    poserLEtat(c, 'extenue', 2, LDB);
    expect(retirerLEtat(c, 'extenue', 'tous', LDB)).toEqual([etatDe('extenue', -2)]);
    expect(stacks(c, 'extenue', LDB)).toBe(1);
    poserLEtat(c, 'extenue', 2, LDB);
    expect(applyOps(c, [{ op: 'removeCondition', id: { id: 'extenue' }, all: true }], CTX)).toEqual([etatDe('extenue', -2)]);
  });

  it('le retrait dit son fait avant la pose de sortie', () => {
    expect(retirerLEtat(porteur({ conditions: [{ id: 'brise', value: 1 }] }), 'brise', 1, LDB)).toEqual([etatDe('brise', -1), etatDe('extenue', 1, {}, suiteDe('brise'))]);
  });

  it('un Inconscient verrouillé par l’Hémorragique ne se retire pas et ne dit rien (LDB 16 l.105)', () => {
    const c = porteur({ conditions: [{ id: 'hemorragique', value: 1 }] });
    poserInconscientDeSaignement(c, null, LDB);
    expect(retirerLEtat(c, 'inconscient', 1, LDB)).toEqual([]);
    expect(applyOps(c, [{ op: 'removeCondition', id: { id: 'inconscient' } }], CTX)).toEqual([]);
  });

  it('l’op `removeCondition` `all` sur 2 Sonné : le fait `tous` à la source du lot, puis la suite', () => {
    const c = porteur({ conditions: [{ id: 'sonne', value: 2 }] });
    expect(applyOps(c, [{ op: 'removeCondition', id: { id: 'sonne' }, all: true }], { ...CTX, label: 'Lot' }))
      .toEqual([etatDe('sonne', -2, { tous: true }, { libelle: 'Lot' }), etatDe('extenue', 1, {}, suiteDe('sonne'))]);
  });

  it('le retrait d’un effet porteur verse au recueil la chute de l’État qu’il portait (#1695)', () => {
    const c = porteur({ activeEffects: [effetPorteur('sonne')] });
    syncDerivedConditions(c, LDB);
    const recueil: Applique = [];
    removeActiveEffects(c, () => true, recueil, LDB);
    expect(recueil).toEqual([etatDe('sonne', -1, { porte: { src: SRC } }), etatDe('extenue', 1, {}, suiteDe('sonne'))]);
    const sansRecueil = porteur({ activeEffects: [effetPorteur('sonne')] });
    syncDerivedConditions(sansRecueil, LDB);
    // @ts-expect-error le recueil est requis : la sortie d'un État porté a toujours où se dire
    expect(() => removeActiveEffects(sansRecueil, () => true)).toThrow(TypeError);
  });
});

describe('la fin de rencontre dit chaque État purgé, sans l’élan d’une copie qui ne sort pas (LDB 18 l.15, l.53)', () => {
  it('Sonné 1 à 2 Avantages : la purge, puis sa suite', () => {
    const a: Applique = [];
    carryOverState(porteur({ conditions: [{ id: 'sonne', value: 1 }] }, 2), a, LDB);
    expect(a).toEqual([etatDe('sonne', -1, { tous: true }), etatDe('extenue', 1, {}, suiteDe('sonne'))]);
  });
});
