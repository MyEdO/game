/**
 * Les Endeavours du CRB 048 qu'un héros 5e trouve à l'intermède, sans store (#5277 L3b) : changer de carrière ou monter
 * de niveau s'y entreprend, et le geste de fiche hors intermède lui est refusé ; Combat Training et Levy arment une
 * relance de combat pour l'aventure suivante ; Consult an Expert fait connaître l'expert qu'exigent Commission et
 * l'Entraînement d'une Compétence avancée ; rompre une Faveur coûte un Échelon ; un elfe doit un Endeavour au yenlui. Le
 * héros 4e garde les règles du LDB.
 * CRB 048 l.27-37, l.43-45, l.70-96, l.196-206, l.214-220 ; CRB 046 l.19-21, l.47-49 ; CRB 047 l.47-49
 *
 * Les entrées et les rangées se lisent dans la donnée par leur FORME (résolveur, champs), jamais par leur id.
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { prixDeLaFiche } from '../engine/qualities/craftEconomy';
import { actorStatus } from '../engine/social';
import { entrainementOptions, cleDEntrainement, orderCatalog, type ActivityDef } from '../engine/activities';
import { ACTIVITIES, careers, findTrappingById, offertASonEdition } from '../data';
import { freeRerollOf } from '../engine/activeFlags';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, poseSansEffet, jetSansEffet } from './cascade.testkit';
import { fabriqueDuCatalogue } from '../engine/ouvrages';
import { clore, confirmerLeTestDuFlow, offreALOp, outiller, pratiquer, ouvrageDe } from './interlude.testkit';
import { DESIGNATIONS } from './designations';
import { walkFlow } from '../engine/flowCore';
import { opsDeReussite, refusDeCommande, refusDEntrainement, tableDIntermede, evenementDuJet } from './verdictsDInterlude';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { cibleDe, evaluateTest } from '../engine/tests';
import { setDesFixes } from '../engine/fixedDie';
import { imposerLesD100 } from './battleRng.testkit';

const DIX_CO = { gold: 10, silver: 0, brass: 0 };

/** Un héros de `careerId`, 1 000 PX ; `progression` absente : le modèle 4e. */
const heros = (careerId: string, progression?: '5e', speciesId = 'humains-reiklander'): Combatant =>
  withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId, careerId, label: 'H', seed: 5277 }), progression, xp: 1000 }, DIX_CO, idsDeTest);

/** Un banc sur `h`, hors intermède, sous les règles `reglesMaison`, les carrières du CRB ouvertes (`carrieres-crb`). */
const bancDe = (h: Combatant, reglesMaison: Parameters<typeof catalogueDuBanc>[0] = {}): Banc =>
  ouvrirLeBanc({ graine: 7, desFixes: true, catalogue: catalogueDuBanc({ 'carrieres-crb': true, ...reglesMaison }), etat: { party: [h], screen: 'interlude', bank: [] } });

