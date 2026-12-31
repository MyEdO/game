import { describe, expect, it } from 'vitest';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import { cat, rectangle, maison, batir, aireDes, type Ajout } from '../../../bati.testkit';

const perron = { type: 'passerelle' as const, cote: 2, x: 0, niveau: 1, portee: 2.6, largeurM: 3, escalier: 'droite' as const, palier: true as const, matiere: 'ashlar' as const, graine: 3 };
const porteur = (champs: Partial<typeof perron> = {}) => maison('halle', rectangle(4, 4, 24, 14), [{ ...perron, ...champs }] as Ajout[]);

describe('un perron de pierre', () => {
  it('monte de la rue à une porte cintrée de l’étage, par une volée où deux corps se croisent', () => {
    const { plans } = batir(60, [porteur()]);
    const baies = plans.flatMap((p) => p.planchers.flatMap((c) => c.parois.flatMap((q) => q.baies.filter((b) => b.passage.includes('balcon')))));
    expect(baies.length).toBeGreaterThan(0);
    const volees = plans.flatMap((p) => p.volees.filter((v) => v.bois));
    expect(volees).toHaveLength(1);
    expect(volees[0].haut).toBeCloseTo((porteur().batisseur as { story: number }).story, 0);
  });
  it('se bâtit de pierre de taille, où un palier de planches n’en a pas', () => {
    const { matiere: _, ...bois } = perron;
    const taille = (ajout: Ajout) => aireDes(batir(60, [maison('halle', rectangle(4, 4, 24, 14), [ajout])]), 'ashlar');
    expect(taille(perron as Ajout) - taille(bois as Ajout)).toBeGreaterThan(40);
  });
  it('est un palier, d’au moins la profondeur de son escalier', () => {
    const recu = (champs: Partial<Record<keyof typeof perron, unknown>>) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(porteur(champs as Partial<typeof perron>))).success;
    expect([recu({}), recu({ palier: undefined }), recu({ portee: 1.4 }), recu({ portee: 1.4, matiere: undefined })]).toEqual([true, false, false, true]);
  });
});
