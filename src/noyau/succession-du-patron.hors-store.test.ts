/**
 * La succession d'un patron mort (MyEdO/game#5276), sous la règle que le jeu déclare (`successionDuPatron`) : son
 * meilleur Homme de main vivant lui succède à son siège, Inconscient compris, l'ordre départageant, et les autres le
 * suivent ; sans déclaration, le patron mort garde ses Hommes de main (LDB 75 l.11).
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, capterLeJournal, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { chargerLaSave, lireSave, snapshotSave, type SaveGame } from './persistance/save';
import type { EtatDeJeu } from './etat';
import { t } from '../i18n';

const COMMANDEMENT: EtatDeJeu['successionDuPatron'] = { skill: { id: 'commandement' } };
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

const patrons = (s: Pick<EtatDeJeu, 'party' | 'compagnies'>) => MEMBRES.map((id) => placeDuHeros(s, id)?.heros.patron);

describe('la succession d’un patron mort', () => {
  it('sans déclaration, le patron mort garde ses Hommes de main, et un patron mort ne se prend pas', () => {
    const banc = bande(null);
    const journal = capterLeJournal(banc);
    tuerEnPlace(banc, ['a']);
    expect(patrons(banc.getState())).toEqual(['a', 'a', 'a', 'a']);
    banc.getState().affecterAuPatron('b', null);
    banc.getState().affecterAuPatron('b', 'a');
    expect(journal[journal.length - 1]).toBe(t('pf.hommeDeMain.patronMort'));
  });

  it('sous la déclaration, le meilleur Homme de main vivant succède, Inconscient compris, l’ordre départageant, à son siège ; une mort écrite en place suffit', () => {
    const banc = bande(COMMANDEMENT);
    banc.setState((s) => ecrireActeur(s, 'c', (h) => ({ ...h, conditions: [...(h.conditions ?? []), { id: 'inconscient', value: 1 }] })));
    tuerEnPlace(banc, ['e', 'a']);
    const s = banc.getState();
    expect(patrons(s)).toEqual(['c', undefined, 'c', 'c']);
    expect(s.net.ownership.c).toBe(1);
  });

  it('sans Homme de main vivant, personne ne succède', () => {
    const banc = bande(COMMANDEMENT);
    tuerEnPlace(banc, [...MEMBRES, 'a']);
    expect(patrons(banc.getState())).toEqual(['a', 'a', 'a', 'a']);
  });

  it('la sauvegarde garde la succession', () => {
    const banc = bande(COMMANDEMENT);
    tuerEnPlace(banc, ['a']);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-30T00:00:00Z')), null) as SaveGame;
    expect(patrons(chargerLaSave(lue).etat)).toEqual(['e', 'e', 'e', undefined]);
  });
});
