/**
 * Les armes des Skavens, jouées telles que la donnée les livre : les profils des trois livres, leurs tableaux de ratés, les
 * nuages de gaz, la mitrailleuse et sa cartouchière, la foreuse. ZI 43 ; LRCC 21 ; LRC 008, 073
 */
import { poserLInventaire } from '../engine/items/pose';
import { poserLesBlessures } from '../engine/characteristics';
import { describe, expect, it } from 'vitest';
import { fixtureText } from '../i18n/fixtureText';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { findTrappingById } from '../data';
import { MINUTES_PER_DAY } from '../engine/clock';
import { hasTrait } from '../engine/traits/dispatch';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { porteeDeTir } from '../engine/items/munitions';
import { qualityArmourBypasses, reductionDArmure } from '../engine/qualities/dispatch';
import { montantDe, type Combatant, type ItemInstance, type Weapon } from '../engine/types';
import { aurasDuCombat } from './monde/auras';
import { garanti } from '../lib/garanti';
import { carteEcrite } from './worldMap';
import { avecLaPosition } from './compagnies';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { incomingAttackLines } from '../engine/ops/passifs';
import { composerLeJeu } from '../hote/catalogue';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { corruptionsDues } from './corruptionDue.testkit';
import { draineEtapes, jouerLaFrappe, type PoseDe } from './cascade.testkit';
import { combatReduit, heroDuDuel, reluDans } from './combatDeTest.testkit';
import { firedWeapon } from './combat/arme';
import { openAttackCascade } from './combat/attaque';
import { firedAttackBlock } from './combat/environnement';
import { stacks } from '../engine/pionsDEtat';

type Livre = 'zi' | 'lrcc' | 'lrc';
const jeu = (livre: Livre) => composerLeJeu({ regles: { 'profils-du-rat-cornu': livre } });

interface Tir { livre?: Livre; munition?: string; charge?: Partial<ItemInstance>; jet?: number; des?: PoseDe; distance?: number; prepare?: (monde: { H: Combatant[]; E: Combatant[] }) => void; sousTerre?: true }
/** Le premier héros tient l'arme `id` face à un ennemi, un camarade à deux cases derrière lui. */
function tireurArme(id: string, { livre = 'zi', munition, charge, distance = 8, prepare, sousTerre }: Tir = {}) {
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: jeu(livre) });
  const cat = banc.getState().catalogue;
  const duel = heroDuDuel();
  const { H, E } = combatReduit(banc, { ...testScene(), metresPerTile: 1 }, [duel, { ...structuredClone(duel), id: 'camarade', label: 'Camarade' }], 2);
  const arme = { ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'Arme skaven'), ...charge };
  const [tireur] = H;
  poserLInventaire(tireur, [arme, ...(munition ? [garanti(itemFromTrappingById(munition, idsDeTest, undefined, undefined, cat), munition, 'Munition')] : [])]);
  tireur.loadouts = [{ id: 'j', main: arme.uid }];
  tireur.activeLoadoutId = 'j';
  for (const c of [...H, ...E]) { poserLesBlessures(c, blessuresDeBase(60)); c.characteristics = { ...c.characteristics, endurance: 30, agilite: 5, esquive: 5 } as Combatant['characteristics']; }
  tireur.characteristics = { ...tireur.characteristics, 'capacite-de-tir': 60, 'capacite-de-combat': 60, force: 30 };
  tireur.skills = [...tireur.skills, { id: 'projectiles', spec: arme.subType, characteristic: 'capacite-de-tir', advances: 0 }];
  recomputeLoadout(tireur, cat);
  E[0].pos = { x: 10 + distance, y: 10 }; E[1].pos = { x: 10 + distance + 1, y: 10 }; H[1].pos = { x: 10, y: 13 };
  prepare?.({ H, E });
  if (sousTerre) banc.setState({
    worldMap: carteEcrite({ id: 'carte', label: 'Carte', routes: [], regions: [{ id: 'mine', label: 'Mine', milieux: ['souterrain'], provenanceDesMilieux: { maison: 'fixture' } }],
      places: [{ id: 'mine', label: 'Mine', pos: { x: 0, y: 0 }, scene: { id: 'test-fixture' }, region: { id: 'mine' } }] } as never),
    ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('mine') }),
  });
  const relu = (c: Combatant) => garanti(banc.getState().battle?.combatants.find((x) => x.id === c.id), c.id, 'Combattant');
  const tenue = () => garanti(relu(tireur).weapons.find((w) => w.uid === arme.uid), id, 'Arme tenue');
  return { banc, cat, tireur, camarade: H[1], cible: E[0], voisin: E[1], arme, relu, tenue };
}
const pertes = (c: Combatant) => c.wounds.max - c.wounds.current;
const etats = (c: Combatant) => c.conditions.map((e) => `${e.id}:${e.value}`).sort();
/** Le tireur frappe la cible, son d100 à `jet`, les dés suivants posés par `des`. */
function tirer(id: string, tir: Tir) {
  const monde = tireurArme(id, tir);
  const { banc, tireur, cible, arme } = monde;
  openAttackCascade(banc.getState, banc.setState, { attackerId: tireur.id, targetId: cible.id, location: null, weaponUid: arme.uid, result: null }, fixtureText('Attaque'), 'action/attaquer');
  jouerLaFrappe(banc.getState, garanti(tir.jet, id, 'Jet'));
  const vues = draineEtapes(banc.getState, 200, tir.des);
  return { ...monde, vues };
}

