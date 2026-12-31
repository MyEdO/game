/** Une vie de bandit dans Chroniques (MyEdO/game#7467) : un hors-la-loi rejoint la bande du Swollen Corpse après son
 *  initiation, forme la sienne à Sanglac, y aménage un repaire, en fait un fief et monte de Chef de bande à Roi des
 *  bandits ; délaissé, son fief dépérit. Ses coups sur les routes ont leurs complications, jusqu'au chasseur de primes.
 *  Les brigands de l'IA guettent les routes où passe une proie.
 *  DSLF 098 l.5-7 ; DSLF 099 l.3-51 ; DSLF 100 l.5-9 */
import { prendLesRevenus } from '../../../src/engine/effetsDActivite';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { campagneDuJeu } from '../../../src/noyau/campagneLivree';
import { draineCascade, naitreDOffice, type PoseDe } from '../../../src/noyau/cascade.testkit';
import { clore, confirmerLeTestDuFlow, interludeAuLieu, pratiquer, issueDActivite, idDeLActivite } from '../../../src/noyau/interlude.testkit';
import { equipesEnCampagne, mefaits, ouvrirLeTour, passerLeTour } from '../../../src/noyau/equipes.testkit';
import { activiteDuVerbe } from '../../../src/noyau/verdictsDInterlude/accueil';
import { refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { createHero } from '../../../src/engine/character';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { fromBrass, toBrass } from '../../../src/engine/money';
import { drFixe, verdictFixe } from '../../../src/engine/tests.testkit';
import { testScene } from '../../../src/scenes/test-fixture';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { chroniques, contenu } from '../contenu';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie } from '../partie';
import { testOuvert } from '../../../src/noyau/testDeScene.testkit';

const AUBERGE = lieuDeTest('swollen-corpse');
const RUINE = lieuDeTest('sanglac-castle');
const BANDIT = 'hors-la-loi';

/** Le banc de Chroniques sans ses autres compagnies, dés fixés : un hors-la-loi de Niveau 2, qu'il a achevé, comme le suivant. */
function ouvrir(graine = 7): Banc {
  const banc = ouvrirLeBanc({ graine, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  const h = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: BANDIT, label: 'Bandit', seed: 1, careerLevel: 4 }), careerLevel: 2, xp: 5000 };
  Object.assign(h, withBourseMoney(h, fromBrass(4800), idsDeTest)); // de quoi payer son gîte jusqu'au dernier interlude
  banc.actions.fixerLeGroupe([h]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(chroniques))).toBeNull();
  banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id === s.compagnieDuGroupe) }));
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const bande = (banc: Banc, lieu: typeof RUINE) => banc.getState().worldMap!.places.find((p) => p.id === lieu)!.services?.find((s) => s.kind.id === 'bande-de-hors-la-loi');

/** Son Niveau après qu'il a demandé le Niveau `niveau`. */
function monter(banc: Banc, niveau: number): number {
  banc.actions.changerDeCarriere(lui(banc).id, BANDIT, niveau);
  return lui(banc).careerLevel ?? 1;
}

/** Le bandit prend l'Activité `activite`, ses choix tranchés par « oui », son Test réussi. */
function reussir(banc: Banc, activite: string): void {
  expect(refusDuChoix(banc.getState(), 'interlude', 'activite', activite, lui(banc).id)).toBeNull();
  pratiquer(banc.getState, lui(banc).id, activite);
  const poser: PoseDe = (e) => (e.kind === 'testOppose' ? 1 : undefined);
  if (!testOuvert(banc.getState())) draineCascade(banc.getState, 50, poser, () => 'oui');
  if (testOuvert(banc.getState())) confirmerLeTestDuFlow(banc, true, 3);
  draineCascade(banc.getState, 50, poser, () => 'oui');
}

const revenus = (banc: Banc) => activiteDuVerbe(lui(banc), prendLesRevenus, banc.getState().catalogue)!.id;
const refusDesRevenus = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'activite', revenus(banc), lui(banc).id)?.motif ?? null;
/** Il gagne ses Revenus, son jet réussi, et tente un coup sur les routes, la complication tirée au dé `de`, s'il en est un ;
 *  `tribut` tranche celui du Roi des bandits. Rend les Activités qui lui restent. */
function gagner(banc: Banc, de?: number, tribut: 'oui' | 'non' = 'oui'): number {
  pratiquer(banc.getState, lui(banc).id, revenus(banc));
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 10, success: verdictFixe(true), sl: drFixe(1) }));
  banc.actions.jetValider('cascade');
  const [reponses, des] = [[de === undefined ? 'non' : 'oui', tribut], [de]];
  draineCascade(banc.getState, 50, (etape) => (etape.kind === 'gainDesRevenus' ? undefined : des.shift()), () => reponses.shift());
  return banc.getState().interlude!.perHero[lui(banc).id].left;
}

