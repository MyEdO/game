/**
 * La Blessure critique d'une perte de Blessures hors d'un coup, par chaque chemin du jeu.
 * LDB 18 l.17, l.44-46, l.53 ; AA 45 l.5 ; LDB 16 l.115 ; CRB 037 l.43, l.67 ; CRB 038 l.9
 */
import { poserLIssue, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { describe, expect, it } from 'vitest';
import { blesseDeTest, blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { isOutOfAction } from '../engine/poseDesEtats';
import { findCritEntrySuffered } from '../engine/critical';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { issue } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import {
  draineCascade,
  subirLaSeverite,
  naitreDOffice,
} from './cascade.testkit';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { applyEffects } from './effets/effets';
import { applyLeafOps } from './effets/ops';
import { combatReduit, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { applyOups } from './combat/oups';
import { applyZoneCrossings } from './combatPlacement';
import { applyTriggeredEffects } from './declenchement';
import { poserLesBlessures } from '../engine/characteristics';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const PERTE = 5;
const BLESSE: GameOp = { op: 'wounds', amount: PERTE, ignoreTB: true, ignoreAP: true };
const soi = (b: Banc): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === 'h')!;
/** Joue la séquence ouverte : tout Test raté, tout dé à 10. */
const drainer = (b: Banc) => draineCascade(b.getState, 60, (_etape, rangee) => (rangee ? 99 : 10));
const jouer = (b: Banc, ...effets: Parameters<typeof applyEffects>[2]) => {
  applyEffects(b.getState, b.setState, effets);
  drainer(b);
};
const critiques = (c: Combatant): number => c.criticalWounds ?? 0;

interface Famille { nom: string; porteur?: object; combat?: true; avant?: (b: Banc) => void; jouer: (b: Banc) => void }
const VERS_DU_REIK = {
  id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'vers-du-reik' }], activeDaysElapsed: 6, minutesLeft: 1e5, durationMinutes: 1e5,
};
const FAMILLES: Famille[] = [
  {
    nom: 'exposition (LDB 18 l.328)',
    avant: (b) => jouer(b, { type: 'exposureNight', kind: 'froid', count: 2, target: 'groupe' }),
    jouer: (b) => jouer(b, { type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }),
  },
  {
    nom: 'faim (LDB 18 l.338)',
    avant: (b) => jouer(b, { type: 'inflictHunger', jours: 2, target: 'groupe' }),
    jouer: (b) => jouer(b, { type: 'inflictHunger', jours: 1, target: 'groupe' }),
  },
  {
    nom: 'soif (LDB 18 l.340)',
    avant: (b) => jouer(b, { type: 'inflictThirst', jours: 2, target: 'groupe' }),
    jouer: (b) => jouer(b, { type: 'inflictThirst', jours: 1, target: 'groupe' }),
  },
  { nom: 'chute (LDB 15 l.88)', jouer: (b) => jouer(b, { type: 'fall', target: 'groupe', metres: 2 }) },
  { nom: 'op `wounds` d’un sort', jouer: (b) => { applyLeafOps(b.getState, b.setState, soi(b), { type: 'ops', on: 'target', ops: [BLESSE] }, { idNeuf: idsDeTest, auteurId: null, sourceSpellId: 'sort-de-test' }); } },
  {
    nom: 'effet déclenché', combat: true,
    jouer: (b) => { applyTriggeredEffects(b.getState, soi(b), [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [BLESSE] } } }], 'onRoundEnd', { set: b.setState }); },
  },
  { nom: 'opération récurrente hors combat', jouer: (b) => { applyLeafOps(b.getState, b.setState, soi(b), { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empoisonne' }, value: PERTE }] }, { idNeuf: idsDeTest, auteurId: null }); b.getState().avancerLeTemps(1); } },
  { nom: 'souffle de scène', jouer: (b) => jouer(b, { type: 'zoneBlast', center: b.getState().partyPos, radius: 1, ops: [BLESSE] }) },
  {
    nom: 'traversée d’une zone', combat: true,
    jouer: (b) => {
      const pos = soi(b).pos!;
      b.setState({ battle: { ...b.getState().battle!, zones: [{ label: 'Zone de test', tiles: [pos], duration: { scale: 'rounds', left: 3 }, onCross: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [BLESSE] } } }] } });
      applyZoneCrossings(b.getState, b.setState, soi(b), pos, [pos]);
    },
  },
  {
    nom: 'soin raté (LDB 09 l.263)', porteur: { skills: [{ id: 'guerison', advances: 10, characteristic: 'intelligence' }] },
    jouer: (b) => {
      drainer(b);
      b.setState({ mode: 'exploration', medic: { patientId: 'h' } as never });
      reglerLeSoin(b, 'acte', 'blessures');
      poserLIssue(b, { roll: 99, ...issue(-PERTE - soinTenu(b.getState())!.intBonus, false) });
      validerLeSoin(b);
    },
  },
];

/** Joue `f` sur un héros à `restantes` Blessures. */
function apres(f: Famille, catalogue: ReturnType<typeof catalogueDuBanc>, restantes: number): Combatant {
  const banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const h = { ...heroDuDuel(), ...combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', fate: 0, wounds: blessuresDeBase(40, 40), ...structuredClone(f.porteur) }) } as Combatant;
  if (f.combat) combatReduit(banc, testScene(), [h], 1);
  else {
    banc.setState({ party: [h, combattantDeTest({ id: 'a', label: 'A', camp: 'groupe', wounds: blessuresDeBase(40, 40) })] });
    banc.getState().lancerLaScene(testScene());
  }
  f.avant?.(banc);
  poserLesBlessures(soi(banc), { ...soi(banc).wounds, current: restantes });
  f.jouer(banc);
  drainer(banc);
  return soi(banc);
}

describe.each([['du cœur 4e', {}], ['d’Aux Armes', { 'combat-aa-blessures': 'aa' }]] as const)('régime %s : une perte hors coup ne pose sa Blessure critique qu’au-delà de 0', (_nom, regles) => {
  it.each(FAMILLES)('$nom', (f) => {
    const catalogue = catalogueDuBanc(regles);
    const intact = apres(f, catalogue, 20);
    const perte = 20 - intact.wounds.current;
    expect(perte, 'la famille blesse').toBeGreaterThan(1);
    expect(critiques(intact)).toBe(0);
    const pile = apres(f, catalogue, perte);
    expect([pile.wounds.current, critiques(pile)], 'à 0 pile').toEqual([0, 0]);
    const excedent = apres(f, catalogue, perte - 1);
    expect(critiques(excedent), 'un excédent').toBe(1);
    expect(excedent.critEntriesSuffered!.map((id) => findCritEntrySuffered(id)?.table), 'à la Localisation Corps').toEqual(['corps']);
  });

  it('maladie, cycle certain (MSRC 55 l.76) : la perte à 0 Blessure', () => {
    const f: Famille = { nom: 'maladie', porteur: { diseases: [VERS_DU_REIK] }, avant: (b) => b.setState({ gameTime: 480, lastUpkeepDay: 0 }), jouer: (b) => { b.getState().avancerLeTemps(MINUTES_PER_DAY); } };
    expect([1, 0].map((pb) => critiques(apres(f, catalogueDuBanc(regles), pb)))).toEqual([0, 1]);
  });

  it('la perte d’Hémorragique n’en pose jamais (LDB 16 l.115)', () => {
    const f: Famille = { nom: 'hémorragie', porteur: { conditions: [{ id: 'hemorragique', value: PERTE }] }, jouer: (b) => { b.getState().avancerLeTemps(1); } };
    expect([PERTE, PERTE - 1, 1].map((pb) => critiques(apres(f, catalogueDuBanc(regles), pb)))).toEqual([0, 0, 0]);
  });
});

describe('Mort subite (LDB 18 l.44-46)', () => {
  it.each([[PERTE, false], [PERTE - 1, true]] as const)('un figurant à %i Blessures perd 5 hors d’un coup : hors de combat %s, sans Blessure critique', (restantes, sorti) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
    const { E: [E] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    Object.assign(E!, { porteurDeFiche: FICHE_DE_TEST, important: undefined });
    poserLesBlessures(E!, { ...E!.wounds, current: restantes });
    crochetsDeBlessure(banc.getState, banc.setState).onPerteHorsCoup(E!, { blessures: PERTE, lieu: 'corps', auteur: null, mitigation: 'sans' }, []);
    expect([isOutOfAction(E!), critiques(E!)]).toEqual([sorti, 0]);
  });
});

describe('la séquence qu’ouvre la Blessure critique hors combat (LDB 18 l.17)', () => {
  const SOUFFLE_COUPE = 53;
  it.each([[false, 'attend sa main'], [true, 'se joue d’office']] as const)('porteur conduit par l’IA %s : elle %s', (aiControlled, _attendu) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(), cadence: 'manuel', desFixes: true });
    banc.setState({ party: [heroDuDuel(), { ...blesseDeTest(0, { id: 'h', camp: 'groupe', fate: 0 }), aiControlled }] });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    imposerLesD100(SOUFFLE_COUPE, 99);
    crochetsDeBlessure(banc.getState, banc.setState).onPerteHorsCoup(soi(banc), { blessures: 1, lieu: 'corps', auteur: null, mitigation: 'sans' }, []);
    if (!aiControlled) subirLaSeverite(banc.getState, SOUFFLE_COUPE);
    expect([soi(banc).critEntriesSuffered?.map((id) => findCritEntrySuffered(id)?.entry.id), !!banc.getState().pendingCascade]).toEqual([['souffle-coupe'], !aiControlled]);
  });
});

