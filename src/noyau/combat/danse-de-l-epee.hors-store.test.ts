/**
 * Les techniques de la danse de l'épée, telles que le catalogue les écrit : le Test, son échec, l'arme exigée, l'effet de
 * chacune ; et une école de fixture, liée à une autre arme, sur le même système. HEPG 30 ; #7492
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { composer, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { rangedDefenseModes } from '../../engine/toucheResolue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { drDesEffets, drPassifs } from '../../engine/porteeDUnTest';
import { tickDurations } from '../../engine/conditions';
import { elanDe, poserLElan } from '../../engine/elan';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { trappingDuCatalogue } from '../../engine/items/naissance';
import { weaponFromItem } from '../../engine/items/lots';
import { severiteDesCritiquesDe, weaponPassiveOps } from '../../engine/qualities/dispatch';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../../engine/types';
import { projeter } from '../../hote/projection';
import { herosDeScenario } from '../../scenes/test-scenarios/_heros';
import { bus, EVT } from '../bus';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { reluDans } from '../combatDeTest.testkit';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { avanceEtapeCascade, draineCascade } from '../cascade.testkit';
import { humanizeRefus } from '../codex/refus';
import type { BattleState } from '../etatDeBataille';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from '../interlude.testkit';
import { jouerLeTourDeLIA } from '../ouvertureDuTour.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { poserLInventaire } from '../../engine/items/pose';
import { emptyScene } from '../monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 0 };
const EPEE = 'grande-epee-de-hoeth';
/** L'école de la fixture : une autre arme, une autre Compétence, aucune ligne de code. */
const PASSE = {
  id: 'passe-de-test', type: 'maneuvers', label: 'passe-de-test', kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', rendu: null, source: SOURCE,
  ouverte: { kind: 'has', who: 'caster', what: 'arme', ref: { id: 'dague' } },
  effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'test', test: { characteristic: 'agilite', jeteur: 'auteur', drRequis: 2 }, reussite: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'condition', id: { id: 'assourdi' } }] } }, echec: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'spendAdvantage' }] } } } }],
};
poserLeDataset('maneuvers', (livre) => [...livre, PASSE] as never);
poserLeDataset('traits', (livre) => [...livre, { id: PASSE.id, type: 'traits', label: PASSE.id, grantsManeuvers: [{ id: PASSE.id }], source: SOURCE }] as never);

let banc: Banc;
const g = () => banc.getState();
const ouvrir = (plus: Parameters<typeof ouvrirLeBanc>[0] = {}): void => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), cadence: 'manuel', ...plus }); };
beforeEach(() => ouvrir());

