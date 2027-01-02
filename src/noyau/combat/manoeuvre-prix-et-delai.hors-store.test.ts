/**
 * Ce qu'une manœuvre prend et quand elle se rouvre : le Mouvement du tour, le délai en heures, l'Engagement du début du
 * tour, et le jet unique contre tous ceux d'alentour. Fixtures déclarées au seam des datasets. #7491 ; CRB 115 l.374
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { schema } from '../../data/schemas/defs/creatures/maneuvers';
import { composer } from '../../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLElan } from '../../engine/elan';
import { engage, setEngaged } from '../../engine/engagement';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Combatant } from '../../engine/types';
import { projeter } from '../../hote/projection';
import { testScene } from '../../scenes/scene.testkit';
import { groupeDeScenario } from '../../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { imposerLesD100, lesDesA } from '../battleRng.testkit';
import { combatReduit, donnerUnTourNeuf, reluDans } from '../combatDeTest.testkit';
import { availableAttacks } from '../effetsDeManoeuvre';
import { ciblesDeManoeuvre } from '../combatManeuvers';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { SANS_VOILE } from '../monde/lineOfSight';
import { humanizeRefus } from '../codex/refus';
import { footprintN } from '../monde/footprint';
import { mountMovement } from '../mount';
import { sceneMetresPerTile } from '../../geometry/grid';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu, ouvrirLeTourSuivant } from '../ouvertureDuTour.testkit';
import { attaqueEnCours } from './attaqueEnCours';
import { poserLesBlessures } from '../../engine/characteristics';

const SOURCE = { book: 'livre-de-base', page: 0 };
const effets = (on: string, op: object) => [{ trigger: 'onHit', on, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } } }];
const SONNE = effets('victime', { op: 'condition', id: { id: 'sonne' } });
const manoeuvre = (id: string, plus: object) => ({
  id, type: 'maneuvers', label: id, kind: 'technique', activation: 'free', coutEnAvantage: 0, ciblage: 'soi', effects: effets('soi', { op: 'ap', amount: 1, durationRounds: 1 }), rendu: null, source: SOURCE, ...plus,
});
const FLOT = { kind: 'vomi', activation: 'action', stat: 'capacite-de-tir', difficulty: 'facile', defense: 'esquive', range: { plus: 2 }, effects: SONNE };
const MANOEUVRES = {
  soi: manoeuvre('elan-de-test', { movement: 'entier' }),
  melee: manoeuvre('ruade-de-test', { kind: 'morsure', ciblage: 'melee', damage: { plus: 2 }, effects: [], movement: 'entier' }),
  zone: manoeuvre('jet-de-test', { ...FLOT, ciblage: 'zone', range: { plus: 20 }, blast: { plus: 2 }, movement: 'entier' }),
  autour: manoeuvre('flot-de-test', { ...FLOT, ciblage: 'toutAutour', movement: 'entier', delaiHeures: 12 }),
  engagee: manoeuvre('hargne-de-test', { ouverte: { kind: 'engaged', auDebutDuTour: true } }),
};
poserLeDataset('maneuvers', (livre) => [...livre, ...Object.values(MANOEUVRES)] as never);
poserLeDataset('traits', (livre) => [...livre, ...Object.values(MANOEUVRES).map((m) => ({ id: `trait-${m.id}`, type: 'traits', label: m.id, grantsManeuvers: [{ id: m.id }], source: SOURCE }))] as never);

let banc: Banc;
let H: Combatant[];
let E: Combatant[];
const g = () => banc.getState();

function ouvrir(ennemis: number, coeur?: '5e'): void {
  banc = ouvrirLeBanc({ catalogue: coeur ? composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur }) : catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = combatReduit(banc, testScene(), groupeDeScenario(idsDeTest, ['soldat', 'chasseur']), ennemis));
  for (const c of [...H, ...E]) {
    c.traits = []; c.talents = []; c.skills = [];
    c.characteristics = { ...c.characteristics, 'capacite-de-combat': 50, 'capacite-de-tir': 50, agilite: 30, endurance: 30 };
    poserLesBlessures(c, blessuresDeBase(100, 100, c));
    c.fate = 0;
    poserLElan(c, 0);
  }
}
const donner = (c: Combatant, ...ids: string[]): void => {
  c.traits = [...c.traits!, ...ids.map((id) => ({ id }))];
  banc.setState({ battle: { ...g().battle! } });
};
const sonne = (c: Combatant): boolean => reluDans(g, c).conditions.some((x) => x.id === 'sonne');
const etapes = () => (g().pendingCascade?.participants ?? []).map((s) => [s.kind, s.actorId]);
/** Joue l'étape en cours, son d100 tombé à `d100`. */
function jouerLEtape(d100: number): void {
  const p = g().pendingCascade!;
  const { id } = p.participants[p.cursor]!;
  lesDesA(5, d100, () => { g().jetLancer('cascade', id); g().jetValider('cascade'); });
}
const plein = (c: Combatant): number => mountMovement(g().battle!, c, sceneMetresPerTile(g().scene));
/** La raison qui ferme à `c` l'attaque `id` de sa barre ; `null` ouverte, `undefined` absente. */
function fermeture(c: Combatant, id: string): string | null | undefined {
  const o = availableAttacks(g().scene, reluDans(g, c), g().battle!, g().catalogue).find((x) => x.id === id);
  return o && (o.refus ? humanizeRefus(o.refus, g().catalogue) : null);
}
/** De même pour ses manœuvres sur soi. */
const surSoi = (id: string): string | null | undefined => {
  const k = projeter(g(), 0, 0, { autres: 0, offres: 100, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste
    .find((o) => o.id === 'manoeuvre-sur-soi-gratuite')?.candidats?.find((x) => x.nom === id);
  return k && humanizeRefus(k.refus, g().catalogue);
};
const frapper = (id: string, cible: Combatant): void => {
  g().armerLAttaque(id);
  cliquerSurLeCombattant(g, cible.id, { confirm: true });
};
const DEPENSE = expect.stringContaining('Mouvement');

describe('une manœuvre qui prend tout le Mouvement', () => {
  beforeEach(() => ouvrir(1));

  it('sur soi : ouverte Mouvement intact, elle le prend une fois, et se refuse après un pas', () => {
    donner(H[0], 'trait-elan-de-test');
    expect(surSoi('elan-de-test')).toBeNull();
    banc.setState({ battle: { ...g().battle!, movementUsed: 1 } });
    expect(surSoi('elan-de-test')).toEqual(DEPENSE);
    g().manoeuvrerSurSoi('elan-de-test');
    expect(reluDans(g, H[0]).freeAttacksThisTurn, 'le verbe la refuse').toBeUndefined();
    banc.setState({ battle: { ...g().battle!, movementUsed: 0 } });
    g().manoeuvrerSurSoi('elan-de-test');
    expect([g().battle!.movementUsed, g().battle!.acted]).toEqual([plein(H[0]), false]);
  });

  it('en mêlée : prise au contact, et l’adversaire hors d’atteinte ne s’approche pas', () => {
    donner(H[0], 'trait-ruade-de-test');
    E[0].pos = { x: 13, y: 10 };
    frapper('ruade-de-test', E[0]);
    expect([attaqueEnCours(g()) ?? null, g().battle!.movementUsed, reluDans(g, H[0]).pos]).toEqual([null, 0, { x: 10, y: 10 }]);
    reluDans(g, E[0]).pos = { x: 11, y: 10 };
    donnerUnTourNeuf(banc, H[0].id, { movementUsed: 1, selectedAttack: undefined });
    expect(fermeture(H[0], 'ruade-de-test')).toEqual(DEPENSE);
    banc.setState({ battle: { ...g().battle!, movementUsed: 0 } });
    frapper('ruade-de-test', E[0]);
    expect([attaqueEnCours(g())?.targetId, g().battle!.movementUsed]).toEqual([E[0].id, plein(H[0])]);
  });

  it.each([['en zone', 'jet-de-test'], ['alentour', 'flot-de-test']])('%s : l’étape validée prend le Mouvement et l’Action', (_nom, id) => {
    donner(H[0], `trait-${id}`);
    H[1].pos = { x: 1, y: 1 };
    banc.setState({ battle: { ...g().battle!, movementUsed: 1 } });
    expect(fermeture(H[0], id)).toEqual(DEPENSE);
    banc.setState({ battle: { ...g().battle!, movementUsed: 0 } });
    if (id === 'jet-de-test') frapper(id, E[0]); else g().lancerLAttaqueDeZone(id);
    expect([etapes(), g().battle!.movementUsed]).toEqual([[['manoeuvre', H[0].id]], 0]);
    jouerLEtape(5);
    expect([g().battle!.movementUsed, g().battle!.acted]).toEqual([plein(H[0]), true]);
  });
});

describe('un délai entre deux emplois', () => {
  it('fermée à onze heures, sauvegarde relue comprise, ouverte à douze', () => {
    ouvrir(2);
    donner(H[0], 'trait-flot-de-test');
    H[1].pos = { x: 1, y: 1 };
    g().lancerLAttaqueDeZone('flot-de-test');
    jouerLEtape(5);
    expect(reluDans(g, H[0]).activeEffects?.filter((e) => e.suppressedSource), 'une suspension pour deux visés').toHaveLength(1);
    const apres = (heures: number) => {
      g().avancerLHorloge(heures * 60);
      donnerUnTourNeuf(banc, H[0].id);
      return fermeture(H[0], 'flot-de-test');
    };
    banc.setState({ battle: JSON.parse(JSON.stringify({ ...g().battle!, reachable: undefined })) });
    expect(apres(11)).toMatch(/^flot-de-test : de nouveau possible à partir du .*\d/);
    g().lancerLAttaqueDeZone('flot-de-test');
    expect(g().pendingCascade ?? null).toBeNull();
    expect(apres(1)).toBeNull();
  });
});

describe('l’Engagement jugé au début du tour', () => {
  beforeEach(() => ouvrir(2));
  const hargne = () => surSoi('hargne-de-test');

  it('Engagé pendant son tour, elle reste fermée et le dit', () => {
    donner(H[0], 'trait-hargne-de-test');
    ouvrirLeTourSuivant(banc, E[0].id, H[0].id);
    setEngaged(reluDans(g, H[0]), reluDans(g, E[0]));
    expect(hargne()).toEqual('hargne-de-test s’ouvre quand le porteur a commencé son tour Engagé.');
  });

  it('Engagé à l’ouverture, elle reste ouverte son seul adversaire tombé, et se referme au tour d’un autre', () => {
    donner(H[0], 'trait-hargne-de-test');
    donner(H[1], 'trait-hargne-de-test');
    setEngaged(H[0], E[0]);
    ouvrirLeTourSuivant(banc, E[0].id, H[0].id);
    reluDans(g, E[0]).dead = true;
    banc.setState({ battle: { ...g().battle! } });
    expect(hargne()).toEqual(null);
    ouvrirLeTourSuivant(banc, H[0].id, H[1].id);
    expect(hargne()).toEqual(expect.stringContaining('commencé son tour'));
  });

  it('de même au premier tour d’un Round, la pause qui l’ouvre n’en gardant rien', () => {
    donner(H[0], 'trait-hargne-de-test');
    engage(H[0], E[0]);
    ouvrirLeTourSuivant(banc, E[0].id, H[0].id);
    expect(g().battle!.engageAuDebutDuTour).toBe(H[0].id);
    franchirLeRound(banc, [H[0].id]);
    expect(g().battle!.engageAuDebutDuTour, 'la pause').toBeUndefined();
    lancerLeRoundDu(banc);
    expect([g().battle!.order[g().battle!.turn], hargne()]).toEqual([H[0].id, null]);
  });
});

describe('un jet contre tous ceux d’alentour', () => {
  it('trois visés sous un seul jet : l’un touché, l’autre l’esquive, le héros défend dans sa fenêtre', () => {
    ouvrir(2);
    donner(H[0], 'trait-flot-de-test');
    H[1].pos = { x: 10, y: 11 };
    E[1].pos = { x: 9, y: 10 };
    E[1].characteristics = { ...E[1].characteristics, agilite: 90 };
    g().lancerLAttaqueDeZone('flot-de-test');
    expect(etapes()).toEqual([['manoeuvre', H[0].id]]);
    const { id } = g().pendingCascade!.participants[0]!;
    imposerLesD100(30, 90, 1);
    g().jetLancer('cascade', id); g().jetValider('cascade');
    vi.restoreAllMocks();
    expect([sonne(E[0]), sonne(E[1])]).toEqual([true, false]);
    expect(etapes().filter(([k]) => k === 'defenseDeManoeuvre')).toEqual([['defenseDeManoeuvre', H[1].id]]);
    expect(sonne(H[1])).toBe(false);
    jouerLEtape(95);
    expect(sonne(H[1])).toBe(true);
    expect(g().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'opposition' && e.attaquant.nom === H[0].label ? [e.attaquant.roll] : [])), 'le même jet').toEqual([30, 30]);
  });

  it('un corps de Grande Taille atteint à deux mètres de chacun de ses côtés', () => {
    ouvrir(1);
    E[0].size = 'grande';
    E[0].pos = { x: 10, y: 10 };
    const n = footprintN(E[0], g().catalogue);
    expect(n).toBeGreaterThan(1);
    const atteint = (x: number, y: number) => {
      H[0].pos = { x, y };
      return ciblesDeManoeuvre(null, g().battle!, SANS_VOILE, [], E[0], MANOEUVRES.autour as never, undefined, g().catalogue).affected.some((c) => c.id === H[0].id);
    };
    expect([atteint(9, 9), atteint(10 + n, 10), atteint(10, 10 + n), atteint(10 + n, 10 + n)]).toEqual([true, true, true, true]);
    expect(atteint(10 + n + 2, 10)).toBe(false);
  });
});

