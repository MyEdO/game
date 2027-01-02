/**
 * Sorts des Vents de Magie joués de l'incantation à leur effet : Ghyran, Azyr, Ulgu, Shyish. VDM 34-39 ; VDM 07 ; VDM 08 ; VDM 09 ; #6255
 */
import { emptyScene } from './monde/sceneNeuve';
import { describe, expect, it } from 'vitest';
import { absentDuMonde } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { conditionGating, drDesEffets, issuesDuTest, jetteDeuxFois, tenuSansDefense } from '../engine/porteeDUnTest';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { setCadence } from '../engine/cadence';
import { engage } from '../engine/engagement';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { echecsDExpositionPoses } from '../engine/exposure';
import { apercoit } from '../engine/perception';
import { psychImmuneToFrom } from '../engine/psychology';
import { chebyshev } from '../engine/grid';
import { campOf } from '../engine/relations';
import { effectiveMovement } from '../engine/encumbrance';
import { choixDuLancement } from '../engine/spellRange';
import { effectiveChar } from '../engine/characteristics';
import { hasTrait } from '../engine/traits/dispatch';
import { sansVoix } from '../engine/voix';
import type { Combatant, ItemInstance } from '../engine/types';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { texteAuJournal } from '../hote/journal';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { castCommitZone, commitPlacedZone } from './combat/lancement';
import { leverLeSort } from './combat/etapes';
import { sortsDissipables } from './combat/incantation';
import { menerLeCouple } from './combat/crochets';
import { optionsAdmises } from './combat/flowEval';
import { faitsDuLieu } from './faitsDuLieu';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { invoque } from './sortJoue.testkit';
import { leFeuBrule, type Scene } from './monde/scene';
import { tileFromKey, tileKey } from './monde/path';
import { barrierePassee, casesCouvrent, zonesEnJeu } from './monde/zones';
import { auCombat, CAT, incanter, MORT_VIVANT, sort } from './optionsDeSurincantation.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { COND } from '../engine/etatsNommes';

type Combat = ReturnType<typeof auCombat>;
const RATE = 96;
const REUSSIT = 2;
type Lancer = { cible?: string; en?: { x: number; y: number }; choix?: string; de?: number; prises?: string[]; option?: number; avant?: (c: Combat) => void };
const etapeCourante = ({ pendingCascade: c }: ReturnType<Combat['banc']['getState']>) => c?.participants[c.cursor].kind;
/** Incante `id` au jet de 13, sur `cible` ou au point `en`, l'effet `choix` et les options retenus, et joue ses étapes, chaque dé à `de`. */
function lancer(combat: Combat, id: string, { cible, en, choix, de = 50, prises, option, avant }: Lancer = {}): Combat & { dr: number } {
  const jeu = combat.banc.getState, auLancement = !!choixDuLancement(sort(id).effects);
  if (avant) {
    combat.qui('l').focus = { spell: id, dr: sort(id).cn } as Combatant['focus'];
    jeu().incanterLeSort('l', id);
    avant(combat);
    jeterLIncantation(jeu());
    jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  } else incanter(combat, id, cible, auLancement ? choix : undefined);
  if (option) jeu().jetRegler('cascade', 'surincantationOption', option, idDeLIncantation(jeu()));
  if (prises) jeu().jetRegler('cascade', 'optionsDeSurincantation', prises.map((o) => `spells:${id}:${o}`), idDeLIncantation(jeu()));
  const dr = incantationEnCours(jeu())!.result!.sl;
  lesDesA(de, de, () => {
    if (incantationEnCours(jeu())?.zone && en) castCommitZone(jeu, combat.banc.setState, en);
    jeu().jetValider('cascade');
    if (etapeCourante(jeu()) === 'deDuSort') { avanceEtapeCascade(jeu); jeu().jetValider('cascade'); }
    draineCascade(jeu, 60, (etape) => (etape.kind === 'contactDuSort' ? REUSSIT : undefined), (etape) => (etape.kind === 'cibleRepartie' ? etape.options![0].key : auLancement ? undefined : choix));
  });
  return { ...combat, dr };
}
const perdues = (combat: Combat, id: string, au = 60) => au - combat.qui(id).wounds.current;
const zones = ({ banc }: Combat) => zonesEnJeu(banc.getState());
const couvre = (c: Combat, x: number) => casesCouvrent(zones(c)[0].tiles, { pos: { x, y: 4 } }, c.banc.getState().scene, CAT);
const E = (id: string, x: number, plus: Partial<Combatant> = {}, camp: Combatant['camp'] = 'ennemis') => ({ id, x, camp, plus });
const narrees = (id: string) => JSON.stringify([sort(id).effects, sort(id).surincantation]).match(/"op":"narrative"/g)?.length ?? 0;
/** Lève le Sort `id` du lanceur, chaque dé à `de`. */
const lever = ({ banc, qui }: Combat, id: string, de = 50) => lesDesA(de, de, () => { leverLeSort(banc.getState, banc.setState, banc.getState().battle!.combatants, { spellId: id, casterId: qui('l').id }, false); draineCascade(banc.getState); });
/** Passe au Round suivant, chaque dé à `de`. */
const passerLeRound = ({ banc }: Combat, de = 50) => lesDesA(de, de, () => { franchirLeRound(banc, banc.getState().battle!.order); lancerLeRoundDu(banc); draineCascade(banc.getState, 40); });
/** Mène `id` en ligne droite jusqu'à la colonne `x`, chaque dé à `de`. */
const mener = ({ banc, qui }: Combat, id: string, x: number, de = 50) => {
  const { x: dep, y } = qui(id).pos!, sens = Math.sign(x - dep), chemin = Array.from({ length: Math.abs(x - dep) + 1 }, (_x, i) => ({ x: dep + sens * i, y }));
  lesDesA(de, de, () => { menerLeCouple(banc.getState, banc.setState, qui(id), chemin, chemin.slice(1)); draineCascade(banc.getState, 20); });
};
/** Joue le geste que le Sort `id` offre à `qui`, chaque dé à `de`. */
const jouerLeGeste = ({ banc }: Combat, id: string, qui = 'l', de = 1, cible?: string) => lesDesA(de, de, () => {
  donnerUnTourNeuf(banc, qui);
  banc.getState().jouerLeGesteOffert(qui, `spells/${id}`, cible as never);
  draineCascade(banc.getState, 20);
});
const scene = ({ banc }: Combat, plus: Partial<Scene>) => banc.setState((s) => ({ scene: { ...s.scene!, ...plus } }));
const invoques = ({ banc }: Combat) => banc.getState().battle!.combatants.filter((c) => c.summon);
const peur = (c: Combatant) => c.psychState?.map((p) => [p.type, p.indice]) ?? [];
/** Ce que le siège du lanceur lit du journal. */
const dites = ({ banc }: Combat) => { const s = banc.getState(); return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []).join('\n'); };
const nuit = { gameTime: 23 * 60 };

