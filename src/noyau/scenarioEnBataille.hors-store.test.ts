/**
 * LE SCÉNARIO D'UNE BATAILLE OUVERTE (`PoseDuScenario`, MyEdO/game#5215) : ses objets posés, trouvés, lâchés, exposants et
 * remis au vainqueur ; la réserve d'un camp, hors du plateau puis dedans. Chaque état se pose, aucun ne vient d'une
 * bataille jouée à la graine.
 */
import { describe, expect, it } from 'vitest';
import { COND, poserLEtat, sortirDeLaRencontre } from '../engine/conditions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { herosPlaces } from './compagnies';
import { deuxCompagnies } from './compagnies.testkit';
import { engage } from './creation/engagement.testkit';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { franchirLeTour } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { membresDe } from './blocs';
import { buildScene } from './mapSpec';
import { pursuitOf } from './pursuitFlow';
import type { Scene, VictoryCondition } from './monde/scene';
import type { ObjetTire, PoseDuScenario } from './scenariosDeBataille';

const cat = catalogueDuProcessus();
const [ECLAT, COFFRE, JOYAU] = ['malepierre-brute', 'coffre', 'joyau'];
const GROUPE = ['b1', 'b2', 'b3', 'b4'];
const ADVERSES = ['c1', 'c2', 'c3', 'c4'];
const lieu = (id: string, x: number) => ({ id, label: `Le ${id}`, area: { kind: 'rect' as const, x, y: 6, w: 2, h: 2 } });

function plateau(victoryCondition?: VictoryCondition): Scene {
  const s = buildScene({ id: 'plateau', label: 'Plateau', size: [24, 12], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [21, 2] }, encounters: [{ id: 'duel' }] });
  return { ...s, effectZones: [lieu('puits', 8), lieu('etal', 14)], encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' }, victoryCondition })) };
}

/** Le combat des deux compagnies sous le scénario `pose`, passé son ouverture. */
function ouverte(pose: Partial<PoseDuScenario>, victoryCondition?: VictoryCondition) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4 } });
  const get = banc.getState;
  const { candidats } = deuxCompagnies(get);
  for (const id of GROUPE) get().recruterLeHeros(engage(id));
  for (const id of ADVERSES) get().recruterLeHeros(engage(id), candidats);
  get().lancerLaScene(plateau(victoryCondition));
  get().lancerLeCombat('duel', undefined, { camps: { groupe: [{ compagnie: get().compagnieDuGroupe, membres: GROUPE }], adverses: [[{ compagnie: candidats, membres: ADVERSES }]] }, scenario: { label: 'Fixture', annonce: { groupe: 'Faites.', ennemis: 'Faites.' }, objets: [], aFouiller: [], aguerris: [], ...pose } });
  draineCascade(get);
  const de = (id: string) => get().battle!.combatants.find((c) => c.id === id)!;
  return {
    banc, get, de,
    porte: (id: string) => (de(id).items ?? []).filter((i) => i.trappingId === ECLAT || i.trappingId === COFFRE).map((i) => i.trappingId),
    auSol: () => Object.entries(get().objetsAuSol).map(([id, lot]) => ({ pos: get().scene!.entities.find((e) => e.id === id)!.pos, lot: lot.map((i) => i.trappingId) })),
    tomber: (...ids: string[]) => { for (const id of ids) { de(id).wounds.current = 0; poserLEtat(de(id), COND.inconscient, 1, cat, { auteur: null }); } constaterLesMisesHorsDeCombat(get, banc.setState); },
    aller: (id: string, x: number, y: number) => { de(id).pos = { x, y }; constaterLesMisesHorsDeCombat(get, banc.setState); },
    /** Le tour de `id`, son Action entière, à ramasser le premier objet au sol : au geste du joueur, ou à la décision de l'IA. */
    ramasser: (id: string) => {
      get().fenetreValider('debutDuRound');
      const [entityId, [objet]] = Object.entries(get().objetsAuSol)[0];
      const b = get().battle!;
      banc.setState({ battle: { ...b, turn: b.order.indexOf(id), acted: false, movementUsed: 0 } });
      if (de(id).camp === 'groupe') get().ramasserLObjet(entityId, objet.uid);
      else runEnemyAI(get, banc.setState, id);
    },
    /** Ces combattants sortis en fuyant, leurs poursuivants semés. */
    semer: (...ids: string[]) => { for (const id of ids) sortirDeLaRencontre(de(id), 'fuite', null, [], cat); banc.setState({ battle: { ...get().battle!, semes: ids } }); },
    juger: () => { checkBattleOver(get, banc.setState); draineCascade(get); return get().battle!.over?.groupe ?? null; },
  };
}
const eclat = (ou: ObjetTire['ou']): ObjetTire => ({ objet: ECLAT, contenu: [], ou });
const TRESOR: Partial<PoseDuScenario> = { objets: [{ objet: COFFRE, contenu: [JOYAU, JOYAU], ou: { cache: 'etal' } }], aFouiller: ['puits', 'etal'] };
const RETOUR: VictoryCondition = { type: 'reachZone', arrivees: [
  { camp: 'groupe', rect: { x: 0, y: 0, w: 2, h: 12 }, count: 1, avecLObjet: true },
  { camp: 'ennemis', rect: { x: 22, y: 0, w: 2, h: 12 }, count: 1, avecLObjet: true },
] };

