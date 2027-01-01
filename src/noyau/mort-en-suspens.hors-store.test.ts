/**
 * La mort d'un héros à Destin attend son choix, en combat ou hors de lui : une fenêtre, qui ferme la vie de son porteur
 * jusqu'à elle et que la fin de partie attend. LDB 17 l.29-32 ; LDB 18 l.40 ; #5334
 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition, reconcilierLesBlessures } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import { applyOps } from '../engine/ops';
import { appliquerLeTestDePrivation } from '../engine/provisions';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc, type EntreesDuBanc } from './banc.testkit';
import { subirLaSeverite } from './cascade.testkit';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { checkPartyWiped } from './partyWipe';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
const catalogue5e = (docs: Record<string, unknown> = {}) => composer({ ...base, ...docs } as never, { coeur: '5e', regles: {} });

const mourant = (p: Partial<Combatant> = {}): Combatant => blesseDeTest(0, { id: 'h', label: 'Hilda', camp: 'groupe', fate: 2, ...p });
const compagnon = () => combattantDeTest({ id: 'a', label: 'Bruno', camp: 'groupe' });
const etouffe = { label: 'Privé d’air', bonus: 0, duration: { scale: 'rounds', left: 99 }, suffocates: true } as const;

function installer(party: Combatant[], entrees: EntreesDuBanc = {}): Banc {
  const banc = ouvrirLeBanc(entrees);
  banc.setState({ battle: null, scene: null, mode: 'exploration', party });
  return banc;
}
/** Le temps passe, puis la fin du verbe balaie (`partie.ts`). */
function passer(banc: Banc, minutes: number): void {
  banc.getState().laisserPasserLeTemps(minutes);
  balayer(banc);
}
/** Le carrefour de mort hors combat, que chaque passe d'horloge appelle. */
const constater = (banc: Banc) => checkPartyWiped(banc.getState, banc.setState);
const balayer = (banc: Banc) => constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
const lu = (banc: Banc, id = 'h') => banc.getState().party.find((c) => c.id === id)!;
const choisir = (banc: Banc, issue: 'survivre' | 'accepter') => { banc.getState().fenetreChoisir('destin', 'issue', issue); balayer(banc); };

const CAUSES: { nom: string; genre: string; fiche: Partial<Combatant>; coeur5e?: true; mourir: (banc: Banc, h: Combatant) => void }[] = [
  { nom: 'soif', genre: 'effet', coeur5e: true, fiche: { thirst: { days: 3, tests: 3, failures: 3, joursAvantMort: 1 }, conditions: [{ id: 'inconscient', value: 1 }] },
    mourir: (banc, h) => {
      const { catalogue } = banc.getState();
      reconcilierLesBlessures(h, [], catalogue);
      poserLesBlessures(h, { ...h.wounds, current: 0 });
      appliquerLeTestDePrivation(h, 'soif', true, null, catalogue, crochetsDeBlessure(banc.getState, banc.setState).onPerteHorsCoup);
    } },
  { nom: 'froid', genre: 'effet', coeur5e: true, fiche: { conditions: [{ id: 'inconscient', value: 1 }] },
    mourir: (banc, h) => {
      h.activeEffects = [{ perilDExposition: 'froid', label: 'Péril', bonus: 0, source: { kind: 'regle', id: 'exposition' }, duration: { scale: 'clock', until: banc.getState().gameTime + 1 } }];
      passer(banc, 3);
    } },
  { nom: 'maladie', genre: 'maladie', fiche: {},
    mourir: (banc, h) => { applyOps(h, [{ op: 'kill' }], { idNeuf: banc.getState().forgerUnId, auteurId: null, source: { kind: 'maladie', id: 'grande-peste-de-test' }, label: 'Peste', catalogue: banc.getState().catalogue }); } },
  { nom: 'agonie', genre: 'agonie', fiche: { conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 9 }, mourir: (banc) => passer(banc, 5) },
  { nom: 'suffocation', genre: 'suffocation', fiche: { suffocationCountdown: 0, conditions: [{ id: 'inconscient', value: 1 }], activeEffects: [etouffe] }, mourir: (banc) => passer(banc, 5) },
  { nom: 'suffocation au cœur 5e', genre: 'suffocation', coeur5e: true, fiche: { suffocationCountdown: 0, conditions: [{ id: 'inconscient', value: 1 }], activeEffects: [etouffe] }, mourir: (banc) => passer(banc, 5) },
];

