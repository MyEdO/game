/**
 * L'état d'une coque au combat, à l'écran et chez l'hôte texte : sa hauteur, ses États, ses Critiques par emplacement, sa
 * marque de vol. EER 014 l.45-103 ; MDG 70 l.5-51 ; EDOC 047 l.23-38 ; #7421
 */
import { personnagesDeScene } from '../noyau/monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLEtat } from '../engine/poseDesEtats';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { jaugesTenues } from '../engine/jauges';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../noyau/banc.testkit';
import { donnerUnTourNeuf } from '../noyau/combatDeTest.testkit';
import { subirLesCritiques, type DesDuCritiqueDeNavire } from '../noyau/critiqueDeNavire.testkit';
import { arena } from '../noyau/mapSpec';
import { avecRencontres } from '../noyau/monde/encounterAuthoring';
import { poserLAltitude } from '../noyau/monde/shipPostes';
import { lancerLeRoundDu } from '../noyau/ouvertureDuTour.testkit';
import { zonesDeLEcran } from './ecran/ensemble';
import { zonesDeLaFiche } from './fiche';
import { fenetreADessiner } from './gestes';
import type { Element, Puce } from './elements';
import { texteDeLaMarque } from './journal';
import { marquesEnVue, projeter } from './projection';
import { ligneDeCombattant } from '../../hotes/texte/vue';

const COQUE = 'enemy-e-0', MARIN = 'enemy-e-1';
let banc: Banc;
const g = () => banc.getState();
const lu = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Le chasseur du groupe, à la fronde, face à `vehicule` à `altitude`, un marin à bord ; la coque a subi `critiques`. */
function lancer(vehicule: string, { altitude, critiques = [] }: { altitude?: number; critiques?: [emplacement: string, des?: DesDuCritiqueDeNavire][] } = {}): void {
  const scene = avecRencontres(arena({ id: 'champ', label: 'Champ', w: 60, h: 20, heroStart: { x: 26, y: 8 } }), [{
    id: 'e', enemies: [
      { vehicule: { id: vehicule }, label: 'Appareil', pos: { x: 20, y: 8 }, facing: 'E', equipage: personnagesDeScene(MARIN), ...(altitude ? { altitude } : {}) },
      { statblock: { type: 'statblock', label: 'Marin', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 40 } }, pos: { x: 20, y: 8 } },
    ] as never,
  }]);
  banc.setState({ party: groupeDeScenario(idsDeTest, ['chasseur']) });
  const [heros] = g().party;
  heros.loadouts = [{ id: 'fronde', main: heros.items!.find((i) => i.trappingId === 'fronde')!.uid }];
  heros.activeLoadoutId = 'fronde';
  recomputeLoadout(heros);
  g().lancerLaScene(scene);
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
  for (const [id, des] of critiques) subirLesCritiques(banc, { coqueId: COQUE, file: [{ id }], equipageEpargne: true }, des);
}
const projection = () => projeter(g(), 0, 0, { autres: 9, offres: 9, cibles: 9, gestes: 9, entites: 9 });
const zones = () => zonesDeLEcran(g(), projection(), fenetreADessiner(g()), null, null, []);
const puces = (elements: readonly Element[] | undefined): Puce[] => (elements ?? []).filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('etat/'));
/** Ce que l'écran dit de `id` à chacune de ses trois places : l'actif, son rang de l'ordre, la cible visée. */
function places(id: string): Record<'actif' | 'ordre' | 'cible', Puce[]> {
  const b = g().battle!;
  banc.setState({ battle: { ...b, order: [id, ...b.order.filter((x) => x !== id)], turn: 0 } });
  donnerUnTourNeuf(banc, id);
  const { 'combat.actif': [actif], 'combat.ordre': ordre } = zones();
  const rang = ordre.find((r) => r.id === `ordre/${id}`);
  donnerUnTourNeuf(banc, g().party[0].id);
  g().cliquerLaCase(lu(id).pos!, id);
  const [apercu] = zones()['combat.apercu'];
  return { actif: puces(actif?.elements), ordre: rang?.type === 'entite' ? rang.etats ?? [] : [], cible: puces(apercu?.page?.elements) };
}
const dites = (id: string) => Object.fromEntries(Object.entries(places(id)).map(([place, ps]) => [place, ps.map((p) => [p.libelle, p.valeur])]));
const partout = (attendu: [string, string | null][]) => ({ actif: attendu, ordre: attendu, cible: attendu });
const marques = (id: string) => (marquesEnVue(g(), [{ id }])[id] ?? []).map((m) => [texteDeLaMarque(m), m.couleur]);

