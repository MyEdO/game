/**
 * Les Dons de Khaine, tels que le catalogue les écrit : la blessure qui les ouvre, le Test ou la Chance, l'effet de chacun
 * sous les deux cœurs, le yenlui du haut elfe et l'usage qu'en fait l'IA ; et le Don d'un autre dieu, en fixture.
 * TOS 29 ; SWC 04 l.137-151 ; #7492
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { resolveMelee } from '../../engine/toucheResolue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { poserLElan } from '../../engine/elan';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { drDesEffets, drPassifs } from '../../engine/porteeDUnTest';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { evaluateMissile } from '../../engine/testDeMagie';
import { drFixe } from '../../engine/tests.testkit';
import type { SpellData } from '../../data';
import { resolveQualities } from '../../engine/qualities/dispatch';
import type { Combatant } from '../../engine/types';
import { projeter } from '../../hote/projection';
import { bus, EVT } from '../bus';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { composer, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade } from '../cascade.testkit';
import { donnerUnTourNeuf, reluDans } from '../combatDeTest.testkit';
import { applyCast } from './resolutionDuSort';
import { jouerLaManoeuvre } from './passive';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { humanizeRefus } from '../codex/refus';
import type { BattleState } from '../etatDeBataille';
import { jouerLeTourDeLIA } from '../ouvertureDuTour.testkit';
import { sortDeTest } from '../sortDeTest.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { lancerLAttaque } from '../attaque.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { poserLInventaire } from '../../engine/items/pose';
import { emptyScene } from '../monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 0 };
/** Le Don d'un autre dieu, à une autre ouverture : l'Avantage tenu. */
const FAVEUR = {
  id: 'faveur-de-test', type: 'maneuvers', label: 'faveur-de-test', kind: 'technique', activation: 'free', coutEnAvantage: 0, ciblage: 'soi', rendu: null, source: SOURCE,
  ouverte: { kind: 'compare', subject: { who: 'caster', field: 'advantage' }, op: '>=', value: 2 },
  effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', cout: { en: 'fortune', points: 1 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'condition', id: { id: 'assourdi' } }] } } }, { id: 'non', label: 'Non' }] } }],
};
poserLeDataset('maneuvers', (livre) => [...livre, FAVEUR] as never);
poserLeDataset('traits', (livre) => [...livre, { id: FAVEUR.id, type: 'traits', label: FAVEUR.id, grantsManeuvers: [{ id: FAVEUR.id }], source: SOURCE }] as never);

/** Un Projectile magique de fixture. */
const PROJECTILE = sortDeTest('projectile-des-dons', { label: 'Projectile', missile: true, damage: 8 }) as SpellData;

let banc: Banc;
let H: Combatant;
let E: Combatant;
const g = () => banc.getState();
const cat = () => g().catalogue;

