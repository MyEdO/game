import { describe, expect, it } from 'vitest';
import { enregistrerEntree } from '../data/atelierDuCodex';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composerLaComposition } from '../data/schemas/catalogue/composition';
import { mangerLaCale } from '../engine/provisions';
import { vivresAchetables } from './portFlow';
import { newOp } from './valeursNeuves';
import type { CampaignVessel } from './etat';

const BISCUITS = 'ration-biscuits-de-mer';
const cat = catalogueDuProcessus();
const fiche = cat['sea-navigation.json']!;
const { vivresDeCale } = fiche.longsVoyages;
const avecLesVivres = (vivres: typeof vivresDeCale) =>
  enregistrerEntree('seaNavigation', { ...fiche, longsVoyages: { ...fiche.longsVoyages, vivresDeCale: vivres } }, 0, [], cat);
const composee = (bibliotheque: Parameters<typeof composerLaComposition>[0]) => {
  const c = composerLaComposition(bibliotheque, cat.composition);
  if (!c.ok) throw new Error(JSON.stringify(c.refus));
  return c.catalogue;
};

/** MDG 76 l.5, l.29 */
describe('les vivres de la cale après une édition de la fiche de navigation (#4560)', () => {
  it('retirer un vivre qu’un événement de mer désigne est refusé, l’événement nommé', () => {
    const refus = avecLesVivres(vivresDeCale.filter(({ id }) => id !== BISCUITS));
    expect(refus).toMatchObject({ ok: false, erreurs: expect.arrayContaining([expect.stringContaining('vaisseau-de-pestiferes')]) });
  });

  it('le port, l’ordre des repas et la valeur neuve de l’op suivent la même liste éditée', () => {
    const inverse = [...vivresDeCale].reverse();
    const r = avecLesVivres(inverse);
    if (!r.ok) throw new Error(r.erreurs.join('\n'));
    const edite = composee(r.bibliotheque);
    const navire = { rationsDEscale: 12 } as CampaignVessel;
    const lots = vivresDeCale.map(({ id }) => ({ vivre: id, rations: 1, entre: 0 }));
    for (const [catalogue, vivres] of [[cat, vivresDeCale], [edite, inverse]] as const) {
      const ids = vivres.map(({ id }) => id);
      expect(vivresAchetables(navire, 1, catalogue).map(({ id }) => id)).toEqual(ids);
      expect(mangerLaCale(lots, 1, ids.length, 0, catalogue).repas).toEqual(ids);
      expect(newOp('provisions', catalogue)).toMatchObject({ vivre: { id: ids[0] } });
    }
  });
});
