/**
 * La visée et la défense renoncée, aux deux cœurs, sur des fiches de fixture : ce qui gâche la visée, la cible qu'elle
 * retient, l'annulation qui la rend, et le défenseur qui compte sans défense. LDB 14 l.61 ; CRB 036 l.160, l.175, l.181-187 ; #6790
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { collectionDuCatalogue, composer, livreAugmente, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { hydratePoste } from '../engine/items/postes';
import type { Coeur } from '../engine/modeleDeProgression';
import { drFixe, issue } from '../engine/tests.testkit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { attackEnv } from './combat/environnement';
import { crochetDePoussee } from './combat/poussee';
import { runEnemyAI } from './combat/tourDeLIA';
import { doAttack } from './combat/porterLeCoup';
import { previewAttack } from './combat/apercu';
import { startVisee } from './combat/etapes';
import { willAutoResolve } from './combatAuto';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { resolveManeuver } from './combatManeuvers';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { fenetreDeDefense } from './fenetreDeDefense';
import { type Scene } from './monde/scene';
import { sortDeTest } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { oppositionEnCours } from './oppositionAuSort.testkit';
import { incantationPosee } from './incantation.testkit';
import { attaqueSansOpposition } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

const COEURS = ['4e', '5e'] as const satisfies readonly Coeur[];
const QUAND_5E = { when: { coeur: '5e' }, source: sourceDuCoeur('5e') } as const;
const REGARD = 'regard-de-fixture';
/** Des fiches de fixture, de forme libre. */
const fiches = (...f: ({ id: string } & Record<string, unknown>)[]) => f;
const regle = (id: string, champs: object, variante: object) => ({ id, type: 'regles', label: id, desc: '', source: sourceDuCoeur('4e'), ...champs, variants: [{ ...QUAND_5E, ...variante }] });
const visee = (champs: object) => [{ id: 'viser', label: 'Viser', famille: 'circonstance', ...champs }];
const REGARD_DE_TEST: NonNullable<LivreDeTest['maneuvers.json']>[number] = {
  id: REGARD, type: 'maneuvers', label: 'Regard de fixture', kind: 'regard', activation: 'action', coutEnAvantage: 1, stat: 'capacite-de-tir',
  defense: 'init', ciblage: 'distance', rendu: { id: 'regard-petrifiant' }, source: { book: 'livre-de-test', page: 1 }, stake: 'Enjeu de la fixture.', stakeForm: 'descripteur',
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1 }] } } }],
};
const SORT_DE_TEST = sortDeTest('sort-de-fixture', {
  target: { kind: 'count', n: 1 }, range: { kind: 'distance', value: 20, unite: 'm' }, opposed: { characteristic: 'force-mentale' },
});
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', fiches(
    regle('viser', { rangees: visee({ value: 20 }) }, { rangees: visee({ dr: 1 }), perdueATout: true, cibleRetenue: true }),
    regle('cible-sans-defense', { resultatChoisi: false }, { resultatChoisi: true, defenseRenoncable: true }),
  )),
  ...livreAugmente(BIBLIOTHEQUE, { 'maneuvers.json': [REGARD_DE_TEST], 'spells.json': [SORT_DE_TEST] } satisfies LivreDeTest),
};
const CATALOGUES: Record<Coeur, Catalogue> = { '4e': composer(LIVRE, { regles: {} }), '5e': composer(LIVRE, JEU_DE_TEST_5E.composition) };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 100, qualities: [] } as unknown as Weapon;
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const C = (camp: 'groupe' | 'ennemis', id: string, x: number, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y: 10 }, movement: 4, characteristics: CHARS,
  weapons: [EPEE], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(20), advantage: elanFixe(0), engagedWith: [], psychState: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over,
}) as unknown as Combatant);