describe.each(CAUSES)('hors combat, la mort par $nom', ({ genre, fiche, coeur5e, mourir }) => {
  const jouer = (fate: number, avecCompagnon: boolean) => {
    const h = mourant({ ...structuredClone(fiche), fate });
    const banc = installer(avecCompagnon ? [h, compagnon()] : [h], coeur5e ? { catalogue: catalogue5e() } : {});
    mourir(banc, lu(banc));
    constater(banc);
    balayer(banc);
    return banc;
  };

  it('ouvre une fenêtre, le Destin intact ; survivre dépense un Point et le laisse à 1 Blessure, Inconscient (LDB 17 l.31)', () => {
    const banc = jouer(2, true);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: 'h', source: 'immediate', cause: { genre } });
    expect([banc.getState().fateSaveQueue, lu(banc).fate, !!lu(banc).dead, isOutOfAction(lu(banc), banc.getState().catalogue)]).toEqual([[], 2, false, true]);
    choisir(banc, 'survivre');
    const h = lu(banc);
    expect([h.fate, !!h.dead, h.wounds.current, hasCondition(h, COND.inconscient), h.mortEnSuspens, !!h.outOfRencontre]).toEqual([1, false, 1, true, undefined, false]);
    expect([h.suffocationCountdown, h.thirst?.joursAvantMort, banc.getState().pendingFateSave, banc.getState().partyWiped]).toEqual([undefined, undefined, null, false]);
  });

  it('acceptée, tue le dernier héros et arrête la partie, le Destin intact', () => {
    const banc = jouer(2, false);
    expect([banc.getState().partyWiped, !!banc.getState().pendingFateSave]).toEqual([false, true]);
    choisir(banc, 'accepter');
    expect([lu(banc).dead, lu(banc).fate, lu(banc).deces?.genre, banc.getState().partyWiped]).toEqual([true, 2, genre, true]);
  });

  it('sans Destin, frappe sans fenêtre', () => {
    const banc = jouer(0, true);
    expect([lu(banc).dead, lu(banc).deces?.genre, banc.getState().pendingFateSave]).toEqual([true, genre, null]);
  });
});

describe('le porteur en suspens ne vit plus', () => {
  it('une Critique létale par Round n’en inflige qu’une et n’ouvre qu’une fenêtre, un seul Point dépensé', () => {
    const source = { book: 'core-rulebook-5e', page: 185 };
    const etats = (base as Record<string, unknown>)['etats.json'] as { id: string }[];
    const catalogue = catalogue5e({ 'etats.json': [...etats.filter((e) => e.id !== 'empoisonne'), {
      type: 'etats', marqueCouleur: '#779966', source, id: 'empoisonne', label: 'Perte',
      effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 200, ignoreTB: true, ignoreAP: true }] } } }],
    }] });
    const h = mourant({ fate: 5, conditions: [{ id: 'empoisonne', value: 1 }] });
    const banc = installer([h, compagnon()], { catalogue, cadence: 'manuel', desFixes: true });
    passer(banc, 5);
    subirLaSeverite(banc.getState, 100);
    balayer(banc);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: 'h', source: 'hit' });
    expect([banc.getState().fateSaveQueue, lu(banc).critEntriesSuffered?.length]).toEqual([[], 1]);
    choisir(banc, 'survivre');
    expect([lu(banc).fate, lu(banc).wounds.current, banc.getState().pendingFateSave]).toEqual([4, 1, null]);
  });

  it('ni faim, ni soif, ni maladie, ni nuit pendant trois jours, que son compagnon vit', () => {
    const h = mourant({ hunger: { days: 0, tests: 0, failures: 0 }, conditions: [{ id: 'inconscient', value: 1 }], mortEnSuspens: { cause: { genre: 'agonie' }, auteur: null } });
    const banc = installer([h, compagnon()]);
    const avant = structuredClone(h);
    passer(banc, 3 * 24 * 60);
    expect(lu(banc)).toEqual(avant);
    expect(lu(banc, 'a').hunger?.days).toBeGreaterThan(0);
  });
});

