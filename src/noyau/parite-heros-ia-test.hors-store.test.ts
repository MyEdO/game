/**
 * Un même Test, deux conducteurs : le héros (sa fenêtre) et l'IA (la fenêtre de son geste jouée d'office) jettent la même valeur de Test (`testValue`, LDB 16 l.125) et affrontent la même cible. Héros et ennemi à
 * caractéristiques égales, Sonné ×3 l'un et l'autre. Le dé de l'IA est posé sur la cible du héros
 * (réussite), puis juste au-dessus (échec).
 */
import { projeterLesEtats } from '../engine/conditions';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { openAttackCascade } from './combat/attaque';
import { actionALaClotureDeLaFrenesie, deDeCombat, franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import { isFrenzied } from '../engine/psychology';
import { tavernGameValue } from './tavernFlow';
import { findTavernGameById } from '../engine/tavernGame';
import type { Combatant } from '../engine/types';
import { jouerPourLIA } from './piloteDeCascade';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fixtureText } from '../i18n/fixtureText';

/** Le trait de fixture qui permet d'entrer en Frénésie. */
const FRENETIQUE = 'frenetique-de-la-fixture';
const avecLeFrenetique = (cat: Catalogue): Catalogue => {
  const base = livreDe(cat);
  return catalogueDeTest({ ...base, 'traits.json': [...(base['traits.json'] ?? []), { id: FRENETIQUE, type: 'traits', label: 'Frénétique de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, capabilities: { frenzyCapable: true } }] as never });
};
const CAT = avecLeFrenetique(catalogueDuBanc(SANS_DEROUTE));

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const g = () => banc.getState();

/** Héros et ennemi au contact, mêmes caractéristiques et mêmes talents, Sonné ×3 l'un et l'autre. */
function jumeauxSonnes(): { H: Combatant; E: Combatant } {
  seedBattleRng(1); // le dé constant du geste précédent départagerait sans fin les Initiatives
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const caracs = { ...H.characteristics, 'force-mentale': 60, dexterite: 60 };
  for (const c of [H, E]) {
    c.characteristics = { ...caracs };
    c.talents = [];
    projeterLesEtats(c, [{ id: 'sonne', value: 3 }]);
  }
  return { H, E };
}

/** Le tour de l'IA jumelle du héros, capable de Frénésie, Sonnée ×3 ou non, à 11 cases du héros (aucune frappe ce
 *  tour, avec ou sans Frénésie), aux dés de combat `de` : l'Action à la clôture de son Test, et sa Frénésie. */
function tourDeLIA(de: number, sonne: boolean): { actionALaCloture: boolean | undefined; frenetique: boolean } {
  const { H, E } = jumeauxSonnes();
  if (!sonne) projeterLesEtats(E, []);
  E.traits = [{ id: FRENETIQUE }];
  E.pos = { x: H.pos!.x + 11, y: H.pos!.y };
  banc.setState({ battle: { ...g().battle! } });
  deDeCombat(de);
  const actionALaCloture = actionALaClotureDeLaFrenesie(banc, () => jouerLeTourDeLIA(banc, H.id, E.id));
  return { actionALaCloture, frenetique: isFrenzied(reluDans(g, E)) };
}

/** L'issue du premier Test que le `geste` de l'IA `E`, à son tour, joue aux dés de combat `de`. */
function premierJetDeLIA(de: number, E: Combatant, geste: () => unknown): boolean {
  const b = g().battle!;
  banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), log: [] } });
  deDeCombat(de);
  jouerPourLIA(g, E.id, () => { geste(); });
  const jet = g().battle!.log.map((e) => e.entree).find((e) => e.sorte === 'jet');
  if (jet?.sorte !== 'jet') throw new Error('l’IA n’a joué aucun Test');
  return jet.reussi === true;
}

/** La cible du héros porte les −30 de Sonné ×3 ; l'IA réussit au dé égal à cette cible et échoue juste au-dessus. */
function memeCible(cibleHeros: number, attendue: number, ia: (de: number) => boolean): void {
  expect(cibleHeros, 'cible du héros : 60 −30 Sonné, plus la Difficulté').toBe(attendue);
  expect(ia(cibleHeros), `dé ${cibleHeros} : réussite sur la cible du héros`).toBe(true);
  expect(ia(cibleHeros + 1), `dé ${cibleHeros + 1} : échec au-dessus de la cible du héros`).toBe(false);
}

beforeEach(() => { banc.setState({ battle: null, pendingCascade: null }); });

