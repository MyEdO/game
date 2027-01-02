/**
 * #6793 — la monture chevauchée sans Dressé (Guerre) dont le couple est Engagé Fuit à l'ouverture de son tour (règle
 * `monture-non-dressee-fuit`, cœur 5e), par la Fuite du CRB (`fuirDevant`) : frappeurs et États Brisés comptés sur le
 * couple, Engagements des deux corps libérés, cavalier emporté. La monture Brisée refuit à son tour suivant ; son cavalier
 * ne mène plus le couple. La règle et le Trait de guerre sont des fixtures.
 * CRB 032 l.55 ; CRB 035 l.55-57 ; CRB 042 l.67 ; CRB 115 l.238, l.354 ; arbitrage #4202
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { jouerLeTourDeLIA, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { draineCascade } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { crochetDePoussee } from './combat/poussee';
import { mobileDuTour, sacrifierLAvantagePourPartir } from './combat/deplacement';
import { startDisengage } from './rompreLeContact';
import { etapeTenue } from './rompreLeContact.testkit';
import { poserLeRecul } from './combat/coup';
import { combatAdvanceBlocked } from './combatGate';
import { ACTION_GATES } from './gestesOfferts';
import { refusDeLaMontureEmportee, refusEngage } from './refusDuTour';
import { nomDe } from '../engine/nom';
import { applyEffects } from './effets/effets';
import { reculPerturbant } from './combatPlacement';
import { planifierTranslationFormation } from './monde/shipPostes';
import { tablesPosees } from './tablesPosees';
import { decalage } from './translationDeLaScene';
import { mountUp } from './mount';
import { voieDeDepartLibre } from './combat/desengagement';
import { bibliothequeDe, composer, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { engage } from '../engine/engagement';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { chebyshev } from '../engine/grid';
import { poserLElan } from '../engine/elan';
import type { Combatant, ShipPoste, Weapon } from '../engine/types';
import type { Jeu } from './etat';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';

const REGLE = 'monture-non-dressee-fuit';
const DRESSE = 'dresse-guerre-de-la-fixture-6793';
type RegleDeTest = NonNullable<LivreDeTest['reglesOptionnelles.json']>[number];
type TraitDeTest = NonNullable<LivreDeTest['traits.json']>[number];
const FIXTURE_REGLE: RegleDeTest = { type: 'reglesOptionnelles', id: REGLE, label: 'La monture non dressée fuit', citation: 'CRB 032 l.55', maison: 'fixture', group: 'Combat', kind: 'flag', default: true, coeur: '5e' };
const FIXTURE_DRESSE: TraitDeTest = { id: DRESSE, type: 'traits', label: 'Dressé de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 339 }, capabilities: { montureDeGuerre: true } };

/** Le catalogue du banc, la règle et le Trait de guerre de fixture à la place des entrées vivantes, sous `composition`. */
function catalogue(composition: Composition): Catalogue {
  const docs = bibliothequeDe(catalogueDuBanc()) as Record<string, readonly { id: string }[]>;
  return composer({
    ...docs,
    'reglesOptionnelles.json': [...docs['reglesOptionnelles.json'].filter((r) => r.id !== REGLE), FIXTURE_REGLE],
    'traits.json': [...docs['traits.json'], FIXTURE_DRESSE],
  }, composition);
}
const CAT_5E = catalogue({ regles: {}, coeur: '5e' });