describe('Les profils des trois livres', () => {
  const profil = (id: string, livre: Livre) => {
    const t = garanti(entreeDe('trappings', id, jeu(livre)), id, 'Arme');
    return { portee: t.range, degats: t.damage, qualites: (t.qualities ?? []).map((x) => `${x.id}${'value' in x && x.value !== undefined ? ` ${x.value}` : ''}`).sort() };
  };
  it('le jezaïl et le pistolet changent avec le livre choisi', () => {
    expect(profil('jezail-a-malepierre', 'lrcc')).toEqual({ portee: 100, degats: { plusBF: false, flat: 12 }, qualites: ['dangereuse', 'malepierre', 'perforante', 'recharge 3'] });
    expect(profil('jezail-a-malepierre', 'lrc')).toEqual({ portee: 120, degats: { plusBF: false, flat: 11 }, qualites: ['dangereuse', 'empaleuse', 'malepierre', 'perforante', 'pointue', 'precise', 'recharge 4'] });
    expect(profil('pistolet-a-malepierre', 'lrc').degats).toEqual({ plusBF: false, flat: 8 });
  });
  it('la balle ordinaire ramène le jezaïl du Compagnon à 72 m et +5, la balle comptée ; celle en malepierre lui garde les siens (LRCC 21 l.185)', () => {
    const tiree = (munition: string) => {
      const { cat, tireur, cible, arme } = tireurArme('jezail-a-malepierre', { livre: 'lrcc', munition, charge: { loaded: true } });
      const w = firedWeapon(findTrappingById, null, tireur, cible, arme.uid, [tireur, cible], undefined, undefined, cat);
      return [porteeDeTir(findTrappingById, tireur, w, cat), w.damage];
    };
    expect(tiree('balle-et-poudre')).toEqual([72, { plusBF: false, flat: 6 }]);
    expect(tiree('poudre-et-balles-en-malepierre')).toEqual([110, { plusBF: false, flat: 12 }]);
  });
  it('une arme maleforgée perce comme une Perforante, et la Perforante maleforgée ignore deux PA de métal (LRCC 21 l.77)', () => {
    const cat = jeu('zi'), perce = (...ids: string[]) => {
      const w = { qualities: ids.map((id) => ({ id })) } as Pick<Weapon, 'qualities'> as Weapon;
      return [reductionDArmure(w, cat), qualityArmourBypasses(w, cat)];
    };
    expect([perce('maleforgee'), perce('perforante', 'maleforgee')]).toEqual([[1, ['nonMetal']], [2, ['nonMetal', 'nonMetal']]]);
  });
  it('la lame suintante pose deux États Empoisonné par DR à qui elle blesse, rien à qui le poison ne fait rien (LRCC 21 l.81)', () => {
    const suintante = (prepare?: Tir['prepare']) => {
      const monde = tirer('epee', { jet: 1, distance: 1, prepare: (m) => { m.H[0].items![0].qualities = [{ id: 'suintante' }]; prepare?.(m); recomputeLoadout(m.H[0], jeu('zi')); } });
      return etats(monde.relu(monde.cible)).filter((x) => x.startsWith('empoisonne'));
    };
    expect(suintante()).toEqual([expect.stringMatching(/^empoisonne:\d*[02468]$/)]);
    expect(suintante(({ E }) => { E[0].traits = [{ id: 'immunite', arg: 'poison' }] as never; })).toEqual([]);
  });
  it('le mortier ne tire pas à moins de 20 m (LRCC 21 l.255)', () => {
    const refus = (distance: number) => {
      const { banc, tireur, cible, arme } = tireurArme('mortier-a-globes-de-vent-toxique', { munition: 'globe-de-mortier', charge: { loaded: true }, distance });
      return firedAttackBlock(banc.getState, tireur, cible, arme.uid)?.motif;
    };
    expect([refus(12), refus(24)]).toEqual(['tirTropProche', undefined]);
  });
});

