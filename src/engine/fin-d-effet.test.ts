/** #6926 : la fin d'un effet actif ou d'un contrecoup d'incantation se dit par le fait `effet` (`effetActif`), par porteur. */
import { describe, it, expect } from 'vitest';
import { ecoulerLeTourDe, pendingPlusExtensions, resolvePlusExtension, syncDerivedConditions, tickDurations } from './conditions';
import { dissipateSpell } from './dispel';
import { combattantDeTest } from './combattantDeTest.testkit';
import { entreeDeFait, type Applique } from './faits';
import { FIN, PROL } from './journal.testkit';
import { campOf } from './relations';
import { ALL_MAGIC, type ActiveEffect, type EffectSource } from './types';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { sortDeTest } from '../noyau/sortDeTest.testkit';
import { COND } from './etatsNommes';

const ARME = sortDeTest('sort-de-la-fixture-6926', { label: 'Arme (fixture)', duration: { kind: 'rounds', value: 1, plus: true } });
const S = ARME.id;
const SRC: EffectSource = { kind: 'sort', id: S };
const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest({ ...livre, 'spells.json': [...(livre['spells.json'] ?? []), ARME] });

describe('la fin d’un effet à la frontière de Round précède les États qu’il emporte (#1695)', () => {
  it('C1 : un effet porteur échu dit sa fin, nommée par son libellé et son entité, puis le départ de l’État porté', () => {
    const c = combattantDeTest({ id: 'c', label: 'C' });
    c.activeEffects = [{ label: 'Bénédiction (fixture)', source: SRC, bonus: 0, duration: { scale: 'rounds', left: 1 }, passive: [{ op: 'condition', id: { id: COND.assourdi } }] }];
    syncDerivedConditions(c, cat);
    expect(tickDurations(c, cat).journal).toEqual([
      FIN(c, 'Bénédiction (fixture)', SRC),
      entreeDeFait(c, { genre: 'etat', cible: 'c', camp: campOf(c), id: COND.assourdi, valeur: -1, porte: { src: { category: 'spells', id: S } } }),
    ]);
  });

  it('C1c : une source qui tient encore son porteur par un autre effet demeure (MSRC 10 l.113)', () => {
    const c = combattantDeTest({ id: 'c', label: 'C' });
    c.activeEffects = [
      { label: 'Arme (fixture)', source: SRC, bonus: 0, duration: { scale: 'rounds', left: 1 } },
      { label: 'Arme (fixture)', source: SRC, bonus: 0, duration: { scale: 'rounds', left: 2 } },
    ];
    expect(tickDurations(c, cat).journal).toMatchObject([{ fait: { genre: 'effet', valeur: -1, demeure: true } }]);
    expect(tickDurations(c, cat).journal).toEqual([FIN(c, 'Arme (fixture)', SRC)]);
  });

  it('C1b : un contrecoup d’incantation échu dit sa fin', () => {
    const c = combattantDeTest({ id: 'c', label: 'C' });
    c.castPenalties = [{ label: 'Langue maladroite (fixture)', skill: ALL_MAGIC, mod: -10, roundsLeft: 1 }];
    expect(tickDurations(c, cat).journal).toEqual([FIN(c, 'Langue maladroite (fixture)')]);
  });

  it('C2 : un effet qui dure jusqu’à la fin du Turn de son porteur dit sa fin à ce Turn (CRB 021 l.63)', () => {
    const c = combattantDeTest({ id: 'c', label: 'C' });
    c.activeEffects = [{ label: 'Battu (fixture)', bonus: 0, duration: { scale: 'tours', par: 'c', left: 1 } }];
    expect(ecoulerLeTourDe(c, 'c', 'fin', cat).journal).toEqual([FIN(c, 'Battu (fixture)')]);
  });
});

describe('la prolongation d’un Sort « + » se dit par effet dégelé, son refus par une fin par effet (LDB 47 l.309)', () => {
  const effet = (characteristic: ActiveEffect['characteristic']): ActiveEffect => ({
    label: 'Arme (fixture)', source: SRC, characteristic, bonus: 5, duration: { scale: 'rounds', left: 1 },
    spell: { spellId: S, ni: 2, casterId: 'm', label: 'Arme (fixture)' },
  });
  const geles = () => {
    const c = combattantDeTest({ id: 'c', label: 'C', activeEffects: [effet('agilite'), effet('dexterite')] });
    tickDurations(c, cat);
    const [offre] = pendingPlusExtensions(c);
    return { c, offre };
  };

  it('C3 : Test réussi, chaque effet est prolongé d’un Round', () => {
    const { c, offre } = geles();
    expect(resolvePlusExtension(c, offre, true, cat).journal).toEqual([PROL(c, 'Arme (fixture)', SRC), PROL(c, 'Arme (fixture)', SRC)]);
  });

  it('C3 : refus, chaque effet prend fin', () => {
    const { c, offre } = geles();
    expect(resolvePlusExtension(c, offre, false, cat).journal).toEqual([FIN(c, 'Arme (fixture)', SRC), FIN(c, 'Arme (fixture)', SRC)]);
  });
});

describe('la Dissipation d’un Sort dit une fin par porteur (LDB 46 l.163)', () => {
  it('C4 : deux porteurs du même Sort, deux fins, dans l’ordre des porteurs', () => {
    const dome = (): ActiveEffect => ({ label: 'Dôme (fixture)', source: SRC, bonus: 0, duration: { scale: 'rounds', left: 3 }, spell: { spellId: S, ni: 2, casterId: 'm', label: 'Dôme (fixture)' } });
    const a = combattantDeTest({ id: 'a', label: 'A', activeEffects: [dome()] });
    const b = combattantDeTest({ id: 'b', label: 'B', activeEffects: [dome()] });
    const recueil: Applique = [];
    dissipateSpell([a, b], S, 'm', recueil, cat);
    expect(recueil).toEqual([FIN(a, 'Dôme (fixture)', SRC), FIN(b, 'Dôme (fixture)', SRC)]);
  });
});
