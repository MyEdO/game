/** Le tour réduit du héros Inconscient. #3007 ; #1697 — LDB 16 l.113-119 ; LDB 17 l.61 ; CRB 025 l.11 ; CRB 042 l.33, l.131-137 */
import { afterEach, describe, expect, it } from 'vitest';
import { bibliothequeDe, collectionDuCatalogue, composer, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { depense, remplacerLesEntrees, reserve, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import { resetCadence, setCadence } from '../../engine/cadence';
import { type SurchargeDeCombattant, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import type { Coeur } from '../../engine/modeleDeProgression';
import type { ActiveEffect, ItemInstance } from '../../engine/types';
import { etats } from '../../data';
import { tableTotale } from '../../lib/tableTotale';
import { actionGate } from '../actionRegistry';
import { type Banc, catalogueDuBanc, mettreLeMJ, ouvrirLeBanc } from '../banc.testkit';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { franchirLeRound, lancerLeRoundDu, ouvrirLeTourSuivant } from '../ouvertureDuTour.testkit';
import { COND } from '../../engine/etatsNommes';
import { offresDeLActif } from '../verbesDeLaBarre';
import { emptyScene } from '../monde/sceneNeuve';
import { poserLInventaire } from '../../engine/items/pose';

afterEach(resetCadence);

const etat = (id: string) => ({ id, type: 'etats' as const, label: id, desc: 'État du test.', marqueCouleur: '#ffffff', source: sourceDuCoeur('4e'), nonCumulable: true });
const GATING = { action: 'none', movement: 'none' };
const SORTIE = [{ op: 'condition', id: { id: COND.aTerre } }, { op: 'condition', id: { id: 'extenue' } }];
/** Ce qu'une variante d'État dit tout entier : les clés mécaniques de celles du catalogue. */
const CHAMPS_D_ETAT = [...new Set(etats.flatMap((e) => (e.variants ?? []).flatMap((v) => Object.keys(v))))].filter((k) => !['when', 'desc', 'descRef', 'source', 'alsoIn', 'maison'].includes(k));
const ETATS = [
  etat(COND.aTerre), etat('extenue'),
  { ...etat(COND.inconscient), gating: GATING, aLaSortie: SORTIE, variants: [{ ...tableTotale(CHAMPS_D_ETAT, () => null), when: { coeur: '5e' as const }, source: sourceDuCoeur('5e'), nonCumulable: true, gating: GATING }] },
];
const DETERMINATION = reserve('determination', [depense('retirerUnEtat', '4e'), depense('ignorerLesCritiques', '4e')], [depense('retirerUnEtat', '5e', { verrouCompris: true })]);

const DECOR = { id: 'decor-corrupteur-de-test', type: 'props', label: 'Décor corrupteur', source: sourceDuCoeur('4e'), corruptionExposure: 'mineure', volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'pierre-atre' }] } };

const catalogue = (coeur: Coeur): Catalogue => {
  const base = bibliothequeDe(catalogueDuBanc());
  return composer({ ...base, 'props.json': [...base['props.json'] as readonly unknown[], DECOR], ...remplacerLesEntrees(base, 'etats', ETATS), ...remplacerLesEntrees(base, 'characteristics', [DETERMINATION]) }, { coeur, regles: {} });
};

const KO = { id: COND.inconscient, value: 1 };

/** Un combat au tour de `g` : `h`, héros Inconscient à 1 point que `over` change, puis `g`, son compagnon, et `e`, un adversaire que
 *  `ennemi` change. */
