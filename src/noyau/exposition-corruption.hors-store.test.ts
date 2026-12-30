/**
 * L'EXPOSITION à une Influence corruptrice en combat (#4202) : Test de Résistance ou de Calme (LDB 19 l.29),
 * Points selon le niveau et le DR (LDB 19 l.35 ; LDB 19 l.48 ; LDB 19 l.58). Les crochets de Corruption
 * (`corruptionFlow.crochetsDeCorruption`) sont installés aux portes qui tiennent l'état ; ce banc les joue
 * par le dispatch réel des armes du catalogue (`emitCombatEvent`, le MÊME appel que `combat/`), par la
 * porte d'une feuille (`applyLeafOps`) et par la reprise d'un contexte porté (`ctxRepris`).
 * Armes : ZI 13 l.205 (pistolet à malepierre) ; ZI 13 l.197 (canon ratling) ; ZI 13 l.201 (lance-maleflamme) ;
 * LRCC 21 l.19 (Atout Malepierre).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { emitCombatEvent } from './combatEvents';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import type { Combatant, Weapon } from '../engine/types';
import { hasCondition } from '../engine/conditions';
import { applyLeafOps, ctxRepris, porterOpsCtx } from './effets/ops';
import { applyOps } from '../engine/ops';
import { corruptionGain } from '../engine/corruption';
import { jetDe } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { corruptionDue, corruptionsDues, poserLeDeDeCorruption } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); banc.getState().ensemencerLeTirage(7); });

const get = () => banc.getState();
const arme = (id: string): Weapon => weaponFromItem(itemFromTrappingById(id, idsDeTest)!);
const combattant = (id: string): Combatant => get().battle!.combatants.find((c) => c.id === id)!;
/** Ce que dit le journal du combat. */
const auCombat = () => get().battle!.log.map((e) => e.entree);
const EXPOSITION = { op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' } as const;

/** Un héros du groupe et un ennemi en combat. */
function setup(): { H: Combatant; E: Combatant } {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  get().lancerLaScene(testScene());
  get().lancerLeCombat('enc-mutants');
  get().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = get().battle!;
  return { H: b.combatants.find((c) => c.camp === 'groupe')!, E: b.combatants.find((c) => c.camp === 'ennemis')! };
}

/** La touche (ou le Critique) telle que `combat/` l'émet : porteur, victime, arme, Blessures infligées. */
function frapper(evenement: 'onHit' | 'onCrit', attaquant: Combatant, victime: Combatant, weapon: Weapon, woundsDealt = 3): void {
  emitCombatEvent(evenement, {
    get, set: banc.setState, battle: get().battle!, self: attaquant, sink: (l) => get().ecrireAuJournal(l),
    triggerCtx: { victim: victime, weapon, location: 'corps', woundsDealt, attackType: weapon.type },
  });
}

const PENDING_MINEURE = { niveau: 'mineure', nature: 'physique', menace: 'corruption' } as const;

describe('Exposition à la Corruption en combat — LDB 19 l.29', () => {
  it('héros tenu par un humain, blessé par un pistolet à malepierre : la modale de Corruption s’ouvre chez lui, le gain suit la table', () => {
    const { H, E } = setup();
    frapper('onHit', E, H, arme('pistolet-a-malepierre'));
    const pc = corruptionDue(get());
    expect(pc).toMatchObject({ heroId: H.id, ...PENDING_MINEURE });
    poserLeDeDeCorruption(banc, { roll: 99, target: 30, success: verdictFixe(false), sl: drFixe(-6) });
    get().jetValider('cascade');
    expect(combattant(H.id).corruption ?? 0).toBe(corruptionGain('mineure', false, -6, get().catalogue));
  });

  it('une touche sans Blessure n’expose personne', () => {
    const { H, E } = setup();
    frapper('onHit', E, H, arme('pistolet-a-malepierre'), 0);
    expect(corruptionDue(get())).toBeNull();
  });

  it('Atout Malepierre : tout coup qui cause des blessures expose ; sans Blessure, rien (LRCC 21 l.19)', () => {
    const etoile = arme('etoile-de-malepierre');
    const { H, E } = setup();
    frapper('onHit', E, H, etoile, 0);
    expect(corruptionDue(get())).toBeNull();
    frapper('onHit', E, H, etoile);
    expect(corruptionDue(get())).toMatchObject({ heroId: H.id, ...PENDING_MINEURE });
  });

  it('slot occupé : l’exposition prend son rang dans la file (#1282)', () => {
    const { H, E } = setup();
    frapper('onHit', E, H, arme('pistolet-a-malepierre'));
    frapper('onHit', E, H, arme('pistolet-a-malepierre'));
    expect(corruptionsDues(get()).slice(1)).toEqual([expect.objectContaining({ heroId: H.id, ...PENDING_MINEURE })]);
  });

  it('PNJ personnage sans siège : le Test se joue sans modale, sa ligne de dé puis son gain au journal du combat, le gain suit la table', () => {
    const { H, E } = setup();
    Object.assign(combattant(E.id), { followsCharacterRules: true, corruption: 0 });
    frapper('onHit', H, combattant(E.id), arme('pistolet-a-malepierre'));
    expect(corruptionDue(get())).toBeNull();
    const dits = auCombat();
    const rang = dits.findIndex((e) => jetDe({ skill: 'resistance' }, { nom: E.label }).asymmetricMatch(e));
    const trace = dits[rang];
    expect(trace, JSON.stringify(dits)).toBeTruthy();
    const gain = trace.sorte === 'jet' && !trace.reussi ? 1 : 0;
    expect(combattant(E.id).corruption ?? 0).toBe(gain);
    expect(dits.slice(rang + 1)).toEqual(gain ? [expect.objectContaining({ fait: expect.objectContaining({ genre: 'corruption', cible: E.id, valeur: gain }) })] : []);
  });

  it('ennemi personnage tenu par le siège MJ : la modale s’ouvre chez lui', () => {
    const { H, E } = setup();
    Object.assign(combattant(E.id), { followsCharacterRules: true });
    banc.setState({ net: { ...get().net, gmSeat: 1 } });
    frapper('onHit', H, combattant(E.id), arme('pistolet-a-malepierre'));
    expect(corruptionDue(get())).toMatchObject({ heroId: E.id, ...PENDING_MINEURE });
  });

  it('créature hors règles de personnage (#143) : aucun Test, aucun point, aucune ligne', () => {
    const { H, E } = setup();
    Object.assign(combattant(E.id), { followsCharacterRules: false });
    banc.setState({ journal: [] });
    const avant = combattant(E.id).corruption;
    frapper('onHit', H, E, arme('pistolet-a-malepierre'));
    expect(corruptionDue(get())).toBeNull();
    expect(combattant(E.id).corruption).toBe(avant);
    expect(get().journal).toEqual([]);
  });
});

describe('Exposition : le chemin direct et la reprise d’un contexte porté posent la même chose (#1508)', () => {
  it('direct, par la porte d’une feuille (`applyLeafOps`)', () => {
    const { H } = setup();
    applyLeafOps(get, banc.setState, combattant(H.id), { type: 'ops', ops: [EXPOSITION] }, { auteurId: null, idNeuf: idsDeTest });
    expect(corruptionDue(get())).toMatchObject({ heroId: H.id, ...PENDING_MINEURE });
  });

  it('repris, après un aller-retour JSON du contexte porté (`ctxRepris`)', () => {
    const { H } = setup();
    const porte = JSON.parse(JSON.stringify(porterOpsCtx({ auteurId: null, idNeuf: idsDeTest })));
    applyOps(combattant(H.id), [EXPOSITION], ctxRepris(get, banc.setState, porte)!);
    expect(corruptionDue(get())).toMatchObject({ heroId: H.id, ...PENDING_MINEURE });
  });
});

describe('Exposition à la Difficulté imprimée par la source (ZI 13 l.197, l.201)', () => {
  it('héros blessé par un canon ratling : le Test de Corruption Mineure s’ouvre Accessible (+20)', () => {
    const { H, E } = setup();
    frapper('onHit', E, H, arme('canon-ratling'));
    expect(corruptionDue(get())).toMatchObject({ heroId: H.id, ...PENDING_MINEURE, test: { difficulty: 'accessible' } });
  });

  it('PNJ personnage sans siège blessé par un canon ratling : le Test sans pilote est Accessible (+20)', () => {
    const { H, E } = setup();
    Object.assign(combattant(E.id), { followsCharacterRules: true, corruption: 0 });
    frapper('onHit', H, combattant(E.id), arme('canon-ratling'));
    expect(corruptionDue(get())).toBeNull();
    expect(auCombat()).toContainEqual(expect.objectContaining({
      sorte: 'jet', camp: expect.objectContaining({ nom: E.label, sujet: expect.objectContaining({ teste: { skill: expect.objectContaining({ id: 'resistance' }) }, difficulte: 'accessible' }) }),
    }));
  });

  it('héros touché et blessé par un lance-maleflamme : En flammes, puis Test de Corruption Modérée à la Difficulté du Test', () => {
    const { H, E } = setup();
    frapper('onHit', E, H, arme('lance-maleflamme'));
    expect(hasCondition(combattant(H.id), 'en-flammes')).toBe(true);
    expect(corruptionDue(get())).toMatchObject({ heroId: H.id, niveau: 'moderee', nature: 'physique', test: { difficulty: 'intermediaire' } });
  });

  it('spirituelle, la Difficulté imposée remplace celle du Test de Calme', () => {
    const { H } = setup();
    applyLeafOps(get, banc.setState, combattant(H.id), { type: 'ops', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'spirituelle', difficulty: 'accessible' }] }, { auteurId: null, idNeuf: idsDeTest });
    expect(corruptionDue(get())).toMatchObject({ nature: 'spirituelle', test: { skill: { id: 'calme' }, difficulty: 'accessible' } });
  });
});
