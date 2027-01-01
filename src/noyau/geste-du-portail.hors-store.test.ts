/**
 * LE GESTE D'UN ACCÈS (`gesteDuPortail`) : la porte fermée s'actionne, l'accès ouvert se franchit en marchant vers sa case
 * d'en face, la marche fermée (dialogue) n'ouvre aucun geste. Les gestes d'exploration (`gestesDExploration`) le lisent ;
 * l'activation de l'écran aussi (`activatePortal`). En combat, la porte est à l'actif que le siège mène, et ne lui coûte
 * rien (LDB 13 l.106 ; CRB 034 l.39 ; #6097).
 */
import { areteOcculte } from './monde/vueDesAretes';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { wallIsOpen, type Dialogue, type Scene } from './monde/scene';
import { t } from '../i18n';
import type { RoomPortal } from './monde/roomPortals';
import { aretesUtilisables } from './aretes';
import { computeStateVisible } from './visionState';
import { gesteDuPortail, portesDuMobile } from './marcheDuGroupe';
import { gestesDesPortes, gestesDExploration, gestesDuMobileDuTour } from './gestesDExploration';
import { combatReduit } from './combatDeTest.testkit';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { nomDe } from '../engine/nom';
import { testScene } from '../scenes/scene.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const g = () => banc.getState();

/** Le groupe dans la pièce (1,1) : porte fermée au N, porte ouverte à l'E. */
function couloir(): Scene {
  const s = emptyScene('scene-test', 4, 4);
  s.effectZones = [{ id: 'piece', label: 'Pièce', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 } }];
  s.walls = [{ x: 1, y: 1, side: 'N', door: true, closed: true }, { x: 1, y: 1, side: 'E', door: true }];
  return s;
}

function enExploration(): { fermee: RoomPortal; ouverte: RoomPortal } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [h], battle: null, journal: [] });
  g().lancerLaScene(couloir());
  banc.setState({ partyPos: { x: 1, y: 1 } });
  const s = g();
  const portails = aretesUtilisables({ scene: s.scene!, visible: computeStateVisible(s), controleur: s.partyPos, activeZ: 0 }).flatMap((a) => (a.portail ? [a.portail] : []));
  const fermee = portails.find((p) => p.edge.side === 'N' && p.edge.x === 1 && p.edge.y === 1);
  const ouverte = portails.find((p) => p.edge.side === 'E' && p.edge.x === 1 && p.edge.y === 1);
  if (!fermee || !ouverte) throw new Error(`la scène ne borde pas ses deux portes : ${JSON.stringify(portails)}`);
  return { fermee, ouverte };
}

const DIALOGUE: Dialogue = { id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [{ id: 'adieu', label: 'Adieu' }] }] } as Dialogue;

describe('le geste d’un accès : une source pour le noyau et l’écran', () => {
  it('la porte fermée s’actionne, l’accès ouvert se franchit en marchant vers sa case d’en face', () => {
    const { fermee, ouverte } = enExploration();
    expect(fermee.kind).toBe('door-closed');
    expect(ouverte.kind).toBe('door-open');
    expect(gesteDuPortail(g(), fermee)).toEqual({ verbe: 'actionnerLaPorte', args: [fermee.id] });
    expect(gesteDuPortail(g(), ouverte)).toEqual({ verbe: 'cliquerLaCase', args: [ouverte.to] });
  });

  it('la porte se désigne par son id : actionnée par lui, refusée et dite quand aucun accès à portée ne le porte', () => {
    const { fermee } = enExploration();
    expect(g().actionnerLaPorte(fermee.id)).toBe(true);
    expect(g().actionnerLaPorte('porte-inconnue')).toBe(false);
    expect(g().refus?.raison).toEqual({ motif: 'accesHorsDePortee' });
  });

  it('les gestes d’exploration offrent exactement ces deux gestes pour les deux portes', () => {
    const { fermee, ouverte } = enExploration();
    const gestes = gestesDExploration(g()).flatMap((x) => x.gestes);
    expect(gestes).toContainEqual({ verbe: 'actionnerLaPorte', args: [fermee.id] });
    expect(gestes).toContainEqual({ verbe: 'cliquerLaCase', args: [ouverte.to] });
  });

  it('l’offre des portes, hors combat : la fermée à son arête, pas l’ouverte ; verrouillée, un geste par moyen ; rien en dialogue', () => {
    const { fermee } = enExploration();
    const arete = { de: fermee.from, vers: fermee.to };
    expect(gestesDesPortes(g())).toEqual([{ libelle: t('arete.porteFermee'), gestes: [{ verbe: 'actionnerLaPorte', args: [fermee.id] }], arete }]);
    const [porte, ...murs] = g().scene!.walls!;
    banc.setState({ scene: { ...g().scene!, walls: [{ ...porte, verrous: [{ genre: 'serrure', qualite: 'loquet' }] }, ...murs] } });
    const offerts = gestesDesPortes(g());
    expect(offerts.flatMap((o) => o.gestes.map((x) => [x.verbe, x.args[1]]))).toEqual([['actionnerLaPorte', 'dexterite'], ['actionnerLaPorte', 'force']]);
    expect(offerts.every((o) => o.arete?.de === offerts[0].arete!.de)).toBe(true);
    banc.setState({ dialogue: { dialogue: DIALOGUE, nodeId: 'n', session: 1 } });
    expect(gestesDesPortes(g())).toEqual([]);
  });

  it('en dialogue la marche est fermée : aucun geste d’accès, ni au lecteur ni aux gestes d’exploration', () => {
    const { fermee, ouverte } = enExploration();
    banc.setState({ dialogue: { dialogue: DIALOGUE, nodeId: 'n', session: 1 } });
    expect(gesteDuPortail(g(), fermee)).toBeNull();
    expect(gesteDuPortail(g(), ouverte)).toBeNull();
    const verbes = gestesDExploration(g()).flatMap((x) => x.gestes.map((y) => y.verbe));
    expect(verbes.filter((v) => v === 'actionnerLaPorte' || v === 'cliquerLaCase')).toEqual([]);
  });
});

