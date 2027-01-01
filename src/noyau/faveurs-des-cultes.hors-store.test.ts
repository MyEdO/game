/**
 * Les faveurs d'Atharti, de Khaine et de Slaanesh aux Elfes, et la folie de Khaine. HEPG 48 l.29, l.33 ; HEPG 49 l.23, l.45
 * Chaque mécanique qu'elles emploient joue aussi sur une entrée de fixture que le code ne connaît pas.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';
import { gainCorruption } from './corruptionFlow';
import { aLEffetDurable, auLieuDeCulte, CULTE, toutJouer, traitsEnvers } from './cultes.testkit';
import { lesDesA } from './battleRng.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { createHero } from '../engine/character';
import { dayIndex, fromDate, MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { sortieDeRencontre } from '../engine/persistence';
import { isFrenzyCapable } from '../engine/psychology';
import { varierLaReserve } from '../engine/talentEffects';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { corruptionDue } from './corruptionDue.testkit';
import { cascadeDuTest, idDuTest, testOuvert } from './testDeScene.testkit';

const source = { book: 'LDB', page: 0 };
const ELFE = 'hauts-elfes';
const HUMAIN = 'humains-reiklander';
const heros = (speciesId: string, prie = true): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId, careerId: 'soldat', label: speciesId, seed: 1 });
  if (prie) h.skills.push({ id: 'priere', characteristic: 'sociabilite', advances: 10 });
  return h;
};
const effet = (on: string, ...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops } });
const lire = (banc: Banc, id: string): Combatant => banc.getState().battle?.combatants.find((c) => c.id === id) ?? banc.getState().party.find((c) => c.id === id)!;
const op = (banc: Banc, c: Combatant, ...ops: object[]) =>
  applyOps(c, ops as GameOp[], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue, now: banc.getState().gameTime });

const VEILLEE = 'veillee-de-fixture';
const PACTE = 'pacte-de-fixture';
const INVOCATION = 'invocation-de-fixture';
poserLeDataset('lieuxServices', (livre) => [...livre, {
  id: VEILLEE, type: 'lieux-services', label: 'Veillée de fixture', icon: 'foi/chapelle', source,
  offres: [{ id: 'veiller', label: 'Veiller', flow: { kind: 'choix', invite: 'Veiller', chacunParmi: ['humain'], options: [{ id: 'oui', label: 'Oui', flow: effet('heros',
    { op: 'corruptionExposure', parade: { skill: { id: 'calme' }, difficulty: 'facile' } },
    { op: 'effetsDeclenches', effects: [{ trigger: 'onEtatPsychologique', psychType: 'peur', on: 'soi', flow: effet('target', { op: 'gainResource', resource: 'determination', amount: 1 }) }] }) }, { id: 'non', label: 'Non' }] } }],
} as never]);
poserLeDataset('regles', (livre) => [...livre, {
  id: PACTE, type: 'regles', label: 'Pacte de fixture', source,
  faveurDuPacte: { onlyGroups: ['humain'], skills: ['calme'], dr: 3, align: 'nurgle', effet: 'souille', effects: [{ trigger: 'onHorloge', tousLes: { jours: 1 }, on: 'soi', flow: effet('target', { op: 'corruptionExposure', niveau: 'mineure', nature: 'physique', align: 'nurgle' }) }] },
} as never]);
poserLeDataset('reglesOptionnelles', (livre) => [...livre, {
  id: INVOCATION, type: 'reglesOptionnelles', label: 'Invocation de fixture', citation: 'LDB', source, group: 'Psychologie', kind: 'flag', default: false,
  effects: [{ trigger: 'onCombatStart', on: 'soi', flow: effet('target', { op: 'grantPsychTrait', psychType: { id: 'prejuge' }, groupeAdverse: true, remplacant: { id: 'animosite' } }) }],
} as never]);

describe('La prière à Khaine avant un combat (HEPG 49 l.45)', () => {
  /** Un Elfe et un humain en combat sous `regle`, tout Test tranché par `reussi`. */
  function combat(regle: string | null, reussi: (skill: string | undefined) => boolean, elfe = heros(ELFE), repond: 'oui' | 'non' = 'oui') {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(regle ? { [regle]: true } : {}) });
    const humain = heros(HUMAIN);
    banc.setState({ screen: 'campaign', party: [elfe, humain] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    const joue = toutJouer(banc, ({ skill }) => reussi(skill), () => repond);
    return { banc, elfe: elfe.id, humain: humain.id, joue, prieres: joue.tests.filter(([, s]) => s === 'priere').map(([id]) => id) };
  }

  it('réussie, puis Calme raté : la Détermination de ce combat, et l’Animosité envers le Groupe adverse', () => {
    const avant = heros(ELFE).resolve!;
    const { banc, elfe, prieres } = combat('priere-a-khaine', (s) => s === 'priere');
    expect(prieres).toEqual([elfe]);
    expect([lire(banc, elfe).resolve, traitsEnvers(lire(banc, elfe), 'animosite').length, traitsEnvers(lire(banc, elfe), 'haine')]).toEqual([avant + 1, 1, []]);
    expect(sortieDeRencontre(banc.getState().party[0], lire(banc, elfe), []).resolve).toBe(avant);
  });

  it('la seconde fois, la Haine remplace l’Animosité, et une troisième n’y ajoute rien', () => {
    const elfe = combat('priere-a-khaine', (s) => s === 'priere');
    const porte = (c: Combatant) => [traitsEnvers(c, 'animosite').length, traitsEnvers(c, 'haine').length];
    const suivant = (c: Combatant) => { const r = combat('priere-a-khaine', (s) => s === 'priere', { ...heros(ELFE), psychTraits: structuredClone(c.psychTraits) }); return lire(r.banc, r.elfe); };
    const deux = suivant(lire(elfe.banc, elfe.elfe));
    expect([porte(deux), porte(suivant(deux))]).toEqual([[0, 1], [0, 1]]);
  });

  it('réussie, puis Calme réussi : la Détermination sans Animosité', () => {
    const { banc, elfe } = combat('priere-a-khaine', () => true);
    expect([lire(banc, elfe).resolve, traitsEnvers(lire(banc, elfe), 'animosite')]).toEqual([heros(ELFE).resolve! + 1, []]);
  });

  it('ratée, déclinée ou la règle éteinte : rien', () => {
    const rien = [heros(ELFE).resolve, []];
    const issue = ({ banc, elfe }: ReturnType<typeof combat>) => [lire(banc, elfe).resolve, traitsEnvers(lire(banc, elfe), 'animosite')];
    expect(issue(combat('priere-a-khaine', () => false))).toEqual(rien);
    const declinee = combat('priere-a-khaine', () => true, heros(ELFE), 'non');
    expect([declinee.prieres, issue(declinee)]).toEqual([[], rien]);
    expect(combat(null, () => true).prieres).toEqual([]);
  });

  it('fixture : une autre paire de Traits, donnée à tous, sans Test', () => {
    const { banc, elfe, humain } = combat(INVOCATION, () => true);
    expect([elfe, humain].map((id) => traitsEnvers(lire(banc, id), 'prejuge').length)).toEqual([1, 1]);
  });
});