/** L'intermède ouvert sur le banc, chaque dé de table posé par `pose` (sinon sur sa rangée sans effet). */
function ouvrir(banc: Banc, pose: (tableId: string) => number | undefined = () => undefined, semaines = 1): void {
  banc.actions.ouvrirLInterlude(semaines);
  draineEtapes(banc.getState, 80, (e) => (e.table && !e.table.result ? pose(e.table.tableId) ?? jetSansEffet(e.table.tableId) : poseSansEffet(e)));
  expect(banc.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
}

const lui = (banc: Banc) => banc.getState().party[0];
const restantes = (banc: Banc) => banc.getState().interlude!.perHero[lui(banc).id].left;
const accordees = (banc: Banc) => banc.getState().interlude!.perHero[lui(banc).id].granted;

/** L'entrée jouable de l'édition `edition`, de forme `forme`. */
const entree = (edition: '4e' | '5e', forme: (a: ActivityDef) => boolean): ActivityDef => {
  const a = ACTIVITIES.find((x) => forme(x) && !x.blocked && offertASonEdition(x, edition));
  if (!a) throw new Error(`aucune entrée ${edition} de cette forme`);
  return a;
};
const entree5e = (forme: (a: ActivityDef) => boolean): ActivityDef => entree('5e', forme);

/** Le dé de la rangée de la table `tableId` dont une op a la forme `forme`. */
const rangeeDe = (tableId: string, forme: (o: ReturnType<typeof evenementDuJet>['ops'][number]) => boolean): number => {
  const r = (tableDIntermede(tableId).entries as (ReturnType<typeof evenementDuJet> & { min: number })[]).find((x) => x.ops.some(forme));
  if (!r) throw new Error(`${tableId} : aucune rangée de cette forme`);
  return r.min;
};

/** Joue le jet d'Activité en attente, posé à `success`. */
function jouerLeJet(banc: Banc, success: boolean): void {
  banc.actions.jetLancer('activite');
  banc.setState((s) => ({ pendingActivity: { ...s.pendingActivity!, roll: success ? 10 : 99, success: verdictFixe(success), sl: drFixe(success ? 1 : -2) } }));
  banc.actions.jetValider('activite');
}

/** Une autre carrière 5e de la Classe de `careerId` (`meme`) ou d'une autre, ouverte aux humains. */
const autreCarriere = (careerId: string, meme: boolean): string => {
  const classe = careers.find((c) => c.id === careerId)!.class?.id;
  return careers.find((c) => c.id !== careerId && c.id.endsWith('-5e') && c.races?.includes('humain') && (c.class?.id === classe) === meme)!.id;
};

describe('Change Career et Advance Career : des Endeavours, à l’intermède seulement (CRB 048 l.43-45, l.70-72)', () => {
  it('héros 5e hors intermède : le changement de carrière est refusé, ni PX ni carrière ne bougent', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    banc.actions.changerDeCarriere(lui(banc).id, autreCarriere('soldat-5e', true), 1);
    expect([lui(banc).career, lui(banc).xp]).toEqual(['soldat-5e', 1000]);
  });

  it('règle `interlude-avancement-par-endeavour` éteinte : le héros 5e change de carrière hors intermède, pour ses PX', () => {
    const banc = bancDe(heros('soldat-5e', '5e'), { 'interlude-avancement-par-endeavour': false });
    const cible = autreCarriere('soldat-5e', true);
    banc.actions.changerDeCarriere(lui(banc).id, cible, 1);
    expect([lui(banc).career, lui(banc).xp]).toEqual([cible, 900]);
  });

  it('héros 5e à l’intermède : 100 PX dans sa Classe, un Endeavour', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc);
    const cible = autreCarriere('soldat-5e', true);
    banc.actions.changerDeCarriere(lui(banc).id, cible, 1);
    expect([lui(banc).career, lui(banc).xp, accordees(banc) - restantes(banc)]).toEqual([cible, 900, 1]);
  });

  it('héros 5e à l’intermède : 200 PX vers une autre Classe', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc);
    const cible = autreCarriere('soldat-5e', false);
    banc.actions.changerDeCarriere(lui(banc).id, cible, 1);
    expect([lui(banc).career, lui(banc).xp]).toEqual([cible, 800]);
  });

  it('héros 5e : une carrière que la donnée ferme à son Espèce est refusée (maison, CRB 048 l.72)', () => {
    const banc = bancDe(heros('soldat-5e', '5e', 'nains'));
    ouvrir(banc);
    const fermee = careers.find((c) => c.id.endsWith('-5e') && c.races && !c.races.includes('nain'))!.id;
    banc.actions.changerDeCarriere(lui(banc).id, fermee, 1);
    expect([lui(banc).career, lui(banc).xp, restantes(banc)]).toEqual(['soldat-5e', 1000, accordees(banc)]);
  });

  it('héros 4e hors intermède : le changement de carrière reste un geste de fiche (LDB 07 l.137)', () => {
    const banc = bancDe(heros('soldat'));
    const cible = careers.find((c) => c.id !== 'soldat' && !c.id.endsWith('-5e') && c.class?.id === 'guerriers' && c.races?.includes('humain'))!.id;
    banc.actions.changerDeCarriere(lui(banc).id, cible, 1);
    expect(lui(banc).career).toBe(cible);
  });
});

