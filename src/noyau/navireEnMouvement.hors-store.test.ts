/**
 * Le navire posé par ses ponts se déplace sur l'eau et emporte son bord (#6523) : MDG 61 l.13-39, MDG 62 l.3-9, MDG 66 l.35-36.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { buildScene } from './mapSpec';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { NAVIRE_A_PORTE, navireAPorteDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { deplacementDuNavire, provenanceDesNavires, refusDeLaPose, zoneFrappee, type PoseDemandee } from './planDeNavire';
import { sceneEnJeu } from './lisiere';
import { deplacerLeNavire } from './monde/sceneInstance';
import { casesDeLArete, doorIsOpen, type CellSide, type Scene, type SceneEntity } from './monde/scene';
import { setDoorOpen } from './monde/gestesDePorte';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyShipManeuver, viragesAdmis, type ManeuverResult } from './shipManeuver';
import { bus, EVT } from './bus';
import { effetsDeLAppel } from './effetsDeLAppel';
import type { Evenement } from './partie/appels';
import type { Dir8 } from '../geometry/dir8';
import { sauverLeBanc, chargerSurLeBanc } from './persistance/save.testkit';
import { sortirDeLaRencontre } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Applique } from '../engine/faits';
import { finalizeBattle } from './combat/victoire';
import { applyEffects } from './effets/effets';

const DECOR = 'decor-du-livre-de-test';
const CAT = catalogueAvec({ 'vehicles.json': [navireAPorteDuLivreDeTest()], 'props.json': [{
  id: DECOR, type: 'props', label: 'Décor du livre de test',
  volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.4 }, size: { xM: 0.8, yM: 0.8, hM: 0.8 }, material: 'bois-chene' }] },
}] });
const navire = (id: string, x: number, y: number): SceneEntity => ({ id, kind: 'personnage', vehicule: { id: NAVIRE_A_PORTE }, pos: { x, y }, facing: 'O' });
const decor = (id: string, x: number, y: number): SceneEntity => ({ id, kind: 'prop', decor: { id: DECOR }, pos: { x, y }, facing: 'S' });

/** Une rade de 20 × 12 cases d'eau, une grève de sable en bas à gauche (x ≤ 3, y ≥ 8). */
const rade = (entities: SceneEntity[]): Scene => buildScene({
  id: 'rade', label: 'Rade', size: [20, 12], legend: { '~': 'eau', s: 'sable' },
  levels: { z0: Array.from({ length: 12 }, (_, y) => Array.from({ length: 20 }, (_, x) => (x <= 3 && y >= 8 ? 's' : '~')).join('')).join('\n') },
  entities,
}, CAT);
const bouge = (s: Scene, id: string, vers: PoseDemandee): Scene => ({ ...s, entities: s.entities.map((e) => (e.id === id ? { ...e, ...vers } : e)) });
const paire = (cases: { x: number; y: number }[]): string[] => cases.map((c) => `${c.x},${c.y}`).sort();
const ponts = (s: Scene, id: string): string[] => [...provenanceDesNavires(s, CAT).cases].filter(([, n]) => n === id).map(([k]) => k).sort();

