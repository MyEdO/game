/**
 * LES ZONES DU RÉCIT (#5742) : la fin d'un combat que le noyau tient (`recitDeLaFenetre`), titre et suite, pertes par
 * membre touché, vaincus, butin à attribuer depuis le geste de la fenêtre, et le geste qui la ferme ; le même en
 * images pour la scène (`recitEnScene`) ; puis l'issue
 * figée d'un combat joué sans fenêtre (`recitDeLIssue`).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { checkBattleOver } from '../noyau/combat/finDeCombat';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { Combatant, Trauma } from '../engine/types';
import { datasetArray, setDataset } from '../data/overrides';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { fixtureText } from '../i18n/fixtureText';
import type { Jeu } from '../noyau/index';
import { recitDeLIssue, type IssueDuCombat } from './combat';
import { recitDeLaFenetre, recitEnScene, type ZonesDuRecit } from './recit';
import type { Element } from './elements';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from '../noyau/monde/sceneNeuve';

/** Une Blessure critique de test, posée dans une table par le registre lu à l'appel. */
const CRITIQUE = 'critique-de-test';
const livre = datasetArray('criticalsTete').slice();
beforeEach(() => setDataset('criticalsTete', [...livre, { ...livre[0], id: CRITIQUE, label: fixtureText('Nez cassé') }]));
afterEach(() => setDataset('criticalsTete', livre));

/** La séquelle de la fiche `main-bras-ampute`, et celle, sans fiche, que laisse la Blessure critique de test. */
const SEQUELLES: Trauma[] = [
  { uid: 't-neuve', traumaId: 'main-bras-ampute', label: fixtureText('Main/bras amputé'), location: 'brasD' },
  { uid: 't-du-critique', label: fixtureText('Nez cassé'), location: 'tete' },
];
const membre = (id: string, over: SurchargeDeCombattant = {}) => combattantDeTest({ id, label: id, camp: 'groupe', ...over });
const vaincu = (id: string, label: string) => combattantDeTest({ id, label, camp: 'ennemis', dead: true });
const debout = (id: string, label: string) => combattantDeTest({ id, label, camp: 'ennemis' });

/** La fin du combat du `groupe`, ses combattants en bataille `enBataille` (le groupe tel qu'il finit, puis ses
 *  adversaires), jouée par `checkBattleOver` sur le banc rendu ; `victoire` repose ce que la victoire rapporte. */
function finDuCombat(groupe: Combatant[], enBataille: Combatant[], victoire: Partial<NonNullable<Jeu['pendingVictory']>> = {}, victoryCondition?: NonNullable<Jeu['battle']>['victoryCondition']): Banc {
  const banc = ouvrirLeBanc({ desFixes: true });
  const ordre = enBataille.map((c) => c.id);
  banc.setState({
    scene: emptyScene('arene', 12, 12),
    mode: 'battle',
    party: groupe,
    battle: { combatants: enBataille, order: ordre, baseOrder: ordre, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...(victoryCondition ? { victoryCondition } : {}) } as never,
  });
  expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
  const pv = banc.getState().pendingVictory;
  if (pv) banc.setState({ pendingVictory: { ...pv, ...victoire } });
  return banc;
}

/** Les vaincus tels que la vue du groupe les a nommés (`porteurEnVue`). */
const VAINCUS = [{ nom: fixtureText('Orc'), count: 2, enVue: true }, { nom: fixtureText('Gobelin'), count: 1, enVue: true }];
const SANS_ARGENT = { gold: 0, silver: 0, brass: 0 };
const OBJETS = [
  { uid: 'L0', label: fixtureText('Hache'), effect: { type: 'giveTrapping', custom: 'Hache' } },
  { uid: 'L1', label: fixtureText('Arc'), effect: { type: 'giveTrapping', custom: 'Arc' } },
] as never;

