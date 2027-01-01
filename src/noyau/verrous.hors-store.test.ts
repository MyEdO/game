/** Les verrous d'une porte et d'un contenant : leur document, ce qui les ouvre, et l'état qu'ils gardent. LDB 09 l.166-176 ; EDO 80 l.11-17 ; CRB 027 l.144-170 ; DPG 34 l.301 */
import { describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { drFixe } from '../engine/tests.testkit';
import type { CastResult } from '../engine/magic';
import type { Combatant, ItemInstance } from '../engine/types';
import type { SpellData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { wallSegSchema } from '../data/schemas/grammaire/arete';
import { garanti } from '../lib/garanti';
import { PASSE } from './laissezPasser.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { etatDeTourNeuf } from './combat/tour';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock } from './combat/incantation';
import { gesteDIncantation } from './combat/gestes/magie';
import { entityPickables } from './effets/butin';
import { decorVise } from './monde/decorVise';
import { gestesDExploration } from './gestesDExploration';
import { portesDuMobile } from './marcheDuGroupe';
import { buildScene } from './mapSpec';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { portesAOuvrir, sceneAuxPortesOuvertes } from './monde/roomPortals';
import { basculerLaPorteBatie, setDoorOpen } from './monde/gestesDePorte';
import {
  FABRIQUES_DE_CLE_D_ARETE,
  structureIsDown,
  verrouKey,
  verrousDe,
  verrousDeLArete,
  verrousMis,
  wallIsOpen,
  type Scene,
  type SceneEntity,
  type Verrou,
  type WallSeg,
} from './monde/scene';
import { jeterAuRound, jouerLeRound, testEtendu } from './testEtendu.testkit';
import { frapperLaPorte, porteFrappee } from './porteAEnfoncer.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const SERRURE: Verrou = { genre: 'serrure', qualite: 'securisee', cle: { id: 'clef' } };
const PORTE = (verrous: Verrou[]): WallSeg => ({ x: 1, y: 1, side: 'N', door: true, closed: true, verrous });

/** Le groupe dans la pièce (1,1), sa porte au N tenue par `verrous`. */
function piece(verrous: Verrou[]): Scene {
  const s = emptyScene('scene-test', 4, 4);
  s.effectZones = [{ id: 'piece', label: 'Pièce', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 } }];
  s.walls = [PORTE(verrous)];
  return s;
}

const objet = (id: string): ItemInstance => garanti(itemFromTrappingById(id, idsDeTest), id, 'objet de test');
function heros(items: string[] = [], crocheteur = false): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  h.skills = [...h.skills.filter((s) => s.id !== 'crochetage'), ...(crocheteur ? [{ id: 'crochetage', characteristic: 'dexterite' as const, advances: 20 }] : [])];
  poserLInventaire(h, items.map(objet));
  h.characteristics = { ...h.characteristics, dexterite: 60, force: 45 };
  return h;
}

function devant(scene: Scene, party: Combatant[], coeur?: '5e'): { banc: Banc; g: Banc['getState'] } {
  const banc = ouvrirLeBanc({ graine: 7, etat: { party }, ...(coeur ? { catalogue: catalogueDuJeu5e() } : {}) });
  banc.actions.lancerLaScene(scene);
  banc.setState({ partyPos: { x: 1, y: 1 } });
  return { banc, g: banc.getState };
}
const porteDe = (g: Banc['getState']) => garanti(portesDuMobile(g()).find((p) => 'edge' in p && p.edge.side === 'N' && p.edge.x === 1 && p.edge.y === 1), 'N', 'porte de la pièce');
const mis = (g: Banc['getState']) => verrousMis(g().scene!, verrousDeLArete(g().scene!.walls![0])).length;
const moyens = (g: Banc['getState']) => gestesDExploration(g()).flatMap((x) => x.gestes).flatMap((x) => (x.verbe === 'actionnerLaPorte' ? [x.args[1]] : []));