const EPEE = { uid: 'ep', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [] } as unknown as Weapon;
const SCENE = { id: 's', label: '', dimensions: { w: 30, h: 21 }, layers: [{ z: 0, tiles: Array(630).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never;

let banc: Banc;
const g = () => banc.getState();
const ici = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;

const corps = (id: string, camp: Combatant['camp'], x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y: 10 }, weapons: [EPEE], wounds: blessuresDeBase(30), engagedWith: [], conditions: [], psychState: [], ...over });

/** Le couple `H` (cavalier) sur `M` (cheval Grand), du camp `cote`, face à `E` (Moyen) au contact ; `liens` Engage ses
 *  paires ; le combat posé au tour de `E`, sur le banc de `cat`. */
function poser(cote: Combatant['camp'], liens: (cs: Record<string, Combatant>) => void, cat: Catalogue = CAT_5E, monture: Parameters<typeof combattantDeTest>[0] = {}): void {
  const adverse = cote === 'groupe' ? 'ennemis' : 'groupe';
  const cs = {
    H: corps('H', cote, 10),
    M: corps('M', cote, 10, { size: 'grande', movement: 8, ...monture }),
    E: corps('E', adverse, 12, { size: 'moyenne' }),
    E2: corps('E2', adverse, 8, { size: 'moyenne' }),
  };
  mountUp(cs.H, cs.M, []);
  liens(cs);
  ouvrirLaBataille(Object.values(cs), ['E', 'M', 'H', 'E2'], cat);
}

/** Le combat de `combatants` posé au premier tour de `order`, sur le banc de `cat`. */
function ouvrirLaBataille(combatants: Combatant[], order: string[], cat: Catalogue): void {
  banc = ouvrirLeBanc({ catalogue: cat });
  seedBattleRng(6793);
  banc.setState({ scene: SCENE, party: [], pendingCascade: null, actorMove: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, log: [], over: null, action: null, reachable: new Map(), acted: false, movementUsed: 0 } as never });
}

/** Les fenêtres ouvertes par le tour en cours se jouent (Défenses comprises), puis le combat avance jusqu'à `fin`. */
function jouerJusquA(fin: (s: Jeu) => boolean): void {
  for (let i = 0; i < 10 && (defenseEnCours(g()) || g().pendingCascade); i++) {
    if (defenseEnCours(g())) {
      jouerLaDefense(g);
    }
    draineCascade(g);
    banc.reprendreTout();
  }
  banc.jusquA((s) => combatAdvanceBlocked(s) || fin(s));
}

/** Le tour de la monture du héros s'ouvre, la cadence manuelle tenant sa main ; les créneaux de la Fuite se jouent, la
 *  Défense de la monture comprise. */
function ouvrirLeTourDeLaMonture(): void {
  ouvrirLeTourSuivant(banc, 'E', 'M');
  jouerJusquA(() => true);
}

const brise = (id: string) => stacks(ici(id), 'brise', g().catalogue);
const fuiteDe = (id: string) => g().battle!.log.some((l) => l.kind === 'fuite' && l.actorId === id);