describe('le Vomissement de chaque édition', () => {
  const trolls = (ennemis: number, coeur?: '5e') => {
    ouvrir(ennemis, coeur);
    E[0].size = 'grande';
    donner(E[0], 'vomissement');
    E[0].pos = { x: 11, y: 10 };
  };
  const vomis: string[] = [];
  /** Le tour du troll, conduit par l'IA : les attaques qu'elle lance alentour. */
  function tourDuTroll(): string[] {
    vomis.length = 0;
    const verbe = g().lancerLAttaqueDeZone;
    banc.setState({ lancerLAttaqueDeZone: (id) => { vomis.push(id); verbe(id); } });
    for (const h of H) setEngaged(E[0], h);
    lesDesA(5, 30, () => jouerLeTourDeLIA(banc, H[0].id, E[0].id));
    return vomis;
  }

  it('5e : Engagé, contre tous à deux mètres, Mouvement et Action pris, une fois en douze heures', () => {
    ouvrir(2, '5e');
    const troll = H[0];
    troll.size = 'grande';
    donner(troll, 'vomissement');
    E[0].pos = { x: 12, y: 11 };
    E[1].pos = { x: 15, y: 15 };
    H[1].pos = { x: 10, y: 12 };
    ouvrirLeTourSuivant(banc, E[0].id, troll.id);
    expect(fermeture(troll, 'vomissement')).toBe('Vomissement s’ouvre quand le porteur a commencé son tour Engagé.');
    setEngaged(troll, E[0]);
    ouvrirLeTourSuivant(banc, E[0].id, troll.id);
    expect(fermeture(troll, 'vomissement')).toBeNull();
    g().lancerLAttaqueDeZone('vomissement');
    jouerLEtape(30);
    expect([E[0], E[1]].map(sonne)).toEqual([true, false]);
    expect(etapes().filter(([k]) => k === 'defenseDeManoeuvre')).toEqual([['defenseDeManoeuvre', H[1].id]]);
    jouerLEtape(95);
    expect([sonne(H[1]), g().battle!.acted, g().battle!.movementUsed]).toEqual([true, true, plein(troll)]);
    ouvrirLeTourSuivant(banc, E[0].id, troll.id);
    expect(fermeture(troll, 'vomissement')).toMatch(/de nouveau possible/);
  });

  it('5e : l’IA vomit sur deux ennemis, et s’en garde au milieu des siens', () => {
    trolls(1, '5e');
    H[1].pos = { x: 10, y: 11 };
    expect(tourDuTroll()).toEqual(['vomissement']);
    trolls(4, '5e');
    H[1].pos = { x: 1, y: 1 };
    E.slice(1).forEach((e, i) => { e.pos = { x: 13, y: 9 + i }; });
    expect(tourDuTroll()).toEqual([]);
  });

  it('4e : gratuite à trois Avantages sur une cible désignée, sans Engagement, sans Mouvement ni délai', () => {
    trolls(1);
    ouvrirLeTourSuivant(banc, H[0].id, E[0].id);
    poserLElan(reluDans(g, E[0]), 3);
    const o = availableAttacks(g().scene, reluDans(g, E[0]), g().battle!, g().catalogue).find((x) => x.id === 'vomissement')!;
    expect([o.refus, o.cost, o.def!.ciblage]).toEqual([undefined, { action: false, advantage: 3 }, 'zone']);
  });
});

