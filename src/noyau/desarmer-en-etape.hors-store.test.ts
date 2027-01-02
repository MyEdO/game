/**
 * Désarmer du LDB, étape de la cascade (LDB 10 l.306) : le Test opposé de Corps à corps du meneur contre le Corps à corps
 * de l'adversaire, figé à l'ouverture, que le meneur doit remporter (LDB 12 l.160) ; l'élan du vainqueur et du vaincu
 * (LDB 14 l.206, l.217), la conséquence par paliers de marge, puis l'Action. Le Talent, l'action et la lame sont des
 * fixtures du catalogue.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { armeADesarmer, armeDeLaParadeOuDeLaMain } from '../engine/combat';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { engage } from '../engine/engagement';
import { mainLibrePour } from '../engine/items/reception';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { garanti } from '../lib/garanti';
import { nomDe } from '../engine/nom';
import { emptyNarratif } from './monde/campaignNarratif';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { scatter } from '../engine/scatter';
import { chebyshev } from '../engine/grid';
import { sceneMetresPerTile } from '../geometry/grid';
import { actionGate } from './actionRegistry';
import { offresDeLActif } from './verbesDeLaBarre';
import { glisseDeLaMain } from './combat/attaque';
import { runEnemyAI } from './combat/tourDeLIA';
import { draineCascade } from './cascade.testkit';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import { cibleDe, evaluateTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const TALENT = 'desarmer-de-la-fixture';
const LAME = 'lame-de-la-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 };
const ACTION = {
  id: 'desarmer', type: 'actions', label: 'Désarmer', surface: 'situation', gate: ['desarmer-connu', 'action-libre-hors-frenesie', 'adversaire-a-desarmer'],
  run: 'tenterDeDesarmer', coutAction: 'action', rule: { id: TALENT, type: 'talent' }, rendu: null,
};
const disarm = (trigger: string, saisie: boolean) => ({
  trigger, on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'disarm', ...(saisie ? { saisie: true } : {}) }] } },
});

/** Les documents du banc, le Talent (base 4e, variante 5e qui arme le mode de touche), l'action et la lame de fixture. */
function documentsDuDesarmer(): Record<string, unknown> {
  const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
  return {
    ...base,
    'talents.json': [...(base['talents.json'] ?? []), {
      id: TALENT, type: 'talents', label: 'Désarmer de la fixture', desc: 'Texte.', source: SOURCE, max: 3,
      test: { raw: 'Test du Talent', matches: [{ skill: { id: 'corps-a-corps' }, when: { kind: 'testDAction', action: { id: 'desarmer' } } }] },
      combat: { desarmer: { distance: 2, direction: 4, saisie: 6 }, volDeLArmeDesarmee: { n: 1, sides: 10 } }, effects: [disarm('onDesarmement', false), disarm('onSaisieEnLAir', true)],
      variants: [{ when: { coeur: '5e' }, source: SOURCE, combat: { armeLeModeDeTouche: 'desarmement', drDuDesarmement: 4, volDeLArmeDesarmee: { n: 1, sides: 10 } } }],
    }],
    'actions.json': [...(base['actions.json'] ?? []).filter((a) => a.id !== 'desarmer'), ACTION],
    'trappings.json': [...(base['trappings.json'] ?? []), {
      id: LAME, type: 'trappings', label: 'Lame de la fixture', accord: 'feminin', categorie: 'melee', subType: { id: 'base' }, enc: 0, availability: 'commune', reach: 'Moyenne',
      localisation: null, pa: null, damage: { plusBF: true, flat: 2 }, qualities: [], price: { gold: 0, silver: 1, brass: 0 }, source: SOURCE,
    }],
  };
}
const CAT = composer(documentsDuDesarmer(), { regles: {} });
const CAT_5E = composer(documentsDuDesarmer(), { regles: {}, coeur: '5e' });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const CARS = { 'capacite-de-combat': 50, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };

