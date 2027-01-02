/** La relecture d'une sauvegarde d'un autre format (MyEdO/game#7875) : une valeur JSON jugée contre la forme de son type. */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { etatInitialDuJeu } from '../etatInitial';
import { FORMAT_DES_CONTENUS_DE_PROJET, FORMAT_SAVE } from './formats.generated';
import { lecteurDeLaForme, sauvegardeAuFormatCourant, type Formes } from './relecture';
import { snapshotSave } from './save';
import { sousLeBanc } from './save.testkit';

/** Le lecteur de la racine 0 de `noeuds`. */
const lecteur = (...noeuds: Formes['noeuds']) => lecteurDeLaForme({ racines: { r: 0 }, noeuds }, 'r');

describe('une valeur contre la forme d’un type', () => {
  it('un objet : ses champs requis y sont, ses facultatifs peuvent manquer, un champ inconnu passe', () => {
    const lit = lecteur(['O{a;b?;c}', 1, 2, 3], ['prim:number'], ['prim:string'], ['U', 2, 4], ['prim:undefined']);
    expect([{ a: 1 }, { a: 1, b: 'x', c: 'y', z: [] }].map(lit)).toEqual([true, true]);
    expect([{}, { a: '1' }, { a: 1, b: null }, null, [], 'a'].map(lit)).toEqual([false, false, false, false, false, false]);
  });

  it('une union se lit par un de ses membres, une forme récursive jusqu’à ses feuilles', () => {
    const lit = lecteur(['U', 1, 2], ['lit:"feuille"'], ['O{fils;sorte}', 3, 4], ['A', 0], ['lit:"branche"']);
    expect(lit({ sorte: 'branche', fils: ['feuille', { sorte: 'branche', fils: [] }] })).toBe(true);
    expect(lit({ sorte: 'branche', fils: ['feuille', { sorte: 'branche', fils: ['fruit'] }] })).toBe(false);
  });

  it('un tuple tient ses éléments requis, facultatifs et répétés', () => {
    const nombres = (signes: string) => lecteur([`T${signes}`, ...Array.from(signes, () => 1)] as unknown as [string, ...number[]], ['prim:number']);
    expect([[1, 2], [1], [1, 2, 3]].map(nombres('.?'))).toEqual([true, true, false]);
    expect([[1, 2, 3], []].map(nombres('.*'))).toEqual([true, false]);
  });

  it('un index juge les clés que l’objet ne nomme pas', () => {
    const lit = lecteur(['O{[];total}', 1, 2, 1], ['prim:string'], ['prim:number']);
    expect([{ total: 'x', or: 3 }, { total: 'x', or: 'x' }].map(lit)).toEqual([true, false]);
  });

  it('une collection se relit de l’objet vide que JSON en écrit', () => {
    expect([JSON.parse(JSON.stringify(new Map([['a', 1]]))) as unknown, 'x'].map(lecteur(['O{__@toStringTag;size}', 1, 2], ['prim:string'], ['prim:number']))).toEqual([true, false]);
  });

  it('une marque de type ne dit rien de la valeur ; un gabarit lit son texte', () => {
    expect([0, 'x'].map(lecteur(['O{__@MARQUE}', 1], ['prim:true']))).toEqual([true, true]);
    expect(['lieu/3', 'lieu/x', 3].map(lecteur(['tpl:["lieu/",""]', 1], ['prim:number']))).toEqual([true, false, false]);
  });
});

describe('une sauvegarde d’un autre format', () => {
  const save = () => JSON.parse(JSON.stringify(snapshotSave(sousLeBanc(etatInitialDuJeu()), '2027-01-02T00:00:00.000Z'))) as ReturnType<typeof snapshotSave>;
  const ancienne = (changer: (s: ReturnType<typeof save>) => object = (s) => s) => JSON.stringify({ ...changer(save()), version: 'une version précédente' });

  it('passe au format courant, sa valeur intacte', async () => {
    expect(JSON.parse((await sauvegardeAuFormatCourant(ancienne(), null))!)).toEqual({ ...save(), version: FORMAT_SAVE });
  });

  it('porte à la forme du jour les ops qu’une version publiée écrivait autrement', async () => {
    const avecLesOps = (passive: readonly object[]) => (s: ReturnType<typeof save>) =>
      ({ ...s, data: { ...s.data, party: [{ ...combattantDeTest({ id: 'porteur', camp: 'groupe' }), activeEffects: [{ label: 'Marche', bonus: 0, duration: { scale: 'permanent' }, passive }] }] } });
    const jauge = { id: 'suspicion' };
    const relue = await sauvegardeAuFormatCourant(ancienne(avecLesOps([
      { op: 'decalageDeMeteo', mod: -1 }, { op: 'decalageDeSite', mod: 2 }, { op: 'jaugeDeCampagne', jauge, score: 3 }, { op: 'entrepriseRachetee' }, { op: 'entrepriseRachetee', fois: 3 },
    ])), null);
    expect((JSON.parse(relue!) as ReturnType<typeof save>).data.party[0].activeEffects![0].passive).toEqual([
      { op: 'decalageDuDe', table: 'meteo', mod: -1 }, { op: 'decalageDuDe', table: 'site', mod: 2 }, { op: 'jauge', groupe: true, jauge, score: 3 }, { op: 'entrepriseRachetee', fois: 2 }, { op: 'entrepriseRachetee', fois: 3 },
    ]);
  });

  it('est refusée quand un champ requis manque, a changé de type, ou que son texte n’est pas du JSON', async () => {
    expect(await Promise.all([
      ancienne(({ tirage: _, ...s }) => s), ancienne((s) => ({ ...s, data: { ...s.data, party: {} } })), 'pas du json',
    ].map((texte) => sauvegardeAuFormatCourant(texte, null)))).toEqual([null, null, null]);
  });

  it('un Talent possédé ou accordé par un effet passe de `talentId` à `id`, celui que désigne un geste garde le sien (MyEdO/game#1610)', async () => {
    const porteur = (champ: string) => ({ talents: [{ [champ]: 'beni', spec: 'sigmar', times: 1 }], activeEffects: [{ grantedTalent: { [champ]: 'sans-peur' } }], choix: { talentId: 'affable' } });
    const relue = await sauvegardeAuFormatCourant(ancienne((s) => ({ ...s, porteur: porteur('talentId') })), null);
    expect(JSON.parse(relue!)).toEqual({ ...save(), version: FORMAT_SAVE, porteur: porteur('id') });
  });

  it('porte un contenu de projet au format du jeu qui la lit, s’il va avec lui', async () => {
    const avec = (donnees: unknown) => ancienne((s) => ({ ...s, data: { ...s.data, contenuDuProjet: { format: 'ancien', donnees } } }));
    const format = FORMAT_DES_CONTENUS_DE_PROJET.ubersreik;
    const relue = await sauvegardeAuFormatCourant(avec({ villes: {} }), format);
    expect((JSON.parse(relue!) as ReturnType<typeof save>).data.contenuDuProjet).toEqual({ format, donnees: { villes: {} } });
    expect(await sauvegardeAuFormatCourant(avec({ villes: 3 }), format)).toBeNull();
    expect(await sauvegardeAuFormatCourant(avec({ villes: {} }), null)).toBeNull();
  });
});
