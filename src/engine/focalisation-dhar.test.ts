/** #7465 — un Domaine sans Vent à lui se focalise par *Dhar*. LDB 50 l.21, l.43, l.81 */
import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { focusSkillFor } from './magic';
import type { Combatant } from './types';

const cat = catalogueDuProcessus();
const avec = (spec: string) => ({ skills: [{ id: 'focalisation', spec, characteristic: 'force-mentale', advances: 10 }] }) as Combatant;
const DOMAINES = collectionDuCatalogue('domains', cat).filter((d) => d.dark || d.sorcery);
const sort = (domaine: string) => collectionDuCatalogue('spells', cat).find((s) => s.family === 'arcane' && s.domainId?.id === domaine && !s.isRitual);

it.each(DOMAINES.filter((d) => sort(d.id)).map((d) => d.id))('un Sort de %s se focalise par Dhar, pas par un autre Vent', (domaine) => {
  expect(focusSkillFor(avec('dhar'), sort(domaine)!, cat)?.spec).toBe('dhar');
  expect(focusSkillFor(avec('feu'), sort(domaine)!, cat)).toBeUndefined();
});

it('un Sort du Feu ne se focalise pas par Dhar', () => {
  expect(focusSkillFor(avec('dhar'), sort('feu')!, cat)).toBeUndefined();
});
