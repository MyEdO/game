/** Le héros vendu en esclave à Skeggi (MyEdO/game#7658) : seul engagé, il est pris quand même ; récidiviste ou Odieux, il
 *  perd ses biens, attend enchaîné au Keðja Nes, puis sert le sterk jusqu'à son rachat ou son évasion ; la partie continue.
 *  Lustria 18 l.11, l.23, l.37 ; Lustria 21 l.69-71, l.91-93 ; DSLF 095 l.5-17 */
import { seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { afterEach, describe, expect, it } from 'vitest';
import { estDetention, flowFromEffects, PA_PER_CO, toBrass } from '../../../src/noyau';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { lesDesA } from '../../../src/noyau/battleRng.testkit';
import { refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { pratiquer } from '../../../src/noyau/interlude.testkit';
import { bourseOf } from '../../../src/engine/bourse';
import { poserLesDes } from '../../../src/engine/desDesTests.testkit';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import type { Gravite } from '../../../src/data/schemas/grammaire/justice';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import { leGroupeALaTour, leGroupeEnSceneALaTour, rechargerAvec, type Ouverte } from './skeggi.testkit';
import { idDuTest, testOuvert } from '../../../src/noyau/testDeScene.testkit';
import { testEtendu } from '../../../src/noyau/testEtendu.testkit';

const JOUR = 24 * 60;
let x: Ouverte;
afterEach(() => x.partie.fermer());
const s = () => x.partie.etat();
const jouerUnTour = () => {
  seulsAuPays(x.partie, ['bande-du-sterk']);
  drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
};
const captif = () => s().detenus.filter(estDetention).find((d) => d.compagnie === s().compagnieDuGroupe);
const jetOuvert = (): ['cascade' | 'cascadeEnBande', string] | null => {
  const etendu = testEtendu(s());
  return testOuvert(s()) ? ['cascade', idDuTest(s())] : etendu && ['cascadeEnBande', etendu.actorId];
};
/** Joue les Tests ouverts, aux dés posés. */
const jeter = () => {
  for (let f = jetOuvert(); f; f = jetOuvert()) {
    x.partie.envoyer({ type: 'jetLancer', args: f });
    x.partie.envoyer({ type: 'jetValider', args: ['cascade'] });
  }
};
const jouer = (effets: Parameters<typeof flowFromEffects>[0]) => {
  expect(x.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }).refus).toBeUndefined();
  jeter();
};
const surLui = (...ops: GameOp[]) => jouer([{ type: 'ops', on: 'heros', heroId: s().party[0].id, ops }]);

/** Le héros seul, à la tour d'Eriksson, en scène, déjà condamné `fois` fois, pris pour un délit de gravité `gravite` ;
 *  la Blessure critique d'une bagarre perdue (`poserLesDes`, le jeu ouvert) le touche au bras et ne saigne pas (rangée 11-20). CRB 038 l.130 */
function pris(gravite: Gravite, fois = 0): string {
  x = leGroupeEnSceneALaTour();
  poserLesDes({ 'corps-a-corps': 99 });
  const [{ id }] = s().party;
  for (let n = 0; n < fois; n++) surLui({ op: 'delit', gravite: 'mineur' }, { op: 'delitSolde', issue: 'coupable' });
  surLui({ op: 'delit', gravite, flagrant: true }, { op: 'rangeeDeTable', table: { id: 'sanction-du-guet' }, value: 1 });
  if (s().pendingCascade) lesDesA(5, 14, () => draineCascade(x.partie.etat, 50, poseSansEffet));
  return id;
}
/** Une semaine d'interlude du captif, où il pratique `activite`. */
function semaine(id: string, activite: string): void {
  jouer([{ type: 'interlude', semaines: 1 }]);
  draineCascade(x.partie.etat, 50, poseSansEffet);
  if (s().interlude!.phase === 'achats') x.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
  pratiquer(x.partie.etat, id, activite);
  jeter();
  draineCascade(x.partie.etat, 50, poseSansEffet);
}
const clore = () => { x.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] }); draineCascade(x.partie.etat, 200, poseSansEffet); expect(s().interlude).toBeNull(); };