describe('Ghyran, le Domaine de la Vie', () => {
  it.each([['l’ennemi qui résiste', E('c', 3), REUSSIT, false], ['l’ennemi qui rate', E('c', 3), RATE, true], ['l’allié, sans Test', E('c', 3, {}, 'groupe'), REUSSIT, true]] as const)('Transformation en arbre : %s (VDM 39 l.243)', (_, c, de, arbre) => {
    const { qui } = lancer(auCombat(c), 'transformation-en-arbre', { cible: 'c', de });
    const x = qui('c'), g = conditionGating(x, CAT);
    expect([effectiveChar(x, 'endurance', CAT) === 70, !!g.noAction, g.movement === 'none', !!sansVoix(x, CAT), hasTrait(x, 'inflammable', CAT)]).toEqual(Array(5).fill(arbre));
  });

  it('Transmutation fantasmagorique : le feu s’éteint, et nul n’y prend feu tant qu’il y reste (VDM 39 l.251)', () => {
    const combat = auCombat(E('c', 4, { conditions: [{ id: 'en-flammes', stacks: 2 }] } as never), E('loin', 20));
    scene(combat, { entities: [{ id: 'brasero', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 5, y: 4 } }] as never });
    lancer(combat, 'transmutation-fantasmagorique-de-colchis', { en: { x: 4, y: 4 } });
    const immunise = (id: string) => hasTrait(combat.qui(id), 'immunite', CAT);
    expect([stacks(combat.qui('c'), COND.enFlammes, CAT), immunise('c'), immunise('loin'), leFeuBrule(combat.banc.getState().scene!, 'brasero')]).toEqual([0, true, false, false]);
    mener(combat, 'c', 20);
    combat.banc.getState().terminerLeTour();
    expect(immunise('c')).toBe(false);
  });

  it('Trouver des lignes de force : +2 DR à l’Orientation qui les localise, à elle seule (VDM 39 l.263)', () => {
    const { qui } = lancer(auCombat(), 'trouver-des-lignes-de-force-telluriques');
    const dr = (contexte?: 'lieuxMagiques') => drDesEffets(qui('l'), { skill: { id: 'orientation' }, ...(contexte ? { contexte } : {}) }, CAT).map((x) => x.dr);
    expect([dr('lieuxMagiques'), dr()]).toEqual([[2], []]);
  });
});

