import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { maneuvers, rendus } from './index';

describe('rendus.json — le catalogue des rendus des coups et des incantations (#3771)', () => {
  it('un projectile vole à sa vitesse sur sa cloche ; sans projectile, ni l’une ni l’autre', () => {
    const fautes = rendus.filter((r) => (r.projectile !== undefined) !== (r.vitesseMs !== undefined) || (r.projectile !== undefined) !== (r.cloche !== undefined)).map((r) => r.id);
    expect(fautes).toEqual([]);
  });

  it('chaque engin de siège du catalogue déclare un rendu', () => {
    const sansRendu = collectionDuCatalogue('siegeEngines', catalogueDuProcessus()).filter((engin) => !engin.rendu).map((engin) => engin.id);
    expect(sansRendu).toEqual([]);
  });

  it('chaque manœuvre de zone du catalogue déclare un rendu', () => {
    const deZone = maneuvers.filter((manoeuvre) => ['zone', 'adversairesAutour', 'toutAutour'].includes(manoeuvre.ciblage));
    const sansRendu = deZone.filter((manoeuvre) => !manoeuvre.rendu).map((manoeuvre) => manoeuvre.id);
    expect(sansRendu).toEqual([]);
  });
});
