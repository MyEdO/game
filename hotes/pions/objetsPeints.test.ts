// MyEdO/game#7801
import { describe, expect, it } from 'vitest';
import { ACTIONS, iconeDeLObjet } from '../../src/noyau/index';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { entreesDeNiveau } from '../../src/data/schemas/catalogue/porteurs';
import type { Combatant } from '../../src/engine/types';
import { dessinDuSort } from '../../src/noyau/dessinDuSort';
import { COMMANDES } from '../kit/commandes';
import { ICONES_DE_L_ACCUEIL } from '../../src/hote/accueil';
import { dessinDeLIcone } from '../../src/hote/icones';
import { pointsDuDessin } from './etendueDuDessin';
import { objetPeint } from './objetsPeints';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';

const CAT = catalogueDuProcessus();
const sorts = collectionDuCatalogue('spells', CAT);
/** Un lanceur que `talents` font prier. */
const lanceur = (...talents: { talentId: string; spec: string; times: number }[]): Combatant => combattantDeTest({ id: 'l', talents, traits: [], items: [], conditions: [] });

describe('les objets peints', () => {
  it('chaque action du combat a le sien', () => {
    expect([...new Set(ACTIONS.map((a) => a.icon))].filter((id) => !objetPeint(id))).toEqual([]);
  });

  it('chaque commande du jeu, chaque entrée de l’écran titre et chaque bien a le sien', () => {
    const icones = Object.values(COMMANDES).flatMap((c) => ('icone' in c ? c.icone : []));
    const biens = collectionDuCatalogue('trappings', CAT).map((x) => iconeDeLObjet({ trappingId: x.id }, CAT));
    expect([...new Set([...icones, ...Object.values(ICONES_DE_L_ACCUEIL), ...biens])].filter((id) => !objetPeint(id))).toEqual([]);
  });

  it('une arme se dessine à sa forme, d’un bout à l’autre dans son cadre, et garde son icône au trait (MyEdO/game#6587)', () => {
    const armes = [...new Set(collectionDuCatalogue('trappings', CAT).map((x) => iconeDeLObjet({ trappingId: x.id }, CAT)).filter((id) => id.startsWith('arme/')))];
    expect(armes.length).toBeGreaterThan(40);
    for (const id of armes) {
      const points = pointsDuDessin(objetPeint(id)!);
      expect(Math.max(...points.flat().map(Math.abs)), id).toBeLessThanOrEqual(30);
      expect(dessinDeLIcone(id), id).toBe(dessinDeLIcone(id.split('/').slice(2).join('/')));
      expect(dessinDeLIcone(id), id).toBeDefined();
    }
  });

  it('ce qu’une carrière ou une Classe donne se reconnaît : aucune dotation ne montre le coffre de ce qui n’a pas de dessin', () => {
    const niveaux = [...collectionDuCatalogue('classes', CAT), ...collectionDuCatalogue('careers', CAT).flatMap((c) => entreesDeNiveau(c.id, CAT))];
    const dotes = niveaux.flatMap((n) => (n.trappings ?? []).flatMap((r) => ('id' in r && !('type' in r) ? [r.id] : [])));
    expect([...new Set(dotes)].filter((id) => iconeDeLObjet({ trappingId: id }, CAT) === 'objet/divers')).toEqual([]);
  });

  it('chaque sort a le sien, à la couleur de sa magie', () => {
    expect(sorts.map((s) => dessinDuSort(s, lanceur(), CAT)).filter((id) => !objetPeint(id))).toEqual([]);
    const de = (id: string) => dessinDuSort(sorts.find((s) => s.id === id)!, lanceur(), CAT);
    expect(['coup-de-vent', 'lumiere', 'serrure-ouverte', 'poudre-d-escampette', 'bond-sournois'].map(de).map((id) => id.split('/')[1])).toEqual(['vent', 'lumiere', 'cle', 'hate', 'passage']);
    expect(new Set(['mur-de-feu', 'grands-feux-d-u-zhul'].map(de).map((id) => id.split('/')[2]))).toEqual(new Set(['#ff5a2a']));
  });

  it('une Prière prend la couleur du dieu que son lanceur prie, un aspect celle de son dieu', () => {
    const couleur = (id: string, dieu: string, talentId = 'beni') => dessinDuSort(sorts.find((s) => s.id === id)!, lanceur({ talentId, spec: dieu, times: 1 }), CAT).split('/')[2];
    const gods = collectionDuCatalogue('gods', CAT), de = (id: string) => gods.find((g) => g.id === id)!;
    const [benediction] = de('sigmar').blessings, [miracle] = de('ranald-le-joueur').miracles;
    expect(['sigmar', 'shallya'].map((d) => couleur(benediction, d))).toEqual(['sigmar', 'shallya'].map((d) => de(d).couleur));
    expect(couleur(miracle, 'ranald-le-joueur', 'invocation')).toBe(de('ranald').couleur);
    expect(gods.filter((g) => (g.blessings.length || g.miracles.length || g.chaosSpells?.length) && !(g.couleur ?? (g.aspectDe && de(g.aspectDe.id).couleur))).map((g) => g.id)).toEqual([]);
  });

  it('seul un sort porte le contour de sa magie', () => {
    expect([objetPeint('sort/feu/#ff5a2a'), objetPeint('action/attaquer')].map((o) => o!.includes('de-magie'))).toEqual([true, false]);
  });
});
