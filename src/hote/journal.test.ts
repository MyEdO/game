import { describe, it, expect } from 'vitest';
import { applyOps } from '../engine/ops';
import { entreeDeDonnee } from '../engine/journal';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { regles, refLabel } from '../data';
import { redigerLEntree, tonDeLEntree } from './journal';

const heros = () => combattantDeTest({ id: 'h', label: 'Cobaye', kind: 'heros', items: [] });

describe('le journal rédige l’acquisition et la donnée désignée', () => {
  it('l’objet reçu par `giveTrapping` se dit par son libellé au catalogue, son nombre et sa source', () => {
    const [entree] = applyOps(heros(), [{ op: 'giveTrapping', objet: { id: 'ration' }, count: 3 }], { idNeuf: idsDeTest, rng: desDuTest, label: 'Générosité' });
    expect(redigerLEntree(entree!)).toBe(`Cobaye obtient 3× ${refLabel('trappings', { id: 'ration' })} (Générosité).`);
  });

  it('le profil personnalisé reçu se dit par son nom', () => {
    const [entree] = applyOps(heros(), [{ op: 'giveTrapping', custom: 'Babiole' }], { idNeuf: idsDeTest, rng: desDuTest, label: 'Songe' });
    expect(redigerLEntree(entree!)).toBe('Cobaye obtient Babiole (Songe).');
  });

  it('une entrée `donnee` se dit par le libellé de l’entrée qu’elle désigne, au ton neutre', () => {
    for (const r of regles) {
      const entree = entreeDeDonnee({ category: 'regles', id: r.id });
      expect(redigerLEntree(entree), r.id).toBe(r.label);
      expect(tonDeLEntree(entree), r.id).toBe('neutre');
    }
  });
});