describe('le document', () => {
  const fautes = (v: object) => (parserSousCatalogue(wallSegSchema, { x: 0, y: 0, side: 'N', ...v }, catalogueDuProcessus()).error?.issues ?? []).map((i) => i.path.join('.'));
  it('`verrous` exige `door` et `closed` ; la clé, une serrure ; la qualité, tout genre sauf la corde', () => {
    expect(fautes({ door: true, closed: true, verrous: [SERRURE] })).toEqual([]);
    expect(fautes({ verrous: [SERRURE] })).toContain('verrous');
    expect(fautes({ door: true, verrous: [SERRURE] })).toEqual(['verrous']);
    expect(fautes({ door: true, closed: true, verrous: [{ genre: 'loquet', qualite: 'loquet', cle: { id: 'clef' } }] })).toEqual(['verrous.0.cle']);
    expect(fautes({ door: true, closed: true, verrous: [{ genre: 'serrure' }] })).toEqual(['verrous.0.qualite']);
    expect(fautes({ door: true, closed: true, verrous: [{ genre: 'corde', qualite: 'loquet' }] })).toEqual(['verrous.0.qualite']);
    expect(fautes({ door: true, closed: true, verrous: [{ genre: 'corde' }] })).toEqual([]);
    expect(fautes({ door: true, closed: true, verrous: [{ genre: 'corde', crochetage: { difficulty: 'complexe', drCible: 3 } }] })).toEqual(['verrous.0.crochetage']);
  });
  it('`WallSpec.verrous` compile en porte fermée ; ses clés de drapeau sont aux fabriques d’arête', () => {
    const s = buildScene({ id: 't', label: 't', size: [3, 3], walls: [{ x: 1, y: 1, side: 'E', door: true, verrous: [SERRURE] }] });
    expect(s.walls).toEqual([{ x: 1, y: 1, side: 'E', door: true, closed: true, verrous: [SERRURE] }]);
    expect(FABRIQUES_DE_CLE_D_ARETE.map((f) => f(1, 1, 'E', 0))).toContain(verrouKey(verrousDeLArete(s.walls![0]).cle, 0));
  });
  it('ouverte par un effet, la porte garde ses verrous défaits quand elle se referme', () => {
    const ouverte = setDoorOpen(piece([SERRURE]), 1, 1, 'N', 0, true);
    expect(verrousMis(setDoorOpen(ouverte, 1, 1, 'N', 0, false), verrousDeLArete(PORTE([SERRURE])))).toEqual([]);
    const batie = { id: 'porte-du-bati', verrous: [SERRURE] };
    expect(verrousMis(basculerLaPorteBatie(emptyScene('scene-test', 2, 2), batie), verrousDe(batie))).toEqual([]);
  });
});

