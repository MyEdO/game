/** Les pénitences d'un dieu en jeu : l'acte offre l'absolution ou acquitte la Pénitence due, une fois par semaine pour le
 *  culte, et la Colère suit le dé de tout Test de Prière. LDB 40 l.36, l.46, l.50, l.75-85, l.95 ; MyEdO/game#7680 */
import { issueDeMarge } from '../engine/issueDeTest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { liveTableDecl } from './tableDEtape';
import { avanceEtapeCascade, cascadeDeTest, draineEtapes } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { checkBattleOver } from './combat/finDeCombat';
import { jouerLActivite, jouerLIssueDuTest } from './declenchement';
import { type SceneEntity } from './monde/scene';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { previsualiserLeTest } from './effets/branches';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dispellableSpellsOn } from '../engine/dispel';
import { cleDuGesteFerme } from '../engine/actesReconnus';
import { commandementsDe, gesteFerme, penitencesDe } from '../engine/magic';
import { applyRecoveryDay } from '../engine/rest';
import { rollLine } from './ligneDeJet';
import { echeancesFranchies, MINUTES_PER_DAY } from '../engine/clock';
import { resolveMelee } from '../engine/toucheResolue';
import { effetsAPenitence, purgerLesEtats } from '../engine/conditions';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { resetDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { miscastRowSource } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { applyOps } from '../engine/ops';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { effectiveTalents } from '../engine/talentsPossedes';
import { makeRNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { avecLaPosition } from './compagnies';
import { pratiquer, tirerSansEffet, issueDActivite, idDeLActivite } from './interlude.testkit';
import { PASSE } from './laissezPasser.testkit';
import { desDe } from '../engine/dice.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';
import { coupDeTest } from '../engine/journal.testkit';

const CAT = catalogueDuBanc();
const [SEMAINE, SUIVANTE] = echeancesFranchies(0, 60 * MINUTES_PER_DAY, { semaines: 1 }, 0, CAT);
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 40 };
const MAGIQUES = ['anneau-de-protection', 'baton-enchante'];
const ARME = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
afterEach(() => { resetDesFixes(); resetCadence(); });
const g = () => banc.getState();

function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: ARME, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, ...structuredClone(p),
  }) as Combatant;
}
const pretre = (dieu: string, p: Partial<Combatant> = {}) => combattant({
  id: 'h', pos: { x: 2, y: 2 }, talents: ['beni', 'invocation'].map((talentId) => ({ talentId, spec: dieu, times: 1 })) as Combatant['talents'], ...p,
});
const ennemi = (id: string, x: number, groupe = 'cultiste') => combattant({ id, camp: 'ennemis', pos: { x, y: 3 }, groups: [groupe] } as never);

