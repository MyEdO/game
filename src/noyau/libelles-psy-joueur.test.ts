/**
 * Le joueur lit un état psychologique par son LIBELLÉ, jamais par son id (fiche
 * `user-doctrine-ids-stables-labels-affichage`) : le fait `psychologie` d'une affliction où l'on tombe ou dont on
 * sort, tel que l'hôte le rédige. Le verrou de la classe est le paramètre typé de `t()` (`i18n.test.ts`) ; ici, le
 * rendu réel, joué sur toutes les entrées.
 */
import { describe, it, expect } from 'vitest';
import { psychologies, refLabel } from '../data';
import { entreeDeFait } from '../engine/faits';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { redigerLEntree } from '../hote/journal';

describe('fait `psychologie` rédigé : le libellé, jamais l’id', () => {
  const h = combattantDeTest({ id: 'h', label: 'H' });
  for (const p of psychologies.filter((x) => !x.label.includes(x.id))) {
    it.each([1, -1] as const)(`${p.id} (%s)`, (valeur) => {
      const texte = redigerLEntree(entreeDeFait(h, { genre: 'psychologie', cible: 'h', camp: 'groupe', id: p.id, valeur })) ?? '';
      expect(texte).toContain(refLabel('psychologies', { id: p.id }));
      expect(texte).not.toContain(p.id);
    });
  }
});
