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
import { relanceGratuite } from '../engine/activeFlags';
import { garanti } from '../lib/garanti';
import { effetDeLActivite, joue, prendLesRevenus } from '../engine/effetsDActivite';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { offertASonEdition } from '../data/schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { prixDeLaFiche } from '../engine/qualities/craftEconomy';
import { actorStatus } from '../engine/social';
import { entrainementOptions, cleDEntrainement } from '../engine/apprentissage';
import { orderCatalog } from '../engine/activities';
import { type ActivityDef } from '../engine/equipageDEtape';
import { ACTIVITIES, careers, findTrappingById } from '../data';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { sommeDesModificateursDR, type Combatant } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, poseSansEffet, jetSansEffet, draineCascade } from './cascade.testkit';
import { fabriqueDuCatalogue } from '../engine/ouvrages';
import {
  clore,
  offreALOp,
  outiller,
  pratiquer,
  ouvrageDe,
  expertDeTest,
  chercherUnExpert,
  activiteOuverte,
  issueDActivite,
  idDeLActivite,
} from './interlude.testkit';
import { DESIGNATIONS } from './designations';
import { walkFlow } from '../engine/flowCore';
import { inventionsPlanifiees } from './verdictsDInterlude/inventions';
import { opsDeReussite } from './verdictsDInterlude/cibles';
import { interludeEnVue } from './interludeEnVue';
import { porterAuNiveau } from './monde/planDuNiveau';
import { sourceDeLaGraine } from './rollSeam';
import { refusDeCommande } from './verdictsDInterlude/commande';
import { refusDEntrainement } from './verdictsDInterlude/apprentissage';
import { tableDIntermede, evenementDuJet } from './verdictsDInterlude/tirage';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { cibleDe, evaluateTest } from '../engine/tests';
import { setDesFixes } from '../engine/fixedDie';
import { imposerLesD100 } from './battleRng.testkit';
import { testOuvert } from './testDeScene.testkit';

const DIX_CO = { gold: 10, silver: 0, brass: 0 };

/** Un héros de `careerId`, 1 000 PX ; `progression` absente : le modèle 4e. */
const heros = (careerId: string, progression?: '5e', speciesId = 'humains-reiklander'): Combatant =>
  withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId, careerId, label: 'H', seed: 5277 }), progression, xp: 1000 }, DIX_CO, idsDeTest);

/** Un banc sur `h`, hors intermède, sous les règles `reglesMaison`, les carrières du CRB ouvertes (`carrieres-crb`). */
const bancDe = (h: Combatant, reglesMaison: Parameters<typeof catalogueDuBanc>[0] = {}, catalogue = catalogueDuBanc({ 'carrieres-crb': true, ...reglesMaison })): Banc =>
  ouvrirLeBanc({ graine: 7, desFixes: true, catalogue, etat: { party: [h], screen: 'interlude', bank: [] } });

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
  const a = ACTIVITIES.find((x) => forme(x) && !x.blocked && offertASonEdition(x, edition, catalogueDuProcessus()));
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
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: success ? 10 : 99, success: verdictFixe(success), sl: drFixe(success ? 1 : -2) }));
  banc.actions.jetValider('cascade');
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
  const COMBAT = entree5e((a) => opsDeReussite(a).some((o) => o.op === 'freeReroll' && o.skills?.includes('corps-a-corps')));

  it('sans Test : un Endeavour, et la relance vaut pour un Test de Corps à corps après la clôture, pas pour un autre Test ni à l’intermède', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc);
    pratiquer(banc.getState, lui(banc).id, COMBAT.id);
    expect([activiteOuverte(banc.getState()), accordees(banc) - restantes(banc), (relanceGratuite(lui(banc), 'corps-a-corps', true, undefined) !== undefined)]).toEqual([null, 1, false]);
    clore(banc);
    expect([(relanceGratuite(lui(banc), 'corps-a-corps', true, undefined) !== undefined), (relanceGratuite(lui(banc), 'charme', true, undefined) !== undefined)]).toEqual([true, false]);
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
    pratiquer(banc.getState, lui(banc).id, entree5e(prendLesRevenus).id);
    jouerLeJet(banc, true);
    draineCascade(banc.getState);
    clore(banc);
    expect((relanceGratuite(lui(banc), 'projectiles', true, undefined) !== undefined)).toBe(true);
  });
});