/** `h` au combat contre deux serviteurs du Chaos et un humain. */
function bataille(h: Combatant): void {
  const tous = [h, ennemi('e1', 2), ennemi('e2', 3), ennemi('humain', 1, 'humain'), ennemi('loin', 9)];
  banc.setState({
    mode: 'battle', party: [h], scene: emptyScene('penitence'), pendingCascade: null, gameTime: SEMAINE,
    battle: { combatants: tous, order: tous.map((c) => c.id), baseOrder: tous.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const h = () => (g().battle?.combatants ?? g().party).find((c) => c.id === 'h')!;
/** `h` tue `id` par le chemin du coup, au dé critique mortel. */
function tuer(id: string): void {
  const [auteur, cible] = [h(), g().battle!.combatants.find((c) => c.id === id)!];
  poserLesBlessures(cible, { ...cible.wounds, current: 1 });
  const jet = resolveMelee(auteur, cible, auteur.weapons[0], desDe(battleRng()), {}, CAT);
  applyAttackResult(g, banc.setState, auteur, cible, auteur.weapons[0], coupDeTest(true, { ...jet, woundsLost: 12 }), { suite: { passe: PASSE } });
  for (let i = 0; i < 20; i++) {
    checkBattleOver(g, banc.setState);
    if (!g().pendingCascade || ouvertes('choixDeclenche').length) return;
    avanceEtapeCascade(g, (e) => (e.kind === 'deviation' ? 100 : undefined));
  }
}
/** Les étapes ouvertes du genre `kind`. */
const ouvertes = (kind: string) => (g().pendingCascade?.participants ?? []).slice(g().pendingCascade?.cursor ?? 0).filter((e) => e.kind === kind);
/** Répond à l'offre d'absolution, son Test de Prière au dé naturel `de`. */
function repondre(cle: 'oui' | 'non', de = 1): void {
  draineEtapes(g, 60, (e) => (e.kind === 'testDeclenche' ? de : undefined), (e) => (e.kind === 'choixDeclenche' ? cle : undefined));
}

describe('le Prêtre de Sigmar tue un serviteur du Chaos (LDB 32 l.23 ; LDB 40 l.50, l.95)', () => {
  it('l’offre s’ouvre ; un humain tué n’en ouvre aucune, ni un prêtre sans Péché', () => {
    bataille(pretre('sigmar', { sinPoints: 2 }));
    tuer('humain');
    expect(ouvertes('choixDeclenche')).toHaveLength(0);
    tuer('e1');
    expect(ouvertes('choixDeclenche')).toMatchObject([{ actorId: 'h', defaultChoice: 'non' }]);
    bataille(pretre('sigmar'));
    tuer('e1');
    expect(ouvertes('choixDeclenche')).toHaveLength(0);
  });

  it('refuser ne paie rien : le suivant l’offre encore', () => {
    bataille(pretre('sigmar', { sinPoints: 2 }));
    tuer('e1');
    repondre('non');
    expect([h().sinPoints, h().actesReconnus]).toEqual([2, undefined]);
    tuer('e2');
    expect(ouvertes('choixDeclenche')).toHaveLength(1);
  });

  it('accepter paie la semaine ; à +4 DR, 2 Péchés tombent, et un second serviteur du Chaos n’offre rien avant la semaine suivante', () => {
    bataille(pretre('sigmar', { sinPoints: 2, skills: [{ id: 'priere', advances: 40 }] as Combatant['skills'] }));
    tuer('e1');
    repondre('oui', 4);
    expect([h().sinPoints, h().actesReconnus]).toEqual([0, { 'gods/sigmar/penitence': SEMAINE }]);
    h().sinPoints = 1;
    tuer('e2');
    expect(ouvertes('choixDeclenche')).toHaveLength(0);
    banc.setState({ gameTime: SUIVANTE });
    tuer('loin');
    expect(ouvertes('choixDeclenche')).toHaveLength(1);
  });

  it('un échec ne retire rien, coûte la semaine, et ne pose aucun État', () => {
    bataille(pretre('sigmar', { sinPoints: 1 }));
    tuer('e1');
    repondre('oui', 85);
    expect([h().sinPoints, h().actesReconnus, h().conditions]).toEqual([1, { 'gods/sigmar/penitence': SEMAINE }, []]);
  });

  it('en cadence automatique, l’offre se refuse au combat', () => {
    bataille(pretre('sigmar', { sinPoints: 2 }));
    setCadence('auto');
    tuer('e1');
    expect([ouvertes('choixDeclenche').length, h().sinPoints, h().actesReconnus]).toEqual([0, 2, undefined]);
  });
});

/** Le groupe d'un seul prêtre, hors combat, à la minute `now`. */
function horsCombat(p: Combatant, now = SEMAINE): void {
  banc.setState({ party: [p], battle: null, pendingCascade: null, scene: emptyScene('penitence'), gameTime: now });
}
/** L'issue du Test de la Compétence `skill` de `h`, au dé naturel `de`. */
const test = (skill: string, de: number, reussi = true, o: { tue?: true } = {}) =>
  jouerLIssueDuTest(g, h(), { issue: issueDeMarge(reussi ? 1 : -1), de, jet: { porteur: 'h', teste: { skill: { id: skill } } }, set: banc.setState, ...o });
/** La rangée de Colère au dé naturel `de` sous `peche` Points de Péché, appliquée à `h`. */
function subir(de: number, peche: number): void {
  const m = tirerAuDe('colere', de, CAT, { peche });
  opsAuxDes(h(), m.ops, { auteurId: null, idNeuf: idsDeTest, now: g().gameTime, catalogue: CAT, source: miscastRowSource(m.tirage.rangee.id) }, makeRNG(1));
}
const talents = () => effectiveTalents(h(), CAT).map((t) => t.talentId);


describe('hors combat', () => {
  it('l’acte au Test réussi du dieu, celui de la Compétence que l’acte nomme, offre l’absolution ; l’Activité aussi', () => {
    horsCombat(pretre('ranald', { sinPoints: 1 }));
    test('ragot', 9);
    expect(ouvertes('choixDeclenche')).toHaveLength(0);
    test('crochetage', 9);
    expect(ouvertes('choixDeclenche')).toHaveLength(1);
    horsCombat(pretre('ranald', { sinPoints: 1 }));
    jouerLActivite(g, banc.setState, h(), 'cambriolage');
    expect(ouvertes('choixDeclenche')).toHaveLength(1);
  });

  it('un aspect suit les pénitences de son dieu (DSLF 005 l.3)', () => {
    horsCombat(pretre('ranald-le-trompeur', { sinPoints: 1 }));
    test('crochetage', 9);
    expect(ouvertes('choixDeclenche')).toHaveLength(1);
  });

  it('en cadence automatique, l’absolution se prend d’office, une fois', () => {
    horsCombat(pretre('ranald', { sinPoints: 3 }));
    setCadence('auto');
    test('crochetage', 9);
    draineEtapes(g, 60);
    expect(h().actesReconnus).toEqual({ 'gods/ranald/penitence': SEMAINE });
    const apres = h().sinPoints;
    test('crochetage', 9);
    draineEtapes(g, 60);
    expect(h().sinPoints).toBe(apres);
  });

  it('une offre attend déjà sa réponse : le même acte n’en ouvre pas une seconde ; refusée, le suivant l’offre', () => {
    horsCombat(pretre('ranald', { sinPoints: 5, skills: [{ id: 'priere', advances: 40 }] as Combatant['skills'] }));
    test('crochetage', 9);
    test('crochetage', 9);
    expect(ouvertes('choixDeclenche')).toHaveLength(1);
    repondre('non');
    test('crochetage', 9);
    expect(ouvertes('choixDeclenche')).toHaveLength(1);
    repondre('oui', 9);
    test('crochetage', 9);
    expect([h().sinPoints, ouvertes('choixDeclenche').length], 'payée de la semaine').toEqual([3, 0]);
  });
});

describe('la Colère au dé de tout Test de Prière (LDB 40 l.36, l.46)', () => {
  const colere = () => ouvertes('tableDIncantationImparfaite').length;
  it('au dé des unités sous le Péché, réussi ou raté ; au-dessus, ou d’une autre Compétence, rien', () => {
    for (const [skill, de, reussi, peche, attendu] of [
      ['priere', 42, true, 2, 1], ['priere', 72, false, 2, 1], ['priere', 43, true, 2, 0], ['charme', 42, true, 2, 0], ['priere', 42, true, 0, 0],
    ] as const) {
      horsCombat(pretre('sigmar', { sinPoints: peche }));
      test(skill, de, reussi);
      expect(colere(), `${skill} ${de} ${peche}`).toBe(attendu);
    }
  });

  it('une Maladresse la tire sans aucun Péché, une seule fois', () => {
    horsCombat(pretre('sigmar', { sinPoints: 9 }));
    test('priere', 88, false);
    expect(colere()).toBe(1);
    horsCombat(pretre('sigmar'));
    test('priere', 88, false);
    expect(colere()).toBe(1);
  });

  it('le Test que déclenche une issue de Test la tire aussi, sans jouer ses autres issues', () => {
    horsCombat(pretre('sigmar', { sinPoints: 2 }));
    test('priere', 42, true, { tue: true });
    expect(colere()).toBe(1);
    horsCombat(pretre('ranald', { sinPoints: 2 }));
    test('crochetage', 42, true, { tue: true });
    expect(ouvertes('choixDeclenche')).toHaveLength(0);
  });
});

describe('la Colère que lèvent des Pénitences (LDB 40 l.75-85)', () => {
  it('Excommunication : le premier acte rend Béni, le suivant, la semaine d’après, Invocation ; aucun Test', () => {
    horsCombat(pretre('ranald'));
    subir(66, 7);
    expect(talents()).toEqual([]);
    test('crochetage', 9);
    expect([talents(), ouvertes('choixDeclenche').length]).toEqual([['beni'], 0]);
    test('crochetage', 9);
    expect(talents(), 'la même semaine').toEqual(['beni']);
    banc.setState({ gameTime: SUIVANTE });
    test('crochetage', 9);
    expect([talents().sort(), effetsAPenitence(h())]).toEqual([['beni', 'invocation'], []]);
  });

  it('Je te chasse : ni pénitence ni temps ne rendent les Talents, et les Augmentations de Prière sont perdues', () => {
    horsCombat(pretre('ranald', { skills: [{ id: 'priere', advances: 12 }, { id: 'crochetage', advances: 5 }] as Combatant['skills'] }));
    subir(76, 7);
    test('crochetage', 9);
    banc.setState({ gameTime: SUIVANTE });
    test('crochetage', 9);
    expect([talents(), h().skills.map((s) => s.advances)]).toEqual([[], [0, 5]]);
  });

  it('Souffrez comme je souffre : 1 + Péché États Hémorragique chaque matin, le Péché du tirage, jusqu’à la Pénitence', () => {
    horsCombat(pretre('ranald'));
    subir(61, 7);
    g().avancerLHorloge(MINUTES_PER_DAY);
    expect(h().conditions.find((c) => c.id === 'hemorragique')?.value).toBe(8);
    purgerLesEtats(h(), () => true, CAT);
    test('crochetage', 9);
    expect(effetsAPenitence(h())).toEqual([]);
    g().avancerLHorloge(MINUTES_PER_DAY);
    expect(h().conditions).toEqual([]);
  });

  it('Faites pénitence : un Péché de plus par semaine due, jusqu’à la Pénitence', () => {
    horsCombat(pretre('ranald'));
    subir(28, 7);
    g().avancerLHorloge(SUIVANTE - SEMAINE);
    expect(h().sinPoints).toBe(1);
    test('crochetage', 9);
    g().avancerLHorloge(SUIVANTE - SEMAINE);
    expect(h().sinPoints).toBe(1);
  });

  it('Ne vous attachez pas aux futilités : tout est ôté, un Objet magique revient par Pénitence, dans l’ordre', () => {
    const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!;
    const magiques = MAGIQUES.map(objet);
    horsCombat(pretre('ranald', { items: [objet('corde'), ...magiques], weapons: [] }));
    subir(43, 7);
    expect(h().items).toEqual([]);
    test('crochetage', 9);
    expect(h().items!.map((i) => i.trappingId)).toEqual([MAGIQUES[0]]);
    banc.setState({ gameTime: SUIVANTE });
    test('crochetage', 9);
    expect([h().items!.map((i) => i.trappingId), effetsAPenitence(h())]).toEqual([MAGIQUES, []]);
  });
});

it.each(['cape-des-ombres', 'heaume-du-kraken', 'cape-de-plumes', 'periapte-d-ambre', 'sceau-d-argent', 'pendentif-des-todbringer', 'banniere-de-carroburg', 'medaille-magique'])(
  '« %s », que son livre dit magique, revient par une Pénitence (LDB 40 l.78)', (id) => {
    horsCombat(pretre('ranald', { items: [itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!], weapons: [] }));
    subir(43, 7);
    test('crochetage', 9);
    expect(h().items!.map((i) => i.trappingId)).toEqual([id]);
  });

describe('l’Activité « Pénitence » (ACE 93 l.15)', () => {
  /** L'interlude au temple d'Altdorf, l'Activité pratiquée, son Test de Prière au dé `roll`. */
  const pratique = (p: Partial<Combatant>, roll: number, reussi: boolean) => {
    horsCombat(pretre('ranald', { skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 5 }] as Combatant['skills'], ...p }));
    if (!p.sinPoints) subir(66, 7);
    banc.setState(avecLaPosition(g(), { lieu: lieuDeTest('altdorf') }));
    g().ouvrirLInterlude(1);
    tirerSansEffet(g);
    pratiquer(g, 'h', 'penitence');
    g().jetLancer('cascade', idDeLActivite(g()));
    banc.setState((s) => issueDActivite(s, { roll, success: verdictFixe(reussi), sl: drFixe(reussi ? 1 : -1) }));
    g().jetValider('cascade');
  };

  it('réussie, elle acquitte aussi une Pénitence due, même sans Péché', () => {
    pratique({}, 9, true);
    expect([talents(), h().actesReconnus]).toEqual([['beni'], undefined]);
  });

  it('sa Maladresse sous le Péché n’ouvre qu’une Colère', () => {
    pratique({ sinPoints: 9 }, 88, false);
    expect(ouvertes('tableDIncantationImparfaite')).toHaveLength(1);
  });
});

describe('les fidèles du dieu qui a renié son prêtre (LDB 40 l.83, l.85)', () => {
  const ligne = (vsGroups: string[]) => rollLine({ actor: h(), valeur: 70, valeurEtrangere: true, difficulty: 'facile', test: { skill: { id: 'charme' }, vsGroups }, surLaCible: [{ label: 'Bonus', famille: 'jet', value: 20 }, { label: 'Malus', famille: 'jet', value: -10 }] } as never, CAT);
  it('envers un fidèle, Très difficile et rien n’améliore ; envers un autre, le Test déclaré', () => {
    horsCombat(pretre('sigmar'));
    const nue = ligne(['sigmarite']).target;
    subir(66, 7);
    expect([ligne(['sigmarite']).difficulty, ligne(['sigmarite']).target]).toEqual(['tresDifficile', 70 - 30 - 10]);
    expect([ligne(['ulricain']).difficulty, ligne(['ulricain']).target]).toEqual(['facile', nue]);
  });

  /** La Difficulté du Test de Charme de `h` devant le PNJ de profil `ref`, à qui il parle. */
  const devant = (ref: string) => {
    const pnj = { id: 'p', kind: 'personnage', creature: { id: ref }, pos: { x: 3, y: 3 } } as unknown as SceneEntity;
    const dialogue = { id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', choix: [] }] };
    banc.setState({ scene: { ...emptyScene('temple'), entities: [pnj] }, dialogue: { dialogue, nodeId: 'n1', speakerId: 'p', session: 1 } } as never);
    return previsualiserLeTest(g(), ['h'], { test: { skill: { id: 'charme' }, difficulty: 'facile' } })?.ligne.difficulty;
  };
  it('l’interlocuteur qui sert ce dieu ou l’un de ses aspects est un fidèle, même sans le dire par ses Groupes', () => {
    horsCombat(pretre('ranald-le-trompeur'));
    expect(devant('pretre-voleur-de-ranald-niveau-2')).toBe('facile');
    subir(66, 7);
    expect([devant('pretre-voleur-de-ranald-niveau-2'), devant('pretre-de-sigmar')]).toEqual(['tresDifficile', 'facile']);
  });
});

describe('la Colère du Test d’absolution lit le Péché d’avant le Test (LDB 40 l.36, l.46, l.50)', () => {
  const attendue = () => g().pendingCascade?.participants.find((e) => e.kind === 'tableDIncantationImparfaite');
  /** Le Test d'absolution, sous `peche` Points, réussi au dé 01, jusqu'à la table. */
  const absoudre = (peche: number) => {
    horsCombat(pretre('ranald', { sinPoints: peche }));
    test('crochetage', 9);
    for (let i = 0; i < 20 && !attendue(); i++) avanceEtapeCascade(g, (e) => (e.kind === 'testDeclenche' ? 1 : undefined), () => 'oui');
  };
  it('1 Péché, dé 01 : l’absolution l’ôte, la Colère se tire quand même, à +10', () => {
    absoudre(1);
    expect(h().sinPoints).toBe(0);
    expect(liveTableDecl(g(), attendue()!).mod).toBe(10);
  });

  it('au Test qui ajoute du Péché, le total d’avant : un dé que lui seul excède ne tire rien', () => {
    horsCombat(pretre('sigmar', { sinPoints: 2 }));
    jouerLIssueDuTest(g, h(), { issue: issueDeMarge(1), de: 42, jet: { porteur: 'h', teste: { skill: { id: 'priere' } } }, peche: 1, set: banc.setState });
    expect(attendue()).toBeUndefined();
  });

  it('à l’égalité d’un Test de Prière opposé, elle se joue, et rien de ce qu’appelle un Test raté (LDB 40 l.36)', () => {
    const auRate = { trigger: 'onOwnTestFailed', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'sinMod', amount: 1 }] } } };
    horsCombat(pretre('sigmar', { sinPoints: 2, activeEffects: [{ label: 'Témoin', bonus: 0, duration: { scale: 'permanent' }, effects: [auRate], source: { kind: 'sort', id: 'temoin' } }] as never }));
    banc.setState({ pendingCascade: cascadeDeTest([{
      id: 'egalite', kind: 'egalite-de-test', label: 'Prière', actorId: 'h', teste: { skill: { id: 'priere' } }, base: 50, target: 50,
      result: { roll: 42, target: 50, success: false, sl: 0, statuQuo: true },
    } as never]) });
    g().jetValider('cascade');
    expect(attendue()).toBeDefined();
    expect(h().sinPoints).toBe(2);
  });
});