describe('Combat Training et Levy : une relance d’un Test de combat pour l’aventure suivante (CRB 048 l.74-76 ; CRB 046 l.47-49)', () => {
  const COMBAT = entree5e((a) => !!opsDeReussite(a)?.some((o) => o.op === 'freeReroll' && o.competences?.includes('corps-a-corps')));

  it('sans Test : un Endeavour, et la relance vaut pour un Test de Corps à corps après la clôture, pas pour un autre Test ni à l’intermède', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc);
    pratiquer(banc.getState, lui(banc).id, COMBAT.id);
    expect([banc.getState().pendingActivity, accordees(banc) - restantes(banc), freeRerollOf(lui(banc), 'corps-a-corps', true)]).toEqual([null, 1, false]);
    clore(banc);
    expect([freeRerollOf(lui(banc), 'corps-a-corps', true), freeRerollOf(lui(banc), 'charme', true)]).toEqual([true, false]);
  });

  it('cumulable : deux Endeavours, deux relances', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc, () => undefined, 2);
    pratiquer(banc.getState, lui(banc).id, COMBAT.id);
    pratiquer(banc.getState, lui(banc).id, COMBAT.id);
    clore(banc);
    expect((lui(banc).activeEffects ?? []).filter((e) => e.freeReroll)).toHaveLength(2);
  });

  it('Levy : l’Income du Guerrier compte comme Combat Training', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc, (t) => (t === 'evenements-regionaux' ? rangeeDe(t, (o) => o.op === 'revenusDIntermede' && !!o.activitesComptees) : undefined));
    pratiquer(banc.getState, lui(banc).id, entree5e((a) => a.resolver === 'income').id);
    jouerLeJet(banc, true);
    clore(banc);
    expect(freeRerollOf(lui(banc), 'projectiles', true)).toBe(true);
  });
});

describe('Consult an Expert : l’entrée d’offre portée par qui consulte (CRB 048 l.86-96 ; LDB 23 l.197)', () => {
  const CONSULTER = entree5e((a) => offreALOp(a, 'expertTrouve'));
  /** Le niveau de la Faveur que la branche de réussite doit à l'expert, lu dans la donnée. */
  const NIVEAU = ((): string | undefined => {
    let niveau: string | undefined;
    walkFlow(CONSULTER.flow!, (n) => (n.kind === 'effet' && n.effet.type === 'grantFavor' ? ((niveau = n.effet.level), 'stop') : undefined));
    return niveau;
  })();
  /** A, puis B qui consulte : B n'est pas le premier du groupe. */
  const deux = (b: Combatant = heros('soldat-5e', '5e')): Combatant[] => [heros('soldat-5e', '5e'), { ...b, id: 'B', label: 'B' }];
  const banc2 = (b?: Combatant) => ouvrirLeBanc({ graine: 7, desFixes: true, catalogue: catalogueDuBanc({ 'carrieres-crb': true }), etat: { party: deux(b), screen: 'interlude', bank: [] } });
  const hB = (banc: Banc) => banc.getState().party.find((h) => h.id === 'B')!;
  const hA = (banc: Banc) => banc.getState().party.find((h) => h.id !== 'B')!;

  it('réussite au Test de Ragot de B : B connaît l’expert, lui doit la Faveur, et a l’Expert Reroll de Savoir ; A rien', () => {
    expect(NIVEAU, 'témoin : la branche de réussite doit une Faveur').toBeDefined();
    const banc = banc2();
    ouvrir(banc);
    pratiquer(banc.getState, 'B', CONSULTER.id);
    expect([banc.getState().pendingTest?.actorId, banc.getState().pendingTest?.sujet]).toEqual(['B', { skill: { id: 'ragot' } }]);
    confirmerLeTestDuFlow(banc, true, 1);
    expect([hB(banc).expertConnu, banc.getState().favors?.map((f) => [f.heroId, f.level, f.sens]), freeRerollOf(hB(banc), 'savoir', true)])
      .toEqual([true, [['B', NIVEAU, 'due']], true]);
    expect([hA(banc).expertConnu, freeRerollOf(hA(banc), 'savoir', true)]).toEqual([undefined, false]);
  });

  it('échec : ni expert, ni Faveur, ni relance (maison), l’Endeavour dépensé', () => {
    const banc = banc2();
    ouvrir(banc);
    const avant = banc.getState().interlude!.perHero.B.left;
    pratiquer(banc.getState, 'B', CONSULTER.id);
    confirmerLeTestDuFlow(banc, false, -1);
    expect([hB(banc).expertConnu, banc.getState().favors ?? [], freeRerollOf(hB(banc), 'savoir', true), banc.getState().interlude!.perHero.B.left])
      .toEqual([undefined, [], false, avant - 1]);
  });

  it('expert déjà connu de B : sans Test, un Endeavour, la Faveur et la relance sur B', () => {
    const banc = banc2({ ...heros('soldat-5e', '5e'), expertConnu: true });
    ouvrir(banc);
    const avant = banc.getState().interlude!.perHero.B.left;
    pratiquer(banc.getState, 'B', CONSULTER.id);
    expect([banc.getState().pendingTest, avant - banc.getState().interlude!.perHero.B.left, banc.getState().favors?.map((f) => f.heroId), freeRerollOf(hB(banc), 'savoir', true)])
      .toEqual([null, 1, ['B'], true]);
  });
});