describe('au cœur 5e, l’op `wounds` (CRB 038 l.9)', () => {
  it.each([[true, 1], [false, 0]] as const)('crochets du noyau %s : %i Blessure critique sur un excédent', (crochets, attendu) => {
    const catalogue = catalogueDuJeu5e();
    const banc = ouvrirLeBanc({ catalogue });
    const h = blesseDeTest(2, { id: 'h', camp: 'groupe', fate: 0 });
    banc.setState({ scene: testScene(), party: [h] });
    applyOps(h, [BLESSE], { idNeuf: idsDeTest, auteurId: null, catalogue, ...(crochets ? crochetsDeBlessure(banc.getState, banc.setState) : {}) });
    draineCascade(banc.getState);
    expect([soi(banc).wounds.current, critiques(soi(banc))]).toEqual([0, attendu]);
  });
});

describe('Oups « vous vous blessez » (LDB 14 l.24)', () => {
  it.each([[1, 0], [0, 1]] as const)('à %i Blessure : %i Blessure critique', (restantes, attendu) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
    const { H: [H] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    poserLesBlessures(H!, { ...H!.wounds, current: restantes });
    applyOups(banc.getState, banc.setState, H!, MELEE, { id: 'vous-vous-blessez-en-attaquant-perdez-1-blessure-ignore-be-pa', roll: 10, kind: 'selfWound', label: 'Oups' });
    draineCascade(banc.getState);
    expect(critiques(banc.getState().battle!.combatants.find((c) => c.id === H!.id)!)).toBe(attendu);
  });
});

describe('la Critique reçue pendant ce combat (LDB 20 l.86)', () => {
  it.each([[false, undefined], [true, true]] as const)('rencontre engagée %s : marque %s', (engagee, marque) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
    if (engagee) combatReduit(banc, testScene(), [heroDuDuel()], 1);
    else {
      banc.setState({ party: [heroDuDuel()] });
      banc.getState().lancerLaScene(testScene());
    }
    const c = (banc.getState().battle?.combatants ?? banc.getState().party)[0]!;
    poserLesBlessures(c, { ...c.wounds, current: 0 });
    crochetsDeBlessure(banc.getState, banc.setState).onPerteHorsCoup(c, { blessures: 1, lieu: 'corps', auteur: null, mitigation: 'sans' }, []);
    draineCascade(banc.getState);
    const relu = (banc.getState().battle?.combatants ?? banc.getState().party).find((x) => x.id === c.id)!;
    expect(critiques(relu)).toBe(1);
    expect(relu.tookCriticalThisFight).toBe(marque);
  });
});