describe('Consult an Expert : l’entrée d’offre portée par qui consulte (CRB 048 l.86-96 ; LDB 23 l.195)', () => {
  const CONSULTER = entree5e((a) => offreALOp(a, 'expertTrouve'));
  /** Le niveau de la Faveur que la branche de réussite doit à l'expert, lu dans la donnée. */
  const NIVEAU = ((): string | undefined => {
    let niveau: string | undefined;
    walkFlow(CONSULTER.flow!, (n) => (n.kind === 'effet' && n.effet.type === 'grantFavor' ? ((niveau = n.effet.niveau), 'stop') : undefined));
    return niveau;
  })();
  /** A, puis B qui consulte : B n'est pas le premier du groupe. */
  const deux = (b: Combatant = heros('soldat-5e', '5e')): Combatant[] => [heros('soldat-5e', '5e'), { ...b, id: 'B', label: 'B' }];
  const banc2 = (b?: Combatant) => ouvrirLeBanc({ graine: 7, desFixes: true, catalogue: catalogueDuBanc({ 'carrieres-crb': true }), etat: { party: deux(b), screen: 'interlude', bank: [] } });
  const hB = (banc: Banc) => banc.getState().party.find((h) => h.id === 'B')!;
  const hA = (banc: Banc) => banc.getState().party.find((h) => h.id !== 'B')!;

  it.each([true, false])('Test secret réussi (%s) ou non : B connaît l’expert, lui doit la Faveur, et a l’Expert Reroll de Savoir ; A rien', (reussi) => {
    expect(NIVEAU, 'témoin : la consultation doit une Faveur').toBeDefined();
    const banc = banc2();
    ouvrir(banc);
    const avant = banc.getState().interlude!.perHero.B.left;
    chercherUnExpert(banc, 'B', CONSULTER.id, reussi);
    expect([hB(banc).expertConnu?.niveau, banc.getState().favors?.map((f) => [f.heroId, f.niveau, f.sens]), (relanceGratuite(hB(banc), 'savoir', true, undefined) !== undefined), avant - banc.getState().interlude!.perHero.B.left])
      .toEqual([3, [['B', NIVEAU, 'due']], true, 1]);
    expect([hA(banc).expertConnu, (relanceGratuite(hA(banc), 'savoir', true, undefined) !== undefined)]).toEqual([undefined, false]);
  });

  it('expert déjà connu de B : sans Test, un Endeavour, la Faveur et la relance sur B', () => {
    const banc = banc2({ ...heros('soldat-5e', '5e'), expertConnu: expertDeTest() });
    ouvrir(banc);
    const avant = banc.getState().interlude!.perHero.B.left;
    pratiquer(banc.getState, 'B', CONSULTER.id);
    expect([testOuvert(banc.getState()), avant - banc.getState().interlude!.perHero.B.left, banc.getState().favors?.map((f) => f.heroId), (relanceGratuite(hB(banc), 'savoir', true, undefined) !== undefined)])
      .toEqual([null, 1, ['B'], true]);
  });
});