describe('Azyr, le Domaine des Cieux', () => {
  it('Arche de saphir : qui passe dessous disparaît, et la mort du lanceur le rend Sonné et À Terre (VDM 45 l.25)', () => {
    const c = lancer(auCombat(E('c', 7), E('d', 20)), 'arche-de-saphir', { en: { x: 5, y: 4 } });
    mener(c, 'c', 3);
    expect([absentDuMonde(c.qui('c')), absentDuMonde(c.qui('d'))]).toEqual([true, false]);
    c.qui('l').dead = true;
    c.banc.getState().terminerLeTour();
    expect([absentDuMonde(c.qui('c')), stacks(c.qui('c'), COND.sonne, CAT), stacks(c.qui('c'), COND.aTerre, CAT), narrees('arche-de-saphir')]).toEqual([false, 1, 1, 0]);
  });

  it('Arche de saphir : qui vole au-dessus de ses 3 mètres passe (VDM 45 l.25)', () => {
    const passe = (m: number) => {
      const c = lancer(auCombat(E('c', 7, { activeEffects: [{ label: 'Envol', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'altitude', m }] }] } as never), E('d', 20)), 'arche-de-saphir', { en: { x: 5, y: 4 } });
      mener(c, 'c', 3);
      return !absentDuMonde(c.qui('c'));
    };
    expect([passe(2), passe(3)]).toEqual([false, true]);
  });

  it.each([['intentions', 'c veut votre perte.'], ['destinee', 'Aucune destinée n’est écrite pour c.']] as const)('Destin éclairci : %s de la cible touchée, dites au lanceur (VDM 45 l.62-64)', (choix, mot) => {
    const c = lancer(auCombat(E('c', 3, { fate: 2 } as never)), 'destin-eclairci', { cible: 'c', choix });
    expect(dites(c)).toContain(mot);
  });

  it.each([[3, ['destinee', 'intentions']], [5, ['intentions']]])('Destin éclairci : la cible à la colonne %i s’ouvre à %j (VDM 45 l.64)', (x, admises) => {
    const { banc, qui } = auCombat(E('c', x)), effets = sort('destin-eclairci').effects;
    expect(effets?.kind === 'choix' && optionsAdmises(effets.options, qui('l'), qui('c'), CAT, faitsDuLieu(banc.getState)).map((o) => o.id)).toEqual(admises);
  });

  it('Ennemi prévisible : jamais Surpris, et les ennemis de l’alentour se sentent (VDM 45 l.80)', () => {
    const c = lancer(auCombat(E('c', 9)), 'ennemi-previsible');
    expect(JSON.stringify(c.qui('l').activeEffects)).toContain('"surpris"');
    expect(JSON.stringify(c.qui('l').activeEffects)).toContain('"radiusM":32');
  });

  it('Lames d’Azur : chaque adversaire au contact est frappé trois fois à chaque Round, nul autre (VDM 45 l.98)', () => {
    const c = lancer(auCombat(E('c', 3), E('loin', 9)), 'lames-d-azur');
    engage(c.qui('l'), c.qui('c'));
    const avant = perdues(c, 'c');
    passerLeRound(c);
    expect([perdues(c, 'c') - avant, perdues(c, 'loin'), perdues(c, 'l', 40)]).toEqual([15, 0, 0]);
  });

  it.each([['de nuit, dehors', nuit, 'exterieur', [2]], ['de jour', { gameTime: 12 * 60 }, 'exterieur', []], ['de nuit, sous un toit', nuit, 'interieur', []]] as const)('Lentille céleste : les étoiles, %s (VDM 45 l.106)', (_, temps, ambiance, dr) => {
    const combat = auCombat();
    combat.banc.setState(temps as never);
    scene(combat, { ambiance } as never);
    lancer(combat, 'lentille-celeste');
    expect(drDesEffets(combat.qui('l'), { skill: { id: 'orientation' } }, CAT).map((x) => x.dr)).toEqual(dr);
    const loin = (contexte?: 'objetsEloignes') => drDesEffets(combat.qui('l'), { skill: { id: 'perception' }, ...(contexte ? { contexte } : {}) }, CAT).map((x) => x.dr);
    expect([loin('objetsEloignes'), loin()]).toEqual([[2], []]);
  });

  it('Lueur stellaire : l’invisible proche se voit, pas celui du dehors, et elle éclaire avec le lanceur (VDM 45 l.118)', () => {
    const INVISIBLE = { activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'inapercu', forme: 'invisible' }] }] } as never;
    const c = lancer(auCombat(E('c', 5, INVISIBLE), E('loin', 14, INVISIBLE)), 'lueur-stellaire');
    c.banc.getState().terminerLeTour();
    expect([apercoit(c.qui('l'), c.qui('c'), CAT), apercoit(c.qui('l'), c.qui('loin'), CAT)]).toEqual([true, false]);
    expect(c.qui('l').activeEffects?.flatMap((e) => (e.light ? [[e.light.radiusM, e.light.perceLesTenebres]] : []))).toEqual([[15, true]]);
  });

  it('Mistral : les Dégâts au premier Round seulement, un Test d’Exposition à chacun, et il se dirige ailleurs (VDM 45 l.165-167)', () => {
    const c = lancer(auCombat(E('c', 3), E('d', 9)), 'mistral-de-la-stratosphere', { en: { x: 3, y: 4 }, de: RATE });
    const lu = (id: string) => [perdues(c, id), echecsDExpositionPoses(c.qui(id), 'froid', CAT).length];
    expect([lu('c'), lu('d')]).toEqual([[9, 3], [0, 0]]);
    passerLeRound(c, RATE);
    expect([lu('c')[0] < 18, lu('c')[1] > 3]).toEqual([true, true]);
    jouerLeGeste(c, 'mistral-de-la-stratosphere');
    commitPlacedZone(c.banc.getState, c.banc.setState, { x: 3, y: 5 });
    expect(couvre(c, 3)).toBe(false);
  });

  it('Prédiction prodigieuse : la relance aux alliés, ou deux jets aux adversaires, au camp choisi (VDM 45 l.187)', () => {
    const vers = (camp: 'allies' | 'ennemis') => lancer(auCombat(E('a', 4, {}, 'groupe'), E('e', 5)), 'prediction-prodigieuse', { avant: ({ banc }) => banc.getState().jetRegler('cascade', 'choixDeCibles', camp, idDeLIncantation(banc.getState())) });
    const relance = (c: Combat, id: string) => c.qui(id).activeEffects?.some((e) => e.freeReroll) ?? false;
    const deux = (c: Combat, id: string) => [jetteDeuxFois(c.qui(id), { teste: { skill: { id: 'langue' } }, contexte: 'incantation' } as never, CAT), jetteDeuxFois(c.qui(id), { teste: { skill: { id: 'focalisation' } } } as never, CAT), jetteDeuxFois(c.qui(id), { teste: { skill: { id: 'langue' } }, contexte: 'dissipation' } as never, CAT), jetteDeuxFois(c.qui(id), { teste: { skill: { id: 'calme' } } } as never, CAT)];
    const bien = vers('allies'), mal = vers('ennemis');
    expect([relance(bien, 'a'), relance(bien, 'e'), relance(mal, 'a')]).toEqual([true, false, false]);
    expect([deux(mal, 'e'), deux(mal, 'a'), deux(bien, 'e')]).toEqual([[true, true, true, false], Array(4).fill(false), Array(4).fill(false)]);
  });

  it('Prémonition : le temps du lendemain au Test réussi, la prochaine attaque subie à −10 (VDM 45 l.204-208)', () => {
    const avec = (choix: string, de: number) => lancer(auCombat(), 'premonition', { choix, de });
    expect(dites(avec('moment', REUSSIT)).length).toBeGreaterThan(dites(avec('moment', RATE)).length);
    expect(JSON.stringify(avec('attaque', 50).qui('l').activeEffects)).toContain('"incomingAttackMod"');
  });

  it('Projection astrale : le corps dort, l’esprit va, invisible et muet ; il revient dans son corps (VDM 45 l.218)', () => {
    const c = lancer(auCombat(E('e', 9)), 'projection-astrale');
    const [esprit] = invoques(c);
    expect([tenuSansDefense(c.qui('l'), CAT), effectiveMovement(esprit, CAT), apercoit(c.qui('e'), esprit, CAT), hasTrait(esprit, 'sans-parole', CAT), hasTrait(esprit, 'ethere', CAT)]).toEqual([true, effectiveMovement(c.qui('e'), CAT), false, true, true]);
    jouerLeGeste(c, 'projection-astrale', esprit.id);
    passerLeRound(c);
    expect([tenuSansDefense(c.qui('l'), CAT), invoques(c).filter((x) => !x.exitReason && !x.dead).length]).toEqual([false, 0]);
  });

  it.each([['croix', 8, 1, 4], ['prudente', 4, 0, 1]] as const)('Tempête de Shemtek, %s : des éclairs distincts, le lanceur Sonné ou non (VDM 45 l.242-246)', (choix, n, sonne, x0) => {
    const combat = auCombat(...Array.from({ length: 9 }, (_x, i) => E(`e${i}`, 4, { pos: { x: x0 + 2 * (i % 3), y: 2 + 2 * Math.floor(i / 3) } })));
    const c = lancer(combat, 'tempete-de-shemtek', { choix });
    expect(Array.from({ length: 9 }, (_x, i) => perdues(c, `e${i}`) > 0).filter(Boolean)).toHaveLength(n);
    expect(stacks(c.qui('l'), COND.sonne, CAT)).toBe(sonne);
  });
});

