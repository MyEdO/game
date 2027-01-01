/**
 * Ce que chaque clause de Sort vise, atteint, ajoute et attend, jouée du lancer à son effet.
 * VDM 69 l.29-33 ; VDM 45 l.133 ; EDOC 104 l.50-66 ; VDM 27 l.88 ; VDM 51 l.280 ; VDM 11 l.86 ; VDM 33 l.254 ; LDB 48 l.227, l.237 ;
 * LDB 42 l.136, l.171 ; LDB 43 l.20, l.162, l.186, l.307 ; PDTC 35 l.49 ; AA 40 l.33 ; VDM 82 l.5-11 ;
 * LDB 15 l.84 ; CRB 037 l.45 ; LDB 40 l.19 ; LDB 46 l.122
 */
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, expect, it } from 'vitest';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { drDuPorteur } from '../engine/apportsDeLaFiche';
import { bonusDe, poserLesBlessures } from '../engine/characteristics';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { drDesEffets } from '../engine/porteeDUnTest';
import { stacks } from '../engine/pionsDEtat';
import { sansVoix } from '../engine/voix';
import { effectiveTalents } from '../engine/talentsPossedes';
import { contractDisease } from '../engine/disease';
import { TIME_COST } from '../engine/timeCost';
import type { JetDUneFiche } from '../engine/apportsDeLaFiche';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuJeu5e } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { creatureToCombatant } from './monde/spawn';
import { avanceEtapeCascade } from './cascade.testkit';
import { castCommitZone } from './combat/lancement';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { finalizeBattle } from './combat/victoire';
import { runCombatHooks } from './combatHooks';
import { sourceDeLaGraine } from './rollSeam';
import { auCombat, CAT, incanter, prendre, repondre, sort, valider } from './optionsDeSurincantation.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

type Combat = ReturnType<typeof auCombat>;
/** Joue chaque étape ouverte, le dé d'un genre lu dans `des`, `sinon` pour les autres. */
function jouer({ banc }: Combat, des: Record<string, number> = {}, sinon = 50): void {
  for (let n = 0; banc.getState().pendingCascade && n < 30; n++) avanceEtapeCascade(banc.getState, (e) => (e.kind === 'contactDuSort' ? 1 : des[e.kind] ?? sinon));
}
/** Incante `id` sur `cible`, l'`effet` au choix retenu, la zone posée sur la colonne `x` s'il en a une. */
function lancer(combat: Combat, id: string, cible: string, regler: () => void = () => {}, x = 3, effet?: string, lanceur = 'l'): Combat {
  const { getState, setState } = combat.banc;
  incanter(combat, id, cible, effet, 13, lanceur);
  regler();
  if (incantationEnCours(getState())?.zone) castCommitZone(getState, setState, { x, y: 4 });
  else getState().jetValider('cascade');
  return combat;
}
const option = (combat: Combat, dr: number) => () => combat.banc.getState().jetRegler('cascade', 'surincantationOption', dr, idDeLIncantation(combat.banc.getState()));
const perdues = ({ qui }: Combat, id: string, sur = 60) => sur - qui(id).wounds.current;