describe('#6793 — la monture non dressée Engagée Fuit à l’ouverture de son tour (CRB 032 l.55 ; CRB 035 l.55-57)', () => {
  it('le couple Engagé par son cavalier : le cheval Grand, sans départ libre, Fuit ; États Brisés, Engagements libérés, zone posée', () => {
    poser('groupe', ({ H, E }) => engage(E, H));
    const s = g();
    expect(voieDeDepartLibre({ active: ici('M'), battle: s.battle!, scene: s.scene }, s.catalogue), 'Grand contre Moyen : un départ libre existe').toBe('sans-desengagement');
    ouvrirLeTourDeLaMonture();
    expect(fuiteDe('M'), 'la Fuite est jouée').toBe(true);
    expect(brise('M'), 'un État Brisé par adversaire Engagé du couple').toBe(1);
    expect(ici('H').engagedWith, 'le cavalier est libéré').toEqual([]);
    expect(ici('E').engagedWith, 'l’adversaire est libéré').toEqual([]);
    expect(g().battle!.order[g().battle!.turn], 'le tour reste celui de la monture').toBe('M');
    expect(g().battle!.reachable.size, 'la zone de fuite est posée').toBeGreaterThan(0);
  });

  it('la fuite imposée part de l’adversaire de référence, le meilleur au Corps à corps, comme celle du joueur', () => {
    poser('groupe', ({ H, M, E, E2 }) => { E2.characteristics['capacite-de-combat'] = 70; engage(E, H); engage(E2, M); });
    const depart = { ...ici('M').pos! };
    ouvrirLeTourDeLaMonture();
    const zone = [...g().battle!.reachable.keys()].map((k) => k.split(',').map(Number));
    const e2 = ici('E2').pos!;
    expect(zone.length).toBeGreaterThan(0);
    expect(zone.every(([x, y]) => chebyshev({ x, y }, e2) >= chebyshev(depart, e2)), 'la zone s’éloigne de E2').toBe(true);
  });

  it('les Engagements des deux corps se libèrent ; chaque adversaire compte une fois', () => {
    poser('groupe', ({ H, M, E, E2 }) => { engage(E, H); engage(E, M); engage(E2, M); });
    ouvrirLeTourDeLaMonture();
    expect(brise('M'), 'E Engagé aux deux corps compte une fois, E2 une fois').toBe(2);
    expect([ici('H').engagedWith, ici('M').engagedWith, ici('E').engagedWith, ici('E2').engagedWith]).toEqual([[], [], [], []]);
  });

  it('le cavalier part avec la monture sur la case de la fuite', () => {
    poser('groupe', ({ H, E }) => engage(E, H));
    ouvrirLeTourDeLaMonture();
    const [x, y] = [...g().battle!.reachable.keys()].map((k) => k.split(',').map(Number)).sort((a, b) => a[0] - b[0])[0];
    g().cliquerLaCaseDuCombat({ x, y }, { confirm: true });
    expect(ici('M').pos, 'la monture fuit').toMatchObject({ x, y });
    expect(ici('H').pos, 'le cavalier est emporté').toMatchObject({ x, y });
  });

  it('règle éteinte, monture de guerre, couple non Engagé : pas de fuite', () => {
    poser('groupe', ({ H, E }) => engage(E, H), catalogue({ regles: { [REGLE]: false }, coeur: '5e' }));
    ouvrirLeTourDeLaMonture();
    expect(fuiteDe('M'), 'règle éteinte').toBe(false);
    expect(ici('H').engagedWith, 'règle éteinte').toEqual(['E']);

    poser('groupe', ({ H, E }) => engage(E, H), CAT_5E, { traits: [{ id: DRESSE }] });
    ouvrirLeTourDeLaMonture();
    expect(fuiteDe('M'), 'monture de guerre').toBe(false);

    poser('groupe', () => {});
    ouvrirLeTourDeLaMonture();
    expect(fuiteDe('M'), 'non Engagée').toBe(false);
    expect(brise('M')).toBe(0);
  });

  it('cœur 4e : la règle n’est pas offerte, rien ne change', () => {
    poser('groupe', ({ H, E }) => engage(E, H), catalogue({ regles: {} }));
    ouvrirLeTourDeLaMonture();
    expect(fuiteDe('M')).toBe(false);
    expect(brise('M')).toBe(0);
    expect(ici('H').engagedWith).toEqual(['E']);
  });
});

describe('#6793 — la monture Brisée (CRB 042 l.67)', () => {
  it('la monture menée par l’IA refuit à son tour, son cavalier avec elle, sans frapper', () => {
    poser('ennemis', ({ M }) => { poserLEtat(M, 'brise', 1, catalogueDuProcessus()); });
    const depart = chebyshev(ici('M').pos!, ici('E').pos!);
    jouerLeTourDeLIA(banc, 'E', 'M');
    expect(g().battle!.log.filter((l) => l.kind === 'attaque' && (l.actorId === 'M' || l.actorId === 'H')), 'aucune frappe').toEqual([]);
    expect(chebyshev(ici('M').pos!, ici('E').pos!), 'elle s’éloigne').toBeGreaterThan(depart);
    expect(ici('H').pos, 'le cavalier est emporté').toEqual(ici('M').pos);
  });

  it('l’IA mène la fuite imposée dans la zone posée : la monture Engagée par son cavalier s’éloigne, le cavalier la suit sans frapper', () => {
    poser('ennemis', ({ H, E }) => engage(E, H));
    const depart = chebyshev(ici('M').pos!, ici('E').pos!);
    jouerLeTourDeLIA(banc, 'E', 'M');
    jouerJusquA((s) => !['M', 'H'].includes(s.battle!.order[s.battle!.turn]));
    expect(fuiteDe('M'), 'la Fuite est jouée').toBe(true);
    expect(chebyshev(ici('M').pos!, ici('E').pos!), 'elle s’éloigne').toBeGreaterThan(depart);
    expect(ici('H').pos, 'le cavalier est emporté').toEqual(ici('M').pos);
    expect(g().battle!.log.filter((l) => l.kind === 'attaque' && l.actorId === 'H'), 'le cavalier ne frappe pas').toEqual([]);
  });

  it('le cavalier ne mène pas le couple : son Mouvement est refusé', () => {
    poser('groupe', ({ M }) => { poserLEtat(M, 'brise', 1, catalogueDuProcessus()); });
    ouvrirLeTourSuivant(banc, 'E', 'H');
    expect(mobileDuTour(g(), g().battle!)).toMatchObject({ refus: 'montureEnFuite' });
    const avant = { ...ici('H').pos! };
    g().cliquerLaCaseDuCombat({ x: 6, y: 10 }, { confirm: true });
    expect(ici('H').pos).toEqual(avant);
  });
});

