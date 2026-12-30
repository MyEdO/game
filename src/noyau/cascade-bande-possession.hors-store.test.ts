/**
 * GARDE DE PALIER (#1262 V2 L4) — « une étape à RANGÉES DÉCLARE sa possession ».
 *
 * Toutes les fabriques passent par `bandStep`, qui la POSE (plusieurs porteurs → `groupOwner`, un seul
 * → SON `actorId`). La garde ferme la FORME à la frontière : une bande sans possession rendrait la
 * fenêtre au siège du monde (`modalArbiter` → `undefined`), et le siège du porteur ne verrait jamais sa
 * rangée. Elle lit l'ÉTAPE, jamais un call-site (leçon #1271 : pas de regex de site).
 *
 * Aucune garde jumelle « `options` ET `groupOwner` » (#1262 V4 M2) : les DEUX seuls poseurs de
 * `groupOwner` sont des mints qui n'exposent AUCUN champ `options` (`bandes.bandStep`, qui le dérive
 * du nombre de porteurs, et `etapesSansTest.incantationStep`, qui le déclare) ; l'unique producteur d'étape à
 * `options` est `rollSeam.choiceStep`, dont la déclaration refuse `groupOwner` AU TYPE. La combinaison
 * est inexprimable. Le murage au type est mesuré par `built-brand-lint.test.ts` (`SONDE_CHOIX`).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { startCascade } from './cascade';
import type { CascadeStep } from './pendings/cascade';
import { cleDeFixture } from './noyau.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { TESTE_DE_TEST } from './cascade.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('#1262 V2 L4 — une bande DÉCLARE sa possession', () => {
  beforeEach(() => {
    banc.setState({ pendingCascade: null, suspendedCascades: [] } as never);
  });

  const NUE = { kind: cleDeFixture('sonde-bande'), label: fixtureText('Bande'), aggregate: 'none' } as const;
  const bande = (over: Partial<Pick<CascadeStep, 'id' | 'actorId' | 'groupOwner' | 'participants'>>): CascadeStep => ({ id: 'b', ...NUE, ...over });
  const rangee = (id: string) => ({ difficulty: 'intermediaire' as const, teste: TESTE_DE_TEST, id, interactive: true, label: 'Résistance', base: 40, target: 40, result: null });
  const ouvrir = (st: CascadeStep) => () => startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [st] });

  it('DEUX porteurs sans `groupOwner` → REFUSÉE (la fenêtre échoirait au siège du monde)', () => {
    expect(ouvrir(bande({ participants: [rangee('h1'), rangee('h2')] }))).toThrow(/possession/);
  });

  it('UN porteur sans `actorId` ni `groupOwner` → REFUSÉE (son siège ne verrait pas sa rangée)', () => {
    expect(ouvrir(bande({ participants: [rangee('h1')] }))).toThrow(/possession/);
  });

  it('les deux formes POSÉES passent : `groupOwner` à plusieurs, `actorId` à un seul', () => {
    expect(ouvrir(bande({ id: 'multi', groupOwner: true, participants: [rangee('h1'), rangee('h2')] }))).not.toThrow();
    banc.setState({ pendingCascade: null, suspendedCascades: [] } as never);
    expect(ouvrir(bande({ id: 'solo', actorId: 'h1', participants: [rangee('h1')] }))).not.toThrow();
  });

  it('une étape SANS rangées n’est pas concernée (mono, choix, affichage)', () => {
    expect(ouvrir({ ...NUE, id: 'mono', actorId: 'h1', rollLabel: 'Résistance', difficulty: 'intermediaire', teste: TESTE_DE_TEST, target: 40 })).not.toThrow();
    banc.setState({ pendingCascade: null, suspendedCascades: [] } as never);
    expect(ouvrir(bande({ id: 'affichage' }))).not.toThrow();
  });
});
