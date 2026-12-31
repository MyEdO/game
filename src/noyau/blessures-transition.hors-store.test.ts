/**
 * Le propriétaire de l'état hors du web (`proprietaireDuJeu.ts`) applique la transition du jeu après chaque
 * écriture : le maximum des Blessures suit ses porteurs (LDB 06 l.682, LDB 48 l.23), à chaque chemin de combattant
 * de l'état, et le courant suit le delta (LDB 48 l.27).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyMutation } from './corruptionFlow';
import { seedBattleRng } from './battleRng';
import { CHEMINS_NOMMES, lireAuChemin, poserAuChemin } from './combattantsDeLEtat.testkit';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import * as caracteristiques from '../engine/characteristics';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { ActiveEffect, Combatant } from '../engine/types';
import { touchActors } from './combatOrParty';
import { ecrireActeur } from './monde/combatants';
import { ID_DE_PORTEUR, PORTEURS } from '../engine/porteursDePassifs.testkit';
import { createHero } from '../engine/character';
import { resetData, setDataset } from '../data/overrides';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const plus3 = () => [{ op: 'attrMod' as const, attr: 'wounds' as const, mod: 3 }];

afterEach(() => resetData());

describe('écriture du store : le maximum suit, à chaque chemin de combattant de l’état', () => {
  describe.each(CHEMINS_NOMMES)('%s', (_, chemin) => {
    it.each(PORTEURS)('%s posé sans réconciliation', (_n, _champ, poser) => {
      const c = blesseDeTest(10, { camp: 'groupe' });
      poser(c, plus3());
      banc.recomposerSurLaBase();
      banc.setState(poserAuChemin(banc.getState(), chemin, c));
      expect(lireAuChemin(banc.getState(), chemin).wounds).toMatchObject({ max: 15, current: 13 });
    });
  });
});

describe('mutation de Corruption (LDB 19 l.76, l.83) : la transition réconcilie le porteur muté', () => {
  it('la dernière étape à table attache la mutation : le maximum et le courant du héros suivent', () => {
    setDataset('mutations', [...collectionDuCatalogue('mutations', catalogueDuProcessus()), { id: ID_DE_PORTEUR, type: 'mutations', label: 'Mutation de test', desc: '', kind: 'physique', passive: plus3() }]);
    setDataset('mutationTables', collectionDuCatalogue('mutationTables', catalogueDuProcessus()).map((t) => ({ ...t, entries: [{ id: ID_DE_PORTEUR, min: 1, max: 100 }] })) as never);
    banc.recomposerSurLaBase();
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 4 });
    h.corruption = 6;
    banc.setState({ party: [h] });
    const { max, current } = banc.getState().party[0].wounds;
    seedBattleRng(5);
    applyMutation(banc.getState, banc.setState, banc.getState().party[0]);
    draineCascade(banc.getState);
    const heros = banc.getState().party[0];
    expect(heros.mutations?.map((m) => m.id)).toEqual([ID_DE_PORTEUR]);
    expect(heros.wounds).toMatchObject({ max: max + 3, current: current + 3 });
  });
});

describe('la transition ne réconcilie que ce que l’écriture a remplacé, à chaque niveau du chemin', () => {
  const plus5: ActiveEffect = { label: 'Plus 5', bonus: 0, duration: { scale: 'permanent' }, attrMods: { wounds: 5 } };
  const membre = (id: string) => ({ heros: combattantDeTest({ id, label: id, camp: 'groupe' }), lieu: null });
  const vus = (corps: () => void): string[] => {
    const espion = vi.spyOn(caracteristiques, 'blessuresReconciliees');
    corps();
    const ids = espion.mock.calls.map(([c]) => c.id);
    espion.mockRestore();
    return ids;
  };

  it('le membre de la série d’attaques subies muté en place puis notifié par touchActors voit son maximum recalé', () => {
    const combattant = combattantDeTest({ id: 'm', label: 'M' });
    banc.setState({ serieSubie: { assaillant: combattantDeTest({ id: 'a', label: 'A' }), cibleId: 'm', restantes: 2, membre: { combattant, poste: { role: 'x', registre: 'crew' } } } });
    const { max } = banc.getState().serieSubie!.membre!.combattant.wounds;
    banc.getState().serieSubie!.membre!.combattant.activeEffects!.push(plus5);
    banc.setState(touchActors(banc.getState()));
    expect(banc.getState().serieSubie!.membre!.combattant.wounds.max).toBe(max + 5);
  });

  it('un combattant de la file muté en place puis notifié par la seule bataille recopiée voit son maximum recalé', () => {
    const chemin = CHEMINS_NOMMES.find(([nom]) => nom === 'battle.combatants.[]')![1];
    banc.setState(poserAuChemin(banc.getState(), chemin, combattantDeTest({ id: 'f', label: 'F' })));
    const { max } = lireAuChemin(banc.getState(), chemin).wounds;
    lireAuChemin(banc.getState(), chemin).activeEffects!.push(plus5);
    banc.setState((s) => ({ battle: { ...s.battle! } }));
    expect(lireAuChemin(banc.getState(), chemin).wounds.max).toBe(max + 5);
  });

  it('une écriture qui remplace un membre d’une compagnie ne réconcilie ni ses voisins ni les autres compagnies', () => {
    banc.setState((s) => ({ compagnies: [
      ...s.compagnies,
      { id: 'c1', label: 'C1', position: { lieu: lieuDeTest('lieu-de-fixture') }, reserve: [membre('r1'), membre('r1b')] },
      { id: 'c2', label: 'C2', position: { lieu: lieuDeTest('lieu-de-fixture') }, reserve: [membre('r2')] },
    ] }));
    const heros = (id: string): Combatant => banc.getState().compagnies.flatMap((c) => c.reserve).find((m) => m.heros.id === id)!.heros;
    const { max } = heros('r1').wounds;
    const ids = vus(() => banc.setState((s) => ecrireActeur(s, 'r1', (h) => ({ ...h, activeEffects: [...(h.activeEffects ?? []), plus5] }))));
    expect(heros('r1').wounds.max).toBe(max + 5);
    expect(ids).toContain('r1');
    expect(ids).not.toContain('r1b');
    expect(ids).not.toContain('r2');
  });
});
