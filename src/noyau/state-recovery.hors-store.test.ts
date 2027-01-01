import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant } from '../engine/types';
import { applyOps } from '../engine/ops';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { seedBattleRng } from './battleRng';
import { runEnemyAI } from './combat/tourDeLIA';
import { stacks } from '../engine/pionsDEtat';
import { projeterLesEtats } from '../engine/conditions';
import type { CombatEvent } from './combatLog';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { initialNet } from './etat';
import { jetsEnVue } from './jetsEnVue';
import { withActingSeat } from './netOwnership';
import { etapeDuGenre } from './cargaison.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

/** Les fixtures du catalogue : un État retiré par un Test d'Athlétisme, un État retiré par un Test opposé de Force contre
 *  sa source, l'action qui retire chacun, et un trait qui permet d'entrer en Frénésie. */
const FLAMMES = 'flammes-de-la-fixture';
const ENTRAVE = 'entrave-de-la-fixture';
const FRENETIQUE = 'frenetique-de-la-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 };
const ETAT = { type: 'etats', desc: 'Texte.', source: SOURCE, marqueCouleur: '#6a6a90' } as const;

function catalogueDeLaRecuperation() {
  const base = livreDe(catalogueDuBanc());
  const remede = (id: string, etat: string) => ({ id, type: 'actions', label: id, surface: 'situation', gate: ['action-libre', 'etat-porte', 'etat-recuperable-par-test', 'remede-atteignable'], run: 'seRemettre', coutAction: 'action', rule: { id: etat, type: 'etat' }, rendu: null });
  return catalogueDeTest({
    ...base,
    'etats.json': [...(base['etats.json'] ?? []),
      { ...ETAT, id: FLAMMES, label: 'Flammes de la fixture', recover: { skill: { id: 'athletisme' }, stake: 'Texte.', form: 'descripteur' } },
      { ...ETAT, id: ENTRAVE, label: 'Entrave de la fixture', perStack: true, recover: { characteristic: 'force', opposedBy: 'source', stake: 'Texte.', form: 'descripteur' } },
    ] as never,
    'actions.json': [...(base['actions.json'] ?? []), remede('roulade-de-la-fixture', FLAMMES), remede('liberation-de-la-fixture', ENTRAVE)] as never,
    'traits.json': [...(base['traits.json'] ?? []), { id: FRENETIQUE, type: 'traits', label: 'Frénétique de la fixture', desc: 'Texte.', source: SOURCE, capabilities: { frenzyCapable: true } }] as never,
  });
}
const CAT = catalogueDeLaRecuperation();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Héros', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 80, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 20 }], talents: [], fortune: 0, resilience: 0,
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

function enemy(p: Partial<Combatant>): Combatant {
  return { ...hero({ camp: 'ennemis', label: 'Bête', skills: [], ...p }) } as Combatant;
}

/** Le combat de `combatants` sur une scène où le groupe les voit, comme tout combat du jeu (`lancerLeCombat`). */
function setBattle(combatants: Combatant[], activeId: string) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle',
    scene: emptyScene('recuperation'),
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false,
      log: [], over: null,
    } as any,
    pendingCascade: null,
  });
}

/** L'id de l'actif du combat posé. */
const actif = () => { const b = banc.getState().battle!; return b.order[b.turn]; };

/** L'étape du Test de récupération de la cascade ouverte (`seRemettre`). */
const etape = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'liberation');
/** Lance cette étape, y pose le d100 `roll` (`jetImposerLeResultat`), puis la valide. */
const jeterEtValider = (roll: number) => {
  banc.getState().jetLancer('cascade', etape()!.id);
  banc.getState().jetImposerLeResultat('cascade', roll, etape()!.id);
  banc.getState().jetValider('cascade');
};
const porteur = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

