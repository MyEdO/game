/**
 * Les Hommes de main (LDB 75 l.11, CRB 101 l.17 ; MyEdO/game#4907, lot B) : un héros placé se lie à un patron de sa
 * compagnie et de son siège, dont le siège le tient ensuite, réattribution comprise ; le lien se refuse hors de ces cas,
 * tombe quand le patron quitte sa place, survit au remplacement sous le même id, et revient de la sauvegarde.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, capterLeJournal, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { emplacementsDuGroupe, refusDAttribuerLeHeros, siegeDe, siegesOfferts } from './sieges';
import { refusDAffecterAuPatron } from './partyFlow';
import { intentAllowedFor, seatSlotsRemaining, siegesRequis } from './netOwnership';
import { chargerLaSave, lireSave, snapshotSave, type SaveGame } from './persistance/save';
import { initialNet } from './etat';
import { t } from '../i18n';

/** Un banc hôte à trois sièges d'un jeu qui tient une réserve, ses deux compagnies : `a`, `b`, `c` engagés au groupe (`a` et `b` au siège 1, `c`
 *  au siège 2), `r` dans la réserve des candidats, au siège 1. */
function table(): Banc {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4, tientUneReserve: true } });
  const { candidats } = deuxCompagnies(banc.getState);
  for (const id of ['a', 'b', 'c']) banc.getState().recruterLeHeros(engage(id));
  banc.getState().recruterLeHeros(engage('r'), candidats);
  banc.setState((s) => ({
    net: { ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' }, slots: [1, 1, 2, 0], rangs: s.net.rangs, ownership: { a: 1, b: 1, c: 2, r: 1 } },
  }));
  return banc;
}

const patronDe = (banc: Banc, id: string) => placeDuHeros(banc.getState(), id)?.heros.patron;