describe('Bête indomptée : un animal domestique, ou un humain à +4 DR (VDM 69 l.29-33)', () => {
  const HUMAIN = { groups: ['humain'] }, ORC = { groups: ['peau-verte'] }, MULE = { groups: ['bete', 'animaux-domestiques'] };
  const fiche = (id: string) => creatureToCombatant(entreeDe('creatures', id, CAT)!, 'c', sourceDeLaGraine, { x: 3, y: 4 }, undefined, CAT);
  const subir = (plus: object, dr: number) => {
    const combat = auCombat({ id: 'c', x: 3, plus: plus as Partial<Combatant> });
    lancer(combat, 'bete-indomptee', 'c', option(combat, dr));
    jouer(combat, {}, 99);
    return [stacks(combat.qui('c'), 'brise'), sansVoix(combat.qui('c'), CAT) !== null];
  };
  it.each<[string, object, number, [number, boolean]]>([
    ['l’animal domestique fuit', MULE, 0, [1, false]],
    ['l’animal domestique fuit encore à +4 DR', MULE, 4, [1, false]],
    ['l’humain ne subit rien sans l’option', HUMAIN, 0, [0, false]],
    ['l’humain se transforme à +4 DR', HUMAIN, 4, [0, true]],
    ['l’orc ne subit rien', ORC, 4, [0, false]],
  ])('%s', (_cas, plus, dr, attendu) => { expect(subir(plus, dr)).toEqual(attendu); });
  it.each<[string, number]>([
    ['blaireau-familier', 0], ['chat-familier', 0], ['corbeau-familier', 0], ['renard-familier', 0], ['hibou-familier', 0], ['hermine-familiere', 0],
    ['cheval-de-trait', 1], ['boeuf', 1], ['loup', 0],
  ])('la fiche %s : %i Brisé (VDM 82 l.5)', (id, brise) => { expect(subir(fiche(id), 4)).toEqual([brise, false]); });
  it('la bête liée à un lanceur ne fuit plus (VDM 82 l.11)', () => {
    const cheval = fiche('cheval-de-trait');
    expect(subir({ ...cheval, traits: [...cheval.traits!, { id: 'familier-lie' }] }, 0)).toEqual([0, false]);
  });

  it('un familier n’en est jamais perdu (VDM 82 l.5)', () => {
    const combat = auCombat({ id: 'c', x: 3, plus: { ...fiche('chat-familier'), camp: 'groupe' } });
    const { getState, setState } = combat.banc;
    setState({ possessions: [{ uid: 'c', nature: 'bete', ownerId: 'l', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'chat-familier' } }], party: getState().party.filter((h) => h.id !== 'c') });
    lancer(combat, 'bete-indomptee', 'c');
    jouer(combat);
    finalizeBattle(getState, setState);
    expect(getState().possessions.map((p) => !!p.destroyed)).toEqual([false]);
  });
});

describe('Feu bleu et Feu rose de Tzeentch (EDOC 104 l.50-66)', () => {
  it('Feu bleu touche à (Bonus d’Initiative) mètres autour du centre', () => {
    const combat = auCombat({ id: 'c', x: 5 }, { id: 'd', x: 7 }, { id: 'e', x: 8 });
    lancer(combat, 'feu-bleu-de-tzeentch', 'c', undefined, 5);
    jouer(combat);
    expect(['c', 'd', 'e'].map((id) => perdues(combat, id) > 0)).toEqual([true, true, false]);
  });
  const horreurs = ({ banc }: Combat) => banc.getState().battle!.combatants.filter((c) => c.id.startsWith('summon-')).length;
  it.each([['feu-bleu-de-tzeentch', 2], ['feu-rose-de-tzeentch', 1]])('%s : qui meurt de ses flammes en fin de Round laisse sortir les horreurs', (id, nombre) => {
    const combat = auCombat({ id: 'c', x: 5 });
    const { getState, setState } = combat.banc;
    lancer(combat, id, 'c', undefined, 5);
    jouer(combat);
    expect(stacks(combat.qui('c'), 'en-flammes')).toBe(1);
    poserLesBlessures(combat.qui('c'), { ...combat.qui('c').wounds, current: 1 });
    lesDesA(9, 50, () => {
      runCombatHooks('onRoundEnd', { get: getState, set: setState, battle: getState().battle!, sink: () => {} });
      constaterLesMisesHorsDeCombat(getState, setState);
      jouer(combat, {}, 9);
    });
    expect(combat.qui('c').wounds.current).toBe(0);
    expect(horreurs(combat)).toBe(nombre);
  });
});