describe('deplacerLeNavire : la scène en jeu du navire déplacé est celle de sa pose d’arrivée (#6523)', () => {
  it.each<[string, PoseDemandee]>([
    ['avance de deux cases', { pos: { x: 6, y: 4 }, facing: 'O' }],
    ['quart de tour', { pos: { x: 8, y: 4 }, facing: 'N' }],
  ])('%s : aucun pont fantôme, l’autre navire intact', (_, vers) => {
    const auteur = rade([navire('n', 8, 4), navire('m', 8, 8)]);
    const apres = deplacerLeNavire(structuredClone(sceneEnJeu(auteur, CAT)), auteur, 'n', vers, CAT);
    const attendue = sceneEnJeu(bouge(auteur, 'n', vers), CAT);
    expect(ponts(apres!, 'n')).toEqual(ponts(attendue, 'n'));
    expect(apres).toEqual(attendue);
    expect(ponts(apres!, 'm')).toEqual(ponts(sceneEnJeu(auteur, CAT), 'm'));
  });

  it('les drapeaux d’arête et les décors du bord suivent la carte des cases ; le décor sur l’eau reste ; l’aller-retour rend la scène', () => {
    const auteur = rade([navire('n', 8, 4), decor('caisse', 10, 5), decor('bouee', 14, 5)]);
    const depart = setDoorOpen(structuredClone(sceneEnJeu(auteur, CAT)), 8, 4, 'E', 0, false);
    for (const vers of [{ pos: { x: 6, y: 4 }, facing: 'O' }, { pos: { x: 8, y: 4 }, facing: 'N' }] as PoseDemandee[]) {
      const d = deplacementDuNavire(depart, 'n', vers, CAT)!;
      const apres = deplacerLeNavire(depart, auteur, 'n', vers, CAT)!;
      const [porte, ...autres] = (apres.walls ?? []).filter((w) => w.door);
      expect(autres).toEqual([]);
      expect(paire(casesDeLArete(porte.x, porte.y, porte.side as CellSide))).toEqual(paire([d.carte({ x: 8, y: 4 }), d.carte({ x: 9, y: 4 })]));
      expect(doorIsOpen(apres, porte)).toBe(false);
      expect(apres.entities.find((e) => e.id === 'caisse')!.pos).toEqual(d.carte({ x: 10, y: 5 }));
      expect(apres.entities.find((e) => e.id === 'bouee')!.pos).toEqual({ x: 14, y: 5 });
      expect(deplacerLeNavire(apres, auteur, 'n', { pos: { x: 8, y: 4 }, facing: 'O' }, CAT)).toEqual(depart);
    }
  });

  it('le navire emporte les décors de ses cases, aucun posé sur l’eau, avant comme après son déplacement', () => {
    const auteur = rade([navire('n', 8, 4), decor('caisse', 10, 5), decor('bouee', 14, 5)]);
    const emportes = (s: Scene) => Object.fromEntries([...provenanceDesNavires(s, CAT).entites].filter(([id]) => id === 'caisse' || id === 'bouee'));
    const depart = sceneEnJeu(auteur, CAT);
    expect(emportes(depart)).toEqual({ caisse: 'n' });
    expect(emportes(deplacerLeNavire(structuredClone(depart), auteur, 'n', { pos: { x: 6, y: 4 }, facing: 'O' }, CAT)!)).toEqual({ caisse: 'n' });
  });

  it('une scène en jeu ne s’enregistre pas comme auteur', () => {
    const auteur = rade([navire('n', 8, 4)]);
    // @ts-expect-error une `SceneEnJeu` n'est pas une scène auteur
    expect(() => registerScene(sceneEnJeu(auteur, CAT), CAT)).not.toThrow();
    resetSceneRegistry();
  });
});

