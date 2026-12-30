/** CRB 042 l.53-55 ; CRB 038 l.92 ; #6164 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setConditionGainedHook } from '../engine/pionsDEtat';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { faitsDe } from '../engine/faits';
import { TIME_COST } from '../engine/timeCost';
import type { Combatant } from '../engine/types';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { COND } from '../engine/etatsNommes';

const source = { book: 'core-rulebook-5e', page: 185 };
const etat = { type: 'etats', marqueCouleur: '#779966', persistsAfterCombat: true, source } as const;
const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
const documents = {
  ...base,
  'etats.json': [
    { ...etat, id: COND.hemorragique, label: 'Saignement de test', perStack: true, effects: [{
      trigger: 'onRoundEnd', on: 'soi', flow: {
        kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
          { op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true, jusquAZero: true },
          // Compte les passages dans cet effet, même quand les Blessures ont déjà atteint zéro.
          { op: 'sinMod', amount: 1 },
        ] },
      },
    }] },
    { ...etat, id: COND.inconscient, label: 'Inconscient de test', nonCumulable: true },
  ],
  'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance de test', characteristic: 'endurance', acces: 'base', source }],
  'stakes.json': ['combat-crb-hemorragie', 'combat-crb-agonie'].map((id) => ({
    id, type: 'stakes', label: 'Perte de sang', cascade: 'combat', template: 'Résister au saignement.', form: 'descripteur', source,
  })),
} satisfies LivreDeTest;
const catalogue = composer(documents, { coeur: '5e', regles: { 'combat-mort-subite': 'off' } });

function saigne(id: string, pb: number, pions: number) {
  return blesseDeTest(pb, {
    id, camp: 'groupe', progression: '5e', fate: 0, characteristics: { endurance: 30 },
    conditions: [{ id: COND.hemorragique, value: pions, sourceId: 'source' }],
  });
}

function groupe(h: Combatant, autre = combattantDeTest({ id: 'autre', camp: 'groupe' })) {
  const banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  banc.setState({ party: [h, autre], battle: null });
  const get = banc.getState;
  const journal = capterLesEntrees(banc);
  const avancer = (rounds: number) => get().avancerLeTemps(rounds * TIME_COST.combatRound);
  const porteur = () => get().party[0];
  const resister = (d100: number) => draineCascade(get, 20, ({ de }) => (de ? undefined : d100)).filter((k) => k === 'hemorragieInconscient');
  return { get, journal, avancer, porteur, resister };
}

describe('Hors combat, l’entretien des Rounds au cœur 5e', () => {
  it('le Round qui amène à zéro suspend le lot, les réussites reprennent au bon porteur sans rejouer les pertes', () => {
    const { get, journal, avancer, porteur, resister } = groupe(saigne('h', 4, 2), saigne('autre', 9, 1));
    avancer(4);
    expect([porteur().wounds.current, porteur().sinPoints, get().party[1].wounds.current]).toEqual([0, 2, 8]);
    expect(get().pendingCascade?.participants).toMatchObject([{
      kind: 'hemorragieInconscient', actorId: 'h', result: null, target: 30, stake: { key: { kind: 'combat-crb-hemorragie' } },
    }]);
    expect(resister(10)).toHaveLength(3);
    expect(get().pendingCascade).toBeNull();
    expect(hasCondition(porteur(), COND.inconscient, catalogue)).toBe(false);
    expect([porteur().sinPoints, get().party[1].sinPoints, get().party[1].wounds.current]).toEqual([4, 4, 5]);
    const pertes = faitsDe(journal).filter((f) => f.genre === 'blessures' && f.cible === 'h');
    expect(pertes).toMatchObject([{ valeur: -2 }, { valeur: -2 }]);
  });

  it('à zéro dès le départ, l’échec expose au d10 à cette même échéance', () => {
    const { avancer, porteur, resister } = groupe(saigne('h', 0, 2));
    avancer(1);
    expect(porteur().dead).toBeFalsy();
    lesDesA(2, 95, () => expect(resister(95)).toHaveLength(1));
    expect(porteur().deces).toEqual({ genre: 'hemorragie' });
    expect(porteur().sinPoints).toBe(1);
  });

  it('le premier Round de l’agonie n’est pas débité à la pose par le Test de saignement', () => {
    const h = saigne('h', 1, 1);
    h.criticalWounds = 4;
    const { avancer, porteur, resister } = groupe(h);
    avancer(1);
    lesDesA(8, 95, () => expect(resister(95)).toHaveLength(1));
    expect([porteur().roundsAvantMortParCritiques, porteur().misHorsDeCombatPar]).toEqual([3, 'source']);
    lesDesA(8, 95, () => { avancer(2); resister(95); });
    expect(porteur().roundsAvantMortParCritiques).toBe(1);
    expect(porteur().dead).toBeFalsy();
  });

  it('à zéro sans Hémorragique, 30 Rounds ne posent ni ne font regagner l’Inconscient (CRB 038 l.9)', () => {
    const { journal, avancer, porteur } = groupe(blesseDeTest(0, { id: 'h', camp: 'groupe', progression: '5e', fate: 0, characteristics: { endurance: 30 } }));
    const reactions: string[] = [];
    const precedent = setConditionGainedHook((c, id, faits) => {
      if (id === COND.inconscient) reactions.push(c.id);
      precedent?.(c, id, faits);
    });
    try {
      avancer(30);
    } finally {
      setConditionGainedHook(precedent);
    }
    expect(hasCondition(porteur(), COND.inconscient, catalogue)).toBe(false);
    expect(faitsDe(journal).filter((f) => f.genre === 'etat' && f.id === COND.inconscient)).toEqual([]);
    expect(reactions).toEqual([]);
  });

  it.each([{ lots: [3] }, { lots: [2, 1] }, { lots: [1, 1, 1] }, { lots: [8] }])(
    'à PB positifs, sans effet périodique, le décès est unique au troisième Round (lots $lots)', ({ lots }) => {
      const h = blesseDeTest(5, { id: 'h', camp: 'groupe', progression: '5e', fate: 0, criticalWounds: 4, characteristics: { endurance: 30 } });
      poserLEtat(h, COND.inconscient, 1, catalogue, { auteur: 'source', pose: { causeDInconscience: 'attaque' } });
      const { get, journal, avancer, porteur } = groupe(h);
      let ecoules = 0;
      for (const n of lots) {
        avancer(n);
        ecoules += n;
        if (ecoules < 3) {
          expect(porteur().dead).toBeFalsy();
          expect(porteur().roundsAvantMortParCritiques).toBe(3 - ecoules);
        }
      }
      expect(get().pendingCascade).toBeNull();
      expect([porteur().wounds.current, porteur().deces]).toEqual([5, { genre: 'agonie' }]);
      expect(faitsDe(journal).filter((f) => f.genre === 'mort')).toHaveLength(1);
    },
  );
});