describe('Le rituel d’Atharti (HEPG 48 l.33)', () => {
  const auRituel = (kind = 'culte-d-atharti', offre = 'priere-rituelle-a-atharti') => {
    const banc = auLieuDeCulte(kind, [heros(HUMAIN), heros(ELFE), heros('elfes-sylvains')]);
    const ids = banc.getState().party.map((h) => h.id);
    banc.getState().prendreLOffre(CULTE, offre);
    return { banc, ids, joue: toutJouer(banc, () => true, (id) => (id === ids[2] ? 'non' : 'oui')) };
  };
  /** Le gain de `n` Points que doit `id`, tout Test tranché `reussi`. */
  const gagner = (banc: Banc, id: string, n: number, align: 'slaanesh' | 'nurgle' | undefined, reussi: boolean) => {
    gainCorruption(banc.getState, banc.setState, lire(banc, id), n, { align });
    const avant = lire(banc, id).corruption ?? 0;
    const joue = toutJouer(banc, () => reussi);
    return { avant, joue, apres: lire(banc, id).corruption ?? 0 };
  };

  it('seul l’Elfe qui le veut le prend : l’humain n’est pas interrogé, et n’en tire rien', () => {
    const { banc, ids: [humain, haut, sylvain], joue } = auRituel();
    expect(joue.questions).toEqual([haut, sylvain]);
    expect([humain, haut, sylvain].map((id) => gagner(banc, id, 1, 'slaanesh', true).apres)).toEqual([1, 0, 1]);
  });

  it('Prière réussie : ni Point ni Test de seuil ; ratée : le gain, plus les DR d’échec, au total du seuil', () => {
    const { banc, ids: [, haut] } = auRituel();
    const pare = gagner(banc, haut, 20, 'slaanesh', true);
    expect([pare.avant, pare.apres, pare.joue.tests, lire(banc, haut).mutations ?? []]).toEqual([0, 0, [[haut, 'priere']], []]);
    gainCorruption(banc.getState, banc.setState, lire(banc, haut), 1, { align: 'slaanesh' });
    const etape = banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor];
    const dr = Math.floor(etape.target! / 10) - 9;
    toutJouer(banc, () => false);
    expect(dr).toBeLessThan(0);
    expect(lire(banc, haut).corruption).toBe(1 - dr);
  });

  it('un gain d’une autre Puissance, ou d’aucune, ne se pare pas', () => {
    const { banc, ids: [, haut] } = auRituel();
    for (const align of ['nurgle', undefined] as const) expect(gagner(banc, haut, 1, align, true).joue.tests).toEqual([]);
    expect(lire(banc, haut).corruption).toBe(2);
  });

  it('le lendemain, le rituel ne protège plus', () => {
    const { banc, ids: [, haut] } = auRituel();
    banc.getState().avancerLeTemps(MINUTES_PER_DAY + 1);
    toutJouer(banc, () => true);
    expect(gagner(banc, haut, 1, 'slaanesh', true).joue.tests).toEqual([]);
  });

  it('fixture : un autre Groupe, une autre Compétence, toute Puissance, l’échec sans aggravation, un autre état psychologique', () => {
    const { banc, ids: [humain], joue } = auRituel(VEILLEE, 'veiller');
    expect(joue.questions).toEqual([humain]);
    const gain = gagner(banc, humain, 1, undefined, false);
    expect([gain.joue.tests, gain.apres]).toEqual([[[humain, 'calme']], 1]);
    varierLaReserve(lire(banc, humain), 'determination', -1);
    const apres = (type: string) => { op(banc, lire(banc, humain), { op: 'beginPsych', psychType: { id: type }, sourceId: 'src' }); return lire(banc, humain).resolve; };
    const avant = lire(banc, humain).resolve!;
    expect([apres('terreur'), apres('peur')]).toEqual([avant, avant + 1]);
  });
});

