import { idsDeTest } from '../engine/idsDeTest.testkit';
import { tableTotale } from '../lib/tableTotale';
import { describe, it, expect, beforeEach } from 'vitest';
import { applyLeafOps, ouvrirChute, porterOpsCtx, ctxRepris } from './effets/ops';
import { applyEffectsLoot, runFlow } from './effets/effets';
import { checkTriggers } from './effets/declencheurs';
import { confierLaSuite } from './effets/suites';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import type { PendingCascade } from './pendings/cascade';
import type { Suite } from './pendings/cloture';
import { emptyScene, type Dialogue } from './monde/scene';
import { effetDArgentDuGroupe } from './monde/flow';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import { cleActionJouee } from './monde/usable';
import { ouvrirDialogue } from './dialogue';
import { runCombatFlow } from './combat/triggeredTest';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { suspendActiveCascade } from './cascade';
import { stepInteraction } from './interactionDEtape';
import { checkPartyWiped } from './partyWipe';
import { canFixDie } from './netOwnership';
import { setDesFixes } from '../engine/fixedDie';
import { demandesDeDes, cleDeDe } from '../engine/faitsDOp';
import { applyOps } from '../engine/ops';
import { gelerOpsCtx, OPS_CTX_GELES, OPS_CTX_PAR_REFERENCE, OPS_CTX_REBATIS, type OpsCtx } from '../engine/ops/contexte';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { makeRNG, roll as rollDes } from '../engine/dice';
import { hasCondition } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etat';
import { setRule, resetRule } from '../engine/policy';
import type { EffectOp } from '../engine/flowCore';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { jetsEnVue } from './jetsEnVue';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { corruptionDue } from './corruptionDue.testkit';
import { testOuvert } from './testDeScene.testkit';
import { banc, BE, coque, marin, opsDeChute, poserLeBanc } from './chute.testkit';

poserLeBanc();

const feuille = (ops: GameOp[]): EffectOp => ({ type: 'ops', on: 'target', ops } as unknown as EffectOp);


describe('(i) le moteur DEMANDE ses dés — `demandesDeDes` sur les ops RÉELLES de « Mât brisé »', () => {
  const ops = opsDeChute();

  it('un gabier sur une coque MOYENNE : DEUX dés — la hauteur (2d10 m) puis les Dégâts (1d10)', () => {
    const d = demandesDeDes(ops, marin('gabier', { station: 'greement' } as Partial<Combatant>), { auteurId: null, idNeuf: idsDeTest, hull: coque() });
    expect(d.map((x) => x.cle)).toEqual([cleDeDe(0, 'hauteur'), cleDeDe(0, 'degats')]);
    expect(d[0].spec, 'MDG 70 l.36 : Moyenne à Grande → 2d10 mètres').toEqual({ n: 2, sides: 10 });
    expect(d[0].unite).toBe('m');
    expect(d[1].spec, 'LDB 15 l.80 : +1d10 Dégâts').toEqual({ n: 1, sides: 10 });
    expect(d[1].unite, 'des Blessures se lisent nues').toBeUndefined();
  });

  it('depuis le NID-DE-PIE la hauteur est un ENTIER (25 m) : UN seul dé, celui des Dégâts', () => {
    const d = demandesDeDes(ops, marin('vigie', { station: 'nid-de-pie' } as Partial<Combatant>), { auteurId: null, idNeuf: idsDeTest, hull: coque() });
    expect(d.map((x) => x.cle)).toEqual([cleDeDe(0, 'degats')]);
  });

  it('ÉNUMÉRATION PURE : aucune Blessure posée, aucun État — rien n’est joué en la demandant', () => {
    const gabier = marin('gabier', { station: 'greement' } as Partial<Combatant>);
    demandesDeDes(ops, gabier, { auteurId: null, idNeuf: idsDeTest, hull: coque() });
    expect(gabier.wounds.current).toBe(200);
    expect(gabier.conditions).toEqual([]);
  });
});

describe('(ii) le dé POSÉ remplace le tirage — `OpsCtx.des` lu par l’op `fall`', () => {
  it('hauteur 13 + Dégâts 7 posés → 3×13 + 7 − BE, et AUCUN dé n’est retiré', () => {
    const gabier = marin('gabier', { station: 'greement' } as Partial<Combatant>);
    const des = new Map([[cleDeDe(0, 'hauteur'), 13], [cleDeDe(0, 'degats'), 7]]);
    applyOps(gabier, opsDeChute(), { auteurId: null, idNeuf: idsDeTest, hull: coque(), des });
    expect(200 - gabier.wounds.current).toBe(3 * 13 + 7 - BE);
  });

  it('SANS pose, l’op tire elle-même à la MÊME position du rng (pilote headless inchangé)', () => {
    const gabier = marin('gabier', { station: 'greement' } as Partial<Combatant>);
    opsAuxDes(gabier, opsDeChute(), { auteurId: null, idNeuf: idsDeTest, hull: coque() }, makeRNG(5));
    // Le rng est consommé dans l'ORDRE de l'op : hauteur (2d10) puis Dégâts (1d10).
    const oracle = makeRNG(5);
    const metres = rollDes(2, 10, oracle);
    const degats = rollDes(1, 10, oracle);
    expect(200 - gabier.wounds.current).toBe(Math.max(0, 3 * metres + degats - BE));
  });

  it('une hauteur tirée fait la chute d’une hauteur connue : mêmes Blessures, même État', () => {
    const parLOp = marin('op', { station: 'greement' } as Partial<Combatant>);
    const connue = marin('connue');
    const des = new Map([[cleDeDe(0, 'hauteur'), 6], [cleDeDe(0, 'degats'), 9]]);
    applyOps(parLOp, opsDeChute(), { auteurId: null, idNeuf: idsDeTest, hull: coque(), des });
    applyOps(connue, [{ op: 'fall', hauteur: { metres: 6 } }], { auteurId: null, idNeuf: idsDeTest, des: new Map([[cleDeDe(0, 'degats'), 9]]) });
    expect(parLOp.wounds.current).toBe(connue.wounds.current);
    expect(hasCondition(parLOp, 'a-terre')).toBe(hasCondition(connue, 'a-terre'));
  });
});