describe('la porte en combat (#6097)', () => {
  /** Le combat dans la pièce (1,1), le héros à son tour : la porte fermée du nord, celle ouverte de l'est. */
  function enCombat() {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const { H: [H], E: [E] } = combatReduit(banc, testScene(), [h], 1);
    H.pos = { x: 1, y: 1, z: 0 };
    E.pos = { x: 3, y: 3, z: 0 };
    banc.setState({ scene: couloir(), refus: null });
    const auTourDe = (id: string) => banc.setState({ battle: { ...g().battle!, turn: g().battle!.order.indexOf(id) } });
    auTourDe(H.id);
    const nord = () => portesDuMobile(g()).find((p) => p.id === fermee.id)?.kind;
    const fermee = portesDuMobile(g()).find((p) => p.kind === 'door-closed')!;
    return { H, E, auTourDe, fermee, nord };
  }

  it('l’actif l’ouvre et la referme, engagé ou son Mouvement épuisé, sans Action ni Mouvement ; l’offre le suit', () => {
    const { H, E, fermee, nord } = enCombat();
    H.engagedWith = [E.id];
    E.engagedWith = [H.id];
    banc.setState({ battle: { ...g().battle!, movementUsed: 999 } });
    const depense = () => { const b = g().battle!; return [b.acted, b.movementUsed, b.action]; };
    const avant = depense();
    expect(gestesDuMobileDuTour(g()).flatMap((x) => x.gestes)).toEqual(portesDuMobile(g()).filter((p) => p.kind !== 'passage').map((p) => ({ verbe: 'actionnerLaPorte', args: [p.id] })));
    expect([g().actionnerLaPorte(fermee.id), nord()]).toEqual([true, 'door-open']);
    expect([g().actionnerLaPorte(fermee.id), nord()]).toEqual([true, 'door-closed']);
    expect(depense()).toEqual(avant);
  });

  it('hors du tour d’un combattant que ce siège mène : refusée, dite, et sans offre', () => {
    const { E, auTourDe } = enCombat();
    E.pos = { x: 1, y: 1, z: 0 };
    auTourDe(E.id);
    const [porte] = portesDuMobile(g()), scene = g().scene;
    expect([g().actionnerLaPorte(porte.id), g().refus?.raison, gestesDuMobileDuTour(g())]).toEqual([false, { motif: 'pasLaMain', qui: nomDe(E) }, []]);
    expect(g().scene).toBe(scene);
  });

  it('en coop, elle est au siège qui mène l’actif, pas à celui du monde ; hors combat, au siège du monde', () => {
    const { H, fermee } = enCombat();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    const admis = () => [0, 1].filter((siege) => intentAllowedFor(g(), siege, 'actionnerLaPorte', [fermee.id]));
    expect(admis()).toEqual([1]);
    expect([g().actionnerLaPorte(fermee.id), g().refus?.raison.motif]).toEqual([false, 'pasLaMain']);
    banc.setState({ mode: 'exploration', battle: null });
    expect(admis()).toEqual([0]);
  });
});

describe('les volets d’une croisée (MDG 56 l.168)', () => {
  /** La pièce (1,1) aux volets clos au nord, le héros devant. */
  function devantLesVolets(battle: boolean) {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const scene: Scene = { ...couloir(), walls: [{ x: 1, y: 1, side: 'N', window: true, shuttered: true }] };
    if (battle) {
      const { H: [H], E: [E] } = combatReduit(banc, testScene(), [h], 1);
      H.pos = { x: 1, y: 1, z: 0 };
      E.pos = { x: 3, y: 3, z: 0 };
      banc.setState({ scene, refus: null, battle: { ...g().battle!, turn: g().battle!.order.indexOf(H.id) } });
    } else {
      banc.setState({ party: [h], battle: null, journal: [] });
      g().lancerLaScene(scene);
      banc.setState({ partyPos: { x: 1, y: 1 } });
    }
    const volets = portesDuMobile(g()).find((p) => 'volets' in p)!;
    const offre = () => [...gestesDuMobileDuTour(g()), ...gestesDExploration(g())].find((x) => x.gestes.some((y) => y.verbe === 'actionnerLaPorte' && y.args[0] === volets.id));
    return { offre, manier: () => g().actionnerLaPorte(volets.id), voit: () => !areteOcculte(g().scene!, g().scene!.walls![0], g().catalogue) };
  }

  it('hors combat, on les ouvre et on les referme : la vue passe, jamais le pas', () => {
    const { offre, manier, voit } = devantLesVolets(false);
    expect([voit(), offre()?.libelle]).toEqual([false, t('arete.ouvrirLesVolets')]);
    expect([manier(), voit(), offre()?.libelle]).toEqual([true, true, t('arete.fermerLesVolets')]);
    expect(wallIsOpen(g().scene!, g().scene!.walls![0])).toBe(false);
    expect([manier(), voit()]).toEqual([true, false]);
  });

  it('en combat, l’un ou l’autre prend l’Action du tour', () => {
    const { offre, manier, voit } = devantLesVolets(true);
    expect([g().battle!.acted, offre()?.refus, manier(), voit(), g().battle!.acted]).toEqual([false, undefined, true, true, true]);
    const { refus } = offre()!;
    expect(refus).toBeDefined();
    expect([manier(), voit(), g().refus?.raison]).toEqual([false, true, refus]);
  });
});