/** Pose `rate` au dé de la table des ratés, puis `apres` dans l'ordre aux dés nus qui la suivent, le dernier à tous les autres. */
function RATE(rate: number, ...apres: number[]): PoseDe {
  let tiree = false;
  return (e) => {
    if (e.kind !== 'jetDeMaladresse' || tiree) return e.de || e.table ? (apres.length > 1 ? apres.shift() : apres[0]) : undefined;
    tiree = true;
    return rate;
  };
}
const LACHE = { endurance: 1 };
/** Tout ce qui entoure le tireur échoue ses Tests d'Endurance. */
const poumonsFragiles: Tir['prepare'] = ({ H, E }) => { for (const c of [...H, ...E]) c.characteristics = { ...c.characteristics, ...LACHE }; };

const malVise: Tir['prepare'] = ({ H }) => { H[0].characteristics = { ...H[0].characteristics, 'capacite-de-tir': 10 }; };

describe('Les tableaux de ratés', () => {
  const JEZAIL = { livre: 'lrcc', munition: 'balle-et-poudre', charge: { loaded: true }, prepare: malVise } as const satisfies Tir;
  const FLAMME = { livre: 'lrcc', munition: 'cuve-de-combustible-a-maleflamme', charge: { loaded: true } } as const;
  it('jezaïl du Compagnon : sur 1 il explose et se détruit dans les mains de son tireur (LRCC 21 l.189)', () => {
    const { relu, tireur, camarade, cible, arme } = tirer('jezail-a-malepierre', { ...JEZAIL, jet: 99, des: RATE(1) });
    expect([pertes(relu(tireur)), pertes(relu(camarade)), pertes(relu(cible))]).toEqual([12, 0, 0]);
    expect(relu(tireur).items?.find((i) => i.uid === arme.uid)?.destroyed).toBe(true);
  });
  it('jezaïl du Compagnon : au-delà, le Tableau des Oups ! se tire (LRCC 21 l.189)', () => {
    const { vues, relu, tireur, arme } = tirer('jezail-a-malepierre', { ...JEZAIL, jet: 99, des: RATE(2) });
    expect(vues.filter((v) => v.kind === 'jetDeMaladresse')).toHaveLength(2);
    expect(relu(tireur).items?.find((i) => i.uid === arme.uid)?.destroyed).toBeUndefined();
  });
  it('lance-maleflamme : il explose et souffle à 5 m, l’armure comptée, ou sa fuite embrase à 3 m et moins à 6 m (LRCC 21 l.201-202)', () => {
    const explose = tirer('lance-maleflamme', { ...FLAMME, jet: 99, des: RATE(1, 9) });
    expect([explose.tireur, explose.camarade, explose.cible].map((c) => pertes(explose.relu(c)))).toEqual([11, 9, 0]);
    const fuit = tirer('lance-maleflamme', { ...FLAMME, jet: 99, des: RATE(5), prepare: ({ H }) => { H[1].pos = { x: 10, y: 15 }; } });
    expect([fuit.tireur, fuit.camarade, fuit.cible].map((c) => etats(fuit.relu(c)).filter((x) => x.startsWith('en-flammes')))).toEqual([['en-flammes:2'], ['en-flammes:1'], []]);
  });
  it('lance-maleflamme : sur 10 il ne part pas et reste chargé (LRCC 21 l.203)', () => {
    const { relu, tireur, arme } = tirer('lance-maleflamme', { ...FLAMME, jet: 99, des: RATE(10) });
    expect(relu(tireur).items?.find((i) => i.uid === arme.uid)?.loaded).toBe(true);
  });
  it('globe de vent toxique : manqué, il reste entier, tombe à côté, ou se brise aux pieds du lanceur (LRCC 21 l.173-175)', () => {
    const lance = (rate: number) => {
      const { banc, relu, tireur, arme } = tirer('globe-de-vent-toxique', { jet: 88, des: RATE(rate, 5), prepare: poumonsFragiles });
      const { battle, objetsAuSol } = banc.getState();
      return { nuages: battle?.zones?.length, blesse: pertes(relu(tireur)), auSol: Object.values(objetsAuSol ?? {}).flat().some((i) => i.trappingId === 'globe-de-vent-toxique'), enMain: relu(tireur).items?.some((i) => i.uid === arme.uid) };
    };
    expect([lance(1), lance(5), lance(10)]).toEqual([
      { nuages: 0, blesse: 0, auSol: true, enMain: false }, { nuages: 1, blesse: 0, auSol: false, enMain: false }, { nuages: 1, blesse: 4, auSol: false, enMain: false },
    ]);
  });
  it('fusée-funeste : le pétard mouillé touche à +6 sans Explosion, la fusée déviée éclate à dix mètres, l’autre au tireur (LRCC 21 l.137-139)', () => {
    const tire = (rate: number, ...apres: number[]) => {
      const m = tirer('fusee-funeste', { munition: 'fusee-funeste-munition', charge: { loaded: true }, distance: 9, prepare: malVise, jet: 99, des: RATE(rate, ...apres) });
      return [m.tireur, m.camarade, m.cible, m.voisin].map((c) => pertes(m.relu(c)));
    };
    expect([tire(20), tire(60, 1, 10), tire(95, 9)]).toEqual([[0, 0, 12, 0], [0, 0, 0, 0], [11, 9, 0, 0]]);
  });
  it('foreuse : détraquée elle est hors d’usage ; en surchauffe elle porte 4 Dégâts de plus, puis explose au deuxième Round d’emploi, tenue à distance ou en mêlée (LRC 073 l.50-52)', () => {
    const detraquee = tirer('foreuse-a-malepierre', { jet: 99, distance: 1, des: RATE(4) });
    expect(detraquee.relu(detraquee.tireur).items?.find((i) => i.uid === detraquee.arme.uid)?.destroyed).toBe(true);
    const chauffe = (livre: Livre, attaques: readonly number[], jet = 11, des?: PoseDe) => {
    const { banc, relu, tireur, cible, arme } = tirer('foreuse-a-malepierre', { livre, jet: 99, distance: 1, des: RATE(7) });
    const objet = () => garanti(relu(tireur).items?.find((i) => i.uid === arme.uid), 'foreuse', 'Arme');
    const reste = [objet().surchauffe?.emplois];
    const pertesVues: number[] = [];
    for (const rounds of attaques) {
      const battle = garanti(banc.getState().battle, 'combat', 'Combat');
      banc.setState({ battle: { ...battle, round: battle.round + rounds } });
      openAttackCascade(banc.getState, banc.setState, { attackerId: tireur.id, targetId: cible.id, location: null, weaponUid: arme.uid, result: null }, fixtureText('Attaque'), 'action/attaquer');
      jouerLaFrappe(banc.getState, jet);
      draineEtapes(banc.getState, 200, des);
      reste.push(objet().surchauffe?.emplois); pertesVues.push(pertes(relu(tireur)));
    }
    return [reste, pertesVues, objet().destroyed];
    };
    for (const livre of ['zi', 'lrc'] as const) expect([livre, chauffe(livre, [0, 1, 0, 1])]).toEqual([livre, [[2, 2, 1, 1, undefined], [0, 0, 0, 10], true]]);
    expect(chauffe('zi', [1], 99, RATE(1))).toEqual([[2, 1], [0], undefined]);
    expect(chauffe('zi', [1], 99, RATE(9))).toEqual([[2, undefined], [18], true]);
  });
  it('foreuse : le tunnel ne s’effondre que sous terre, et n’ensevelit que qui la tient (LRC 073 l.49)', () => {
    const effondre = (sousTerre?: true) => {
      const { relu, tireur, camarade, cible } = tirer('foreuse-a-malepierre', { jet: 99, distance: 1, des: RATE(1, 10), sousTerre, prepare: ({ H, E }) => { H[1].pos = { x: 10, y: 11 }; E[0].characteristics = { ...E[0].characteristics, ...LACHE }; } });
      return [tireur, camarade, cible].map((c) => [pertes(relu(c)) > 0, etats(relu(c)).filter((x) => x.startsWith('empetre'))]);
    };
    expect([effondre(), effondre(true)]).toEqual([[[false, []], [false, []], [false, []]], [[true, ['empetre:10']], [true, []], [true, []]]]);
  });
});

