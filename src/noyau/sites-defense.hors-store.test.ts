/** Les défenses et les poursuivants de la compagnie, sur le site et après le retour. Lustria 84 l.44-51, 85 l.27-51. */
import { expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { poursuitesEnVue, refusDeFouillerLeSite, siteDuLieuEnVue, siteEnVue } from './sites';
import { FOUILLES, RANGEES, poserLaTableDesSites } from './sites.testkit';
import { refusDeDepart } from './travelFlow';

poserLaTableDesSites(true);

it('franchit la garde, règle la poursuite locale, puis doit protéger la colonie et la prochaine expédition', () => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
  const b = ouvrirLeBanc({ etat: { party: [h] } });
  const jouer = (id: string, de = 1) => {
    b.actions.fouillerLeSite(h.id, id);
    draineCascade(b.getState, 10, () => de);
  };
  const poursuites = () => poursuitesEnVue(b.getState()).map((p) => p.activite);
  b.actions.entrerAuSite(RANGEES.profanee);
  expect(siteEnVue(b.getState())?.fouilles.map((f) => f.activite)).toEqual([FOUILLES.defense, FOUILLES.sansTest]);
  jouer(FOUILLES.defense, 99);
  expect(b.getState().party[0].conditions).toContainEqual(expect.objectContaining({ id: 'extenue' }));
  expect(refusDeFouillerLeSite(b.getState(), h.id, FOUILLES.sansTest)).toEqual({ motif: 'defensesAFranchir' });
  jouer(FOUILLES.defense);
  jouer(FOUILLES.sansTest);
  expect(poursuites()).toEqual([FOUILLES.poursuite]);
  expect(siteDuLieuEnVue(b.getState())?.refus).toEqual({ motif: 'poursuivantsASemer' });
  b.actions.quitterLeSite();
  expect(b.getState().site).not.toBeNull();
  const sauvegarde = snapshotSave(b.getState(), 'maintenant');
  const cat = b.getState().catalogue;
  const relue = lireSave(JSON.stringify(sauvegarde), null, cat);
  if (typeof relue === 'string') throw new Error(relue);
  b.setState(chargerLaSave(relue, cat).etat);
  jouer(FOUILLES.poursuite, 99);
  b.actions.quitterLeSite();
  expect(poursuites()).toEqual([]);
  const ici = lieuDeTest('comptoir');
  b.setState((s) => ({
    worldMap: {
      id: 'm', label: 'Carte', routes: [],
      places: [{ id: ici, label: ici, scene: { id: ici }, pos: { x: 1, y: 1 }, croissance: { id: 'colonie' } }],
    },
    ...avecLaPosition(s, { lieu: ici }),
  }));
  expect(poursuites()).toEqual([FOUILLES.assaut]);
  expect(refusDeDepart(b.getState(), 'route', 'pied')).toEqual({ motif: 'poursuivantsASemer' });
  jouer(FOUILLES.assaut);
  b.actions.entrerAuSite(RANGEES.ensevelie);
  expect(poursuites()).toEqual([FOUILLES.expedition]);
  jouer(FOUILLES.expedition);
  expect(poursuites()).toEqual([]);
  const objets = sauvegarde.data.party[0].items!;
  const [pris] = objets.filter((i) => i.grief);
  sauvegarde.data.party[0].items = objets.map((i) => (i === pris ? { ...i, grief: { ...i.grief!, poursuite: FOUILLES.sansTest as never } } : i));
  expect(lireSave(JSON.stringify(sauvegarde), null, cat), 'un grief à une activité sans poursuite').toBe('sceneInvalide');
});