const armeDe = (id: string) => weaponFromItem(itemFromTrappingById(id, idsDeTest)!)!;
function de(id: string, camp: 'groupe' | 'ennemis', x: number, y: number, arme: string = camp === 'groupe' ? EPEE : 'epee'): Combatant {
  const c = combattantDeTest({ id, label: id, camp, pos: { x, y }, movement: 4, characteristics: { 'capacite-de-combat': 60, agilite: 50, initiative: 40, endurance: 30, force: 30, 'force-mentale': 30 }, weapons: [], groups: ['elfe', 'haut-elfe'] } as never);
  poserLInventaire(c, [{ ...itemFromTrappingById(arme, idsDeTest)!, uid: `arme-${id}`, equipped: true, hand: 'main' } as never]);
  recomputeLoadout(c, g().catalogue);
  poserLesBlessures(c, blessuresDeBase(200, 200, c));
  return c;
}
/** Le combat des `combatants`, le tour au premier, `engages` seuls Engagés avec lui. */
function combattre(combatants: Combatant[], engages: Combatant[] = []): void {
  const [actif] = combatants;
  for (const c of engages) { c.engagedWith = [actif.id]; actif.engagedWith = [...(actif.engagedWith ?? []), c.id]; }
  const order = combatants.map((c) => c.id);
  const battle: BattleState = { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null };
  banc.setState({ mode: 'battle', scene: { ...emptyScene('danse', 20, 20), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.camp === 'groupe') });
}
const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
const etats = (c: Combatant): string[] => reluDans(g, c).conditions.map((x) => x.id);
const perdues = (c: Combatant): number => reluDans(g, c).wounds.max - reluDans(g, c).wounds.current;
/** Joue l'étape en cours, son dé à `d100` ou son choix. */
function jouerLEtape(d100: number, choix?: string): void {
  const e = etape()!;
  lesDesA(5, d100, () => {
    if (choix) g().jetRegler('cascade', 'choix', choix, e.id); else g().jetLancer('cascade', e.id);
    g().jetValider('cascade');
  });
}
/** Joue chaque étape qui reste, ses dés à `d100`, ses choix à `choix`. */
function finir(d100: number, choix?: string): void {
  lesDesA(5, d100, () => draineCascade(g, 10, undefined, choix ? () => choix : undefined));
  expect(etape(), 'une étape reste').toBeUndefined();
}
/** Le danseur tente la figure `id`, son Test à `d100` ; `choix` répond ensuite à chaque étape de choix. */
function tenter(c: Combatant, id: string, d100: number, cible?: Combatant): void {
  c.traits = [...(c.traits ?? []), { id }];
  banc.setState({ battle: { ...g().battle!, acted: false } });
  if (!cible) g().manoeuvrerSurSoi(id);
  else { g().armerLAttaque(id); cliquerSurLeCombattant(g, cible.id, { confirm: true }); }
  jouerLEtape(d100);
}
/** Les manœuvres sur soi offertes, `[nom, refus]`. */
const offertes = (): [string, string | null][] =>
  (projeter(g(), 0, 0, { autres: 0, offres: 100, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste.find((o) => o.id === 'manoeuvre-sur-soi')?.candidats ?? [])
    .map((k) => [k.nom, humanizeRefus(k.refus, g().catalogue)]);
/** Les frappes que joue `corps`, `[attaquant, défenseur]`. */
function frappes(corps: () => void): [string, string][] {
  const coups: [string, string][] = [];
  const fin = bus.on(EVT.ANIM_ATTACK, (e) => { if (e.kind !== 'creature') coups.push([e.from, e.to]); });
  corps(); fin();
  return coups;
}
const duree = (c: Combatant): number[] => (reluDans(g, c).activeEffects ?? []).map((e) => (e.duration as { left: number }).left);

describe('le Test de la danse', () => {
  // CC 60 : le d100 45 donne DR 2, 35 DR 3, 25 DR 4.
  it.each([
    ['voie-de-la-pluie', 2, 55, 45], ['voie-des-eaux-vives', 3, 45, 35], ['coup-final-du-maitre', 4, 35, 25],
  ])('« %s » ne vient qu’à %i DR', (id, requis, sous, atteint) => {
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    combattre([H, E], [E]);
    const m = entreeDe('maneuvers', id, g().catalogue)!;
    const cible = m.ciblage === 'melee' ? E : undefined;
    const effet = (d100: number) => {
      const coups = frappes(() => { tenter(H, id, d100, cible); finir(99); });
      return coups.length + (reluDans(g, H).activeEffects ?? []).length;
    };
    expect([requis, effet(sous)]).toEqual([requis, 0]);
    expect(effet(atteint)).toBeGreaterThan(0);
  });

  it('manqué, tout l’Avantage est perdu ; réussi, il reste', () => {
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    combattre([H, E], [E]);
    const elanApres = (d100: number) => { poserLElan(reluDans(g, H), 3); tenter(H, 'voie-de-la-pluie', d100); return elanDe(reluDans(g, H)); };
    // CC 60, +30 d'Avantage.
    expect([elanApres(91), elanApres(30)]).toEqual([0, 3]);
  });

  it.each([['4e', 88, 0], ['4e', 92, 1], ['5e', 72, 0], ['5e', 82, 1]] as const)('%s, d100 %i : %i jet au Tableau des Oups !', (coeur, d100, jets) => {
    ouvrir({ catalogue: composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur }) });
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 9, 9)];
    H.characteristics['capacite-de-combat'] = 35;
    combattre([H, E]);
    tenter(H, 'voie-de-la-pluie', d100);
    expect(g().pendingCascade?.participants.filter((s) => s.kind === 'jetDeMaladresse').length ?? 0).toBe(jets);
  });

  it.each([[true, 77, 1], [true, 76, 0], [false, 77, 0]] as const)('règle des doubles %s : l’Échec au d100 %i tire %i fois le Tableau des Oups ! (LDB 12 l.127)', (regle, d100, jets) => {
    ouvrir({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'test-critiques-doubles': regle }) });
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    combattre([H, E]);
    tenter(H, 'voie-de-la-pluie', d100);
    expect(g().pendingCascade?.participants.filter((s) => s.kind === 'jetDeMaladresse').length ?? 0).toBe(jets);
  });

  it('sans la grande épée de Hoeth, aucune n’est offerte', () => {
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    H.traits = [{ id: 'voie-de-la-pluie' }];
    combattre([H, E], [E]);
    expect(offertes()).toEqual([['Voie de la Pluie', null]]);
    const h = reluDans(g, H);
    poserLInventaire(h, [{ ...itemFromTrappingById('dague', idsDeTest)!, uid: 'dague', equipped: true, hand: 'main' } as never]);
    recomputeLoadout(h, g().catalogue);
    banc.setState({ battle: { ...g().battle! } });
    expect(offertes()).toEqual([['Voie de la Pluie', expect.stringContaining('Grande épée de Hoeth')]]);
  });

  it.each([['Sombre', -1, true, 'tresDifficile'], ['Équilibré', 0, true, 'intermediaire'], ['Sombre, la règle éteinte', -1, false, 'intermediaire']] as const)('yenlui %s : Difficulté %s', (_nom, etat, regle, difficulte) => {
    ouvrir({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, yenlui: regle }) });
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    H.traits = [{ id: 'voie-de-la-pluie' }];
    H.jauges = { yenlui: { score: etat } };
    combattre([H, E], [E]);
    g().manoeuvrerSurSoi('voie-de-la-pluie');
    expect(etape()!.difficulty ?? DIFFICULTE_PAR_DEFAUT).toBe(difficulte);
  });
});