describe('Récupération d’État — étape de la cascade (LDB 16 l.66/84)', () => {
  it('En flammes : se rouler (Athlétisme) → retire 1 + DR pions, consomme l’Action', () => {
    const h = hero({ id: 'h', conditions: [{ id: FLAMMES, value: 2 }] });
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), FLAMMES);
    expect(etape()).toMatchObject({ actorId: 'h', result: null, teste: { skill: { id: 'athletisme' } }, meta: { etat: FLAMMES } });
    expect(etape()!.meta?.opposed).toBeUndefined();
    jeterEtValider(50); // Athlétisme 60 : DR +1
    expect(porteur('h').conditions.find((c) => c.id === FLAMMES)).toBeUndefined(); // 2 − (1+1) = 0 → retiré
    expect(banc.getState().battle!.acted).toBe(true);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('Empêtré : Test OPPOSÉ de Force contre la source, que l’acteur doit remporter ; succès → se libère', () => {
    const h = hero({ id: 'h', conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'pieuvre' } }] }] });
    const src = enemy({ id: 'pieuvre', label: 'Pieuvre', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 20, endurance: 30, initiative: 20, agilite: 20, dexterite: 20, intelligence: 20, 'force-mentale': 20, sociabilite: 20 } as any });
    setBattle([h, src], 'h');
    deDeCombat(95); // le jet de l’entrave, figé à l’ouverture
    banc.getState().seRemettre(actif(), ENTRAVE);
    expect(etape()!.meta?.opposed).toMatchObject({ attackerId: 'pieuvre', attackerName: 'Pieuvre', test: { characteristic: 'force' }, defenderMustWin: true, aT: { roll: 95 } });
    jeterEtValider(10);
    expect(porteur('h').conditions.find((c) => c.id === ENTRAVE)).toBeUndefined();
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('Empêtré sans source vivante → Test simple (non opposé)', () => {
    const h = hero({ id: 'h', conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'parti' } }] }] });
    setBattle([h], 'h'); // la source 'parti' n’est pas dans le combat
    banc.getState().seRemettre(actif(), ENTRAVE);
    expect(etape()!.meta?.opposed).toBeUndefined();
    expect(etape()!.teste).toEqual({ characteristic: 'force' });
  });

  it('échec : aucun pion retiré, l’Action est tout de même consommée', () => {
    const h = hero({ id: 'h', conditions: [{ id: FLAMMES, value: 1 }] });
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), FLAMMES);
    jeterEtValider(99);
    expect(porteur('h').conditions.find((c) => c.id === FLAMMES)?.value).toBe(1); // intact
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('Empêtré de sort (escapeStrength) : Test OPPOSÉ contre la Force d’entrave FIGÉE (FM du lanceur)', () => {
    // Lanceur : Force Mentale 55 → la Force d'entrave figée doit valoir 55 (charOf FM), pas sa Force.
    const caster = enemy({ id: 'sorcier', label: 'Sorcier',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 25, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 55, sociabilite: 30 } as any });
    const h = hero({ id: 'h', conditions: [] });
    // L'op `condition` Empêtré avec escapeStrength = FM du lanceur (Enchevêtrement de Taal).
    applyOps(h, [{ op: 'condition', id: { id: ENTRAVE }, value: 1, escapeStrength: { charOf: 'force-mentale' } }], { auteurId: caster.id, idNeuf: idsDeTest, caster, catalogue: CAT });
    expect(h.conditions.find((c) => c.id === ENTRAVE)?.pionsLies?.[0].entrave?.escapeStrength).toBe(55);
    setBattle([h], 'h'); // pas de source vivante dans le combat → sans escapeStrength, ce serait un Test simple
    banc.getState().seRemettre(actif(), ENTRAVE);
    const opp = etape()!.meta?.opposed;
    expect(opp, 'grâce à la Force d’entrave figée').toMatchObject({ aT: { target: 55, base: 55 } }); // FM du lanceur, pas sa Force (25)
    expect(opp && 'attackerName' in opp && opp.attackerName, 'sans source au combat, l’entrave est l’État lui-même (#1882)').toBe('Entrave de la fixture');
  });

  it('entrave figée d’une source HORS DE COMBAT : l’entrave porte le NOM de sa source (#1882)', () => {
    const caster = enemy({ id: 'src', label: 'Liane', dead: true });
    const h = hero({ id: 'h', conditions: [] });
    applyOps(h, [{ op: 'condition', id: { id: ENTRAVE }, value: 1, escapeStrength: 40 }], { auteurId: caster.id, idNeuf: idsDeTest, caster, catalogue: CAT });
    setBattle([h, caster], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    const opp = etape()!.meta?.opposed;
    expect(opp).toMatchObject({ attackerName: 'Liane', test: { characteristic: 'force' }, difficulty: 'intermediaire', aT: { target: 40, base: 40 } });
    expect(opp && 'attackerId' in opp, 'une entrave figée n’a aucun porteur').toBe(false);
  });

  it('escapeStrength PRIORITAIRE sur la Force de la source vivante', () => {
    // La source vivante a Force 80 ; l'entrave figée (sort) vaut FM 30 → c'est la valeur figée qui prime.
    const caster = enemy({ id: 'src', label: 'Liane',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 80, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as any });
    const h = hero({ id: 'h', conditions: [] });
    applyOps(h, [{ op: 'condition', id: { id: ENTRAVE }, value: 1, escapeStrength: { charOf: 'force-mentale' } }], { auteurId: caster.id, idNeuf: idsDeTest, caster, catalogue: CAT });
    setBattle([h, caster], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    // FM figée, PAS la Force 80 de la source vivante ; nom de la source si présente
    expect(etape()!.meta?.opposed).toMatchObject({ attackerName: 'Liane', aT: { target: 30 } });
  });

  it('Filet (ZI 13 l.51) : réussite du d100 SOUS le DR exigé → échec, entangleOnFail AGGRAVE (+1 État Empêtré)', () => {
    const h = hero({ id: 'h', conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3, entangleOnFail: true } }] }], armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 } });
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    expect(etape()!.requireSL).toBe(3);
    banc.getState().jetLancer('cascade', etape()!.id);
    banc.getState().jetImposerLeResultat('cascade', 75, etape()!.id); // Force 80 : réussite à DR +1
    expect(etape()!.result).toMatchObject({ success: true, sl: 1 });
    banc.getState().jetValider('cascade');
    expect(porteur('h').conditions.find((c) => c.id === ENTRAVE)?.value).toBe(2); // 1 → 2 (aggravation)
  });

  it('Filet (ZI 13 l.51) : au DR exigé, le porteur se dépêtre du filet, de tous ses pions et d’eux seuls', () => {
    const filet = { escapeThreshold: 3, sourceId: 'gobelin' }, fouet = { escapeStrength: 47, sourceId: 'autre' };
    const h = hero({ id: 'h', conditions: [{ id: ENTRAVE, value: 6, pionsLies: [filet, filet, filet, filet, filet, fouet].map((entrave, i) => ({ rang: i + 1, entrave })) }] });
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    jeterEtValider(50); // DR +3, le DR exigé
    expect(porteur('h').conditions.find((c) => c.id === ENTRAVE)?.pionsLies?.map((p) => p.entrave)).toEqual([fouet]);
    expect(porteur('h').conditions.find((c) => c.id === ENTRAVE)?.value).toBe(1);
  });

  it('Filet (ZI 13 l.51) : la rangée du jet dit le DR exigé', () => {
    const h = hero({ id: 'h', conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3 } }] }] });
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    expect(jetsEnVue(banc.getState()).flatMap((j) => j.lignes).map((l) => ('test' in l ? l.test : null))).toEqual([expect.stringMatching(/\(à 3 DR ou plus\)$/)]);
  });

  it('Immobilisante GÉNÉRIQUE (fouet/lasso, LDB 62 l.254-256) : échec = rien (pas d’entangleOnFail en donnée)', () => {
    const h = hero({ id: 'h', conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { escapeStrength: 47 } }] }] });
    setBattle([h], 'h');
    deDeCombat(5); // l’entrave : DR +4
    banc.getState().seRemettre(actif(), ENTRAVE);
    jeterEtValider(79); // DR +1 : l’entrave l’emporte
    expect(porteur('h').conditions.find((c) => c.id === ENTRAVE)?.value).toBe(1); // inchangé
  });

  it('Filet BARBELÉ (ZI 13 l.53) : Dégâts ignorant l’armure à CHAQUE tentative — RÉUSSIE', () => {
    // Endurance quasi nulle (BE 0) : isole le seul comportement testé (ignore l'ARMURE, PAS l'Endurance).
    const h = hero(blessuresSurLeProfil({ id: 'h', wounds: blessuresDeBase(12),
      characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 80, endurance: 1, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as any,
      armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 },
      conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3, entangleOnFail: true, struggleDamage: 1 } }] }] }));
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    jeterEtValider(10); // DR +7 ≥ 3
    expect(porteur('h').wounds!.current).toBe(11); // 1 Blessure malgré 5 PA (ignore l’armure)
    expect(porteur('h').conditions.find((c) => c.id === ENTRAVE)).toBeUndefined(); // libéré
  });

  it('Filet BARBELÉ (ZI 13 l.53) : Dégâts ignorant l’armure à CHAQUE tentative — RATÉE', () => {
    const h = hero(blessuresSurLeProfil({ id: 'h', wounds: blessuresDeBase(12),
      characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 80, endurance: 1, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as any,
      armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 },
      conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3, entangleOnFail: true, struggleDamage: 1 } }] }] }));
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    jeterEtValider(75); // DR +1 < 3
    expect(porteur('h').wounds!.current).toBe(11); // Dégâts infligés MÊME sur échec
    expect(porteur('h').conditions.find((c) => c.id === ENTRAVE)?.value).toBe(2); // + aggravation
  });

  it('Résilience sur une étape à DR exigé : au moins ce DR (LDB 17 l.68)', () => {
    const h = hero({ id: 'h', resilience: 1, conditions: [{ id: ENTRAVE, value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3 } }] }] });
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), ENTRAVE);
    banc.getState().jetLancer('cascade', etape()!.id);
    banc.getState().jetImposerLeResultat('cascade', 99, etape()!.id);
    banc.getState().jetForcerLaReussite('cascade', etape()!.id);
    expect(etape()!.result).toMatchObject({ success: true });
    expect((etape()!.result as { sl: number }).sl).toBeGreaterThanOrEqual(3);
  });

  it('cancel avant le jet : pas de coût d’Action', () => {
    const h = hero({ id: 'h', conditions: [{ id: FLAMMES, value: 1 }] });
    setBattle([h], 'h');
    banc.getState().seRemettre(actif(), FLAMMES);
    banc.getState().jetAnnuler('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle!.acted).toBe(false);
  });
});

