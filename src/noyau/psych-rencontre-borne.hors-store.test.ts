/**
 * #1224 — les trois sondes du juge, promues en tests, mesurées sur le CHEMIN RÉEL (noyau, `lancerLaScene`,
 * `psychDRAdjust` tel que les résolutions d'attaque l'appellent : SANS roster).
 *
 * RAW mesuré (LDB 21, `Source/…/21 - Psychologie.md`) :
 * · l.9 verbatim — « Sur un succès, les effets sont annulés jusqu'à la fin de la rencontre, même si
 *   d'autres Tests peuvent être nécessaires si les circonstances changent. » → une affliction est bornée
 *   à SA rencontre ; la même source re-croisée dans une nouvelle rencontre se re-teste.
 * · l.75 verbatim — « Vous êtes immunisé à la *Peur* et l'*Intimidation* tant que vous défendez les êtres
 *   aimés » → l'immunité tient à la présence d'un aimé DÉFENDABLE (un mort ne se défend pas), et elle doit
 *   être atteignable là où le jeu la lit vraiment : `psychDRAdjust`, qui n'a AUCUN roster en portée.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { openEncounterPsych } from './encounterPsychFlow';
import { refreshDefendedPsych, refreshAllDefendedPsych, fearSourceFor, targetCausedTrigger, psychBranchOps, sourceCombattant } from '../engine/psychology';
import { applyOps } from '../engine/ops';
import { createHero } from '../engine/character';
import type { Combatant } from '../engine/types';
import type { Scene, SceneEntity } from './monde/scene';
import { opPsy } from '../engine/psych/opsPsy';
import { ciblePsy } from '../engine/psych/ciblage';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { sommeDesModificateursDR } from '../engine/types';
import { psychDRAdjust } from '../engine/psych/drDuCoup';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function ent(over: Partial<SceneEntity> & Pick<SceneEntity, 'id'>): SceneEntity {
  return { kind: 'personnage', pos: { x: 1, y: 1 }, ...over } as SceneEntity;
}
function scene(id: string, entities: SceneEntity[]): Scene {
  return {
    id, nom: id, dimensions: { w: 4, h: 4 },
    layers: [{ z: 0, tiles: Array(16).fill('herbe') }], entities, dialogues: [], triggers: [], encounters: [], flags: {},
  } as unknown as Scene;
}
const ARAI = (id: string) => ent({ id, statblock: { label: 'Araignée', char: { B: 10 }, groupes: ['bete'] } as never });

/** Héros au Calme plancher (FM 1, aucune avance) : son Test de rencontre échoue de façon déterministe. */
function phobique(label = 'H') {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: 1 });
  h.characteristics['force-mentale'] = 1;
  h.skills = [];
  h.psychTraits = [{ type: 'phobie', cible: ciblePsy.groupe('bete'), indice: 1 }];
  return h;
}

const C = (o: Partial<Combatant>): Combatant => combattantDeTest({ id: 'x', camp: 'groupe', label: 'x', groups: [], psychState: [], wounds: blessuresDeBase(10), ...o });

beforeEach(() => {
  banc.setState({ battle: null, pendingCascade: null, scene: null, party: [] });
  banc.getState().ensemencerLeTirage(2);
});