describe('les objets du scénario (MyEdO/game#5215)', () => {
  it('se posent à leur case et sur leur porteur ; le porteur tombé lâche le sien seul, à ses pieds, le reste de son équipement non', () => {
    const { porte, auSol, tomber, de } = ouverte({ objets: [eclat({ case: { x: 11, y: 4 } }), eclat({ porteur: 'c1' }), eclat({ porteur: 'b1' })] });
    expect([auSol(), porte('c1'), porte('b1'), porte('c2')]).toEqual([[{ pos: { x: 11, y: 4 }, lot: [ECLAT] }], [ECLAT], [ECLAT], []]);
    const [avant, { x, y }] = [de('c1').items!.length, de('c1').pos!];
    tomber('c1');
    expect([auSol().slice(1), porte('c1'), de('c1').items!.length]).toEqual([[{ pos: { x, y }, lot: [ECLAT] }], [], avant - 1]);
    expect(porte('b1'), 'le porteur debout garde le sien').toEqual([ECLAT]);
  });

  it('le fuyard garde le sien', () => {
    const { porte, auSol, de, banc, get } = ouverte({ objets: [eclat({ porteur: 'c1' })] });
    sortirDeLaRencontre(de('c1'), 'fuite', null, [], cat);
    constaterLesMisesHorsDeCombat(get, banc.setState);
    expect([porte('c1'), auSol()]).toEqual([[ECLAT], []]);
  });

  it('expose chaque porteur une fois, l’adversaire aussi, à l’Influence du scénario ; sans elle, personne', () => {
    const { de, get, banc } = ouverte({ objets: [eclat({ porteur: 'c1' }), eclat({ porteur: 'b1' })], exposition: 'moderee' });
    constaterLesMisesHorsDeCombat(get, banc.setState);
    expect(['c1', 'b1', 'c2'].map((id) => de(id).corruptionExposure)).toEqual(['moderee', 'moderee', undefined]);
    de('c1').corruptionExposure = undefined; // l'exposition soldée
    constaterLesMisesHorsDeCombat(get, banc.setState);
    expect(de('c1').corruptionExposure, 'une fois par bataille').toBeUndefined();
    const sans = ouverte({ objets: [eclat({ porteur: 'c1' })] });
    constaterLesMisesHorsDeCombat(sans.get, sans.banc.setState);
    expect(sans.de('c1').corruptionExposure).toBeUndefined();
  });

  it('à la fin, ce qui est au sol va au vainqueur, une seule fois, et chacun garde ce qu’il porte', () => {
    const { porte, auSol, tomber, juger, get } = ouverte({ objets: [eclat({ case: { x: 11, y: 4 } }), eclat({ porteur: 'c1' }), eclat({ porteur: 'b2' })] });
    tomber(...ADVERSES);
    expect(juger()).toBe('victoire');
    expect([porte('b1'), porte('b2'), porte('c1'), auSol()]).toEqual([[ECLAT, ECLAT], [ECLAT], [], []]);
    expect(get().pendingVictory!.gear?.some((g) => g.transfert?.lot.some((i) => i.trappingId === ECLAT)) ?? false, 'au butin des vaincus, aucun').toBe(false);
  });

  it('à la défaite, il va au camp adverse', () => {
    const { porte, tomber, juger } = ouverte({ objets: [eclat({ case: { x: 11, y: 4 } })] });
    tomber(...GROUPE);
    expect([juger(), porte('c1')]).toEqual(['defaite', [ECLAT]]);
  });

  it('le coffre caché se trouve où il est, avec son contenu ; le lieu vide se ferme sans rien dire de l’autre', () => {
    const { aller, auSol, get } = ouverte(TRESOR, RETOUR);
    expect(auSol()).toEqual([]);
    aller('b1', 8, 6);
    expect([get().battle!.scenario!.cache!.aFouiller, auSol()]).toEqual([['etal'], []]);
    aller('c1', 14, 7);
    expect(get().battle!.log.flatMap(({ entree }) => (entree.sorte === 'geste' && entree.geste.verbe === 'fouillerLeLieu' ? [[entree.acteur!.id, entree.geste.lieu.id, entree.geste.trouves.map((o) => o.id)]] : [])))
      .toEqual([['b1', 'puits', []], ['c1', 'etal', [COFFRE]]]);
    expect([get().battle!.scenario!.cache, auSol()]).toEqual([undefined, [{ pos: { x: 14, y: 7 }, lot: [COFFRE, JOYAU, JOYAU] }]]);
  });

  it('le camp qui ramène le coffre à son bord gagne et le garde, contenu compris, l’un ou l’autre ; sans lui, son bord ne vaut rien', () => {
    for (const [id, x, issue] of [['b1', 0, 'victoire'], ['c1', 23, 'defaite']] as const) {
      const { aller, juger, de, porte, ramasser } = ouverte(TRESOR, RETOUR);
      aller(id, x, 9);
      expect(juger(), 'les mains vides').toBeNull();
      aller(id, 14, 6);
      ramasser(id);
      expect(porte(id)).toEqual([COFFRE]);
      aller(id, x, 9);
      expect(juger()).toBe(issue);
      expect(de(id).items!.filter((i) => i.trappingId === JOYAU)).toHaveLength(2);
    }
  });
});