describe('la fin de partie attend le choix', () => {
  it('le groupe à terre, un Destin en suspens : aucune défaite avant lui', () => {
    const banc = installer([mourant({ conditions: [{ id: 'inconscient', value: 1 }], mortEnSuspens: { cause: { genre: 'hemorragie' }, auteur: null } })]);
    expect([checkPartyWiped(banc.getState, banc.setState), banc.getState().partyWiped]).toEqual([false, false]);
    balayer(banc);
    choisir(banc, 'survivre');
    expect(banc.getState().partyWiped).toBe(true);
  });

  it('deux morts en suspens s’offrent l’une après l’autre, la défaite après la seconde', () => {
    const suspens = { mortEnSuspens: { cause: { genre: 'agonie' }, auteur: null } } as const;
    const banc = installer([mourant(suspens), mourant({ ...suspens, id: 'h2' })]);
    constater(banc);
    balayer(banc);
    choisir(banc, 'accepter');
    expect([banc.getState().pendingFateSave?.heroId, banc.getState().partyWiped]).toEqual(['h2', false]);
    choisir(banc, 'accepter');
    expect([banc.getState().pendingFateSave, banc.getState().partyWiped]).toEqual([null, true]);
  });

  it('un choix que nulle défaite n’attendait n’en prononce aucune, même le groupe à terre', () => {
    const banc = installer([mourant({ mortEnSuspens: { cause: { genre: 'effet' }, auteur: null } })]);
    balayer(banc);
    choisir(banc, 'survivre');
    expect([lu(banc).fate, banc.getState().partyWiped]).toEqual([1, false]);
  });

  it.each([[[], true], [[compagnon()], false]] as const)('le dernier héros debout qui accepte la sienne finit la partie, pas à côté de %j', (autres, finie) => {
    const banc = installer([combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', fate: 2, mortEnSuspens: { cause: { genre: 'effet' }, auteur: null } }), ...autres]);
    constater(banc);
    balayer(banc);
    choisir(banc, 'accepter');
    expect([lu(banc).dead, banc.getState().partyWiped]).toEqual([true, finie]);
  });
});

describe('où qu’il soit, et qui que ce soit qui le tienne', () => {
  const enSuspens = (id: string) => mourant({ id, fate: 1, mortEnSuspens: { cause: { genre: 'effet' }, auteur: null } });

  it.each(['reserve', 'detenu', 'detache'] as const)('un héros de %s reçoit sa fenêtre, que son choix ferme', (place) => {
    const banc = installer([compagnon()]);
    const { compagnies, compagnieDuGroupe } = banc.getState();
    const enReserve = (heros: Combatant) => ({ reserve: [{ heros }] });
    const places = {
      reserve: { compagnies: compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, ...enReserve(enSuspens('h')) } : c)) },
      detenu: { detenus: [{ heros: enSuspens('h'), compagnie: compagnieDuGroupe }] },
      // Une compagnie sans position, hors du monde : `porteurParId` ne le résout pas.
      detache: { compagnies: [...compagnies, { id: 'bande', label: 'Bande', position: null, ...enReserve({ ...enSuspens('h'), gages: { detacheDe: compagnieDuGroupe } } as never) }] },
    };
    banc.setState(places[place] as never);
    balayer(banc);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: 'h', cause: { genre: 'effet' } });
    choisir(banc, 'accepter');
    const s = banc.getState();
    const h = [...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros)), ...s.detenus.map((d) => d.heros)].find((c) => c.id === 'h');
    expect([h?.dead, s.pendingFateSave]).toEqual([true, null]);
  });

  it('un héros qu’aucun humain ne tient dépense son Point d’office', () => {
    const banc = installer([{ ...enSuspens('h'), aiControlled: true }, compagnon()]);
    balayer(banc);
    expect([banc.getState().pendingFateSave, lu(banc).fate, !!lu(banc).dead, lu(banc).wounds.current, lu(banc).mortEnSuspens]).toEqual([null, 0, false, 1, undefined]);
  });
});

describe('la sauvegarde et le combat', () => {
  it('sauvée au milieu du suspens, la mort attend encore son choix au chargement', () => {
    const banc = installer([mourant({ mortEnSuspens: { cause: { genre: 'agonie' }, auteur: null } }), compagnon()]);
    const { catalogue } = banc.getState();
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-23')), null, catalogue);
    if (typeof lue === 'string') throw new Error(lue);
    const reprise = ouvrirLeBanc();
    reprise.setState(chargerLaSave(lue, catalogue).etat);
    balayer(reprise);
    expect(reprise.getState().pendingFateSave).toMatchObject({ heroId: 'h', cause: { genre: 'agonie' } });
  });

  it('en combat, l’op `kill` arrête le lot sur son porteur et la bataille attend le choix', () => {
    const banc = ouvrirLeBanc();
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.fate = 1;
    applyOps(H, [{ op: 'kill' }, { op: 'condition', id: { id: 'assourdi' } }], { idNeuf: banc.getState().forgerUnId, auteurId: null, round: 1, label: 'Mort', catalogue: banc.getState().catalogue });
    expect([H.fate, hasCondition(H, 'assourdi'), isOutOfAction(H)]).toEqual([1, false, true]);
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: H.id, source: 'immediate' });
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)).toMatchObject({ fate: 0, outOfRencontre: true, exitReason: 'destin' });
  });
});
