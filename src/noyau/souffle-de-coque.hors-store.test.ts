/**
 * L'Explosion qui touche le pont d'un aéronef : qui s'y tient l'esquive, à la Difficulté de son Indice, ou la subit.
 * EER 014 l.85-93 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant, Weapon } from '../engine/types';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { buildScene } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

const SOUFFLE = 'souffleDeCoque';
/** Le d100 du tir, lu à l'envers : 51 sur le pont, 71 de face sur le ballon. EER 014 l.53-58 */
const [AU_PONT, AU_BALLON] = [15, 17];
const BE_D_UN_CORPS = 3;

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const pertes = (...ids: string[]) => ids.map((id) => lu(id).wounds.max - lu(id).wounds.current);

const HUMAIN = { type: 'statblock' as const, label: 'Aérostier', char: { B: 200, initiative: 30, endurance: 30, force: 30, agilite: 40, 'capacite-de-tir': 40, 'capacite-de-combat': 40 } };
const corps = (id: string, x: number, y: number, plus: object = {}): SceneEntity => ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...plus }) as SceneEntity;

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const porte = () => g().pendingCascade?.participants.find((e) => e.kind === 'infraction');
/** Ce que la porte d'infraction a averti le héros, quand `bombarder` y répond. */
let avertie: string[] | undefined;

/** Le héros, de face, tire une bombe d'Indice `indice` sur le ballon posé, son d100 à `jet` ; `p` et `r` au pont, `q` de
 *  l'équipage sans station, `s` au sol à côté. Rend les Blessures que la touche ôte à l'un d'eux. */
function bombarder(indice: number, jet: number, avant = () => {}, reponse?: 'persister'): number {
  const pont = { station: { id: 'pont' } };
  const entites = [
    { id: 'ballon', kind: 'personnage', vehicule: { id: 'ballon-de-guerre' }, label: 'Ballon', pos: { x: 5, y: 5 }, facing: 'E', equipage: personnagesDeScene('p', 'q', 'r') } as SceneEntity,
    corps('p', 5, 5, pont), corps('r', 5, 5, pont), corps('q', 5, 7), corps('s', 7, 7),
  ];
  banc.setState({ party: [heroDuDuel()] });
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [60, 16], terrain: 'herbe', heroStart: { x: 14, y: 5 }, entities: entites,
    encounters: [{ id: 'e', members: entites.map((e) => ({ entityId: { id: e.id } })) }],
  } as never, cat()));
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
  mettreLeMJ(banc);
  const h = lu(g().party[0].id);
  h.pos = { x: 14, y: 5 };
  h.weapons = [{ ...MELEE, uid: 'bombe', type: 'distance', range: 60, damage: { plusBF: false, flat: 4 }, qualities: [{ id: 'a-explosion', value: indice }] } as unknown as Weapon];
  avant();
  donnerUnTourNeuf(banc, h.id, { movedPreAction: false });
  cliquerSurLeCombattant(banc.getState, 'ballon', { confirm: true });
  if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', 'ballon');
  if (reponse) {
    avertie = porte()?.meta?.consentements;
    avanceEtapeCascade(banc.getState, undefined, () => reponse);
    banc.avancer(1);
  }
  lancerLAttaque(g());
  g().jetImposerLeResultat('cascade', jet, idDeLAttaque(g()));
  const { damage } = attaqueEnCours(g())!.result!;
  g().jetValider('cascade');
  return damage! - BE_D_UN_CORPS;
}

/** Joue la suite, le d100 de chacun à 96 pour `rates`, à 1 pour les autres. */
const jouer = (...rates: string[]) => draineCascade(banc.getState, 60, (_, rangee) => (rangee ? (rates.includes(rangee.id) ? 96 : 1) : undefined));

describe('l’Explosion qui touche le pont (EER 014 l.85-93)', () => {
  it.each([[1, 'accessible', 60], [2, 'accessible', 60], [3, 'intermediaire', 40], [4, 'intermediaire', 40], [5, 'complexe', 30], [9, 'complexe', 30]])(
    'Indice %i : une fenêtre d’Esquive %s pour qui s’y tient ; réussi, indemne ; raté, la touche', (indice, difficulte, cible) => {
      const auCorps = bombarder(indice, AU_PONT);
      const bande = avanceJusquAuGenre(banc.getState, SOUFFLE);
      expect(bande.participants?.map((r) => [r.id, r.difficulty, r.target, r.teste?.skill?.id])).toEqual(['p', 'r'].map((id) => [id, difficulte, cible, 'esquive']));
      expect(pertes('p', 'r'), 'rien avant les Tests').toEqual([0, 0]);
      jouer('r');
      expect(pertes('ballon')[0]).toBeGreaterThan(0);
      expect(pertes('p', 'r', 'q', 's')).toEqual([0, auCorps, 0, 0]);
    });

  it('la touche survit à une sauvegarde prise sur la fenêtre', () => {
    const auCorps = bombarder(3, AU_PONT);
    avanceJusquAuGenre(banc.getState, SOUFFLE);
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    banc = relu;
    jouer('p');
    expect(pertes('p', 'r')).toEqual([auCorps, 0]);
  });

  it('un Inconscient au pont la subit sans Test', () => {
    const auCorps = bombarder(3, AU_PONT, () => { poserLEtat(lu('r'), 'inconscient', 1, cat(), { auteur: null }); });
    expect(avanceJusquAuGenre(banc.getState, SOUFFLE).participants?.map((r) => r.id)).toEqual(['p']);
    jouer();
    expect(pertes('p', 'r')).toEqual([0, auCorps]);
  });

  it('un coup dans le ballon ne prend personne dans son souffle', () => {
    bombarder(5, AU_BALLON);
    expect(jouer()).not.toContain(SOUFFLE);
    expect(pertes('ballon')[0]).toBeGreaterThan(0);
    expect(pertes('p', 'r', 'q', 's')).toEqual([0, 0, 0, 0]);
  });
});

describe('le prêtre dont la grenade prendrait un membre de l’équipage (LDB 40 l.25-31 ; EER 014 l.85-93)', () => {
  const heros = () => lu(g().party[0].id);
  /** `r`, au pont, un Nain ; le tireur, prêtre de `dieu` ou d'aucun. */
  const nainAuPont = (dieu?: string) => () => {
    lu('r').groups = ['nain'];
    heros().talents = (dieu ? [{ talentId: 'beni', spec: dieu, times: 1 }] : []) as Combatant['talents'];
  };

  it.each([[AU_PONT, 2], [AU_BALLON, 0]])('averti que son dieu protège qui s’y tient, il persiste : au d100 %i, %i Péchés', (jet, peche) => {
    bombarder(3, jet, nainAuPont('sigmar'), 'persister');
    jouer('p', 'r');
    expect([avertie, heros().sinPoints ?? 0]).toEqual([['gods/sigmar/nain@r'], peche]);
  });

  it('le même tir d’un incroyant garde ses issues, sans porte', () => {
    const auCorps = bombarder(3, AU_PONT, nainAuPont());
    expect(porte()).toBeUndefined();
    jouer('r');
    expect([pertes('p', 'r', 'q', 's'), heros().sinPoints ?? 0]).toEqual([[0, auCorps, 0, 0], 0]);
  });
});