/** L'État `etat` : 1 pion NATIF sous 2 pions PORTÉS par un effet (LDB 16 l.11) — seul le natif se retire. */
function sousLesFlammesPortees(c: Combatant, etat: string): Combatant {
  projeterLesEtats(c, [{ id: etat, value: 1 }]);
  applyOps(c, [{ op: 'condition', id: { id: etat }, value: 2, carried: true, durationRounds: 3 }], { idNeuf: idsDeTest, auteurId: null, label: 'Flammes portées', catalogue: CAT });
  return c;
}

/** Les faits de l'État `etat` que les entrées `log` portent. */
const faitsDesFlammes = (log: readonly CombatEvent[], etat: string) => log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === 'etat' && e.entree.fait.id === etat ? [e.entree.fait.valeur] : []));

/** L'IA classe ses gestes par l'action du registre (`CLASSEMENT`) : son cas porte la vraie. */
const EN_FLAMMES = 'en-flammes';

describe('Récupération d’État — joueur et IA, une application : le fait dit le compte RÉELLEMENT retiré (LDB 16 l.84)', () => {
  it('joueur : 3 pions dont 2 portés, réussite forcée → un fait de −1, le seul pion retiré', () => {
    const h = sousLesFlammesPortees(hero({ id: 'h', resilience: 1 }), FLAMMES);
    setBattle([h], 'h');
    expect(stacks(h, FLAMMES, CAT)).toBe(3);
    banc.getState().seRemettre(actif(), FLAMMES);
    banc.getState().jetLancer('cascade', etape()!.id);
    banc.getState().jetImposerLeResultat('cascade', 99, etape()!.id);
    banc.getState().jetForcerLaReussite('cascade', etape()!.id);
    expect(etape()!.result).toMatchObject({ success: true });
    const l0 = banc.getState().battle!.log.length;
    banc.getState().jetValider('cascade');
    const apres = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(stacks(apres, FLAMMES, CAT)).toBe(2);
    expect(faitsDesFlammes(banc.getState().battle!.log.slice(l0), FLAMMES)).toEqual([-1]);
  });

  it('IA : même cas — son jet au journal, puis un fait de −1', () => {
    const e = sousLesFlammesPortees(enemy({ id: 'e', characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 99, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } }), EN_FLAMMES);
    const h = hero({ id: 'h', pos: { x: 9, y: 9 } });
    setBattle([e, h], 'e');
    seedBattleRng(1);
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.reprendreTout();
    const log = banc.getState().battle!.log.filter((x) => x.actorId === 'e');
    const jet = log.find((x) => x.entree.sorte === 'jet');
    expect(jet?.entree, 'le jet de l’IA est au journal').toMatchObject({ sorte: 'jet', camp: { nom: 'Bête', sujet: { teste: { skill: { id: 'athletisme' } } } }, reussi: true });
    expect(stacks(banc.getState().battle!.combatants.find((c) => c.id === 'e')!, EN_FLAMMES, CAT)).toBe(2);
    expect(faitsDesFlammes(log, EN_FLAMMES)).toEqual([-1]);
  });
});