describe('Ce qui touche', () => {
  it('globe et sphère : le nuage se nomme, frappe dès qu’il se pose, puis à chaque Round (LRCC 21 l.179)', () => {
    const { banc, relu, cible } = tirer('globe-de-vent-toxique', { jet: 5, des: RATE(0, 9), prepare: poumonsFragiles });
    const nuage = () => banc.getState().battle?.zones?.map((z) => [z.label, z.duration]);
    expect([nuage(), pertes(relu(cible))]).toEqual([[['Globe de vent toxique', { scale: 'rounds', left: 8 }]], 4]);
    const disperse = tirer('globe-de-vent-toxique', { jet: 5, des: RATE(0, 1), prepare: poumonsFragiles });
    expect([disperse.banc.getState().battle?.zones?.length ?? 0, pertes(disperse.relu(disperse.cible))]).toEqual([0, 0]);
  });
  it('mitrailleuse du Compagnon : le premier tir jette les coups de la cartouchière, dépensée au dernier (LRCC 21 l.288)', () => {
    const tire = (coups: number) => {
      const { vues, relu, tireur, arme } = tirer('canon-ratling', { livre: 'lrcc', munition: 'cartouchiere-de-mitrailleuse-ratling', charge: { loaded: true, chambered: 10 }, jet: 5, des: (e) => (e.kind === 'tirsDuChargeur' ? coups : undefined) });
      const objets = garanti(relu(tireur).items, 'items', 'Possessions');
      return [vues.some((v) => v.kind === 'tirsDuChargeur'), objets.find((i) => i.uid === arme.uid)?.chambered, objets.find((i) => i.trappingId === 'cartouchiere-de-mitrailleuse-ratling')?.qty];
    };
    expect([tire(4), tire(1)]).toEqual([[true, 3, 4], [true, undefined, 3]]);
  });
  it('lame de corruption : la blessure qui empoisonne en coûte trois de plus, que rien ne réduit (LRCC 21 l.63)', () => {
    const perd = (resiste: boolean) => {
      const { relu, cible } = tirer('lame-de-corruption', { jet: 5, distance: 1, prepare: ({ E }) => { if (resiste) E[0].skills = [...E[0].skills, { id: 'resistance', characteristic: 'endurance', advances: 90 }]; } });
      return [pertes(relu(cible)), etats(relu(cible))];
    };
    expect([perd(false), perd(true)]).toEqual([[11, ['empoisonne:1']], [8, []]]);
  });
  it('une arme faite de malepierre expose qui la transporte chaque jour, rangée ou non (LRCC 21 l.9)', () => {
    const expose = (livre: Livre, ...ids: string[]) => {
      const catalogue = jeu(livre);
      const items = ids.map((id) => garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue), id, 'Arme'));
      const banc = ouvrirLeBanc({ catalogue, etat: { party: [{ ...heroDuDuel(), items, loadouts: [], weapons: [] }] } });
      banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
      return corruptionsDues(banc.getState()).map((p) => p.niveau);
    };
    expect([expose('zi', 'malelame-a-une-main'), expose('zi', 'pistolet-a-malepierre'), expose('lrcc', 'pistolet-a-malepierre', 'malelame-a-une-main'), expose('lrcc', 'epee')]).toEqual([['mineure'], [], ['mineure'], []]);
  });
  it('lame de corruption : une blessure empoisonne, le manieur qui n’est pas skaven risque son Endurance (LRCC 21 l.65)', () => {
    const frappe = (groups?: Combatant['groups']) => {
      const { relu, cible, tireur } = tirer('lame-de-corruption', { jet: 5, distance: 1, des: (e) => (e.target != null || e.participants ? 99 : 5), prepare: ({ H, E }) => { E[0].characteristics = { ...E[0].characteristics, ...LACHE }; if (groups) H[0].groups = groups; } });
      return [etats(relu(cible)), relu(tireur).characteristics.endurance];
    };
    expect([frappe(), frappe(['skaven'])]).toEqual([[['empoisonne:1'], 25], [['empoisonne:1'], 30]]);
  });
  it('filet de coureur d’égouts : deux fois l’État Empêtré (LRCC 21 l.145)', () => {
    const { relu, cible } = tirer('filet-eshin', { jet: 5, distance: 3 });
    expect(etats(relu(cible))).toEqual(['empetre:2']);
  });
  it('pavois : les tirs visant son porteur et son voisin perdent 20, pas celui qui s’en éloigne ni les coups (LRCC 21 l.113)', () => {
    const { banc, cat, relu, tireur, camarade } = tireurArme('pavois-skaven', { prepare: ({ H }) => { H[1].pos = { x: 10, y: 11 }; } });
    const malus = (c: Combatant, mode: 'melee' | 'distance', loin = false) => {
      const { battle, scene } = banc.getState();
      const presents = garanti(battle, 'combat', 'Combat').combatants.map((x) => (loin && x.id === c.id ? { ...x, pos: { x: 10, y: 15 } } : x));
      return incomingAttackLines({ ...relu(c), passifsProjetes: aurasDuCombat(scene, presents, [], [], cat).get(c.id) }, mode, {}, cat).reduce((n, l) => n + montantDe(l), 0);
    };
    expect([malus(tireur, 'distance'), malus(camarade, 'distance'), malus(camarade, 'distance', true), malus(tireur, 'melee')]).toEqual([-20, -20, 0, 0]);
  });
  it('la ferraille, au Défaut Infecté, n’expose qu’un adversaire vivant (LDB 85 l.187 ; AA 64 l.19)', () => {
    const exposes = (traits: Combatant['traits']) => {
      const { relu, cible } = tirer('tromblon', { munition: 'ferraille-et-poudre', jet: 11, distance: 4, prepare: ({ E }) => { E[0].traits = traits; } });
      return [pertes(relu(cible)) > 0, JSON.stringify(relu(cible)).includes('blessure-purulente')];
    };
    expect([exposes([]), exposes([{ id: 'mort-vivant' }])]).toEqual([[true, true], [true, false]]);
  });
});

