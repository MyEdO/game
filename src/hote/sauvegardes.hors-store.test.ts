/**
 * LES EMPLACEMENTS DE SAUVEGARDE sur le `Stockage` d'un hôte (#3041) : écrire, lire, retirer ; celle d'une version
 * précédente passe au format courant (MyEdO/game#7875) ; une save d'un autre format ou illisible est mise à côté à la lecture et
 * son retrait CUMULÉ dans le témoin du même stockage (#2404), pris une fois. Un stockage absent ou qui lève ne casse aucun geste. Deux jeux sur un même stockage ne lisent
 * ni ne retirent que leurs sauvegardes (MyEdO/game#5306).
 */
import { sousLeBanc } from '../noyau/persistance/save.testkit';
import { describe, it, expect } from 'vitest';
import {
  AUTO_SLOT, cleDEmplacement, ecrireLaSauvegarde, fichierDeLaSauvegarde, HALTE_SLOT, lireLaSauvegarde, mettreAuFormatCourant, momentReel, ouGarder, prendreLesRetraitsDeSauvegardes,
  retirerLaSauvegarde, sauvegardeDuFichier, sauvegardesEnScene, type JeuQuiRelitSesSauvegardes,
} from './sauvegardes';
import {
  campagneDuPaquet,
  campagneEnPartie,
  etatInitialDuJeu,
  snapshotSave,
  type SaveGame,
} from '../noyau/index';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import type { Stockage } from '../lib/stockage';
import { stockageEnMemoire, stockageQuiLeve } from '../lib/stockage.testkit';

/** Un `Stockage` plein : l'écriture ne prend pas, sans lever. */
const plein: Stockage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };

/** Le jeu des tests, sans contenu de projet, de composition nue. */
const JEU: JeuQuiRelitSesSauvegardes = { id: 'jeu-de-test', formatDuContenu: null, composition: { regles: {} } };

const save = (): SaveGame => snapshotSave(sousLeBanc(etatInitialDuJeu()), '2026-10-27T00:00:00.000Z');
const autreFormat = (): string => JSON.stringify({ ...save(), version: 'autre-format' });

describe('la campagne que le jeu livre (MyEdO/game#8124)', () => {
  const campagne = campagneDuPaquet(paquetDeTest, 'paquet-de-test.json');
  const LIVRE: JeuQuiRelitSesSauvegardes = { ...JEU, campagnes: [campagne] };
  const enCampagne = (): SaveGame => JSON.parse(JSON.stringify(snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), campaignDoc: campagneEnPartie(campagne).campaignDoc }), '2026-10-27T00:00:00.000Z'))) as SaveGame;
  const texte = (s: Stockage) => s.getItem(cleDEmplacement(LIVRE, 1))!;

  it('l’emplacement n’en garde que l’id, et la lecture rend la save entière', () => {
    const s = stockageEnMemoire();
    expect(ecrireLaSauvegarde(s, LIVRE, 1, enCampagne())).toBe(true);
    expect((JSON.parse(texte(s)) as SaveGame).data.campaignDoc).toEqual({ projet: { id: campagne.id } });
    expect(lireLaSauvegarde(s, LIVRE, 1)).toEqual(enCampagne());
  });

  it('une campagne que le jeu ne livre pas telle quelle se garde et se relit entière', () => {
    const s = stockageEnMemoire();
    const autre = enCampagne();
    autre.data.campaignDoc!.scenes[0].label = 'Une autre scène';
    expect(ecrireLaSauvegarde(s, LIVRE, 1, autre)).toBe(true);
    expect(lireLaSauvegarde(s, LIVRE, 1)).toEqual(autre);
  });

  it('une save dont le jeu ne livre plus la campagne est mise à côté, et son retrait témoigné', () => {
    const s = stockageEnMemoire();
    ecrireLaSauvegarde(s, LIVRE, 1, enCampagne());
    expect(lireLaSauvegarde(s, { ...LIVRE, campagnes: [] }, 1)).toBeNull();
    expect(prendreLesRetraitsDeSauvegardes(s, LIVRE)).toEqual([{ slot: 1, cause: 'illisible' }]);
  });
});