describe('le héros vendu en esclave à Skeggi (MyEdO/game#7658)', () => {
  it.each([['grave', 0, 'chain-rock'], ['odieux', 0, 'kedja-nes'], ['modere', 1, 'kedja-nes']] as const)(
    'seul engagé, pris pour un délit %s après %i condamnation(s), il est enchaîné : %s', (gravite, fois, lieu) => {
      const id = pris(gravite, fois);
      expect([s().party, captif()?.heros.id, captif()?.lieu.lieu, captif()?.terme]).toEqual([[], id, lieu, s().gameTime + 7 * JOUR]);
      if (lieu === 'kedja-nes') expect([captif()!.heros.items!.filter((i) => i.money === undefined), toBrass(bourseOf(captif()!.heros)), captif()!.gravite]).toEqual([[], 0, gravite]);
      expect(s().partyWiped).toBeFalsy();
    }, 60_000);

  it('de la Pierre aux Chaînes, il revient au groupe à son terme', () => {
    const id = pris('grave');
    jouerUnTour();
    expect([s().detenus.length, s().party.map((h) => h.id)]).toEqual([0, [id]]);
  }, 120_000);

  it('du Keðja Nes, il passe au sterk sans être libre ; la partie se recharge, ses tours se résolvent, il se rachète', () => {
    const id = pris('odieux');
    jouerUnTour();
    x = rechargerAvec(x, (data) => data);
    expect(captif()).toMatchObject({ heros: { id }, geole: 'maitre', gravite: 'odieux', amende: 10 * PA_PER_CO, lieu: { lieu: 'tour-d-eriksson', etablissement: 'thralls-du-sterk' } });
    expect(captif()!.terme).toBeUndefined();
    jouerUnTour();
    expect([s().party, captif()?.geole]).toEqual([[], 'maitre']);
    poserLesDes({ 'corps-a-corps': 1, resistance: 1 });
    semaine(id, 'servir-le-sterk');
    const pecule = toBrass(bourseOf(captif()!.heros));
    expect(pecule).toBeGreaterThanOrEqual(2 * PA_PER_CO);
    clore();
  }, 180_000);

  it('qui renie sa dette est pris le premier du mois : il perd ses biens et son prêt, et finit chez le sterk', () => {
    x = leGroupeALaTour();
    const [{ id }] = s().party;
    surLui({ op: 'dette', montant: 5 * PA_PER_CO, pret: { creancier: 'Prêteuse', interet: 60 } });
    x.partie.envoyer({ type: 'fenetreFermer', args: ['butin'] });
    surLui({ op: 'refuserLePret', refus: 'dette' });
    x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
    for (let n = 0; n < 7 && !captif(); n++) jouerUnTour();
    expect([s().party, captif()?.heros.id, captif()?.lieu.lieu, toBrass(bourseOf(captif()!.heros)), captif()!.heros.activeEffects?.some((e) => e.pret)]).toEqual([[], id, 'kedja-nes', 0, false]);
    for (let n = 0; n < 2 && captif()?.geole !== 'maitre'; n++) jouerUnTour();
    expect(captif()).toMatchObject({ geole: 'maitre', amende: 10 * PA_PER_CO });
  }, 180_000);

  /** Le récidiviste d'un délit Modéré, chez le sterk. */
  const thrall = () => { const id = pris('modere', 1); jouerUnTour(); return id; };

  it('racheté dix couronnes, il revient au groupe', () => {
    const id = thrall();
    jouer([{ type: 'ops', on: 'heros', heroId: id, ops: [{ op: 'money', montant: { brass: 11 * PA_PER_CO } }] }]);
    semaine(id, 'payer-l-amende');
    clore();
    expect([s().detenus, s().party.map((h) => h.id), s().party[0].casier?.horsLaLoi]).toEqual([[], [id], undefined]);
  }, 120_000);

  it('évadé, il revient au groupe, hors la loi et recherché', () => {
    const id = thrall();
    poserLesDes({ discretion: 1, escamotage: 1 });
    semaine(id, 'evasion');
    const [heros] = s().party;
    expect([s().detenus, heros?.id, heros?.casier?.horsLaLoi, heros?.casier?.mandats?.length]).toEqual([[], id, ['tour-d-eriksson'], 1]);
  }, 120_000);

  it('au Keðja Nes, il ne sert encore personne', () => {
    const id = pris('odieux');
    jouer([{ type: 'interlude', semaines: 1 }]);
    draineCascade(x.partie.etat, 50, poseSansEffet);
    expect(['servir-le-sterk', 'evasion'].map((a) => refusDuChoix(s(), 'interlude', 'activite', a, id)?.motif ?? null)).toEqual(['accesReserve', null]);
  }, 60_000);
});
