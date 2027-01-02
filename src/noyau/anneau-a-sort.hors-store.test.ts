/** L'objet qui lance son Sort sans Test, anneau, livre ou parchemin impie : son issue à +0 DR, sa recharge, ses Expositions.
 *  ADE II 21 l.416, l.457-465 ; LDB 46 l.104, l.159 ; SHP 06 l.23 ; LRCC 21 l.334, l.342 ; MyEdO/game#742, #5934 */
import { draineEtapes } from './cascade.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { DOMAINE_B, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { tirerLeSort } from '../engine/lecture';
import { castTestOf, castOvercastSurplus } from '../engine/testDeMagie';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomDe } from '../engine/nom';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { effectiveSpellOf } from './combat/surincantation';
import { isDispellableCast } from './combat/dissipation';
import type { BattleState } from './etatDeBataille';
import { supportDuSort } from './combat/supportDuSort';
import { fenetreDIncantation } from './fenetreDIncantation';
import { gestesDeLObjet } from './gestesDeLObjet';
import { jetsEnVue } from './jetsEnVue';
import { sourceDeLaGraine } from './rollSeam';
import { spawnEnemy } from './monde/spawn';
import { FLOWS } from './rollFlowSpecs';
import { fermeturesDuFlux } from './verbesOuverts';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { makeRNG } from '../engine/dice';
import { corruptionDue } from './corruptionDue.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const LIVRE = { book: 'livre-de-base', page: 1 } as const;
const NOIR = { ...DOMAINE_B, id: 'domaine-noir-de-test' };
const sort = (id: string, domaine?: string) => ({
  ...SORT_COMMUN, id, label: `Sort ${id}`, cn: 4, range: { kind: 'self' }, target: { kind: 'self' },
  effects: { kind: 'sequence', etapes: [] }, ...(domaine ? { commun: undefined, domain: { id: domaine } } : {}),
}) as never;
const SORT = 'sort-sur-soi-de-test';
const SORT_NOIR = 'sort-noir-de-test';
const PROJECTILE = 'projectile-de-test';
const ANNEAU = 'anneau-a-sort-de-test';
const RUBIS = 'anneau-a-trois-sorts-de-test';
const OBSCUR = 'anneau-obscur-de-test';
const ECORCE = 'ecorce-de-test';
const RECUEIL = 'recueil-de-test';
const IMPIE = 'parchemin-impie-de-test';
const MORT = 'anneau-a-deux-usages-de-test';
const LETTRE = 'talent-de-lecture-de-test';
const TABLE = 'table-des-sorts-de-test';
const EXPOSE = { kind: 'si', condition: { kind: 'domaineDeLObjet', parmi: [NOIR.id] }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'moderee', nature: 'physique' }] } } };
const bijou = (id: string, champs: object) => ({
  id, type: 'trappings', accord: 'masculin', availability: null, price: null, label: `Objet ${id}`, categorie: 'trapping',
  subType: { id: 'vetements-et-accessoires' }, qualities: [], source: LIVRE, ...champs,
}) as never;
const CAT = catalogueAvec({
  'domains.json': [NOIR],
  'spells.json': [sort(SORT), sort(SORT_NOIR, NOIR.id), { ...SORT_COMMUN, id: PROJECTILE, label: 'Projectile de test', cn: 4, missile: true, damage: 4 }],
  'trappings.json': [
    bijou(ANNEAU, { specsSource: 'sorts', lecture: { sansTest: true, effects: EXPOSE }, recharge: { heures: 24 } }),
    bijou(RUBIS, { lecture: { sansTest: true, spell: { id: PROJECTILE } }, recharge: { heures: 24, usages: 3 } }),
    bijou(OBSCUR, { lecture: { sansTest: true, spell: { id: SORT }, when: { kind: 'not', of: { kind: 'astreVisible', astre: { id: 'soleil' } } }, imparfaite: 'mineure' }, recharge: { heures: 24 } }),
    bijou(RECUEIL, { lecture: { sansTest: true, spells: [SORT, SORT_NOIR], when: { kind: 'has', who: 'caster', what: 'talent', ref: { id: LETTRE } } }, recharge: { heures: 24 } }),
    bijou(IMPIE, { specsSource: 'sorts', lecture: { sansTest: true, domain: { id: NOIR.id } } }),
    bijou(MORT, { lecture: { sansTest: true, spell: { id: SORT }, dr: 6 }, doses: 2 }),
    bijou(ECORCE, { specsSource: 'creaturesVisees' }),
  ],
  'talents.json': [{ id: LETTRE, type: 'talents', label: 'Talent de lecture de test', max: 1, desc: 'Talent de test.', source: LIVRE }] as never,
  'tables.json': [{
    id: TABLE, type: 'tables', kind: 'tiree', label: 'Table des Sorts de test', die: { n: 1, sides: 100 }, source: LIVRE,
    entries: [{ min: 1, max: 100, id: 'noir', label: 'Noir', ops: [{ op: 'giveTrapping', objet: { id: ANNEAU }, sortTire: { famille: 'arcane', domain: { id: NOIR.id }, ni: 12, table: { id: TABLE } } }] }],
  }] as never,
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); banc.getState().ensemencerLeTirage(21); });