describe('ce que fait chaque technique', () => {
  it('l’adversaire se désigne d’un clic sur la carte, et « Valider » attend ce clic', () => {
    const essai = (geste: () => void) => {
      const [H, A, B] = [de('H', 'groupe', 1, 5), de('A', 'ennemis', 5, 5), de('B', 'ennemis', 5, 6)];
      combattre([H, A, B]);
      return [frappes(() => { tenter(H, 'envol-du-phenix', 45); geste(); }), etape()?.kind];
    };
    const sortie = () => lesDesA(5, 50, () => banc.jouerLaCase('validation-designation'));
    expect([essai(() => { cliquerSurLeCombattant(g, 'B'); sortie(); }), essai(sortie)]).toEqual([[[['H', 'B']], undefined], [[], 'cibleChoisie']]);
  });
  it('Envol du Phénix : la lame part vers l’adversaire désigné après le Test, à BF + BFM + DR mètres, jamais au contact', () => {
    const essai = (x: number) => {
      const [H, A, B] = [de('H', 'groupe', 1, 5), de('A', 'ennemis', x, 5), de('B', 'ennemis', x, 6)];
      combattre([H, A, B]);
      return frappes(() => {
        tenter(H, 'envol-du-phenix', 45);
        if (etape()?.kind === 'cibleChoisie') {
          banc.setState({ pendingCascade: JSON.parse(JSON.stringify(g().pendingCascade)) });
          jouerLEtape(50, 'B');
        }
      });
    };
    // BF 3 + BFM 3 + DR 2 = 8 m, soit quatre cases.
    expect([essai(5), essai(6)]).toEqual([[['H', 'B']], []]);
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    H.traits = [{ id: 'envol-du-phenix' }];
    combattre([H, E], [E]);
    expect(offertes()).toEqual([['Envol du Phénix', expect.stringContaining('n’est pas Engagé')]]);
  });

  it('Envol du Phénix : derrière une fumée, seul l’auteur qui la perce désigne (HEPG 30 l.31 ; DPG 34 l.183)', () => {
    const coups = (perce: boolean) => {
      const [H, E] = [de('H', 'groupe', 1, 5), de('E', 'ennemis', 5, 5)];
      if (perce) H.items![0].qualities.push({ id: 'rune-de-clairvoyance' });
      combattre([H, E]);
      banc.setState({ battle: { ...g().battle!, zones: [{ label: 'Fumée' as never, tiles: [{ x: 3, y: 5 }], duration: { scale: 'rounds', left: 9 }, blocksLoS: true, vapeur: true }] } });
      return frappes(() => tenter(H, 'envol-du-phenix', 45));
    };
    expect([coups(true), coups(false)]).toEqual([[['H', 'E']], []]);
  });

  it('Voie du Soleil : le joueur partage ses DR entre niveaux et Rounds ; les niveaux prêtés s’éteignent, l’acquis reste', () => {
    const partager = (acquis: number, plus: number) => {
      const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
      if (acquis) H.talents = [{ talentId: 'seigneur-de-guerre', times: acquis }];
      combattre([H, E], [E]);
      tenter(H, 'voie-du-soleil', 35);
      for (let i = 0; i < plus; i++) jouerLEtape(50, 'monter');
      finir(50, 'garder');
      const h = reluDans(g, H);
      const niveau = () => effectiveTalents(h, g().catalogue).filter((t) => t.talentId === 'seigneur-de-guerre').reduce((n, t) => n + t.times, 0);
      const [pretes, rounds] = [niveau(), Math.max(...duree(H))];
      for (let i = 0; i < rounds; i++) tickDurations(h, g().catalogue);
      return [pretes, rounds, niveau()];
    };
    // DR 3, BFM 3.
    expect([partager(0, 0), partager(0, 2), partager(1, 1)]).toEqual([[1, 6, 0], [3, 4, 0], [3, 5, 1]]);
  });

  it('Voie du Givre : l’arme ignore 1 PA et ses Critiques ajoutent 10 par DR, BCC Rounds', () => {
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    combattre([H, E], [E]);
    tenter(H, 'voie-du-givre', 35);
    const arme = () => reluDans(g, H).weapons[0];
    const lue = () => [severiteDesCritiquesDe(arme(), 'corps', g().catalogue), weaponPassiveOps(arme(), g().catalogue).filter((o) => o.op === 'armourPierce').map((o) => o.amount)];
    expect(lue()).toEqual([30, [1]]);
    for (let i = 0; i < 6; i++) tickDurations(reluDans(g, H), g().catalogue);
    expect(lue()).toEqual([0, []]);
  });

  it('Voie de la Tempête : un tir de loin, d’une arme sans opposition comprise, se pare jusqu’à l’échéance', () => {
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 15, 5)];
    combattre([H, E]);
    const modes = (arme: string) => rangedDefenseModes(trappingDuCatalogue(g().catalogue), reluDans(g, E), reluDans(g, H), armeDe(arme), 10, true, 2, undefined, g().catalogue);
    expect(modes('arc-long')).toEqual([]);
    tenter(H, 'voie-de-la-tempete', 45);
    expect([modes('arc-long'), duree(H)]).toEqual([['parade'], [6]]);
    for (let i = 0; i < 6; i++) tickDurations(reluDans(g, H), g().catalogue);
    expect(modes('arc-long')).toEqual([]);
  });

  it('Ombres de Loec : chaque Engagé surpris s’il manque son Initiative, puis le pas à Mouvement × DR mètres', () => {
    const [H, E, F] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5), de('F', 'ennemis', 9, 9)];
    combattre([H, E, F], [E]);
    lesDesA(5, 90, () => tenter(H, 'ombres-de-loec', 45));
    expect([etats(E), etats(F)]).toEqual([['surpris'], []]);
    expect(g().battle!.action ?? etape()?.kind).toBeTruthy();
  });

  it('Voie du Faucon : 1 + DR adversaires à BFM + DR mètres, 10 + DR Dégâts malgré l’armure, et 2 Assourdi', () => {
    const [H, E, F] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 7, 5), de('F', 'ennemis', 15, 15)];
    combattre([H, E, F]);
    lesDesA(5, 96, () => tenter(H, 'voie-du-faucon', 35));
    // DR 3 : 13, moins BE 3.
    expect([perdues(E), reluDans(g, E).conditions.map((c) => [c.id, c.value]), perdues(F)]).toEqual([10, [['assourdi', 2]], 0]);
  });

  it('Voie des Eaux vives : une attaque par Engagé, trois contre une Nuée', () => {
    const [H, E, N] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5), de('N', 'ennemis', 5, 6)];
    N.traits = [{ id: 'nuee' }]; N.swarm = true;
    combattre([H, E, N], [E, N]);
    expect(frappes(() => { tenter(H, 'voie-des-eaux-vives', 35); finir(35); })).toEqual([['H', 'E'], ['H', 'N'], ['H', 'N'], ['H', 'N']]);
  });
});

