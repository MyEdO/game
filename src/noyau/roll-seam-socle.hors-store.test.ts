/**
 * SOCLE DE SURFACE (#1262 V0) — les constructeurs partagés de `rollSeam` : `surfaceRow` (rangée
 * surfacée vs témoin NÉ roulé), `bandStep` (la bande pose SA possession, et sa fenêtre atteint le
 * siège de son porteur), `bandStepId` (dédoublement d'id).
 */
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { campSansSiege, testeurDOffice } from './jetDeGroupe';
import { surfaceRow, surfaceOf } from './surfaceDesJets';
import { bandStep, bandStepId } from './bandes';
import { startCascade } from './cascade';
import { modalOwnerOf } from './modalArbiter';
import { ownsLocal } from './netOwnership';
import { seatOwns } from './sieges';
import type { BatchParticipant } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import { cleDeFixture } from './noyau.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const CATALOGUE = catalogueDeTest(livreDe(catalogueDuBanc()));
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUE }); });

const hero = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({
    id, label: `Héros ${id}`, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    skills: [], conditions: [], talents: [], fortune: 2, resilience: 3,
    ...over,
  });

const rang = (id: string): BatchParticipant =>
  ({ id, label: 'Résistance', difficulty: 'intermediaire', base: 40, target: 40, result: null, interactive: true, teste: { skill: { id: 'resistance' } } }) as unknown as BatchParticipant;

describe('#1262 — surfaceRow : rangée SURFACÉE ou TÉMOIN né roulé', () => {
  beforeEach(() => {
    banc.setState({ battle: null, party: [], pendingCascade: null } as never);
    banc.setState({ net: { ...banc.getState().net, mode: 'local', mySeat: 0, ownership: {} } } as never);
  });

  it('porteur tenu par un siège → rangée SURFACÉE : interactive, sans résultat', () => {
    const h = hero('H1');
    banc.setState({ party: [h] } as never);
    expect(surfaceOf(banc.getState, h.id)).toBe(true);
    const r = surfaceRow(banc.getState, h.id, rang('H1'));
    expect(r.interactive).toBe(true);
    expect(r.result).toBeNull();
  });

  it('porteur qu’AUCUN siège ne tient (héros conduit par l’IA) → TÉMOIN né roulé : result posé à la construction', () => {
    const h = hero('H2', { aiControlled: true } as Partial<Combatant>);
    banc.setState({ party: [h] } as never);
    expect(surfaceOf(banc.getState, h.id)).toBe(false);
    const r = surfaceRow(banc.getState, h.id, rang('H2'));
    expect(r.interactive).toBe(false);
    expect(r.result, 'un témoin sans résultat suspendrait sa bande').toBeTruthy();
    expect(typeof r.result!.roll).toBe('number');
  });

  it('acteur ABSENT (côté monde) → témoin né roulé (aucun pilote possible)', () => {
    const r = surfaceRow(banc.getState, undefined, rang('W'));
    expect(r.interactive).toBe(false);
    expect(r.result).toBeTruthy();
  });

  it('rangée VENUE d’une sauvegarde (résultat déjà posé) : aucun second dé, dans les deux régimes', () => {
    const h = hero('H3');
    banc.setState({ party: [h] } as never);
    const deja = { ...rang('H3'), result: { roll: 42, target: 40, sl: 0, success: false } } as BatchParticipant;
    expect(surfaceRow(banc.getState, h.id, deja).result).toEqual(deja.result);
    expect(surfaceRow(banc.getState, undefined, deja).result).toEqual(deja.result);
  });
});

describe('#1262 — bandStep : la bande pose SA possession', () => {
  it('plus d’UN porteur → `groupOwner` posé par le constructeur (l’appelant ne le décide plus)', () => {
    const b = bandStep({ stake: { authored: 'Le Test.' }, id: 'manche-1', kind: 'mouvementDePoursuite', label: fixtureText('Manche 1')}, [rang('H1'), rang('H2')]);
    expect(b!.groupOwner).toBe(true);
    expect(b!.aggregate).toBe('none');
    expect(b!.participants).toHaveLength(2);
  });

  it('un SEUL porteur → pas de `groupOwner`, mais l’étape NOMME son porteur (jamais une étape sans owner)', () => {
    const b = bandStep({ stake: { authored: 'Le Test.' }, id: 'b', kind: cleDeFixture('k'), label: fixtureText('L')}, [rang('H1')])!;
    expect(b.groupOwner).toBeUndefined();
    expect(b.actorId, 'la bande mono NOMME son porteur — c’est ce qui donne à l’arbitre un owner à router (sans `actorId` : fenêtre hôte seul)').toBe('H1');
  });

  it('zéro rangée → aucune fenêtre à ouvrir', () => {
    expect(bandStep({ stake: { authored: 'Le Test.' }, id: 'b', kind: cleDeFixture('k'), label: fixtureText('L')}, [])).toBeUndefined();
  });

  it('`options` n’est PAS un champ que la bande peut porter (invariant #1262 tenu à la construction)', () => {
    const b = bandStep({ stake: { authored: 'Le Test.' }, id: 'b', kind: cleDeFixture('k'), label: fixtureText('L')}, [rang('H1'), rang('H2')])!;
    expect(b.options).toBeUndefined();
  });
});