describe('Commission : l’expert d’abord, un objet par Endeavour (CRB 048 l.78-84 ; CRB 047 l.47-49)', () => {
  const OBJET = orderCatalog()[0].id;
  const COMMANDE = entree5e(joue('passerCommande'));

  it('héros 5e sans expert : refusée, et le refus le dit', () => {
    const banc = bancDe(heros('soldat-5e', '5e'));
    ouvrir(banc);
    expect(refusDeCommande(banc.getState(), lui(banc).id, OBJET)).toEqual({ motif: 'expertRequis', qui: 'H', activite: COMMANDE.label });
  });

  it('héros 5e qui connaît un expert : la commande part, un Endeavour', () => {
    const banc = bancDe({ ...heros('soldat-5e', '5e'), expertConnu: expertDeTest() });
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

  it('héros 4e : la commande attend l’expert, que Consulter un expert fait connaître (LDB 23 l.118, l.176-182)', () => {
    const commande = entree('4e', joue('passerCommande'));
    const consulter = entree('4e', (a) => !!a.consultationLibre);
    const banc = bancDe(heros('soldat'));
    ouvrir(banc, undefined, 3);
    expect(refusDeCommande(banc.getState(), lui(banc).id, OBJET)).toEqual({ motif: 'expertRequis', qui: 'H', activite: commande.label });
    chercherUnExpert(banc, lui(banc).id, consulter.id, true);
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
  const INVENTER = entree5e(joue('planifierLInvention'));
  const INVENTION = garanti(effetDeLActivite(INVENTER, 'planifierLInvention'), INVENTER.id, 'Effet d’invention');
  const [[RESULTAT, COMPOSANTS]] = Object.entries(INVENTION.recettes);
  const PLAN = INVENTER.flow!.kind === 'test' ? INVENTER.flow!.test.difficulty : undefined;
  const CONSTRUCTION = INVENTION.difficulteDeConstruction;
  const ARTISANAT = entree5e(fabriqueDuCatalogue);
  const composants = COMPOSANTS!.reduce((n, c) => n + toBrass(prixDeLaFiche(findTrappingById(c)!)!), 0);

  /** Un héros 5e Métier (Ingénieur), 200 CO, qui connaît un expert, l'intermède ouvert sur `semaines` semaines. */
  function inventeur(semaines = 2, catalogue?: Catalogue): Banc {
    const h = withBourseMoney({ ...heros('soldat-5e', '5e'), expertConnu: expertDeTest() }, { gold: 200, silver: 0, brass: 0 }, idsDeTest);
    h.skills.push({ id: 'metier', spec: 'ingenieur', characteristic: 'dexterite', advances: 10 });
    const banc = bancDe(outiller(h), {}, catalogue);
    ouvrir(banc, () => undefined, semaines);
    return banc;
  }

  const AUTRE = 'pistolet';
  /** Joue le Test d'Activité en attente, posé au DR `sl`. */
  const jouer = (banc: Banc, sl: number) => {
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: sl < 0 ? 99 : 10, success: verdictFixe(sl >= 0), sl: drFixe(sl) }));
    banc.actions.jetValider('cascade');
  };

  /** Le Plan de l'invention `ouvrage`, au DR `sl`. */
  function planifier(banc: Banc, sl: number, ouvrage = RESULTAT): void {
    pratiquer(banc.getState, lui(banc).id, INVENTER.id, { ouvrage });
    jouer(banc, sl);
  }

  it('le Plan se tente à la Difficulté de son Test, et réussi, le plan est prêt : chaque DR vaut +1 DR, un Endeavour', () => {
    const banc = inventeur();
    pratiquer(banc.getState, lui(banc).id, INVENTER.id, { ouvrage: RESULTAT });
    expect(activiteOuverte(banc.getState())?.difficulty).toBe(PLAN);
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 10, success: verdictFixe(true), sl: drFixe(2) }));
    banc.actions.jetValider('cascade');
    const { aConstruire, drDuPlan, difficulty, id } = ouvrageDe(lui(banc))!.objet!;
    expect([aConstruire, drDuPlan, difficulty, id, accordees(banc) - restantes(banc)]).toEqual([true, 2, CONSTRUCTION, RESULTAT, 1]);
  });

  it.each<[string, (banc: Banc) => void]>([
    ['raté', (banc) => planifier(banc, -1)],
    ['annulé', (banc) => { pratiquer(banc.getState, lui(banc).id, INVENTER.id, { ouvrage: RESULTAT }); banc.actions.jetAnnuler('cascade'); }],
  ])('le Plan %s ne laisse aucun ouvrage', (_cas, jouer) => {
    const banc = inventeur();
    jouer(banc);
    expect(ouvrageDe(lui(banc))).toBeUndefined();
  });

  it.each<[string, (banc: Banc) => void]>([
    ['tiré', (banc) => { imposerLesD100(10); banc.actions.jetLancer('cascade', idDeLActivite(banc.getState())); }],
    ['fixé', (banc) => { setDesFixes(true); imposerLesD100(90); banc.actions.jetLancer('cascade', idDeLActivite(banc.getState())); banc.actions.jetImposerLeResultat('cascade', 10, idDeLActivite(banc.getState())); }],
  ])('le DR du Plan compte au dé %s de la Construction', (_voie, jouer) => {
    const banc = inventeur();
    planifier(banc, 2);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT.id);
    const etape = activiteOuverte(banc.getState())!;
    jouer(banc);
    expect(activiteOuverte(banc.getState())!.sl).toBe(evaluateTest(10, cibleDe(etape)).sl);
  });

  it('le dé 8 sur 8 choisi à la Construction par la Résilience : son DR 0 et les 2 du Plan (LDB 17 l.68)', () => {
    const banc = inventeur();
    planifier(banc, 2);
    pratiquer(banc.getState, lui(banc).id, ARTISANAT.id);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, fortuneDeBase: 1 })) }));
    banc.actions.jetForcerLaReussite('cascade', idDeLActivite(banc.getState()));
    banc.actions.jetImposerLeResultat('cascade', 8, idDeLActivite(banc.getState()));
    const { success, sl } = activiteOuverte(banc.getState())!;
    expect([success, sl]).toEqual([true, 2]);
  });

  it('Construction par l’Artisanat : matériaux au multiple du prix des composants, Difficulté imposée, DR du Plan au Test', () => {
    const banc = inventeur();
    planifier(banc, 2);
    const avant = toBrass(bourseOf(lui(banc)));
    pratiquer(banc.getState, lui(banc).id, ARTISANAT.id);
    const pa = activiteOuverte(banc.getState())!;
    expect([avant - toBrass(bourseOf(lui(banc))), pa.difficulty, sommeDesModificateursDR(pa.modsDR), ouvrageDe(lui(banc))?.objet?.aConstruire]).toEqual([INVENTION.materiaux * composants, CONSTRUCTION, 2, undefined]);
  });

  it('Construction par la Commission : l’invention commandée au multiple du prix des composants, le plan consommé', () => {
    const banc = inventeur();
    planifier(banc, 1);
    const avant = toBrass(bourseOf(lui(banc)));
    expect(DESIGNATIONS.IdDArticle.lire(banc.getState()), 'la clé que l’hôte admet').toContain(RESULTAT);
    banc.actions.commanderLObjet(lui(banc).id, RESULTAT);
    expect([avant - toBrass(bourseOf(lui(banc))), banc.getState().pendingOrders, ouvrageDe(lui(banc))])
      .toEqual([INVENTION.commande * composants, [{ genre: 'commande', heroId: lui(banc).id, articleId: RESULTAT }], undefined]);
  });

  describe('deux inventions menées à la fois', () => {
    const deuxRecettes = () => {
      const livre = livreDe(catalogueDuBanc({ 'carrieres-crb': true }));
      return catalogueDeTest({ ...livre, 'activities.json': livre['activities.json']!.map((a) => (a.id === INVENTER.id && a.flow?.kind === 'test' ? { ...a, flow: { ...a.flow, reussite: { kind: 'effet' as const, effet: { ...INVENTION, recettes: { ...INVENTION.recettes, [AUTRE]: ['corde', 'corde'] } } } } } as typeof a : a)) });
    };
    const ouvrages = (banc: Banc) => lui(banc).ouvrages ?? [];
    /** Les deux plans prêts, `RESULTAT` à 1 DR puis `AUTRE` à 2. */
    const deuxPlans = (): Banc => {
      const banc = inventeur(3, deuxRecettes());
      planifier(banc, 1, RESULTAT);
      planifier(banc, 2, AUTRE);
      return banc;
    };

    it('chacune garde son plan et ses DR, et s’offre à la Commission', () => {
      const banc = deuxPlans();
      const [a, b] = ouvrages(banc);
      expect(a.uid).not.toBe(b.uid);
      expect(ouvrages(banc)).toMatchObject([{ objet: { id: RESULTAT, aConstruire: true, drDuPlan: 1 } }, { objet: { id: AUTRE, aConstruire: true, drDuPlan: 2 } }]);
      expect(inventionsPlanifiees(lui(banc), banc.getState().catalogue).map((p) => [p.uid, p.resultat])).toEqual([[a.uid, RESULTAT], [b.uid, AUTRE]]);
    });

    it('un Plan raté laisse l’autre tel quel', () => {
      const banc = inventeur(3, deuxRecettes());
      planifier(banc, 1, RESULTAT);
      const avant = ouvrages(banc);
      planifier(banc, -1, AUTRE);
      expect(ouvrages(banc)).toEqual(avant);
    });

    it('en construire une, puis l’achever, laisse l’autre en plan', () => {
      const banc = deuxPlans();
      const [a, b] = structuredClone(ouvrages(banc));
      const nes = () => lui(banc).items!.filter((i) => i.trappingId === AUTRE).length;
      const avant = nes();
      pratiquer(banc.getState, lui(banc).id, ARTISANAT.id, { chantier: b.uid });
      const construction = activiteOuverte(banc.getState())!;
      expect([construction.chantier?.uid, sommeDesModificateursDR(construction.modsDR)]).toEqual([b.uid, 2]);
      jouer(banc, 1);
      expect(ouvrages(banc)).toMatchObject([a, { uid: b.uid, fait: 1 }]);
      clore(banc);
      ouvrir(banc);
      pratiquer(banc.getState, lui(banc).id, ARTISANAT.id, { chantier: b.uid });
      jouer(banc, b.cible);
      expect([ouvrages(banc), nes() - avant]).toEqual([[a], 1]);
    });

    it('commander l’une ne retire que son plan', () => {
      const banc = deuxPlans();
      const [, b] = ouvrages(banc);
      banc.actions.commanderLObjet(lui(banc).id, RESULTAT);
      expect([ouvrages(banc), banc.getState().pendingOrders]).toEqual([[b], [{ genre: 'commande', heroId: lui(banc).id, articleId: RESULTAT }]]);
    });
  });

  it('au cœur 5e, un ouvrage dont le total passe sous 0 repart de 0 (CRB 076 l.113)', () => {
    const banc = inventeur(3, catalogueDuJeu5e());
    pratiquer(banc.getState, lui(banc).id, ARTISANAT.id, { ouvrage: AUTRE });
    const cumuls = [2, -5].map((sl) => { pratiquer(banc.getState, lui(banc).id, ARTISANAT.id); jouer(banc, sl); return ouvrageDe(lui(banc))!.fait; });
    expect(cumuls).toEqual([2, 0]);
  });
});

