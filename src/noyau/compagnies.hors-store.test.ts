/**
 * Les compagnies (MyEdO/game#5251) : un héros a une seule place, le groupe engagé ou la réserve d'une compagnie ; la
 * création, l'engagement, la mise en réserve et le renvoi le déplacent sans le copier, et la sauvegarde les garde.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { effectifDeLaCompagnie, placeDuHeros } from './compagnies';
import { chargerLaSave, lireSave, snapshotSave, type SaveGame } from './persistance/save';
import { t } from '../i18n';
import { bourseDeLaCompagnie, totalDesBourses } from './bourseFlow';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';

/** Le texte de la dernière ligne du journal. */
const dernier = (journal: readonly { texte: string }[]) => journal[journal.length - 1]?.texte;
const ids = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`);

/** Un banc à `taille` héros engagés, ses deux compagnies créées : la première tient le groupe. */
function deuxCompagnies(taille: number) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: taille } });
  banc.getState().creerLaCompagnie('Bande');
  banc.getState().creerLaCompagnie('Candidats');
  const [bande, candidats] = banc.getState().compagnies.map((c) => c.id);
  return { banc, bande, candidats };
}

describe('les compagnies', () => {
  it('la première compagnie créée tient le groupe ; un recruté entre au groupe, puis à la réserve quand il est plein', () => {
    const { banc, bande, candidats } = deuxCompagnies(12);
    expect(banc.getState().compagnieDuGroupe).toBe(bande);
    for (const id of ids(15, 'b')) banc.getState().recruterLeHeros(engage(id));
    for (const id of ids(15, 'c')) banc.getState().recruterLeHeros(engage(id), candidats);
    const s = banc.getState();
    expect(s.party.map((h) => h.id)).toEqual(ids(12, 'b'));
    expect(effectifDeLaCompagnie(s, bande).map((h) => h.id)).toEqual(ids(15, 'b'));
    expect(effectifDeLaCompagnie(s, candidats).map((h) => h.id)).toEqual(ids(15, 'c'));
    banc.getState().recruterLeHeros(engage('b1'));
    expect(banc.getState().party).toBe(s.party);
    expect(banc.getState().compagnies).toBe(s.compagnies);
  });

  it('mettre en réserve libère une place que l’engagement reprend ; un héros n’a jamais deux places', () => {
    const { banc, bande } = deuxCompagnies(12);
    for (const id of ids(13, 'b')) banc.getState().recruterLeHeros(engage(id));
    banc.getState().engagerLeHeros('b13');
    expect(dernier(banc.getState().journal)).toBe(t('pf.partyFull', { max: 12 }));
    banc.getState().mettreEnReserve('b3');
    banc.getState().engagerLeHeros('b13');
    const s = banc.getState();
    expect(s.party.map((h) => h.id)).toEqual([...ids(12, 'b').filter((id) => id !== 'b3'), 'b13']);
    expect(placeDuHeros(s, 'b3')).toMatchObject({ ou: 'reserve', compagnie: bande });
    expect(effectifDeLaCompagnie(s, bande).map((h) => h.id).sort()).toEqual(ids(13, 'b').sort());
  });

  it('renvoyer retire un héros de la réserve ; mettre en réserve est refusé sans compagnie', () => {
    const { banc, candidats } = deuxCompagnies(4);
    banc.getState().recruterLeHeros(engage('c1'), candidats);
    banc.getState().renvoyerLeHeros('c1');
    expect(effectifDeLaCompagnie(banc.getState(), candidats)).toEqual([]);

    const seul = ouvrirLeBanc({ etat: { tailleDuGroupe: 4 } });
    seul.getState().recruterLeHeros(engage('h1'));
    seul.getState().mettreEnReserve('h1');
    expect(seul.getState().party.map((h) => h.id)).toEqual(['h1']);
    expect(dernier(seul.getState().journal)).toBe(t('pf.sansCompagnie'));
  });

  it('un héros recruté en réserve reçoit sa Richesse de départ ; la bourse de la compagnie est la somme de son effectif', () => {
    const { banc, bande, candidats } = deuxCompagnies(2);
    for (const id of ids(3, 'b')) banc.getState().recruterLeHeros(engage(id));
    banc.getState().recruterLeHeros(engage('c1'), candidats);
    const s = banc.getState();
    const enReserve = [placeDuHeros(s, 'b3'), placeDuHeros(s, 'c1')].map((p) => toBrass(bourseOf(p!.heros)));
    expect(enReserve.every((b) => b > 0)).toBe(true);
    expect(bourseDeLaCompagnie(s, bande)).toEqual(totalDesBourses(effectifDeLaCompagnie(s, bande)));
    expect(toBrass(bourseDeLaCompagnie(s, bande))).toBe(toBrass(totalDesBourses(s.party)) + enReserve[0]);
  });

  it('la sauvegarde garde les compagnies et leurs réserves', () => {
    const { banc, bande, candidats } = deuxCompagnies(12);
    for (const id of ids(15, 'b')) banc.getState().recruterLeHeros(engage(id));
    for (const id of ids(15, 'c')) banc.getState().recruterLeHeros(engage(id), candidats);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z'))) as SaveGame;
    const { etat } = chargerLaSave(lue);
    expect(etat.compagnieDuGroupe).toBe(bande);
    expect(effectifDeLaCompagnie(etat, bande).map((h) => h.id)).toEqual(ids(15, 'b'));
    expect(effectifDeLaCompagnie(etat, candidats).map((h) => h.id)).toEqual(ids(15, 'c'));
  });
});