/** Les textes d'une zone : une ligne, son texte ; une entité, son nom et ses lignes ; un bouton, son libellé. */
const textes = (zone: Element[]) => zone.map((e) => (e.type === 'ligne' ? e.texte : e.type === 'entite' ? [e.nom, e.elements.map((x) => (x.type === 'ligne' ? [x.texte, x.ton] : x.type))] : e.type === 'bouton' ? e.libelle : e.type));
const titreDe = (r: ZonesDuRecit) => r['recit.titre'].map((e) => [e.nom, e.ton, textes(e.elements)]);

describe('recitDeLaFenetre : le duel au premier sang (NADJ 21 l.125-127)', () => {
  it.each([['orc', 'Orc', 'Victoire'], ['kurt', 'kurt', 'Défaite']])('%s saigne : la bannière le dit', (saigne, nom, titre) => {
    const kurt = membre('kurt');
    const touche = (c: Combatant): Combatant => (c.id === saigne ? { ...c, outOfRencontre: true, exitReason: 'firstBlood' } : c);
    const r = recitDeLaFenetre(finDuCombat([kurt], [{ ...structuredClone(kurt), pos: { x: 2, y: 2 } }, { ...debout('orc', 'Orc'), pos: { x: 3, y: 2 } }].map(touche), {}, { type: 'firstBlood', seuil: 0 }).getState())!;
    expect(r['recit.titre'][0].nom).toBe(titre);
    expect(textes(r['recit.titre'][0].elements).join(' ')).toContain(`${nom} saigne : le duel s’arrête là.`);
  });
});

describe('recitDeLaFenetre : la victoire', () => {
  /** Deux membres touchés (une mort ; une critique et une séquelle), un indemne, deux vaincus, deux objets. */
  const victoire = (pose: Partial<NonNullable<Jeu['pendingVictory']>>) => {
    const groupe = [membre('kurt'), membre('berta', { characteristics: { force: 40, endurance: 50 } }), membre('lotte')];
    return finDuCombat(groupe, [
      { ...structuredClone(groupe[0]), dead: true },
      { ...structuredClone(groupe[1]), critEntriesSuffered: [CRITIQUE], traumas: SEQUELLES },
      structuredClone(groupe[2]),
      vaincu('o1', 'Orc'), vaincu('o2', 'Orc'), vaincu('g1', 'Gobelin'),
    ], { gear: OBJETS, defeated: VAINCUS, ...pose });
  };

  it('titre, pertes, vaincus, butin et geste : chaque zone contient exactement ce que la fenêtre offre', () => {
    const banc = victoire({ xp: { kurt: 20, berta: 20, lotte: 20 }, gold: { gold: 0, silver: 14, brass: 6 } });
    const r = recitDeLaFenetre(banc.getState())!;
    expect(titreDe(r)).toEqual([['Victoire', 'reussite', ['20 PX pour chaque membre', 'Réparti entre les bourses : 14 pistoles 6 sous']]]);
    expect(textes(r['recit.pertes'])).toEqual([
      ['kurt', [['Mort', 'echec']]],
      ['berta', [['Nez cassé', 'echec'], ['Main/bras amputé', 'echec']]],
    ]);
    expect(textes(r['recit.vaincus'])).toEqual(['Orc ×2', 'Gobelin']);
    expect(r['recit.butin'].map((e) => (e.type === 'choix' ? [e.id, e.libelle, e.valeurs.map((v) => [v.libelle, v.detail, v.jeu, v.presse])] : e.type))).toEqual(
      ['L0', 'L1'].map((uid, i) => [`fenetreChoisir@victoire#ligne/"${uid}"`, ['Hache', 'Arc'][i], [
        ['kurt', 'Enc 0 / 6', { type: 'fenetreChoisir', args: ['victoire', 'ligne', uid, 'kurt'] }, false],
        ['berta', 'Enc 0 / 9', { type: 'fenetreChoisir', args: ['victoire', 'ligne', uid, 'berta'] }, false],
        ['lotte', 'Enc 0 / 6', { type: 'fenetreChoisir', args: ['victoire', 'ligne', uid, 'lotte'] }, false],
      ]]),
    );
    expect(r['recit.geste'].map((b) => [b.id, b.libelle, b.jeu])).toEqual([['fenetreFermer@victoire', 'Reprendre', { type: 'fenetreFermer', args: ['victoire'] }]]);
  });

  it('le destinataire choisi de chaque objet est la valeur pressée de son choix, reprenable', () => {
    const banc = victoire({ xp: {}, gold: SANS_ARGENT });
    banc.getState().fenetreChoisir('victoire', 'ligne', 'L0', 'berta');
    banc.getState().fenetreChoisir('victoire', 'ligne', 'L1', 'kurt');
    banc.getState().fenetreChoisir('victoire', 'ligne', 'L1', 'lotte');
    const presses = recitDeLaFenetre(banc.getState())!['recit.butin'].map((e) => (e.type === 'choix' ? e.valeurs.filter((v) => v.presse).map((v) => v.libelle) : e.type));
    expect(presses).toEqual([['berta'], ['lotte']]);
  });

  it('PX inégaux sans argent : un morceau par montant, du plus fort au plus faible, sans morceau d’argent', () => {
    const r = recitDeLaFenetre(victoire({ xp: { kurt: 15, berta: 20, lotte: 20 }, gold: SANS_ARGENT }).getState())!;
    expect(titreDe(r)).toEqual([['Victoire', 'reussite', ['20 PX pour 2 membres', '15 PX pour 1 membre']]]);
  });

  it('un seul montant qui ne touche pas tout l’effectif se dit par son nombre de membres', () => {
    const r = recitDeLaFenetre(victoire({ xp: { berta: 20, lotte: 20 }, gold: SANS_ARGENT }).getState())!;
    expect(titreDe(r)).toEqual([['Victoire', 'reussite', ['20 PX pour 2 membres']]]);
  });

  it('aucune perte, aucun gain : la zone des pertes est vide, le titre sans suite', () => {
    const groupe = [membre('kurt'), membre('berta')];
    const r = recitDeLaFenetre(finDuCombat(groupe, [...groupe.map((h) => structuredClone(h)), vaincu('o1', 'Orc')], { xp: {}, gold: SANS_ARGENT, defeated: [VAINCUS[1]] }).getState())!;
    expect(titreDe(r)).toEqual([['Victoire', 'reussite', []]]);
    expect(r['recit.pertes']).toEqual([]);
    expect(textes(r['recit.vaincus'])).toEqual(['Gobelin']);
  });
});