describe('Le Sombre Pacte des Elfes (HEPG 48 l.29)', () => {
  /** La relance d'un Test de `skill` par le Sombre Pacte de `speciesId`, au même dé qu'un porteur sans faveur. */
  function pactiser(speciesId: string, skill: string) {
    const h = { ...heros(speciesId), fortune: 0 };
    const banc = ouvrirLeBanc({ etat: { party: [h] } });
    const debut = fromDate({ annee: 2512, mois: 'pflugzeit', jour: 10, heure: 12, minute: 0 });
    banc.setState({ gameTime: debut, lastUpkeepDay: dayIndex(debut), pendingCascade: cascadeDuTest({
      sujet: { ...TESTE_DE_TEST, skill: { id: skill } }, actorId: h.id, label: 'Test', skillValue: 40, difficulty: 'intermediaire', requireSL: 0, target: 40,
      roll: 95, sl: drFixe(-6), success: verdictFixe(false), isDouble: false, onSuccess: [], onFailure: [],
    } as never) });
    lesDesA(5, 21, () => banc.actions.jetPactiser('cascade', idDuTest(banc.getState())));
    const { roll, sl } = testOuvert(banc.getState())!;
    banc.setState({ pendingCascade: null });
    return { banc, id: h.id, roll, sl: Number(sl), corruption: lire(banc, h.id).corruption };
  }
  const nuit = (banc: Banc) => {
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const pc = corruptionDue(banc.getState());
    return pc && [pc.niveau, pc.align];
  };

  it('la relance d’un Test de séduction gagne 2 DR, et la nuit suivante expose l’Elfe à Slaanesh, une fois', () => {
    const temoin = pactiser(HUMAIN, 'charme');
    const elfe = pactiser(ELFE, 'charme');
    expect([elfe.roll, elfe.sl - temoin.sl, elfe.corruption]).toEqual([temoin.roll, 2, 1]);
    expect(aLEffetDurable(lire(elfe.banc, elfe.id), 'songes-corrupteurs')).toBe(true);
    expect(nuit(elfe.banc)).toEqual(['mineure', 'slaanesh']);
    elfe.banc.setState({ pendingCascade: null, suspendedCascades: [] });
    expect([aLEffetDurable(lire(elfe.banc, elfe.id), 'songes-corrupteurs'), nuit(elfe.banc)]).toEqual([false, null]);
  });

  it('hors de l’art, du vice et de la séduction, ou pour un autre peuple : le Pacte de tous', () => {
    const elfe = pactiser(ELFE, 'esquive');
    const humain = pactiser(HUMAIN, 'charme');
    for (const p of [elfe, humain]) expect([p.sl, p.corruption, nuit(p.banc)]).toEqual([2, 1, null]);
  });

  it('fixture : une autre faveur, à un autre peuple, sous une autre Puissance', () => {
    const p = pactiser(HUMAIN, 'calme');
    expect([p.sl, nuit(p.banc)]).toEqual([5, ['mineure', 'nurgle']]);
  });
});