describe('(iii) l’applier OUVRE : deux étapes à dé nu, possédées par la victime, POSABLES', () => {
  const gabier = () => banc.getState().party.find((c) => c.id === 'gabier')!;

  beforeEach(() => {
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('gabier', { kind: 'heros', station: 'greement' } as Partial<Combatant>), coque()],
    });
  });

  const ouvrir = () => applyLeafOps(banc.getState, banc.setState, gabier(), feuille(opsDeChute()), { auteurId: null, idNeuf: idsDeTest, hull: coque() });

  it('rien n’est encaissé à l’application : la porte ouvre la HAUTEUR d’abord', () => {
    expect(ouvrir(), 'la feuille est DIFFÉRÉE : elle n’a pas de journal, elle n’est pas encore jouée').toBe(MAIN_RENDUE);
    const p = banc.getState().pendingCascade!;
    expect(p.participants).toHaveLength(1);
    const st = p.participants[0];
    expect(stepInteraction(st)).toBe('de');
    expect(st.de!.spec).toEqual({ n: 2, sides: 10 });
    expect(st.actorId, 'une magnitude SUBIE se joue au siège de qui la subit').toBe('gabier');
    expect(gabier().wounds.current, 'aucune Blessure avant les dés').toBe(200);
  });

  it('le dé POSÉ à chaque étape décide seul : Dégâts = 3×hauteur + d10 − BE', () => {
    ouvrir();
    const hauteur = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 11, hauteur.id);
    banc.getState().jetValider('cascade');
    // La 2ᵉ étape (les Dégâts) n'a PAS été mintée d'avance : elle s'append à la résolution de la 1ʳᵉ.
    const p = banc.getState().pendingCascade!;
    const degats = p.participants[p.cursor];
    expect(degats.de!.spec).toEqual({ n: 1, sides: 10 });
    expect(gabier().wounds.current, 'toujours rien : le second dé n’est pas tombé').toBe(200);
    banc.getState().jetImposerLeResultat('cascadeTirage', 4, degats.id);
    banc.getState().jetValider('cascade');
    expect(200 - gabier().wounds.current).toBe(3 * 11 + 4 - BE);
  });

  it('les deux étapes sont FIXABLES par le siège qui tient la victime (option « Dés fixés »)', () => {
    setDesFixes(true);
    ouvrir();
    const st = banc.getState().pendingCascade!.participants[0];
    expect(canFixDie(banc.getState(), st.actorId)).toBe(true);
  });

  it('LANCÉES (jamais posées), les deux étapes mènent à la même conséquence — via le pilote de fenêtre', () => {
    banc.getState().ensemencerLeTirage(12);
    ouvrir();
    expect(draineCascade(banc.getState)).toEqual(['operationsDe', 'operationsDe']);
    const perte = 200 - gabier().wounds.current;
    expect(perte, 'hauteur 2..20 m, dé 1..10, BE 3').toBeGreaterThanOrEqual(3 * 2 + 1 - BE);
    expect(perte).toBeLessThanOrEqual(3 * 20 + 10 - BE);
  });

  it('depuis le NID-DE-PIE (hauteur entière), UNE seule étape suffit', () => {
    banc.setState({ party: [marin('vigie', { kind: 'heros', station: 'nid-de-pie' } as Partial<Combatant>), coque()] });
    const vigie = banc.getState().party[0];
    applyLeafOps(banc.getState, banc.setState, vigie, feuille(opsDeChute()), { auteurId: null, idNeuf: idsDeTest, hull: coque() });
    const st = banc.getState().pendingCascade!.participants[0];
    expect(st.de!.spec).toEqual({ n: 1, sides: 10 });
    banc.getState().jetImposerLeResultat('cascadeTirage', 6, st.id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade, 'un seul dé, une seule étape').toBeNull();
    const apres = banc.getState().party.find((c) => c.id === 'vigie')!;
    expect(200 - apres.wounds.current).toBe(3 * 25 + 6 - BE);
  });

  it('la RANGÉE porte le dé et son unité — ce que la fenêtre montre EST le tirage', () => {
    ouvrir();
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 9, st.id);
    const pose = banc.getState().pendingCascade!.participants[0];
    expect(pose.de!.result).toEqual({ roll: 9, total: 9 });
    expect(pose.de!.unite, 'la hauteur se lit en mètres (MDG 70 l.33)').toBe('m');
    expect(pose.fixed, 'dé SAISI : la rangée le marque').toBe(true);
  });

  it('AUCUN siège à la manœuvre (marin PNJ) : le socle TIRE le dé d’office — jamais une fenêtre orpheline', () => {
    banc.setState({
      pendingCascade: null, journal: [],
      party: [marin('matelot', { station: 'greement' } as Partial<Combatant>), coque()],
    });
    banc.getState().ensemencerLeTirage(21);
    const matelot = banc.getState().party[0];
    applyLeafOps(banc.getState, banc.setState, matelot, feuille(opsDeChute()), { auteurId: null, idNeuf: idsDeTest, hull: coque() });
    // MyEdO/game#6612
    expect(banc.getState().pendingCascade, 'la séquence se joue d’office et se referme : les deux dés sont tombés').toBeNull();
    const apres = banc.getState().party.find((c) => c.id === 'matelot')!;
    expect(apres.wounds.current, 'la chute est bien encaissée, ses deux dés à la porte compris').toBeLessThan(200);
  });

  it('DEUX tombants dans la MÊME séquence : chaque dé ne sert QUE la feuille qui l’a ouverte', () => {
    // L'identité d'une grappe est l'ID de sa PREMIÈRE étape (unique par l'index d'append de `pushDie`),
    // pas `acteur + horloge` : les deux feuilles ci-dessous partagent leur instant de jeu, et leurs
    // quatre dés portent les deux MÊMES clés (`#0.hauteur`, `#0.degats`). Une identité par horloge les
    // ferait se relire l'un l'autre — A encaisserait la hauteur de B, et le dé montré serait jeté.
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('A', { kind: 'heros', station: 'greement' } as Partial<Combatant>),
        marin('B', { kind: 'heros', station: 'greement' } as Partial<Combatant>), coque()],
    });
    const par = (id: string) => banc.getState().party.find((c) => c.id === id)!;
    const CTX = { idNeuf: idsDeTest, auteurId: null, hull: coque(), now: 1000 }; // MÊME instant de jeu pour les deux feuilles
    applyLeafOps(banc.getState, banc.setState, par('A'), feuille(opsDeChute()), CTX);
    applyLeafOps(banc.getState, banc.setState, par('B'), feuille(opsDeChute()), CTX);
    expect(banc.getState().pendingCascade!.participants.map((s) => s.actorId)).toEqual(['A', 'B']);
    // Poses par ACTEUR, dans l'ordre où ses dés s'ouvrent : A hauteur 2 puis dégâts 1, B hauteur 9 puis
    // dégâts 10. Les valeurs sont choisies pour que tout croisement change le total.
    const aPoser: Record<string, number[]> = { A: [2, 1], B: [9, 10] };
    draineCascade(banc.getState, 20, (st) => {
      if (!st.de || st.de.result) return undefined;
      const v = aPoser[st.actorId!]?.shift();
      expect(v, `étape sans pose prévue : ${st.id}`).toBeDefined();
      return v;
    });
    expect(200 - par('A').wounds.current, 'A : 3×2 m + 1 − BE').toBe(3 * 2 + 1 - BE);
    expect(200 - par('B').wounds.current, 'B : 3×9 m + 10 − BE').toBe(3 * 9 + 10 - BE);
  });

});