describe('#6793 — un seul couple : chaque geste qui déplace ou désengage un corps chevauché emporte l’autre (LDB 14 l.177)', () => {
  it('désengagement : le départ libre du cheval Grand et le sacrifice de l’Avantage libèrent les deux corps', () => {
    poser('groupe', ({ H, E }) => engage(E, H));
    ouvrirLeTourSuivant(banc, 'E', 'M');
    startDisengage(g, banc.setState, ici('M'));
    expect([ici('H').engagedWith, ici('M').engagedWith, ici('E').engagedWith], 'départ libre').toEqual([[], [], []]);

    poser('groupe', ({ M, E, E2 }) => { engage(E, M); engage(E2, M); });
    ouvrirLeTourSuivant(banc, 'E', 'H');
    poserLElan(ici('H'), 2);
    sacrifierLAvantagePourPartir(g, ici('H'));
    expect([ici('H').engagedWith, ici('M').engagedWith, ici('E').engagedWith, ici('E2').engagedWith], 'sacrifice').toEqual([[], [], [], []]);
  });

  it('la monture Brisée l’emporte : le cavalier ne la mène pas, et le refus le nomme (CRB 032 l.55)', () => {
    poser('groupe', () => {});
    const avant = refusDeLaMontureEmportee(g().battle!, ici('H'), g().catalogue);
    poserLEtat(ici('M'), 'brise', 1, g().catalogue);
    expect([avant, refusDeLaMontureEmportee(g().battle!, ici('H'), g().catalogue)]).toEqual([null, { motif: 'montureEmportee', qui: nomDe(ici('H')) }]);
  });

  it('seuil : au clic du cavalier dont seule la monture est Engagée, le Désengagement s’ouvre, aux deux cœurs', () => {
    for (const cat of [catalogue({ regles: {} }), catalogue({ regles: { [REGLE]: false }, coeur: '5e' })]) {
      poser('groupe', ({ M, E }) => engage(E, M), cat, { size: 'moyenne' });
      ouvrirLeTourSuivant(banc, 'E', 'H');
      expect(mobileDuTour(g(), g().battle!)).toMatchObject({ refus: 'engage' });
      expect(ACTION_GATES.engage({ scene: g().scene, active: ici('H'), battle: g().battle!, gameTime: 0 }), 'l’action Se désengager est offerte').toEqual({ ok: true });
      expect(refusEngage(g().battle!.combatants, ici('H')), 'le refus « déjà Engagé » vaut pour le couple').toEqual({ motif: 'alreadyEngaged' });
      g().cliquerLaCaseDuCombat({ x: 6, y: 10 }, { confirm: true });
      expect(etapeTenue(g(), 'desengagement'), 'le Désengagement s’ouvre').toBeDefined();
      expect([ici('H').pos, ici('M').pos], 'le couple reste').toEqual([{ x: 10, y: 10 }, { x: 10, y: 10 }]);
    }
  });

  it('poussée, recul et traction d’un chef de bélier : il part de sa propre case, pas de la coque qu’il sert (#210)', () => {
    const arme = { uid: 'ram-w', name: 'Bélier', label: 'Bélier', type: 'melee', damage: { plusBF: true, flat: 10 }, reach: 'Moyenne', qualities: [{ id: 'equipe', value: 6 }], weaponGroup: 'machine-de-guerre' } as unknown as Weapon;
    const poste = { item: { uid: 'ram-w', trappingId: 'belier-de-la-fixture', name: 'Bélier', kind: 'melee', damage: { plusBF: true, flat: 10 }, qualities: [{ id: 'equipe', value: 6 }], weaponGroup: 'machine-de-guerre' }, crewIds: ['C'] } as unknown as ShipPoste;
    const scene = () => {
      const coque = corps('coque', 'groupe', 20, { postes: [poste], bodyShape: 'engin', inert: true } as never);
      coque.pos = { x: 20, y: 4 };
      ouvrirLaBataille([corps('C', 'groupe', 10, { mannedPoste: poste, weapons: [arme] } as never), coque, corps('E', 'ennemis', 12)], ['E', 'C'], CAT_5E);
    };
    scene();
    crochetDePoussee(g, banc.setState).onPoussee({ op: 'push' } as never, 4, ici('C'), { caster: ici('E') } as never);
    expect([ici('C').pos, ici('coque').pos], 'poussée').toEqual([{ x: 8, y: 10 }, { x: 20, y: 4 }]);
    scene();
    expect(reculPerturbant(g(), ici('E'), ici('C'), 4, g().catalogue), 'recul').toMatchObject({ dest: { x: 8, y: 10 }, pushed: 2 });
    scene();
    Object.assign(ici('E'), { size: 'grande' });
    poserLEtat(ici('C'), 'empetre', 1, catalogueDuProcessus());
    tablesPosees().apresToucheDeManoeuvre(g, banc.setState, ici('E'), { kind: 'langue', entraine: 'proie' } as never, ici('C'), 0);
    expect([ici('C').pos, ici('coque').pos], 'traction').toEqual([{ x: 11, y: 10 }, { x: 20, y: 4 }]);
  });

  it('poussée et recul : la cible cavalière part avec sa monture, sur la géométrie de la monture', () => {
    poser('groupe', () => {});
    crochetDePoussee(g, banc.setState).onPoussee({ op: 'push' } as never, 4, ici('H'), { caster: ici('E') } as never);
    expect(ici('H').pos!.x, 'poussée à l’opposé de E').toBeLessThan(10);
    expect(ici('M').pos, 'la monture suit').toEqual(ici('H').pos);

    poser('groupe', () => {});
    poserLeRecul(g, banc.setState, ici('M'), { dest: { x: 7, y: 10 }, chemin: [{ x: 7, y: 10 }] });
    expect(ici('M').pos, 'recul de la monture').toMatchObject({ x: 7, y: 10 });
    expect(ici('H').pos, 'le cavalier suit').toEqual(ici('M').pos);
  });

  it('traction : la Langue lit la Taille du cavalier tiré, et tire sa monture avec lui (LDB 85 l.213 ; CRB 115 l.328)', () => {
    poser('groupe', () => {});
    Object.assign(ici('E'), { pos: { x: 18, y: 10 }, size: 'grande' });
    Object.assign(ici('H'), { size: 'moyenne' });
    poserLEtat(ici('H'), 'empetre', 1, catalogueDuProcessus());
    tablesPosees().apresToucheDeManoeuvre(g, banc.setState, ici('E'), { kind: 'langue', entraine: 'proie' } as never, ici('H'), 0);
    expect(ici('H').pos!.x, 'tiré vers E').toBeGreaterThan(10);
    expect(ici('M').pos, 'la monture suit').toEqual(ici('H').pos);
  });

  it('effet : la chute posée sur le cavalier pose sa monture avec lui', () => {
    poser('groupe', () => {});
    applyEffects(g, banc.setState, [{ type: 'fall', target: 'heros', heroId: 'H', metres: 2, to: { x: 4, y: 4 } }]);
    expect(ici('H').pos).toMatchObject({ x: 4, y: 4 });
    expect(ici('M').pos, 'la monture tombe avec lui').toEqual(ici('H').pos);
  });

  it('formation : la translation d’un cavalier d’équipage emporte sa monture', () => {
    poser('groupe', () => {});
    const plan = planifierTranslationFormation(g().battle!.combatants, g().scene, ['H'])(decalage(0, 3));
    expect(plan?.map((p) => [p.mobile.id, p.arrivee.y])).toEqual([['H', 13], ['M', 13]]);
  });
});