describe('Malédiction du Destin : Destin fatal porte à 1 mille (VDM 45 l.133)', () => {
  const maudire = (...options: string[]) => {
    const combat = auCombat({ id: 'c', x: 20, plus: { fate: 1 } });
    lancer(combat, 'malediction-du-destin', 'c', () => { if (options.length) prendre(combat.banc, 'malediction-du-destin', ...options); });
    return [combat.qui('c').fate, (combat.qui('c').activeEffects ?? []).filter((e) => e.testMod === -10).length];
  };
  it('à 36 mètres, sous Destin fatal seulement', () => {
    expect([maudire(), maudire('destin-fatal')]).toEqual([[1, 0], [0, 1]]);
  });
});

describe('Crevasse : la chute (VDM 27 l.88)', () => {
  const ENDURANT = { characteristics: { endurance: 60 } as Combatant['characteristics'] };
  const tomber = (esquive: number, dr = 0, plus: Partial<Combatant> = {}, de = 5) => {
    const combat = auCombat({ id: 'c', x: 3, plus });
    lancer(combat, 'crevasse-lumiere', 'c', option(combat, dr));
    jouer(combat, { testDeclenche: esquive }, de);
    const c = combat.qui('c');
    return { perdues: perdues(combat, 'c'), aTerre: stacks(c, 'a-terre') > 0, broyee: (c.activeEffects ?? []).some((e) => e.flowAtExpiry) };
  };
  it('À Terre au-delà du Bonus d’Endurance seulement (LDB 15 l.84)', () => {
    expect([tomber(99, 0, ENDURANT, 1), tomber(99, 0, ENDURANT, 5)]).toEqual([{ perdues: 4, aTerre: false, broyee: true }, { perdues: 8, aTerre: true, broyee: true }]);
  });
  it('un véhicule y tombe sans Test, un piéton agile non', () => {
    expect([tomber(1).broyee, tomber(1, 0, { bodyShape: 'vehicule' }).broyee]).toEqual([false, true]);
  });
  it.each(['crevasse-lumiere', 'puits-de-tarnus'])('%s en 5e : le Test d’Endurance raté met à Terre, réussi non (CRB 037 l.45)', (id) => {
    const aTerre = (endurance: number) => {
      const combat = auCombat({ id: 'c', x: 3 });
      const { getState, setState } = combat.banc;
      setState({ catalogue: catalogueDuJeu5e() });
      incanter(combat, id, 'c', undefined, 3);
      if (incantationEnCours(getState())?.zone) castCommitZone(getState, setState, { x: 3, y: 4 });
      else getState().jetValider('cascade');
      const tests = [99, endurance];
      for (let n = 0; getState().pendingCascade && n < 30; n++) avanceEtapeCascade(getState, (e) => (e.kind === 'contactDuSort' ? 1 : e.kind === 'testDeclenche' ? tests.shift() ?? 50 : 5));
      return [tests.length, stacks(combat.qui('c'), 'a-terre') > 0];
    };
    expect([aTerre(1), aTerre(99)]).toEqual([[0, false], [0, true]]);
  });
  it('Puits de Tarnus : debout sous le Bonus d’Endurance (LDB 15 l.84)', () => {
    const combat = auCombat({ id: 'c', x: 3, plus: ENDURANT });
    lancer(combat, 'puits-de-tarnus', 'c');
    jouer(combat, { testDeclenche: 99 }, 1);
    expect([perdues(combat, 'c'), stacks(combat.qui('c'), 'a-terre')]).toEqual([4, 0]);
  });
  it('l’Échec fait tomber de 3 mètres, à Terre, et la crevasse se refermera sur la victime', () => {
    expect(tomber(99)).toEqual({ perdues: 3 * 3 + 5 - 3, aTerre: true, broyee: true });
  });
  it('celui dont le temps est suspendu n’est pas pris dans la zone (ADE3 47 l.57)', () => {
    const chuter = (suspendu: boolean) => {
      const combat = auCombat({ id: 'c', x: 3 });
      if (suspendu) applyOps(combat.qui('c'), [{ op: 'tempsSuspendu' }], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, defaultDurationRounds: 9 });
      lancer(combat, 'puits-de-tarnus', 'c');
      jouer(combat, { testDeclenche: 99 });
      return [perdues(combat, 'c') > 0, stacks(combat.qui('c'), 'a-terre') > 0];
    };
    expect([chuter(false), chuter(true)]).toEqual([[true, true], [false, false]]);
  });
  it('l’Échec Minime l’accroche au bord ; la réussite l’épargne', () => {
    const indemne = { perdues: 0, aTerre: false, broyee: false };
    expect([tomber(35), tomber(10)]).toEqual([indemne, indemne]);
  });
  it('Puits de Tarnus : on y tombe de sa profondeur, à Terre ; l’Échec Minime accroche au bord (VDM 51 l.280)', () => {
    const tomberAuPuits = (esquive: number) => {
      const combat = auCombat({ id: 'c', x: 3 });
      lancer(combat, 'puits-de-tarnus', 'c');
      jouer(combat, { testDeclenche: esquive }, 5);
      const c = combat.qui('c');
      return { perdues: perdues(combat, 'c'), aTerre: stacks(c, 'a-terre') > 0, broyee: (c.activeEffects ?? []).some((e) => e.flowAtExpiry) };
    };
    const profondeur = bonusDe(auCombat({ id: 'c', x: 3 }).qui('l'), 'force-mentale');
    const indemne = { perdues: 0, aTerre: false, broyee: false };
    expect([99, 35, 10].map(tomberAuPuits)).toEqual([{ perdues: 3 * profondeur + 5 - 3, aTerre: true, broyee: true }, indemne, indemne]);
  });
  it('un mètre de plus par +2 DR', () => {
    expect(tomber(99, 4).perdues - tomber(99).perdues).toBe(2 * 3);
  });
  it('dix mètres au plus', () => {
    const chute = JSON.stringify(sort('crevasse-lumiere').effects);
    expect(chute).toContain('"hauteur":{"metres":3,"parDR":{"every":2,"formule":1,"de":"option"},"max":10}');
  });
});