function combat({ coeur = '4e', h = {}, ennemi = {}, g = {} }: { coeur?: Coeur; h?: SurchargeDeCombattant; ennemi?: SurchargeDeCombattant; g?: SurchargeDeCombattant } = {}) {
  const banc = ouvrirLeBanc({ catalogue: catalogue(coeur) });
  const heros = { camp: 'groupe' as const, progression: coeur === '5e' ? '5e' as const : undefined };
  const combatants = [
    combattantDeTest({ ...heros, id: 'g', label: 'G', pos: { x: 2, y: 2 }, ...g }),
    combattantDeTest({ ...heros, id: 'h', label: 'H', pos: { x: 5, y: 5 }, ...(coeur === '5e' ? { fortune: 1 } : { resolve: 1 }), conditions: [{ ...KO }], ...h }),
    combattantDeTest({ id: 'e', label: 'E', camp: 'ennemis', pos: { x: 17, y: 12 }, ...ennemi }),
  ];
  const order = ['g', 'h', 'e'];
  banc.setState({ mode: 'battle', party: combatants.slice(0, 2), scene: emptyScene('tour-reduit', 20, 15), battle: {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } });
  return banc;
}
const lu = (banc: Banc, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const actif = (banc: Banc) => { const b = banc.getState().battle!; return b.order[b.turn]; };
/** Les actifs que `jouer` fait passer. */
const actifsDurant = (banc: Banc, jouer: () => void): (string | undefined)[] => {
  const vus: (string | undefined)[] = [];
  const fin = banc.subscribe(({ battle }) => { if (battle && vus[vus.length - 1] !== battle.order[battle.turn]) vus.push(battle.order[battle.turn]); });
  jouer();
  fin();
  return vus;
};
const etatsDe = (banc: Banc, id: string) => lu(banc, id).conditions.map((c) => c.id).sort();
const eveiller = (banc: Banc) => banc.jouerLaCase('determination-etat', { conditionId: COND.inconscient });
const contexte = (banc: Banc) => {
  const s = banc.getState();
  return { active: lu(banc, actif(banc)), battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s, catalogue: s.catalogue, campaignNarratif: s.campaignNarratif };
};
const offertes = (banc: Banc) => offresDeLActif(contexte(banc)).filter((o) => o.gate.ok).map((o) => [o.actionId, o.args.conditionId]);

/** Les deux sites qui sautent un tour : le suivant du même Round, et le premier d'un Round. */
const SITES: [string, (banc: Banc, id: string) => void][] = [
  ['le tour suivant du Round', (banc, id) => ouvrirLeTourSuivant(banc, 'g', id)],
  ['l’ouverture du Round', (banc, id) => { franchirLeRound(banc, [id, 'g']); lancerLeRoundDu(banc); }],
];
const EDITIONS = ['4e', '5e'] as const;

describe.each(SITES)('le héros Inconscient à %s', (_, passer) => {
  it.each(EDITIONS)('%s : son tour s’ouvre ; sa dépense l’éveille, et il joue ce tour', (coeur) => {
    const banc = combat({ coeur });
    passer(banc, 'h');
    expect(actif(banc)).toBe('h');
    expect(offertes(banc)).toEqual([['determination-etat', COND.inconscient], ['fin-de-tour', undefined]]);
    eveiller(banc);
    expect(etatsDe(banc, 'h')).toEqual(coeur === '4e' ? [COND.aTerre, 'extenue'].sort() : []);
    expect([lu(banc, 'h').resolve ?? 0, lu(banc, 'h').fortune ?? 0]).toEqual([0, 0]);
    const { acted, movementUsed } = banc.getState().battle!;
    expect([actif(banc), acted, movementUsed]).toEqual(['h', false, 0]);
    expect(offertes(banc).map(([id]) => id)).toContain('defensive');
  });

  it.each<[string, SurchargeDeCombattant]>([
    ['sans point', { resolve: 0 }],
    ['l’État verrouillé contre la dépense', { conditions: [{ ...KO, unlockBy: 'surgery' }] }],
    ['mort', { dead: true }],
    ['hors de la rencontre', { outOfRencontre: true }],
    ['sa mort en suspens', { mortEnSuspens: { cause: { genre: 'hemorragie' }, auteur: null } as never }],
    ['conduit par l’IA', { aiControlled: true }],
  ])('%s : son tour est sauté', (_cas, h) => {
    const banc = combat({ h });
    if (h.mortEnSuspens) lu(banc, 'h').mortEnSuspens = h.mortEnSuspens;
    expect(actifsDurant(banc, () => ouvrirLeTourSuivant(banc, 'g', 'h'))).toEqual(['g', 'e']);
  });

  it('l’adversaire Inconscient qui a un point : son tour est sauté', () => {
    const banc = combat({ ennemi: { resolve: 1, conditions: [{ ...KO }] }, h: { conditions: [] } });
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants, combattantDeTest({ id: 'e2', camp: 'ennemis', pos: { x: 17, y: 2 } })], order: ['g', 'e', 'e2', 'h'], baseOrder: ['g', 'e', 'e2', 'h'] } });
    passer(banc, 'e');
    expect(actif(banc)).not.toBe('e');
  });
});

