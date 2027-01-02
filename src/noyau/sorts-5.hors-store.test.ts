/**
 * LES SORTS DU LIVRE DE BASE, joués au cœur 4 et au cœur 5 : chacun fait ce que son livre annonce. LDB 47 à LDB 50 ; VDM 28-33 ;
 * CRB 071 ; CRB 073
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { commitPlacedZone } from './combat/lancement';
import { castTargetBlock } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { barrieresContre } from './monde/combatGeometry';
import { type Scene } from './monde/scene';
import { discTiles } from './monde/zones';
import { fireTriggers } from './declenchement';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { raisonVerrouDe } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { incanter, valider } from './optionsDeSurincantation.testkit';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { dissipateSpell } from '../engine/dispel';
import { peutGagnerLElan } from '../engine/elan';
import { apercoit } from '../engine/perception';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { campOf } from '../engine/relations';
import { applyOps } from '../engine/ops';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { texteAuJournal } from '../hote/journal';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

type Coeur = '4e' | '5e';
const COEURS: Coeur[] = ['4e', '5e'];
const FM = 40;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40 }, ...plus,
} as Partial<Combatant>);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, plus);
const objet = (id: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id });
const TRAIT = (...ids: string[]) => ({ traits: ids.map((id) => ({ id })) }) as Partial<Combatant>;
const TALENT = (talentId: string, spec?: string) => ({ talents: [{ id: talentId, ...(spec ? { spec } : {}), times: 1 }] }) as never as Partial<Combatant>;

function ouvrir(coeur: Coeur, tous: Combatant[], scene: Partial<Scene> = {}, enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  for (const c of tous) if (c.items?.length) recomputeLoadout(c, catalogue);
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
interface Lancer { sur?: string[]; choix?: string[]; centre?: { x: number; y: number }; rayon?: number; dr?: number; objet?: string; de?: number }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes, chaque Test au dé `de`. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix = [], centre, rayon = 2, dr = 0, objet: uid, de }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix[0] } as never, auteur, cat(b))!;
  const cibles = sur.map((x) => lu(b, x));
  const missile = !!spell.missile;
  applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, missile ? evaluateMissile(auteur, cibles[0], spell, jet(dr), undefined, undefined, cat(b)) : jet(dr), missile, undefined, {
    ...(uid ? { objetsVises: { [cibles[0].id]: uid } } : {}),
    ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}),
  });
  drainer(b, choix, de);
}
const drainer = (b: Banc, choix: string[] = [], de?: number): void => {
  draineCascade(b.getState, 200, (e) => (de !== undefined && e.target != null ? de : undefined), (e) => choix.find((k) => e.options?.some((o) => o.key === k)));
};
const refus = (b: Banc, id: string, sur: string) => castTargetBlock(b.getState, lu(b, 'mage'), effectiveSpellOf({ spellId: id } as never, lu(b, 'mage'), cat(b)) as never, lu(b, sur))?.refus.motif;
const dites = (b: Banc): string => {
  const s = b.getState();
  return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []).join('\n');
};
const finDuRound = (b: Banc, de?: number): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  drainer(b, [], de);
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
const dissiper = (b: Banc, id: string, de?: number): void => {
  for (const { porteur, echus } of dissipateSpell(b.getState().battle!.combatants, id, 'mage', [], cat(b))) jouerLesFinsDEffet(b.getState, b.setState, porteur, echus, true);
  drainer(b, [], de);
};
const etats = (b: Banc, id: string) => lu(b, id).conditions.map((c) => `${c.id}:${stacks(lu(b, id), c.id, cat(b))}`);
const regard = (b: Banc, caps: object): void => b.setState((s) => ({ facing: { ...s.facing, ...caps } as never }));
const MALADE = { diseases: [{ id: 'septicemie-de-test', label: 'Infection du sang', symptoms: [] }] } as never as Partial<Combatant>;
const FOCALISATEUR = (fm: number) => mage({ characteristics: { 'force-mentale': fm, intelligence: 40, endurance: 30, initiative: 40 }, skills: [{ id: 'focalisation', characteristic: 'force-mentale', advances: 5 }] } as never);
const ferme = (b: Banc, id: string, case_ = '10,5'): boolean => !!barrieresContre(b.getState().scene!, b.getState().battle!, lu(b, id), cat(b)).blocked?.has(case_);
const perdues = (b: Banc, id: string): number => 60 - lu(b, id).wounds.current;
/** `id` marche jusqu'à la case `vers`, ses Tests au dé `de`. */
function marcher(b: Banc, id: string, vers: { x: number; y: number }, de: number): void {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.indexOf(id) } }));
  donnerUnTourNeuf(b, id);
  for (let i = 0; i < 2; i++) b.getState().cliquerLaCase(vers);
  drainer(b, [], de);
}