describe('La folie de Khaine (HEPG 49 l.23)', () => {
  /** Un `speciesId` au score `score` de yenlui, le mois passé sous `yenlui`, son Test de Calme tranché `reussi`. */
  function moisPasse(speciesId: string, score: number, reussi: boolean, yenlui = true) {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ yenlui }) });
    const debut = fromDate({ annee: 2512, mois: 'pflugzeit', jour: 10, heure: 12, minute: 0 });
    const h = heros(speciesId);
    h.jauges = { yenlui: { score, depuis: debut } } as never;
    banc.setState({ gameTime: debut, lastUpkeepDay: dayIndex(debut), party: [h] });
    banc.getState().avancerLeTemps(40 * MINUTES_PER_DAY);
    const { tests } = toutJouer(banc, () => reussi);
    const lui = lire(banc, h.id);
    return [tests.filter(([, s]) => s === 'calme').length > 0, !!lui.traits?.some((t) => t.id === 'aeskhaine'), isFrenzyCapable(lui)];
  }

  it('l’elfe resté Sombre au terme du mois et qui rate son Calme devient Aeskhaine', () => {
    expect(moisPasse(ELFE, -1, false)).toEqual([true, true, true]);
    expect(moisPasse(ELFE, -1, true)).toEqual([true, false, false]);
  });

  it('ni l’elfe sans penchant, ni l’humain, ni sans la règle', () => {
    const cas: Parameters<typeof moisPasse>[] = [[ELFE, 0, false], [HUMAIN, -1, false], [ELFE, -1, false, false]];
    for (const c of cas) expect(moisPasse(...c)).toEqual([false, false, false]);
  });
});