describe('Le breuvage skaven (LRCC 21 l.308-321)', () => {
  /** Ce que boit un héros humain, le tableau à `jet` : ses États, sa Haine, son Trait Frénésie, et s'il enrage. */
  const boire = (jet: number) => {
    const banc = ouvrirLeBanc({ cadence: 'manuel', catalogue: jeu('lrcc') }), g = banc.getState, cat = g().catalogue;
    const { H } = combatReduit(banc, testScene(), [{ ...heroDuDuel(), items: [{ ...garanti(itemFromTrappingById('breuvage-skaven', idsDeTest, undefined, undefined, cat), 'breuvage-skaven', 'Breuvage'), uid: 'breuvage' }] }], 1);
    lesDesA(5, jet, () => { expect(g().utiliserLObjet('breuvage')).not.toBe(false); draineEtapes(g); });
    const lui = reluDans(g, H[0]), psy = (id: string) => !!lui.psychTraits?.some(({ type }) => type === id);
    return { empoisonne: stacks(lui, 'empoisonne', cat), haine: psy('haine'), frenesie: hasTrait(lui.traits, 'frenesie', cat), enrage: !!lui.activeEffects?.some((e) => e.effectId === 'enrage') };
  };

  it.each([
    [1, { empoisonne: 2, haine: false, frenesie: false, enrage: false }], [29, { empoisonne: 2, haine: false, frenesie: false, enrage: false }],
    [30, { empoisonne: 0, haine: true, frenesie: false, enrage: false }], [60, { empoisonne: 0, haine: false, frenesie: true, enrage: false }],
    [90, { empoisonne: 0, haine: false, frenesie: false, enrage: true }],
  ])('sur %i au tableau', (jet, attendu) => expect(boire(jet)).toEqual(attendu));
});
