/**
 * LE SCÉNARIO D'UNE RENCONTRE DU TOUR (`scenarioDeLaRencontre`, `sceneDuScenario`, MyEdO/game#5215) : qui défend, ce qui
 * se tire, et la copie de scène qui le porte.
 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { buildScene } from './mapSpec';
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';
import { flowFromEffects } from './monde/flow';
import type { Scene } from './monde/scene';
import { bordsDuDeploiement } from './monde/bordsDuPlateau';
import {
  chefsQuiOntDefendu,
  poseDuScenario,
  scenarioDeLaRencontre,
  scenarioDuLieu,
  sceneDuScenario,
  type ObjetTire,
  type ScenarioDeBataille,
} from './scenariosDeBataille';
import { refusDuReglageDuTour } from './tourDeCampagne/rencontre';
import { type RencontreDuTour } from './tourDeCampagne/etat';

const LIEU = lieuDeTest('scenario-a');
const [LA, LB] = ['compagnie-a', 'compagnie-b'];
const [FA, FB] = ['faction-a', 'faction-b'] as never as ['bande-du-sterk', 'bandits'];
const scenario = (id: string, o: Partial<ScenarioDeBataille> = {}): ScenarioDeBataille =>
  ({ id, label: `Nom de ${id}`, annonce: { attaque: `${id}, à l’attaque.`, defense: `${id}, en défense.` }, situations: ['tenu', 'libre', 'chemin'], poids: 1, ...o });
const scene = (lieux: string[] = []): Scene => {
  const s = buildScene({
    id: 'plateau', label: 'Plateau', size: [20, 12], terrain: 'plancher',
    heroStart: [1, 5], entryPoints: { adverse: [18, 5] },
  });
  return {
    ...s, encounters: [{ id: 'rencontre', adversaire: { id: 'adverse' } }],
    effectZones: [
      ...lieux.map((id, i) => ({ id, label: id, area: { kind: 'rect' as const, x: 5 + 3 * i, y: 5, w: 2, h: 2 } })),
      { id: 'cellier', label: 'Cellier', presentation: 'interior' as const, area: { kind: 'rect' as const, x: 5, y: 9, w: 2, h: 2 } },
    ],
  };
};
type Rencontre = Extract<RencontreDuTour, { camps: unknown }>;
const AU_LIEU: Rencontre = { lieu: { lieu: LIEU }, camps: [[LA], [LB]], fait: 9 };
const EN_CHEMIN: Rencontre = { route: 'r' as never, minute: 60, camps: [[LA], [LB]], fait: 9 };
type Membre = { heros: Combatant };
interface Monde { scenarios?: ScenarioDeBataille[]; tenant?: string | null; graine?: number; arrivees?: [string, number][]; reserves?: [Membre[], Membre[]]; rentree?: string; menace?: string }
/** Les membres debout `ids` d'une compagnie. */
const membres = (...ids: string[]) => ids.map((id) => ({ heros: combattantDeTest({ id, label: id }) }));
/** La compagnie `id`, menée par `chef`, rentre défendre le lieu au tour `numero`. */
const defense = (id: string, numero = 3, chef = 'a1') => ({ rang: 90 + numero, fait: { genre: 'defense', numero, compagnie: { id, nom: id }, lieu: { id: LIEU, nom: LIEU }, chef: { id: chef, nom: chef } } });
/** Le monde d'une rencontre : ses deux compagnies, celle qui est une menace (`menace`) à son lieu, le tenant de son lieu, et par arrivée la minute de son départ. */
const monde = ({ scenarios = [scenario('seul')], tenant = null, graine = 1, arrivees = [], rentree, menace, reserves = [membres('a1', 'a2', 'a3', 'a4', 'a5'), membres('b1', 'b2', 'b3', 'b4')] }: Monde = {}): Jeu => ({
  tourDeCampagne: { numero: 3, debut: 0, graine, ordres: {}, trajets: {}, rencontres: [AU_LIEU] },
  reglageDuTour: { duree: 60, rencontre: 'rencontre', rencontres: 'jouees', scenarios },
  worldMap: { id: 'carte', label: 'Carte', places: [{ id: LIEU, label: LIEU, pos: { x: 0, y: 0 }, scene: { id: 'plateau' } }], routes: [] }, tenants: tenant ? { [LIEU]: { faction: { id: tenant } } } : {}, party: [], compagnieDuGroupe: LA,
  profilsDeCompagnie: { gardien: { menace: 1 } },
  compagnies: [{ id: LA, faction: FA, reserve: reserves[0] }, { id: LB, faction: FB, reserve: reserves[1] }]
    .map((c) => (c.id === menace ? { ...c, position: { lieu: LIEU }, pilotage: { profil: 'gardien' } } : c)),
  faitsDuTour: [...(rentree ? [defense(rentree)] : []), ...arrivees.flatMap(([id, arrivee], i) => [
    { rang: 2 * i, fait: { genre: 'depart', numero: 3, compagnie: { id, nom: id }, arrivee, origine: 0 } },
    { rang: 2 * i + 1, fait: { genre: 'arrivee', numero: 3, compagnie: { id, nom: id }, lieu: { id: LIEU, nom: LIEU }, origine: 2 * i } },
  ])],
} as unknown as Jeu);
const GRAINES = Array.from({ length: 60 }, (_, i) => i + 1);