describe('la porte verrouillée', () => {
  it('ne se pousse pas, pour le groupe ni pour l’IA, avant comme après la sauvegarde', () => {
    const { banc, g } = devant(piece([SERRURE]), [heros()]);
    expect([g().actionnerLaPorte(porteDe(g).id), g().refus?.raison, mis(g)]).toEqual([false, { motif: 'porteVerrouillee' }, 1]);
    const scene = g().scene!;
    expect(sceneAuxPortesOuvertes(scene)).toBe(scene);
    expect(portesAOuvrir(scene, { x: 1, y: 1 }, 0.3, 4)).toEqual([]);
    banc.setState({ scene: JSON.parse(JSON.stringify(scene)) as Scene });
    expect([g().actionnerLaPorte(porteDe(g).id), mis(g)]).toEqual([false, 1]);
  });
  it('la clé d’un des siens l’ouvre, sans être consommée ; la porte se pousse ensuite', () => {
    const { g } = devant(piece([SERRURE]), [heros(), heros(['clef'])]);
    expect(moyens(g)).toEqual(['cle', 'force']);
    expect(g().actionnerLaPorte(porteDe(g).id, 'cle')).toBe(true);
    expect([mis(g), g().party[1].items!.length]).toEqual([0, 1]);
    expect(g().actionnerLaPorte(porteDe(g).id)).toBe(true);
    expect(wallIsOpen(g().scene!, g().scene!.walls![0])).toBe(true);
  });
  it.each([[undefined, 2], ['5e' as const, 5]])('se crochète au Test étendu de sa qualité (%s)', (coeur, drCible) => {
    const { banc, g } = devant(piece([SERRURE]), [heros([], true)], coeur);
    expect(moyens(g)).toEqual(['crochetage', 'force']);
    g().actionnerLaPorte(porteDe(g).id, 'crochetage');
    expect(testEtendu(g())).toMatchObject({ drCible, teste: { skill: { id: 'crochetage' } } });
    jouerLeRound(banc, 1);
    expect(mis(g)).toBe(1);
    jouerLeRound(banc, 5);
    expect([mis(g), testEtendu(g())]).toEqual([0, null]);
  });
  it('le `crochetage` qu’écrit le livre passe avant la ligne de sa qualité ; une corde n’en a pas (EDO 51 l.25)', () => {
    const deux = [undefined, { difficulty: 'difficile' as const, drCible: 4 }].map((crochetage) => {
      const { g } = devant(piece([{ ...SERRURE, ...(crochetage ? { crochetage } : {}) }]), [heros([], true)]);
      g().actionnerLaPorte(porteDe(g).id, 'crochetage');
      const { drCible, target } = garanti(testEtendu(g()), 'crochetage', 'Test étendu');
      return { drCible, target };
    });
    expect(deux[1]).toEqual({ drCible: 4, target: deux[0].target - 10 });
    const juge = (v: unknown) => parserSousCatalogue(wallSegSchema, PORTE([v as Verrou]), catalogueDuProcessus()).success;
    expect([juge({ genre: 'corde' }), juge({ genre: 'corde', crochetage: { difficulty: 'difficile', drCible: 4 } })]).toEqual([true, false]);
  });
  it('les crochets improvisés ôtent 10 au Test', () => {
    const cible = (items: string[]) => {
      const { g } = devant(piece([SERRURE]), [heros(items, true)]);
      g().actionnerLaPorte(porteDe(g).id, 'crochetage');
      return testEtendu(g())!.target;
    };
    expect(cible(['outils-de-crochetage']) - cible([])).toBe(10);
  });
  it('sans la Compétence, une serrure simple se tente une seule fois en Dextérité Très difficile ; une sécurisée, jamais', () => {
    const simple: Verrou = { genre: 'serrure', qualite: 'classique' };
    const { banc, g } = devant(piece([simple]), [heros()]);
    expect(moyens(g)).toEqual(['dexterite', 'force']);
    g().actionnerLaPorte(porteDe(g).id, 'dexterite');
    expect(testEtendu(g())).toMatchObject({ teste: { characteristic: 'dexterite' }, target: 30, tentativesMax: 1 });
    jouerLeRound(banc, -2);
    expect([testEtendu(g()), mis(g), moyens(g)]).toEqual([null, 1, ['force']]);
    const reussie = devant(piece([simple]), [heros()]);
    reussie.g().actionnerLaPorte(porteDe(reussie.g).id, 'dexterite');
    jouerLeRound(reussie.banc, 0);
    expect(mis(reussie.g)).toBe(0);
    expect(moyens(devant(piece([SERRURE]), [heros()]).g)).toEqual(['force']);
  });
  it('enfoncée, elle est abattue et ses verrous ne comptent plus', () => {
    const { banc, g } = devant(piece([SERRURE]), [heros()]);
    g().actionnerLaPorte(porteDe(g).id, 'force');
    expect(porteFrappee(g())).toMatchObject({ doorBE: 5, doorB: 10 });
    frapperLaPorte(banc, 20);
    const scene = g().scene!;
    expect([structureIsDown(scene, scene.walls![0]), wallIsOpen(scene, scene.walls![0]), mis(g)]).toEqual([true, true, 0]);
  });
  it('un verrou qui dit sa solidité la donne à qui l’enfonce, au lieu de sa Structure (EDO 39 l.55)', () => {
    const { g } = devant(piece([{ ...SERRURE, solidite: { BE: 2, B: 6 } }]), [heros()]);
    g().actionnerLaPorte(porteDe(g).id, 'force');
    expect(porteFrappee(g())).toMatchObject({ doorBE: 2, doorB: 6 });
  });
  /** Le groupe devant la porte à `n` runes de Verrouillage gravées par `h-graveur` sur une relique posée à `x`. */
  const sousLaRune = (n: number, party: Combatant[], { coeur, qualite = 'securisee', x = 1 }: { coeur?: '5e'; qualite?: 'securisee' | 'classique'; x?: number } = {}) => {
    const scene = piece([{ ...SERRURE, qualite }]);
    scene.entities = [...scene.entities, { id: 'socle', kind: 'prop', pos: { x, y: 1 } } as unknown as SceneEntity];
    const jeu = devant(scene, party, coeur);
    jeu.banc.setState({ objetsAuSol: { socle: [{ ...objet('relique'), qualities: Array.from({ length: n }, () => ({ id: 'rune-de-verrouillage', rune: { par: 'h-graveur' } })) }] } });
    return jeu;
  };
  const GRAVEUR = () => ({ ...heros(), id: 'h-graveur' });
  it.each([[undefined], ['5e' as const]])('Rune de Verrouillage, cœur %s : à trois runes la clé n’ouvre plus, son graveur ouvre à volonté ; la force reste (DPG 34 l.301)', (coeur) => {
    const offerts = (n: number, ...party: Combatant[]) => moyens(sousLaRune(n, party, { coeur }).g);
    expect([offerts(2, heros(['clef'])), offerts(3, heros(['clef'])), offerts(3, heros(), GRAVEUR()), offerts(2, heros(), GRAVEUR())]).toEqual([['cle', 'force'], ['force'], ['graveur', 'force'], ['force']]);
    const ouvrir = (moyen: 'cle' | 'graveur', ...party: Combatant[]) => {
      const { g } = sousLaRune(3, party, { coeur });
      return [g().actionnerLaPorte(porteDe(g).id, moyen), mis(g)];
    };
    expect([ouvrir('cle', heros(['clef'])), ouvrir('graveur', heros()), ouvrir('graveur', GRAVEUR())]).toEqual([[false, 1], [false, 1], [true, 0]]);
  });
  it('Rune de Verrouillage : dès la première, ni crochetage ni essai de Dextérité (DPG 34 l.301)', () => {
    const essai = (n: number, crocheteur: boolean) => moyens(sousLaRune(n, [heros([], crocheteur)], { qualite: 'classique' }).g);
    expect([essai(0, true), essai(1, true), essai(0, false), essai(1, false)]).toEqual([['crochetage', 'force'], ['force'], ['dexterite', 'force'], ['force']]);
  });
  /** `party`, le premier actif, en combat devant la porte. */
  const auCombat = (...party: Combatant[]) => {
    const jeu = devant(piece([SERRURE]), party);
    const [h] = jeu.g().party;
    const ordre = jeu.g().party.map((x) => x.id);
    jeu.banc.setState({ mode: 'battle', battle: { ...etatDeTourNeuf(), combatants: [...jeu.g().party.map((x) => ({ ...x, camp: 'groupe' as const, pos: { x: 1, y: 1 } })), { ...heros(), id: 'garde', camp: 'ennemis', pos: { x: 3, y: 3 } }], order: ordre, baseOrder: ordre, turn: 0, round: 1, log: [], over: null } as never });
    return { ...jeu, h };
  };
  it('en combat, la clé de l’actif l’ouvre sans Action, et rien ne l’enfonce', () => {
    const { g } = auCombat(heros(['clef'], true));
    expect(g().actionnerLaPorte(porteDe(g).id, 'force')).toBe(false);
    expect(g().actionnerLaPorte(porteDe(g).id, 'cle')).toBe(true);
    expect([mis(g), g().battle!.acted]).toEqual([0, false]);
  });
  it('en combat, le crochetage de l’actif prend son Action, un Test par Round, le DR gardé au Round suivant', () => {
    const { banc, g, h } = auCombat(heros([], true), { ...heros([], true), id: 'autre' });
    const crocheter = () => g().actionnerLaPorte(porteDe(g).id, 'crochetage');
    expect(crocheter()).toBe(true);
    expect(testEtendu(g())).toMatchObject({ actorId: h.id, tentativesMax: 1, rangees: [{ id: h.id }] });
    jouerLeRound(banc, 1);
    expect([mis(g), testEtendu(g()), g().battle!.acted, crocheter()]).toEqual([1, null, true, false]);
    donnerUnTourNeuf(banc, h.id);
    crocheter();
    expect(testEtendu(g())!.total).toBe(1);
    jouerLeRound(banc, 1);
    expect([mis(g), g().battle!.acted]).toEqual([0, true]);
  });
  it('en combat, arrêter le crochetage après le jet n’épargne pas l’Action ; avant, si', () => {
    const { banc, g } = auCombat(heros([], true));
    const arreter = (jete: boolean) => {
      g().actionnerLaPorte(porteDe(g).id, 'crochetage');
      if (jete) jeterAuRound(banc);
      g().jetAnnuler('cascade');
      if (jete) g().jetValider('cascade');
      return [testEtendu(g()), g().battle!.acted];
    };
    expect([arreter(false), arreter(true)]).toEqual([[null, false], [null, true]]);
  });
});