describe('une menace se bat jusqu’au dernier (MyEdO/game#5215)', () => {
  it.each([[1, null], [undefined, 'victoire']] as const)('taille %s, trois des siens sur quatre à terre : %s', (menace, issue) => {
    const { banc, tomber, juger } = ouverte({});
    banc.setState((s) => ({
      profilsDeCompagnie: { gardiens: { menace } as never },
      compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? c : { ...c, pilotage: { profil: 'gardiens' } as never })),
    }));
    tomber('c1', 'c2', 'c3');
    expect(juger()).toBe(issue);
  });
});

describe('la réserve d’un camp (MyEdO/game#5215)', () => {
  const RESERVE: Partial<PoseDuScenario> = { reserve: { camp: 'ennemis', membres: ['c3', 'c4'], auRound: 2 } };
  const enBataille = (get: ReturnType<typeof ouverte>['get'], ids: string[]) => ids.map((id) => get().battle!.combatants.some((c) => c.id === id));

  it('hors du plateau au Round 1, elle tient son camp ; au Round 2 elle entre par son départ, à son rang d’Initiative, sans l’État Surpris', () => {
    const { get, tomber, juger, de } = ouverte(RESERVE);
    expect(enBataille(get, ADVERSES)).toEqual([true, true, false, false]);
    tomber('c1', 'c2');
    expect(juger(), 'la réserve attendue, la bataille continue').toBeNull();
    get().battle!.round = 2;
    expect(juger()).toBeNull();
    expect([enBataille(get, ADVERSES), get().battle!.scenario!.reserve]).toEqual([[true, true, true, true], undefined]);
    const rangs = get().battle!.order.map((id) => de(id).initiative!);
    expect([rangs.length, rangs]).toEqual([get().battle!.combatants.length, [...rangs].sort((a, b) => b - a)]);
    for (const id of ['c3', 'c4']) {
      expect(de(id).camp).toBe('ennemis');
      expect(Math.abs(de(id).pos!.x - 21)).toBeLessThanOrEqual(3);
      expect(de(id).conditions.map((c) => c.id)).not.toContain('surpris');
      expect(de(id).weapons.length).toBeGreaterThan(0);
    }
    expect(de('c3').pos).not.toEqual(de('c4').pos);
    tomber('c3', 'c4');
    expect(juger()).toBe('victoire');
  });

  it('celle du groupe tient le sien de même', () => {
    const { get, tomber, juger, de } = ouverte({ reserve: { camp: 'groupe', membres: ['b3', 'b4'], auRound: 2 } });
    expect(enBataille(get, GROUPE)).toEqual([true, true, false, false]);
    tomber('b1', 'b2');
    expect(juger()).toBeNull();
    get().battle!.round = 2;
    expect(juger()).toBeNull();
    expect([enBataille(get, GROUPE), de('b3').camp]).toEqual([[true, true, true, true], 'groupe']);
  });

  it('un chef aguerri au lieu y commande mieux, sur le plateau dès l’ouverture, de la réserve à son entrée', () => {
    const { get, juger, de } = ouverte({ ...RESERVE, aguerris: ['c1', 'c3'] });
    const bonus = (id: string) => (de(id).activeEffects ?? []).flatMap((e) => e.passive ?? []).filter((o) => o.op === 'skillDRBonus');
    expect([bonus('c1').length, bonus('c2').length]).toEqual([1, 0]);
    get().battle!.round = 2;
    juger();
    expect([bonus('c3').length, bonus('c4').length]).toEqual([1, 0]);
  });

  it('elle compte à l’effectif de la déroute ; la bande en fuite ne l’attend plus', () => {
    const { get, de, juger, banc } = ouverte(RESERVE);
    expect(get().battle!.bandes!.ennemis!.effectif).toEqual(ADVERSES);
    expect(membresDe(get().battle!, 'ennemis').map((c) => c.id)).toEqual(['c1', 'c2']);
    for (const id of ['c1', 'c2']) sortirDeLaRencontre(de(id), 'fuite', null, [], cat);
    banc.setState({ battle: { ...get().battle! } });
    expect(juger()).toBe('victoire');
  });
});