describe('qui défend (MyEdO/game#5215)', () => {
  const defenseur = (m: Monde, r: Rencontre = AU_LIEU) => scenarioDeLaRencontre(monde(m), r, scene())!.defenseur;

  it('le camp du tenant du lieu, l’un ou l’autre, quelle que soit la graine', () => {
    expect(new Set(GRAINES.map((graine) => defenseur({ graine, tenant: FA })))).toEqual(new Set([0]));
    expect(new Set(GRAINES.map((graine) => defenseur({ graine, tenant: FB })))).toEqual(new Set([1]));
  });

  it('la menace, quel que soit le tenant', () => {
    expect(new Set(GRAINES.map((graine) => defenseur({ graine, tenant: FA, menace: LB, scenarios: [scenario('garde', { situations: ['gardee'] })] })))).toEqual(new Set([1]));
  });

  it('au lieu libre, le premier arrivé ; celui qui y était l’est toujours', () => {
    expect(new Set(GRAINES.map((graine) => defenseur({ graine, tenant: 'faction-absente', arrivees: [[LA, 500], [LB, 200]] })))).toEqual(new Set([1]));
    expect(new Set(GRAINES.map((graine) => defenseur({ graine, arrivees: [[LB, 200]] })))).toEqual(new Set([0]));
  });

  it('ex aequo et en chemin, le flux du tour tranche, dans les deux sens', () => {
    expect(new Set(GRAINES.map((graine) => defenseur({ graine, arrivees: [[LA, 200], [LB, 200]] })))).toEqual(new Set([0, 1]));
    expect(new Set(GRAINES.map((graine) => defenseur({ graine }, EN_CHEMIN)))).toEqual(new Set([0, 1]));
  });
});

