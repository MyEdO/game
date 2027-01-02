/**
 * L'écrasement d'un aéronef : quand il tombe, sa coque, ceux qu'il porte et ceux qu'il couvre, en bataille et en voyage.
 * EER 014 l.109-111 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresPosees, poserLesBlessures } from '../engine/characteristics';
import { hasCondition } from '../engine/conditions';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import { faitsDe } from '../engine/faits';
import { vehicleCombatant } from '../engine/vehicle';
import type { Combatant } from '../engine/types';
import { redigerLEntree } from '../hote/journal';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { heroDuDuel } from './combatDeTest.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import type { CampaignVessel } from './etat';
import { buildScene } from './mapSpec';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import type { SceneEntity } from './monde/scene';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const perdues = (c: Combatant) => c.wounds.max - c.wounds.current;
const dit = () => [...(g().battle?.log ?? []).map((l) => l.entree), ...g().journal];
const ecrase = (c: Combatant) => hasCondition(c, 'ecrase', cat());

const HUMAIN = { type: 'statblock' as const, label: 'Aérostier', char: { B: 200, initiative: 30, endurance: 30, force: 30, agilite: 30, dexterite: 40, 'capacite-de-tir': 40, 'capacite-de-combat': 40 } };
const corps = (id: string, x: number, y: number, plus: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...plus }) as SceneEntity;

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Le combat contre un ballon à `altitude` : `p` et `q` au pont, `dessous` sous lui, `s` au sol plus loin. `allie` : l'appareil
 *  et `s` sont du groupe. */
function lancer(altitude: number, { allie = false, avant = () => {}, membre = {} }: { allie?: boolean; avant?: () => void; membre?: object } = {}): Combatant {
  const pont = { station: { id: 'pont' } } as Partial<SceneEntity>;
  const entites = [
    { id: 'ballon', kind: 'personnage', vehicule: { id: 'ballon-de-guerre' }, label: 'Ballon', pos: { x: 5, y: 5 }, facing: 'E', equipage: personnagesDeScene('p', 'q'), altitude } as SceneEntity,
    corps('p', 5, 5, pont), corps('q', 5, 5, pont), corps('dessous', 6, 6), corps('s', 14, 12),
  ];
  const hero = heroDuDuel();
  hero.fate = 2;
  banc.setState({ party: [hero] });
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [60, 16], terrain: 'herbe', heroStart: { x: 20, y: 8 }, entities: [...entites, corps('adversaire', 50, 12)],
    encounters: [{ id: 'e', members: [...entites.map((e) => ({ entityId: { id: e.id }, ...(allie ? { camp: 'groupe' } : {}), ...(e.id === 'ballon' ? membre : {}) })), { entityId: { id: 'adversaire' } }] }],
  } as never, cat()));
  avant();
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
  mettreLeMJ(banc);
  return lu(g().party[0].id);
}
/** Le héros `h` tient le pont avec `p` et `q`. */
const monterABord = (h: Combatant): void => {
  Object.assign(h, { station: 'pont', altitude: lu('ballon').altitude, pos: { ...lu('ballon').pos! } });
  lu('ballon').crewIds!.push(h.id);
  poserLesBlessures(h, blessuresPosees(h, 200, 200, cat()));
};
const critiquer = (lieu = 'ballon') => ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: 'ballon', file: [{ id: lieu }] });
/** Les dés de la chute : `altitude` pieds perdus, `ratent` manquent leur Test, chaque autre dé nu à `de`. */
const des = ({ altitude = 20, ratent = [] as string[], de = 5 } = {}): PoseDe => (e, rangee) =>
  (rangee ? (ratent.includes(rangee.id) ? 96 : 1) : e.kind === 'altitudePerdue' ? altitude : e.de ? de : undefined);
const jouer = (poser: PoseDe, choisir?: ChoisitCle) => draineCascade(banc.getState, 60, poser, choisir);

describe('quand l’appareil s’écrase (EER 014 l.109)', () => {
  it.each([[75, 10, true], [75, 9, false]])('de %i pieds, une perte de %i : écrasé %s', (avant, perte, attendu) => {
    lancer(avant);
    critiquer();
    avanceEtapeCascade(banc.getState, () => perte);
    expect([ecrase(lu('ballon')), isOutOfAction(lu('ballon'), cat()), lu('ballon').altitude]).toEqual([attendu, attendu, attendu ? undefined : avant - perte]);
  });

  it('la descente au plafond du quatrième Critique du ballon pose sans écraser', () => {
    lancer(60);
    lu('ballon').critEntriesSuffered = Array<string>(3).fill('ballon-aerien');
    critiquer();
    jouer(des());
    expect([lu('ballon').altitude, ecrase(lu('ballon')), lu('p').station]).toEqual([undefined, false, 'pont']);
  });
});

