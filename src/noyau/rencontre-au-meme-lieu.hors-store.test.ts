/**
 * UNE RENCONTRE ENTRE DEUX COMPAGNIES AU MÊME LIEU (MyEdO/game#5474, L3e) : la compagnie adverse d'une rencontre à
 * `adversaire` se tient au même `position.lieu` que la compagnie du groupe, l'établissement ignoré, deux compagnies hors
 * de la carte se tenant ensemble, et jamais pendant que le groupe est en route (`refusDeLancerLeCombat`, `refusAutreLieu`,
 * `refusEnRoute`). La rencontre ne déplace personne, et la sauvegarde rechargée garde compagnies et positions.
 *
 * Carte, scènes et héros DÉCLARÉS par la suite ; compagnies créées, jouées et déplacées par les gestes du jeu.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import { buildScene } from './mapSpec';
import { runFlow } from './effets/effets';
import { entrerDansLaSceneConstruite } from './lancementDeScenario';
import { surfaceTientLaMain } from './modalArbiter';
import { fenetreDuJeu } from './combatAuto';
import { compagnieParId } from './compagnies';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import type { WorldMap } from './worldMap';
import type { RefDeLieuEcrite } from '../data/schemas/grammaire/lieu';
import type { IdDeCompagnie } from './designations';
import type { AdversaireDuCombat } from './compagnies';
import type { Jeu } from './etat';
import { t } from '../i18n';
import { humanizeRefus } from './codex/refus';
import { dataLabel } from '../data/schemas/dataLabel';
import { emptyScene } from './monde/sceneNeuve';

const L = [lieuDeTest('l1'), lieuDeTest('l2'), lieuDeTest('l3'), lieuDeTest('l4'), lieuDeTest('l5')] as const;
const [L1, L2, L3, L4, L5] = L;
const AUBERGE = etablissementDeTest('auberge');

const carte = (): WorldMap => ({
  id: 'carte', label: 'Carte',
  places: L.map((id, i) => ({
    id, label: `Lieu ${i + 1}`, pos: { x: 10 * i, y: 0 }, scene: { id: `s${i + 1}` },
    ...(id === L4 ? { services: [{ id: AUBERGE, kind: { id: 'auberge' }, label: 'L’auberge' }] } : {}),
  })),
  routes: [{ id: 'r12', a: { id: L1 }, b: { id: L2 }, km: 30, modes: ['pied'], perilDie: 0, provenances: { perilDie: { maison: 'Seuil du banc de rencontre.' } } }],
});

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 6, 6);
  s.id = id;
  s.label = id;
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
}

/** L'arène dont la rencontre `duel`, bornée à un round, ancre son adversaire au point d'entrée `adverse`. */
function arene(): Scene {
  const s = buildScene({ id: 'arene', label: 'Arène', size: [12, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [9, 2] }, encounters: [{ id: 'duel' }] });
  return { ...s, encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' }, victoryCondition: { type: 'surviveRounds', rounds: 1 } })) };
}

let banc: Banc;
const g = () => banc.getState();

/** Joue l'op `deplacerCompagnie` vers `vers` par l'exécuteur unique, aucune surface ne tenant la main. */
function deplacer(vers: RefDeLieuEcrite | null): void {
  expect(surfaceTientLaMain(g()), 'une surface tient la main').toBe(false);
  runFlow(g, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'deplacerCompagnie', vers }] } });
}

/** Crée la compagnie `label` au lieu où se tient le groupe ; rend son id. */
function creer(label: string): IdDeCompagnie {
  g().creerLaCompagnie(label);
  return g().compagnies[g().compagnies.length - 1].id;
}

/** Joue la compagnie `id` depuis l'écran du lieu, puis « Explorer ». */
function jouer(id: IdDeCompagnie): void {
  g().ouvrirLeLieu();
  g().fenetreChoisir('ecranDuLieu', 'jouer', id);
  g().fenetreFermer('ecranDuLieu');
}

/** Entre dans l'arène pour la rencontre `duel` contre `adversaire`, par la porte de `Partie.entrer`. */
const entrer = (adversaire: AdversaireDuCombat) => entrerDansLaSceneConstruite(g, banc.setState, { scene: arene(), combat: { rencontre: 'duel', camps: { adverses: [[adversaire]] } } });