describe('Le malus à l’Incantation épargne Contre-sort et dissipation', () => {
  const drs = (c: Combatant, plus: Pick<JetDUneFiche, 'contexte' | 'composeSonDR'>) => {
    const { toute, reussite } = drDuPorteur(c, { teste: { skill: { id: 'langue', spec: 'magick' } }, ...plus }, false, {}, CAT);
    return [...drDesEffets(c, plus, CAT), ...toute, ...reussite].map((l) => l.dr).filter((dr) => dr < 0);
  };
  it.each([['silence', -3], ['refraction-prismatique-de-habermas', -1]])('%s : %i DR à l’Incantation de chacun, aucun à la dissipation (VDM 11 l.86 ; VDM 33 l.254)', (id, malus) => {
    const combat = auCombat({ id: 'c', x: 3, camp: 'groupe' });
    combat.qui('l').characteristics['force-mentale'] = 60;
    lancer(combat, id, 'l');
    for (const qui of ['l', 'c']) {
      const c = combat.qui(qui);
      expect([drs(c, { contexte: 'incantation', composeSonDR: true }), drs(c, { contexte: 'dissipation' })], qui).toEqual([[malus], []]);
    }
  });
  it.each([['silence', -3], ['refraction-prismatique-de-habermas', -1]])('%s : l’Incantation suivante y perd %i DR au dé', (id, malus) => {
    const dr = (sous: boolean) => {
      const combat = auCombat({ id: 'c', x: 3 });
      combat.qui('l').characteristics['force-mentale'] = 60;
      if (sous) lancer(combat, id, 'l');
      combat.banc.setState({ battle: { ...combat.banc.getState().battle!, acted: false } });
      incanter(combat, 'carreau', 'c');
      return incantationEnCours(combat.banc.getState())!.result!.sl;
    };
    expect(dr(true) - dr(false)).toBe(malus);
  });
});