interface Champ { banc: Banc; cat: Catalogue; b: () => NonNullable<ReturnType<Banc['getState']>['battle']>; ici: (id: string) => Combatant; visee: () => Combatant['aiming'] }
/** Un combat ouvert au cœur `coeur`, au tour du premier de `combattants`, à 2 m par case. */
function champ(coeur: Coeur, combattants: Combatant[], scene: Scene = emptyScene('champ', 60, 21)): Champ {
  const cat = CATALOGUES[coeur];
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ mode: 'battle', scene, party: [], pendingCascade: null,
    battle: { combatants: combattants, order: combattants.map((c) => c.id), turn: 0, round: 1, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false } as never });
  seedBattleRng(3);
  const b = () => banc.getState().battle!;
  const ici = (id: string) => b().combatants.find((c) => c.id === id)!;
  return { banc, cat, b, ici, visee: () => ici('h').aiming };
}
/** Le héros `h`, un arc et une épée en main, qui vise par son geste l'ennemi `e`, posé à `ecart` cases. */
function enJoue(coeur: Coeur, ecart = 20, over: object = {}, ennemi: object = {}, scene?: Scene): Champ {
  const c = champ(coeur, [C('groupe', 'h', 5, { weapons: [ARC, EPEE], ...over }), C('ennemis', 'e', 5 + ecart, ennemi)], scene);
  c.banc.getState().prendreLaVisee();
  expect(c.visee(), `témoin ${coeur} : il vise`).toEqual(coeur === '5e' ? { cible: 'e' } : true);
  expect(c.b().acted, 'témoin : l’Action est prise').toBe(true);
  return c;
}
/** Le tour passe à `id`, son Action et son Mouvement entiers. */
const auTourDe = (c: Champ, id: string): void =>
  c.banc.setState({ battle: { ...c.b(), turn: c.b().order.indexOf(id), acted: false, movementUsed: 0, movedPreAction: false, moveSnapshot: null } });
const marcher = ({ banc }: Champ, x: number): void => banc.getState().cliquerLaCase({ x, y: 10 }, undefined, { confirm: true });
/** L'ennemi `e` frappe `h`, dont la défense s'ouvre. */
function frappe(c: Champ, arme: Weapon = EPEE): void {
  auTourDe(c, 'e');
  c.ici('e').weapons = [arme];
  doAttack(c.banc.getState, c.banc.setState as never, PASSE, c.ici('e'), c.ici('h'));
}
const GARDEE = { '4e': true, '5e': { cible: 'e' } } as const;
const PERDUE_AU_5E = { '4e': true, '5e': false } as const;

describe('Ce qui gâche la visée (LDB 14 l.61 ; CRB 036 l.175)', () => {
  it('une autre Action, aux deux cœurs', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur);
      auTourDe(c, 'h');
      c.banc.getState().prendreLaDefensive();
      expect(c.visee(), coeur).toBe(false);
    }
  });

  it('un pas : perdue au 5e et rendue par l’annulation, gardée au 4e', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur);
      auTourDe(c, 'h');
      marcher(c, 7);
      expect(c.ici('h').pos!.x, 'témoin : il a bougé').toBe(7);
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
      c.banc.getState().annulerLeDeplacement();
      expect(c.ici('h').pos!.x, 'témoin : il est revenu').toBe(5);
      expect(c.visee(), coeur).toEqual(GARDEE[coeur]);
    }
  });

  it('un pas puis un geste gratuit : l’annulation du pas ne la rend pas au 5e', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 20, { items: [{ uid: 'corde', id: 'corde', label: 'Corde', kind: 'misc', enc: 0, equipped: false, qty: 1, qualities: [] } as unknown as ItemInstance] });
      auTourDe(c, 'h');
      marcher(c, 7);
      c.banc.getState().poserLObjet('corde');
      expect(c.ici('h').items, 'témoin : posé').toHaveLength(0);
      c.banc.getState().annulerLeDeplacement();
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });

  it('se relever, tout le Mouvement', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 20, { conditions: [{ id: 'a-terre', value: 1 }] });
      c.banc.getState().seRelever();
      expect(c.ici('h').conditions, 'témoin : debout').toHaveLength(0);
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });

  it('un verbe gratuit de la barre', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur);
      c.ici('h').mannedPoste = { ...hydratePoste({ engin: { id: 'belier-ade2' } }, idsDeTest('it')), crewIds: ['h'] };
      c.banc.getState().quitterLePoste();
      expect(c.ici('h').mannedPoste, 'témoin : il a quitté la pièce').toBeFalsy();
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });

  it('un set d’armes que l’IA prend, comme celui du joueur', () => {
    for (const coeur of COEURS) {
      const [arc, epee] = ['arc', 'arme-simple'].map((ref) => ({ ...itemFromTrappingById(ref, idsDeTest, undefined, undefined, CATALOGUES[coeur])!, uid: ref }));
      const c = champ(coeur, [
        C('ennemis', 'h', 5, { weapons: [ARC], items: [arc, epee], loadouts: [{ id: 'tir', main: 'arc' }, { id: 'melee', main: 'arme-simple' }], activeLoadoutId: 'tir', aiming: GARDEE[coeur] }),
        C('groupe', 'e', 6),
      ]);
      c.banc.setState({ battle: { ...c.b(), acted: true } });
      runEnemyAI(c.banc.getState, c.banc.setState as never, 'h');
      expect(c.ici('h').activeLoadoutId, 'témoin : l’épée prise, sans Action').toBe('melee');
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });

  it('une Charge : l’annuler avant le dé la rend au 5e', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 7);
      auTourDe(c, 'h');
      c.ici('h').weapons = [EPEE];
      cliquerSurLeCombattant(c.banc.getState, 'e', { confirm: true, intentionId: 'charge' });
      c.banc.reprendreLesEnAttente();
      expect(attaqueEnCours(c.banc.getState())?.fromCharge, 'témoin : il charge').toBe(true);
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
      c.banc.getState().jetAnnuler('cascade');
      expect(c.ici('h').pos!.x, 'témoin : il est revenu').toBe(5);
      expect(c.visee(), coeur).toEqual(GARDEE[coeur]);
    }
  });

  it('un déplacement subi la laisse, aux deux cœurs', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur);
      crochetDePoussee(c.banc.getState, c.banc.setState as never).onPoussee({ op: 'push' } as never, 4, c.ici('h'), { caster: c.ici('e') } as never);
      expect(c.ici('h').pos!.x, 'témoin : poussé').toBe(3);
      expect(c.visee(), coeur).toEqual(GARDEE[coeur]);
    }
  });
});