describe('ce que le schéma refuse', () => {
  const juger = (m: object): string[] => {
    const r = parserSousCatalogue(schema, [m], catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.slice(1).join('.'));
  };
  const jete = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'test', test: { characteristic: 'force', jeteur: 'auteur' }, reussite: SONNE[0]!.flow, echec: SONNE[0]!.flow } }];
  const variante = (plus: object) => ({ variants: [{ when: { coeur: '5e' }, source: SOURCE, ...plus }] });
  it.each([
    ['l’Engagement en ouverture', { ouverte: { kind: 'engaged' } }, []],
    ['un sujet que le tour ne pose pas', { ouverte: { kind: 'always' }, ...variante({ ouverte: { kind: 'timeOfDay', phase: 'nuit' } }) }, ['variants.0.ouverte.kind']],
    ['un délai nul', { delaiHeures: 0 }, ['delaiHeures']],
    ['une variante qui étend à tous un Test de l’auteur', { kind: 'technique', ciblage: 'melee', effects: jete, ...variante({ ciblage: 'toutAutour' }) }, ['variants.0.ciblage']],
    ['la même à une seule cible', { kind: 'technique', ciblage: 'melee', effects: jete, ...variante({ movement: 'entier' }) }, []],
  ])('%s', (_nom, plus, refus) => {
    expect(juger(manoeuvre('x', plus))).toEqual(refus);
  });
});
