/**
 * FAIL-CLOSED (#1463 LD.1, #2995) : les lecteurs et poseurs keyés par l'id d'une règle optionnelle
 * (`policy.ts`) ou d'un État (`conditions.ts`) LÈVENT sur un id hors du registre courant, au lieu de rendre
 * le défaut ou de poser un pion fantôme. Les ids CONNUS se lisent dans le registre lui-même : aucun id réel
 * n'est épinglé ici.
 */
import { elanFixe } from './elan.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { OPTIONAL_RULES, catalogueBranche, rule, setRule, resetRule, effacerLesSurcharges, refusDesSurcharges } from './policy';
import { coeurDeLaPartie, regleOffertePour, collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { poserLEtat, retirerLEtat, soinDeDetermination } from './poseDesEtats';
import { hasCondition, derivedStacks, restrictingConditions } from './conditions';
import { stacks, etatConnu, etatExige, etatNonCumulable, etatsPortesInconnus } from './pionsDEtat';
import { conditionGating } from './porteeDUnTest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { t } from '../i18n';
import type { Combatant } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';

/** Un id venu d'HORS du corpus (save, `localStorage`) : le type le refuse, le registre le refuse au runtime. */
const INCONNU = idDeFixture('regleOptionnelle', 'id-hors-registre');
const REGLE_INCONNUE = t('refus.regleOptionnelleInconnue', { id: INCONNU });
const ETAT_INCONNU = t('etats.inconnu', { id: INCONNU });
const porteur = (conditions: { id: string; value: number }[] = []): Combatant => (combattantDeTest({ id: 'c', label: 'C', advantage: elanFixe(0), conditions }));

describe('policy — un id de règle hors du registre lève', () => {
  const connue = OPTIONAL_RULES[0];
  afterEach(() => effacerLesSurcharges());

  it.each([
    ['rule', () => rule(INCONNU)],
    ['resetRule', () => resetRule(INCONNU)],
  ])('%s', (_nom, appel) => {
    expect(appel).toThrow(REGLE_INCONNUE);
  });

  it('setRule lève la raison de son refus', () => {
    expect(() => setRule(INCONNU, true)).toThrow(JSON.stringify({ motif: 'regleOptionnelleInconnue', id: INCONNU }));
  });

  it('un id du registre se lit, se surcharge et revient au défaut', () => {
    setRule(connue.id, connue.default as never);
    expect(rule(connue.id)).toBe(connue.default);
    resetRule(connue.id);
    expect(rule(connue.id)).toBe(connue.default);
  });

  it('refusDesSurcharges refuse un jeu qui nomme un id hors du registre', () => {
    expect(refusDesSurcharges({ [INCONNU]: true })).toEqual([{ id: INCONNU, raison: { motif: 'regleOptionnelleInconnue', id: INCONNU } }]);
  });

  it('refusDesSurcharges et setRule refusent une valeur non conforme à la forme de sa règle', () => {
    for (const r of OPTIONAL_RULES) {
      const nonConforme = r.kind === 'flag' ? 'texte' : r.kind === 'param' ? 'texte' : 42;
      const raison = { motif: 'valeurNonConforme', id: r.id, valeur: JSON.stringify(nonConforme) };
      expect(refusDesSurcharges({ [r.id]: nonConforme }), r.id).toEqual([{ id: r.id, raison }]);
      expect(refusDesSurcharges({ [r.id]: r.default }), r.id).toEqual([]);
      expect(() => setRule(r.id, nonConforme as never), r.id).toThrow(JSON.stringify(raison));
      // `rule` ne lit qu'une règle que le cœur de la partie offre ; une autre lève.
      const coeur = coeurDeLaPartie(catalogueBranche());
      if (regleOffertePour(r, coeur)) expect(rule(r.id), r.id).toBe(r.default);
      else expect(() => rule(r.id), r.id).toThrow(t('houseRules.refus.horsCoeur', { id: r.id, coeur }));
    }
  });
});

describe('conditions — un id d’État hors du registre lève', () => {
  const connu = collectionDuCatalogue('etats', catalogueDuProcessus()).map((e) => e.id)[0];

  it.each([
    ['poserLEtat', (c: Combatant) => poserLEtat(c, INCONNU, 1, catalogueDuProcessus())],
    ['poserLEtat en Rounds', (c: Combatant) => poserLEtat(c, INCONNU, 1, catalogueDuProcessus(), { duree: { roundsLeft: 2 } })],
    ['poserLEtat à l’horloge', (c: Combatant) => poserLEtat(c, INCONNU, 1, catalogueDuProcessus(), { duree: { depuis: 0, minutes: 60 } })],
    ['poserLEtat jusqu’à la fin de la rencontre', (c: Combatant) => poserLEtat(c, INCONNU, 1, catalogueDuProcessus(), { duree: { finDeRencontre: true } })],
    ['retirerLEtat', (c: Combatant) => retirerLEtat(c, INCONNU, 1, catalogueDuProcessus())],
    ['retirerLEtat tous', (c: Combatant) => retirerLEtat(c, INCONNU, 'tous', catalogueDuProcessus())],
    ['hasCondition', (c: Combatant) => hasCondition(c, INCONNU)],
    ['stacks', (c: Combatant) => stacks(c, INCONNU)],
    ['derivedStacks', (c: Combatant) => derivedStacks(c, INCONNU)],
    ['etatNonCumulable', () => etatNonCumulable(INCONNU)],
    ['soinDeDetermination', (c: Combatant) => soinDeDetermination(c, INCONNU, catalogueDuProcessus())],
  ])('%s, porteur sans État comme porteur d’un État', (_nom, appel) => {
    expect(() => appel(porteur())).toThrow(ETAT_INCONNU);
    expect(() => appel(porteur([{ id: connu, value: 1 }]))).toThrow(ETAT_INCONNU);
  });

  it('un id du registre se pose, se lit et se retire', () => {
    const c = porteur();
    poserLEtat(c, connu, 1, catalogueDuProcessus(), { auteur: null });
    expect(hasCondition(c, connu)).toBe(true);
    expect(stacks(c, connu)).toBe(1);
    retirerLEtat(c, connu, 1, catalogueDuProcessus());
    expect(hasCondition(c, connu)).toBe(false);
  });

  it('un catalogue composé sans le livre d’un État compte ses pions sans lever ni lire de donnée de la bibliothèque (#5073)', () => {
    const catalogue = catalogueDeTest({});
    const c = porteur([{ id: connu, value: 1 }]);
    expect([hasCondition(c, connu, catalogue), stacks(c, connu, catalogue), derivedStacks(c, connu, catalogue)]).toEqual([true, 1, 0]);
    expect(soinDeDetermination(c, connu, catalogue)).toBe(0);
    expect(conditionGating(c, catalogue)).toEqual({ noAction: undefined, cannotDefend: false, sansCouvertDeStructure: false, movement: 'normal', rampe: false, interdit: new Map(), competences: [], augmentationsIgnorees: false, determination: undefined, elanIntransmissible: undefined, gratuitesPerdues: false, volInterdit: false, ambitions: new Set(), armuresInterdites: [], indesarmable: false });
    expect(restrictingConditions(c, catalogue)).toEqual([]);
    expect(() => hasCondition(c, INCONNU, catalogue)).toThrow(ETAT_INCONNU);
    expect(() => stacks(c, INCONNU, catalogue)).toThrow(ETAT_INCONNU);
    expect(etatConnu(connu, catalogue)).toBeUndefined();
    expect(() => etatExige(connu, catalogue)).toThrow(t('etats.inconnu', { id: connu }));
  });

  it('etatsPortesInconnus nomme les États persistés hors du registre, et rien d’autre', () => {
    const cat = catalogueDuProcessus();
    expect(etatsPortesInconnus([porteur([{ id: connu, value: 1 }]), porteur([{ id: INCONNU, value: 1 }])], cat)).toEqual([INCONNU]);
    expect(etatsPortesInconnus(undefined, cat)).toEqual([]);
    expect(etatsPortesInconnus([null, {}], cat)).toEqual([]);
  });
});
