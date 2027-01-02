/**
 * L'Ivresse jouée par le noyau, sur un Tableau d'Ivresse de fixture : la rangée « Mouvement ou Action » ouvre le choix au
 * tour du porteur, sans Test (#6181, LDB 09 l.479 ; CRB 028 l.222) ; la rangée du réveil joue son Test à l'échéance de
 * l'ivresse (LDB 09 l.481 ; CRB 028 l.224) ; au cœur 5e, la gueule de bois du Carousing se joue deux heures après le
 * dernier verre (CRB 028 l.214) ; le bonus de Stinking Drunk ne vaut qu'au Test qui résiste à la Peur (CRB 028 l.220).
 */
import { describe, it, expect, afterEach } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { heroFaceAUnEnnemi, MELEE } from './combatDeTest.testkit';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { openScriptedPsych } from './encounterPsychFlow';
import { rollLine } from './ligneDeJet';
import { seedBattleRng } from './battleRng';
import { setCadence } from '../engine/cadence';
import { testScene } from '../scenes/scene.testkit';
import type { OpsCtx } from '../engine/ops/contexte';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { stacks } from '../engine/pionsDEtat';
import { applyRecoveryDay } from '../engine/rest';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { cibleDe, jeterLeDe } from '../engine/tests';
import { jetDeLaRangee } from './jetDeLEtape';
import { isDrunk } from '../engine/drunkenness';
import type { Combatant } from '../engine/types';
import { issueDeMarge } from '../engine/issueDeTest';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { poserLInventaire } from '../engine/items/pose';

type Rangee = NonNullable<LivreDeTest['drunkenness.json']>['entries'][number];

/** Le Test du réveil : raté, l'État Empoisonné. */
const REVEIL: Rangee = {
  id: 'reveil', label: 'Réveil', issue: 'blackout', min: 9, max: 10,
  ops: [{ op: 'atExpiry', flow: {
    kind: 'test', test: { skill: { id: 'resistance-a-l-alcool' }, difficulty: 'intermediaire', label: 'Réveil', stake: { key: { dataset: 'flux', kind: 'ivresse-reveil' } } },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'empoisonne' }, value: 1 }] } },
  } }],
};
const RANGEES: Rangee[] = [
  { id: 'courage', label: 'Courage', issue: 'bravoure', min: 1, max: 4, ops: [{ op: 'testMod', amount: 2, unite: 'dr', contexte: 'psych', psychTypes: ['peur'] }] },
  { id: 'vertige', label: 'Vertige', issue: 'staggering', min: 5, max: 8, ops: [{ op: 'mouvementOuAction' }] },
  REVEIL,
];
/** La gueule de bois du Carousing : un Exténué de 12 – Bonus d'Endurance heures. */
const GUEULE_5E: NonNullable<LivreDeTest['drunkenness.json']>['gueuleDeBois'] = { kind: 'effet', effet: { type: 'ops', ops: [
  { op: 'condition', id: { id: 'extenue' }, value: 1, durationHours: { sum: [12, { times: { of: { bonusOf: 'endurance' }, facteur: -1 } }] } },
] } };
const TABLEAU: NonNullable<LivreDeTest['drunkenness.json']> = {
  id: 'ivresse', type: 'drunkenness', label: 'Ivresse du témoin', die: { n: 1, sides: 10 }, source: { book: 'livre-de-base' },
  characteristics: ['capacite-de-combat', 'capacite-de-tir', 'agilite', 'dexterite', 'intelligence'], malusParEchec: -10, echecsComptes: 3,
  gueuleDeBois: { kind: 'sequence', etapes: [] }, entries: RANGEES,
  variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e' }, gueuleDeBois: GUEULE_5E, echecQuiEnivre: -5, heuresApresBoire: 2, entries: RANGEES }],
};
/** `fond` et le Tableau d'Ivresse du témoin. */
const avecLeTableau = (fond: Catalogue): Catalogue => catalogueDeTest({ ...livreDe(fond), 'drunkenness.json': TABLEAU });

let banc: Banc;
afterEach(() => setCadence('manuel'));