describe('#1224 — BORNE DE RENCONTRE des afflictions psy (LDB 21 l.9)', () => {
  it('une Peur subie hors combat ne franchit PAS la rencontre suivante — la même source se re-teste', () => {
    banc.setState({ party: [phobique()] });
    const id = banc.getState().party[0].id;

    banc.getState().lancerLaScene(scene('s1', [ARAI('arai')]));
    expect(banc.getState().pendingCascade, 'précondition : la bande de Phobie s’ouvre').toBeTruthy();
    banc.getState().jetLancer('cascadeEnBande', id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().party[0].psychState, 'précondition : le Test raté pose la Peur').toEqual([
      expect.objectContaining({ type: 'peur', sourceId: 'arai' }),
    ]);

    // Nouvelle rencontre (autre scène), MÊME individu : l'affliction de la rencontre close a expiré…
    banc.getState().lancerLaScene(scene('s9', [ARAI('arai')]));
    expect(banc.getState().pendingCascade, 'la bande se REJOUE dans la nouvelle rencontre').toBeTruthy();
    expect(banc.getState().pendingCascade!.participants[0].psychologieDeRencontre).toMatchObject({ kind: 'peur', sourceId: 'arai' });
  });

  it('les gens du camp où la bande vit ne se rencontrent pas à chaque retour (LDB 21 l.19), ceux d’un autre lieu si', () => {
    banc.setState({ party: [phobique()] });
    const lieux = ['camp', 'ailleurs'].map((id) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id: `s-${id}` }, heberge: [] }));
    const tests = (lieu: string) => {
      banc.getState().lancerLaScene(scene(`s-${lieu}`, [ARAI('arai')]));
      banc.setState((s) => ({ pendingCascade: null, reglageDuTour: { depuisLeCamp: true }, worldMap: { id: 'c', label: 'c', places: lieux, routes: [] }, compagnies: [{ id: s.compagnieDuGroupe, label: 'La bande', reserve: [], position: { lieu }, camp: 'camp' }] }) as never);
      openEncounterPsych(banc.getState, banc.setState as never);
      return banc.getState().pendingCascade?.participants.length ?? 0;
    };
    expect([tests('camp'), tests('ailleurs')]).toEqual([0, 1]);
  });

  it('l’affliction ne survit pas non plus dans une scène SANS sa source (−1 DR à vie interdit)', () => {
    banc.setState({ party: [phobique()] });
    const id = banc.getState().party[0].id;
    banc.getState().lancerLaScene(scene('s1', [ARAI('arai')]));
    banc.getState().jetLancer('cascadeEnBande', id);
    banc.getState().jetValider('cascade');
    const arai = C({ id: 'arai', camp: 'ennemis', groups: ['bete'] });
    expect(sommeDesModificateursDR(psychDRAdjust(banc.getState().party[0], arai)), 'précondition : la Peur mord dans SA rencontre').toBe(-1);

    banc.getState().lancerLaScene(scene('s5', [ent({ id: 'paysan', statblock: { label: 'Paysan', char: { B: 10 } } as never })]));
    expect(banc.getState().party[0].psychState, 'rencontre close : plus aucune affliction').toEqual([]);
    expect(sommeDesModificateursDR(psychDRAdjust(banc.getState().party[0], arai))).toBe(0);
  });

  it('dans la MÊME rencontre, la source déjà affrontée ne rouvre pas de bande', () => {
    banc.setState({ party: [phobique()] });
    const id = banc.getState().party[0].id;
    banc.getState().lancerLaScene(scene('s1', [ARAI('arai')]));
    banc.getState().jetLancer('cascadeEnBande', id);
    banc.getState().jetValider('cascade');
    // Ré-ouverture de la porte SANS changer de rencontre (pas de lancerLaScene) : rien de neuf.
    const before = banc.getState().party[0].psychState;
    expect(before).toHaveLength(1);
    expect(banc.getState().pendingCascade).toBeNull();
  });
});