describe('les emplacements de sauvegarde sur un stockage', () => {
  it('écrire puis lire rend la save ; retirer vide l’emplacement', () => {
    const s = stockageEnMemoire();
    expect(ecrireLaSauvegarde(s, JEU, 2, save())).toBe(true);
    expect(lireLaSauvegarde(s, JEU, 2)).toEqual(save());
    retirerLaSauvegarde(s, JEU, 2);
    expect(lireLaSauvegarde(s, JEU, 2)).toBeNull();
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([]);
  });

  it('quota plein, stockage qui lève ou absent : l’écriture rend `false`, la lecture `null`, sans lever', () => {
    expect(ecrireLaSauvegarde(plein, JEU, 1, save())).toBe(false);
    expect(ecrireLaSauvegarde(stockageQuiLeve, JEU, 1, save())).toBe(false);
    expect(ecrireLaSauvegarde(null, JEU, 1, save())).toBe(false);
    expect(lireLaSauvegarde(stockageQuiLeve, JEU, 1)).toBeNull();
    expect(lireLaSauvegarde(null, JEU, 1)).toBeNull();
    expect(() => retirerLaSauvegarde(stockageQuiLeve, JEU, 1)).not.toThrow();
    expect(prendreLesRetraitsDeSauvegardes(stockageQuiLeve, JEU)).toEqual([]);
  });

  it('une save d’un autre format quitte son emplacement à la lecture, et son retrait est témoigné une fois', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 1), autreFormat());
    expect(lireLaSauvegarde(s, JEU, 1)).toBeNull();
    expect(s.contenu.has(cleDEmplacement(JEU, 1))).toBe(false);
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([{ slot: 1, cause: 'autreFormat' }]);
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([]);
  });

  it('deux lectures qui jettent deux emplacements avant la prise : les deux retraits, dans l’ordre', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 3), autreFormat());
    s.setItem(cleDEmplacement(JEU, AUTO_SLOT), 'pas du json');
    expect(lireLaSauvegarde(s, JEU, 3)).toBeNull();
    expect(lireLaSauvegarde(s, JEU, AUTO_SLOT)).toBeNull();
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([{ slot: 3, cause: 'autreFormat' }, { slot: AUTO_SLOT, cause: 'illisible' }]);
  });

  it('écrire sur une save d’un autre format l’écrase', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 1), autreFormat());
    expect(ecrireLaSauvegarde(s, JEU, 1, save())).toBe(true);
    expect(lireLaSauvegarde(s, JEU, 1)).toEqual(save());
  });

  it('un emplacement jeté, réécrit puis jeté de nouveau avant la prise : une seule entrée', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 1), autreFormat());
    expect(lireLaSauvegarde(s, JEU, 1)).toBeNull();
    s.setItem(cleDEmplacement(JEU, 1), 'pas du json');
    expect(lireLaSauvegarde(s, JEU, 1)).toBeNull();
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([{ slot: 1, cause: 'autreFormat' }]);
  });
});