describe('le scénario tiré (MyEdO/game#5215)', () => {
  const tires = (m: Monde, r: Rencontre = AU_LIEU, s = scene()) => GRAINES.map((graine) => scenarioDeLaRencontre(monde({ ...m, graine }), r, s)?.scenario.id);

  it('le même à la même rencontre, un autre d’une graine à l’autre, au poids', () => {
    const scenarios = [scenario('lourd', { poids: 9 }), scenario('leger')];
    expect(tires({ scenarios })).toEqual(tires({ scenarios }));
    const lourds = tires({ scenarios }).filter((id) => id === 'lourd').length;
    expect([lourds > 40, lourds < 60]).toEqual([true, true]);
  });

  it('seuls ceux de la situation, et aucun quand le réglage n’en a pas', () => {
    const scenarios = (['gardee', 'rentre', 'tenu', 'libre', 'chemin'] as const).map((x) => scenario(x, { situations: [x] }));
    expect(new Set(tires({ scenarios, tenant: FA }))).toEqual(new Set(['tenu']));
    expect(new Set(tires({ scenarios, tenant: FB, rentree: LB, menace: LB }))).toEqual(new Set(['gardee']));
    expect(new Set(tires({ scenarios, tenant: 'faction-absente' }))).toEqual(new Set(['tenu']));
    expect(new Set(tires({ scenarios, tenant: FB, rentree: LB }))).toEqual(new Set(['rentre']));
    expect(new Set(tires({ scenarios }))).toEqual(new Set(['libre']));
    expect(new Set(tires({ scenarios }, EN_CHEMIN))).toEqual(new Set(['chemin']));
    expect(scenarioDeLaRencontre({ ...monde(), reglageDuTour: { duree: 60, rencontre: 'rencontre', rencontres: 'jouees' } }, AU_LIEU, scene())).toBeNull();
  });

  it('celui que son lieu annonce d’avance, quelles que soient les bandes qui s’y battent', () => {
    const scenarios = [scenario('un'), scenario('deux'), scenario('trois')];
    const annonces = GRAINES.map((graine) => scenarioDuLieu(monde({ scenarios, graine }), LIEU, scene())?.id);
    expect(new Set(annonces)).toEqual(new Set(['un', 'deux', 'trois']));
    expect(tires({ scenarios })).toEqual(annonces);
    expect(tires({ scenarios }, { ...AU_LIEU, camps: [[LB], [LA]] })).toEqual(annonces);
    const tenues = [...scenarios, scenario('siege', { situations: ['tenu'] })];
    GRAINES.forEach((graine, i) => expect([annonces[i], 'siege'], 'pris dans le tour, le lieu garde son scénario ou en gagne un de siège').toContain(scenarioDuLieu(monde({ scenarios: tenues, graine, tenant: FB }), LIEU, scene())?.id));
    expect(scenarioDuLieu(monde({ scenarios: [...scenarios, scenario('gardee', { situations: ['gardee'] })], menace: LB }), LIEU, scene())?.id).toBe('gardee');
  });

  it('un plateau sans lieu nommé ne tire aucun scénario de lieux ; ses pièces n’en sont pas', () => {
    const scenarios = [scenario('sans-fin'), scenario('butin', { fin: { genre: 'lieux', combien: 'un', auRound: 6 } })];
    expect(new Set(tires({ scenarios }))).toEqual(new Set(['sans-fin']));
    expect(new Set(tires({ scenarios }, AU_LIEU, scene(['etal'])))).toEqual(new Set(['sans-fin', 'butin']));
  });

  it('un poids nul ou non entier refuse le réglage', () => {
    const { reglageDuTour, ...s } = monde({ scenarios: [scenario('nul', { poids: 0 })] });
    expect(refusDuReglageDuTour(reglageDuTour!, { ...s, profilsDeCompagnie: {} }, () => undefined)).toEqual({ motif: 'scenarioPoidsNonEntier', scenario: 'nul', poids: 0 });
  });
});