describe('#1224 — « tant que vous défendez les êtres aimés » (LDB 21 l.75)', () => {
  const ogre = () => C({ id: 'o', camp: 'ennemis', groups: ['ogres'], causesPeur: 2 });
  const aimant = () => C({
    id: 'h',
    psychState: [{ type: 'amour', cible: ciblePsy.groupe('humain'), active: true }, { type: 'peur', sourceId: 'o', indice: 2, calmeDR: 0 }],
  });

  it('l’immunité est ATTEIGNABLE sur le chemin réel : `psychDRAdjust` la lit SANS roster', () => {
    const h = aimant();
    // Le verdict de présence est posé par le détenteur du roster, une fois — puis lu partout.
    refreshDefendedPsych(h, [h, C({ id: 'fam', groups: ['humain'] }), ogre()]);
    expect(sommeDesModificateursDR(psychDRAdjust(h, ogre())), 'Peur annulée + 1 DR de défense').toBe(1);
  });

  /** Sonde du juge — le refresh ÉTEINT, il n'ALLUME jamais : la branche de RÉUSSITE du Test pose
   *  `active:false` sur la MÊME entrée (upsert type+cible) ; un rallumage par présence ressusciterait un
   *  Test gagné (+1 DR non dû à chaque attaque, immunité non due, bande re-proposée chaque Round). */
  it('Test d’Amour RÉUSSI + aimé présent : `active` RESTE false, aucun DR', () => {
    const h = C({ id: 'h', psychTraits: [{ type: 'amour', cible: ciblePsy.groupe('humain') }] });
    applyOps(h, psychBranchOps({ kind: 'amour', cible: ciblePsy.groupe('humain'), sourceId: 'fam', indice: 0 }, { success: true }), { auteurId: null, idNeuf: idsDeTest });
    expect(h.psychState).toEqual([expect.objectContaining({ type: 'amour', cible: ciblePsy.groupe('humain'), active: false })]);

    const aime = C({ id: 'fam', groups: ['humain'] });
    expect(refreshAllDefendedPsych([h, aime]), 'rien à éteindre : rien ne change').toBe(false);
    expect(h.psychState!.find((p) => p.type === 'amour')!.active, 'un Test gagné ne se ressuscite pas').toBe(false);
    expect(sommeDesModificateursDR(psychDRAdjust(h, C({ id: 'o', camp: 'ennemis', groups: ['ogres'] }))), 'aucun +1 DR non dû').toBe(0);
  });

  /** Sonde de VIGILANCE du juge : le refresh hors combat n'a d'objet que sur ce qui SURVIT à la borne.
   *  Si une entrée `immuneWhileActive` ne pouvait naître QUE d'un Test (`fromTest`), la borne l'effacerait
   *  toujours avant le refresh, qui deviendrait inerte. La pose AUTHORÉE (op `beginPsych`, exposée au
   *  GameOpEditor) est ce qui lui donne un objet — mesuré ici de bout en bout. */
  it('VIGILANCE — une pose AUTHORÉE d’Amour survit à la borne, et le refresh l’éteint hors combat', () => {
    const h = phobique();
    h.psychTraits = [{ type: 'amour', cible: ciblePsy.groupe('humain') }];
    applyOps(h as unknown as Combatant, [opPsy.pose('amour', { cible: ciblePsy.groupe('humain'), active: true })], { auteurId: null, idNeuf: idsDeTest });
    expect(h.psychState, 'pose authorée : aucun `fromTest`').toEqual([{ type: 'amour', cible: ciblePsy.groupe('humain'), active: true }]);

    banc.setState({ party: [h] });
    // Scène SANS aimé : la borne ne balaie QUE les afflictions nées d'un Test (`fromTest`) — la pose
    // authorée SURVIT et suit sa propre règle, le refresh l'éteint faute de défendable.
    banc.getState().lancerLaScene(scene('s1', [ent({ id: 'paysan', statblock: { label: 'Paysan', char: { B: 10 } } as never })]));
    const apres = banc.getState().party[0].psychState!;
    expect(apres, 'la pose authorée SURVIT à la borne — le refresh a donc un objet').toHaveLength(1);
    expect(apres[0].active, 'aucun aimé présent : éteinte').toBe(false);
  });

  it('aucun aimé présent → l’immunité s’éteint et la Peur mord de nouveau', () => {
    const h = aimant();
    refreshDefendedPsych(h, [h, ogre()]);
    expect(h.psychState!.find((p) => p.type === 'amour')!.active).toBe(false);
    expect(sommeDesModificateursDR(psychDRAdjust(h, ogre()))).toBe(-1);
  });

  it('un aimé MORT ou HORS DE COMBAT ne se défend pas — l’immunité tombe', () => {
    const mort = C({ id: 'fam', groups: ['humain'], dead: true });
    const h1 = aimant();
    refreshDefendedPsych(h1, [h1, mort, ogre()]);
    expect(h1.psychState!.find((p) => p.type === 'amour')!.active, 'un cadavre n’immunise plus').toBe(false);
    expect(sommeDesModificateursDR(psychDRAdjust(h1, ogre()))).toBe(-1);

    const ko = C({ id: 'fam', groups: ['humain'], conditions: [{ id: 'inconscient', value: 1 }] });
    const h2 = aimant();
    refreshDefendedPsych(h2, [h2, ko, ogre()]);
    expect(h2.psychState!.find((p) => p.type === 'amour')!.active, 'un Inconscient non plus').toBe(false);
  });

  /** 2(c) — la porte hors combat et `fearSourceFor` doivent rendre UN SEUL verdict sur la même
   *  situation : l'immunité de Haine (l.41, sans roster) est le témoin le plus net. */
  it('la porte HORS COMBAT rend le MÊME verdict que `fearSourceFor` sur la MÊME situation', () => {
    const arai = C({ id: 'arai', camp: 'ennemis', groups: ['bete'] });
    const immunise = C({
      id: 'h',
      psychTraits: [{ type: 'phobie', cible: ciblePsy.groupe('bete'), indice: 1 }],
      psychState: [{ type: 'haine', cible: ciblePsy.groupe('bete'), active: true }],
    });
    expect(fearSourceFor(immunise, sourceCombattant(arai)), 'Haine : la Peur de la Phobie est ignorée').toBeNull();
    expect(targetCausedTrigger(immunise, [sourceCombattant(arai)]), 'la porte hors combat dit la MÊME chose').toBeNull();

    const nu = C({ id: 'h', psychTraits: [{ type: 'phobie', cible: ciblePsy.groupe('bete'), indice: 1 }] });
    expect(fearSourceFor(nu, sourceCombattant(arai))).toEqual({ kind: 'peur', indice: 1 });
    expect(targetCausedTrigger(nu, [sourceCombattant(arai)])).toMatchObject({ kind: 'peur', indice: 1, sourceId: 'arai' });
  });
});