describe('les châtiments dus coexistent (LDB 40 l.75, l.82)', () => {
  const chatiments = (...totaux: number[]) => { horsCombat(pretre('ranald')); for (const t of totaux) subir(t - 70, 7); };
  const matin = () => { g().avancerLHorloge(MINUTES_PER_DAY); return h().conditions.find((c) => c.id === 'hemorragique')?.value; };
  it.each([[[98, 133]], [[133, 98]]])('Faites pénitence et Souffrez comme je souffre, dans l’ordre %j', (totaux) => {
    chatiments(...totaux);
    expect(matin()).toBe(8);
    purgerLesEtats(h(), () => true, CAT);
    g().avancerLHorloge(SUIVANTE - SEMAINE);
    expect(h().sinPoints).toBeGreaterThanOrEqual(1);
    test('crochetage', 9);
    expect(effetsAPenitence(h()), 'une Pénitence les fait avancer tous').toEqual([]);
  });

  it('deux fois la même rangée : deux fois son châtiment', () => {
    chatiments(133, 133);
    expect([effetsAPenitence(h()).length, matin()]).toEqual([2, 16]);
  });
});

describe('l’échéance « Pénitences » (LDB 40 l.82-83)', () => {
  const dues = () => effetsAPenitence(h()).map((e) => e.duration);
  it('survit à la sauvegarde et au temps', () => {
    horsCombat(pretre('ranald'));
    subir(66, 7);
    const avant = dues();
    expect(avant.length).toBeGreaterThan(1);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(dues()).toEqual(avant);
    g().avancerLHorloge(30 * MINUTES_PER_DAY);
    expect([dues(), talents()]).toEqual([avant, []]);
  });

  it('survit au repos', () => {
    horsCombat(pretre('ranald'));
    subir(66, 7);
    const avant = dues();
    applyRecoveryDay(h(), { sl: 1, success: true }, [], CAT);
    expect(dues()).toEqual(avant);
  });

  it('aucune dissipation ne la lève : elle n’est pas un Sort', () => {
    horsCombat(pretre('ranald'));
    subir(66, 7);
    expect(dispellableSpellsOn([h()], [], () => undefined, CAT)).toEqual([]);
  });

  it('le mort la garde : rappelé, il la doit encore', () => {
    horsCombat(pretre('ranald', { fate: 0 }));
    subir(66, 7);
    const avant = dues();
    applyOps(h(), [{ op: 'kill' }], { auteurId: null, idNeuf: idsDeTest, now: g().gameTime, catalogue: CAT });
    expect([h().dead, dues()]).toEqual([true, avant]);
  });
});