describe('la Lumière', () => {
  it('Filet d’Amyntok retient l’État Sonné le Bonus d’Intelligence de la cible, jamais une bête', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8, { characteristics: { intelligence: 20 } } as never), pion('ours', 'ennemis', 9, TRAIT('bestial'))]);
    for (const x of ['e', 'ours']) lancer(b, 'filet-d-amyntok', { sur: [x] });
    const tenu = () => raisonVerrouDe(lu(b, 'e'), 'sonne', cat(b))?.motif;
    expect([tenu(), etats(b, 'ours').some((x) => x.startsWith('sonne'))]).toEqual(['etatVerrouille', false]);
    finDuRound(b);
    expect(tenu()).toBe('etatVerrouille');
    finDuRound(b);
    expect([tenu(), lu(b, 'e').activeEffects?.some((x) => x.etatRetenu)]).toEqual([undefined, false]);
  });

  it.each(COEURS)('Lumière aveuglante n’éblouit que qui regarde le lanceur (%s)', (c) => {
    const b = ouvrir(c, [mage({ skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 45 }], spells: ['lumiere-aveuglante'] } as never), pion('face', 'ennemis', 6), pion('dos', 'ennemis', 4), pion('hysh', 'ennemis', 7, TALENT('magie-des-arcanes', 'lumiere'))]);
    regard(b, { face: 'O', dos: 'O', hysh: 'O' });
    incanter({ banc: b, qui: (id) => lu(b, id) }, 'lumiere-aveuglante', 'face', undefined, 13, 'mage');
    valider(b);
    drainer(b, [], 99);
    expect(['face', 'dos', 'hysh'].map((x) => etats(b, x).some((e) => e.startsWith('aveugle')))).toEqual([true, false, false]);
  });

  it.each(COEURS)('Lumière de guérison n’efface que la Corruption gagnée depuis une heure (%s)', (c) => {
    const reste = (derniereCorruption?: number) => {
      const b = ouvrir(c, [mage(), pion('a', 'groupe', 6, { corruption: 3, derniereCorruption } as never)]);
      lancer(b, 'lumiere-de-guerison', { sur: ['a'], de: 1 });
      return lu(b, 'a').corruption;
    };
    expect([reste(700), reste(600), reste()]).toEqual([2, 3, 3]);
  });
});

describe('le Métal', () => {
  it('Transmutation de Chamon et Crâne hurlant ajoutent le Bonus de Force Mentale à leurs Dégâts', () => {
    const subies = (id: string) => { const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7)]); lancer(b, id, { sur: ['e'], dr: 2, de: 1 }); return perdues(b, 'e'); };
    expect([subies('transmutation-de-chamon'), subies('crane-hurlant')]).toEqual([4 + 4 + 2, 4 + 4 + 2 - 3]);
  });

  it('Creuset de Chamon fond l’objet tenu, dont le métal tombe au sol ; Crâne hurlant brise ceux qu’il blesse', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7, { items: [{ ...objet('dague'), equipped: true }, { ...objet('heaume'), equipped: true }] })]);
    lancer(b, 'creuset-de-chamon', { sur: ['e'], objet: 'dague' });
    expect([lu(b, 'e').items!.map((i) => i.uid), Object.values(b.getState().objetsAuSol).flat().map((i) => i.trappingId), perdues(b, 'e')]).toEqual([['heaume'], ['metal-fondu'], 0]);
    deDeCombat(99);
    lancer(b, 'crane-hurlant', { sur: ['e'], de: 99 });
    expect([perdues(b, 'e'), stacks(lu(b, 'e'), 'brise', cat(b))]).toEqual([5, 5]);
  });

  it.each(COEURS)('L’Or des fous fait paraître l’objet cinq fois son prix, et gâte l’arme (%s)', (c) => {
    const apres = (choix: string) => {
      const b = ouvrir(c, [mage({ items: [objet('dague')] })]);
      lancer(b, 'l-or-des-fous', { objet: 'dague', choix: [choix] });
      const [d] = lu(b, 'mage').items!;
      return [d.prixFeint?.facteur, d.qualities?.map((q) => q.id) ?? []];
    };
    expect([apres('arme'), apres('armure'), apres('autre')]).toEqual([[5, ['peu-fiable']], [5, ['volumineux']], [5, []]]);
  });

  it.each([['4e', undefined], ['5e', true]] as const)('Métal changeant tord l’objet, d’un Test de Force en 4e, ou le modifie (%s)', (c, sansTest) => {
    const apres = (choix: string, de: number) => {
      const b = ouvrir(c, [mage({ items: [objet('dague')] })]);
      lancer(b, 'metal-changeant', { objet: 'dague', choix: [choix], de });
      const [d] = lu(b, 'mage').items!;
      return [d.destroyed, d.qualities?.length ?? 0];
    };
    expect([apres('tordre', 1), apres('tordre', 99), apres('modifier', 1), apres('modifier', 99)]).toEqual([[true, 0], [sansTest, 0], [undefined, 1], [undefined, 0]]);
  });
});