describe('les objets et la réserve du scénario tiré (MyEdO/game#5215)', () => {
  const tire = (o: Partial<ScenarioDeBataille>, graine: number, m: Monde = {}, s = scene(['etal', 'puits', 'four'])) => scenarioDeLaRencontre(monde({ ...m, graine, scenarios: [scenario('x', o)] }), AU_LIEU, s)!;
  const places = (objets: ObjetTire[], quoi: 'case' | 'porteur' | 'cache') => objets.map(({ ou }) => (quoi in ou ? (ou as Record<string, unknown>)[quoi] : undefined));

  it('au sol, à des cases distinctes de la moitié centrale, au nombre de la fourchette', () => {
    const tires = GRAINES.map((graine) => places(tire({ objets: { objet: 'x', ou: 'sol', count: [3, 5] } }, graine).objets, 'case') as { x: number; y: number }[]);
    expect(new Set(tires.map((t) => t.length))).toEqual(new Set([3, 4, 5]));
    expect(tires.every((t) => new Set(t.map(({ x, y }) => `${x},${y}`)).size === t.length)).toBe(true);
    const colonnes = tires.flat().map(({ x }) => x);
    expect([Math.min(...colonnes), Math.max(...colonnes)]).toEqual([5, 14]);
  });

  it('sur des porteurs distincts de chaque camp, au nombre de la fourchette', () => {
    for (const graine of GRAINES) {
      const porteurs = places(tire({ objets: { objet: 'x', ou: 'porteurs', count: [1, 3] } }, graine).objets, 'porteur') as string[];
      expect(new Set(porteurs).size).toBe(porteurs.length);
      for (const camp of ['a', 'b']) expect([1, 2, 3]).toContain(porteurs.filter((id) => id.startsWith(camp)).length);
    }
  });

  it('caché dans un lieu, un autre d’une graine à l’autre, avec son contenu ; tous les lieux se fouillent ; sans lieu, il ne se tire pas', () => {
    const cache: Partial<ScenarioDeBataille> = { fin: { genre: 'rapporter' }, objets: { objet: 'x', ou: 'cache', count: [1, 1], contenu: [{ objet: 'y', count: [2, 2] }] } };
    const tires = GRAINES.map((graine) => tire(cache, graine));
    expect(new Set(tires.flatMap((t) => places(t.objets, 'cache')))).toEqual(new Set(['etal', 'puits', 'four']));
    expect(tires[0].objets.map((o) => o.contenu)).toEqual([['y', 'y']]);
    expect(poseDuScenario(tires[0]).aFouiller).toEqual(['etal', 'puits', 'four']);
    expect(scenarioDeLaRencontre(monde({ scenarios: [scenario('x', cache)] }), AU_LIEU, scene())).toBeNull();
  });

  it('en convoi, réparti entre les membres du défenseur seul ; au fond de l’eau, dans un seul des lieux qu’il nomme, et nulle part sans eux', () => {
    for (const graine of GRAINES) {
      const porteurs = places(tire({ objets: { objet: 'x', ou: 'convoi', count: [6, 6] } }, graine).objets, 'porteur') as string[];
      const parMembre = [...new Set(porteurs)].map((id) => porteurs.filter((p) => p === id).length);
      expect([porteurs.length, new Set(porteurs.map((id) => id[0])).size, Math.max(...parMembre) - Math.min(...parMembre)]).toEqual([6, 1, parMembre.length === 5 || parMembre.length === 4 ? 1 : 0]);
    }
    const fond: Partial<ScenarioDeBataille> = { objets: { objet: 'x', ou: 'fond', count: [4, 6], lieux: ['puits', 'mare'] } };
    const tirer = (graine: number, s: Scene) => scenarioDeLaRencontre(monde({ graine, scenarios: [scenario('x', fond)] }), AU_LIEU, s);
    const tires = GRAINES.map((graine) => new Set(tirer(graine, scene(['etal', 'puits', 'mare']))!.objets.map(({ ou }) => ('fond' in ou ? ou.fond : null))));
    expect([tires.every((x) => x.size === 1), new Set(tires.flatMap((x) => [...x]))]).toEqual([true, new Set(['puits', 'mare'])]);
    expect(tirer(1, scene(['etal']))).toBeNull();
  });

  it('la personne se pose au milieu, un chemin par tous les lieux ; attachée, au pied d’un autel, et seulement où ces factions défendent', () => {
    const erre: Partial<ScenarioDeBataille> = { fin: { genre: 'ramener' }, personne: { preset: 'p', prime: [{ objet: 'y', count: [2, 2] }] } };
    const liee: Partial<ScenarioDeBataille> = { fin: { genre: 'ramener' }, defenseurs: [FB], personne: { preset: 'p', liee: { decor: 'autel' as never, aSesPieds: 'cercle' as never, auRound: 6 } } };
    const tirer = (o: Partial<ScenarioDeBataille>, graine: number, tenant: string) => scenarioDeLaRencontre(monde({ graine, tenant, scenarios: [scenario('x', o)] }), AU_LIEU, scene(['etal', 'puits']));
    for (const graine of GRAINES) {
      const seule = tirer(erre, graine, FB)!.personne!;
      expect([seule.prime, [...seule.itineraire].sort(), seule.autel, seule.pos.x >= 5 && seule.pos.x < 15]).toEqual([['y', 'y'], ['etal', 'puits'], undefined, true]);
      const t = tirer(liee, graine, FB)!;
      expect([t.personne!.pos, t.personne!.itineraire]).toEqual([{ x: t.personne!.autel!.pos.x, y: t.personne!.autel!.pos.y + 1 }, []]);
    }
    expect(tirer(liee, 1, FA)).toBeNull();
    const t = tirer(liee, 1, FB)!, posee = sceneDuScenario(scene(['etal', 'puits']), 'rencontre', t), { personne } = poseDuScenario(t);
    expect(personne).toMatchObject({ lien: { camp: 'ennemis', auRound: 6, tient: true, autel: t.personne!.autel!.pos } });
    expect(posee.encounters[0].members).toEqual([{ entityId: { id: personne!.id }, camp: 'neutre' }]);
    expect(posee.encounters[0].victoryCondition).toMatchObject({ type: 'reachZone', arrivees: [{ camp: 'groupe', count: 1, avecLaPersonne: true }] });
    expect(posee.entities.filter((e) => e.id === personne!.id || (e.kind === 'prop' && e.decor?.id === 'autel'))).toHaveLength(2);
    expect(posee.entities.filter((e) => e.kind === 'prop' && e.decor?.id === 'cercle').map((e) => e.pos)).toEqual([t.personne!.pos]);
  });

  it('la moitié du défenseur, arrondie au-dessous, attend au loin ; un défenseur seul ne tire pas ce scénario', () => {
    const reserve = { reserve: { auRound: 2 } };
    const tires = GRAINES.map((graine) => tire(reserve, graine, { tenant: FA }).reserve);
    expect(tires.every((ids) => ids.length === 2 && ids.every((id) => id.startsWith('a')) && ids[0] !== ids[1])).toBe(true);
    expect(new Set(tires.flat()).size, 'tirés au sort').toBe(5);
    expect(poseDuScenario(tire(reserve, 1, { tenant: FB }))).toMatchObject({ label: 'Nom de x', annonce: { groupe: 'x, à l’attaque.', ennemis: 'x, en défense.' }, aFouiller: [], reserve: { camp: 'ennemis', auRound: 2 } });
    const seul = { scenarios: [scenario('x', reserve)], reserves: [membres('a1'), membres('b1', 'b2')] as [Membre[], Membre[]] };
    expect(scenarioDeLaRencontre(monde({ ...seul, tenant: FA }), AU_LIEU, scene())).toBeNull();
    expect(scenarioDeLaRencontre(monde({ ...seul, tenant: FB }), AU_LIEU, scene())).not.toBeNull();
  });
});

