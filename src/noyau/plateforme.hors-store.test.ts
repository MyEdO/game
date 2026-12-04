/**
 * Le noyau sans hôte (#2817 D6, D7) : aucun store dans ce graphe de modules, donc ni plateforme posée ni
 * jeu branché.
 */
import { describe, it, expect } from 'vitest';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { enAttente, jetonNeuf, persisterLeHeros, programmer, retirerLaPlateforme } from './plateforme';
import { brancherLeJeu, debrancherLeJeu, jeuBranche } from './branchement';
import { tablesDuJeu } from './tablesDuJeu';
import { tablesPosees } from './tablesPosees';

describe('plateforme du noyau, sans hôte', () => {
  it('tout appel sans plateforme posée lève', () => {
    expect(() => programmer(() => {}, 0)).toThrow(/Plateforme absente/);
    expect(() => enAttente(jetonNeuf())).toThrow(/Plateforme absente/);
    expect(() => persisterLeHeros({ id: 'h' } as Combatant, {} as Catalogue)).toThrow(/Plateforme absente/);
    expect(() => retirerLaPlateforme()).toThrow(/Plateforme absente/);
  });
});

describe('brancherLeJeu — une pose par propriétaire', () => {
  it('une seconde pose sans retrait LÈVE, et le premier branchement reste en place', () => {
    const premier = { get: () => ({}) as JeuDuNoyau, set: () => {}, suspendre: () => {} };
    const second = { get: () => ({}) as JeuDuNoyau, set: () => {}, suspendre: () => {} };
    brancherLeJeu(premier, tablesDuJeu());
    try {
      expect(() => brancherLeJeu(second, tablesDuJeu())).toThrow(/déjà branché/);
      expect(jeuBranche()).toBe(premier);
      expect(tablesPosees()).toBe(tablesDuJeu());
    } finally {
      debrancherLeJeu();
    }
    expect(jeuBranche()).toBeNull();
  });
});