describe('refusDeLaPose : hors de la zone, échouage, case tenue, abordage d’un autre navire (#6523)', () => {
  const auteur = rade([navire('n', 8, 4), navire('m', 2, 4)]);
  const enJeu = sceneEnJeu(auteur, CAT);
  const refus = (vers: PoseDemandee, combatants = [combattantDeTest({ id: 'n' })]) => refusDeLaPose(enJeu, auteur, 'n', vers, combatants, CAT);

  it('une pose libre n’est pas refusée', () => expect(refus({ pos: { x: 9, y: 4 }, facing: 'O' })).toBeNull());
  it('hors de la zone jouable', () => expect(refus({ pos: { x: 17, y: 4 }, facing: 'O' })).toEqual({ kind: 'horsDeLaZone' }));
  it('sur la grève', () => expect(refus({ pos: { x: 4, y: 7 }, facing: 'O' })).toEqual({ kind: 'echouage' }));
  it('sur une case tenue', () => expect(refus({ pos: { x: 9, y: 6 }, facing: 'O' }, [combattantDeTest({ id: 'nageur', pos: { x: 10, y: 8 } })])).toEqual({ kind: 'occupee' }));
  it('sous un corps en vol, la case n’est pas tenue (LDB 85 l.437)', () => {
    const survol = (altitude: number) => refus({ pos: { x: 9, y: 6 }, facing: 'O' }, [combattantDeTest({ id: 'n' }), combattantDeTest({ id: 'aerostier', pos: { x: 10, y: 8 }, altitude })]);
    expect([survol(60), survol(0)]).toEqual([null, { kind: 'occupee' }]);
  });
  it('contre un autre navire posé : la victime et sa zone frappée', () => {
    const r = refus({ pos: { x: 6, y: 4 }, facing: 'O' });
    expect(r).toMatchObject({ kind: 'collision', victime: 'm' });
    expect(zoneFrappee(enJeu, 'm', (r as { contact: { x: number; y: number } }).contact, CAT)).toBe('poupe');
  });
});

describe('le combat manœuvre le navire posé et son bord le suit (#6523)', () => {
  let banc: Banc;
  beforeEach(() => {
    resetSceneRegistry();
    banc = ouvrirLeBanc({ catalogue: CAT });
    banc.getState().ensemencerLeTirage(7);
  });
  /** La rade au combat : `n` et `m` membres de la rencontre, le héros posé sur le pont de `n`. */
  const auCombat = (m: { x: number; y: number }, capDeM: Dir8 = 'O') => {
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    const auteur = rade([navire('n', 8, 6), { ...navire('m', m.x, m.y), facing: capDeM }, { id: 'depart', kind: 'heroStart', pos: { x: 9, y: 7 } }]);
    auteur.encounters = [{ id: 'enc', members: [{ entityId: { id: 'n' } }, { entityId: { id: 'm' } }] }];
    banc.getState().lancerLaScene(auteur);
    banc.getState().lancerLeCombat('enc', undefined, { noSurprise: true });
    return { auteur, heros: () => banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!, coque: (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)! };
  };
  const cleDe = (p: { x: number; y: number; z?: number }) => `${p.x},${p.y},${p.z ?? 0}`;

  it('vire d’un quart de tour puis avance : le héros suit la carte des cases et reste sur le pont ; la save rend la même scène', () => {
    const { heros } = auCombat({ x: 15, y: 9 });
    expect(viragesAdmis(banc.getState().scene, 'n', CAT)).toEqual([-2, 0, 2]);
    expect(ponts(banc.getState().scene!, 'n')).toContain(cleDe(heros().pos!));
    const vire = deplacementDuNavire(banc.getState().scene!, 'n', { pos: { x: 8, y: 6 }, facing: 'N' }, CAT)!;
    const avant = heros().pos!;
    banc.getState().virerLeNavire('n', 2);
    expect(banc.getState().scene!.entities.find((e) => e.id === 'n')!.facing).toBe('N');
    expect(heros().pos).toMatchObject(vire.carte(avant));
    const avance = deplacementDuNavire(banc.getState().scene!, 'n', { pos: { x: 8, y: 4 }, facing: 'N' }, CAT)!;
    const vireP = heros().pos!;
    expect(banc.getState().avancerLeNavire('n', 2)).toBe(2);
    expect(heros().pos).toMatchObject(avance.carte(vireP));
    expect(ponts(banc.getState().scene!, 'n')).toContain(cleDe(heros().pos!));

    const { scene, battle } = banc.getState();
    const texte = sauverLeBanc(banc);
    const relu = ouvrirLeBanc({ catalogue: CAT });
    chargerSurLeBanc(relu, texte);
    relu.recomposer(CAT);
    expect(relu.getState().scene).toEqual(scene);
    expect(relu.getState().battle!.combatants.map((c) => [c.id, c.pos])).toEqual(battle!.combatants.map((c) => [c.id, c.pos]));
  });

  it('une manœuvre qui vire puis avance : chaque mobile emporté rend deux déplacements, chacun emporté par la coque ; la coque, aucun', () => {
    const { heros } = auCombat({ x: 15, y: 9 });
    const evenements: Evenement[] = [];
    const off = bus.on(EVT.ANIM_MOVE, (payload) => void evenements.push({ type: 'emis', evt: EVT.ANIM_MOVE, payload }));
    applyShipManeuver(banc.getState, banc.setState, 'n', { success: true, movement: 2, dr: 1 } as ManeuverResult, 2);
    off();
    const deplacements = effetsDeLAppel(banc.getState(), evenements).flatMap((e) => (e.quoi === 'deplacement' ? [[e.qui, e.emportePar]] : []));
    expect(deplacements).toEqual([['n', null], [heros().id, 'n'], ['n', null], [heros().id, 'n']]);
  });

  it('fin de combat : la coque prise reste à flot avec ses ponts et le héros dessus, la coque qui sombre quitte la scène avec les siens', () => {
    const { heros, coque } = auCombat({ x: 8, y: 1 });
    const journal: Applique = [];
    sortirDeLaRencontre(coque('n'), 'prise', null, journal, CAT);
    poserLEtat(coque('m'), 'naufrage', 1, CAT, { auteur: null });
    finalizeBattle(banc.getState, banc.setState);
    const { scene } = banc.getState();
    expect(scene!.entities.map((e) => e.id)).toContain('n');
    expect(scene!.entities.map((e) => e.id)).not.toContain('m');
    expect(ponts(scene!, 'n')).toContain(cleDe(heros().pos!));
    expect(ponts(scene!, 'm')).toEqual([]);
  });

  it('avance sur un autre navire posé qui vient vers lui : la course s’arrête au contact, les deux coques encaissent', () => {
    const { coque } = auCombat({ x: 2, y: 6 }, 'E');
    const avant = { n: coque('n').wounds.current, m: coque('m').wounds.current };
    expect(banc.getState().avancerLeNavire('n', 3)).toBe(1);
    draineCascade(banc.getState, 20, undefined, () => 'laisser');
    expect(coque('n').wounds.current).toBeLessThan(avant.n);
    expect(coque('m').wounds.current).toBeLessThan(avant.m);
  });
});