describe('la Mort', () => {
  it.each([['4e', 0, 2, true], ['4e', 0, 1, false], ['4e', 1, 2, false], ['5e', 0, 0, true], ['5e', 1, 2, false]] as const)('Mort rapide (%s) : à %i Blessure et %i Blessures Critiques, la cible touchée meurt : %s (LDB 48 l.544 ; CRB 071 l.135)', (c, current, criticalWounds, meurt) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 6, { wounds: { ...blessuresDeBase(12), current }, criticalWounds }), pion('loin', 'ennemis', 29)]);
    lancer(b, 'mort-rapide', { sur: ['e'] });
    expect(!!lu(b, 'e').dead).toBe(meurt);
  });
  it.each(COEURS)('Dernières paroles dit de quoi et quand le mort a péri (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('m', 'ennemis', 6, { dead: true, species: 'nain', deces: { genre: 'coup', a: 700 } } as never)]);
    expect(refus(b, 'dernieres-paroles', 'm')).toBeUndefined();
    lancer(b, 'dernieres-paroles', { sur: ['m'] });
    expect(dites(b)).toContain('La mort de m : Nain, cause : Coup mortel');
  });

  it('La faux de Shyish prive d’Avantage les seuls Morts-vivants Engagés avec le porteur', () => {
    const contre = { engagedWith: ['mage'] } as Partial<Combatant>;
    const b = ouvrir('4e', [mage({ engagedWith: ['z', 'v'] }), pion('z', 'ennemis', 6, { ...TRAIT('mort-vivant'), ...contre }), pion('loin', 'ennemis', 12, TRAIT('mort-vivant')), pion('v', 'ennemis', 4, contre)]);
    lancer(b, 'la-faux-de-shyish');
    b.setState((s) => ({ battle: { ...s.battle! } }));
    expect(['z', 'loin', 'v'].map((x) => peutGagnerLElan(lu(b, x), cat(b)))).toEqual([false, true, true]);
  });

  it('Sanctifier ferme le cercle aux Morts-vivants, dedans comme dehors ; Octogramme aux Démons de moins du double de Force Mentale', () => {
    const b = ouvrir('4e', [mage(), pion('z', 'ennemis', 15, TRAIT('mort-vivant')), pion('d', 'ennemis', 16, TRAIT('demoniaque')), pion('grand', 'ennemis', 17, { ...TRAIT('demoniaque'), characteristics: { 'force-mentale': 2 * FM } } as never), pion('v', 'ennemis', 18), pion('pris', 'ennemis', 10, TRAIT('mort-vivant'))]);
    const cercle = (id: string) => { b.setState((s) => ({ battle: { ...s.battle!, zones: [] } })); lancer(b, id, { centre: { x: 10, y: 5 } }); return ['z', 'd', 'grand', 'v'].map((x) => ferme(b, x)); };
    expect([cercle('sanctifier'), ferme(b, 'pris', '20,5')]).toEqual([[true, false, false, false], true]);
    expect(cercle('octogramme')).toEqual([false, true, false, false]);
  });
});