const g = () => banc.getState();
const ctxDe = (q: Partial<OpsCtx> = {}): OpsCtx => ({ auteurId: null, idNeuf: idsDeTest, catalogue: g().catalogue, ...q });
/** `c` Ivre d'emblée pour `heures`, sur la rangée du d10 `de`, à l'heure de la partie. */
const ivre = (c: Combatant, de: number, heures: number) => opsAuxDes(c, [{ op: 'intoxicate', ivre: true, durationHours: heures }], ctxDe({ now: g().gameTime }), deFixe(de));

function buveur(endurance = 30): Combatant {
  return combattantDeTest({
    id: 'h1', label: 'Buveur', camp: 'groupe', conditions: [], activeEffects: [], advantage: elanFixe(0), wounds: blessuresDeBase(12),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  });
}

describe('« Mouvement ou Action » : le choix au tour du porteur, sans Test (#6181 ; LDB 09 l.479 ; CRB 028 l.222)', () => {
  it('le tour du porteur s’ouvre sur l’étape de choix, sans Test d’Action', () => {
    banc = ouvrirLeBanc({ catalogue: avecLeTableau(catalogueDuBanc(SANS_DEROUTE)) });
    seedBattleRng(7);
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    ivre(g().battle!.combatants.find((c) => c.id === H.id)!, 5, 1);
    deDeCombat(100);
    ouvrirLeTourSuivant(banc, E.id, H.id);
    banc.abandonner();
    const etapes = (g().pendingCascade?.participants ?? []).filter((s) => s.actorId === H.id).map((s) => s.kind);
    expect(etapes).toEqual(['choixDAgir']);
  });
});

describe('la rangée du réveil joue son Test à l’échéance de l’ivresse (LDB 09 l.481 ; CRB 028 l.224)', () => {
  it('Ivre une heure : rien avant, puis l’ivresse part et le Test raté pose l’Empoisonné', () => {
    banc = ouvrirLeBanc({ catalogue: avecLeTableau(catalogueDuBanc()) });
    const h = buveur();
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [h], gameTime: 8 * 60, lastUpkeepDay: 0, lastNightDay: 0 });
    ivre(h, 9, 1);
    g().avancerLeTemps(59);
    expect([isDrunk(g().party[0]), g().pendingCascade]).toEqual([true, null]);
    g().avancerLeTemps(1);
    expect(isDrunk(g().party[0])).toBe(false);
    avanceEtapeCascade(g, () => 100);
    expect(stacks(g().party[0], 'empoisonne', g().catalogue)).toBe(1);
  });
});

describe('cœur 5e — la gueule de bois du Carousing (CRB 028 l.212-214)', () => {
  it('deux verres ratés : STINKING DRUNK ; deux heures après le dernier, l’ivresse part et l’Exténué de 12 – BE heures se pose', () => {
    banc = ouvrirLeBanc({ catalogue: avecLeTableau(catalogueDuJeu5e()) });
    const h = buveur(30);
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [h], gameTime: 8 * 60, lastUpkeepDay: 0, lastNightDay: 0 });
    const boire: GameOp[] = [{ op: 'intoxicate' }];
    opsAuxDes(h, boire, ctxDe({ issue: issueDeMarge(-1), now: g().gameTime }), deFixe(1));
    g().avancerLeTemps(30);
    opsAuxDes(g().party[0], boire, ctxDe({ issue: issueDeMarge(-1), now: g().gameTime }), deFixe(1));
    expect(isDrunk(g().party[0])).toBe(true);
    const entrees = capterLesEntrees(banc);
    g().avancerLeTemps(119);
    expect(isDrunk(g().party[0])).toBe(true);
    g().avancerLeTemps(1);
    expect(isDrunk(g().party[0])).toBe(false);
    expect(entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' ? [[e.fait.id, e.fait.valeur, e.fait.duree]] : []))).toEqual([['extenue', 1, { minutes: 9 * 60 }]]);
  });

  /** Un buveur de Bonus d'Endurance 3, Exténué de ses deux verres ratés, sa gueule de bois de 9 heures ouverte. */
  function cuve(): Combatant {
    banc = ouvrirLeBanc({ catalogue: avecLeTableau(catalogueDuJeu5e()) });
    const h = buveur(30);
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [h], gameTime: 8 * 60, lastUpkeepDay: 0, lastNightDay: 0 });
    for (let verre = 0; verre < 2; verre++) opsAuxDes(h, [{ op: 'intoxicate' }], ctxDe({ issue: issueDeMarge(-1), now: g().gameTime }), deFixe(1));
    g().avancerLeTemps(120);
    return g().party[0];
  }
  const extenues = () => stacks(g().party[0], 'extenue', g().catalogue);

  it('déjà Exténué de deux verres : la gueule de bois seule part au bout de ses 9 heures', () => {
    cuve();
    expect(extenues()).toBe(3);
    g().avancerLeTemps(9 * 60 - 1);
    expect(extenues()).toBe(3);
    g().avancerLeTemps(1);
    expect(extenues()).toBe(2);
  });

  it('une nuit de repos ôte les Exténués des verres, jamais la gueule de bois avant son échéance', () => {
    const h = cuve();
    applyRecoveryDay(h, null, [], g().catalogue);
    expect(extenues()).toBe(1);
  });

  it('un remède qui ôte tout Exténué ôte aussi la gueule de bois', () => {
    const h = cuve();
    opsAuxDes(h, [{ op: 'removeCondition', id: { id: 'extenue' }, all: true }], ctxDe(), deFixe(1));
    expect(extenues()).toBe(0);
  });
});