describe('le contenant verrouillé', () => {
  const COFFRE: SceneEntity = {
    id: 'coffre', kind: 'prop', pos: { x: 1, y: 2 }, decor: { id: 'chest' }, verrous: [{ genre: 'serrure', qualite: 'coffre' }],
    usable: { actions: [{ id: 'fouiller', unique: true, flow: { type: 'seq', steps: [] } as never }] },
  };
  it('n’offre que ses moyens d’ouverture, puis ses actions', () => {
    const scene = { ...emptyScene('scene-test', 4, 4), entities: [COFFRE] };
    const { banc, g } = devant(scene, [heros([], true)]);
    const offres = () => gestesDExploration(g()).flatMap((x) => x.gestes).flatMap((x) => (x.verbe === 'jouerAction' && x.args[0] === 'coffre' ? [x.args[1]] : []));
    expect(offres()).toEqual(['crochetage', 'force']);
    expect(entityPickables(g().scene, COFFRE, {}, objetDuNarratif(g().campaignNarratif), { coffre: [objet('clef')] })).toEqual([]);
    g().jouerAction('coffre', 'crochetage');
    jouerLeRound(banc, 5);
    expect(offres()).toEqual(['fouiller']);
  });
});

describe('la porte et le contenant visés par un sort', () => {
  const PORTE_N = 'structure-1-1-N-0', LOQUET: Verrou = { genre: 'loquet', qualite: 'loquet' }, BLINDEE: Verrou = { genre: 'serrure', qualite: 'blindee' };
  function lancer(banc: Banc, id: string, cible: string, drDOption = 0): void {
    const { catalogue, scene, party } = banc.getState(), sort = garanti(catalogue['spells.json']!.find((x) => x.id === id), id, 'sort') as SpellData;
    const vise = garanti(decorVise(scene, cible, catalogue), cible, 'décor visé');
    expect(castTargetBlock(banc.getState, party[0], sort, vise)?.refus.motif ?? null).toBeNull();
    applyCast(banc.getState, banc.setState, PASSE, party[0], [vise], sort, { cast: true, roll: 42, target: 80, sl: drFixe(drDOption), isCritical: false, isFumble: false, niRequired: 0 } as CastResult, false, undefined, { drDOption });
    draineCascade(banc.getState, 20);
  }
  const restent = (g: Banc['getState'], verrous: Verrou[]) => { const m = verrousMis(g().scene!, verrousDeLArete(PORTE(verrous))).map((x) => x.rang); return m; };
  it.each([undefined, '5e' as const])('« Serrure ouverte » défait une serrure non magique, et elle seule (%s)', (coeur) => {
    const verrous = [LOQUET, { ...BLINDEE, magique: true as const }, SERRURE];
    const { banc, g } = devant(piece(verrous), [heros()], coeur);
    lancer(banc, 'serrure-ouverte', PORTE_N);
    expect(restent(g, verrous)).toEqual([0, 1]);
    lancer(banc, 'serrure-ouverte', PORTE_N);
    expect(restent(g, verrous)).toEqual([0, 1]);
    const sort = g().catalogue['spells.json']!.find((x) => x.id === 'serrure-ouverte') as SpellData;
    expect(castTargetBlock(g, g().party[0], sort, g().party[0])?.refus.motif).toBe('sansPorteVisee');
  });
  it('« Invitation » défait le système le plus dur, un de plus par +2 DR alloués à l’option', () => {
    const verrous: Verrou[] = [{ genre: 'corde' }, LOQUET, BLINDEE, SERRURE];
    const { banc, g } = devant(piece(verrous), [heros()]);
    lancer(banc, 'invitation', PORTE_N);
    expect(restent(g, verrous)).toEqual([0, 1, 3]);
    lancer(banc, 'invitation', PORTE_N, 4);
    expect(restent(g, verrous)).toEqual([]);
    expect(wallIsOpen(g().scene!, g().scene!.walls![0])).toBe(false);
    expect(g().actionnerLaPorte(porteDe(g).id)).toBe(true);
  });
  it.each([undefined, '5e' as const])('« Coup de vent » claque la porte ouverte et ne touche pas la fermée (%s)', (coeur) => {
    const { banc, g } = devant(piece([LOQUET]), [heros()], coeur);
    lancer(banc, 'coup-de-vent', PORTE_N);
    expect(restent(g, [LOQUET])).toEqual([0]);
    banc.setState({ scene: setDoorOpen(g().scene!, 1, 1, 'N', 0, true) });
    lancer(banc, 'coup-de-vent', PORTE_N);
    expect(wallIsOpen(g().scene!, g().scene!.walls![0])).toBe(false);
  });
  it('hors combat, l’offre admet la porte et le contenant que le groupe touche, et eux seuls', () => {
    const contenant = (id: string, x: number, y: number): SceneEntity => ({ id, kind: 'prop', pos: { x, y }, decor: { id: 'coffre' }, verrous: [SERRURE] });
    const s = piece([SERRURE]), mage = heros();
    mage.talents = [...mage.talents, { talentId: 'magie-mineure', times: 1 }];
    mage.spells = ['serrure-ouverte'];
    const { g } = devant({ ...s, entities: [contenant('pres', 1, 2), contenant('loin', 3, 3)] }, [mage]);
    const refus = (cible: string) => gesteDIncantation(g(), mage.id, 'serrure-ouverte', cible)!.refus?.motif ?? null;
    expect([refus(PORTE_N), refus('pres')]).toEqual([null, null]);
    expect(refus('loin')).not.toBeNull();
  });
  it('« Serrure ouverte » ouvre un contenant verrouillé', () => {
    const coffre: SceneEntity = { id: 'coffre', kind: 'prop', pos: { x: 1, y: 2 }, decor: { id: 'coffre' }, verrous: [{ genre: 'serrure', qualite: 'coffre' }] };
    const { banc, g } = devant({ ...emptyScene('scene-test', 4, 4), entities: [coffre] }, [heros()]);
    lancer(banc, 'serrure-ouverte', 'coffre');
    expect(verrousMis(g().scene!, verrousDe(coffre))).toEqual([]);
  });
});