describe('La défense jetée (CRB 036 l.175)', () => {
  it.each(['parade', 'esquive'] as const)('%s : perdue au 5e, gardée au 4e', (mode) => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 1);
      frappe(c);
      expect(c.visee(), `${coeur} : l’attaque reçue ne la gâche pas`).toEqual(GARDEE[coeur]);
      c.banc.getState().jetRegler('cascade', 'reaction', mode, idDeLaDefense(c.banc.getState()));
      c.banc.getState().jetLancer('cascade', idDeLaDefense(c.banc.getState()));
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });

  it('la défense que l’IA jette sans fenêtre', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 1);
      c.ici('h').aiControlled = true;
      frappe(c);
      expect(defenseEnCours(c.banc.getState()), 'témoin : aucune fenêtre').toBeNull();
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });

  it('une attaque reçue sans défense jetée la laisse', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 20, {}, { weapons: [ARC] });
      frappe(c, ARC);
      expect(defenseEnCours(c.banc.getState()), 'témoin : à cette distance, nul ne se défend').toBeNull();
      expect(c.b().log.some((l) => l.kind === 'tir' && l.actorId === 'e'), 'témoin : le tir a eu lieu').toBe(true);
      expect(c.visee(), coeur).toEqual(GARDEE[coeur]);
    }
  });

  it('la défense contre une manœuvre', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 3);
      auTourDe(c, 'e');
      const def = collectionDuCatalogue('maneuvers', c.cat).find((m) => (m.id as string) === REGARD)!;
      expect(resolveManeuver(c.banc.getState, c.banc.setState as never, PASSE, c.ici('e'), def, 0, { roll: 6, target: 70, base: 70, ...issue(5, true), isDouble: false }, 0, c.ici('h'))).toBe(true);
      expect(c.visee(), coeur).toEqual(GARDEE[coeur]);
      avanceEtapeCascade(c.banc.getState);
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });

  it('le Test opposé à un Sort', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 3);
      auTourDe(c, 'e');
      c.banc.setState({ ...incantationPosee({ casterId: 'e', targetId: 'h', spellId: SORT_DE_TEST.id, missile: false, result: { cast: true, roll: 30, target: 70, sl: drFixe(6), isCritical: false, isFumble: false } }) });
      c.banc.getState().jetValider('cascade');
      expect(oppositionEnCours(c.banc.getState())?.participants?.map((p) => p.id), 'témoin : il oppose son Test').toEqual(['h']);
      expect(c.visee(), coeur).toEqual(GARDEE[coeur]);
      c.banc.getState().jetLancer('cascadeEnBande', 'h');
      expect(c.visee(), coeur).toEqual(PERDUE_AU_5E[coeur]);
    }
  });
});