describe('un camp anéanti ne gagne rien (MyEdO/game#5215)', () => {
  const TENIR = (egalite: 'groupe' | 'ennemis'): VictoryCondition => ({ type: 'tenirLesZones', zones: ['puits', 'etal'], auRound: 6, egalite });

  it('le dernier du groupe meurt de son Hémorragie à la fin du dernier Round : la défaite, par élimination, à qui que revienne l’égalité', () => {
    for (const egalite of ['groupe', 'ennemis'] as const) {
      const { get, banc, de } = ouverte({}, TENIR(egalite));
      get().fenetreValider('debutDuRound');
      for (const id of ['b2', 'b3', 'b4']) { de(id).wounds.current = 0; poserLEtat(de(id), COND.inconscient, 1, cat, { auteur: null }); }
      const b1 = de('b1');
      b1.wounds.current = 1;
      b1.fate = 0;
      poserLEtat(b1, COND.hemorragique, 10, cat, { auteur: null });
      const b = get().battle!;
      banc.setState({ battle: { ...b, round: 6, turn: b.order.length - 1 } });
      franchirLeTour(get, banc.setState);
      draineCascade(get);
      expect([de('b1').dead, get().battle!.round, get().battle!.over?.groupe, get().battle!.raison]).toEqual([true, 7, 'defaite', { genre: 'elimination' }]);
    }
  });

  it('toute la bande en fuite, passé le dernier Round, a fui ; l’adversaire en fuite, elle gagne ; ce qui est au sol va à qui reste', () => {
    for (const [fuyards, egalite, issue, vainqueur] of [[GROUPE, 'groupe', 'fuite', 'c1'], [ADVERSES, 'ennemis', 'victoire', 'b1']] as const) {
      const { get, de, juger, porte, auSol, semer } = ouverte({ objets: [eclat({ case: { x: 11, y: 4 } }), eclat({ porteur: fuyards[0] })] }, TENIR(egalite));
      get().battle!.round = 7;
      semer(...fuyards);
      expect([juger(), get().battle!.raison]).toEqual([issue, { genre: 'elimination' }]);
      expect([porte(vainqueur), porte(fuyards[0]), auSol()], 'le fuyard qui a semé les siens garde le sien').toEqual([[ECLAT], [ECLAT], []]);
      expect(de(fuyards[0]).exitReason).toBe('fuite');
    }
  });

  it('la bande en fuite se poursuit avant que l’objectif ne la juge (MyEdO/game#511)', () => {
    const { get, de, banc } = ouverte({}, TENIR('ennemis'));
    get().fenetreValider('debutDuRound');
    for (const id of GROUPE) { de(id).pos = { x: 0, y: 2 + GROUPE.indexOf(id) }; sortirDeLaRencontre(de(id), 'fuite', null, [], cat); }
    checkBattleOver(get, banc.setState);
    expect([get().battle!.over, get().battle!.raison, pursuitOf(get())?.fuyards.map((f) => f.id)]).toEqual([null, undefined, GROUPE]);
  });
});