describe('les Hommes de main', () => {
  it('le lien pose le patron ; le siège du patron tient l’Homme de main, à chaque lecteur, et le délier lui rend ce siège', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    const s = banc.getState();
    expect(patronDe(banc, 'b')).toBe('a');
    expect(s.net.ownership).not.toHaveProperty('b');
    expect(siegeDe(s, 'b')).toBe(1);
    expect(emplacementsDuGroupe(s).find((e) => e.heroId === 'b')?.proprietaire).toBe(1);
    expect(siegesOfferts(s).map((o) => o.id)).not.toContain('heros/b');
    expect(refusDAttribuerLeHeros(s.net, s.party, 'b', 2)).toBe(t('coop.assign.hommeDeMain'));

    banc.getState().affecterLeHerosAuSiege('a', 2);
    const apres = banc.getState();
    expect([siegeDe(apres, 'a'), siegeDe(apres, 'b')]).toEqual([2, 2]);
    expect(emplacementsDuGroupe(apres).find((e) => e.heroId === 'b')?.proprietaire).toBe(2);
    expect([seatSlotsRemaining(apres, 1), seatSlotsRemaining(apres, 2)]).toEqual([2, -2]);
    banc.setState((s2) => ecrireActeur(s2, ['a', 'c'], (h) => ({ ...h, dead: true })));
    expect(siegesRequis(banc.getState())).toEqual([0, 2]);

    banc.getState().affecterAuPatron('b', null);
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(2);
  });

  it('un Homme de main dépense au siège de son patron, et son siège d’avant le lien est refusé', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.getState().affecterLeHerosAuSiege('a', 2);
    const s = banc.getState();
    expect(intentAllowedFor(s, 2, 'acheterLaCaracteristique', ['b', 'ws'])).toBe(true);
    expect(intentAllowedFor(s, 1, 'acheterLaCaracteristique', ['b', 'ws'])).toBe(false);
    expect(intentAllowedFor(s, 2, 'affecterAuPatron', ['b', null])).toBe(true);
    expect(intentAllowedFor(s, 1, 'affecterAuPatron', ['b', null])).toBe(false);
  });

  it('le lien se refuse, et le dit : hors des places, soi-même, inchangé, profondeur, autre compagnie, autre siège, héros ou patron mort', () => {
    const banc = table();
    const journal = capterLeJournal(banc);
    banc.getState().affecterAuPatron('b', 'a');
    const refus: [string, string | null, string][] = [
      ['x', 'a', t('pf.hommeDeMain.horsDesPlaces')],
      ['b', 'x', t('pf.hommeDeMain.horsDesPlaces')],
      ['a', 'a', t('pf.hommeDeMain.soiMeme')],
      ['b', 'a', t('pf.hommeDeMain.dejaCePatron')],
      ['a', null, t('pf.hommeDeMain.sansPatron')],
      ['c', 'b', t('pf.hommeDeMain.patronLie')],
      ['a', 'c', t('pf.hommeDeMain.aDesHommesDeMain')],
      ['r', 'a', t('pf.hommeDeMain.autreCompagnie')],
      ['c', 'a', t('pf.hommeDeMain.autreSiege')],
    ];
    const refuser = (cas: [string, string | null, string][]) => {
      for (const [heros, patron, raison] of cas) {
        const avant = banc.getState();
        banc.getState().affecterAuPatron(heros, patron);
        expect(journal[journal.length - 1], `${heros} → ${patron}`).toBe(raison);
        expect([banc.getState().party, banc.getState().compagnies, banc.getState().net]).toEqual([avant.party, avant.compagnies, avant.net]);
      }
    };
    refuser(refus);
    banc.getState().affecterAuPatron('b', null);
    banc.setState((s) => ({ ...ecrireActeur(s, 'c', (h) => ({ ...h, dead: true })), net: { ...s.net, ownership: { ...s.net.ownership, c: 1 } } }));
    refuser([
      ['c', 'a', t('pf.hommeDeMain.mort')],
      ['b', 'c', t('pf.hommeDeMain.patronMort')],
    ]);
  });

  it('un Homme de main mort se délie ; un patron mort garde ses Hommes de main', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.setState((s) => ecrireActeur(s, ['a', 'b'], (h) => ({ ...h, dead: true })));
    expect(patronDe(banc, 'b')).toBe('a');
    banc.getState().affecterAuPatron('b', null);
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(1);
  });

  it('le patron renvoyé laisse son Homme de main sans patron, au siège qu’il tenait', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.getState().affecterLeHerosAuSiege('a', 2);
    banc.setState({ net: { ...banc.getState().net, mySeat: 2 } });
    banc.getState().renvoyerLeHeros('a');
    expect(placeDuHeros(banc.getState(), 'a')).toBeUndefined();
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(2);
  });

  it('remplacer l’Homme de main sous le même id garde son patron ; remplacer le patron sous un autre id le délie, au siège qu’il tenait', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.setState({ net: { ...banc.getState().net, mySeat: 1 } });
    banc.getState().remplacerLeHeros('b', engage('b', 'Nouveau b'));
    expect(patronDe(banc, 'b')).toBe('a');
    expect(banc.getState().net.ownership).not.toHaveProperty('b');
    banc.getState().remplacerLeHeros('a', engage('z'));
    expect(patronDe(banc, 'b')).toBeUndefined();
    expect(banc.getState().net.ownership.b).toBe(1);
  });

  it('le lien ne se pose ni ne se retire en combat', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    banc.setState({ battle: { over: false, combatants: [] } as never });
    for (const [heros, patron] of [['c', 'a'], ['b', null], ['x', 'a']] as const) {
      expect(refusDAffecterAuPatron(banc.getState(), heros, patron), `${heros} → ${patron}`).toBe(t('pf.partyInCombat'));
    }
    banc.getState().affecterAuPatron('b', null);
    expect(patronDe(banc, 'b')).toBe('a');
  });

  it('un héros lié ne change pas de compagnie, Homme de main ou patron', () => {
    const banc = table();
    const journal = capterLeJournal(banc);
    const { compagnies } = banc.getState();
    const [bande, candidats] = compagnies.map((c) => c.id);
    banc.getState().recruterLeHeros(engage('q'), candidats);
    banc.setState((s) => ({ net: { ...s.net, ownership: { ...s.net.ownership, q: 1 } } }));
    banc.getState().affecterAuPatron('q', 'r');
    expect(patronDe(banc, 'q')).toBe('r');
    for (const id of ['q', 'r']) {
      banc.getState().changerDeCompagnie(id, bande);
      expect(journal[journal.length - 1], id).toBe(t('pf.hommeDeMain.lie'));
      expect(placeDuHeros(banc.getState(), id)).toMatchObject({ ou: 'reserve', compagnie: candidats });
    }
  });

  it('la sauvegarde garde le lien, et le siège de l’Homme de main y suit celui du patron', () => {
    const banc = table();
    banc.getState().affecterAuPatron('b', 'a');
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-30T00:00:00Z')), null) as SaveGame;
    const { etat } = chargerLaSave(lue);
    expect(placeDuHeros(etat, 'b')?.heros.patron).toBe('a');
    const assis = { ...etat, net: { ...etat.net, ownership: { a: 2 } } };
    expect(siegeDe(assis, 'b')).toBe(2);
  });
});