describe('(iv) une chute de hauteur CONNUE ouvre AUSSI son dé (`chuteDe`)', () => {
  beforeEach(() => {
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('h1', { kind: 'heros' } as Partial<Combatant>), marin('h2', { kind: 'heros' } as Partial<Combatant>)],
    });
  });
  const par = (id: string) => banc.getState().party.find((c) => c.id === id)!;

  it('effondrement / chute de selle / Effet d’auteur : UNE étape par tombant, rien en silence', () => {
    ouvrirChute(banc.getState, banc.setState, par('h1'), 4);
    ouvrirChute(banc.getState, banc.setState, par('h2'), 4);
    const p = banc.getState().pendingCascade!;
    expect(p.participants.map((s) => s.kind)).toEqual(['chuteDe', 'chuteDe']);
    expect(p.participants.map((s) => s.actorId)).toEqual(['h1', 'h2']);
    expect(p.participants.map((s) => s.de!.spec)).toEqual([{ n: 1, sides: 10 }, { n: 1, sides: 10 }]);
    expect(par('h1').wounds.current, 'aucun dégât avant le dé').toBe(200);
  });

  it('le dé POSÉ décide : 3×4 m + d10 − BE, et l’État À Terre suit la perte', () => {
    ouvrirChute(banc.getState, banc.setState, par('h1'), 4);
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, st.id);
    banc.getState().jetValider('cascade');
    expect(200 - par('h1').wounds.current).toBe(3 * 4 + 8 - BE);
    expect(hasCondition(par('h1'), 'a-terre'), 'perte (17) > BE (3), LDB 15 l.84').toBe(true);
    const j = banc.getState().journal;
    const iChute = j.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'chute');
    const iPerte = j.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.cible === par('h1').id);
    const iTerre = j.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'a-terre' && e.fait.cible === par('h1').id && e.fait.valeur === 1);
    expect(j[iChute], JSON.stringify(j)).toEqual({ sorte: 'fait', fait: { genre: 'chute', cible: 'h1', camp: 'groupe', valeur: 4 }, nom: 'h1', deFixe: true });
    expect(iPerte, `le fait de la perte suit le fait de la chute : ${JSON.stringify(j)}`).toBe(iChute + 1);
    expect(j[iPerte], 'LDB 15 l.80').toEqual(expect.objectContaining({ fait: expect.objectContaining({ valeur: -17, mitigation: { pa: 'ignores', be: 'deduit' } }) }));
    expect(iTerre, `le fait d’À Terre suit la perte : ${JSON.stringify(j)}`).toBeGreaterThan(iPerte);
  });

  it('l’étape garde le fait de la perte, et sa rangée le publie (LDB 15 l.80)', () => {
    ouvrirChute(banc.getState, banc.setState, par('h1'), 4);
    ouvrirChute(banc.getState, banc.setState, par('h2'), 4);
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const p = banc.getState().pendingCascade!;
    const mitigation = { pa: 'ignores', be: 'deduit' } as const;
    expect(p.participants[0].faits?.filter((f) => f.genre === 'blessures')).toEqual([{ genre: 'blessures', cible: 'h1', camp: 'groupe', valeur: -17, mitigation }]);
    const lignes = jetsEnVue({ ...banc.getState(), pendingCascade: { ...p, cursor: p.participants.length } }).flatMap((j) => j.lignes);
    expect(lignes.flatMap((l) => l.consequences ?? []).filter((c) => c.genre === 'blessures')).toEqual([expect.objectContaining({ genre: 'blessures', valeur: -17, qui: 'h1', detail: { mitigation } })]);
  });

  it('l’étape est FIXABLE par le siège du tombant', () => {
    setDesFixes(true);
    ouvrirChute(banc.getState, banc.setState, par('h1'), 4);
    expect(canFixDie(banc.getState(), banc.getState().pendingCascade!.participants[0].actorId)).toBe(true);
  });

  it('la cible RETIRÉE entre l’ouverture et la pose : la conséquence est DITE, jamais perdue', () => {
    ouvrirChute(banc.getState, banc.setState, par('h1'), 4);
    const st = banc.getState().pendingCascade!.participants[0];
    // Le tombant quitte le jeu pendant que sa fenêtre est ouverte (mort, fuite, scène close). L'applier
    // n'a plus de corps où poser les Blessures : il le NOMME au journal au lieu de rendre en silence.
    banc.setState({ party: banc.getState().party.filter((c) => c.id !== 'h1') } as never);
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, st.id);
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);
    expect(banc.getState().journal.filter((e) => e.sorte === 'consequencePerdue'), 'la conséquence perdue se dit, une fois')
      .toMatchObject([{ sorte: 'consequencePerdue', source: { libelle: st.label }, absent: 'cible' }]);
    expect(banc.getState().pendingCascade, 'la séquence se referme').toBeNull();
  });

  it('la LIGNE dit ce que LA CHUTE a coûté, et le journal garde l’ordre : chute PUIS soin', () => {
    // La conséquence se lit par DIFFÉRENCE de Blessures : mesurée après que la suite a joué, elle
    // annonçait le SOLDE (− la chute + le soin), pas la chute. Ici la chute coûte 17 et le soin en rend
    // 27 (plafond) : un journal qui parle de 10 (ou qui soigne avant de faire tomber) est faux.
    seedBattleRng(3);
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('blessé', { kind: 'heros', wounds: { current: 190, max: 200 } } as Partial<Combatant>)],
    });
    runFlow(banc.getState, banc.setState, { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'fall', target: 'party', metres: 4 } },
      { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'heal', amount: 50 }] } },
    ] } as unknown as Flow);
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, st.id); // 3×4 + 8 − BE 3 = 17
    banc.getState().jetValider('cascade');
    const j = banc.getState().journal;
    const iChute = j.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.valeur === -17);
    const iSoin = j.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.valeur === 27);
    expect(iChute, `le fait de chute dit SA perte (17) — journal : ${JSON.stringify(j)}`).toBeGreaterThanOrEqual(0);
    expect(iSoin, 'le soin a bien été rejoué').toBeGreaterThanOrEqual(0);
    expect(iSoin, 'la cause est dite AVANT la suite qu’elle a fait attendre').toBeGreaterThan(iChute);
  });
});