describe('recitEnScene (MyEdO/game#7875)', () => {
  const lignes = ['c1', 'c2', 'c3'].map((uid) => ({ uid, label: fixtureText('Corde'), transfert: { porteur: 'o1', lot: [{ uid: `o-${uid}`, label: fixtureText('Corde'), kind: 'misc', qualities: [], enc: 1, equipped: false }] } }));
  const hache = { uid: 'h1', label: fixtureText('Hache'), transfert: { porteur: 'o1', lot: [{ uid: 'o-h1', label: fixtureText('Hache'), kind: 'misc', qualities: [], enc: 2, equipped: false }] } };
  const victoire = (pose: Partial<NonNullable<Jeu['pendingVictory']>> = {}) => {
    const groupe = [membre('kurt'), membre('berta')];
    return finDuCombat(groupe, [{ ...structuredClone(groupe[0]), dead: true, critEntriesSuffered: [CRITIQUE] }, structuredClone(groupe[1]), vaincu('o1', 'Orc'), vaincu('o2', 'Orc')], {
      gear: [...lignes, hache] as never, defeated: VAINCUS, xp: { kurt: 20, berta: 20 }, gold: { gold: 1, silver: 4, brass: 0 }, destinataires: { c1: 'berta', c2: 'berta', c3: 'berta' }, ...pose,
    });
  };

  it('les gains, les pertes et les vaincus, chacun une fois ; de qui est mort, sa mort seule', () => {
    const r = recitEnScene(victoire().getState())!;
    expect([r.victoire, r.titre, r.gains.map((g) => [g.nom, g.nombre, g.argent]), r.pertes.map((p) => [p.id, p.mort, p.maux]), r.vaincus?.texte]).toEqual([
      true, 'Victoire', [['Argent', undefined, { gold: 1, silver: 4, brass: 0 }], ['PX pour chacun', 20, undefined]], [['kurt', true, ['Mort']]], 'Orc ×2 et Gobelin',
    ]);
  });
  it('un lot par objets pareils, à qui il est donné, sa charge avant et après, et ce que nul ne porte', () => {
    const { butin } = recitEnScene(victoire().getState())!;
    expect(butin.map((l) => [l.nom, l.nombre, l.laisses])).toEqual([['Corde', 3, 0], ['Hache', 1, 1]]);
    const berta = butin[0].preneurs.find((p) => p.id === 'berta')!;
    expect([berta.nombre, berta.charge.apres - berta.charge.avant]).toEqual([3, 3]);
  });
  it('un homme de main, qui s’équipe de sa solde, n’est pas proposé (CRB 101 l.17)', () => {
    const banc = victoire({ destinataires: {} });
    const noms = () => recitEnScene(banc.getState())!.butin[0].preneurs.map((p) => p.id);
    expect(noms()).toContain('berta');
    banc.recomposer(catalogueAvec({}, { regles: { 'solde-des-hommes-de-main': true } }));
    banc.setState((s) => ({ party: [...s.party.map((h) => ({ ...h, ...(h.id === 'berta' ? { gages: { payeeJusqua: 0 } } : {}) })), membre('chef')] }));
    expect(noms()).not.toContain('berta');
  });
  it('donner un lot en change toutes les lignes ; le partager les répartit', () => {
    const banc = victoire({ destinataires: {} });
    const lot = () => recitEnScene(banc.getState())!.butin[0];
    const jouer = (jeu: { suite: readonly { args: readonly unknown[] }[] } | null) => {
      for (const { args } of jeu!.suite) banc.getState().fenetreChoisir(...(args as Parameters<ReturnType<typeof banc.getState>['fenetreChoisir']>));
    };
    const parts = () => lot().preneurs.map((p) => p.nombre).sort();
    const receveur = lot().preneurs.find((p) => p.jeu)!;
    jouer(receveur.jeu);
    expect([lot().preneurs.find((p) => p.id === receveur.id)!.nombre, lot().laisses]).toEqual([3, 0]);
    jouer(lot().partager);
    expect(parts()).toEqual([1, 2]);
  });
  it('une créature dépecée dit ce que les sacs en gardent, ou qu’elle n’a rien donné ; celle qui reste s’offre encore', () => {
    const banc = victoire({ defeated: ['griffon', 'chimere', 'loup'].map((creatureId) => ({ nom: fixtureText(creatureId), count: 1, creatureId, enVue: true })), harvested: ['griffon', 'chimere'] });
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === 'berta' ? { ...h, items: [{ uid: 'p1', trappingId: 'pieces-de-creature', spec: 'griffon', label: fixtureText('Pièces'), kind: 'misc', qualities: [], enc: 1, qty: 4, equipped: false }] } : h)) }) as never);
    const { vaincus } = recitEnScene(banc.getState())!;
    expect(vaincus!.recoltes).toEqual(['griffon : 4 pièces à vendre dans les sacs.', 'chimere : rien d’utilisable à en tirer.']);
    expect(vaincus!.depecer.map((b) => [b.libelle, b.refus])).toEqual([['Dépecer loup', null]]);
  });
  it('à la défaite, les pertes et le sort du groupe, sans gain ni butin', () => {
    const groupe = [membre('kurt'), membre('berta')];
    const r = recitEnScene(finDuCombat(groupe, [{ ...structuredClone(groupe[0]), dead: true }, { ...structuredClone(groupe[1]), conditions: [{ id: COND.inconscient, value: 1 }] }, debout('orc', 'Orc')]).getState())!;
    expect([r.victoire, r.gains, r.butin, r.pertes.map((p) => p.id).includes('kurt'), r.suite.length > 0]).toEqual([false, [], [], true, true]);
  });
});