function de(id: string, camp: 'groupe' | 'ennemis', x: number, y: number): Combatant {
  const c = combattantDeTest({ id, label: id, camp, pos: { x, y }, movement: 4, characteristics: { 'capacite-de-combat': 60, agilite: 50, initiative: 40, endurance: 30, force: 30, 'force-mentale': 30, sociabilite: 30 }, weapons: [], groups: ['elfe', 'elfe-noir'], fortune: 2 } as never);
  poserLInventaire(c, [{ ...itemFromTrappingById('arme-simple', idsDeTest)!, uid: `arme-${id}`, equipped: true, hand: 'main' } as never]);
  recomputeLoadout(c, cat());
  poserLesBlessures(c, blessuresDeBase(200, 200, c));
  return c;
}
/** H, fidèle de Khaine et maître de `dons`, au contact de E, le tour à H. */
function dresser(dons: string[], coeur: '4e' | '5e' = '5e'): void {
  banc = ouvrirLeBanc({ catalogue: coeur === '5e' ? composer(BIBLIOTHEQUE, { regles: { ...SANS_DEROUTE, yenlui: true }, coeur }) : catalogueDuBanc({ ...SANS_DEROUTE, yenlui: true }), cadence: 'manuel' });
  [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
  H.talents = [{ talentId: 'dons-de-khaine', times: 1 }];
  H.traits = dons.map((id) => ({ id }));
  E.characteristics = { ...E.characteristics, 'capacite-de-combat': 1, agilite: 1 };
  H.engagedWith = ['E']; E.engagedWith = ['H'];
  const battle: BattleState = { combatants: [H, E], order: ['H', 'E'], baseOrder: ['H', 'E'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null };
  banc.setState({ mode: 'battle', scene: { ...emptyScene('dons', 16, 16), metresPerTile: 2 }, battle, party: [H] });
}
beforeEach(() => dresser(['dard-de-khaine']));

/** H frappe E de son arme et perd l'Avantage gagné : il touche E à la tête, sa défense manquée ; `mortel`, E est à une Blessure. */
function frapper(mortel = false): void {
  donnerUnTourNeuf(banc, 'H');
  if (mortel) { const e = reluDans(g, E); poserLesBlessures(e, { ...e.wounds, current: 1 }); }
  g().armerLAttaque('arme');
  lesDesA(5, 10, () => {
    cliquerSurLeCombattant(g, 'E', { confirm: true });
    lancerLAttaque(g());
    g().jetValider('cascade');
  });
  finir(50);
  poserLElan(reluDans(g, H), 0);
}
const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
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
/** H invoque le Don `id` : par le Test au d100 `d100`, ou contre un point de Chance. */
function invoquer(id: string, d100: number | 'chance'): void {
  g().manoeuvrerSurSoi(id);
  if (d100 === 'chance') { jouerLEtape(50, 'oui'); return; }
  jouerLEtape(50, 'non');
  jouerLEtape(d100);
}
const offertes = (): [string, string | null][] =>
  (projeter(g(), 0, 0, { autres: 0, offres: 100, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste.find((o) => o.id === 'manoeuvre-sur-soi-gratuite')?.candidats ?? [])
    .map((k) => [k.nom, humanizeRefus(k.refus, cat())]);
const chance = (): number => reluDans(g, H).fortune!;
const etats = (c: Combatant): string[] => reluDans(g, c).conditions.map((x) => x.id);
const drDe = (skill: string, id = H): number => [...drDesEffets(reluDans(g, id), { skill: { id: skill } }, cat()), ...drPassifs(reluDans(g, id), { skill: { id: skill } }, cat())].reduce((n, l) => n + l.dr, 0);
const armeEmpoisonnee = (): boolean => (reluDans(g, H).activeEffects ?? []).some((x) => JSON.stringify(x).includes('empoisonne'))
  || JSON.stringify(reluDans(g, H).weapons).includes('empoisonne');

describe('l’ouverture par le sang', () => {
  it('fermé sans blessure du Round ; ouvert après elle ; un seul essai, sans coûter l’Action', () => {
    expect(offertes()).toEqual([['Dard de Khaine', expect.stringContaining('Sang versé pour Khaine')]]);
    frapper();
    expect(offertes()).toEqual([['Dard de Khaine', null]]);
    banc.setState({ battle: { ...g().battle!, acted: false } });
    invoquer('dard-de-khaine', 52);
    expect([g().battle!.acted, armeEmpoisonnee(), offertes().filter(([, r]) => r === null)]).toEqual([false, false, []]);
  });

  it('le DR exigé, ou un point de Chance sans Test', () => {
    // CC 60, DR 2 exigé : 52 rend 1 DR, 41 en rend 2.
    const essai = (d100: number | 'chance') => { dresser(['dard-de-khaine']); frapper(); invoquer('dard-de-khaine', d100); return [armeEmpoisonnee(), chance(), etape() ?? null]; };
    expect([essai(52), essai(41), essai('chance')]).toEqual([[false, 2, null], [true, 2, null], [true, 1, null]]);
  });

  it('un coup mortel ajoute 2 DR, et ouvre seul le Tourment éternel', () => {
    const essai = (mortel: boolean) => {
      dresser(['dard-de-khaine', 'tourment-eternel-de-khaine']);
      const F = de('F', 'ennemis', 5, 6);
      banc.setState({ battle: { ...g().battle!, combatants: [...g().battle!.combatants, F], order: ['H', 'E', 'F'], baseOrder: ['H', 'E', 'F'] } });
      frapper(mortel);
      const ouvertes = offertes().filter(([, r]) => r === null).map(([n]) => n);
      invoquer('dard-de-khaine', 52);
      return [ouvertes, armeEmpoisonnee()];
    };
    expect([essai(false), essai(true)]).toEqual([[['Dard de Khaine'], false], [['Dard de Khaine', 'Tourment éternel de Khaine'], true]]);
  });
});

describe('la mise à mort ouvre par la seule Compétence de Corps à corps', () => {
  it.each([['en mêlée', true], ['au tir', false], ['d’un sort', false]] as const)('%s : %s', (voie, compte) => {
    dresser(['tourment-eternel-de-khaine']);
    const F = de('F', 'ennemis', 5, 6);
    const reste = de('R', 'ennemis', 12, 12);
    banc.setState({ battle: { ...g().battle!, combatants: [H, E, F, reste], order: ['H', 'E', 'F', 'R'], baseOrder: ['H', 'E', 'F', 'R'] } });
    frapper();
    const h = reluDans(g, H);
    if (voie === 'en mêlée') frapper(true);
    else {
      const e = reluDans(g, E);
      poserLesBlessures(e, { ...e.wounds, current: 1 });
      if (voie === 'd’un sort') {
        applyCast(g, banc.setState, PASSE, h, [e], PROJECTILE, evaluateMissile(h, e, PROJECTILE, { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false }, undefined, 0, cat()), true);
      } else {
        donnerUnTourNeuf(banc, 'H');
        h.engagedWith = []; e.engagedWith = [];
        poserLInventaire(h, [{ ...itemFromTrappingById('arc-court', idsDeTest)!, uid: 'arc-H', equipped: true, hand: 'main' }, { ...itemFromTrappingById('fleche', idsDeTest)!, uid: 'fleches-H', qty: 5 }] as never);
        h.skills = [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 60 }] as never;
        h.loadouts = undefined; h.activeLoadoutId = undefined;
        recomputeLoadout(h, cat());
        banc.setState({ battle: { ...g().battle! } });
        g().armerLAttaque('arme');
        lesDesA(5, 10, () => { cliquerSurLeCombattant(g, 'E', { confirm: true }); lancerLAttaque(g()); g().jetValider('cascade'); });
      }
      finir(50);
    }
    banc.setState({ battle: { ...g().battle! } });
    expect([isOutOfAction(reluDans(g, E), cat()), offertes()[0]?.[1] === null]).toEqual([true, compte]);
  });
});

describe('ce que donne chaque Don', () => {
  const avec = (id: string, coeur?: '4e' | '5e'): void => { dresser([id], coeur); if (coeur !== '4e') frapper(); invoquer(id, 'chance'); };

  it.each([['5e', 3], ['4e', 2]] as const)('Toucher de Khaine, cœur %s : +%i DR en Corps à corps, aucun en Esquive', (coeur, dr) => {
    avec('toucher-de-khaine', coeur);
    expect([drDe('corps-a-corps'), drDe('esquive')]).toEqual([dr, 0]);
  });
  it.each(['5e', '4e'] as const)('Danse funeste, cœur %s : +2 DR en Esquive', (coeur) => {
    avec('danse-funeste-de-khaine', coeur);
    expect([drDe('esquive'), drDe('corps-a-corps')]).toEqual([2, 0]);
  });
  it.each([['parade', 'toucher-de-khaine'], ['esquive', 'danse-funeste-de-khaine']] as const)('en %s, « %s » renverse le coup que les mêmes dés font toucher', (defense, id) => {
    const touche = () => {
      const [h, e] = [reluDans(g, H), { ...reluDans(g, E), characteristics: { ...E.characteristics, 'capacite-de-combat': 60 } }];
      return resolveMelee(e, h, e.weapons[0], { attaque: 31, defense: 42 }, { defense }, cat()).hit;
    };
    dresser([id]);
    H.characteristics = { ...H.characteristics, agilite: 60 };
    banc.setState({ battle: { ...g().battle! }, party: [H] });
    frapper();
    const avant = touche();
    invoquer(id, 'chance');
    expect([avant, touche()]).toEqual([true, false]);
  });
  it('Dague de Khaine : l’arme gagne ses trois Qualités', () => {
    avec('dague-de-khaine');
    expect(resolveQualities(reluDans(g, H).weapons[0], cat()).map((q) => q.id)).toEqual(expect.arrayContaining(['devastatrice', 'magique', 'precise']));
  });
  describe('Cri de guerre : la Terreur (1), aux seuls adversaires à portée d’arme', () => {
    const [LOIN, LIBRE] = ['LOIN', 'LIBRE'];
    /** H crie au contact de E, Engagé avec LOIN hors de portée d'arme ; LIBRE, voisin, n'est pas Engagé. */
    const crier = (calme: number, preparer: () => void = () => {}): void => {
      dresser(['cri-de-guerre-de-khaine']);
      const [loin, libre] = [de(LOIN, 'ennemis', 12, 5), de(LIBRE, 'ennemis', 5, 6)];
      const tous = [H, E, loin, libre];
      H.engagedWith = ['E', LOIN]; loin.engagedWith = ['H'];
      banc.setState({ battle: { ...g().battle!, combatants: tous, order: tous.map((c) => c.id), baseOrder: tous.map((c) => c.id) } });
      frapper();
      preparer();
      reluDans(g, H).engagedWith = ['E', LOIN];
      g().manoeuvrerSurSoi('cri-de-guerre-de-khaine');
      jouerLEtape(calme, 'oui');
    };
    const psy = (id: string) => (g().battle!.combatants.find((c) => c.id === id)!.psychState ?? []).map((p) => [p.type, p.sourceId]);
    const brises = () => g().battle!.combatants.filter((c) => etats(c).includes('brise')).map((c) => c.id);

    it('E seul fait son Test sur-le-champ, raté il est Brisé ; le crieur n’inspire rien d’autre', () => {
      crier(99);
      expect([brises(), psy('E'), psy(LOIN), psy(LIBRE), reluDans(g, H).causesTerreur]).toEqual([['E'], [['peur', 'H']], [], [], undefined]);
    });
    it('réussi, E n’est pas Brisé et garde la Peur que la Terreur devient (CRB 041 l.43)', () => {
      crier(1);
      expect([brises(), psy('E')]).toEqual([[], [['peur', 'H'], ['terreur', undefined]]]);
    });
    it('un second cri n’éprouve plus E, qui a déjà affronté le crieur', () => {
      crier(1);
      jouerLaManoeuvre(g, banc.setState, PASSE, reluDans(g, H), { def: entreeDe('maneuvers', 'cri-de-guerre-de-khaine', cat())!, indice: 0 }, null, 0, reluDans(g, H));
      jouerLEtape(99, 'oui');
      expect(brises()).toEqual([]);
    });
    it('crié par un ennemi qui paie sa Chance, il ouvre le Test de chaque héros à portée, l’un après l’autre', () => {
      dresser([]);
      const F = de('F', 'groupe', 6, 6);
      F.engagedWith = ['E']; E.engagedWith = ['H', 'F']; E.fortune = 1;
      banc.setState({ party: [H, F], battle: { ...g().battle!, combatants: [H, E, F], order: ['H', 'E', 'F'], baseOrder: ['H', 'E', 'F'] } });
      jouerLaManoeuvre(g, banc.setState, PASSE, reluDans(g, E), { def: entreeDe('maneuvers', 'cri-de-guerre-de-khaine', cat())!, indice: 0 }, null, 0, reluDans(g, E));
      expect([reluDans(g, E).fortune, g().pendingCascade!.participants.map((s) => s.kind)]).toEqual([0, ['psychologieDeCombat']]);
      finir(99);
      expect([brises().sort(), psy('H'), psy('F')]).toEqual([['F', 'H'], [['peur', 'E']], [['peur', 'E']]]);
    });
    it('un adversaire immunisé à la Psychologie n’éprouve rien', () => {
      crier(99, () => { reluDans(g, E).psychImmune = true; });
      expect([brises(), psy('E')]).toEqual([[], []]);
    });
  });
  it('Tourment éternel : un point de Chance gagné', () => {
    dresser(['tourment-eternel-de-khaine']);
    const F = de('F', 'ennemis', 5, 6);
    banc.setState({ battle: { ...g().battle!, combatants: [...g().battle!.combatants, F], order: ['H', 'E', 'F'], baseOrder: ['H', 'E', 'F'] } });
    reluDans(g, H).fortune = 1;
    frapper(true);
    invoquer('tourment-eternel-de-khaine', 25);
    expect(chance()).toBe(2);
  });
  it.each(['5e', '4e'] as const)('Main de Khaine, cœur %s : un jet neuf de Représentation (Danser) contre le Calme, le perdant Surpris', (coeur) => {
    dresser(['main-de-khaine'], coeur);
    H.skills = [{ id: 'representation', spec: 'danser', characteristic: 'agilite', advances: 30 }] as never;
    banc.setState({ battle: { ...g().battle! } });
    if (coeur === '5e') frapper();
    g().manoeuvrerSurSoi('main-de-khaine');
    jouerLEtape(20, 'oui');
    finir(20);
    expect(etats(E)).toContain('surpris');
  });
  it('Lame cachée : une attaque gratuite, à la dague', () => {
    dresser(['lame-cachee-de-khaine']);
    frapper();
    const armes: (string | undefined)[] = [];
    const fin = bus.on(EVT.ANIM_ATTACK, (e) => { if (e.kind === 'melee') armes.push(e.weapon?.trappingId); });
    g().armerLAttaque('lame-cachee-de-khaine');
    cliquerSurLeCombattant(g, 'E', { confirm: true });
    lesDesA(5, 20, () => { g().jetRegler('cascade', 'choix', 'oui', etape()!.id); g().jetValider('cascade'); });
    finir(20);
    fin();
    expect(armes).toEqual(['dague']);
  });
});

describe('le yenlui', () => {
  it.each([['le haut elfe passe Sombre', ['elfe', 'haut-elfe'], 1, -1], ['l’elfe noir garde son état', ['elfe', 'elfe-noir'], 1, 1]] as const)('%s', (_nom, groups, avant, apres) => {
    H.groups = [...groups] as never;
    H.jauges = { yenlui: { score: avant } };
    banc.setState({ battle: { ...g().battle! } });
    frapper();
    invoquer('dard-de-khaine', 'chance');
    expect(reluDans(g, H).jauges!.yenlui.score).toBe(apres);
  });
  it('le Test manqué ne change rien', () => {
    H.groups = ['elfe', 'haut-elfe'] as never;
    H.jauges = { yenlui: { score: 1 } };
    banc.setState({ battle: { ...g().battle! } });
    frapper();
    invoquer('dard-de-khaine', 90);
    expect(reluDans(g, H).jauges!.yenlui.score).toBe(1);
  });
});

it('l’IA d’un elfe noir invoque le Don que sa frappe vient d’ouvrir', () => {
  dresser([]);
  E.talents = [{ talentId: 'dons-de-khaine', times: 1 }];
  E.traits = [{ id: 'toucher-de-khaine' }];
  E.characteristics = { ...E.characteristics, 'capacite-de-combat': 80 };
  H.characteristics = { ...H.characteristics, 'capacite-de-combat': 1, agilite: 1 };
  H.aiControlled = true;
  const joues: string[] = [];
  const verbe = g().manoeuvrerSurSoi;
  banc.setState({ battle: { ...g().battle! }, manoeuvrerSurSoi: (id) => { joues.push(id); verbe(id); } });
  lesDesA(5, 20, () => jouerLeTourDeLIA(banc, 'H', 'E'));
  expect(joues).toEqual(['toucher-de-khaine']);
});

it.each([[1, ['toucher-de-khaine'], 0, 2], [0, [], 0, 0]] as const)('en 4e, l’IA d’un PNJ paie son Don de sa Chance : %i Point', (points, attendus, reste, dr) => {
  dresser([], '4e');
  E.talents = [{ talentId: 'dons-de-khaine', times: 1 }];
  E.traits = [{ id: 'toucher-de-khaine' }];
  E.fortune = points;
  E.characteristics = { ...E.characteristics, 'capacite-de-combat': 50 };
  H.aiControlled = true;
  const joues: [string, number][] = [];
  const verbe = g().manoeuvrerSurSoi;
  banc.setState({ battle: { ...g().battle! }, manoeuvrerSurSoi: (id) => {
    verbe(id);
    joues.push([id, drDe('corps-a-corps', E)]);
  } });
  lesDesA(5, 20, () => jouerLeTourDeLIA(banc, 'H', 'E'));
  expect([joues.map(([id]) => id), reluDans(g, E).fortune, joues[0]?.[1] ?? 0]).toEqual([attendus, reste, dr]);
});

it.each(['H', 'F'] as const)('l’IA désigne au contact celui que la Main de Khaine surprend le mieux : %s', (faible) => {
  dresser([]);
  const F = de('F', 'groupe', 6, 6);
  for (const c of [H, F]) { c.characteristics = { ...c.characteristics, 'capacite-de-combat': 1, agilite: 1, 'force-mentale': c.id === faible ? 5 : 95 }; c.aiControlled = true; c.engagedWith = ['E']; }
  E.talents = [{ talentId: 'dons-de-khaine', times: 1 }];
  E.traits = [{ id: 'main-de-khaine' }];
  E.characteristics = { ...E.characteristics, 'capacite-de-combat': 80, agilite: 80 };
  E.engagedWith = ['H', 'F'];
  banc.setState({ party: [H, F], battle: { ...g().battle!, combatants: [H, E, F], order: ['H', 'E', 'F'], baseOrder: ['H', 'E', 'F'] } });
  lesDesA(9, 20, () => jouerLeTourDeLIA(banc, 'H', 'E'));
  expect([H, F].filter((c) => etats(c).includes('surpris')).map((c) => c.id)).toEqual([faible]);
});

it('la faveur d’un autre dieu, à une autre ouverture, joue le même système (fixture)', () => {
  dresser([FAVEUR.id]);
  expect(offertes().map(([n, r]) => [n, r === null])).toEqual([[FAVEUR.id, false]]);
  poserLElan(reluDans(g, H), 2);
  banc.setState({ battle: { ...g().battle! } });
  g().manoeuvrerSurSoi(FAVEUR.id);
  jouerLEtape(50, 'oui');
  expect([etats(H), chance()]).toEqual([['assourdi'], 1]);
});
