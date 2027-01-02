/**
 * Un archétype de marchand créé au Compendium par les gestes de sa session (`compendium`, `jouerLaTransaction`) : la
 * partie recomposée l'offre au marchand d'une scène et à la sorte d'un établissement, et chacun ouvre son étal.
 * MyEdO/game#3006
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { marchandDeSceneSchema } from '../data/schemas/defs-scenes/scene';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { champsDeclares, choixDuNoeud } from '../noyau/codex/editFields';
import { codexLookupById } from '../noyau/codex/registry';
import { compendium, ouvrirLeCompendium, paireDuCompendium, type GesteDuCompendium, type SessionDuCompendium } from '../noyau/codex/session';
import { resetSceneRegistry } from '../noyau/monde/registreDesScenes';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { jouerLaTransaction } from './compendium';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const ARCHETYPE = 'luthier-de-test';
const RAYON = ['corde', 'lanterne'];

const ouvert = (cat: Catalogue, categorie: string, id: string) => ouvrirLeCompendium(null, [], { categorie, id }, cat, null);
const jouer = (s: SessionDuCompendium, ...gestes: GesteDuCompendium[]): SessionDuCompendium => gestes.reduce((avant, g) => {
  const suite = compendium(avant, g);
  expect(suite.refus, JSON.stringify(g)).toBeNull();
  return suite;
}, s);
/** Le catalogue de `s` après la transaction que ses gestes demandent. */
const enregistre = (s: SessionDuCompendium): Catalogue => {
  const issue = jouerLaTransaction(jouer(s, { geste: 'enregistrer' }));
  if (!issue.ok) throw new Error(issue.erreurs.join('\n'));
  return composer(issue.bibliotheque, s.catalogue.composition);
};
const creer = (cat: Catalogue): Catalogue => enregistre(jouer(ouvert(cat, 'merchants', 'armurier'),
  { geste: 'creer' }, { geste: 'identifier', id: ARCHETYPE },
  { geste: 'valeur', chemin: ['label'], valeur: 'Luthier' }, { geste: 'valeur', chemin: ['categorie'], valeur: {} },
  { geste: 'valeur', chemin: ['resaleRate'], valeur: 0.25 }, { geste: 'valeur', chemin: ['bargainSkill'], valeur: 55 },
  { geste: 'valeur', chemin: ['rayon'], valeur: RAYON }));
/** Les archétypes offerts au marchand d'une scène sous `cat`. */
const offerts = (cat: Catalogue) => {
  const champ = (noeud: unknown, cle: string) => champsDeclares(noeud)!.find(([k]) => k === cle)![1];
  return choixDuNoeud(champ(champ(marchandDeSceneSchema, 'merchantArchetype'), 'id'), cat)!.map((o) => o.valeur);
};

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => { resetSceneRegistry(); banc = ouvrirLeBanc(); });
afterEach(resetSceneRegistry);

describe('un archétype de marchand créé au Compendium', () => {
  it('se lit à sa fiche, dans les termes du joueur', () => {
    const cat = creer(g().catalogue);
    const fiche = codexLookupById('merchants', ARCHETYPE, ...paireDuCompendium(ouvert(cat, 'merchants', ARCHETYPE)))!;
    expect(fiche.meta).toEqual([{ label: 'Taux de rachat', value: '25 % du prix de base' }, { label: 'Valeur de Marchandage', value: '55' }]);
    expect(fiche.sections).toEqual([expect.objectContaining({ title: 'Rayon', rows: RAYON.map((id) => expect.objectContaining({ t: 'ref', category: 'trappings', id })) })]);
  });

  it('se duplique d’un archétype du livre, à son contenu', () => {
    const copie = jouer(ouvert(g().catalogue, 'merchants', 'medecin'), { geste: 'dupliquer' }).atelier!;
    const { id: _id, label: _label, ...contenu } = g().catalogue['merchants.json']!.find((m) => m.id === 'medecin')!;
    expect([copie.index, copie.entree]).toEqual([-1, expect.objectContaining(contenu)]);
  });

  it('s’offre au marchand d’une scène, dont l’étal ouvre son rayon à son taux', () => {
    expect(offerts(g().catalogue)).not.toContain(ARCHETYPE);
    banc.recomposer(creer(g().catalogue));
    expect(offerts(g().catalogue)).toContain(ARCHETYPE);
    const scene = emptyScene('essai', 4, 4);
    scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: ARCHETYPE as never }, settlement: 'ville' } });
    g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
    banc.setState({ scene, merchant: null, merchantStocks: {} });
    g().ouvrirLeMarchand('pnj');
    expect(g().merchant).toMatchObject({ archetype: ARCHETYPE, resaleRate: 0.25 });
    expect(g().merchant!.stock.map((l) => l.id).sort()).toEqual(RAYON);
  });

  it('s’offre à la sorte d’un établissement, dont la boutique ouvre son étal, et sa fiche la nomme', () => {
    const choisir: GesteDuCompendium = { geste: 'valeur', chemin: ['merchantArchetype', 'id'], valeur: ARCHETYPE };
    const forgeron = (cat: Catalogue) => jouer(ouvert(cat, 'lieuxServices', 'forgeron'), { geste: 'modifier' });
    expect(compendium(forgeron(g().catalogue), choisir).refus).not.toBeNull();
    const cat = enregistre(jouer(forgeron(creer(g().catalogue)), choisir));
    const renvois = (categorie: string, id: string) => codexLookupById(categorie, id, ...paireDuCompendium(ouvert(cat, categorie, id)))!.sections!.flatMap((s) => s.rows);
    expect(renvois('lieuxServices', 'forgeron')).toContainEqual(expect.objectContaining({ t: 'ref', category: 'merchants', id: ARCHETYPE }));
    expect(renvois('merchants', ARCHETYPE)).toContainEqual(expect.objectContaining({ t: 'ref', category: 'lieuxServices', id: 'forgeron' }));

    banc.recomposer(cat);
    const place = emptyScene('place', 6, 6);
    place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
    g().chargerLeProjet({ scenes: [place], entryId: 'place', projet: null, worldMap: {
      id: 'carte', label: 'Carte', routes: [],
      places: [{ id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 4, services: [{ id: etablissementDeTest('forge'), kind: { id: 'forgeron' }, label: 'La forge' }] }],
    } });
    g().ouvrirLaBoutique('forge');
    expect(g().merchant?.archetype).toBe(ARCHETYPE);
    expect(g().merchant!.stock.map((l) => l.id).sort()).toEqual(RAYON);
  });
});