describe('Commission : l’expert d’abord, un objet par Endeavour (CRB 048 l.78-84 ; CRB 047 l.47-49)', () => {
  const OBJET = orderCatalog()[0].id;
  const COMMANDE = entree5e((a) => a.resolver === 'commande');

  it('héros 5e sans expert : refusée, et le refus le dit', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc);
    expect(refusDeCommande(banc.getState(), lui(banc).id, OBJET)).toEqual({ motif: 'expertRequis', qui: 'H', activite: COMMANDE.label });
  });

  it('héros 5e qui connaît un expert : la commande part, un Endeavour', () => {
    const banc = bancDe({ ...heros('soldat-5e', '5e'), expertConnu: true });
    ouvrir(banc);
    banc.actions.commanderLObjet(lui(banc).id, OBJET);
    expect([banc.getState().pendingOrders, accordees(banc) - restantes(banc)]).toEqual([[{ genre: 'commande', heroId: lui(banc).id, articleId: OBJET }], 1]);
  });

  it('A Useful Connection : la Commission offerte, chez l’artisan, sans expert ni Endeavour', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc, (t) => (t === 'evenements-de-personnage' ? rangeeDe(t, (o) => o.op === 'activiteOfferte' && (o.activites as readonly string[]).includes(COMMANDE.id)) : undefined));
    banc.actions.commanderLObjet(lui(banc).id, OBJET);
    expect([banc.getState().pendingOrders?.length, restantes(banc)]).toEqual([1, accordees(banc)]);
  });

  it('héros 4e : la commande attend l’expert, que Consulter un expert fait connaître (LDB 23 l.120, l.178-184)', () => {
    const commande = entree('4e', (a) => a.resolver === 'commande');
    const consulter = entree('4e', (a) => !!a.consultationLibre);
    const banc = bancDe(heros('soldat'));
    ouvrir(banc, undefined, 3);
    expect(refusDeCommande(banc.getState(), lui(banc).id, OBJET)).toEqual({ motif: 'expertRequis', qui: 'H', activite: commande.label });
    pratiquer(banc.getState, lui(banc).id, consulter.id);
    confirmerLeTestDuFlow(banc, true, 1);
    const avant = restantes(banc);
    banc.actions.commanderLObjet(lui(banc).id, OBJET);
    expect([banc.getState().pendingOrders, avant - restantes(banc), banc.getState().interlude!.perHero[lui(banc).id].activitesPrises])
      .toEqual([[{ genre: 'commande', heroId: lui(banc).id, articleId: OBJET }], 1, [consulter.id, commande.id]]);
  });
});

describe('Training d’une Compétence avancée : l’expert, sauf Teacher, Teacher! (CRB 048 l.216 ; CRB 046 l.21)', () => {
  const avancee = (h: Combatant) => cleDEntrainement(entrainementOptions(h).find((o) => o.advanced)!);

  it('sans expert : refusé', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc);
    expect(refusDEntrainement(banc.getState(), lui(banc).id, 'entrainement-5e', avancee(lui(banc)))).toEqual({ motif: 'expertRequis', qui: 'H', activite: entree5e((a) => a.id === 'entrainement-5e').label });
  });

  it('Teacher, Teacher! : la période lève l’expert', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc, (t) => (t === 'evenements-regionaux' ? rangeeDe(t, (o) => o.op === 'modificateurDActivite' && !!o.sansExpert) : undefined));
    expect(refusDEntrainement(banc.getState(), lui(banc).id, 'entrainement-5e', avancee(lui(banc)))).toBeNull();
  });
});

