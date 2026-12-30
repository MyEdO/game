/** `marchandEnVue` (#3534, #4574) : l'échoppe en données. LDB 68 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { customTrapping } from '../engine/items/don';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { ItemInstance } from '../engine/types';
import { armurierDuRelais } from './marchand.testkit';
import { marchandEnVue, renvoiDeLArticle } from './marchandEnVue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** L'armurier `artisan` d'un relais, trois dagues en stock, ouvert par le héros `h` (bourse : 960 sous de cuivre),
 *  qui porte une dague et un bibelot hors catalogue (`customTrapping`). */
function echoppe(deTrop: ItemInstance[] = []) {
  const dague = itemFromTrappingById('dague', idsDeTest)!;
  const bibelot = customTrapping('Bibelot', idsDeTest);
  const { get, ouvrir } = armurierDuRelais(combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [dague, bibelot, ...deTrop] }));
  ouvrir();
  return { get, dague, bibelot };
}

describe('l’échoppe en vue, en données (#4574)', () => {
  it.each([
    ['dague', 'trappings', 'dague'],
    ['chat-doue|jeune', 'creatures', 'chat-doue'],
    ['charrette', 'vehicles', 'charrette'],
    ['belier-ade2', 'siegeEngines', 'belier-ade2'],
  ])('l’article %s se lit au Compendium sous %s (#7632)', (article, categorie, id) => {
    expect(renvoiDeLArticle(article, 'nom', catalogueDuProcessus()).renvoi).toMatchObject({ categorie, id });
  });

  it('le marchand par son id, la bourse, le prix, l’unitaire, le sous-total et les totaux en Money ; l’objet d’une possession par son id, `null` hors catalogue', () => {
    const { get, dague, bibelot } = echoppe();
    get().fenetreChoisir('marchand', 'ajouterAuPanier', 'dague');
    get().fenetreChoisir('marchand', 'ajouterAuPanier', 'dague');
    get().fenetreChoisir('marchand', 'ajouterALaVente', dague.uid);
    const m = marchandEnVue(get())!;
    const bourse = get().party[0].items!.find((it) => it.trappingId === 'bourse')!;
    const seize = { gold: 0, silver: 16, brass: 0 };
    expect(m.marchand).toBe('artisan');
    expect(m.bourse).toEqual({ gold: 4, silver: 0, brass: 0 });
    expect(m.etal.flatMap((f) => f.articles.map((a) => [a.id, a.prix]))).toEqual([['dague', seize]]);
    expect(m.panier.lignes.map(({ oter: _, ...l }) => l)).toEqual([{ id: 'dague', nom: 'Dague', qty: 2, unitaire: seize, sousTotal: { gold: 1, silver: 12, brass: 0 } }]);
    expect(m.panier.total).toEqual({ gold: 1, silver: 12, brass: 0 });
    expect(m.vente.heros.flatMap((h) => h.possessions.map(({ basculer: _, ...p }) => p))).toEqual([
      { uid: dague.uid, objet: 'dague', nom: 'Dague', uids: [dague.uid], gain: { gold: 0, silver: 4, brass: 0 }, refus: null, auLot: true },
      { uid: bibelot.uid, objet: null, nom: 'Bibelot', uids: [bibelot.uid], gain: { gold: 0, silver: 0, brass: 0 }, refus: { motif: 'sansPrix', objet: 'Bibelot' }, auLot: false },
      { uid: bourse.uid, objet: 'bourse', nom: 'Bourse', uids: [bourse.uid], gain: { gold: 0, silver: 0, brass: 1 }, refus: null, auLot: false },
    ]);
    expect(m.vente.total).toEqual({ gold: 0, silver: 4, brass: 0 });
  });

  it('un objet hors catalogue sans prix se refuse à la vente et reste à son porteur ; coté, il se vend (LDB 59 l.54, #4867)', () => {
    const cote = { ...customTrapping('Statuette', idsDeTest), valeurDeMarche: { gold: 1, silver: 0, brass: 0 } };
    const { get, bibelot } = echoppe([cote]);
    get().fenetreChoisir('marchand', 'ajouterALaVente', bibelot.uid);
    expect([get().refus?.raison, get().merchant!.sellCart ?? []]).toEqual([{ motif: 'sellRefused', raison: { motif: 'sansPrix', objet: 'Bibelot' } }, []]);
    get().fenetreChoisir('marchand', 'ajouterALaVente', cote.uid);
    expect(marchandEnVue(get())!.vente.total).toEqual({ gold: 1, silver: 0, brass: 0 });
    get().fenetreChoisir('marchand', 'vendre', true);
    const restants = get().party[0].items!.map((it) => it.uid);
    expect([restants.includes(bibelot.uid), restants.includes(cote.uid)]).toEqual([true, false]);
  });

  it('les possessions pareilles d’un héros se comptent ensemble, à part au lot ; chaque geste en met une ou en retire une (#7515)', () => {
    const pareilles = [itemFromTrappingById('dague', idsDeTest)!, itemFromTrappingById('dague', idsDeTest)!];
    const autre = { ...itemFromTrappingById('dague', idsDeTest)!, qualities: [{ id: 'raffine', value: 1 }] };
    const { get } = echoppe([...pareilles, autre]);
    const dagues = () => marchandEnVue(get())!.vente.heros[0].possessions.filter((p) => p.objet === 'dague');
    const basculer = (auLot: boolean) => {
      const { args } = dagues().find((p) => p.auLot === auLot)!.basculer;
      (get().fenetreChoisir as (...a: unknown[]) => void)(...args);
    };
    const vue = () => dagues().map((p) => [p.nom, p.uids.length, p.auLot]);
    expect(vue()).toEqual([['Dague', 3, false], ['Dague', 1, false]]);
    basculer(false);
    basculer(false);
    expect(vue()).toEqual([['Dague', 2, true], ['Dague', 1, false], ['Dague', 1, false]]);
    expect(marchandEnVue(get())!.vente.total).toEqual({ gold: 0, silver: 8, brass: 0 });
    basculer(true);
    expect(vue()).toEqual([['Dague', 2, false], ['Dague', 1, true], ['Dague', 1, false]]);
  });
});