describe('l’Ombre', () => {
  const NOCTURNES = ['ethere', 'infravision', 'magique', 'insensible-a-la-douleur', 'furtif', 'foulee', 'peur', 'protection'];
  it.each([[1380, true], [720, false]])('Destrier d’Ombre porte ses Traits hors du soleil, et laisse choir son cavalier en se dissipant (minute %i)', (heure, nuit) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 20)], { ambiance: 'exterieur' } as never);
    b.setState({ gameTime: heure });
    lancer(b, 'destrier-d-ombre');
    const destrier = () => b.getState().battle!.combatants.find((c) => c.summon)!;
    const nocturnes = () => ['ethere', 'peur', 'protection'].every((id) => destrier().traits!.some((x) => x.id === id));
    expect([destrier().creatureId, campOf(destrier()), nocturnes()]).toEqual(['cheval-de-monte', 'groupe', nuit]);
    if (nuit) expect(NOCTURNES.filter((id) => !destrier().traits!.some((x) => x.id === id))).toEqual([]);
    b.setState({ gameTime: nuit ? 720 + 1440 : 1380 });
    expect(nocturnes()).toBe(!nuit);
    lu(b, 'mage').mountId = destrier().id;
    destrier().riderId = 'mage';
    dissiper(b, 'destrier-d-ombre');
    expect([perdues(b, 'mage') > 0, lu(b, 'mage').mountId, etats(b, 'mage')]).toEqual([true, undefined, ['a-terre:1']]);
  });

  it.each(COEURS)('Illusion barre qui n’a pas la Seconde vue, puis se déplace d’un Test de Focalisation (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 15), pion('v', 'ennemis', 16, TALENT('seconde-vue')), pion('ami', 'groupe', 4)]);
    lancer(b, 'illusion', { centre: { x: 10, y: 8 }, rayon: 1 });
    expect([b.getState().battle!.zones!.some((z) => z.blocksLoS), ...['e', 'v', 'ami'].map((x) => ferme(b, x, '10,8'))]).toEqual([true, true, false, false]);
    donnerUnTourNeuf(b, 'mage');
    b.getState().jouerLeGesteOffert('mage', 'spells/illusion');
    drainer(b, [], 1);
    commitPlacedZone(b.getState, b.setState, { x: 10, y: 3 });
    expect(['10,8', '10,3'].map((x) => ferme(b, 'e', x))).toEqual([false, true]);
  });

  it.each(COEURS)('Jumeau maléfique trompe qui le vise ; la seule Seconde vue le perce (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 8), pion('v', 'ennemis', 9, TALENT('seconde-vue'))]);
    lancer(b, 'jumeau-malefique');
    const visent = () => ['e', 'v'].map((x) => apercoit(lu(b, x), lu(b, 'mage'), cat(b), 'adversaire'));
    expect(visent()).toEqual([false, false]);
    deDeCombat(1);
    for (const x of ['v', 'e']) ouvrirLeTourSuivant(b, 'mage', x);
    expect(visent()).toEqual([false, true]);
  });

  it.each(COEURS.flatMap((c) => (['onAttackResolved', 'onBruit'] as const).map((geste) => [c, geste] as const)))('Linceul d’Invisibilité cache sa cible (%s), jusqu’à ce qu’elle attaque ou fasse du bruit : %s', (c, geste) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 6), pion('v', 'ennemis', 9, TALENT('seconde-vue'))]);
    lancer(b, 'linceul-d-invisibilite');
    const voient = () => ['e', 'v'].map((x) => apercoit(lu(b, x), lu(b, 'mage'), cat(b)));
    expect(voient()).toEqual([false, false]);
    fireTriggers(b.getState, lu(b, 'mage'), geste, { set: b.setState, victim: lu(b, 'e') } as never);
    drainer(b);
    expect(voient()).toEqual([true, true]);
  });

  it('Miasme mystifiant fait choir qui s’y déplace, et sonne à sa dissipation', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 8, { movement: 4 }), pion('e', 'ennemis', 25)]);
    lancer(b, 'miasme-mystifiant', { sur: ['a'] });
    marcher(b, 'a', { x: 9, y: 5 }, 99);
    expect(etats(b, 'a')).toEqual(['aveugle:1', 'assourdi:1', 'extenue:1', 'a-terre:1']);
    dissiper(b, 'miasme-mystifiant', 99);
    expect(etats(b, 'a')).toContain('sonne:1');
  });
});