const objet = (id: string, spec?: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, equipped: true, ...(spec ? { spec } : {}) });
/** Un héros sans Talent ni Compétence, porteur de `item`. */
const porteur = (item: ItemInstance) => combattantDeTest({ id: 'porteur', camp: 'groupe', items: [item] });
const etat = () => banc.getState();
const heros = (h: Combatant) => etat().party.find((x) => x.id === h.id)!;
const vise = (h: Combatant, item: ItemInstance, sortId: string) => etat().incanterLeSort(h.id, sortId, h.id, item.uid);
const offre = (h: Combatant, item: ItemInstance) => gestesDeLObjet(etat(), h.id, item.uid)!.lire!;

/** `h` à son tour, face à un ennemi à deux cases. */
function auCombat(h: Combatant) {
  h.pos = { x: 5, y: 5 };
  const e = spawnEnemy({ ref: 'humain' }, 'e', { x: 7, y: 5 }, sourceDeLaGraine);
  e.skills = [];
  const order = [h.id, e.id];
  const battle: BattleState = {
    combatants: [h, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  };
  banc.setState({ mode: 'battle', scene: emptyScene('s', 20, 20) as never, battle, party: [h], net: { ...etat().net, gmSeat: 0 } });
  return e;
}
/** `h` lance le Projectile de `a` sur `e` : la case de l'anneau vise, le clic ouvre la fenêtre. */
function viseLEnnemi(a: ItemInstance, e: Combatant) {
  banc.jouerLaCase('lecture-de-parchemin', { spellId: PROJECTILE, itemUid: a.uid });
  banc.actions.cliquerLeCombattant(e.id);
}

describe('l’anneau de sort', () => {
  it('lance son Sort sans rien à jeter, à +0 DR, et s’annule tant qu’il n’est pas validé (l.459, l.465)', () => {
    const a = objet(ANNEAU, SORT);
    const h = porteur(a);
    banc.setState({ party: [h] });
    vise(h, a, SORT);
    expect(incantationEnCours(etat())!.result).toMatchObject({ cast: true, sansTest: true, sl: 0 });
    expect(fenetreDIncantation(etat())).toMatchObject({ jete: true, ligne: null, ni: null, issue: { genre: 'lance' }, annulation: null });
    expect(jetsEnVue(etat())).toEqual([]);
    expect(fermeturesDuFlux(etat(), 'cascade', idDeLIncantation(etat()))).toMatchObject({ lancer: 'nonOffert', relancer: 'nonOffert', annuler: null, valider: null });
    etat().jetAnnuler('cascade');
    expect(incantationEnCours(etat())).toBeNull();
    expect(offre(heros(h), a).refus, 'l’annulation ne dépense rien').toBeNull();
  });

  it('qui donne son DR le lance à ce DR, son surplus mesuré au NI du Sort, et part à son dernier usage (PDTC 63 l.126 ; LDB 47 l.17)', () => {
    const a = objet(MORT);
    const h = porteur(a);
    banc.setState({ party: [h] });
    const restent = [1, 2].map(() => {
      vise(heros(h), heros(h).items![0], SORT);
      const { result } = incantationEnCours(etat())!;
      expect(result).toMatchObject({ cast: true, sansTest: true, sl: 6 });
      expect(castOvercastSurplus({}, result!, undefined, heros(h), CAT), 'DR 6, NI 4').toBe(2);
      etat().jetValider('cascade');
      return heros(h).items!.length;
    });
    expect(restent).toEqual([1, 0]);
  });

  it('se contre comme tout Sort, à +0 DR (LDB 46 l.159)', () => {
    const a = objet(ANNEAU, SORT);
    const h = porteur(a);
    banc.setState({ party: [h] });
    vise(h, a, SORT);
    const pc = incantationEnCours(etat())!;
    expect(isDispellableCast(pc, effectiveSpellOf(pc, h, CAT)!, CAT)).toBe(true);
    expect(castTestOf(pc.result!, CAT)).toMatchObject({ success: true, sl: 0, base: 0 });
  });

  it('n’est pas détruit : il se recharge vingt-quatre heures (ADE II 21 l.463)', () => {
    const a = objet(ANNEAU, SORT);
    const h = porteur(a);
    banc.setState({ party: [h], gameTime: 600 });
    vise(h, a, SORT);
    etat().jetValider('cascade');
    expect(heros(h).items!.map((i) => i.uid)).toEqual([a.uid]);
    expect(offre(h, a)).toEqual({ refus: { motif: 'objetEnRecharge', objet: dataLabel(a.label), heures: 24 }, choix: [] });
    vise(h, a, SORT);
    expect(incantationEnCours(etat())).toBeNull();
    banc.setState({ gameTime: 600 + 24 * 60 });
    expect(offre(h, a).refus).toBeNull();
  });

  it('non porté, ne lance rien (ADE II 21 l.465)', () => {
    const a = { ...objet(ANNEAU, SORT), equipped: false };
    const h = porteur(a);
    banc.setState({ party: [h] });
    expect(offre(h, a)).toEqual({ refus: { motif: 'objetNonPorte', qui: nomDe(h), objet: dataLabel(a.label) }, choix: [] });
  });

  it('expose à la Corruption selon le Domaine de son Sort, comme un parchemin (ADE II 21 l.416, ADE II 21 l.463)', () => {
    const joue = (sortId: string) => {
      const a = objet(ANNEAU, sortId);
      const h = porteur(a);
      banc.setState({ party: [h], pendingCascade: null, suspendedCascades: [] });
      vise(h, a, sortId);
      etat().jetValider('cascade');
      return corruptionDue(etat())?.niveau ?? null;
    };
    expect(joue(SORT)).toBeNull();
    expect(joue(SORT_NOIR)).toBe('moderee');
  });
});

describe('l’anneau à l’ombre du soleil (SHP 06 l.23)', () => {
  const [MIDI, MINUIT] = [12 * 60, 0];
  const poser = (gameTime: number, ambiance: 'interieur' | 'exterieur') => {
    const a = objet(OBSCUR);
    const h = porteur(a);
    banc.setState({ party: [h], gameTime, scene: { ...emptyScene('s', 5, 5), ambiance } });
    return { a, h };
  };
  it.each([[MIDI, 'exterieur', false], [MIDI, 'interieur', true], [MINUIT, 'exterieur', true]] as const)('à la minute %i, %s : il sert, %s', (gameTime, ambiance, sert) => {
    const { a, h } = poser(gameTime, ambiance);
    expect(offre(h, a).refus?.motif).toBe(sert ? undefined : 'conditionDOptionNonTenue');
  });
  it('chaque usage appelle une Incantation Imparfaite mineure', () => {
    const { a, h } = poser(MINUIT, 'exterieur');
    vise(h, a, SORT);
    expect(incantationEnCours(etat())!.result).toMatchObject({ cast: true, sansTest: true });
    etat().jetValider('cascade');
    expect(etat().pendingCascade?.participants.map((p) => p.kind)).toEqual(['incantation', 'tableDIncantationImparfaite']);
  });
});

describe('le sceptre qui se recharge trois Rounds (Salzenmund 56 l.69-71)', () => {
  it('ne sert plus tant que court sa recharge', () => {
    const lecture = entreeDe('trappings', 'sceptre-de-la-mort-ardente', CAT)!.lecture as { spell: { id: string } };
    const a = objet('sceptre-de-la-mort-ardente');
    const h = porteur(a);
    const refus = () => {
      auCombat(h);
      const lu = supportDuSort(etat(), h, entreeDe('spells', lecture.spell.id, CAT)!, a.uid);
      return 'refus' in lu ? lu.refus.motif : null;
    };
    expect(refus()).toBeNull();
    opsAuxDes(h, [{ op: 'effetDurable', effet: 'sceptre-qui-se-recharge', durationRounds: 3 }] as never, { idNeuf: idsDeTest, catalogue: CAT } as never, makeRNG(4));
    expect(refus()).toBe('conditionDOptionNonTenue');
  });
});

describe('l’anneau à trois usages, au Sort de sa fiche', () => {
  it('jette la Localisation de son Projectile, et rien d’autre (LDB 46 l.104)', () => {
    const a = objet(RUBIS);
    const h = porteur(a);
    const e = auCombat(h);
    viseLEnnemi(a, e);
    const lignes = () => jetsEnVue(etat()).find((j) => j.flux === 'cascade')!.lignes;
    expect(incantationEnCours(etat())!.result).toBeNull();
    expect(lignes()).toMatchObject([{ genre: 'table', etat: 'aJouer', jet: null }]);
    jeterLIncantation(etat());
    const res = incantationEnCours(etat())!.result!;
    expect(res).toMatchObject({ cast: true, sansTest: true, sl: 0, hit: true });
    expect(lignes()).toMatchObject([{ genre: 'table', etat: 'revele', jet: { d100: res.roll } }]);
    expect(FLOWS.cascade.issuesDesTests(banc.getState), 'aucun Test, donc aucune issue (ADE II 21 l.463)').toEqual([]);
    expect(fermeturesDuFlux(etat(), 'cascade', idDeLIncantation(etat()))).toMatchObject({ relancer: expect.any(String), annuler: expect.any(String), valider: null });
    etat().jetValider('cascade');
    const apres = etat().battle!.combatants.find((c) => c.id === e.id)!;
    expect(apres.wounds.current).toBeLessThan(e.wounds.max);
  });

  it('son Projectile se siphonne comme un Sort incanté (VDM 96 l.101)', () => {
    const a = objet(RUBIS);
    const h = porteur(a);
    const e = auCombat(h);
    e.traits = [...(e.traits ?? []), { id: 'siphonnage-de-sort' }];
    e.characteristics = { ...e.characteristics, 'force-mentale': 95 };
    viseLEnnemi(a, e);
    jeterLIncantation(etat());
    etat().jetValider('cascade');
    draineEtapes(etat, 20, (st) => (st.kind === 'operationsDe' ? 3 : st.target != null ? 100 : undefined), (st) => st.options?.find((o) => o.label === 'Oui')?.key);
    const de = (id: string) => etat().battle!.combatants.find((c) => c.id === id)!;
    expect(de(e.id).wounds.current).toBe(e.wounds.max);
    expect(de(h.id).wounds.current).toBeLessThan(h.wounds.max);
  });

  it('sert trois fois par vingt-quatre heures (ADE II 21 l.465)', () => {
    const a = objet(RUBIS);
    let h = porteur(a);
    const lances = [0, 1, 2, 3].map(() => {
      const e = auCombat(h);
      banc.jouerLaCase('lecture-de-parchemin', { spellId: PROJECTILE, itemUid: a.uid });
      const arme = etat().battle!.action === 'incantation';
      if (arme) {
        banc.actions.cliquerLeCombattant(e.id);
        jeterLIncantation(etat());
        etat().jetValider('cascade');
      }
      h = etat().battle!.combatants.find((c) => c.id === h.id)!;
      return arme;
    });
    expect(lances).toEqual([true, true, true, false]);
  });
});

describe('le livre dont chaque Sort se lance une fois par jour (LRCC 21 l.334)', () => {
  const lecteur = (talents: Combatant['talents']) => {
    const livre = objet(RECUEIL);
    const h = { ...porteur(livre), talents };
    banc.setState({ party: [h], gameTime: 600 });
    return { livre, h };
  };
  const sorts = (h: Combatant, livre: ItemInstance) => offre(h, livre).choix.map((c) => c.geste.args[1]);

  it('offre ses Sorts à qui remplit sa condition, et se recharge pour chacun', () => {
    const { livre, h } = lecteur([{ talentId: LETTRE, times: 1 }]);
    expect(sorts(h, livre)).toEqual([SORT, SORT_NOIR]);
    vise(h, livre, SORT);
    expect(incantationEnCours(etat())!.result).toMatchObject({ cast: true, sansTest: true, sl: 0 });
    etat().jetValider('cascade');
    expect(heros(h).items!.map((i) => i.uid), 'le livre reste').toEqual([livre.uid]);
    expect(sorts(h, livre)).toEqual([SORT_NOIR]);
    vise(h, livre, SORT);
    expect(incantationEnCours(etat())).toBeNull();
    banc.setState({ gameTime: 600 + 24 * 60 });
    expect(sorts(h, livre)).toEqual([SORT, SORT_NOIR]);
  });

  it('ne lance rien pour un autre', () => {
    const { livre, h } = lecteur([]);
    expect(offre(h, livre)).toMatchObject({ refus: { motif: 'conditionDOptionNonTenue' }, choix: [] });
  });
});

describe('le parchemin d’un seul Domaine (LRCC 21 l.342)', () => {
  it.each([[SORT_NOIR, undefined], [SORT, 'supportSansCeSort']])('%s', (id, motif) => {
    const p = objet(IMPIE, id);
    const h = porteur(p);
    banc.setState({ party: [h] });
    expect(offre(h, p).refus?.motif).toBe(motif);
  });
});

describe('le tirage de ce que porte l’anneau', () => {
  it('le Sort suit les deux jets de la table des parchemins (ADE II 21 l.400, ADE II 21 l.463)', () => {
    expect(tirerLeSort({ table: { id: TABLE } } as never, () => 1, CAT)).toBe(SORT_NOIR);
  });
  it('la Créature sort du Tableau de créature aléatoire (ADE II 21 l.466)', () => {
    const h = porteur(objet(ANNEAU, SORT));
    opsAuxDes(h, [{ op: 'giveTrapping', objet: { id: ECORCE }, target: { id: 'creature-aleatoire' } }] as never, { idNeuf: idsDeTest, catalogue: CAT } as never, makeRNG(4));
    const groupes = CAT['tables.json']!.find((x) => x.id === 'creature-aleatoire')!.entries.map((r) => r.id);
    expect(groupes).toContain(h.items!.find((i) => i.trappingId === ECORCE)!.spec);
  });
});