describe('#1262 — bandStepId : dédoublement d’id (deux jets de MÊME clé pour le MÊME porteur)', () => {
  it('clé libre → rendue telle quelle ; clé déjà prise PAR CE porteur → `#2`, `#3`…', () => {
    const bandes = new Map<string, { rows: BatchParticipant[] }>();
    expect(bandStepId(bandes, 'k', 'H1')).toBe('k');
    bandes.set('k', { rows: [rang('H1')] });
    expect(bandStepId(bandes, 'k', 'H1')).toBe('k#2');
    bandes.set('k#2', { rows: [rang('H1')] });
    expect(bandStepId(bandes, 'k', 'H1')).toBe('k#3');
  });

  it('clé prise par un AUTRE porteur → même clé (les deux rangées cohabitent dans la bande)', () => {
    const bandes = new Map<string, { rows: BatchParticipant[] }>([['k', { rows: [rang('H1')] }]]);
    expect(bandStepId(bandes, 'k', 'H2')).toBe('k');
  });
});

describe('#1262 — une bande est TOUJOURS visible chez le siège de son porteur', () => {
  beforeEach(() => {
    banc.setState({ battle: null, party: [], pendingCascade: null, suspendedCascades: [] } as never);
  });

  /** HÔTE au siège 0 ; l'unique porteur `H1` appartient au siège 1 (invité). */
  function ouvreBandeChezLHote(rows: BatchParticipant[]): void {
    banc.setState({ party: [hero('H1'), hero('H2')] } as never);
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, ownership: { H1: 1, H2: 1 } } } as never);
    const b = bandStep({ stake: { authored: 'Le Test.' }, id: 'bande', kind: cleDeFixture('nightTest'), label: fixtureText('Bande')}, rows)!;
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [b] });
  }

  it('bande MONO : l’étape désigne son porteur — la fenêtre va au siège qui le possède, pas à l’hôte', () => {
    ouvreBandeChezLHote([rang('H1')]);
    expect(modalOwnerOf(banc.getState()), 'owner = le porteur : la fenêtre part au siège qui le tient, jamais à l’hôte').toBe('H1');
    expect(ownsLocal(banc.getState(), 'H1'), 'chez l’hôte, la fenêtre n’est pas à lui').toBe(false);
    expect(seatOwns(banc.getState(), 1, 'H1'), 'elle est au siège 1, qui possède le porteur').toBe(true);
  });

  it('bande MULTI : owner de GROUPE (chaque siège voit la fenêtre où se tient SA rangée)', () => {
    ouvreBandeChezLHote([rang('H1'), rang('H2')]);
    expect(modalOwnerOf(banc.getState())).toBe('*');
  });
});

describe('testeurDOffice ne désigne que dans un camp qu’aucun humain ne tient (#6651)', () => {
  const RESISTANCE = { skill: { id: 'resistance' } };

  it('le membre qu’un siège tient est hors du camp, quelle que soit sa valeur', () => {
    const [joue, conduit] = [hero('H1', { characteristics: { ...hero('H1').characteristics, endurance: 90 } }), hero('H2')];
    banc.setState({ battle: null, party: [joue], pendingCascade: null } as never);
    expect(testeurDOffice({ membres: campSansSiege(banc.getState(), [joue, conduit]) }, RESISTANCE)?.id).toBe('H2');
    expect(testeurDOffice({ membres: campSansSiege(banc.getState(), [joue]) }, RESISTANCE)).toBeUndefined();
  });

  it('un groupe que `campSansSiege` n’a pas trié ne compile pas', () => {
    const membres = [hero('H1')];
    // @ts-expect-error -- #6651 : le camp se trie par `campSansSiege`
    expect(testeurDOffice({ membres }, RESISTANCE)?.id).toBe('H1');
  });
});