describe('La cible de la visée (CRB 036 l.175)', () => {
  /** La ligne « Viser » de l'aperçu d'un tir de `h` sur `vers`. */
  function ligne(c: Champ, vers: string) {
    const [tireur, cible] = [c.ici('h'), c.ici(vers)];
    const { env } = attackEnv(c.banc.getState as never, tireur, cible, ARC);
    const p = previewAttack(c.banc.getState, tireur, cible, undefined, { weapon: ARC });
    expect(p.blocked, 'témoin : le tir est jouable').toBeNull();
    return JSON.stringify([p, env]).includes('"id":"viser"');
  }
  const deux = (coeur: Coeur) => champ(coeur, [C('groupe', 'h', 5, { weapons: [ARC] }), C('ennemis', 'e', 25), C('ennemis', 'f', 25, { pos: { x: 25, y: 14 } })]);

  it('5e : l’étape demande laquelle, et le bonus vaut contre elle seule ; 4e : contre toute cible, sans rien demander', () => {
    const c5 = deux('5e');
    c5.banc.getState().prendreLaVisee();
    const etape = c5.banc.getState().pendingCascade!.participants[0];
    expect(etape.options?.map((o) => o.key)).toEqual(['e', 'f']);
    expect(c5.b().acted, 'rien n’est pris avant le choix').toBe(false);
    c5.banc.getState().jetRegler('cascade', 'choix', 'f', etape.id);
    c5.banc.getState().jetValider('cascade');
    expect(c5.visee()).toEqual({ cible: 'f' });
    expect(c5.b().acted).toBe(true);
    auTourDe(c5, 'h');
    expect([ligne(c5, 'e'), ligne(c5, 'f')]).toEqual([false, true]);

    const c4 = deux('4e');
    c4.banc.getState().prendreLaVisee();
    expect(c4.banc.getState().pendingCascade).toBeNull();
    auTourDe(c4, 'h');
    expect([ligne(c4, 'e'), ligne(c4, 'f')]).toEqual([true, true]);
  });

  /** MUTATION : `ouvrirLEtape` sur le choix de `startVisee` (`noyau/combat/etapes.ts`) — rouge. */
  it('5e, cadence Rapide : le choix de la cible attend le joueur ; cadence Auto : la première, d’office (#7103)', () => {
    const c = deux('5e');
    const g = c.banc.getState;
    try {
      setCadence('rapide');
      g().prendreLaVisee();
      c.banc.reprendreLesEnAttente();
      const choix = g().pendingCascade?.participants[0];
      expect([choix?.kind, choix?.chosen, willAutoResolve(g()), c.b().acted]).toEqual(['cibleDeVisee', undefined, false, false]);
      g().jetRegler('cascade', 'choix', 'f', choix!.id);
      g().jetValider('cascade');
      expect([g().pendingCascade, c.visee()]).toEqual([null, { cible: 'f' }]);

      const auto = deux('5e');
      setCadence('auto');
      startVisee(auto.banc.getState, auto.banc.setState as never, auto.ici('h'));
      expect(willAutoResolve(auto.banc.getState()), 'le pilote tranche le choix ouvert').toBe(true);
      auto.banc.jusquA(() => !!auto.visee());
      auto.banc.abandonner();
      expect(auto.visee()).toEqual({ cible: 'e' });
    } finally { resetCadence(); }
  });

  it('viser une autre cible reste offert au 5e, refusé au 4e', () => {
    for (const coeur of COEURS) {
      const c = deux(coeur);
      c.ici('h').aiming = coeur === '5e' ? { cible: 'e' } : true;
      c.banc.getState().prendreLaVisee();
      if (coeur === '5e') expect(c.visee()).toEqual({ cible: 'f' });
      else expect(c.banc.getState().refus?.raison).toEqual({ motif: 'alreadyAiming' });
      expect(c.b().acted, coeur).toBe(coeur === '5e');
    }
  });

  it('sans adversaire en vue : refusé au 5e, pris au 4e', () => {
    for (const coeur of COEURS) {
      const c = champ(coeur, [C('groupe', 'h', 5, { weapons: [ARC] }), C('ennemis', 'e', 25, { dead: true })]);
      c.banc.getState().prendreLaVisee();
      expect(c.b().acted, coeur).toBe(coeur === '4e');
      if (coeur === '5e') expect(c.banc.getState().refus?.raison).toEqual({ motif: 'noAimTarget' });
    }
  });
});