describe('la cadence des actes de foi est en donnée (LDB 40 l.29, l.95)', () => {
  it('la règle `actes-de-foi` la dit, et l’acte la lit', () => {
    const cadence = entreeDe('regles', 'actes-de-foi', CAT)!.actesDeFoi!;
    expect(cadence).toMatchObject({ commandement: { jours: 1 }, penitence: { semaines: 1 }, gesteFerme: { jours: 1 } });
    const livre = livreDe(CAT);
    const autre = catalogueDeTest({ ...livre, 'regles.json': livre['regles.json']!.map((r) => (r.id === 'actes-de-foi' ? { ...r, actesDeFoi: { commandement: { semaines: 2 }, penitence: { jours: 3 }, penitencesDeTousLesCultes: r.actesDeFoi!.penitencesDeTousLesCultes, gesteFerme: { jours: 2 } } } : r)) as never });
    expect([commandementsDe('sigmar', autre)[0].uneFoisPar, penitencesDe('sigmar', autre)[0].uneFoisPar]).toEqual([{ semaines: 2 }, { jours: 3 }]);
    const honteux = { actesReconnus: { [cleDuGesteFerme('gods/sigmar/nains')]: 10 * MINUTES_PER_DAY } };
    expect([CAT, autre].map((cat) => gesteFerme(honteux, 'gods/sigmar/nains', 11 * MINUTES_PER_DAY, cat))).toEqual([false, true]);
  });
});