describe('l’état d’une coque, là où l’écran dit ses Blessures', () => {
  it('un dirigeable en vol dit sa hauteur et chaque Critique à son emplacement, une rangée répétée comptée', () => {
    lancer('dirigeable-moyen', { altitude: 90, critiques: [['coque', { altitude: 5 }], ['coque', { altitude: 5 }], ['moteur', { altitude: 5 }]] });
    expect(dites(COQUE)).toEqual(partout([['En vol, 75 pieds', null], ['Critique de véhicule (coque) : Coque', '2'], ['Critique de véhicule (moteur) : Moteur', '1']]));
    const [hauteur, coque] = places(COQUE).actif;
    expect(hauteur.icone).toBeDefined();
    expect(coque, 'son sens au survol, la cargaison qui se déverse comprise').toMatchObject({ icone: 'journal/critique', apercu: { texte: expect.stringContaining('la cargaison commence à se déverser') } });
  });

  it('le même au sol ne dit que ses Critiques', () => {
    lancer('dirigeable-moyen', { critiques: [['coque'], ['moteur']] });
    expect(dites(COQUE)).toEqual(partout([['Critique de véhicule (coque) : Coque', '1'], ['Critique de véhicule (moteur) : Moteur', '1']]));
  });

  it('une cogue dit sa voie d’eau et le Critique qui l’a ouverte', () => {
    lancer('cogue', { critiques: [['coque', { critique: 8 }]] });
    expect(dites(COQUE)).toEqual(partout([["Voie d'eau", '1'], ["Critique de véhicule (coque) : Voie d'eau au-dessus de la ligne de flottaison", '1']]));
  });

  it('une diligence dit sa roue cassée', () => {
    lancer('diligence', { critiques: [['roues']] });
    expect(dites(COQUE)).toEqual(partout([["Véhicule hors d'usage", '1'], ['Critique de véhicule (roues) : Roues', '1']]));
  });

  it('un marin à bord d’un appareil en vol n’en dit ni la hauteur ni les Critiques', () => {
    lancer('dirigeable-moyen', { altitude: 90, critiques: [['coque', { altitude: 10 }]] });
    expect(lu(MARIN).altitude, 'témoin : il vole avec lui').toBeGreaterThan(0);
    const b = g().battle!;
    expect(b.order.includes(MARIN), 'témoin : il a son rang').toBe(true);
    const rang = zones()['combat.ordre'].find((r) => r.id.endsWith(`/${MARIN}`));
    expect(rang?.type === 'entite' && rang.etats).toEqual([]);
  });
});

describe('la fiche d’une coque, au clic', () => {
  const fiche = (objet?: string) => zonesDeLaFiche(g(), { porteur: COQUE, ...(objet ? { objet } : {}) });

  it('un char montre ses Blessures, son Endurance, ses États, ses Critiques, sa réserve et ses pièces, l’une hors service', () => {
    lancer('tank-a-vapeur-au-triple-canon');
    const coque = lu(COQUE);
    poserLEtat(coque, 'en-flammes-navire', 1, g().catalogue, { auteur: null });
    coque.postes![0].horsService = true;
    const { 'fiche.porteur': [tete], 'fiche.profil': profil } = fiche();
    const de = (id: string) => tete.elements.find((e) => e.id === id);
    expect(profil.map((p) => [p.id, p.valeur])).toEqual([['carac/endurance', String(coque.characteristics.endurance)], ['profil/b', String(coque.wounds.max)]]);
    expect(de('blessures')).toMatchObject({ type: 'jauge' });
    expect(de('etat/en-flammes-navire')).toMatchObject({ valeur: '1' });
    expect(tete.elements.filter((e) => e.id.startsWith('jauge/')).map((e) => e.id)).toEqual(jaugesTenues(coque, g().catalogue).map((j) => `jauge/${j.id}`));
    expect(tete.elements.filter((e) => e.id.startsWith('piece/')).map((e) => [e.type === 'puce' && e.ton, e.type === 'puce' && e.detail])).toContainEqual(['alerte', 'Hors service']);
    expect(fiche('etat/en-flammes-navire')['fiche.objet'], 'son État s’ouvre au volet').toHaveLength(1);
  });

  it('un aéronef montre sa hauteur et ses Critiques, qui ouvrent le Compendium', () => {
    lancer('dirigeable-moyen', { altitude: 90, critiques: [['moteur', { altitude: 5 }]] });
    const [tete] = fiche()['fiche.porteur'];
    expect(puces(tete.elements).map((p) => p.libelle)).toEqual(['En vol, 85 pieds', 'Critique de véhicule (moteur) : Moteur']);
    expect(puces(tete.elements)[1].jeu).toMatchObject({ compendium: { geste: 'suivre', categorie: 'rangeesDeCritiqueDeCoque' } });
  });
});

describe('la projection d’une coque', () => {
  it('porte sa hauteur et ses Critiques, que l’hôte texte écrit ; vides au sol, sans Critique', () => {
    const projetee = () => projection().combat!.voisins.liste.find((c) => c.id === COQUE)!;
    lancer('dirigeable-moyen', { altitude: 90, critiques: [['moteur', { altitude: 10 }]] });
    expect(projetee()).toMatchObject({ altitude: 80, critiques: ['moteur-aerien'] });
    expect(ligneDeCombattant(projetee())).toMatch(/En vol, 80 pieds.*critiques : moteur-aerien/);
    poserLAltitude(g().battle!.combatants, lu(COQUE), 0);
    expect(ligneDeCombattant(projetee())).not.toContain('En vol');
    lancer('dirigeable-moyen');
    expect(projetee()).toMatchObject({ altitude: 0, critiques: [] });
  });

  it('un appareil en vol porte la marque du Vol à sa teinte, lui seul ; aucune au sol', () => {
    lancer('dirigeable-moyen', { altitude: 90 });
    const vol = g().catalogue['traits.json'].find((x) => x.id === 'vol')!;
    expect(marques(COQUE)).toEqual([[vol.label, vol.marqueCouleur]]);
    expect(marques(MARIN)).toEqual([]);
    poserLAltitude(g().battle!.combatants, lu(COQUE), 0);
    expect(marques(COQUE)).toEqual([]);
  });
});