describe('« +1 Talent » ajoute un niveau à qui l’a déjà', () => {
  it.each<[string, string, string?, string?, string?, string?]>([
    ['couronne-de-flammes', 'seigneur-de-guerre'],
    ['coeurs-ardents', 'coude-a-coude', undefined, undefined, 'c'], ['coeurs-ardents', 'coeur-vaillant', undefined, undefined, 'c'],
    ['inspirant', 'coude-a-coude'],
    ['bondissant-comme-un-cerf', 'bonnes-jambes'],
    ['grace-de-ranald', 'souplesse-feline'],
    ['instincts-animaux', 'sens-aiguise', 'odorat', 'sens/odorat'],
    ['sagesse-de-la-chouette', 'menacant'], ['sagesse-de-la-chouette', 'sens-aiguise', 'vue'],
    ['hurlement-de-la-bataille', 'charge-berserk'],
    ['devotion-de-la-vierge-guerriere', 'sans-peur', 'bete', undefined, 'c', 'ennemi/bete'],
  ])('%s : %s %s', (id, talentId, spec, reponse, porteur = 'l', effet) => {
    const niveau = (deja: boolean) => {
      const combat = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: { groups: ['humain', 'myrmidien'] } });
      if (deja) (combat.qui(porteur).talents ??= []).push({ talentId, ...(spec ? { spec } : {}), times: 1 });
      lancer(combat, id, porteur, undefined, combat.qui(porteur).pos!.x, effet);
      if (reponse) repondre(combat.banc, reponse);
      jouer(combat);
      return effectiveTalents(combat.qui(porteur), CAT).filter((t) => t.talentId === talentId && (deja ? t.spec === spec : true)).map((t) => t.times);
    };
    expect([niveau(false), niveau(true)]).toEqual([[1], [2]]);
  });
  it.each<[string, string, number, string?, string?, string?]>([
    ['inspirant', 'coude-a-coude', 3], ['coeurs-ardents', 'coude-a-coude', 3], ['coeurs-ardents', 'coeur-vaillant', 3],
    ['grace-de-ranald', 'souplesse-feline', 3], ['devotion-de-la-vierge-guerriere', 'sans-peur', 2, 'bete', undefined, 'ennemi/bete'],
    ['instincts-animaux', 'sens-aiguise', 3, 'odorat', 'sens/odorat'],
  ])('%s, de deux lanceurs : %s ne se cumule pas (LDB 40 l.19 ; LDB 46 l.122)', (id, talentId, x, spec, reponse, effet) => {
    const deuxFois = (deja: boolean) => {
      const combat = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: { groups: ['humain', 'myrmidien'] } }, { id: 'm', x: 2, camp: 'groupe' }, { id: 'e', x: 15 });
      const { qui, banc: { getState, setState } } = combat;
      const { characteristics, skills, talents, spells } = structuredClone(qui('l'));
      Object.assign(qui('m'), { characteristics, skills, talents, spells, pos: { x: 2, y: 5 } });
      if (deja) (qui('c').talents ??= []).push({ talentId, ...(spec ? { spec } : {}), times: 1 });
      const niveaux = ['l', 'm'].map((lanceur) => {
        const b = getState().battle!;
        setState({ battle: { ...b, turn: b.order.indexOf(lanceur), acted: false, action: null, selectedSpellId: null } });
        lancer(combat, id, 'c', undefined, x, effet, lanceur);
        if (reponse) repondre(combat.banc, reponse);
        jouer(combat);
        return effectiveTalents(qui('c'), CAT).filter((t) => t.talentId === talentId).map((t) => [t.spec, t.times]);
      });
      expect((qui('c').activeEffects ?? []).filter((e) => e.grantedTalent?.talentId === talentId), 'prémisse : deux lancers').toHaveLength(2);
      return niveaux;
    };
    expect([deuxFois(false), deuxFois(true)]).toEqual([[[[spec, 1]], [[spec, 1]]], [[[spec, 2]], [[spec, 2]]]]);
  });
  it.each([[0, 3], [1, 4]])('Couronne de flammes, %i Seigneur de guerre possédé, deux prises : %i (LDB 48 l.237-239)', (deja, attendu) => {
    const combat = auCombat({ id: 'c', x: 3 });
    if (deja) combat.qui('l').talents!.push({ talentId: 'seigneur-de-guerre', times: deja });
    lancer(combat, 'couronne-de-flammes', 'l', () => prendre(combat.banc, 'couronne-de-flammes', 'seigneur-de-guerre', 'seigneur-de-guerre'));
    jouer(combat);
    expect(effectiveTalents(combat.qui('l'), CAT).filter((t) => t.talentId === 'seigneur-de-guerre').map((t) => t.times)).toEqual([attendu]);
  });
  it('Cœurs ardents : Sans peur s’ajoute à celui d’un Ennemi, et vaut contre tous (LDB 48 l.227 ; LDB 10 l.1047)', () => {
    const rangs = (deja: boolean) => {
      const combat = auCombat({ id: 'c', x: 3, camp: 'groupe' });
      if (deja) combat.qui('c').talents = [{ talentId: 'sans-peur', spec: 'bete', times: 1 }];
      lancer(combat, 'coeurs-ardents', 'c');
      return ['bete', 'peau-verte'].map((spec) => effectiveTalents(combat.qui('c'), CAT)
        .filter((t) => refCouvre({ id: t.talentId, spec: t.spec }, { id: 'sans-peur', spec })).reduce((n, t) => n + t.times, 0));
    };
    expect([rangs(false), rangs(true)]).toEqual([[1, 1], [2, 1]]);
  });
});