describe('hors combat, le groupe posé sur les ponts suit le navire que déplace un Flow (#6523)', () => {
  it.each<[string, { x: number; y: number }, (carte: (p: { x: number; y: number }) => { x: number; y: number }, depart: { x: number; y: number }) => { x: number; y: number }]>([
    ['sur le pont, le groupe suit la carte des cases', { x: 9, y: 7 }, (carte, depart) => carte(depart)],
    ['à terre, le groupe ne bouge pas', { x: 1, y: 10 }, (_, depart) => depart],
  ])('%s', (_, depart, attendu) => {
    resetSceneRegistry();
    const banc = ouvrirLeBanc({ catalogue: CAT });
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    banc.getState().lancerLaScene(rade([navire('n', 8, 6), { id: 'depart', kind: 'heroStart', pos: depart }]));
    expect(banc.getState().partyPos).toMatchObject(depart);
    const d = deplacementDuNavire(banc.getState().scene!, 'n', { pos: { x: 6, y: 6 }, facing: 'O' }, CAT)!;
    applyEffects(banc.getState, banc.setState, [{ type: 'moveEntity', id: { id: 'n' }, to: { x: 6, y: 6 } }]);
    expect(banc.getState().scene!.entities.find((e) => e.id === 'n')!.pos).toEqual({ x: 6, y: 6 });
    expect(banc.getState().partyPos).toMatchObject(attendu(d.carte, depart));
  });
});