describe('Récupération d’État sans surface (cadence Rapide) : le jet a le journal pour surface (LDB 16 l.84)', () => {
  it('le héros se roule au sol en cadence Rapide : exactement une entrée `jet`, puis le fait de son retrait', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'rapide' });
    const h = hero({ id: 'h', conditions: [{ id: FLAMMES, value: 1 }] });
    setBattle([h], 'h');
    seedBattleRng(1);
    banc.getState().seRemettre(actif(), FLAMMES);
    banc.reprendreTout();
    const log = banc.getState().battle!.log;
    const jets = log.filter((x) => x.entree.sorte === 'jet');
    expect(jets.map((x) => x.entree)).toMatchObject([{ sorte: 'jet', camp: { nom: 'Héros', sujet: { teste: { skill: { id: 'athletisme' } } } } }]);
    const reussi = jets[0].entree.sorte === 'jet' && jets[0].entree.reussi;
    expect(faitsDesFlammes(log, FLAMMES)).toEqual(reussi ? [-1] : []);
  });
});

describe('Coop Rapide : la fenêtre de l’invité reste montrée, son jet n’a pas de trace au journal', () => {
  it('récupération de l’invité : la cascade la roule sans fenêtre, son jet a une seule trace', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'rapide' });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    projeterLesEtats(H, [{ id: FLAMMES, value: 2 }]);
    banc.setState({ battle: { ...banc.getState().battle! }, net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    seedBattleRng(1);
    const l0 = banc.getState().battle!.log.length;
    withActingSeat(1, () => banc.getState().seRemettre(actif(), FLAMMES));
    expect(etapeDuGenre(banc.getState, 'liberation'), 'aucune fenêtre ne reste ouverte').toBeUndefined();
    expect(banc.getState().battle!.acted, 'la clôture a joué').toBe(true);
    const duJet = banc.getState().battle!.log.slice(l0).filter((x) => x.actorId === H.id).map((x) => x.entree.sorte);
    expect(duJet.filter((sorte) => sorte === 'jet' || sorte === 'opposition')).toEqual(['jet']);
  });

  it('recharge de l’invité : la cascade la roule sans fenêtre (`surfaceOf`, cadence globale #1264), son jet a une seule trace', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'rapide' });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.weapons = [{ uid: 'w-arb', label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'recharge', value: 1 }], subType: 'arbalete', reload: 1, loaded: false }];
    poserLInventaire(H, [{ uid: 'carreaux', kind: 'ammo', label: 'Carreaux', subType: 'arbalete', qty: 5, qualities: [], enc: 0, equipped: false }]);
    banc.setState({ battle: { ...banc.getState().battle! }, net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    seedBattleRng(1);
    const l0 = banc.getState().battle!.log.length;
    withActingSeat(1, () => banc.getState().rechargerLArme());
    expect(etapeDuGenre(banc.getState, 'recharge'), 'aucune fenêtre ne reste ouverte').toBeUndefined();
    expect(banc.getState().battle!.acted, 'la clôture a joué').toBe(true);
    const duJet = banc.getState().battle!.log.slice(l0).filter((x) => x.actorId === H.id).map((x) => x.entree.sorte);
    expect(duJet).toEqual(['jet', 'etendu']);
  });

  it('Frénésie de l’invité : la cascade la roule sans fenêtre, son jet a une seule trace', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'rapide' });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    banc.setState({ battle: { ...banc.getState().battle! }, net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    deDeCombat(100);
    const l0 = banc.getState().battle!.log.length;
    withActingSeat(1, () => banc.getState().entrerEnFrenesie());
    expect(etapeDuGenre(banc.getState, 'frenesie'), 'aucune fenêtre ne reste ouverte').toBeUndefined();
    expect(banc.getState().battle!.acted, 'la clôture a joué').toBe(true);
    const duJet = banc.getState().battle!.log.slice(l0).filter((x) => x.actorId === H.id).map((x) => x.entree.sorte);
    expect(duJet).toEqual(['jet']);
  });
});
