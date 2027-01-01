/**
 * L'ACCÈS RÉSERVÉ D'UN ÉTABLISSEMENT (#4277 B3) : la paire `when` + `refus` de la route (`champsDAcces`), sur
 * l'établissement d'un lieu. Fermé, il reste à l'écran du lieu, chacun de ses gestes refusé par la raison de l'auteur ;
 * le geste direct qui l'ouvre est refusé au noyau, dit. La Condition devenue vraie, il s'ouvre.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import type { WorldMap } from './worldMap';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { lieuEnVue } from './lieuEnVue';
import { refusDuRepos } from './ouvertureDuRepos';
import { refusDeLaBoutique } from './merchantFlow';
import { MINUTES_PER_DAY } from '../engine/clock';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

const MEMBRE = 'membre-du-club';
const REFUS = { motif: 'accesReserve', texte: 'Le portier ne laisse entrer que les membres du club.' };
const PARRAINE = { motif: 'accesReserve', texte: 'Votre parrain attend à la porte de la forge.' };

const worldMap: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: lieuDeTest('bourg'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 4,
    services: [
      { id: etablissementDeTest('club'), kind: { id: 'auberge' }, label: 'Le Club des Gentilshommes', when: { kind: 'flag', expr: MEMBRE }, refus: { texte: REFUS.texte } },
      { id: etablissementDeTest('forge'), kind: { id: 'forgeron' }, label: 'La Forge des Pairs', when: { kind: 'flag', expr: MEMBRE }, refus: { texte: PARRAINE.texte } },
    ],
  }],
};

let banc: Banc;
const g = () => banc.getState();
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = () => g().refus?.raison;
const gestes = () => lieuEnVue(g())?.services.map((s) => [s.id, s.gestes.map((x) => [x.geste.verbe, ...x.geste.args, x.refus])]);

beforeEach(() => {
  resetSceneRegistry();
  banc = ouvrirLeBanc();
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  g().chargerLeProjet({ scenes: [place], entryId: 'place', worldMap, projet: null });
  g().ouvrirLeLieu();
});

describe('un club fermé tant que le groupe n’en est pas membre', () => {
  it('fermé, il reste à l’écran du lieu, chacun de ses gestes refusé par la raison de l’auteur', () => {
    expect(gestes()).toEqual([
      ['club', [['prendreLOffre', 'club', 'dormir', REFUS], ['prendreLOffre', 'club', 'informations', REFUS]]],
      ['forge', [['prendreLOffre', 'forge', 'entrer', PARRAINE]]],
    ]);
  });

  it('fermé, le geste direct qui l’ouvre est refusé au noyau, et le refus est dit', () => {
    g().ouvrirLeRepos('club');
    expect([dernier(), g().pendingRest]).toEqual([REFUS, null]);
    g().prendreLOffre('club', 'informations');
    expect([dernier(), g().pendingCascade]).toEqual([REFUS, null]);
    g().ouvrirLaBoutique('forge');
    expect([dernier(), g().merchant]).toEqual([PARRAINE, null]);
    expect([refusDuRepos(g(), 'club'), refusDeLaBoutique(g(), 'forge')])
      .toEqual([REFUS, PARRAINE]);
  });

  it('la Condition devenue vraie, il s’ouvre : ses gestes se jouent', () => {
    banc.setState({ flags: { [MEMBRE]: true } });
    expect(gestes()).toEqual([
      ['club', [['prendreLOffre', 'club', 'dormir', null], ['prendreLOffre', 'club', 'informations', null]]],
      ['forge', [['prendreLOffre', 'forge', 'entrer', null]]],
    ]);
    g().ouvrirLeRepos('club');
    expect(g().pendingRest?.lieu).toEqual({ nom: 'Le Club des Gentilshommes' });
    g().ouvrirLaBoutique('forge');
    expect(g().merchant?.entityId).toBe('lieu:bourg:forge');
  });
});

describe('qui pue la malédiction, chacun l’évite (VDM 78 l.117)', () => {
  /** L'effet que le premier tir du pistolet maudit laisse à son porteur. */
  const puer = (c: Combatant) => {
    const [tir] = garanti(entreeDe('qualities', 'puanteur-maudite', g().catalogue), 'puanteur-maudite', 'Qualité').effects!;
    const { alors } = tir!.flow as unknown as { alors: { effet: { ops: GameOp[] } } };
    applyOps(c, alors.effet.ops, { catalogue: g().catalogue, auteurId: null, idNeuf: idsDeTest, now: g().gameTime });
  };

  it('la boutique se ferme au groupe qui pue tout entier, s’ouvre à un compagnon sain, et à tous le lendemain', () => {
    banc.setState({ flags: { [MEMBRE]: true } });
    const [sain, ...autres] = g().party;
    autres.forEach(puer);
    expect(refusDeLaBoutique(g(), 'forge')).toBeNull();
    puer(sain!);
    g().ouvrirLaBoutique('forge');
    expect([dernier(), g().merchant]).toEqual([expect.objectContaining({ motif: 'refuseDInteragir', qui: 'La Forge des Pairs' }), null]);
    g().avancerLeTemps(MINUTES_PER_DAY + 1);
    expect(refusDeLaBoutique(g(), 'forge')).toBeNull();
  });
});