describe('les saves d’une version précédente (MyEdO/game#7875)', () => {
  const PRECEDENTE = 'une version précédente';
  const ecrite = (champs: object = {}) => JSON.stringify({ ...JSON.parse(JSON.stringify(save())), version: PRECEDENTE, ...champs });
  const poser = (slot: Parameters<typeof cleDEmplacement>[1], texte: string, s = stockageEnMemoire()) => { s.setItem(cleDEmplacement(JEU, slot), texte); return s; };
  /** Une save à côté de l'emplacement 1, que `format` a jugée. */
  const aCote = (format: string) => { const s = stockageEnMemoire(); s.setItem(`${cleDEmplacement(JEU, 1)}.a-cote`, `${format}\n${ecrite()}`); return s; };

  it('reste à son emplacement, au format courant, sans retrait', async () => {
    const s = poser(1, ecrite());
    await mettreAuFormatCourant(s, JEU);
    expect(lireLaSauvegarde(s, JEU, 1)).toEqual(save());
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([]);
  });

  it('rien à faire sans elle : ni emplacement, ni save du jour', () => {
    const s = stockageEnMemoire();
    expect(mettreAuFormatCourant(s, JEU)).toBeNull();
    ecrireLaSauvegarde(s, JEU, 1, save());
    expect(mettreAuFormatCourant(s, JEU)).toBeNull();
    expect(mettreAuFormatCourant(null, JEU)).toBeNull();
  });

  it('dont la valeur ne va plus avec le jeu attend à côté, dite une fois, et ne se rejuge pas sous le même format', async () => {
    const s = poser(1, ecrite({ tirage: 'x' }));
    await mettreAuFormatCourant(s, JEU);
    expect([lireLaSauvegarde(s, JEU, 1), prendreLesRetraitsDeSauvegardes(s, JEU)]).toEqual([null, [{ slot: 1, cause: 'autreFormat' }]]);
    expect([...s.contenu.values()].some((v) => v.endsWith(ecrite({ tirage: 'x' })))).toBe(true);
    expect(mettreAuFormatCourant(s, JEU)).toBeNull();
  });

  it('mise à côté par une lecture ou une autre version, elle reprend son emplacement, sinon le premier libre du joueur', async () => {
    const lue = poser(1, ecrite());
    expect(lireLaSauvegarde(lue, JEU, 1)).toBeNull();
    await mettreAuFormatCourant(lue, JEU);
    expect(lireLaSauvegarde(lue, JEU, 1)).toEqual(save());

    const occupe = aCote(PRECEDENTE);
    ecrireLaSauvegarde(occupe, JEU, 1, { ...save(), sceneLabel: 'une autre partie' });
    await mettreAuFormatCourant(occupe, JEU);
    expect([1, 2].map((slot) => lireLaSauvegarde(occupe, JEU, slot as 1 | 2)?.sceneLabel)).toEqual(['une autre partie', save().sceneLabel]);
    expect(mettreAuFormatCourant(occupe, JEU)).toBeNull();
  });
});

describe('deux jeux sur un même stockage (MyEdO/game#5306)', () => {
  const ROLE: JeuQuiRelitSesSauvegardes = { id: 'jeu-de-role', formatDuContenu: null, composition: { regles: {} } };
  const FORMAT_DE_LA_BANDE = 'format-de-la-bande';
  const BANDE: JeuQuiRelitSesSauvegardes = { id: 'roguelite', formatDuContenu: FORMAT_DE_LA_BANDE, composition: { regles: {} } };
  const saveDeLaBande = (): SaveGame => snapshotSave(
    sousLeBanc({ ...etatInitialDuJeu(), contenuDuProjet: { format: FORMAT_DE_LA_BANDE, donnees: { jour: 3 } } }), '2026-11-29T00:00:00.000Z');

  it('chaque jeu écrit sous ses clés et recharge sa save', () => {
    const s = stockageEnMemoire();
    expect(ecrireLaSauvegarde(s, ROLE, 1, save())).toBe(true);
    expect(ecrireLaSauvegarde(s, BANDE, 1, saveDeLaBande())).toBe(true);
    expect(cleDEmplacement(ROLE, 1)).not.toBe(cleDEmplacement(BANDE, 1));
    expect(lireLaSauvegarde(s, ROLE, 1)).toEqual(save());
    expect(lireLaSauvegarde(s, BANDE, 1)).toEqual(saveDeLaBande());
  });

  it('un contenu refusé ne retire que la save du jeu qui lit, et ne se dit qu’à lui', () => {
    const s = stockageEnMemoire();
    ecrireLaSauvegarde(s, ROLE, AUTO_SLOT, save());
    ecrireLaSauvegarde(s, BANDE, AUTO_SLOT, saveDeLaBande());
    const bandeSuivante: JeuQuiRelitSesSauvegardes = { ...BANDE, formatDuContenu: 'format-suivant' };
    expect(lireLaSauvegarde(s, bandeSuivante, AUTO_SLOT)).toBeNull();
    expect(s.contenu.has(cleDEmplacement(BANDE, AUTO_SLOT))).toBe(false);
    expect(prendreLesRetraitsDeSauvegardes(s, ROLE)).toEqual([]);
    expect(prendreLesRetraitsDeSauvegardes(s, BANDE)).toEqual([{ slot: AUTO_SLOT, cause: 'autreContenu' }]);
    expect(lireLaSauvegarde(s, ROLE, AUTO_SLOT)).toEqual(save());
  });
});