describe('recitDeLaFenetre : la défaite', () => {
  it('le titre et sa suite, les pertes du groupe, sans vaincus ni butin ; « Reprendre » ferme la fenêtre', () => {
    const groupe = [membre('kurt'), membre('berta')];
    const etat = finDuCombat(groupe, [...groupe.map((h) => ({ ...structuredClone(h), conditions: [{ id: COND.inconscient, value: 1 }] })), debout('o1', 'Orc')]).getState();
    const r = recitDeLaFenetre(etat)!;
    expect(titreDe(r)).toEqual([['Défaite', 'echec', ['Le combat est perdu, la compagnie reprend pied sur les lieux. Hors de combat : kurt et berta.']]]);
    expect([r['recit.pertes'], r['recit.vaincus'], r['recit.butin']]).toEqual([[], [], []]);
    expect(r['recit.geste'].map((b) => [b.libelle, b.jeu])).toEqual([['Reprendre', { type: 'fenetreFermer', args: ['defaite'] }]]);
    const battle = { ...etat.battle!, raison: { genre: 'elimination' as const } };
    expect(titreDe(recitDeLaFenetre({ ...etat, battle })!), 'l’objectif a un but au sol : ce qui a fini la bataille d’abord (MyEdO/game#5215)')
      .toEqual([['Défaite', 'echec', ['Vous n’avez plus personne au combat.', 'Le combat est perdu, la compagnie reprend pied sur les lieux. Hors de combat : kurt et berta.']]]);
  });

  it('dit les tués, puis les critiques et les séquelles des survivants (MyEdO/game#6891)', () => {
    const groupe = [membre('kurt'), membre('berta')];
    const finit = [{ ...structuredClone(groupe[0]), dead: true }, { ...structuredClone(groupe[1]), conditions: [{ id: COND.inconscient, value: 1 }], critEntriesSuffered: [CRITIQUE], traumas: SEQUELLES }];
    const r = recitDeLaFenetre(finDuCombat(groupe, [...finit, debout('o1', 'Orc')]).getState())!;
    expect(titreDe(r)[0][2]).toEqual(['Le combat est perdu, la compagnie reprend pied sur les lieux. Tués : kurt. Hors de combat : berta. Blessures critiques et séquelles : berta (Nez cassé et Main/bras amputé).']);
  });

  it('sans un survivant, la défaite le dit (MyEdO/game#6891)', () => {
    const groupe = [membre('kurt'), membre('berta')];
    const banc = finDuCombat(groupe, [...groupe.map((h) => ({ ...structuredClone(h), dead: true })), debout('o1', 'Orc')]);
    expect(titreDe(recitDeLaFenetre(banc.getState())!)[0][2]).toEqual(['Le combat est perdu, personne n’en revient. Tués : kurt et berta.']);
  });
});