describe('Voie de la Pluie', () => {
  it('1 DR et 1 par DR à la seule Esquive, BAg + DR Rounds', () => {
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    combattre([H, E], [E]);
    tenter(H, 'voie-de-la-pluie', 45);
    const dr = (skill: string) => [...drDesEffets(reluDans(g, H), { skill: { id: skill } }, g().catalogue), ...drPassifs(reluDans(g, H), { skill: { id: skill } }, g().catalogue)].reduce((n, l) => n + l.dr, 0);
    // DR 2 : 1 + 2 DR, BAg 5 + 2 Rounds.
    expect([duree(H), dr('esquive'), dr('corps-a-corps')]).toEqual([[7], 3, 0]);
  });
});

describe('l’IA et la technique qui coûte son Action', () => {
  /** Ce que joue E, maître d'armes conduit par l'IA, au contact de `n` héros : ses techniques, puis ses victimes. */
  const tourDuMaitre = (n: number, technique: string): [string[], string[]] => {
    ouvrir();
    const E = de('E', 'ennemis', 5, 5, EPEE);
    E.traits = [{ id: technique }];
    E.characteristics = { ...E.characteristics, 'capacite-de-combat': 95 };
    const heros = [[6, 5], [5, 6], [4, 5], [5, 4]].slice(0, n).map(([x, y], i) => Object.assign(de(`H${i}`, 'groupe', x, y), { aiControlled: true }));
    combattre([E, ...heros], heros);
    const joues: string[] = [];
    const verbe = g().manoeuvrerSurSoi;
    banc.setState({ battle: { ...g().battle! }, manoeuvrerSurSoi: (id) => { joues.push(id); verbe(id); } });
    const coups = frappes(() => lesDesA(5, 20, () => jouerLeTourDeLIA(banc, 'H0', 'E')));
    return [joues, coups.filter(([par]) => par === 'E').map(([, qui]) => qui).sort()];
  };
  it('elle la joue quand sa valeur attendue passe celle de l’attaque, et attaque sinon', () => {
    expect([4, 2, 1].map((n) => tourDuMaitre(n, 'voie-des-eaux-vives'))).toEqual([[['voie-des-eaux-vives'], ['H0', 'H1', 'H2', 'H3']], [['voie-des-eaux-vives'], ['H0', 'H1']], [[], ['H0']]]);
  });
});