describe('Une seule cible, ou la zone', () => {
  it.each([['zone', [[], []]], ['une', [[], ['souille']]]] as const)('Ôter la saleté, « %s » (HEPG 36 l.61)', (choix, attendu) => {
    const boue = { activeEffects: [{ label: 'boue', bonus: 0, duration: { scale: 'permanent' }, effectId: 'souille' }] } as never;
    const c = lancer(auCombat(E('a', 3, boue, 'groupe'), E('b', 4, boue, 'groupe'), E('loin', 20)), 'oter-la-salete', {
      en: { x: 3, y: 4 }, avant: ({ banc, qui }) => {
        qui('l').characteristics['force-mentale'] = 80;
        banc.getState().jetRegler('cascade', 'choixDeCibles', choix, idDeLIncantation(banc.getState()));
      },
    });
    expect(['a', 'b'].map((id) => (c.qui(id).activeEffects ?? []).map((e) => e.effectId))).toEqual(attendu);
  });
});

describe('Ulgu, le Domaine des Ombres', () => {
  const INVISIBLE = { activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'inapercu', forme: 'invisible' }] }] } as never;

  it('Ailes grises : un mur ne retient pas la cible (VDM 51 l.17-19)', () => {
    const combat = auCombat(E('c', 4, {}, 'groupe'));
    scene(combat, { walls: Array.from({ length: 12 }, (_x, y) => ({ x: 6, y, side: 'E', material: { id: 'pierre' } })) as never });
    lancer(combat, 'ailes-grises', { cible: 'c' });
    const b = combat.banc.getState().battle!;
    expect([b.teleportes?.map((t) => t.id), b.reachable.has('9,4')]).toEqual([['c'], true]);
    expect(narrees('ailes-grises')).toBe(0);
  });

  it.each([['en plein jour', 1, true], ['dans le noir', 0, false]] as const)('Bosquet d’Ombre %s : l’invisible s’y voit ou non (VDM 51 l.29-33)', (_, lightLevel, vu) => {
    const combat = auCombat(E('c', 8, INVISIBLE), E('loin', 30, INVISIBLE));
    combat.banc.setState({ lightLevel });
    const c = lancer(combat, 'bosquet-d-ombre', { en: { x: 8, y: 4 } });
    expect([apercoit(c.qui('l'), c.qui('c'), CAT), apercoit(c.qui('l'), c.qui('loin'), CAT)]).toEqual([vu, false]);
  });

  it('Charme changeant : la fausse morte ne bouge ni ne parle et n’est plus visée ; la méconnaissable agit (VDM 51 l.47-49)', () => {
    const sous = (choix: string) => { const c = lancer(auCombat(E('c', 3, {}, 'groupe'), E('e', 5)), 'charme-changeant', { cible: 'c', choix }), g = conditionGating(c.qui('c'), CAT); return [apercoit(c.qui('e'), c.qui('c'), CAT, 'adversaire'), !!g.noAction, g.movement === 'none', !!sansVoix(c.qui('c'), CAT)]; };
    expect([sous('mort'), sous('meconnaissable'), sous('charme')]).toEqual([[false, true, true, true], [false, false, false, false], [true, false, false, false]]);
  });

  it('Corne d’Andar : la Peur (1) aux seuls ennemis (VDM 51 l.77)', () => {
    const c = lancer(auCombat(E('a', 4, {}, 'groupe'), E('e', 5)), 'corne-d-andar', { de: RATE });
    expect([peur(c.qui('e')), peur(c.qui('a')), skillDRBonus(c.qui('e'), { id: 'calme' }, {}, CAT)]).toEqual([[['peur', 1]], [], -2]);
  });

  it.each([['erre', 3], ['attaque', 5], ['immobile', 7], ['en boule', 9]] as const)('Désorientation : %s au dé %i (VDM 51 l.102-110)', (quoi, d10) => {
    const combat = auCombat(E('c', 4));
    incanter(combat, 'desorientation', 'c');
    combat.banc.getState().jetValider('cascade');
    draineCascade(combat.banc.getState, 40, (etape) => (etape.target != null ? RATE : d10));
    const c = combat.qui('c'), g = conditionGating(c, CAT);
    const impose = JSON.stringify(c.activeEffects ?? []);
    expect([impose.includes('"errer"'), impose.includes('"attaquer"'), !!g.noAction, tenuSansDefense(c, CAT), stacks(c, COND.aTerre, CAT)])
      .toEqual({ erre: [true, false, false, false, 0], attaque: [false, true, false, false, 0], immobile: [false, false, true, false, 0], 'en boule': [false, false, true, true, 1] }[quoi]);
  });

  it('Horreurs noires : les ténèbres hantées effraient, au Round qui s’ouvre, qui les voit, une fois (VDM 51 l.136)', () => {
    const c = lancer(auCombat(E('d', 14)), 'horreurs-noires', { en: { x: 8, y: 4 } });
    expect([zones(c)[0].lumiere, peur(c.qui('d'))]).toEqual(['tenebres', []]);
    passerLeRound(c);
    expect(peur(c.qui('d'))).toEqual([['peur', 1]]);
    mener(c, 'd', 8);
    passerLeRound(c);
    expect(peur(c.qui('d'))).toEqual([['peur', 1]]);
  });

  it.each([['le dupe', {}, REUSSIT, 10], ['qui a la Seconde vue et la remarque', { talents: [{ talentId: 'seconde-vue', times: 1 }] }, REUSSIT, 4], ['qui l’a et ne remarque rien', { talents: [{ talentId: 'seconde-vue', times: 1 }] }, RATE, 10]] as const)('Illusion grandiose : %s (VDM 51 l.152-154)', (_, plus, de, x) => {
    const c = lancer(auCombat(E('c', 14, plus as never)), 'illusion-grandiose', { en: { x: 8, y: 4 } });
    mener(c, 'c', 4, de);
    const { battle, scene: lieu } = c.banc.getState();
    if ('talents' in plus) expect(c.qui('c').pos!.x).toBe(x);
    else expect(barrierePassee(zones(c), { ...c.qui('c'), pos: { x: 12, y: 4 } }, { x: 8, y: 4 }, battle!.combatants, lieu, CAT)).toBe(true);
  });

  it('Illusion rétroactive de Ribauld : le décor visé se déplace avec ses occupants (VDM 51 l.165-167)', () => {
    const combat = auCombat(E('c', 6), E('loin', 9));
    scene(combat, { entities: [{ id: 'caisse', kind: 'prop', decor: { id: 'caisse' }, pos: { x: 6, y: 4 } }] as never });
    const jeu = combat.banc.getState;
    combat.qui('l').focus = { spell: 'illusion-retroactive-de-ribauld', dr: 11 } as never;
    jeu().incanterLeSort('l', 'illusion-retroactive-de-ribauld');
    jeu().cliquerLaCase({ x: 6, y: 4 }, undefined, { confirm: true });
    jeterLIncantation(jeu()); jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu())); jeu().jetValider('cascade'); draineCascade(jeu);
    expect(jeu().battle!.action).toBe('teleportation');
    jeu().cliquerLaCase({ x: 6, y: 8 });
    expect([jeu().scene!.entities!.find((e) => e.id === 'caisse')!.pos, combat.qui('c').pos, combat.qui('loin').pos]).toEqual([{ x: 6, y: 8 }, { x: 6, y: 8 }, { x: 9, y: 4 }].map((p) => expect.objectContaining(p)));
  });

  it.each([['au soleil', 12 * 60, true], ['dans la nuit noire', 0, false]] as const)('Ombre errante %s : elle va au pas du lanceur, effraie, et meurt sans lumière (VDM 51 l.209-211)', (_, gameTime, survit) => {
    const combat = auCombat(E('e', 9));
    combat.banc.setState({ gameTime } as never);
    scene(combat, { ambiance: 'exterieur' });
    combat.banc.setState({ lightLevel: survit ? 1 : 0 });
    const c = lancer(combat, 'ombre-errante');
    const [ombre] = invoques(c);
    expect([campOf(ombre), effectiveMovement(ombre, CAT), ombre.traits?.find((x) => x.id === 'peur')?.value]).toEqual([campOf(c.qui('l')), effectiveMovement(c.qui('l'), CAT), 1]);
    passerLeRound(c);
    expect(invoques(c).filter((x) => !x.dead && !x.exitReason).length).toBe(survit ? 1 : 0);
  });

  it.each([[1, true], [4, true], [5, false]] as const)('Poches profondes : à 7 DR, un objet d’Encombrement %i : %s (VDM 51 l.246)', (enc, range) => {
    const objet: ItemInstance = { ...itemFromTrappingById('dague', idsDeTest)!, uid: 'o', enc };
    const combat = auCombat(E('c', 3, { items: [objet] } as never, 'groupe'));
    lancer(combat, 'poches-profondes', { cible: 'c' });
    expect(!!combat.qui('c').items!.find((i) => i.uid === 'o')?.horsDuMonde).toBe(range);
  });

  describe('Pont des ombres (VDM 51 l.258-260)', () => {
    const jeter = (combat: Combat) => lancer(combat, 'pont-des-ombres', { en: { x: 5, y: 4 } });
    const attendus = (c: Combat) => c.banc.getState().battle!.teleportes?.map((t) => t.id);
    const places = (c: Combat, ...ids: string[]) => ids.map((id) => c.qui(id).pos);
    const deux = (plus: Partial<Scene> = {}) => {
      const combat = auCombat(E('a', 5, {}, 'groupe'), E('b', 6, {}, 'groupe'), E('e', 5, { pos: { x: 5, y: 5 } }));
      scene(combat, { ...emptyScene('pont', 45, 9), metresPerTile: 1, ...plus });
      return combat;
    };

    it('les volontaires de la Zone partent ensemble pour la case du lanceur, et y arrivent au Round suivant ; le réticent reste', () => {
      const c = jeter(deux());
      expect(attendus(c)).toEqual(['a', 'b']);
      c.banc.getState().cliquerLaCase({ x: 12, y: 4 });
      expect([attendus(c), places(c, 'a', 'b', 'e')]).toEqual([undefined, [undefined, undefined, { x: 5, y: 5 }]]);
      passerLeRound(c);
      const [a, b, e] = places(c, 'a', 'b', 'e');
      expect([a, chebyshev(a!, b!), e]).toMatchObject([{ x: 12, y: 4 }, 1, { x: 5, y: 5 }]);
    });

    it('la distance se compte du centre de la Zone, et le lanceur voit la case', () => {
      const c = jeter(deux());
      const offertes = () => c.banc.getState().battle!.reachable;
      expect([offertes().has(tileKey(35, 4)), offertes().has(tileKey(36, 4))]).toEqual([true, false]);
      const mure = jeter(deux({ walls: Array.from({ length: 9 }, (_, y) => ({ x: 9, y, side: 'E' })) }));
      const vues = [...mure.banc.getState().battle!.reachable.keys()].map((k) => tileFromKey(k).x);
      expect(Math.max(...vues)).toBe(9);
    });

    it('le centre de la Zone n’est offert que s’il porte le corps ; un compagnon Grand se pose à côté de la case qui ne le porte pas', () => {
      const parois = Array.from({ length: 9 }, (_, y) => ({ x: 12, y, side: 'E' as const }));
      const combat = deux({ walls: parois });
      Object.assign(combat.qui('a'), { pos: { x: 5, y: 3 } });
      Object.assign(combat.qui('b'), { size: 'grande' });
      combat.banc.setState((s) => ({ scene: { ...s.scene!, layers: s.scene!.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => (i % 45 >= 13 ? 'mur' : i === 45 * 4 + 5 ? 'eau' : t)) })) } }) as never);
      const c = jeter(combat);
      expect(c.banc.getState().battle!.reachable.has(tileKey(5, 4))).toBe(false);
      c.banc.getState().cliquerLaCase({ x: 12, y: 4 });
      passerLeRound(c);
      const [a, b] = places(c, 'a', 'b');
      expect([a, b!.x <= 11, chebyshev(a!, b!) <= 2]).toMatchObject([{ x: 12, y: 4 }, true, true]);
    });

    it('le lanceur dans la Zone vole avec le groupe, ou reste', () => {
      for (const [choix, partis] of [['voler', ['a', 'b', 'l']], ['rester', ['a', 'b']]] as const) {
        const combat = deux();
        Object.assign(combat.qui('l'), { pos: { x: 4, y: 4 } });
        expect(attendus(lancer(combat, 'pont-des-ombres', { en: { x: 5, y: 4 }, choix }))?.sort()).toEqual(partis);
      }
    });

    it('un lanceur du moteur mène aussi tout le groupe à une seule case', () => {
      const combat = deux();
      const c = lancer(combat, 'pont-des-ombres', { en: { x: 5, y: 4 }, avant: () => setCadence('auto') });
      setCadence('manuel');
      expect([attendus(c), places(c, 'a', 'b')]).toEqual([undefined, [undefined, undefined]]);
      const [za, zb] = c.banc.getState().battle!.zones!.filter((z) => z.arrivee);
      expect(za.tiles).toEqual(zb.tiles);
    });
  });

  it('Substance de l’Ombre : invisible et Éthéré dans la pénombre, jusqu’à ce qu’il en sorte (VDM 51 l.292-296)', () => {
    const combat = auCombat(E('c', 3, {}, 'groupe'), E('e', 12));
    combat.banc.setState({ lightLevel: 0.2 });
    lancer(combat, 'substance-de-l-ombre', { cible: 'c', choix: 'cible' });
    const lu = () => [hasTrait(combat.qui('c'), 'ethere', CAT), apercoit(combat.qui('e'), combat.qui('c'), CAT)];
    expect(lu()).toEqual([true, false]);
    combat.banc.setState({ lightLevel: 1 });
    mener(combat, 'c', 5);
    expect(lu()).toEqual([false, true]);
  });

  it('Traître de Tarn : l’adversaire vaincu change de camp ; le neutre, +2 DR de Sociabilité avec lui seul (VDM 51 l.308-310)', () => {
    const c = lancer(auCombat(E('c', 4)), 'traitre-de-tarn', { cible: 'c', de: RATE });
    expect(campOf(c.qui('c'))).toBe(campOf(c.qui('l')));
    const n = lancer(auCombat(E('c', 4, {}, 'neutre')), 'traitre-de-tarn', { cible: 'c' });
    expect([campOf(n.qui('c')) === campOf(n.qui('l')), JSON.stringify(n.qui('l').activeEffects)]).toEqual([false, expect.stringContaining('"cibleDuSort":"c"')]);
  });
});