describe('le changement de carrière par l’Activité du livre de base (LDB 23 l.102-106)', () => {
  /** Un soldat 4e au Niveau 3, tout achevé (`acheve`) ou rien. */
  const soldat = (acheve: boolean): Combatant => {
    const h = porterAuNiveau(heros('soldat'), acheve ? 4 : 1, idsDeTest, sourceDeLaGraine, catalogueDuBanc());
    return { ...h, careerLevel: 3, xp: 100 };
  };
  const offres = (banc: Banc) => interludeEnVue(banc.getState())!.heros[0].activites.find((a) => a.id === 'carriere')?.gestes ?? [];
  const vers = (banc: Banc, carriere: string, niveau: number) => offres(banc).find((g) => g.geste.args[1] === carriere && g.geste.args[2] === niveau);
  /** Les Niveaux offerts d'une autre Classe, le prix, puis ce que le geste laisse au héros. */
  const jouer = (acheve: boolean, regles = {}) => {
    const banc = bancDe(soldat(acheve), regles);
    ouvrir(banc);
    const avant = restantes(banc);
    const niveaux = offres(banc).filter((g) => g.geste.args[1] === 'erudit').map((g) => g.geste.args[2]);
    const offre = vers(banc, 'erudit', 3)!;
    banc.actions.changerDeCarriereParActivite(...offre.geste.args as Parameters<Banc['actions']['changerDeCarriereParActivite']>);
    return { niveaux, prix: offre.cout, pris: avant - restantes(banc), h: lui(banc) };
  };

  it.each([[true, 0], [false, 100]])('Niveau achevé : %s, elle coûte %i PX et une Activité, autre Classe ou non, jusqu’au Niveau qu’il tient', (acheve, px) => {
    expect(jouer(acheve)).toMatchObject({ niveaux: [1, 2, 3], prix: { px }, pris: 1, h: { career: 'erudit', careerLevel: 3, xp: 100 - px } });
  });

  it('au-delà de son Niveau, sous la règle du saut', () => {
    expect(jouer(true, { 'progression-saut-de-niveau': true }).niveaux).toEqual([1, 2, 3, 4]);
  });

  it('sans elle, le changement garde son prix et ne prend pas d’Activité', () => {
    const banc = bancDe({ ...soldat(true), xp: 200 });
    ouvrir(banc);
    const avant = restantes(banc);
    banc.actions.changerDeCarriere(lui(banc).id, 'erudit', 1);
    expect([lui(banc).career, lui(banc).xp, avant - restantes(banc)]).toEqual(['erudit', 0, 0]);
  });

  it('hors de l’interlude, le geste se refuse ; sous l’avancement reconnu en jeu, ou au 5e, rien ne s’offre', () => {
    const banc = bancDe(soldat(true));
    banc.actions.changerDeCarriereParActivite(lui(banc).id, 'erudit', 1);
    expect([lui(banc).career, banc.getState().refus?.raison.motif]).toEqual(['soldat', 'changementALIntermede']);
    const reconnu = bancDe(soldat(true), { 'avancement-reconnu-en-jeu': true });
    ouvrir(reconnu);
    const au5e = bancDe(heros('soldat-5e', '5e'));
    ouvrir(au5e);
    expect([offres(reconnu), offres(au5e)]).toEqual([[], []]);
  });
});