describe('(v) ORDRE AUTHORÉ : ce qui suit une feuille à dé attend le dé, il ne passe pas devant', () => {
  // Un dé qui part à la porte suspend son LOT : la suite est SA continuation. Sans cela, « il tombe
  // PUIS on le soigne » devenait « on le soigne PUIS il tombe » — les soins étaient écrêtés au plafond
  // avant la chute, et le héros finissait plus bas que ce que l'auteur a écrit.
  const heros = () => banc.getState().party.find((c) => c.id === 'h1')!;

  beforeEach(() => {
    seedBattleRng(3);
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('h1', { kind: 'heros', wounds: { current: 190, max: 200 } } as Partial<Combatant>)],
    });
  });

  it('walker de SCÈNE (`runFlow`) : chute (−17) PUIS soin (+50, plafonné) → 200, jamais 183', () => {
    const flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'fall', target: 'party', metres: 4 } },
      { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'heal', amount: 50 }] } },
    ] } as unknown as Flow;
    runFlow(banc.getState, banc.setState, flow);
    expect(heros().wounds.current, 'rien du lot ne s’applique avant le dé').toBe(190);
    const st = banc.getState().pendingCascade!.participants[0];
    expect(st.kind).toBe('chuteDe');
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, st.id); // 3×4 + 8 − BE 3 = 17
    banc.getState().jetValider('cascade');
    // 190 − 17 = 173, puis +50 → plafond 200. Dans l'ORDRE INVERSE : 190 + 50 = 200 (40 perdus au
    // plafond) puis −17 = 183 — c'est ce 183 que l'ordre authoré interdit.
    expect(heros().wounds.current).toBe(200);
  });

  it('walker de COMBAT (`runCombatFlow`) : même invariant sur une pile d’effet déclenché', () => {
    const cible = heros();
    const flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: opsDeChute() } },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 50 }] } },
    ] } as unknown as Flow;
    banc.setState({ party: [{ ...cible, station: 'nid-de-pie' } as Combatant, coque()] });
    runCombatFlow({ get: banc.getState, set: banc.setState, target: heros(), caster: heros(), label: 'Mât brisé', opsCtx: { hull: coque() } }, flow);
    expect(heros().wounds.current, 'la suite de la pile attend le dé').toBe(190);
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 4, st.id); // nid-de-pie : 25 m entiers, dé = Dégâts
    banc.getState().jetValider('cascade');
    // 190 − (3×25 + 4 − 3) = 114, puis +50 = 164. Ordre inverse : 190+50 → 200, puis −76 = 124.
    expect(heros().wounds.current).toBe(190 - (3 * 25 + 4 - BE) + 50);
  });

  // Le `sequence` PLAT ci-dessus n'exerce qu'une vidange de lot. Les deux nœuds qui BRANCHENT (`si`, `test`)
  // vident le lot PUIS poursuivent la pile : c'est là que le signal meurt. Le nœud courant, que le lot
  // n'a pas consommé, repart donc EN TÊTE de la continuation — il branche sur l'état que la conséquence
  // aura produit, jamais sur celui d'avant le dé.
  it('walker de SCÈNE, nœud `if` : la branche attend le dé — 200, jamais 183', () => {
    const flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'fall', target: 'party', metres: 4 } },
      { kind: 'si', condition: { kind: 'always' }, alors: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'heal', amount: 50 }] } } },
    ] } as unknown as Flow;
    runFlow(banc.getState, banc.setState, flow);
    expect(heros().wounds.current, 'la branche ne s’évalue même pas avant le dé').toBe(190);
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, st.id);
    banc.getState().jetValider('cascade');
    expect(heros().wounds.current).toBe(200);
  });

  it('walker de SCÈNE, nœud `test` : la modale de jet ne s’ouvre qu’APRÈS le dé de chute', () => {
    const flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'fall', target: 'party', metres: 4 } },
      { kind: 'test', test: { skill: { id: 'escalade' }, difficulty: 'intermediaire' },
        reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
    ] } as unknown as Flow;
    banc.setState({ pendingCascade: null } as never);
    runFlow(banc.getState, banc.setState, flow);
    expect(testOuvert(banc.getState()), 'une modale de jet ouverte par-dessus un dé en vol').toBeNull();
    expect(heros().wounds.current).toBe(190);
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, st.id);
    banc.getState().jetValider('cascade');
    expect(heros().wounds.current, 'la chute s’est encaissée la première').toBe(190 - 17);
    expect(testOuvert(banc.getState()), 'le nœud `test` a repris sa place en tête de la continuation').not.toBeNull();
  });

  it('walker de COMBAT, nœud `if` : même invariant sur une pile d’effet déclenché', () => {
    const cible = heros();
    banc.setState({ party: [{ ...cible, station: 'nid-de-pie' } as Combatant, coque()] });
    const flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: opsDeChute() } },
      { kind: 'si', condition: { kind: 'always' }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 50 }] } } },
    ] } as unknown as Flow;
    runCombatFlow({ get: banc.getState, set: banc.setState, target: heros(), caster: heros(), label: 'Mât brisé', opsCtx: { hull: coque() } }, flow);
    expect(heros().wounds.current, 'la branche attend le dé').toBe(190);
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 4, st.id);
    banc.getState().jetValider('cascade');
    expect(heros().wounds.current).toBe(190 - (3 * 25 + 4 - BE) + 50);
  });

  it('grappe à DEUX dés (gréement) : la suite attend le 2ᵉ dé, que l’applier du 1ᵉʳ a poussé (#4011 G1)', () => {
    const cible = heros();
    banc.setState({ party: [{ ...cible, station: 'greement', wounds: blessuresDeBase(200, 100) } as Combatant, coque()] });
    const flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: opsDeChute() } },
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1000 }] } },
    ] } as unknown as Flow;
    runCombatFlow({ get: banc.getState, set: banc.setState, target: heros(), caster: heros(), label: 'Mât brisé', opsCtx: { hull: coque() } }, flow);
    const hauteur = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 11, hauteur.id);
    banc.getState().jetValider('cascade');
    expect(heros().wounds.current, 'le soin attend le dé des Dégâts').toBe(100);
    const pc = banc.getState().pendingCascade!;
    const degats = pc.participants[pc.cursor];
    banc.getState().jetImposerLeResultat('cascadeTirage', 4, degats.id);
    banc.getState().jetValider('cascade');
    // 100 − (3×11 + 4 − 3) = 66, puis +1000 → plafond 200. Soin avant le 2ᵉ dé : 200 − 34 = 166.
    expect(heros().wounds.current).toBe(200);
  });
});