describe('Do Me a Favour! : rompre sa parole coûte un Échelon de Statut (CRB 048 l.206)', () => {
  it('héros 5e d’Échelon Argent : Bronze, le Standing et le Niveau restent', () => {
    const banc = bancDe({ ...heros('soldat-5e', '5e'), careerLevel: 2 });
    const avant = actorStatus(lui(banc));
    expect(avant.tier, 'témoin : un héros d’Argent').toBe('argent');
    banc.getState().accorderLaFaveur(lui(banc).id, 'mineure', 'X', 'X', 'due');
    banc.actions.rompreLaFaveur(lui(banc).id, banc.getState().favors![0].id);
    expect([actorStatus(lui(banc)), lui(banc).careerLevel]).toEqual([{ tier: 'bronze', standing: avant.standing }, 2]);
  });
});

describe('Elves and Yenlui : un elfe 5e doit un Endeavour, sans la règle optionnelle du LDB (CRB 048 l.35)', () => {
  it('elfe 5e, règle optionnelle éteinte, une semaine : une Activité de moins', () => {
    const elfe = { ...heros('soldat-5e', '5e'), species: 'hauts-elfes' };
    const humain = heros('soldat-5e', '5e');
    const accordeesA = (h: Combatant) => { const banc = bancDe(h, { 'interlude-devoir-elfique': false }); ouvrir(banc); return accordees(banc); };
    expect(accordeesA(elfe)).toBe(accordeesA(humain) - 1);
  });

  it('sous la règle `yenlui`, l’elfe 5e garde son Activité, l’elfe 4e la doit toujours dès trois semaines (CRB 048 l.37)', () => {
    const accordeesA = (cle: '4e' | '5e', semaines: number, yenlui: boolean) => {
      const banc = bancDe({ ...heros(cle === '5e' ? 'soldat-5e' : 'soldat', cle === '5e' ? cle : undefined), species: 'hauts-elfes' }, { yenlui });
      ouvrir(banc, () => undefined, semaines);
      return accordees(banc);
    };
    expect([accordeesA('5e', 2, false), accordeesA('5e', 2, true)]).toEqual([1, 2]);
    expect([accordeesA('4e', 2, true), accordeesA('4e', 3, true), accordeesA('4e', 3, false)]).toEqual([2, 2, 2]);
  });
});