describe('ce qui survient dans une bataille (MyEdO/game#5215)', () => {
  const evenement = (id: string, poids: number) => ({ id, poids, annonce: { label: id, icone: 'etat/a-terre' as const, texte: `${id} survient.` }, flow: flowFromEffects([]) });
  const tires = (chance: number) => GRAINES.map((graine) => {
    const s = monde({ graine });
    return scenarioDeLaRencontre({ ...s, reglageDuTour: { ...s.reglageDuTour!, evenementsDeBataille: { chance, auRound: [2, 4], liste: [evenement('rare', 1), evenement('courant', 5)] } } }, AU_LIEU, scene())!.evenement;
  });

  it('aux chances du jeu, à un Round de sa fourchette, chacun à son poids ; sans réglage, rien', () => {
    expect([...new Set(tires(100).map((e) => e!.round))].sort()).toEqual([2, 3, 4]);
    const [rares, courants] = ['rare', 'courant'].map((id) => tires(100).filter((e) => e!.annonce.label === id).length);
    expect(rares).toBeGreaterThan(0);
    expect(courants).toBeGreaterThan(rares);
    const survenus = tires(35).filter(Boolean).length;
    expect(survenus).toBeGreaterThan(10);
    expect(survenus).toBeLessThan(32);
    expect(scenarioDeLaRencontre(monde(), AU_LIEU, scene())).not.toHaveProperty('evenement');
  });
});

describe('le chef qui a défendu un lieu y commande mieux (MyEdO/game#5215)', () => {
  const issue = (vainqueur: string, numero: number) => ({ rang: 190 + numero, fait: { genre: 'issue', numero, origine: 0, lieu: { id: LIEU, nom: LIEU }, vainqueurs: [{ id: vainqueur, nom: vainqueur }] } });
  const apres = (...faits: unknown[]) => ({ ...monde(), faitsDuTour: faits }) as Jeu;

  it('une fois sa défense gagnée, à ce lieu', () => {
    expect([...chefsQuiOntDefendu(apres(defense(LA, 1), issue(LA, 1)), LIEU)]).toEqual(['a1']);
    expect([...chefsQuiOntDefendu(apres(defense(LA, 1), issue(LA, 1)), lieuDeTest('ailleurs'))]).toEqual([]);
    expect([apres(defense(LA, 1), issue(LB, 1)), apres(defense(LA, 1), issue(LA, 2)), apres(issue(LA, 1))].map((s) => chefsQuiOntDefendu(s, LIEU).size), 'perdue, d’un autre tour, sans défense').toEqual([0, 0, 0]);
  });

  it('la bataille ne le dit que s’il est là', () => {
    const aguerris = (chef: string) => scenarioDeLaRencontre(apres(defense(LA, 1, chef), issue(LA, 1)), AU_LIEU, scene())!.aguerris;
    expect([aguerris('a1'), aguerris('parti')]).toEqual([['a1'], []]);
  });
});