function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4, size: 'moyenne',
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0, ...p,
  }) as Combatant;
}

/** `c` tient en main principale une lame de fixture, et en main secondaire une autre si `deuxMains`. Rend l'uid de la
 *  première. */
function armer(c: Combatant, cat: Catalogue, deuxMains = false): string {
  const [lame, autre] = [itemFromTrappingById(LAME, idsDeTest, undefined, undefined, cat)!, itemFromTrappingById(LAME, idsDeTest, undefined, undefined, cat)!];
  Object.assign(c, { items: deuxMains ? [lame, autre] : [lame], loadouts: [{ id: `set-${c.id}`, main: lame.uid, ...(deuxMains ? { secondaire: autre.uid } : {}) }], activeLoadoutId: `set-${c.id}` });
  recomputeLoadout(c, cat);
  return lame.uid;
}

/** Le héros `h` (Désarmer `niveaux`) Engagé contre l'ennemi `e` armé de la lame, à son tour ; `h` a les mains libres
 *  (`mainsPleines` : deux lames). Rend l'uid de la lame de `e`. */
function duel(opts: { niveaux?: number; mainsPleines?: boolean; e?: Partial<Combatant>; h?: Partial<Combatant>; cat?: Catalogue } = {}): string {
  const cat = opts.cat ?? CAT;
  if (cat !== CAT) banc = ouvrirLeBanc({ catalogue: cat });
  const H = combattant({ id: 'h', pos: { x: 2, y: 2 }, talents: opts.niveaux === 0 ? [] : [{ talentId: TALENT, times: opts.niveaux ?? 1 }] as Combatant['talents'], ...opts.h });
  const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 3, y: 2 }, characteristics: { ...CARS, 'capacite-de-combat': 30 }, ...opts.e });
  Object.assign(H, { items: [], loadouts: [{ id: 'set-h' }], activeLoadoutId: 'set-h' });
  if (opts.mainsPleines) armer(H, cat, true);
  const lame = armer(E, cat);
  engage(H, E);
  const order = ['h', 'e'];
  banc.setState({
    mode: 'battle', party: [H], scene: emptyScene('desarmer'), pendingCascade: null,
    battle: { combatants: [H, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
  return lame;
}

const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const tient = (id: string, uid: string): boolean => vif(id).weapons.some((w) => w.uid === uid);
const auSol = (): { pos: { x: number; y: number }; uids: string[] }[] => {
  const s = banc.getState();
  return Object.entries(s.objetsAuSol).map(([id, lot]) => ({ pos: { ...s.scene!.entities.find((e) => e.id === id)!.pos! }, uids: lot.map((i) => i.uid) }));
};
/** La case où tombe une arme désarmée de `e`, dans la direction `direction` du diagramme, à `pieds` pieds. */
const arrivee = (direction: number, pieds: number) => {
  const s = banc.getState();
  return scatter(vif('h').pos!, vif('e').pos!, direction, pieds * 0.3048, sceneMetresPerTile(s.scene), s.scene?.dimensions, CAT);
};
const offre = () => {
  const s = banc.getState();
  return offresDeLActif({ scene: s.scene, active: vif('h'), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'desarmer');
};

/** Les dés de la Dispersion que le banc pose : la direction, puis la distance en pieds. */
const DIRECTION = 5;
const PIEDS = 7;

/** Le d100 `adverse` figé à l'ouverture, le d100 `meneur` du héros, puis la cascade drainée : `choix` tranche les étapes à
 *  choix, la Dispersion tombe à `DIRECTION`, `PIEDS`. Rend les genres d'étape joués. */
function desarmer(adverse: number, meneur: number, choix: (e: CascadeStep) => string | undefined = () => undefined): string[] {
  deDeCombat(adverse);
  banc.getState().tenterDeDesarmer('e');
  const poser = (e: CascadeStep): number | undefined => {
    if (e.kind === 'desarmer') return meneur;
    if (e.kind === 'dispersionDe') return e.meta?.dispersion?.direction === undefined ? DIRECTION : PIEDS;
    return undefined;
  };
  return draineCascade(banc.getState, 30, poser, choix);
}

describe('Désarmer du LDB, étape de la cascade (LDB 10 l.306)', () => {
  describe('l’offre', () => {
    it('s’offre au porteur du Talent contre un adversaire Engagé armé de même Taille', () => {
      duel();
      expect(offre()?.gate).toEqual({ ok: true });
    });

    it.each<[string, Partial<Combatant>]>([
      ['allié', { camp: 'groupe' }],
      ['plus grand', { size: 'grande' }],
      ['sans arme', { weapons: [], items: [], loadouts: [] }],
    ])('contre un adversaire %s, l’offre se ferme', (_nom, e) => {
      duel();
      Object.assign(vif('e'), e);
      expect(offre()?.gate).toEqual({ ok: false, reason: { motif: 'aucuneArmeADesarmer' } });
    });

    it('la présence d’un adversaire éligible ne permet pas de se désigner soi-même', () => {
      duel();
      const { scene, battle, catalogue, gameTime } = banc.getState();
      const contexte = { scene, battle: battle!, catalogue, gameTime, active: vif('h') };
      expect(actionGate('desarmer', { ...contexte, args: { targetId: 'e' } })).toEqual({ ok: true });
      expect(actionGate('desarmer', { ...contexte, args: { targetId: 'h' } })).toEqual({ ok: false, reason: { motif: 'aucuneArmeADesarmer' } });
    });

    /** La mécanique est celle de l'appelant, sous un même catalogue au cœur 4e : l'action perd toute arme tenue
     *  (LDB 10 l.306), le mode de touche seulement celle de la parade ou de la main (CRB 021 l.195). */
    it('une arme en main secondaire seule se perd à l’action, et au mode de touche seulement sur sa parade', () => {
      const uid = duel();
      const e = vif('e');
      Object.assign(e.loadouts![0], { main: undefined, secondaire: uid });
      recomputeLoadout(e, CAT);
      expect(armeADesarmer(e, trappingDuCatalogue(CAT), CAT)?.uid).toBe(uid);
      expect(armeDeLaParadeOuDeLaMain(e, undefined, trappingDuCatalogue(CAT), CAT)).toBeUndefined();
      expect(armeDeLaParadeOuDeLaMain(e, e.weapons.find((w) => w.uid === uid), trappingDuCatalogue(CAT), CAT)?.uid).toBe(uid);
      expect(offre()?.gate).toEqual({ ok: true });
    });

    it('une seule main utilisable ne laisse aucune main libre quand elle tient déjà une lame', () => {
      duel({ h: { traumas: [{ uid: 'main', label: 'Main perdue', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }] }] } });
      const h = vif('h');
      const objet = vif('e').items![0];
      expect(mainLibrePour(h, objet, CAT)).toBe('main');
      armer(h, CAT);
      expect(mainLibrePour(h, objet, CAT)).toBeUndefined();
    });

    it('sans le Talent, l’action n’a pas lieu d’être', () => {
      duel({ niveaux: 0 });
      expect(offre()).toBeUndefined();
    });

    it('au cœur 5e, la variante du Talent arme le mode de touche : l’action n’est pas offerte', () => {
      duel({ cat: CAT_5E });
      expect(offre()).toBeUndefined();
    });
  });

  describe('l’arme fixée à la main par la fiche d’un objet du narratif (#6720)', () => {
    const GANTELET = 'gantelet-du-narratif';
    /** `e` tient sa lame sous la fiche d'un objet du narratif fixé à la main, sans objet possédé : seule cette fiche,
     *  résolue par `objetDuNarratif`, dit que l'arme ne tombe pas. ADE II 12 l.93 */
    function fixerParLeNarratif(): string {
      const uid = duel();
      const lame = garanti(entreeDe('trappings', LAME, CAT), LAME, 'lame de la fixture');
      banc.setState({ campaignNarratif: { ...emptyNarratif(), objets: [{ ...lame, id: GANTELET, capabilities: { disarmImmune: true } }] } });
      const e = vif('e');
      poserLInventaire(e, []);
      e.weapons = e.weapons.map((w) => (w.uid === uid ? { ...w, trappingId: GANTELET } : w));
      return uid;
    }

    /** MUTATION : rendre à `armeADesarmer` (`engine/combat.ts`) le résolveur du catalogue — l'offre s'ouvre. */
    it('l’offre se ferme', () => {
      fixerParLeNarratif();
      expect(offre()?.gate).toEqual({ ok: false, reason: { motif: 'aucuneArmeADesarmer' } });
    });

    /** MUTATION : retirer `resolveTrapping` de `crochetDuSol` (`noyau/objetsAuSol.ts`) — l'arme glisse. */
    it('la main qui glisse la garde : l’op `disarm` lit la même fiche', () => {
      const uid = fixerParLeNarratif();
      const arme = vif('e').weapons.find((w) => w.uid === uid)!;
      const { lignes, tient: garde } = glisseDeLaMain(banc.getState, banc.setState, vif('e'), 'main');
      expect(garde).toBe(true);
      expect(lignes).toEqual([{ sorte: 'sansObjet', nom: nomDe(vif('e')), raison: { op: 'disarm', fixee: objetTenu(arme) } }]);
      expect(tient('e', uid)).toBe(true);
    });
  });

  describe('l’étape', () => {
    it('le Corps à corps du héros, opposé au Corps à corps figé de l’adversaire, que le héros doit remporter', () => {
      duel({ e: { advantage: elanFixe(2) } });
      deDeCombat(30);
      banc.getState().tenterDeDesarmer('e');
      const etape = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'desarmer');
      expect(etape).toMatchObject({
        actorId: 'h', result: null, stake: { key: { dataset: 'flux', kind: 'desarmer-test' } },
        meta: { source: { kind: 'action', id: 'desarmer' }, opposed: { attackerId: 'e', test: { skill: { id: 'corps-a-corps' } }, defenderMustWin: true, aT: { base: 30, target: 50, roll: 30, sl: 2 } } },
      });
    });
  });

  describe('la conséquence, par paliers de marge', () => {
    it('deux acquisitions font passer une réussite de 2 à 4 DR de marge (LDB 10 l.19)', () => {
      duel({ niveaux: 2 });
      expect(desarmer(30, 30)).toEqual(['desarmer', 'issueDuDesarmer', 'directionDuDesarmer']);
    });

    it('deux acquisitions ne bonifient pas un jet raté, même si les deux adversaires échouent', () => {
      const lame = duel({ niveaux: 2 });
      expect(desarmer(40, 70)).toEqual(['desarmer']);
      expect(tient('e', lame)).toBe(true);
    });

    it('gagné de 1 DR : l’arme tombe à 1d10 pieds dans la direction de la Dispersion ; le vainqueur gagne +1 Avantage, l’Action est payée', () => {
      const lame = duel();
      const kinds = desarmer(30, 50);
      expect(kinds).toEqual(['desarmer', 'dispersionDe', 'dispersionDe']);
      expect([tient('e', lame), auSol()]).toEqual([false, [{ pos: arrivee(DIRECTION, PIEDS), uids: [lame] }]]);
      expect([elanDe(vif('h')), elanDe(vif('e')), banc.getState().battle!.acted]).toEqual([1, 0, true]);
    });

    it('aux mêmes dés, deux Avantages donnent au défenseur 2 DR contre 1 et il conserve sa lame (LDB 14 l.213)', () => {
      const lame = duel({ e: { advantage: elanFixe(2) } });
      expect(desarmer(30, 50)).toEqual(['desarmer']);
      expect([tient('e', lame), auSol()]).toEqual([true, []]);
      expect([elanDe(vif('h')), elanDe(vif('e')), banc.getState().battle!.acted]).toEqual([0, 3, true]);
    });

    it('avec 3 DR contre 2, le héros fait perdre au défenseur sa lame et ses deux Avantages (LDB 14 l.217)', () => {
      const lame = duel({ e: { advantage: elanFixe(2) } });
      expect(desarmer(30, 30)).toEqual(['desarmer', 'dispersionDe', 'dispersionDe']);
      expect([tient('e', lame), elanDe(vif('h')), elanDe(vif('e'))]).toEqual([false, 1, 0]);
    });

    it('gagné de 2 DR : le héros choisit la distance, la direction reste à la Dispersion', () => {
      const lame = duel();
      const kinds = desarmer(30, 40, (e) => (e.kind === 'issueDuDesarmer' ? '3' : undefined));
      expect(kinds).toEqual(['desarmer', 'issueDuDesarmer', 'dispersionDe']);
      expect(auSol()).toEqual([{ pos: arrivee(DIRECTION, 3), uids: [lame] }]);
    });

    it('gagné de 4 DR : le héros choisit la distance et la direction, aucun dé ; la saisie ne s’offre pas', () => {
      const lame = duel();
      let options: string[] = [];
      const kinds = desarmer(30, 20, (e) => {
        if (e.kind === 'issueDuDesarmer') { options = e.options!.map((o) => o.key); return '10'; }
        return e.kind === 'directionDuDesarmer' ? '2' : undefined;
      });
      expect(kinds).toEqual(['desarmer', 'issueDuDesarmer', 'directionDuDesarmer']);
      expect(options).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
      expect([tient('e', lame), auSol()]).toEqual([false, [{ pos: arrivee(2, 10), uids: [lame] }]]);
    });

    it('gagné de 6 DR, une main libre : le héros saisit l’arme au vol, en main', () => {
      const lame = duel();
      const kinds = desarmer(50, 20, (e) => (e.kind === 'issueDuDesarmer' ? 'saisir' : undefined));
      expect(kinds).toEqual(['desarmer', 'issueDuDesarmer']);
      expect([tient('e', lame), tient('h', lame), auSol()]).toEqual([false, true, []]);
    });

    it('gagné de 6 DR, sans main libre : la saisie ne s’offre pas', () => {
      duel({ mainsPleines: true });
      let options: string[] = [];
      desarmer(50, 20, (e) => {
        if (e.kind === 'issueDuDesarmer') options = e.options!.map((o) => o.key);
        return undefined;
      });
      expect(options).not.toContain('saisir');
    });

    it('le défenseur l’emporte : rien ne tombe, il gagne +1 Avantage, le héros perd le sien ; l’Action est payée', () => {
      const lame = duel({ h: { advantage: elanFixe(2) } });
      expect(desarmer(10, 90)).toEqual(['desarmer']);
      expect([tient('e', lame), elanDe(vif('h')), elanDe(vif('e')), banc.getState().battle!.acted]).toEqual([true, 0, 1, true]);
    });

    it('égalité parfaite (même DR, même valeur) : statu quo, l’Action est payée (LDB 12 l.160)', () => {
      const lame = duel({ e: { characteristics: CARS } });
      expect(desarmer(60, 60)).toEqual(['desarmer']);
      expect([tient('e', lame), elanDe(vif('h')), elanDe(vif('e')), banc.getState().battle!.acted]).toEqual([true, 0, 0, true]);
    });
  });

  it('l’IA désarme par le verbe du joueur, l’arme au plus loin, dans la direction qui l’éloigne du porteur', () => {
    const H = combattant({ id: 'h', pos: { x: 3, y: 2 }, characteristics: { ...CARS, 'capacite-de-combat': 30 } });
    const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 2, y: 2 }, talents: [{ talentId: TALENT, times: 1 }] as Combatant['talents'], characteristics: { ...CARS, 'capacite-de-combat': 70, force: 10 } });
    const lame = armer(H, CAT);
    armer(E, CAT);
    engage(E, H);
    const order = ['e', 'h'];
    banc.setState({
      mode: 'battle', party: [H], scene: emptyScene('desarmer'), pendingCascade: null,
      battle: { combatants: [E, H], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
    });
    deDeCombat(30);
    runEnemyAI(banc.getState, banc.setState, 'e');
    const [adverse] = banc.getState().pendingCascade!.participants;
    expect([adverse.kind, adverse.actorId, adverse.result]).toEqual(['adverseDuTestOppose', 'h', null]);
    banc.getState().jetLancer('cascade', adverse.id);
    banc.getState().jetValider('cascade');
    banc.jusquA((st) => !st.battle!.combatants.find((c) => c.id === 'h')!.weapons.some((w) => w.uid === lame) || st.battle!.turn !== 0);
    banc.abandonner();
    expect(tient('h', lame)).toBe(false);
    const [{ pos }] = auSol();
    expect(chebyshev(pos, { x: 3, y: 2 }), 'au plus loin du porteur').toBe(Math.max(...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
      const s = banc.getState();
      const p = scatter({ x: 2, y: 2 }, { x: 3, y: 2 }, n, 10 * 0.3048, sceneMetresPerTile(s.scene), s.scene?.dimensions, CAT);
      return chebyshev(p, { x: 3, y: 2 });
    })));
  });

  /** MUTATION : `ouvrirLEtape` sur le choix de `ouvrirLaManoeuvre` (`noyau/battement.ts`) — rouge. */
  it('en cadence Rapide, le choix de l’adversaire attend le joueur (#7103)', () => {
    duel();
    const { battle } = banc.getState();
    const second = { ...structuredClone(vif('e')), id: 'e2', pos: { x: 1, y: 2 } };
    engage(vif('h'), second);
    banc.setState({ battle: { ...battle!, combatants: [...battle!.combatants, second], order: [...battle!.order, 'e2'], baseOrder: [...battle!.order, 'e2'] } });
    try {
      setCadence('rapide');
      banc.getState().tenterDeDesarmer();
      banc.reprendreLesEnAttente();
      const choix = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'adversaireADesarmer');
      expect([choix?.kind, choix?.chosen, willAutoResolve(banc.getState())]).toEqual(['adversaireADesarmer', undefined, false]);
    } finally { resetCadence(); }
  });

  it('la réussite prend le Talent de l’action et les DR d’effet du Corps à corps et de sa Caractéristique (LDB 10 l.19, l.304 ; MDG 41 l.81, l.85)', () => {
    const dr = (opts: Parameters<typeof duel>[0]): number => {
      duel(opts);
      deDeCombat(95);
      banc.getState().tenterDeDesarmer('e');
      const id = banc.getState().pendingCascade!.participants.find((e) => e.kind === 'desarmer')!.id;
      banc.getState().jetLancer('cascade', id);
      banc.getState().jetImposerLeResultat('cascade', 1, id);
      const { result, ...ligne } = banc.getState().pendingCascade!.participants.find((e) => e.id === id)!;
      return (result as CascadeRoll).sl - evaluateTest(1, cibleDe({ ...ligne, target: ligne.target! })).sl;
    };
    const chansons = [{ skill: { id: 'corps-a-corps' }, bonus: 1 }, { characteristic: 'capacite-de-combat', bonus: 3 }];
    expect(dr({ niveaux: 2 })).toBe(2);
    expect(dr({ niveaux: 2, h: { activeEffects: [{ label: 'Chansons', bonus: 0, duration: { scale: 'adventure' }, drBonus: chansons }] as never } })).toBe(6);
  });
});