describe('Charger (LDB 15 l.35-37)', () => {
  it('s’arme dès qu’un adversaire debout est à portée de charge, et se refuse sinon, un mur au contact compris', () => {
    for (const coeur of COEURS) {
      const arme = (...adversaires: Combatant[]) => {
        const { banc } = champ(coeur, [C('groupe', 'h', 2), ...adversaires]);
        banc.getState().armerLIntention('charge');
        return [banc.getState().localIntent?.actionId, banc.getState().refus?.raison];
      };
      const refuse = [undefined, { motif: 'noChargeTarget' }];
      expect(arme(C('ennemis', 'e', 28)), coeur).toEqual(refuse);
      expect(arme(C('ennemis', 'e', 28), C('ennemis', 'f', 6, { dead: true })), coeur).toEqual(refuse);
      expect(arme(C('ennemis', 'e', 28), C('ennemis', 'f', 3, { bodyShape: 'structure' })), coeur).toEqual(refuse);
      expect(arme(C('ennemis', 'e', 28), C('ennemis', 'f', 6)), coeur).toEqual(['charge', undefined]);
    }
  });
});

describe('Renoncer à se défendre (CRB 036 l.187)', () => {
  it('l’option s’offre au seul 5e, et le réglage est sans effet au 4e', () => {
    for (const coeur of COEURS) {
      const c = enJoue(coeur, 1);
      frappe(c);
      const valeurs = fenetreDeDefense(c.banc.getState())!.reaction!.options.map((o) => o.valeur);
      expect(valeurs.includes('renoncement'), coeur).toBe(coeur === '5e');
      c.banc.getState().jetRegler('cascade', 'reaction', 'renoncement', idDeLaDefense(c.banc.getState()));
      expect(!!defenseEnCours(c.banc.getState())!.renonce, coeur).toBe(coeur === '5e');
    }
  });

  it('5e : aucun dé, la visée gardée, et le coup d’une cible sans défense', () => {
    const c = enJoue('5e', 1);
    frappe(c);
    c.banc.getState().jetRegler('cascade', 'reaction', 'renoncement', idDeLaDefense(c.banc.getState()));
    const fenetre = fenetreDeDefense(c.banc.getState())!;
    expect(fenetre).toMatchObject({ renonce: true, jet: null, reaction: { choisie: 'renoncement' } });
    c.banc.getState().jetLancer('cascade', idDeLaDefense(c.banc.getState()));
    expect(defenseEnCours(c.banc.getState())!.result, 'rien ne se jette').toBeNull();
    c.banc.getState().jetValider('cascade');
    expect(defenseEnCours(c.banc.getState())).toBeNull();
    expect(c.visee()).toEqual({ cible: 'e' });
    draineCascade(c.banc.getState, 4);
    expect(c.ici('h').wounds.current, 'le coup au résultat choisi porte').toBeLessThan(20);
  });

  it('le résultat choisi vaut au corps à corps et à bout portant ; un tir de plus loin garde son dé', () => {
    const [a, d] = [C('ennemis', 'e', 6), C('groupe', 'h', 5)];
    const jet = { roll: 95, target: 40, base: 40, ...issue(-5, false), isDouble: false };
    const coup = (portee: Parameters<typeof attaqueSansOpposition>[4]) =>
      attaqueSansOpposition(a, d, portee === 'melee' ? EPEE : ARC, jet, portee, { deFace: false, catalogue: CATALOGUES['5e'] });
    expect([coup('melee').hit, coup('bout-portant').hit, coup('distance').hit]).toEqual([true, true, false]);
    expect(coup('distance').attackerDetail?.roll).toBe(95);
  });

  it('se raviser rouvre le jet', () => {
    const c = enJoue('5e', 1);
    frappe(c);
    c.banc.getState().jetRegler('cascade', 'reaction', 'renoncement', idDeLaDefense(c.banc.getState()));
    c.banc.getState().jetRegler('cascade', 'reaction', 'esquive', idDeLaDefense(c.banc.getState()));
    expect(fenetreDeDefense(c.banc.getState())).toMatchObject({ renonce: false, reaction: { choisie: 'esquive' } });
    c.banc.getState().jetLancer('cascade', idDeLaDefense(c.banc.getState()));
    expect(defenseEnCours(c.banc.getState())!.result).not.toBeNull();
    expect(c.visee()).toBe(false);
  });
});