describe('(vi) CONTEXTE de la feuille : la reprise applique le MÊME contexte que le chemin direct', () => {
  // Une feuille différée se reprend depuis une étape SÉRIALISÉE : son contexte doit traverser. Le
  // reconstruire « de mémoire » perdait `{woundsDealt}` (Absorption, EDO 82 l.53), qui tombait à 0.
  const ops = () => [...opsDeChute(), { op: 'wounds', amount: { woundsDealt: true }, ignoreTB: true, ignoreAP: true }] as GameOp[];
  const CTX = () => ({ hull: coque(), woundsDealt: 7 });

  it('`{woundsDealt}` (EDO 82 l.53) survit à la porte : même perte des deux côtés', () => {
    const direct = marin('direct', { station: 'nid-de-pie' } as Partial<Combatant>);
    applyOps(direct, ops(), { auteurId: null, idNeuf: idsDeTest, ...CTX(), des: new Map([[cleDeDe(0, 'degats'), 5]]) });

    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('porte', { kind: 'heros', station: 'nid-de-pie' } as Partial<Combatant>), coque()] });
    const parLaPorte = banc.getState().party[0];
    applyLeafOps(banc.getState, banc.setState, parLaPorte, feuille(ops()), { auteurId: null, idNeuf: idsDeTest, ...CTX() });
    const st = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetImposerLeResultat('cascadeTirage', 5, st.id);
    banc.getState().jetValider('cascade');
    const apres = banc.getState().party.find((c) => c.id === 'porte')!;
    expect(200 - apres.wounds.current, '25 m × 3 + dé 5 − BE 3, PUIS les 7 Blessures d’Absorption').toBe(3 * 25 + 5 - BE + 7);
    expect(200 - apres.wounds.current, 'parité avec le chemin direct').toBe(200 - direct.wounds.current);
  });

  it('la PARTITION d’`OpsCtx` est totale et disjointe, et `gelerOpsCtx` n’en perd aucun champ', () => {
    const seaux = [OPS_CTX_GELES, OPS_CTX_PAR_REFERENCE, OPS_CTX_REBATIS].flat();
    expect(new Set(seaux).size, 'aucun champ dans deux seaux à la fois').toBe(seaux.length);
    // Un contexte qui porte TOUS les champs gelables : le gel les rend tous. Sortir un champ du seau
    // `OPS_CTX_GELES` le fait disparaître ici — et c'est ce que la reprise perdrait.
    const plein = tableTotale(OPS_CTX_GELES, () => 1) as unknown as OpsCtx;
    expect(Object.keys(gelerOpsCtx(plein)).sort()).toEqual([...OPS_CTX_GELES].sort());
  });
});

describe('(vii) les dés d’une op IMBRIQUÉE passent par la porte (#7587)', () => {
  const imbriquee = () => [{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 5, ops: opsDeChute() }, { min: 6, max: 10, ops: [] }] }] as unknown as GameOp[];
  const jouer = (rangee: number) => {
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('gabier', { kind: 'heros', station: 'greement' } as Partial<Combatant>), coque()] });
    applyLeafOps(banc.getState, banc.setState, banc.getState().party[0], feuille(imbriquee()), { auteurId: null, idNeuf: idsDeTest, hull: coque() });
    const poses = [rangee, 11, 4];
    return draineEtapes(banc.getState, 9, () => poses.shift()).length;
  };

  it('la rangée tombée ouvre les deux dés de sa chute, et les Dégâts sont ceux des dés posés', () => {
    expect(jouer(5), 'la table, la hauteur, les Dégâts').toBe(3);
    expect(banc.getState().party[0].wounds.current).toBe(200 - (3 * 11 + 4 - BE));
  });

  it('la rangée sans chute n’en ouvre aucun', () => {
    expect(jouer(6)).toBe(1);
    expect(banc.getState().party[0].wounds.current).toBe(200);
  });
});