describe('recitDeLIssue : l’issue figée', () => {
  const issue = (i: IssueDuCombat['issue']): IssueDuCombat => ({ issue: i, issues: null, bilan: [], pas: [], groupe: [], auSol: [], morts: [], destinDepense: {}, sorties: {}, combattants: [], journal: [], faits: [] });
  it.each([
    ['victoire', 'Victoire', 'reussite', 'La route est libre.'],
    ['defaite', 'Défaite', 'echec', null],
    ['impasse', 'Le combat s’enlise', 'neutre', null],
  ] as const)('%s : le titre seul, sa suite, et « Reprendre »', (i, nom, ton, suite) => {
    const r = recitDeLIssue(issue(i), suite);
    expect(titreDe(r)).toEqual([[nom, ton, suite ? [suite] : []]]);
    expect(titreDe(recitDeLIssue({ ...issue(i), bilan: ['Une raison.'] }, suite)), 'le bilan d’abord').toEqual([[nom, ton, ['Une raison.', ...(suite ? [suite] : [])]]]);
    expect([r['recit.pertes'], r['recit.vaincus'], r['recit.butin']]).toEqual([[], [], []]);
    expect(r['recit.geste'].map((b) => [b.libelle, b.jeu])).toEqual([['Reprendre', { finDuCombat: true }]]);
  });
});