describe('cœur 4e — la gueule de bois ne se retire pas avant son échéance (LDB 09 l.483)', () => {
  const GUEULE_4E: GameOp = {
    op: 'condition', id: { id: 'extenue' }, value: 1, durationHours: { minimum: 1, of: { sum: [5, { times: { of: { dr: true }, facteur: -1 } }] } },
    lockedUntil: { kind: 'not', of: { kind: 'always' } },
  };
  const extenues = () => stacks(g().party[0], 'extenue', g().catalogue);
  /** Un héros à 3 Points de Détermination, à huit heures, sous la gueule de bois d'un Test à +2 DR : trois heures. */
  function gueule(): void {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
    const h = { ...buveur(), resolve: 3 };
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [h], gameTime: 8 * 60, lastUpkeepDay: 0, lastNightDay: 0 });
    opsAuxDes(h, [GUEULE_4E], ctxDe({ issue: issueDeMarge(2), now: g().gameTime }), deFixe(1));
  }
  const determination = () => g().depenserLaDetermination('h1', 'retirerUnEtat', 'extenue');

  it('ni la Détermination, ni un remède, ni le repos ne l’ôtent ; elle part au bout de ses trois heures', () => {
    gueule();
    determination();
    opsAuxDes(g().party[0], [{ op: 'removeCondition', id: { id: 'extenue' }, all: true }], ctxDe(), deFixe(1));
    applyRecoveryDay(g().party[0], null, [], g().catalogue);
    expect([extenues(), g().party[0].resolve], 'le Point refusé n’est pas dépensé').toEqual([1, 3]);
    g().avancerLeTemps(3 * 60 - 1);
    expect(extenues()).toBe(1);
    g().avancerLeTemps(1);
    expect(extenues()).toBe(0);
  });

  it('un Exténué libre à côté d’elle se retire, elle reste', () => {
    gueule();
    opsAuxDes(g().party[0], [{ op: 'condition', id: { id: 'extenue' }, value: 1 }], ctxDe(), deFixe(1));
    determination();
    expect([extenues(), g().party[0].resolve]).toEqual([1, 2]);
    determination();
    expect([extenues(), g().party[0].resolve]).toEqual([1, 2]);
  });
});