describe('(viii) un contexte que la reprise ne saurait pas rebâtir REFUSE de se différer', () => {
  it('`onOpposingAdvantage` (`onTurnStart`) se porte et se rebâtit sur son porteur ; sans porteur, il lève', () => {
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('gabier', { kind: 'heros' } as Partial<Combatant>)] });
    const gabier = banc.getState().party[0];
    expect(ctxRepris(banc.getState, banc.setState, porterOpsCtx({ auteurId: gabier.id, idNeuf: idsDeTest, caster: gabier }))?.onOpposingAdvantage).toBeUndefined();
    expect(() => porterOpsCtx({ auteurId: null, idNeuf: idsDeTest, onOpposingAdvantage: () => [] })).toThrow(/onOpposingAdvantage/);
  });

  it('`onCorruptionExposure` se porte et se rebâtit après un aller-retour JSON : le Test d’Exposition s’ouvre chez sa cible (LDB 19 l.29)', () => {
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marin('h1', { kind: 'heros' } as Partial<Combatant>)] });
    const porte = JSON.parse(JSON.stringify(porterOpsCtx({ auteurId: null, idNeuf: idsDeTest, onCorruptionExposure: () => {} })));
    ctxRepris(banc.getState, banc.setState, porte)!.onCorruptionExposure!(banc.getState().party[0], { niveau: 'mineure', auteurId: null }, 'physique', undefined, []);
    expect(corruptionDue(banc.getState())).toMatchObject({ heroId: 'h1', niveau: 'mineure', nature: 'physique' });
  });

  it('rebâti après un aller-retour JSON, il crédite la réserve ADVERSE du porteur ennemi (MDG 82 l.13)', () => {
    setRule('combat-aa-avantage-groupe', true);
    try {
      const heros = marin('h1', { kind: 'heros' } as Partial<Combatant>);
      const porteur = marin('e1', { kind: 'ennemi' } as Partial<Combatant>);
      banc.setState({ battle: { combatants: [heros, porteur], advantagePools: { allies: 0, adversaires: 0 } } as unknown as BattleState,
        pendingCascade: null, suspendedCascades: [], journal: [], party: [heros] });
      const porte = JSON.parse(JSON.stringify(porterOpsCtx({ auteurId: porteur.id, idNeuf: idsDeTest, caster: porteur, onOpposingAdvantage: () => [] })));
      const lignes = ctxRepris(banc.getState, banc.setState, porte)!.onOpposingAdvantage!(2);
      expect(banc.getState().battle!.advantagePools, 'les alliés, camp adverse du porteur, gagnent +2').toEqual({ allies: 2, adversaires: 0 });
      expect([heros.advantage, porteur.advantage]).toEqual([2, 0]);
      expect(lignes).toHaveLength(1);
    } finally {
      resetRule('combat-aa-avantage-groupe');
    }
  });
});

describe('(ix) FIN DE COMBAT : un dé en vol n’est pas piétiné par le teardown', () => {
  const par = (id: string) => banc.getState().party.find((c) => c.id === id)!;

  beforeEach(() => {
    banc.setState({
      battle: null, pendingVictory: null, pendingCascade: null, suspendedCascades: [], journal: [], partyWiped: false,
      party: [marin('h1', { kind: 'heros' } as Partial<Combatant>), marin('h2', { kind: 'heros' } as Partial<Combatant>)],
    });
  });

  it('VICTOIRE : la séquence PARQUÉE attend le dé, puis la couture universelle la reprend', () => {
    // `resumeSuspendedCascade` ne résume QUE sur slot LIBRE : la chute en vol tient le slot, et le
    // teardown de victoire ne l'écrase pas. La reprise vient ensuite, à la clôture de la cascade —
    // c'est la même couture (noyau/cascade.ts), jamais un checkpoint parallèle.
    ouvrirChute(banc.getState, banc.setState, par('h2'), 4);
    suspendActiveCascade(banc.getState, banc.setState); // ex. une journée de voyage parquée par l'abordage
    ouvrirChute(banc.getState, banc.setState, par('h1'), 4);
    banc.getState().fenetreFermer('victoire');
    const enVol = banc.getState().pendingCascade!;
    expect(enVol.participants[0].actorId, 'le teardown n’a pas piétiné le dé en vol').toBe('h1');
    expect(banc.getState().suspendedCascades, 'la parquée est restée parquée').toHaveLength(1);
    banc.getState().jetImposerLeResultat('cascadeTirage', 8, enVol.participants[0].id);
    banc.getState().jetValider('cascade');
    expect(200 - par('h1').wounds.current, 'la chute s’est bien encaissée').toBe(3 * 4 + 8 - BE);
    expect(banc.getState().pendingCascade?.participants[0].actorId, 'la parquée reprend le slot libéré').toBe('h2');
    expect(banc.getState().suspendedCascades).toHaveLength(0);
  });

  it('DÉFAITE (groupe anéanti) : la continuation part avec les flux — il n’y a plus personne à qui l’appliquer', () => {
    ouvrirChute(banc.getState, banc.setState, par('h1'), 4);
    expect(banc.getState().pendingCascade).not.toBeNull();
    banc.setState({ party: banc.getState().party.map((c) => ({ ...c, dead: true })) });
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(true);
    expect(banc.getState().pendingCascade, 'plus de dé en vol : la partie est finie').toBeNull();
    expect(banc.getState().suspendedCascades).toEqual([]);
  });
});