it('une école liée à une autre arme joue le même système (fixture)', () => {
  const [H, E] = [de('H', 'groupe', 5, 5, 'dague'), de('E', 'ennemis', 6, 5)];
  combattre([H, E], [E]);
  // Ag 50, DR 2 exigé.
  tenter(H, PASSE.id, 45);
  expect(etats(H)).toEqual([]);
  tenter(H, PASSE.id, 25);
  expect(etats(H)).toEqual(['assourdi']);
});

it('le Talent ouvre neuf techniques à 100 PX par technique connue : la cinquième coûte 400 PX', () => {
  const h = { ...herosDeScenario(idsDeTest, 'soldat'), xp: 1000, talents: [{ talentId: 'danse-de-l-epee', times: 1 }] } as Combatant;
  banc.setState({ battle: null, party: [h], journal: [] });
  const heros = () => g().party[0]!;
  const prix = ['voie-de-la-pluie', 'voie-du-givre', 'voie-du-soleil', 'coup-final-du-maitre'].map((id) => {
    const avant = heros().xp!;
    g().acheterLeTalent(heros().id, { id });
    return avant - heros().xp!;
  });
  expect(prix).toEqual([100, 200, 300, 400]);
});

it.each([['à l’aube', true, 'lever', 1, 1], ['au couchant', true, 'coucher', 1, -1], ['à 0 DR', true, 'lever', 0, 0], ['Test manqué', false, 'lever', -2, 0]] as const)('Rituel de purification %s', (_nom, reussi, choix, dr, yenlui) => {
  ouvrir({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, yenlui: true }), desFixes: true });
  const H = de('H', 'groupe', 5, 5);
  H.talents = [{ talentId: 'danse-de-l-epee', times: 1 }];
  banc.setState({ party: [H], screen: 'interlude' });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  pratiquer(banc.getState, 'H', 'rituel-de-purification');
  confirmerLeTestDuFlow(banc, reussi, dr);
  if (etape()) avanceEtapeCascade(banc.getState, undefined, () => choix);
  expect(g().party[0].jauges?.yenlui?.score ?? 0).toBe(yenlui);
});
