/**
 * Fiche du Codex d'une Activité. À Compétence libre (`freeSkill`, EDOC 053 l.46) : la liste ÉDITÉE se lit
 * sur la fiche, une rangée-référence par Compétence, comme la liste `skills` du Test posté. De fourrage :
 * la prose et la source du cœur joué. CRB 030 l.25-27
 */
import { describe, it, expect } from 'vitest';
import { resolution } from '../../engine/resolution.testkit';
import { categoryByKey, codexLookupById } from './registry';
import { activityById } from '../../engine/activities';
import { avecActivite } from '../../engine/activiteMer.testkit';
import { refLabel } from '../../data';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer } from '../../data/schemas/catalogue/catalogue';

const ficheDePratiquer = () => categoryByKey('activities')!.items.find((i) => i.id === 'pratiquer-competence')!;

describe('Codex — Activité : la liste `resolution.test.libre` éditée se lit sur la fiche', () => {
  it('Pratiquer une Compétence : la section « Compétence libre » rend la liste posée au seam `setDataset`', () => {
    const liste = [{ id: 'metier', spec: 'forgeron' }, { id: 'escalade' }];
    const section = avecActivite({ ...activityById('pratiquer-competence')!, resolution: resolution({ libre: liste, difficulty: 'intermediaire' }) },
      () => ficheDePratiquer().sections?.find((s) => s.title === 'Compétence libre'));
    expect(section?.rows).toEqual([
      { t: 'ref', category: 'skills', id: 'metier', label: refLabel('skills', liste[0]), show: refLabel('skills', liste[0]) },
      { t: 'ref', category: 'skills', id: 'escalade', label: refLabel('skills', liste[1]), show: refLabel('skills', liste[1]) },
    ]);
  });
});

describe('Codex — Activité de fourrage : la fiche rend la prose du cœur joué (CRB 030 l.25-27)', () => {
  const cles = (['4e', '5e'] as const).flatMap((coeur) => [true, false].map((outils) => ({ coeur, outils })));
  it.each(cles)('$coeur, « fourrage-outils » $outils', ({ coeur, outils }) => {
    const cat = composer(BIBLIOTHEQUE, { coeur, regles: { 'fourrage-outils': outils } });
    const fourrages = collectionDuCatalogue('activities', cat).filter((a) => a.fourrage && !a.rendement && a.source.book !== 'lustria').map((a) => a.id);
    expect(fourrages).toEqual(['chasser-et-pecher', 'pieger', 'approvisionnement']);
    for (const id of fourrages) {
      const fiche = codexLookupById('activities', id, BIBLIOTHEQUE, cat);
      const rendDuCrb = fiche?.desc?.includes('Success rewards a Character with enough food for themselves, along with one other for each SL after the first.');
      expect([rendDuCrb, fiche?.source?.book === 'CRB'], id).toEqual([coeur === '5e', coeur === '5e']);
    }
  });
});