describe('Shyish, le Domaine de la Mort', () => {
  const ouvrirLeReceptacle = (c: Combat, ou: 'pres' | 'loin') => {
    donnerUnTourNeuf(c.banc, 'l');
    c.banc.getState().jouerLeGesteOffert('l', 'spells/ame-emprisonnee', 'c');
    draineCascade(c.banc.getState, 20, undefined, (e) => (e.options?.some((o) => o.key === ou) ? ou : undefined));
  };
  it('Âme emprisonnée : le réceptacle ouvert loin du corps tue la cible, dont l’âme revient en fantôme (VDM 57 l.29)', () => {
    const c = lancer(auCombat(E('c', 3), E('d', 20)), 'ame-emprisonnee', { cible: 'c' });
    ouvrirLeReceptacle(c, 'loin');
    expect([c.qui('c').dead, invoque(c)?.creatureId]).toEqual([true, 'fantome']);
  });
  it('Âme emprisonnée : le corps inerte, jusqu’à ce que le lanceur ouvre le réceptacle (VDM 57 l.29-31)', () => {
    const c = lancer(auCombat(E('c', 3), E('d', 20)), 'ame-emprisonnee', { cible: 'c' });
    for (let i = 0; i < 2; i++) passerLeRound(c);
    expect(stacks(c.qui('c'), COND.inconscient, CAT)).toBe(1);
    ouvrirLeReceptacle(c, 'pres');
    expect([stacks(c.qui('c'), COND.inconscient, CAT), dites(c).includes('c doit réaliser un Test d\'Exposition Modérée')]).toEqual([0, true]);
  });

  it('Aperçu de la mort : la cible Inconsciente, les ennemis vivants d’alentour Sonnés, nul autre ; l’Attribut Mort ajoute son Exténué (VDM 57 l.41-43)', () => {
    const c = lancer(auCombat(E('c', 6), E('v', 7), E('m', 5, MORT_VIVANT), E('loin', 9), E('a', 4, {}, 'groupe')), 'apercu-de-la-mort', { cible: 'c', de: RATE });
    const lu = (id: string) => { const x = c.qui(id); return [stacks(x, COND.inconscient, CAT), stacks(x, COND.sonne, CAT), stacks(x, COND.extenue, CAT), hasTrait(x, 'desespoir', CAT)]; };
    expect(['c', 'v', 'm', 'loin', 'a'].map(lu)).toEqual([[1, 0, 2, true], [0, 1, 2, true], [0, 0, 0, false], [0, 0, 0, false], [0, 0, 0, false]]);
  });

  it('Contraindre les esprits : l’esprit qui perd le Test opposé obéit, pas le mort-vivant de chair (VDM 57 l.74-77)', () => {
    const c = lancer(auCombat(E('s', 3, { traits: [{ id: 'mort-vivant' }, { id: 'ethere' }], characteristics: { 'force-mentale': 1 } } as never), E('m', 2, { ...MORT_VIVANT, pos: { x: 3, y: 5 } })), 'contraindre-les-esprits', { choix: 'soumettre', en: { x: 3, y: 4 }, de: RATE });
    expect([campOf(c.qui('s')) === campOf(c.qui('l')), campOf(c.qui('m')) === campOf(c.qui('l'))]).toEqual([true, false]);
  });

  it('Contraindre les esprits : nulle Dissipation ne le vise, quand un autre Sort actif s’offre (VDM 57 l.76)', () => {
    const c = lancer(auCombat(E('s', 3, { traits: [{ id: 'mort-vivant' }, { id: 'ethere' }], characteristics: { 'force-mentale': 1 } } as never), E('loin', 19)), 'contraindre-les-esprits', { choix: 'soumettre', en: { x: 3, y: 4 }, de: RATE });
    expect(campOf(c.qui('s'))).toBe(campOf(c.qui('l')));
    donnerUnTourNeuf(c.banc, 'l');
    lancer(c, 'etreinte-d-iyrtu');
    expect(sortsDissipables(c.banc.getState()).map((x) => x.spellId)).toEqual(['etreinte-d-iyrtu']);
  });

  it('Embrasser son destin : l’allié sans Peur, la Terreur devenue Peur, le Désespoir ôté pour de bon (VDM 57 l.115)', () => {
    const combat = auCombat(E('a', 3), E('p', 4, { traits: [{ id: 'peur', value: 2 }], causesPeur: 2 } as never), E('t', 7, { traits: [{ id: 'terreur', value: 2 }], causesTerreur: 2 } as never));
    lancer(combat, 'apercu-de-la-mort', { cible: 'p', de: RATE });
    donnerUnTourNeuf(combat.banc, 'l');
    lancer(combat, 'traitre-de-tarn', { cible: 'a', de: RATE });
    donnerUnTourNeuf(combat.banc, 'l');
    expect(hasTrait(combat.qui('a'), 'desespoir', CAT)).toBe(true);
    const c = lancer(combat, 'embrasser-son-destin');
    const immunise = (de: string, canal: string) => psychImmuneToFrom(c.qui('a'), { genre: 'combattant', c: c.qui(de) } as never, canal as never, CAT);
    expect([immunise('p', 'peur'), immunise('t', 'terreur'), immunise('t', 'peur'), hasTrait(c.qui('a'), 'desespoir', CAT)]).toEqual([true, false, false, false]);
    lever(c, 'embrasser-son-destin');
    expect([immunise('p', 'peur'), hasTrait(c.qui('a'), 'desespoir', CAT)]).toEqual([false, false]);
  });

  it('Étreinte d’Iyrtu : l’Empoignade au plancher de +0 DR, elle seule (VDM 57 l.125)', () => {
    const { qui } = lancer(auCombat(), 'etreinte-d-iyrtu');
    const issues = (empoigne: boolean) => issuesDuTest(qui('l'), { teste: { skill: { id: 'corps-a-corps', spec: 'bagarre' } } } as never, CAT, empoigne ? 'empoignade' : undefined);
    expect([issues(true).length, issues(false).length]).toEqual([1, 0]);
  });
});

