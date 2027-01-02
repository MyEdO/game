/** Les défenses et les poursuivants de la compagnie, sur le site et après le retour. Lustria 84 l.44-51, Lustria 85 l.27-51. */
import { describe, expect, it } from 'vitest';
import { doffice } from '../engine/resolution.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaPosition, compagnieParId } from './compagnies';
import { griefsDuMonde } from './griefs';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { refusDeFouillerLeSite, siteDuLieuEnVue, visiterLeSite } from './sites';
import { poursuitesEnVue, siteEnVue } from './siteEnVue';
import { CONSEQUENCES, FOUILLES, OBJETS, RANGEES, RUINES, carteAuSite, poserLaTableDesSites } from './sites.testkit';
import { premierTour } from './tourDeCampagne/reglage';
import { refusDeDepart } from './travelFlow';
import { poserLInventaire } from '../engine/items/pose';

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
  poserLInventaire(sauvegarde.data.party[0], objets.map((i) => (i === pris ? { ...i, grief: { ...i.grief!, poursuite: FOUILLES.sansTest as never } } : i)));
  expect(lireSave(JSON.stringify(sauvegarde), null, cat), 'un grief à une activité sans poursuite').toBe('sceneInvalide');
});

describe('un butin dont le nombre se tire', () => {
  poserLeDataset('activities', (livre) => livre.map((d) => (FOUILLES.sansTest === (d.id as string)
    ? { ...d, resolution: doffice([{ op: 'giveTrapping', objet: { id: OBJETS.or }, count: { dice: { n: 1, sides: 2 } } }]) } as typeof d : d)));

  it('attend son dé, puis clôt la fouille, dit sa conséquence une fois et éveille la poursuite du groupe', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    const b = ouvrirLeBanc({ etat: { party: [h] } });
    b.actions.entrerAuSite(RANGEES.profanee);
    b.actions.fouillerLeSite(h.id, FOUILLES.defense);
    draineCascade(b.getState, 10, () => 1);
    b.actions.fouillerLeSite(h.id, FOUILLES.sansTest);
    expect(b.getState().site?.horsCarte?.closes).toEqual([]);
    draineCascade(b.getState, 10, () => 2);
    expect(griefsDuMonde(b.getState()).map((g) => [g.objet.trappingId, g.grief.poursuite])).toEqual([[OBJETS.or, FOUILLES.poursuite], [OBJETS.or, FOUILLES.poursuite]]);
    expect(b.getState().site?.horsCarte?.closes).toEqual([FOUILLES.sansTest]);
    expect(poursuitesEnVue(b.getState()).map((p) => p.activite)).toEqual([FOUILLES.poursuite]);
    expect(b.getState().journal.filter((e) => e.sorte === 'donnee' && e.cible.id === CONSEQUENCES.or)).toHaveLength(1);
  });

  it('chez une compagnie de l’IA, pose ses griefs au membre et finit la visite', () => {
    const membre = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'r1', seed: 5 }), id: 'r1' };
    const b = ouvrirLeBanc({
      etat: {
        flags: {},
        tourDeCampagne: premierTour(0, 1),
        worldMap: carteAuSite({ rangee: RANGEES.profanee }),
        compagnies: [{ id: 'c-ia', label: 'Défricheurs', reserve: [{ heros: membre, lieu: null }], position: { lieu: RUINES }, pilotage: { profil: 'explorateurs', dernierTour: 0, expedition: { site: RUINES, fait: 0 } } }],
      },
    });
    lesDesA(1, 1, () => visiterLeSite(b.getState, b.setState as never, 'c-ia'));
    const s = b.getState();
    expect(griefsDuMonde(s).map((g) => [g.compagnie, g.objet.trappingId])).toEqual([['c-ia', OBJETS.or]]);
    expect(compagnieParId(s, 'c-ia')?.pilotage?.expedition).toEqual({ site: RUINES, fait: 0, visitee: true });
    expect(s.sitesVisites[RUINES].closes).toEqual([FOUILLES.sansTest]);
  });
});