describe('le tour réduit', () => {
  it('ferme chaque geste de la barre, hors la dépense contre l’Inconscient et la fin du tour', () => {
    const banc = combat({ h: { conditions: [{ ...KO }, { id: 'extenue', value: 1 }] } });
    ouvrirLeTourSuivant(banc, 'g', 'h');
    const horsBarre = ['interlude', 'bandeau-de-phase', 'frise'];
    const barre = collectionDuCatalogue('actions', banc.getState().catalogue).filter((a) => a.run && !horsBarre.includes(a.surface));
    const ouverts = barre.filter((a) => actionGate(a.id, { ...contexte(banc), args: { conditionId: 'extenue' } }).reason?.motif !== 'unableToAct').map((a) => a.id);
    expect(ouverts).toEqual(['fin-de-tour']);
    expect(offertes(banc)).toEqual([['determination-etat', COND.inconscient], ['fin-de-tour', undefined]]);
  });

  it('refuse les verbes joués sans leur offre : pose d’un objet, case de la carte', () => {
    const banc = combat();
    const objet: ItemInstance = { uid: 'caillou', label: 'Caillou', kind: 'autre', qty: 1, enc: 0, equipped: false, qualities: [] } as unknown as ItemInstance;
    poserLInventaire(lu(banc, 'h'), [objet]);
    ouvrirLeTourSuivant(banc, 'g', 'h');
    banc.getState().poserLObjet(objet.uid);
    expect([banc.getState().refus?.raison.motif, lu(banc, 'h').items?.length]).toEqual(['unableToAct', 1]);
    banc.getState().cliquerLaCase({ x: 6, y: 5 });
    banc.getState().cliquerLaCase({ x: 6, y: 5 });
    expect(lu(banc, 'h').pos).toEqual({ x: 5, y: 5 });
    eveiller(banc);
    banc.getState().poserLObjet(objet.uid);
    expect(lu(banc, 'h').items).toEqual([]);
  });

  it('refuse les verbes de l’acteur au tour, dit hors de combat', () => {
    const banc = combat();
    ouvrirLeTourSuivant(banc, 'g', 'h');
    banc.getState().prendreLaPanoplie('h', 'absente');
    expect(banc.getState().refus?.raison.motif).toBe('unableToAct');
  });

  // LDB 19 l.40
  it('n’expose pas l’Inconscient au décor corrupteur qu’il côtoie, comme son tour sauté', () => {
    const exposition = (conditions: SurchargeDeCombattant['conditions']) => {
      const banc = combat({ h: { conditions } });
      const scene = banc.getState().scene!;
      banc.setState({ scene: { ...scene, entities: [{ id: 'decor', kind: 'prop', pos: { x: 6, y: 5 }, decor: { id: DECOR.id } } as never] } });
      ouvrirLeTourSuivant(banc, 'g', 'h');
      expect(actif(banc)).toBe('h');
      return lu(banc, 'h').corruptionExposure;
    };
    expect([exposition([]), exposition([{ ...KO }])]).toEqual(['mineure', undefined]);
  });

  it('se finit au premier geste, et rend la main au suivant', () => {
    const banc = combat();
    ouvrirLeTourSuivant(banc, 'g', 'h');
    banc.getState().terminerLeTour();
    expect([actif(banc), etatsDe(banc, 'h'), lu(banc, 'h').resolve]).toEqual(['e', [COND.inconscient], 1]);
  });

  it.each([[1, 'réduit'], [0, 'sauté']])('à %i point, tour %s : les durées comptées à son début et à sa fin en passent un, une fois', (resolve) => {
    const compte = (auDebut?: true): ActiveEffect => ({ label: auDebut ? 'début' : 'fin', bonus: 0, duration: { scale: 'tours', par: 'h', left: 3, ...(auDebut && { auDebut }) } });
    const banc = combat({ h: { resolve }, g: { activeEffects: [compte(), compte(true)] } });
    ouvrirLeTourSuivant(banc, 'g', 'h');
    if (resolve) banc.getState().terminerLeTour();
    expect(actif(banc)).toBe('e');
    expect(lu(banc, 'g').activeEffects!.map(({ duration }) => 'left' in duration && duration.left)).toEqual([2, 2]);
  });

  it('le tour que l’Inconscient a perdu reste dû s’il ne s’éveille pas, et se prend à son éveil', () => {
    const banc = combat({ h: { loseNextAction: { kind: 'regle', id: 'tour', cause: 'prise' }, loseNextMovement: { kind: 'regle', id: 'tour' } } });
    ouvrirLeTourSuivant(banc, 'g', 'h');
    expect([banc.getState().battle!.acted, !!lu(banc, 'h').loseNextAction, !!lu(banc, 'h').loseNextMovement]).toEqual([false, true, true]);
    eveiller(banc);
    const { acted, movementUsed } = banc.getState().battle!;
    expect([acted, movementUsed > 0, lu(banc, 'h').loseNextAction, lu(banc, 'h').loseNextMovement]).toEqual([true, true, undefined, undefined]);
  });

  it('en coop, le siège qui tient le héros a la main, et lui seul', () => {
    const banc = combat();
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, roomCode: 'ABCDEF', seatNames: { 0: 'Hôte', 1: 'Invité', 2: 'Tiers' }, ownership: { h: 1, g: 0 }, slots: [0, 1, 2, 0] } }));
    ouvrirLeTourSuivant(banc, 'g', 'h');
    expect(actif(banc)).toBe('h');
    const args = ['h', 'retirerUnEtat', COND.inconscient];
    expect(appliquerLIntentionDUnSiege(banc.getState, 2, 'depenserLaDetermination', args)).toBe('refusee');
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'depenserLaDetermination', args)).toBe('appliquee');
    expect(etatsDe(banc, 'h')).not.toContain(COND.inconscient);
  });

  it('en Auto-combat, il est sauté ; ouvert avant, il passe à la reprise de la cadence', () => {
    const auto = combat();
    setCadence('auto');
    expect(actifsDurant(auto, () => ouvrirLeTourSuivant(auto, 'g', 'h'))).toEqual(['g', 'e']);
    resetCadence();
    const banc = combat();
    ouvrirLeTourSuivant(banc, 'g', 'h');
    expect(actif(banc)).toBe('h');
    setCadence('auto');
    banc.getState().reprendreLaCadence();
    expect([actif(banc), lu(banc, 'h').resolve]).toEqual(['e', 1]);
  });

  it('l’adversaire Inconscient que mène le siège MJ : son tour est sauté, un point en réserve ou non', () => {
    const banc = combat({ h: { conditions: [] }, ennemi: { resolve: 1, conditions: [{ ...KO }] } });
    mettreLeMJ(banc);
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, combattantDeTest({ id: 'e2', camp: 'ennemis', pos: { x: 17, y: 2 } })] } });
    ouvrirLeTourSuivant(banc, 'g', 'e');
    expect(actif(banc)).toBe('h');
  });

  it('un groupe dont chacun est Inconscient perd, un point en réserve ou non', () => {
    const banc = combat({ g: { conditions: [{ ...KO }] } });
    ouvrirLeTourSuivant(banc, 'g', 'h');
    expect(banc.getState().battle!.over).toMatchObject({ groupe: 'defaite' });
  });
});