describe('Ivre et Sonné pour –DR heures (CRB 031 l.89)', () => {
  const heures = { times: { of: { dr: true }, facteur: -1 } } as const;
  const RACINE: GameOp[] = [
    { op: 'intoxicate', ivre: true, durationHours: heures },
    { op: 'condition', id: { id: 'sonne' }, value: 0, valueParDR: { every: 1, amount: 1, enCasDEchec: true }, carried: true, durationHours: heures },
  ];
  /** Un buveur de Bonus d'Endurance `be`, à huit heures. */
  function attable(be: number): void {
    banc = ouvrirLeBanc({ catalogue: avecLeTableau(catalogueDuJeu5e()) });
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [buveur(be * 10)], gameTime: 8 * 60, lastUpkeepDay: 0, lastNightDay: 0 });
  }
  const macher = (sl: number) => opsAuxDes(g().party[0], RACINE, ctxDe({ issue: issueDeMarge(sl), now: g().gameTime }), deFixe(1));
  const verreRate = () => opsAuxDes(g().party[0], [{ op: 'intoxicate' }], ctxDe({ issue: issueDeMarge(-1), now: g().gameTime }), deFixe(1));
  const nb = (id: 'sonne' | 'inconscient') => stacks(g().party[0], id, g().catalogue);
  const etat = () => [isDrunk(g().party[0]), nb('sonne')];

  it('trois Sonnés et l’ivresse durent trois heures, que le journal dit', () => {
    attable(3);
    const poses = macher(-3).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' ? [[e.fait.id, e.fait.valeur, e.fait.duree]] : []));
    expect(poses).toContainEqual(['sonne', 3, { minutes: 3 * 60 }]);
    expect(etat()).toEqual([true, 3]);
    g().avancerLeTemps(3 * 60 - 1);
    expect(etat()).toEqual([true, 3]);
    g().avancerLeTemps(1);
    expect(etat()).toEqual([false, 0]);
  });

  it('déjà Ivre de deux verres : le Sonné part au bout de son heure', () => {
    attable(3);
    verreRate();
    verreRate();
    macher(-1);
    expect(etat()).toEqual([true, 1]);
    g().avancerLeTemps(60);
    expect(nb('sonne')).toBe(0);
  });

  it('un verre bu ensuite ne prolonge pas le Sonné', () => {
    attable(3);
    macher(-1);
    g().avancerLeTemps(50);
    verreRate();
    expect(nb('sonne')).toBe(1);
    g().avancerLeTemps(10);
    expect(nb('sonne')).toBe(0);
  });

  it('plus de Sonnés que le Bonus d’Endurance : Inconscient (CRB 042 l.119)', () => {
    attable(2);
    macher(-2);
    expect(nb('inconscient')).toBe(0);
    attable(2);
    macher(-3);
    expect(nb('inconscient')).toBe(1);
  });
});

describe('Stinking Drunk, +2 DR à résister à la Peur, et à elle seule (CRB 028 l.220)', () => {
  /** `h`, Ivre sur la rangée du courage, sur un banc au Tableau du témoin. */
  function courageux(): Combatant {
    banc = ouvrirLeBanc({ catalogue: avecLeTableau(catalogueDuBanc()) });
    const h = buveur();
    banc.setState({ battle: null, pendingCascade: null, party: [h] });
    ivre(h, 1, 1);
    return g().party[0];
  }

  it('le Test de Peur que la rencontre ouvre porte la ligne de +2 DR', () => {
    const h = courageux();
    openScriptedPsych(g, banc.setState, 'peur', 1, 'Une vision', [h]);
    expect(g().pendingCascade!.participants[0].participants![0].modsDR?.map((m) => m.dr)).toEqual([2]);
  });

  it('un Test d’Animosité, aucune', () => {
    const h = courageux();
    expect(rollLine({ actor: h, test: { skill: { id: 'calme' }, contexte: 'psych', psych: 'animosite' }, difficulty: 'intermediaire' }, g().catalogue).modsDR).toBeUndefined();
  });
});

describe('un passif borné au contexte psych (−2 DR, CRB 039 l.163-165) : au Test de Peur seul (LDB 09 l.126 ; CRB 028 l.220)', () => {
  it('le jet de Peur de la rencontre le porte ; ni l’Athlétisme ni l’attaque', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
    const h = buveur();
    poserLInventaire(h, [{ uid: 'fievre', trappingId: 'fievre-de-test', label: 'Fièvre', kind: 'misc', qualities: [], enc: 0, qty: 1, equipped: true, passive: [{ op: 'testMod', amount: -2, unite: 'dr', contexte: 'psych' }] }]);
    banc.setState({ battle: null, pendingCascade: null, party: [h] });
    openScriptedPsych(g, banc.setState, 'peur', 1, 'Une vision', [g().party[0]]);
    const rangee = g().pendingCascade!.participants[0].participants![0];
    const peur = jeterLeDe(jetDeLaRangee(rangee), 42, cibleDe(rangee));
    const athletisme = jeterLeDe({ porteur: h.id, teste: { skill: { id: 'athletisme' } } }, 42, cibleDe(rangee));
    expect(peur.sl - athletisme.sl).toBe(-2);
    expect(attackModifiers(g().party[0], null, MELEE, { kind: 'melee' }, g().catalogue).modsDR).toEqual([]);
  });
});
