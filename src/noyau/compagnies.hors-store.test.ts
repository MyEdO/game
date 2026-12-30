/**
 * Les compagnies (MyEdO/game#5251, MyEdO/game#5474) : la compagnie du groupe naît avec l'état ; un héros a une seule
 * place, le groupe engagé ou la réserve d'une compagnie ; la création, l'engagement et la mise en réserve le déplacent
 * sans le copier, le remplacement refuse un héros déjà placé, et la sauvegarde les garde,
 * les élague et refuse celle sans compagnie du groupe.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { effectifDeLaCompagnie, herosPlaces, placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { type SaveGame } from './persistance/formeDeLaSave';
import { t } from '../i18n';
import { bourseDeLaCompagnie, totalDesBourses } from './bourseFlow';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { etatInitialDuJeu } from './etatInitial';

/** Le texte de la dernière ligne du journal. */
const ids = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`);

/** Un banc à `taille` héros engagés et ses deux compagnies (`deuxCompagnies`). */
function bancADeuxCompagnies(taille: number) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: taille } });
  return { banc, ...deuxCompagnies(banc.getState) };
}

describe('les compagnies', () => {
  it('un état neuf porte la compagnie du groupe ; une compagnie créée s’y ajoute sans la changer', () => {
    const neuf = etatInitialDuJeu();
    expect(neuf.compagnies).toEqual([{ id: neuf.compagnieDuGroupe, label: t('compagnie.duGroupe'), reserve: [], position: null }]);
    const banc = ouvrirLeBanc();
    banc.getState().creerLaCompagnie('Candidats');
    const s = banc.getState();
    expect(s.compagnieDuGroupe).toBe(neuf.compagnieDuGroupe);
    expect(s.compagnies.map((c) => [c.id === s.compagnieDuGroupe, c.label, c.position])).toEqual([[true, t('compagnie.duGroupe'), null], [false, 'Candidats', null]]);
  });

  it('un recruté de la compagnie du groupe entre au groupe, puis à la réserve de la compagnie du groupe quand il est plein', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies(12);
    for (const id of ids(15, 'b')) banc.getState().recruterLeHeros(engage(id), bande);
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
    const { banc, bande } = bancADeuxCompagnies(12);
    for (const id of ids(13, 'b')) banc.getState().recruterLeHeros(engage(id), bande);
    banc.getState().engagerLeHeros('b13');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'partyFull', max: 12 });
    banc.getState().mettreEnReserve('b3');
    banc.getState().engagerLeHeros('b13');
    const s = banc.getState();
    expect(s.party.map((h) => h.id)).toEqual([...ids(12, 'b').filter((id) => id !== 'b3'), 'b13']);
    expect(placeDuHeros(s, 'b3')).toMatchObject({ ou: 'reserve', compagnie: bande });
    expect(effectifDeLaCompagnie(s, bande).map((h) => h.id).sort()).toEqual(ids(13, 'b').sort());
  });

  it('remplacer un engagé par un héros déjà en réserve est refusé et dit', () => {
    const { banc, bande } = bancADeuxCompagnies(1);
    banc.getState().recruterLeHeros(engage('a'));
    banc.getState().recruterLeHeros(engage('x'), bande);
    banc.getState().remplacerLeHeros('a', engage('x'));
    const s = banc.getState();
    expect(s.party.map((h) => h.id)).toEqual(['a']);
    expect(herosPlaces(s).filter((h) => h.id === 'x')).toHaveLength(1);
    expect(s.refus?.raison).toEqual({ motif: 'partyDuplicate', qui: 'Héros x' });
  });

  it('mettre en réserve le meneur choisi le rend à l’élection', () => {
    const { banc } = bancADeuxCompagnies(2);
    banc.getState().recruterLeHeros(engage('a'));
    banc.getState().recruterLeHeros(engage('b'));
    banc.getState().designerLeMeneur('b');
    expect(banc.getState().meneurChoisi).toBe('b');
    banc.getState().mettreEnReserve('b');
    expect(banc.getState().meneurChoisi).toBeNull();
  });

  it('une recrue au groupe plein est refusée ; nommée pour la compagnie du groupe, elle passe à sa réserve', () => {
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 2 } });
    for (const id of ids(3, 'h')) banc.getState().recruterLeHeros(engage(id));
    expect([banc.getState().refus?.raison, herosPlaces(banc.getState()).map((h) => h.id)]).toEqual([{ motif: 'partyFull', max: 2 }, ids(2, 'h')]);
    banc.getState().recruterLeHeros(engage('h3'), banc.getState().compagnieDuGroupe);
    expect(placeDuHeros(banc.getState(), 'h3')).toMatchObject({ ou: 'reserve', compagnie: banc.getState().compagnieDuGroupe });
  });

  it('un héros recruté en réserve reçoit sa Richesse de départ ; la bourse de la compagnie est la somme de son effectif', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies(2);
    for (const id of ids(3, 'b')) banc.getState().recruterLeHeros(engage(id), bande);
    banc.getState().recruterLeHeros(engage('c1'), candidats);
    const s = banc.getState();
    const enReserve = [placeDuHeros(s, 'b3'), placeDuHeros(s, 'c1')].map((p) => toBrass(bourseOf(p!.heros)));
    expect(enReserve.every((b) => b > 0)).toBe(true);
    expect(bourseDeLaCompagnie(s, bande)).toEqual(totalDesBourses(effectifDeLaCompagnie(s, bande)));
    expect(toBrass(bourseDeLaCompagnie(s, bande))).toBe(toBrass(totalDesBourses(s.party)) + enReserve[0]);
  });

  it('renvoyer un héros d’une compagnie lègue sa bourse à un vivant de cette compagnie, jamais au groupe engagé', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies(4);
    banc.getState().recruterLeHeros(engage('b1'));
    banc.getState().recruterLeHeros(engage('c1'), candidats);
    banc.getState().recruterLeHeros(engage('c2'), candidats);
    const avant = banc.getState();
    banc.getState().renvoyerLeHeros('c1');
    const s = banc.getState();
    expect(toBrass(bourseDeLaCompagnie(s, bande))).toBe(toBrass(bourseDeLaCompagnie(avant, bande)));
    expect(toBrass(bourseDeLaCompagnie(s, candidats))).toBe(toBrass(bourseDeLaCompagnie(avant, candidats)));
    banc.getState().renvoyerLeHeros('c2');
    expect(toBrass(bourseDeLaCompagnie(banc.getState(), bande))).toBe(toBrass(bourseDeLaCompagnie(avant, bande)));
  });

  it('au chargement, un État inconnu d’un héros en réserve seul est retiré et dit', () => {
    const { banc, candidats } = bancADeuxCompagnies(1);
    banc.getState().recruterLeHeros(engage('a'));
    banc.getState().recruterLeHeros(engage('r'), candidats);
    const portes = (placeDuHeros(banc.getState(), 'r')!.heros.conditions ?? []).map((c) => c.id);
    banc.setState((s) => ecrireActeur(s, 'r', (h) => ({ ...h, conditions: [...(h.conditions ?? []), { id: 'etat-inconnu', value: 1 }] })));
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat, retraits } = chargerLaSave(lue);
    expect(retraits?.etats).toEqual(['etat-inconnu']);
    expect((placeDuHeros(etat, 'r')!.heros.conditions ?? []).map((c) => c.id)).toEqual(portes);
    expect(etat.party.map((h) => h.id)).toEqual(['a']);
  });

  it('la sauvegarde garde les compagnies et leurs réserves', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies(12);
    for (const id of ids(15, 'b')) banc.getState().recruterLeHeros(engage(id), bande);
    for (const id of ids(15, 'c')) banc.getState().recruterLeHeros(engage(id), candidats);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z')), null) as SaveGame;
    const { etat } = chargerLaSave(lue);
    expect(etat.compagnieDuGroupe).toBe(bande);
    expect(effectifDeLaCompagnie(etat, bande).map((h) => h.id)).toEqual(ids(15, 'b'));
    expect(effectifDeLaCompagnie(etat, candidats).map((h) => h.id)).toEqual(ids(15, 'c'));
  });

  it('une sauvegarde dont la compagnie du groupe n’est aucune de ses compagnies est refusée', () => {
    const { banc, candidats } = bancADeuxCompagnies(1);
    const save = snapshotSave(banc.getState(), '2026-12-01T00:00:00Z');
    expect(typeof lireSave(JSON.stringify(save), null)).toBe('object');
    const sansGroupe = { ...save, data: { ...save.data, compagnies: save.data.compagnies.filter((c) => c.id === candidats) } };
    expect(lireSave(JSON.stringify(sansGroupe), null)).toBe('autreFormat');
  });
});
