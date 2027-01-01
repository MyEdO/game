/**
 * La succession d'un patron mort (MyEdO/game#5276), sous la règle que le jeu déclare (`successionDuPatron`) : son
 * meilleur Homme de main vivant lui succède à son siège, Inconscient compris, l'ordre départageant, et les autres le
 * suivent. Sans déclaration, le patron mort garde ses Hommes de main (LDB 75 l.11) : `hommes-de-main.hors-store.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { type SaveGame } from './persistance/formeDeLaSave';
import type { EtatDeJeu } from './etat';

const SOCIABILITE: EtatDeJeu['successionDuPatron'] = { characteristic: 'sociabilite' };
const MEMBRES = ['b', 'c', 'd', 'e'];

/** Un banc à la succession `succession` : `a` engagé avec ses Hommes de main `b` à `e`, de Sociabilité 40, 45, 45 et
 *  60 ; `a` au siège 1. */
function bande(succession: EtatDeJeu['successionDuPatron']): Banc {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 5, successionDuPatron: succession } });
  for (const id of ['a', ...MEMBRES]) banc.getState().recruterLeHeros(engage(id));
  for (const id of MEMBRES) banc.getState().affecterAuPatron(id, 'a');
  const sociabilite: Record<string, number> = { a: 30, b: 40, c: 45, d: 45, e: 60 };
  banc.setState((s) => ({
    ...ecrireActeur(s, Object.keys(sociabilite), (h) => ({ ...h, characteristics: { ...h.characteristics, sociabilite: sociabilite[h.id] } })),
    net: { ...s.net, ownership: { ...s.net.ownership, a: 1 } },
  }));
  return banc;
}

/** Tue en place les héros `ids`, puis écrit le groupe sous une nouvelle référence, comme `touchActors`. */
function tuerEnPlace(banc: Banc, ids: readonly string[]): void {
  for (const id of ids) placeDuHeros(banc.getState(), id)!.heros.dead = true;
  banc.setState((s) => ({ party: [...s.party] }));
}

const patrons = (s: Pick<EtatDeJeu, 'party' | 'compagnies' | 'detenus'>) => MEMBRES.map((id) => placeDuHeros(s, id)?.heros.patron);

describe('la succession d’un patron mort', () => {
  it('sous la déclaration, le meilleur Homme de main vivant succède, Inconscient compris, l’ordre départageant, à son siège ; une mort écrite en place suffit', () => {
    const banc = bande(SOCIABILITE);
    banc.setState((s) => ecrireActeur(s, 'c', (h) => ({ ...h, conditions: [...(h.conditions ?? []), { id: 'inconscient', value: 1 }] })));
    tuerEnPlace(banc, ['e', 'a']);
    const s = banc.getState();
    expect(patrons(s)).toEqual(['c', undefined, 'c', 'c']);
    expect(s.net.ownership.c).toBe(1);
  });

  it('le successeur à gages prend la tête : son contrat finit, celui des autres reste', () => {
    const banc = bande(SOCIABILITE);
    banc.setState((s) => ecrireActeur(s, MEMBRES, (h) => ({ ...h, gages: { payeeJusqua: 0 } })));
    tuerEnPlace(banc, ['a']);
    expect(MEMBRES.map((id) => placeDuHeros(banc.getState(), id)?.heros.gages)).toEqual([{ payeeJusqua: 0 }, { payeeJusqua: 0 }, { payeeJusqua: 0 }, undefined]);
  });

  it('le dernier employeur renvoyé vivant, le doyen prend la tête, son contrat fini ; tant qu’il en reste un, personne', () => {
    const banc = bande(null);
    banc.setState((s) => ({ ...ecrireActeur(s, ['b', 'c', 'd'], (h) => ({ ...h, gages: { payeeJusqua: 0 } })), net: { ...s.net, ownership: {} } }));
    const aGages = () => MEMBRES.map((id) => placeDuHeros(banc.getState(), id)?.heros.gages !== undefined);
    banc.getState().renvoyerLeHeros('a');
    expect(aGages()).toEqual([true, true, true, false]);
    banc.getState().renvoyerLeHeros('e');
    expect(aGages()).toEqual([false, true, true, false]);
  });

  it('sans Homme de main vivant, personne ne succède', () => {
    const banc = bande(SOCIABILITE);
    tuerEnPlace(banc, [...MEMBRES, 'a']);
    expect(patrons(banc.getState())).toEqual(['a', 'a', 'a', 'a']);
  });

  it.each([['bestial'], ['fabrique'], ['stupide'], ['dresse-dompte']])('un Homme de main au Trait %s, que rien n’entend commander, ne succède pas, fût-il le meilleur (LDB 85 l.59, l.142, l.335 ; LDB 09 l.533)', (trait) => {
    const banc = bande(SOCIABILITE);
    banc.setState((s) => ecrireActeur(s, 'e', (h) => ({ ...h, traits: [...(h.traits ?? []), { id: trait }] })));
    tuerEnPlace(banc, ['a']);
    expect(patrons(banc.getState())).toEqual(['c', undefined, 'c', 'c']);
    tuerEnPlace(banc, ['b', 'c', 'd']);
    expect(patrons(banc.getState()), 'lui seul vivant, la bande reste sans chef').toEqual(['c', undefined, 'c', 'c']);
  });

  it('deux patrons morts, un Homme de main mort et un patron parti dans la même écriture : chaque bande se règle, au siège de son mort, et l’état reste stable', () => {
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 10, successionDuPatron: SOCIABILITE } });
    for (const id of ['a', 'b', 'c', 'f', 'g', 'h', 'i', 'j']) banc.getState().recruterLeHeros(engage(id));
    for (const [h, p] of [['b', 'a'], ['c', 'a'], ['g', 'f'], ['h', 'f'], ['i', 'j']] as const) banc.getState().affecterAuPatron(h, p);
    const sociabilite: Record<string, number> = { b: 40, c: 50, g: 55, h: 30 };
    banc.setState((s) => ({
      ...ecrireActeur(s, Object.keys(sociabilite), (x) => ({ ...x, characteristics: { ...x.characteristics, sociabilite: sociabilite[x.id] } })),
      net: { ...s.net, ownership: { ...s.net.ownership, a: 1, f: 2, j: 3 } },
    }));
    for (const id of ['a', 'f', 'b']) placeDuHeros(banc.getState(), id)!.heros.dead = true;
    banc.setState((s) => ({ party: s.party.filter((x) => x.id !== 'j') }));
    const s = banc.getState();
    const lus = Object.fromEntries(s.party.map((x) => [x.id, x.patron]));
    expect(lus).toEqual({ a: undefined, b: 'c', c: undefined, f: undefined, g: undefined, h: 'g', i: undefined });
    expect(s.net.ownership).toMatchObject({ c: 1, g: 2, i: 3 });
    banc.setState((t) => ({ party: [...t.party] }));
    expect(banc.getState().party).toEqual(s.party);
    expect(banc.getState().net).toBe(s.net);
  });

  it('la sauvegarde garde la succession', () => {
    const banc = bande(SOCIABILITE);
    tuerEnPlace(banc, ['a']);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-30T00:00:00Z')), null) as SaveGame;
    expect(patrons(chargerLaSave(lue).etat)).toEqual(['e', 'e', 'e', undefined]);
  });
});