describe('la Vie', () => {
  const DOMESTIQUE = { ...MALADE, groups: ['animaux-domestiques'] } as Partial<Combatant>;
  it.each(COEURS)('Don de Vie guérit l’animal domestique, et lui seul ; Dégradation le tue en quelques jours (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('boeuf', 'groupe', 6, DOMESTIQUE), pion('a', 'groupe', 7, MALADE)], {}, false);
    for (const x of ['boeuf', 'a']) lancer(b, 'don-de-vie', { sur: [x], choix: ['animal'] });
    expect(['boeuf', 'a'].map((x) => lu(b, x).diseases?.length ?? 0)).toEqual([0, 1]);
    for (const x of ['boeuf', 'a']) lancer(b, 'degradation', { sur: [x], choix: ['animal'], dr: 3 });
    const morts = () => ['boeuf', 'a'].map((x) => !!lu(b, x).dead);
    b.getState().avancerLHorloge(((c === '4e' ? 7 : 21) * 24 - 1) * 60);
    expect(morts()).toEqual([false, false]);
    b.getState().avancerLHorloge(2 * 60);
    expect(morts()).toEqual([true, false]);
  });

  it('Sang de la terre se lance de la terre nue, et soigne tous ceux qui la touchent', () => {
    const [vide, BLESSE] = [emptyScene('scene-test', 30, 11), { wounds: { ...blessuresDeBase(60), current: 10 } } as Partial<Combatant>];
    const sur = (sol: string) => {
      const b = ouvrir('4e', [mage(BLESSE), pion('e', 'ennemis', 7, BLESSE)], { layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map(() => sol) }] } as never);
      const ouvert = refus(b, 'sang-de-la-terre', 'mage');
      lancer(b, 'sang-de-la-terre', { centre: { x: 5, y: 5 }, rayon: 3 });
      finDuRound(b);
      return [ouvert, ...['mage', 'e'].map((x) => lu(b, x).wounds.current)];
    };
    expect([sur('herbe'), sur('pave')]).toEqual([[undefined, 14, 14], ['conditionDeLancement', 10, 10]]);
  });
  it.each([['4e', 'conditionDeLancement'], ['5e', undefined]] as const)('Sang de la terre, À Terre, au cœur %s : %s (LDB 48 l.782 ; CRB 071 l.313)', (coeur, motif) => {
    const depuis = (conditions: object[]) => refus(ouvrir(coeur, [mage({ conditions } as never), pion('e', 'ennemis', 20)], { layers: emptyScene('s', 30, 11).layers.map((l) => ({ ...l, tiles: l.tiles.map(() => 'herbe') })) } as never), 'sang-de-la-terre', 'mage');
    expect([depuis([]), depuis([{ id: 'a-terre', value: 1 }])]).toEqual([undefined, motif]);
  });
});

