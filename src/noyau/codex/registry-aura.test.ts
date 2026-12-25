import { describe, it, expect } from 'vitest';
import { categoryByKey } from './registry';

/** ADE3 71 l.15-67 */
describe('Codex — la fiche d’un Trait de compagnon dit son aura et son espèce', () => {
  it.each([
    ['compagnon-duperie', 'renards', 'Baratiner', 'Intrigant'],
    ['compagnon-divination', 'hiboux', 'Visions sacrées', 'Sixième sens'],
    ['compagnon-perception', 'hermines', 'Œil du chasseur', 'Discret'],
    ['compagnon-resilience', 'blaireaux', 'Robuste', 'Persévérant'],
    ['compagnon-discretion', 'chats', 'Chat de gouttière', 'Nomade'],
    ['compagnon-transformation', 'corbeaux', 'Flairer les ennuis', 'Maître en déguisement'],
  ])('%s', (id, espece, un, deux) => {
    const rangees = categoryByKey('traits')!.items.find((i) => i.id === id)!.sections!.flatMap((s) => s.rows ?? []);
    expect(rangees).toContainEqual(expect.objectContaining({ t: 'ref', category: 'especes', id: espece }));
    expect(rangees).toContainEqual({ t: 'text', text: `projette une aura à 4 mètres à la ronde sur son maître : gagne le Talent ${un} ; gagne le Talent ${deux}` });
  });
});