describe('(x) CLÔTURE DU VERBE : ce que le site allait faire APRÈS son Flow attend le dé', () => {
  // Le défaut a reculé d'un anneau à chaque passe : la suite du LOT, puis la suite de la PILE du
  // walker, puis la suite du VERBE APPELANT. La continuation ne portait qu'un `Flow` ; ce que le site
  // enchaînait ensuite (l'horloge d'une fouille, l'avancée d'un dialogue, un seam de Test raté) n'en
  // était pas un et passait devant. Une `Cloture` est un VERBE SÉRIALISABLE que l'étape porte comme
  // son Flow.
  const marinBlesse = (id: string): Combatant =>
    marin(id, { kind: 'heros', wounds: { current: 190, max: 200 } } as Partial<Combatant>);
  const CHUTE: Flow = { kind: 'effet', effet: { type: 'fall', target: 'party', metres: 4 } } as unknown as Flow;
  const DIT = (desc: string): Flow => ({ kind: 'effet', effet: { type: 'journal', desc } } as unknown as Flow);
  const dialogueDUnSaut = (): Dialogue => ({
    id: 'd-saut', start: { id: 'n1' },
    nodes: [
      { id: 'n1', desc: '.', choix: [{ id: 'sauter', label: 'Sauter', next: { id: 'n2' }, flow: CHUTE }] },
      { id: 'n2', desc: 'De l’autre côté.', choix: [{ id: 'continuer', label: 'Continuer' }] },
    ],
  } as unknown as Dialogue);

  /** Pose le dé de l'étape SOUS LE CURSEUR (une grappe en compte plusieurs) et valide. */
  const dialogueDeDeuxSauts = (): Dialogue => ({
    id: 'd-deux', start: { id: 'n1' },
    nodes: [
      { id: 'n1', desc: '.', choix: [{ id: 'sauter-deux-fois', label: 'Sauter deux fois', next: { id: 'n2' }, flow: { kind: 'sequence', etapes: [CHUTE, CHUTE] } }] },
      { id: 'n2', desc: 'Enfin.', choix: [{ id: 'continuer', label: 'Continuer' }] },
    ],
  } as unknown as Dialogue);

  const poseLeDe = (v: number): void => { avanceEtapeCascade(banc.getState, () => v); };

  it('DIALOGUE : « le dialogue n’avance jamais sous une modale de jet » vaut aussi d’un DÉ', () => {
    // Une branche de Test qui ouvre un dé ne tient plus de Test : le dialogue attend quand même le dé.
    seedBattleRng(3);
    const d = dialogueDUnSaut();
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      scene: { ...emptyScene('scene-test'), dialogues: [d] } as never, gameTime: 1000, party: [marinBlesse('h1')],
      screen: 'campaign', dialogue: ouvrirDialogue({ ...banc.getState(), dialogueHistory: [] }, d),
    });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'sauter');
    expect(banc.getState().pendingCascade, 'le saut a ouvert son dé de chute').not.toBeNull();
    expect(banc.getState().dialogue?.nodeId, 'le nœud suivant n’est pas encore là').toBe('n1');
    poseLeDe(8);
    expect(banc.getState().party[0].wounds.current, '190 − (3×4 + 8 − BE 3)').toBe(190 - 17);
    expect(banc.getState().dialogue?.nodeId, 'la clôture a joué APRÈS la conséquence').toBe('n2');
  });

  it('HORLOGE de la clôture : l’événement PROGRAMMÉ se joue sur des Blessures ENCAISSÉES', () => {
    // `avancerLeTemps` tire `fireScheduledEffects` et les ticks (Hémorragique, Poison, agonie). Jouée
    // devant le dé, l'horloge les tire sur des Blessures que la chute n'a pas ôtées : le tick lit un
    // état que la conséquence en vol va contredire.
    // Ici la clôture est la FERMETURE du dialogue (choix sans `next`), qui horodate la conversation.
    seedBattleRng(3);
    const d = {
      id: 'd-clot', start: { id: 'n1' },
      nodes: [{ id: 'n1', desc: '.', choix: [{ id: 'sauter', label: 'Sauter', flow: CHUTE }] }],
    } as unknown as Dialogue;
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      scene: { ...emptyScene('scene-test'), dialogues: [d] } as never, gameTime: 1000, party: [marinBlesse('h1')],
      scheduledEffects: [{ executeAt: 1003, flow: DIT('événement programmé') }],
      screen: 'campaign', dialogue: ouvrirDialogue({ ...banc.getState(), dialogueHistory: [] }, d),
    });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'sauter');
    expect(banc.getState().gameTime, 'l’horloge attend le dé').toBe(1000);
    expect(banc.getState().scheduledEffects, 'rien n’est encore dû').toHaveLength(1);
    poseLeDe(8);
    const s = banc.getState();
    expect(s.gameTime, 'la clôture d’horloge a joué').toBeGreaterThan(1000);
    expect(s.scheduledEffects, 'l’événement programmé a été consommé APRÈS').toHaveLength(0);
    const iChute = s.journal.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.valeur === -17);
    const iEvt = s.journal.findIndex((l) => texteRedige(l).includes('événement programmé'));
    expect(iChute).toBeGreaterThanOrEqual(0);
    expect(iEvt, 'la cause avant la clôture qu’elle a fait attendre').toBeGreaterThan(iChute);
  });

  it('DEUX déclencheurs de zone : le second est la SUITE du premier, pas son concurrent', () => {
    seedBattleRng(3);
    const rect = { x: 0, y: 0, w: 3, h: 3 };
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [], flags: {}, scheduledEffects: [],
      scene: { ...emptyScene('scene-test'), triggers: [
        { id: 't1', rect, once: true, flow: CHUTE },
        { id: 't2', rect, once: true, flow: DIT('second déclencheur') },
      ] } as never,
      partyPos: { x: 1, y: 1, z: 0 } as never, gameTime: 1000, party: [marinBlesse('h1')],
    });
    checkTriggers(banc.getState, banc.setState);
    expect(banc.getState().journal.some((l) => texteRedige(l).includes('second déclencheur')), 'il attend le dé').toBe(false);
    poseLeDe(8);
    const s = banc.getState();
    expect(s.party[0].wounds.current).toBe(190 - 17);
    expect(s.journal.some((l) => texteRedige(l).includes('second déclencheur')), 'joué APRÈS').toBe(true);
    expect(s.flags['__trigger_t2'], 'son marquage `once` a suivi son Flow').toBe(true);
  });

  it('la clôture repart avec le dé SUIVANT quand la continuation en rouvre un', () => {
    // Deux chutes à la file : la clôture (l'avancée du dialogue) ne doit pas se jouer entre les deux.
    seedBattleRng(3);
    const d = dialogueDeDeuxSauts();
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      scene: { ...emptyScene('scene-test'), dialogues: [d] } as never, gameTime: 1000, party: [marinBlesse('h1')],
      screen: 'campaign', dialogue: ouvrirDialogue({ ...banc.getState(), dialogueHistory: [] }, d),
    });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'sauter-deux-fois');
    poseLeDe(8);
    expect(banc.getState().pendingCascade, 'la 2ᵉ chute a ouvert son dé').not.toBeNull();
    expect(banc.getState().dialogue?.nodeId, 'la clôture est repartie avec LUI').toBe('n1');
    poseLeDe(8);
    expect(banc.getState().dialogue?.nodeId, 'elle joue quand la grappe entière est retombée').toBe('n2');
  });

  it('DEUX confidences sur la MÊME étape s’AJOUTENT — la première suite n’est pas écrasée', () => {
    // La sortie de la victoire confie le reste du butin PUIS la continuation d'`onContinue` (#2689).
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], party: [marinBlesse('h1')] });
    ouvrirChute(banc.getState, banc.setState, banc.getState().party[0], 4);
    confierLaSuite(banc.setState, [{ verbe: 'reprendreFlow', flow: DIT('LOT-A') }]);
    confierLaSuite(banc.setState, [{ verbe: 'reprendreFlow', flow: DIT('LOT-B') }]);
    poseLeDe(8);
    const j = banc.getState().journal;
    expect(j.some((l) => texteRedige(l).includes('LOT-A')), 'la 1re suite confiée a joué').toBe(true);
    expect(j.findIndex((l) => texteRedige(l).includes('LOT-B')), 'et la 2e APRÈS elle')
      .toBeGreaterThan(j.findIndex((l) => texteRedige(l).includes('LOT-A')));
  });

  it('#2689 (8) — une clôture PUIS un Flow confiés au même porteur se jouent dans l’ordre de la confidence', () => {
    seedBattleRng(3);
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], flags: {}, party: [marinBlesse('h1')] });
    ouvrirChute(banc.getState, banc.setState, banc.getState().party[0], 4);
    confierLaSuite(banc.setState, [{ verbe: 'marquerActionJouee', entityId: 'e', actionId: 'a' }]);
    confierLaSuite(banc.setState, [{ verbe: 'reprendreFlow',
      flow: { kind: 'si', condition: { kind: 'flag', expr: cleActionJouee('e', 'a') }, alors: DIT('VU'), sinon: DIT('PAS-VU') } as Flow }]);
    poseLeDe(8);
    const j = banc.getState().journal;
    expect(j.some((l) => texteRedige(l).includes('PAS-VU')), 'le Flow confié APRÈS la clôture la voit jouée').toBe(false);
    expect(j.some((l) => texteRedige(l).includes('VU'))).toBe(true);
  });

  it('#2689 (8b) — setTime tire deux effets programmés dont une chute : l’effet du même pas passe AVANT la suite du lot', () => {
    seedBattleRng(3);
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], flags: {}, party: [marinBlesse('h1')],
      gameTime: 600, scheduledEffects: [{ executeAt: 610, flow: CHUTE }, { executeAt: 610, flow: DIT('E2-MEME-PAS') }] });
    jouerFlowEntier(runFlow(banc.getState, banc.setState,
      { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setTime', heure: 12 } as Effect }, DIT('X-SUITE-DU-LOT')] }));
    expect(banc.getState().pendingCascade, 'la chute programmée a ouvert son dé').not.toBeNull();
    poseLeDe(8);
    const j = banc.getState().journal;
    const e2 = j.findIndex((l) => texteRedige(l).includes('E2-MEME-PAS'));
    expect(e2, 'l’effet du même pas d’horloge a joué').toBeGreaterThanOrEqual(0);
    expect(j.findIndex((l) => texteRedige(l).includes('X-SUITE-DU-LOT')), 'la suite du lot APRÈS lui').toBeGreaterThan(e2);
  });

  it('#2689 (9) — un lot de butin qui rend la main confie son équipement, offert à la fenêtre APRÈS le dé', () => {
    seedBattleRng(3);
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], pendingLoot: null, party: [marinBlesse('h1')] });
    const issue = applyEffectsLoot(banc.getState, banc.setState, [
      { type: 'fall', target: 'groupe', metres: 4 } as unknown as Effect,
      { type: 'giveTrapping', custom: 'Talisman-sonde' } as Effect,
    ], 'Fouille');
    expect(issue, 'le lot a rendu la main').toBe(MAIN_RENDUE);
    expect(banc.getState().pendingLoot, 'rien n’est offert devant le dé').toBeNull();
    poseLeDe(8);
    const s = banc.getState();
    expect({ titre: s.pendingLoot?.title, fenetre: s.pendingLoot?.gear.map((g) => g.label) ?? [],
      surLeHeros: (s.party[0].items ?? []).some((i) => i.label === 'Talisman-sonde') })
      .toEqual({ titre: 'Fouille', fenetre: ['Talisman-sonde'], surLeHeros: false });
  });

  it('#2689 (9b) — le reste du lot et son équipement rejouent sous le TITRE du lot : une seule fenêtre « Fouille »', () => {
    seedBattleRng(3);
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], pendingLoot: null, party: [marinBlesse('h1')] });
    jouerFlowEntier(applyEffectsLoot(banc.getState, banc.setState, [
      { type: 'fall', target: 'groupe', metres: 4 } as unknown as Effect,
      effetDArgentDuGroupe({ gold: 1 }),
      { type: 'giveTrapping', custom: 'Talisman-sonde' } as Effect,
    ], 'Fouille'));
    poseLeDe(8);
    const s = banc.getState();
    expect({ titre: s.pendingLoot?.title, or: s.pendingLoot?.gold, gear: s.pendingLoot?.gear.map((g) => g.label) })
      .toEqual({ titre: 'Fouille', or: { gold: 1, silver: 0, brass: 0 }, gear: ['Talisman-sonde'] });
  });

  it('SAUVEGARDE entre deux dés : la clôture survit au round-trip JSON, et ne se joue qu’UNE fois', () => {
    // `pendingCascade` est sauvegardé : une clôture qui serait une fermeture JS ne survivrait pas, et
    // une suite laissée sur l'étape DÉJÀ validée se rejouerait au rechargement.
    seedBattleRng(3);
    const d = dialogueDeDeuxSauts();
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      scene: { ...emptyScene('scene-test'), dialogues: [d] } as never, gameTime: 1000, party: [marinBlesse('h1')],
      screen: 'campaign', dialogue: ouvrirDialogue({ ...banc.getState(), dialogueHistory: [] }, d),
    });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'sauter-deux-fois');
    poseLeDe(8);
    const clefs = ['pendingCascade', 'dialogue', 'party', 'scene', 'journal', 'gameTime', 'flags', 'scheduledEffects', 'suspendedCascades'] as const;
    const etat = banc.getState() as unknown as Record<string, unknown>;
    const save = JSON.parse(JSON.stringify(tableTotale(clefs, (k) => etat[k])));
    // #2689 : les maillons restants sont repartis avec le nouveau porteur ; l'étape validée a rendu sa suite.
    const suites = (save.pendingCascade as PendingCascade).participants
      .map((p) => p.meta?.apresSuite).filter((x): x is Suite => !!x);
    expect(suites.map((suite) => suite.map((c) => c.verbe)), 'UNE étape porte la suite, réduite à la clôture restante')
      .toEqual([['dialogueSuivant']]);
    banc.setState({ pendingCascade: null, dialogue: null, journal: [] } as never); // « nouvelle session »
    banc.setState(save as never); // rechargement
    expect(banc.getState().dialogue?.nodeId, 'la clôture attend toujours son dé').toBe('n1');
    poseLeDe(8);
    expect(banc.getState().dialogue?.nodeId).toBe('n2');
    expect(banc.getState().party[0].wounds.current, '190 − 17 − 17').toBe(156);
    expect(banc.getState().pendingCascade, 'la séquence se referme').toBeNull();
  });
});