describe('ceux qu’il porte (EER 014 l.109)', () => {
  it('une seule fenêtre de Dextérité Intermédiaire ; réussi, au sol près de l’épave, indemne ; raté, vingt mètres de chute', () => {
    lancer(80);
    critiquer();
    const bande = avanceJusquAuGenre(banc.getState, 'ecrasementSaut', des());
    expect(bande.participants?.map((r) => [r.id, r.difficulty, r.target])).toEqual([['p', 'intermediaire', 40], ['q', 'intermediaire', 40]]);
    jouer(des({ ratent: ['q'] }));
    expect(['p', 'q'].map((id) => [lu(id).altitude, lu(id).station])).toEqual([[undefined, undefined], [undefined, undefined]]);
    expect(perdues(lu('p'))).toBe(0);
    expect(faitsDe(dit()).filter((f) => f.genre === 'chute')).toEqual([expect.objectContaining({ cible: 'q', valeur: 20 })]);
    expect(perdues(lu('q'))).toBeGreaterThan(20);
    for (const id of ['p', 'q']) expect(lu(id).pos!.x < 5 || lu(id).pos!.y < 5 || lu(id).pos!.x > 6 || lu(id).pos!.y > 6, `${id} hors de l’épave`).toBe(true);
  });

  it('un Inconscient tombe sans Test', () => {
    lancer(80);
    poserLEtat(lu('q'), 'inconscient', 1, cat(), { auteur: null });
    critiquer();
    expect(avanceJusquAuGenre(banc.getState, 'ecrasementSaut', des()).participants?.map((r) => r.id)).toEqual(['p']);
    jouer(des());
    expect(faitsDe(dit()).flatMap((f) => (f.genre === 'chute' ? [f.cible] : []))).toEqual(['q']);
  });

  it.each(['oui', 'non'])('au raté, le héros se voit offrir un Point de Destin : %s', (choix) => {
    const h = lancer(80, { allie: true });
    monterABord(h);
    critiquer();
    jouer(des({ ratent: [h.id], de: 7 }), (e) => (e.kind === 'ecrasementDestin' ? choix : undefined));
    const apres = lu(h.id);
    const perche = choix === 'oui';
    expect([apres.fate, apres.exitReason, perdues(apres) === 0]).toEqual(perche ? [1, 'perche', true] : [2, undefined, false]);
    expect(dit().map((e) => redigerLEntree(e)).filter((l) => l?.includes('à 7 mètres du sol'))).toHaveLength(perche ? 1 : 0);
  });
});

describe('ceux qu’il couvre (EER 014 l.111)', () => {
  it('d10+2 Blessures à qui est au sol sous l’épave, sans Endurance ni armure ; rien au-delà', () => {
    lancer(80);
    critiquer();
    jouer(des({ de: 9 }));
    expect(['dessous', 's', 'p'].map((id) => perdues(lu(id)))).toEqual([11, 0, 0]);
  });
});

describe('l’appareil ennemi', () => {
  it('quitte la bataille, son équipage s’y bat encore ; aucun n’est passé par-dessus bord', () => {
    lancer(80);
    for (const id of ['s', 'dessous', 'adversaire']) lu(id).dead = true;
    critiquer();
    jouer(des());
    checkBattleOver(banc.getState, banc.setState);
    expect([g().battle?.over ?? null, isOutOfAction(lu('ballon'), cat()), isOutOfAction(lu('p'), cat()), lu('p').exitReason, hasCondition(lu('ballon'), 'naufrage', cat())]).toEqual([null, true, false, undefined, false]);
  });

  it('un membre d’équipage hors du pont reste aussi au combat', () => {
    lancer(80);
    delete lu('q').station;
    lu('q').pos = { x: 9, y: 9 };
    critiquer();
    jouer(des());
    checkBattleOver(banc.getState, banc.setState);
    expect(['p', 'q'].map((id) => lu(id).exitReason)).toEqual([undefined, undefined]);
  });
});

describe('l’appareil du groupe', () => {
  const CALE = [{ uid: 'soute', cargoId: 'charbon', enc: 30, basePriceGold: 1 }];
  it('en bataille : le navire et sa cale sont perdus, le combat continue, sans naufrage', () => {
    const vessel: CampaignVessel = { uid: 'aero', vehicleId: 'ballon-de-guerre', jauges: {}, cargo: CALE };
    const vehicle = vehicleCombatant(entreeDe('vehicles', vessel.vehicleId, cat())!, vessel.uid, 'aerien')!;
    lierLaCoqueDeCampagne(vehicle, vessel);
    lancer(80, { allie: true, membre: { navireDeCampagne: true }, avant: () => banc.setState({ vessel, travelPlan: { vehicle, air: { windForce: 'calme', windDir: 'arriere', altitude: 80, minutesDeMarche: 0 } } } as never) });
    critiquer();
    jouer(des());
    checkBattleOver(banc.getState, banc.setState);
    expect([g().vessel, g().document, g().battle?.over ?? null, ecrase(g().travelPlan!.vehicle!)]).toEqual([null, null, null, true]);
    expect(faitsDe(dit())).toContainEqual(expect.objectContaining({ objet: expect.objectContaining({ id: 'charbon' }), valeur: -30 }));
  });
});