describe('Caresse de Rhya : dix minutes à se manifester (LDB 43 l.20)', () => {
  const caresser = () => {
    const combat = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: { characteristics: { sociabilite: 90 } as Combatant['characteristics'], wounds: { ...blessuresDeBase(60), current: 10 }, diseases: [contractDisease('fievre-de-test', { incubation: 'instant' })!] } as Partial<Combatant> }, { id: 'e', x: 7 });
    incanter(combat, 'caresse-de-rhya', 'c', 'blessures');
    prendre(combat.banc, 'caresse-de-rhya', 'effet');
    valider(combat.banc);
    repondre(combat.banc, 'maladie');
    expect([combat.qui('c').wounds.current, combat.qui('c').diseases?.length]).toEqual([10, 1]);
    return combat;
  };
  it('le soin vient en plein combat, au Round qui achève les dix minutes', () => {
    const { banc, qui } = caresser();
    const rounds = (n: number) => { for (let i = 0; i < n; i++) banc.getState().avancerLeTemps(TIME_COST.combatRound); };
    const etat = () => [banc.getState().battle?.over, qui('c').wounds.current, qui('c').diseases?.length];
    rounds(10 / TIME_COST.combatRound - 1);
    expect(etat()).toEqual([null, 10, 1]);
    rounds(1);
    expect(etat()).toEqual([null, 14, 0]);
  });
  it('le soin vient après le combat au bout de dix minutes, au Bonus de Sociabilité du lanceur', () => {
    const { getState, setState } = caresser().banc;
    finalizeBattle(getState, setState);
    setState({ battle: null, mode: 'exploration' });
    const c = () => getState().party.find((h) => h.id === 'c')!;
    getState().avancerLeTemps(9);
    expect([c().wounds.current, c().diseases?.length]).toEqual([10, 1]);
    getState().avancerLeTemps(1);
    expect([c().wounds.current, c().diseases?.length]).toEqual([14, 0]);
  });
});