describe('la phrase du scénario dit le nombre qu’il faut à cet effectif (MyEdO/game#5215)', () => {
  const PHRASE = { attaque: 'Il vous en faut {nombre}.', defense: 'Il leur en faut {nombre}.' };
  const dite = (pour: 'attaquant' | 'tous', tenant: string, a: number, b: number) => {
    const bande = (id: string, n: number) => membres(...Array.from({ length: n }, (_, i) => `${id}${i}`));
    const s = monde({ tenant, reserves: [bande('a', a), bande('b', b)], scenarios: [scenario('x', { annonce: PHRASE, fin: { genre: 'bords', pour, count: 2 } })] });
    const tire = scenarioDeLaRencontre(s, AU_LIEU, scene())!;
    const { groupe, ennemis } = poseDuScenario(tire).annonce;
    expect(sceneDuScenario(scene(), 'rencontre', tire).startMessage?.texte, 'l’annonce et la ligne disent la même').toBe(`Nom de x. ${groupe}`);
    return [groupe, ennemis];
  };

  it('l’attaquant à lui, le défenseur celui de l’attaquant ; pour les deux, chacun le sien', () => {
    expect(dite('attaquant', FB, 1, 5)).toEqual(['Il vous en faut 1.', 'Il leur en faut 1.']);
    expect(dite('attaquant', FB, 5, 1)).toEqual(['Il vous en faut 2.', 'Il leur en faut 2.']);
    expect(dite('attaquant', FA, 5, 2)).toEqual(['Il leur en faut 1.', 'Il vous en faut 1.']);
    expect(dite('tous', FA, 1, 5)).toEqual(['Il leur en faut 1.', 'Il vous en faut 2.']);
  });
});