describe('les sauvegardes d’une partie en scène (MyEdO/game#7875)', () => {
  const du = (savedAt: string): SaveGame => ({ ...save(), savedAt });

  it('le moment réel se dit comme un joueur le dit', () => {
    const maintenant = new Date(2026, 11, 27, 0, 30);
    const dit = (...il: [number, number, number, number, number]) => momentReel(new Date(...il), maintenant);
    expect([
      dit(2026, 11, 27, 0, 30), dit(2026, 11, 27, 0, 29), dit(2026, 11, 26, 23, 45), dit(2026, 11, 26, 9, 5), dit(2026, 11, 25, 21, 5), dit(2026, 11, 22, 20, 12), dit(2026, 10, 3, 8, 0),
    ]).toEqual(['À l’instant', 'Il y a une minute', 'Il y a 45 minutes', 'Hier, 9 h 05', 'Avant-hier, 21 h 05', 'Mardi, 20 h 12', '3 novembre, 8 h 00']);
    expect(momentReel(new Date(2026, 11, 27, 8, 0), new Date(2026, 11, 27, 12, 0))).toBe('Aujourd’hui, 8 h 00');
  });

  it('celles que le jeu écrit seul d’abord, puis la plus récente ; une de plus va à la place libre, sinon à la plus ancienne', () => {
    const s = stockageEnMemoire();
    const ecrire = (slot: Parameters<typeof cleDEmplacement>[1], le: string) => ecrireLaSauvegarde(s, JEU, slot, du(le));
    const lues = () => sauvegardesEnScene(s, JEU, { maintenant: new Date(), auJourLeJour: false });
    ecrire(1, '2026-12-20T10:00:00.000Z');
    ecrire(3, '2026-12-22T10:00:00.000Z');
    ecrire(AUTO_SLOT, '2026-12-10T10:00:00.000Z');
    ecrire(HALTE_SLOT, '2026-12-11T10:00:00.000Z');
    expect(lues().map((x) => x.slot)).toEqual([HALTE_SLOT, AUTO_SLOT, 3, 1]);
    expect(ouGarder(lues())).toEqual({ slot: 2, remplace: null });
    ecrire(2, '2026-12-23T10:00:00.000Z');
    expect(ouGarder(lues())).toMatchObject({ slot: 1, remplace: { slot: 1 } });
  });

  it('une sauvegarde emportée en fichier se relit ; un autre fichier dit pourquoi il ne se reprend pas', async () => {
    const { nom, texte } = fichierDeLaSauvegarde(save());
    expect(nom).toBe('sauvegarde-2026-10-27-00-00.json');
    expect(await sauvegardeDuFichier(texte, JEU)).toEqual(save());
    expect(await sauvegardeDuFichier(JSON.stringify({ ...save(), version: 'une version précédente' }), JEU)).toEqual(save());
    expect(await sauvegardeDuFichier('pas du json', JEU)).toEqual({ refus: expect.any(String) });
  });
});