describe('Shyish : délivrer et étouffer de rire', () => {
  const esprit = (id: string, x: number) => E(id, x, { traits: [{ id: 'mort-vivant' }, { id: 'ethere' }], characteristics: { 'force-mentale': 1 } } as never);
  it('Libération de la mort lève l’allégeance qu’impose Contraindre les esprits, de l’esprit visé seul (VDM 57 l.76)', () => {
    const combat = auCombat(esprit('s', 3), esprit('t', 4), E('loin', 19));
    combat.banc.setState((e) => ({ scene: { ...e.scene!, metresPerTile: 1 } }));
    lancer(combat, 'contraindre-les-esprits', { choix: 'soumettre', en: { x: 3, y: 4 }, de: RATE });
    const obeissent = () => ['s', 't'].map((id) => campOf(combat.qui(id)) === campOf(combat.qui('l')));
    expect(obeissent()).toEqual([true, true]);
    donnerUnTourNeuf(combat.banc, 'l');
    lancer(combat, 'liberation-de-la-mort', { cible: 's', de: REUSSIT });
    expect(obeissent()).toEqual([false, true]);
  });
  it.each([[30, 'tete'], [55, 'brasG'], [80, 'corps'], [98, 'jambeD']] as const)('Destin de Bjuna, le dé de Localisation à %i : 6 + Bonus de Force de la cible, %s (VDM 57 l.101)', (de, lieu) => {
    const combat = auCombat(E('c', 3, { characteristics: { force: 50, endurance: 30, 'force-mentale': 1 }, wounds: { ...blessuresDeBase(60), current: 1 } } as never));
    lancer(combat, 'destin-de-bjuna', { en: { x: 3, y: 4 }, de });
    expect(combat.banc.getState().battle!.log.flatMap(({ entree }) => (entree.sorte === 'critique' ? entree.critique.localisation ?? [] : []))).toEqual([lieu]);
  });
  it('Destin de Bjuna : le Bonus d’Endurance réduit ces Dégâts, l’armure non (VDM 57 l.101)', () => {
    const combat = auCombat(E('c', 3, { characteristics: { force: 50, endurance: 30, 'force-mentale': 1 }, traits: [{ id: 'armure', value: 4 }] } as never));
    lancer(combat, 'destin-de-bjuna', { en: { x: 3, y: 4 }, de: RATE });
    expect(combat.qui('c').wounds.max - combat.qui('c').wounds.current).toBe(6 + 5 - 3);
  });
});