describe('la scène du scénario (MyEdO/game#5215)', () => {
  const BORDS = { groupe: { x: 0, y: 0, w: 2, h: 12 }, ennemis: { x: 18, y: 0, w: 2, h: 12 } };
  const FLANCS = { haut: { x: 2, y: 0, w: 16, h: 2 }, bas: { x: 2, y: 10, w: 16, h: 2 } };
  const posee = (o: Partial<ScenarioDeBataille>, defenseur: 0 | 1, s = scene(['etal', 'puits'])) =>
    sceneDuScenario(s, 'rencontre', { scenario: scenario('x', o), camps: ['groupe', 'ennemis'], defenseur, lieux: (s.effectZones ?? []).slice(0, 2), objets: [], reserve: [], aguerris: [], piegeurs: [] });

  it('les bords sont ceux du déploiement, deux cases, sur l’axe qui sépare les deux premiers camps, puis à ses flancs', () => {
    const s = scene();
    const bords = (sc: Scene, nombre: number) => bordsDuDeploiement(sc, sc.encounters[0], nombre).map(({ bord }) => bord);
    expect(bords(s, 4)).toEqual([BORDS.groupe, BORDS.ennemis, FLANCS.haut, FLANCS.bas]);
    expect(bordsDuDeploiement(s, s.encounters[0], 4).map(({ enFace }) => enFace), 'le côté opposé').toEqual([BORDS.ennemis, BORDS.groupe, FLANCS.bas, FLANCS.haut]);
    expect(bords(s, 6), 'à cinq et six, un flanc se partage').toEqual([
      BORDS.groupe, BORDS.ennemis, { ...FLANCS.haut, w: 8 }, { ...FLANCS.bas, x: 10, w: 8 }, { ...FLANCS.haut, x: 10, w: 8 }, { ...FLANCS.bas, w: 8 },
    ]);
    const debout: Scene = { ...s, zoneJouable: { x: 2, y: 1, w: 16, h: 10 }, entities: s.entities.map((e) => (e.kind === 'heroStart' ? { ...e, pos: { x: 9, y: 9 } } : e)), entryPoints: { adverse: { x: 10, y: 1 } } };
    expect(bords(debout, 4)).toEqual([{ x: 2, y: 9, w: 16, h: 2 }, { x: 2, y: 1, w: 16, h: 2 }, { x: 2, y: 3, w: 2, h: 6 }, { x: 16, y: 3, w: 2, h: 6 }]);
  });

  it('le bord à atteindre est celui de l’adversaire, pour l’attaquant seul ou pour les deux', () => {
    const vc = (pour: 'attaquant' | 'tous', defenseur: 0 | 1) => posee({ fin: { genre: 'bords', pour, count: 2 } }, defenseur).encounters[0].victoryCondition;
    expect(vc('attaquant', 1)).toEqual({ type: 'reachZone', arrivees: [{ camp: 'groupe', rect: BORDS.ennemis, count: 2 }] });
    expect(vc('attaquant', 0)).toEqual({ type: 'reachZone', arrivees: [{ camp: 'ennemis', rect: BORDS.groupe, count: 2 }] });
    expect(vc('tous', 0)).toEqual({ type: 'reachZone', arrivees: [{ camp: 'groupe', rect: BORDS.ennemis, count: 2 }, { camp: 'ennemis', rect: BORDS.groupe, count: 2 }] });
  });

  it('à plusieurs camps, chaque attaquant gagne le bord du défenseur ; pour tous, chacun celui d’en face (MyEdO/game#5210)', () => {
    const arrivees = (pour: 'attaquant' | 'tous', defenseur: number) => {
      const s = scene();
      const camps = ['groupe', 'ennemis', 'camp-3', 'camp-4'] as const;
      const vc = sceneDuScenario(s, 'rencontre', { scenario: scenario('x', { fin: { genre: 'bords', pour, count: 2 } }), camps, defenseur, lieux: [], objets: [], reserve: [], aguerris: [], piegeurs: [] }).encounters[0].victoryCondition;
      return vc?.type === 'reachZone' && vc.arrivees.map(({ camp, rect }) => [camp, rect]);
    };
    expect(arrivees('attaquant', 2)).toEqual([['groupe', FLANCS.haut], ['ennemis', FLANCS.haut], ['camp-4', FLANCS.haut]]);
    expect(arrivees('tous', 0)).toEqual([['groupe', BORDS.ennemis], ['ennemis', BORDS.groupe], ['camp-3', FLANCS.bas], ['camp-4', FLANCS.haut]]);
  });

  it('chacun rapporte à son propre bord, porteur d’un objet', () => {
    expect(posee({ fin: { genre: 'rapporter' } }, 0).encounters[0].victoryCondition).toEqual({ type: 'reachZone', arrivees: [
      { camp: 'groupe', rect: BORDS.groupe, count: 1, avecLObjet: true }, { camp: 'ennemis', rect: BORDS.ennemis, count: 1, avecLObjet: true },
    ] });
  });

  it('les lieux à tenir vont au défenseur à égalité, et l’annonce est celle du rôle du groupe', () => {
    const [attaque, defense] = [1, 0].map((d) => posee({ fin: { genre: 'lieux', combien: 'tous', auRound: 6 } }, d as 0 | 1));
    expect(attaque.encounters[0].victoryCondition).toEqual({ type: 'tenirLesZones', zones: ['etal', 'puits'], auRound: 6, egalite: 'ennemis' });
    expect(defense.encounters[0].victoryCondition).toMatchObject({ egalite: 'groupe' });
    expect([attaque, defense].map((s) => s.startMessage?.texte)).toEqual(['Nom de x. x, à l’attaque.', 'Nom de x. x, en défense.']);
  });

  it('la scène de l’auteur reste intacte, et un scénario sans fin garde l’objectif de la rencontre', () => {
    const auteur = scene();
    auteur.encounters[0].victoryCondition = { type: 'surviveRounds', rounds: 4 };
    const avant = structuredClone(auteur);
    expect(posee({}, 0, auteur).encounters[0].victoryCondition).toEqual({ type: 'surviveRounds', rounds: 4 });
    posee({ fin: { genre: 'bords', pour: 'tous', count: 2 } }, 0, auteur);
    expect(auteur).toEqual(avant);
  });
});