describe('une vie de bandit dans Chroniques (MyEdO/game#7467)', () => {
  it('il rejoint une bande, au prix d’un délit, et perd au premier coup manqué le reste de son temps', () => {
    const banc = ouvrir();
    interludeAuLieu(banc, AUBERGE, 3);
    reussir(banc, 'rejoindre-une-bande');
    expect([bande(banc, AUBERGE)?.membres?.map((m) => m.id), lui(banc).casier?.gravite]).toEqual([[lui(banc).id], 'grave']);
    expect([gagner(banc, 3), banc.getState().interlude!.perHero[lui(banc).id].didRevenus]).toEqual([0, true]);
  });

  it('il forme la sienne, en fait un fief et monte Roi des bandits, et le perd s’il le délaisse', () => {
    const banc = ouvrir();
    const etat = () => [bande(banc, RUINE)?.niveau, bande(banc, RUINE)?.marques?.map((m) => m.id) ?? []];
    interludeAuLieu(banc, RUINE, 3);
    expect(monter(banc, 3)).toBe(2);
    pratiquer(banc.getState, lui(banc).id, 'former-une-bande', { batiment: 'bande-de-hors-la-loi' });
    reussir(banc, 'amenager-un-antre');
    reussir(banc, 'soigner-le-camp');
    clore(banc);
    interludeAuLieu(banc, RUINE, 3);
    expect([etat(), monter(banc, 3), monter(banc, 4)]).toEqual([[1, ['hors-la-loi', 'antre', 'bon-camp']], 3, 3]);
    reussir(banc, 'batir-un-fief');
    gagner(banc);
    clore(banc);
    interludeAuLieu(banc, AUBERGE, 1);
    expect([etat(), monter(banc, 4)]).toEqual([[2, ['hors-la-loi', 'antre']], 4]);
    clore(banc);
    expect(etat()).toEqual([1, ['hors-la-loi', 'antre']]);
  }, 60_000);

  it('un coup sur les routes lui coûte un homme, un tribut, son camp ou sa bande', () => {
    const banc = ouvrir();
    const effets = () => (lui(banc).activeEffects ?? []).map((e) => e.effectId);
    /** Un interlude de coup, la complication au dé `de`, son camp soigné et cinq couronnes en poche. */
    const coup = (de: number, tribut?: 'oui' | 'non') => {
      interludeAuLieu(banc, RUINE, 3);
      reussir(banc, 'soigner-le-camp');
      banc.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, fromBrass(1200), idsDeTest)) }));
      gagner(banc, de, tribut);
      const lu = { paye: toBrass(bourseOf(lui(banc))) < 1200, niveau: bande(banc, RUINE)?.niveau };
      clore(banc);
      return lu;
    };
    interludeAuLieu(banc, RUINE, 3);
    pratiquer(banc.getState, lui(banc).id, 'former-une-bande', { batiment: 'bande-de-hors-la-loi' });
    reussir(banc, 'soigner-le-camp');
    clore(banc);
    expect(coup(1)).toEqual({ paye: false, niveau: 1 });
    expect(bande(banc, RUINE)?.marques?.map((m) => m.id)).toContain('homme-perdu');
    expect(coup(7, 'oui')).toEqual({ paye: true, niveau: 1 });
    coup(2);
    expect(effets()).toContain('camp-menace');
    interludeAuLieu(banc, RUINE, 3);
    expect(refusDesRevenus(banc)).toBe('accesReserve');
    reussir(banc, 'lever-le-camp');
    expect([effets().includes('camp-menace'), refusDesRevenus(banc)]).toEqual([false, null]);
    reussir(banc, 'soigner-le-camp');
    clore(banc);
    expect(coup(8, 'non')).toEqual({ paye: false, niveau: undefined });
  }, 60_000);

  it('et finit par lui attirer un chasseur de primes, au premier combat venu', () => {
    const banc = ouvrir();
    interludeAuLieu(banc, RUINE, 3);
    gagner(banc, 9);
    clore(banc);
    expect([lui(banc).casier?.gravite, lui(banc).casier?.mandats?.length]).toEqual(['grave', 1]);
    banc.actions.lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    banc.actions.lancerLeCombat('enc-mutants');
    draineCascade(banc.getState);
    const { combatants } = banc.getState().battle!;
    expect(combatants.filter((c) => c.creatureId === 'chasseur-de-primes-dslf').map((c) => c.camp)).toEqual(['ennemis']);
    expect(combatants.find((c) => c.id === lui(banc).id)!.activeEffects?.some((e) => e.effectId === 'chasseur-aux-trousses') ?? false).toBe(false);
  }, 60_000);
});

describe('la bande d’un héros sur les routes (MyEdO/game#7728)', () => {
  it('envoie une équipe prise à ses hommes, qui détrousse ou sévit à chaque tour et lui remet sa part', () => {
    const banc = ouvrir();
    interludeAuLieu(banc, RUINE, 3);
    pratiquer(banc.getState, lui(banc).id, 'former-une-bande', { batiment: 'bande-de-hors-la-loi' });
    banc.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, fromBrass(50_000), idsDeTest)) }));
    clore(banc);
    ouvrirLeTour(banc, contenu.reglageDuTour!);
    passerLeTour(banc);
    expect([equipesEnCampagne(banc), bande(banc, RUINE)?.marques?.map((m) => [m.id, m.compte])]).toEqual([[['bandes-des-aventuriers', 2, RUINE]], [['hors-la-loi', 2]]]);
    const avant = toBrass(bourseOf(lui(banc)));
    for (let i = 0; i < 8; i++) passerLeTour(banc);
    expect(mefaits(banc).length).toBeGreaterThan(0);
    expect(toBrass(bourseOf(lui(banc)))).toBeGreaterThan(avant);
  }, 120_000);
});

describe('les brigands de Chroniques (MyEdO/game#7467)', () => {
  it('guettent une route et y tendent une embuscade à qui passe', () => {
    const o = ouvrirAuDepartRetenu(partie)(5);
    try {
      const embuscades = () => o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'embuscade' ? [fait] : []));
      for (let jour = 0; jour < 12 && !embuscades().length; jour++) jouerLeTour(o);
      const [embuscade] = embuscades();
      expect(embuscade).toBeDefined();
      expect(o.partie.etat().faitsDuTour.some(({ fait }) => fait.genre === 'ordre' && fait.numero === embuscade.numero && fait.compagnie.id === embuscade.bande.id && fait.but === 'detrousser')).toBe(true);
    } finally {
      o.partie.fermer();
    }
  }, 240_000);
});