describe('la Magie de village et la Sorcellerie', () => {
  it('Bonne volonté aide les Tests de Sociabilité dans la zone, et y éteint Animosité et Haine', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6), pion('loin', 'ennemis', 20)]);
    lancer(b, 'bonne-volonte', { centre: { x: 5, y: 5 } });
    const recus = (id: string) => (lu(b, id).passifsProjetes ?? []).flatMap(({ op }) => (op.op === 'tantQue' ? op.passive : [op]));
    expect(recus('e')).toEqual([{ op: 'testMod', amount: 10, characteristic: 'sociabilite' }, { op: 'immunitePsy', psychTypes: ['animosite', 'haine'] }]);
    expect(recus('loin')).toEqual([]);
  });

  it('Séparer les branches montre l’invisible au lanceur', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8)]);
    applyOps(lu(b, 'e'), [{ op: 'inapercu', forme: 'invisible' }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b), label: 'cache', defaultDurationRounds: 9 });
    const voit = () => apercoit(lu(b, 'mage'), lu(b, 'e'), cat(b));
    expect(voit()).toBe(false);
    lancer(b, 'separer-les-branches');
    expect(voit()).toBe(true);
  });

  it('Horreur obsédante épuise qui entre, brise qui rate son Calme tant qu’il y reste, jamais un Sorcier', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 13, { movement: 4 }), pion('s', 'groupe', 13, { movement: 4, pos: { x: 13, y: 8 }, ...TALENT('magie-des-arcanes', 'sorcellerie') }), pion('e', 'ennemis', 25)]);
    lancer(b, 'horreur-obsedante', { centre: { x: 10, y: 5 }, rayon: 1 });
    marcher(b, 'a', { x: 11, y: 5 }, 99);
    marcher(b, 's', { x: 11, y: 6 }, 99);
    expect(['a', 's'].map((x) => etats(b, x))).toEqual([['extenue:2', 'brise:1'], []]);
    lu(b, 'a').pos = { x: 16, y: 5 };
    b.setState((s) => ({ battle: { ...s.battle! } }));
    expect(etats(b, 'a')).toEqual(['extenue:2']); // LDB 16 l.58
  });

  it('Malédiction de douleur paralysante frappe une nouvelle Localisation d’un Test de Focalisation, le temps du Sort', () => {
    const b = ouvrir('4e', [FOCALISATEUR(FM), pion('e', 'ennemis', 8)]);
    lancer(b, 'malediction-de-douleur-paralysante', { sur: ['e'], choix: ['corps'] });
    expect(etats(b, 'e').filter((x) => x.startsWith('sonne'))).toEqual([]);
    deDeCombat(1);
    donnerUnTourNeuf(b, 'mage');
    b.getState().jouerLeGesteOffert('mage', 'spells/malediction-de-douleur-paralysante', 'e');
    drainer(b, ['tete'], 1);
    expect(etats(b, 'e')).toContain('sonne:1');
    for (let i = 0; i < 5; i++) finDuRound(b);
    expect(lu(b, 'mage').activeEffects ?? []).toEqual([]);
  });

  it('Mauvais œil exige le regard de la cible, et l’épuise d’un État par 2 DR d’écart', () => {
    const joue = (dr: number) => {
      const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8, { characteristics: { 'force-mentale': 40 } } as never), pion('dos', 'ennemis', 9)]);
      lu(b, 'mage').characteristics.force = 40;
      regard(b, { e: 'O', dos: 'E' });
      deDeCombat(35);
      const vus = ['e', 'dos'].map((x) => refus(b, 'mauvais-oeil', x));
      lancer(b, 'mauvais-oeil', { sur: ['e'], de: 35, dr });
      return [vus, etats(b, 'e')];
    };
    const VUS = [undefined, 'conditionDeLancement'];
    expect([joue(5), joue(8)]).toEqual([[VUS, ['hemorragique:1', 'extenue:2']], [VUS, ['hemorragique:1', 'extenue:4', 'brise:1']]]);
  });
});

describe('la Magie noire', () => {
  it('Menace rampante lâche ses nuées sur la cible', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 12)]);
    lancer(b, 'menace-rampante', { sur: ['e'], choix: ['rats', 'serpents'] });
    const nuees = b.getState().battle!.combatants.filter((c) => c.summon);
    expect(nuees.length).toBeGreaterThan(0);
    expect(nuees.every((c) => campOf(c) === 'groupe' && Math.abs(c.pos!.x - 12) <= 2)).toBe(true);
  });

  it('Détection de démon nomme le Démon à portée, et lui seul', () => {
    const b = ouvrir('4e', [mage(), pion('diablotin', 'ennemis', 20, TRAIT('demoniaque')), pion('brigand', 'ennemis', 21)]);
    lancer(b, 'detection-de-demon');
    expect(dites(b)).toMatch(/Présences à 40 m au plus : diablotin\./);
  });

  it.each([['4e', 90, 'groupe'], ['4e', 10, 'ennemis'], ['5e', 90, 'groupe'], ['5e', 10, 'ennemis']] as const)('Manifestation de Démon mineur (%s) : à %i en Force Mentale, le Démon est du camp %s', (coeur, fm, camp) => {
    const b = ouvrir(coeur, [FOCALISATEUR(fm), pion('e', 'ennemis', 20)]);
    deDeCombat(35);
    lancer(b, 'manifestation-de-demon-mineur', { de: 35 });
    expect(campOf(b.getState().battle!.combatants.find((c) => c.summon)!)).toBe(camp);
    advanceTurn(b.getState, b.setState);
    drainer(b);
    expect(campOf(b.getState().battle!.combatants.find((c) => c.summon)!)).toBe(camp);
  });
});
