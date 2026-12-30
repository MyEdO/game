/** La Palissade de Skeggi se défend derrière sa Fortification bâtie (Lustria 86 l.48 ; MyEdO/game#6075) : son assaut se joue par l'IA dans ses deux camps sur le plateau de
 *  l'enceinte, dont le chemin de ronde met à couvert et en hauteur. */
import { describe, expect, it } from 'vitest';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { paquetDuJeu } from '../../../src/noyau';
import { jouerUnAssaut } from '../../../src/hote/assaut.testkit';
import { hydratePoste } from '../../../src/engine/items/postes';
import { abriDuRempart } from '../../../src/noyau/monde/rempart.testkit';
import { contenu, partie } from '../skeggi';

describe('la Fortification de la Dodvakt en combat', () => {
  it('son chemin de ronde, où l’on monte de l’intérieur, met ses défenseurs à couvert et en hauteur', () => {
    const enceinte = paquetDuJeu(contenu.campagnes[0]).scenes.find((s) => s.id === 'skeggi-enceinte')!;
    expect(abriDuRempart(enceinte, { rempart: { x: 11, y: 20, z: 1 }, dehors: { x: 11, y: 26 }, dedans: enceinte.entryPoints!.dedans }))
      .toEqual({ hauteurM: 2, auRempart: { blocked: false, cover: 'totale' }, dehors: { blocked: false, cover: 'none' }, seMonte: true });
  });

  it('la bande du sterk l’assaille au bélier : la porte forcée, la garnison derrière ses pieux', () => {
    const assaut = jouerUnAssaut(partie, {
      lieu: lieuDeTest('stockade'),
      graine: 11,
      camps: ({ data }) => {
        const de = (faction: string) => data.compagnies!.filter((c) => c.faction === faction);
        const [bande] = de('bande-du-sterk');
        data.possessions = [...data.possessions ?? [], { nature: 'engin', uid: 'belier', ownerId: bande.reserve[0].heros.id, location: { kind: 'avec-son-proprietaire' }, items: [], exemplaire: hydratePoste({ engin: { id: 'belier-ade2' } }, 'belier-piece').item }];
        return [[...de('bande-du-sterk'), ...de('defricheurs-de-la-baie')], de('dodvakt').slice(0, 1)];
      },
    });
    expect(assaut).toMatchObject({ scene: 'skeggi-enceinte', effectifs: [15, 4], issue: 'porteForcee' });
  }, 90_000);
});