describe('Invent! : le Plan, puis la Construction par l’Artisanat ou la Commission (CRB 048 l.159-172)', () => {
  const INVENTER = entree5e((a) => !!a.recettes);
  const [[RESULTAT, COMPOSANTS]] = Object.entries(INVENTER.recettes!);
  const PLAN = INVENTER.tests![0].difficulty;
  const CONSTRUCTION = INVENTER.difficulteDeConstruction!;
  const ARTISANAT = entree5e(fabriqueDuCatalogue);
  const composants = COMPOSANTS!.reduce((n, c) => n + toBrass(prixDeLaFiche(findTrappingById(c)!)!), 0);

  /** Un héros 5e Métier (Ingénieur), 200 CO, qui connaît un expert, l'intermède ouvert sur deux semaines. */
  function inventeur(): Banc {
    const h = withBourseMoney({ ...heros('soldat-5e', '5e'), expertConnu: true as const }, { gold: 200, silver: 0, brass: 0 }, idsDeTest);
    h.skills.push({ id: 'metier', spec: 'ingenieur', characteristic: 'dexterite', advances: 10 });
    const banc = bancDe(outiller(h));
    ouvrir(banc, () => undefined, 2);
    return banc;
  }

  /** Le Plan de la recette, jet posé à `success` et `sl`. */
  function planifier(banc: Banc, success: boolean, sl: number): void {
    pratiquer(banc.getState, lui(banc).id, INVENTER.id, { ouvrage: RESULTAT });
    banc.actions.jetLancer('activite');
    banc.setState((s) => ({ pendingActivity: { ...s.pendingActivity!, roll: success ? 10 : 99, success: verdictFixe(success), sl: drFixe(sl) } }));
    banc.actions.jetValider('activite');
  }

  it('le Plan se tente à la Difficulté de son Test, et réussi, le plan est prêt : chaque DR vaut +1 DR, un Endeavour', () => {
    const banc = inventeur();
    pratiquer(banc.getState, lui(banc).id, INVENTER.id, { ouvrage: RESULTAT });
    expect(banc.getState().pendingActivity?.difficulty).toBe(PLAN);
    banc.actions.jetLancer('activite');
    banc.setState((s) => ({ pendingActivity: { ...s.pendingActivity!, roll: 10, success: verdictFixe(true), sl: drFixe(2) } }));
    banc.actions.jetValider('activite');
    const { aConstruire, drDuPlan, difficulty, id } = ouvrageDe(lui(banc))!.objet!;
    expect([aConstruire, drDuPlan, difficulty, id, accordees(banc) - restantes(banc)]).toEqual([true, 2, CONSTRUCTION, RESULTAT, 1]);
  });

  it.each<[string, (banc: Banc) => void]>([
    ['raté', (banc) => planifier(banc, false, -1)],
    ['annulé', (banc) => { pratiquer(banc.getState, lui(banc).id, INVENTER.id, { ouvrage: RESULTAT }); banc.actions.jetAnnuler('activite'); }],
  ])('le Plan %s ne laisse aucun ouvrage', (_cas, jouer) => {
    const banc = inventeur();
    jouer(banc);
    expect(ouvrageDe(lui(banc))).toBeUndefined();
  });

  it.each<[string, (banc: Banc) => void]>([
    ['tiré', (banc) => { imposerLesD100(10); banc.actions.jetLancer('activite'); }],
    ['fixé', (banc) => { setDesFixes(true); imposerLesD100(90); banc.actions.jetLancer('activite'); banc.actions.jetImposerLeResultat('activite', 10); }],
  ])('le DR du Plan compte au dé %s de la Construction', (_voie, jouer) => {
    const banc = inventeur();
    planifier(banc, true, 2);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT.id);
    const { ligne } = banc.getState().pendingActivity!;
    jouer(banc);
    expect(banc.getState().pendingActivity!.sl).toBe(evaluateTest(10, cibleDe(ligne)).sl + 2);
  });

  it('le dé 8 sur 8 choisi à la Construction par la Résilience : son DR 0 et les 2 du Plan (LDB 17 l.68)', () => {
    const banc = inventeur();
    planifier(banc, true, 2);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT.id);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, fortuneDeBase: 1 })) }));
    banc.actions.jetForcerLaReussite('activite');
    banc.actions.jetImposerLeResultat('activite', 8);
    const { success, sl } = banc.getState().pendingActivity!;
    expect([success, sl]).toEqual([true, 2]);
  });

  it('Construction par l’Artisanat : matériaux au multiple du prix des composants, Difficulté imposée, DR du Plan au Test', () => {
    const banc = inventeur();
    planifier(banc, true, 2);
    const avant = toBrass(bourseOf(lui(banc)));
    pratiquer(banc.getState, lui(banc).id, ARTISANAT.id);
    const pa = banc.getState().pendingActivity!;
    expect([avant - toBrass(bourseOf(lui(banc))), pa.difficulty, pa.dr, ouvrageDe(lui(banc))?.objet?.aConstruire]).toEqual([INVENTER.materiauxDeConstruction! * composants, CONSTRUCTION, 2, undefined]);
  });

  it('Construction par la Commission : l’invention commandée au multiple du prix des composants, le plan consommé', () => {
    const banc = inventeur();
    planifier(banc, true, 1);
    const avant = toBrass(bourseOf(lui(banc)));
    expect(DESIGNATIONS.IdDArticle.lire(banc.getState()), 'la clé que l’hôte admet').toContain(RESULTAT);
    banc.actions.commanderLObjet(lui(banc).id, RESULTAT);
    expect([avant - toBrass(bourseOf(lui(banc))), banc.getState().pendingOrders, ouvrageDe(lui(banc))])
      .toEqual([INVENTER.commandeDeConstruction! * composants, [{ genre: 'commande', heroId: lui(banc).id, articleId: RESULTAT }], undefined]);
  });
});