describe('même Test, héros et IA Sonnés ×3 : même cible (LDB 16 l.125)', () => {
  it('entrée en Frénésie : un Test de Force Mentale, donc l’Action, que le Sonné n’a pas — ni le héros ni l’IA n’entrent (LDB 21 l.31 ; LDB 13 l.106 ; LDB 16 l.125)', () => {
    const { H } = jumeauxSonnes();
    H.traits = [{ id: FRENETIQUE }];
    g().entrerEnFrenesie();
    expect(g().pendingCascade, 'le héros Sonné a ouvert le Test d’entrée en Frénésie').toBeNull();
    expect(tourDeLIA(1, true).actionALaCloture, 'l’IA Sonnée a ouvert le Test d’entrée en Frénésie').toBeUndefined();
  });

  it('entrée en Frénésie hors Sonné : héros et IA jettent la même cible, et le Test prend l’Action de l’un et de l’autre (LDB 21 l.31 ; LDB 13 l.106)', () => {
    const { H } = jumeauxSonnes();
    projeterLesEtats(H, []);
    H.traits = [{ id: FRENETIQUE }];
    g().entrerEnFrenesie();
    const cible = g().pendingCascade!.participants[0].target!;
    avanceEtapeCascade(g);
    expect(g().battle!.acted, 'le Test du héros a pris son Action').toBe(true);
    memeCible(cible, 60, (de) => {
      const tour = tourDeLIA(de, false);
      expect(tour.actionALaCloture, `dé ${de} : le Test de l’IA a pris son Action`).toBe(true);
      return tour.frenetique;
    });
  });

  it('Bénédiction de Protection (Test de Force Mentale Accessible) : le Sonné n’attaque pas, l’un et l’autre jettent hors Sonné la même cible (LDB 41 l.142 ; LDB 16 l.125)', () => {
    const { H, E } = jumeauxSonnes();
    const beni = [{ label: 'Bénédiction de Protection', bonus: 0, duration: { scale: 'rounds', left: 6 }, passive: [{ op: 'attackWardFM', difficulty: 'accessible' }] }];
    (E as { activeEffects?: unknown[] }).activeEffects = beni;
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    expect(g().pendingCascade, 'le héros Sonné n’a pas d’Action pour attaquer').toBeNull();
    projeterLesEtats(H, []); projeterLesEtats(E, []);
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    const cible = g().pendingCascade!.participants.find((st) => st.kind === 'protection')!.target!;
    expect(cible, 'cible du héros : 60, plus Accessible (+20)').toBe(80);
    memeCible(cible, 80, (de) => {
      const jumeaux = jumeauxSonnes();
      projeterLesEtats(jumeaux.H, []); projeterLesEtats(jumeaux.E, []);
      (jumeaux.H as { activeEffects?: unknown[] }).activeEffects = beni;
      return premierJetDeLIA(de, jumeaux.E, () => cliquerSurLeCombattant(g, jumeaux.H.id, { confirm: true }));
    });
  });

  it('Main ensanglantée (Test de Dextérité Accessible, AA 46 l.49)', () => {
    const { H, E } = jumeauxSonnes();
    H.handGates = [{ main: 'main', tantQue: 'hemorragique' }];
    openAttackCascade(g, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    const cible = g().pendingCascade!.participants.find((st) => st.kind === 'mainEnsanglantee')!.target!;
    memeCible(cible, 50, (de) => {
      const jumeaux = jumeauxSonnes();
      jumeaux.E.handGates = [{ main: 'main', tantQue: 'hemorragique' }];
      return premierJetDeLIA(de, jumeaux.E, () => openAttackCascade(g, banc.setState, { attackerId: jumeaux.E.id, targetId: jumeaux.H.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer'));
    });
  });
});

describe('Test d’un seul conducteur, Sonné ×3 : la valeur de Test (LDB 16 l.125)', () => {
  it('partie de taverne à la caractéristique (Bras de fer, Force)', () => {
    const { H } = jumeauxSonnes();
    const sansEtat = { ...H, conditions: [] };
    expect(tavernGameValue(H, findTavernGameById('bras-de-fer')!)).toBe(tavernGameValue(sansEtat, findTavernGameById('bras-de-fer')!) - 30);
  });

  /** L'ennemi Stupide, sans allié à ses côtés, passe le début du Round au dé `de` : son tour s'ouvre-t-il sans Action ? */
  function stupidePerdSonTour(de: number): boolean {
    const { E } = jumeauxSonnes();
    E.traits = [{ id: 'stupide' }];
    E.characteristics = { ...E.characteristics, intelligence: 40 };
    deDeCombat(de);
    franchirLeRound(banc, [E.id]);
    lancerLeRoundDu(banc);
    banc.abandonner();
    const b = g().battle!;
    expect(b.order[b.turn], 'le tour de l’ennemi Stupide s’ouvre').toBe(E.id);
    return b.acted;
  }
  it('Stupide (LDB 85 l.335) : Test d’Intelligence Facile, cible 40 −30 Sonné +40 = 50', () => {
    expect(stupidePerdSonTour(50), 'dé 50 : réussite').toBe(false);
    expect(stupidePerdSonTour(51), 'dé 51 : échec, tour perdu').toBe(true);
  });
});