describe('la remise au vainqueur précède la fin de la rencontre (MyEdO/game#5215)', () => {
  it('le coffre remis au vainqueur à son bord ne vaut pas arrivée : la raison reste l’élimination', () => {
    for (const [id, x, vaincus] of [['b1', 1, ADVERSES], ['c1', 22, GROUPE]] as const) {
      const { aller, tomber, juger, porte, get } = ouverte(TRESOR, RETOUR);
      aller(id, x, 3);
      tomber(...vaincus);
      expect([juger(), porte(id), get().battle!.raison]).toEqual([id === 'b1' ? 'victoire' : 'defaite', [COFFRE], { genre: 'elimination' }]);
    }
  });

  it('le vainqueur qui n’a plus que sa réserve au loin les reçoit de même : elle entre, les ramasse et y est exposée', () => {
    for (const [camp, membres, tombes, issue] of [['groupe', ['b3', 'b4'], ['b1', 'b2', ...ADVERSES], 'victoire'], ['ennemis', ['c3', 'c4'], ['c1', 'c2', ...GROUPE], 'defaite']] as const) {
      const { tomber, juger, porte, auSol, get, de } = ouverte({ objets: [eclat({ case: { x: 11, y: 4 } })], exposition: 'moderee', reserve: { camp, membres: [...membres], auRound: 2 } });
      tomber(...tombes);
      expect([juger(), auSol(), porte(membres[0]), get().battle!.scenario!.exposes]).toEqual([issue, [], [ECLAT], [membres[0]]]);
      expect(herosPlaces(get()).find((h) => h.id === membres[0])!.items!.filter((i) => i.trappingId === ECLAT), 'reporté au monde').toHaveLength(1);
      expect(de(membres[0]).pos).toBeDefined();
    }
  });

  it('une réserve qui n’a rien à ramasser reste au loin', () => {
    const { tomber, juger, get } = ouverte({ reserve: { camp: 'groupe', membres: ['b3', 'b4'], auRound: 2 } });
    tomber('b1', 'b2', ...ADVERSES);
    expect([juger(), get().battle!.combatants.some((c) => c.id === 'b3')]).toEqual(['victoire', false]);
  });

  it('le vainqueur qui reçoit un éclat y est exposé, et passe son Test de fin de rencontre', () => {
    const { tomber, get, banc, porte } = ouverte({ objets: [eclat({ case: { x: 11, y: 4 } })], exposition: 'moderee' });
    tomber(...ADVERSES);
    checkBattleOver(get, banc.setState);
    expect([porte('b1'), get().battle!.scenario!.exposes]).toEqual([[ECLAT], ['b1']]);
    expect(get().pendingCascade!.participants.map((x) => x.kind)).toEqual(['expositionALaCorruption']);
  });
});