const positions = (s: Jeu) => [s.compagnieDuGroupe, ...s.compagnies.map((c) => [c.id, c.position])];

/** Ce que la sauvegarde garde des compagnies. */
const projection = (s: Jeu) => [
  s.compagnieDuGroupe, s.party.map((h) => h.id),
  s.compagnies.map((c) => [c.id, c.label, c.position, c.reserve.map((m) => [m.heros.id, m.lieu])]),
];

beforeEach(() => {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ cadence: 'auto', desFixes: false });
  g().chargerLeProjet({ scenes: L.map((_, i) => scene(`s${i + 1}`)), entryId: 's1', worldMap: carte(), projet: null });
});

describe('#5474 — une rencontre entre deux compagnies au même lieu', () => {
  it('trois compagnies à des lieux différents : refusée entre deux lieux, jouée au même lieu (l’établissement ignoré) sans déplacer personne, gardée par la sauvegarde', () => {
    const A = g().compagnieDuGroupe;
    g().recruterLeHeros(engage('a1'));
    const B = creer('Bande B');
    g().recruterLeHeros(engage('b1'), B);
    const C = creer('Bande C');
    g().recruterLeHeros(engage('c1'), C);
    deplacer({ lieu: { id: L2 } });
    jouer(B);
    deplacer({ lieu: { id: L3 } });
    deplacer({ lieu: { id: L4 } });
    jouer(C);
    deplacer({ lieu: { id: L4 }, etablissement: { id: AUBERGE } });
    const attendues = [C, [A, { lieu: L2 }], [B, { lieu: L4 }], [C, { lieu: L4, etablissement: AUBERGE }]];
    expect(positions(g())).toEqual(attendues);
    g().engagerLeHeros('c1');
    expect(g().party.map((h) => h.id)).toEqual(['c1']);

    const avant = g();
    expect(() => entrer({ compagnie: A, membres: ['a1'] })).toThrow(humanizeRefus({ motif: 'compagnieAilleurs', qui: dataLabel(compagnieParId(avant, A)!.label) }));
    expect(g()).toBe(avant);

    entrer({ compagnie: B, membres: ['b1'] });
    const combattants = g().battle!.combatants;
    expect([combattants.find((c) => c.id === 'b1')?.camp, combattants.find((c) => c.id === 'c1')?.camp]).toEqual(['ennemis', 'groupe']);
    expect(fenetreDuJeu(g())?.cle).toBe('debutDuRound');
    g().fenetreValider('debutDuRound');
    banc.jusquA((s) => !!s.battle?.over, 500);
    expect(g().battle?.over, 'la rencontre n’a pas atteint son issue').toBeTruthy();
    expect(fenetreDuJeu(g())?.cle).toBe('victoire');
    g().fenetreFermer('victoire');
    banc.jusquA((s) => s.battle === null, 50);
    expect([g().battle, g().party.map((h) => h.id)]).toEqual([null, ['c1']]);
    expect(compagnieParId(g(), B)?.reserve.map((m) => [m.heros.id, m.heros.camp])).toEqual([['b1', 'groupe']]);
    expect(positions(g())).toEqual(attendues);

    const P0 = projection(g());
    const texte = sauverLeBanc(banc);
    deplacer({ lieu: { id: L5 } });
    expect(projection(g())).not.toEqual(P0);
    chargerSurLeBanc(banc, texte);
    expect(projection(g())).toEqual(P0);
  });

  it('une compagnie hors de la carte ne rencontre pas le groupe à un lieu, et le groupe en route ne rencontre personne', () => {
    deplacer(null);
    const D = creer('Errants');
    expect(compagnieParId(g(), D)?.position).toBeNull();
    g().recruterLeHeros(engage('d1'), D);
    g().recruterLeHeros(engage('a1'));
    deplacer({ lieu: { id: L1 } });
    expect(() => entrer({ compagnie: D, membres: ['d1'] })).toThrow(humanizeRefus({ motif: 'compagnieAilleurs', qui: dataLabel(compagnieParId(g(), D)!.label) }));

    g().partirEnVoyage('r12', 'pied', { cadence: 'jourParJour' });
    expect(g().travelPlan).not.toBeNull();
    const avant = g();
    expect(() => entrer({ compagnie: D, membres: ['d1'] })).toThrow(t('refus.enRoute'));
    expect(g()).toBe(avant);
  });
});
