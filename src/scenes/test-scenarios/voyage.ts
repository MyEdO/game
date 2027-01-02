/**
 * « Voyage & temps long » : tout le temps long en un trajet. Réunit le Voyage & Nourriture (carte du
 * monde, haltes de nuit, récupération des blessés, faim/maladie/cauchemars/Exposition, péripéties +
 * embuscade), le Voyage par ÉTAPES EDOC (postes d'Activité PERSISTANTS par héros + règle `voyage-etapes`
 * activable au panneau Règles maison) et l'Entre-deux-aventures (interlude d'Activités à l'arrivée).
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { effetDArgentDuGroupe, flowFromEffects } from '../../noyau/monde/flow';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { contractDisease } from '../../engine/disease';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { Combatant } from '../../engine/types';
import { especeDApparence } from '../../engine/authoringAppearance';
import { carteEcrite, type CarteEcrite } from '../../noyau/worldMap';
import { buildScene } from '../../noyau/mapSpec';
import { renforcerCompetence, type TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poserLesBlessures } from '../../engine/characteristics';
import { poserLInventaire } from '../../engine/items/pose';

const FICHES = {
  bjorn: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { chasseur: 1 } },
    id: 'bjorn',
    label: 'Bjorn (test)',
    initiales: { 'capacite-de-combat': 30, 'capacite-de-tir': 38, force: 33, endurance: 33, initiative: 33, agilite: 37, dexterite: 36, intelligence: 45, 'force-mentale': 40, sociabilite: 35 },
    charAdvances: { force: 2, endurance: 2, dexterite: 1 },
    skills: [{ id: 'emprise-sur-les-animaux', advances: 5 }, { id: 'escalade', advances: 5 }, { id: 'perception', advances: 5 }, { id: 'piegeage', advances: 5 }, { id: 'projectiles', spec: 'fronde', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'savoir', spec: 'betes-sauvages', advances: 5 }, { id: 'survie-en-exterieur', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'marchandage', advances: 5 }, { id: 'commandement', advances: 5 }, { id: 'soin-aux-animaux', advances: 3 }, { id: 'savoir', spec: 'reikland', advances: 3 }, { id: 'charme', advances: 3 }],
    talents: [{ id: 'perspicace', times: 1 }, { id: 'destinee', times: 1 }, { id: 'bonnes-jambes', times: 1 }, { id: 'tres-resistant', times: 1 }, { id: 'dur-a-cuire', times: 1 }, { id: 'bon-marcheur', spec: 'marecages', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'ration', qte: 1 }, { id: 'piege-a-animaux', spec: 'assortiment de différents', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'bottes', qte: 1 }, { id: 'cape', spec: 'épaisse', qte: 1 }, { id: 'fronde', qte: 1 }, { id: 'projectile-de-pierre', qte: 10 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  mira: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { eclaireur: 1 } },
    id: 'mira',
    label: 'Mira (test)',
    initiales: { 'capacite-de-combat': 44, 'capacite-de-tir': 31, force: 34, endurance: 32, initiative: 27, agilite: 32, dexterite: 32, intelligence: 30, 'force-mentale': 27, sociabilite: 33 },
    charAdvances: { endurance: 2, initiative: 2, agilite: 1 },
    skills: [{ id: 'corps-a-corps', spec: 'base', advances: 8 }, { id: 'emprise-sur-les-animaux', advances: 5 }, { id: 'escalade', advances: 5 }, { id: 'perception', advances: 5 }, { id: 'ragot', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 8 }, { id: 'survie-en-exterieur', advances: 5 }, { id: 'commandement', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'fuite', times: 1 }, { id: 'guerrier-ne', times: 1 }, { id: 'affinite-avec-les-animaux', times: 1 }, { id: 'bon-marcheur', spec: 'regions-boisees', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'ration', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'veste-de-cuir', qte: 1 }, { id: 'bottes', spec: 'robustes', qte: 1 }, { id: 'cape', qte: 1 }, { id: 'corde', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  aldric: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { erudit: 1 } },
    id: 'aldric',
    label: 'Aldric (test)',
    initiales: { 'capacite-de-combat': 38, 'capacite-de-tir': 30, force: 33, endurance: 28, initiative: 28, agilite: 26, dexterite: 39, intelligence: 42, 'force-mentale': 30, sociabilite: 31 },
    charAdvances: { endurance: 2, intelligence: 2, 'force-mentale': 1 },
    skills: [{ id: 'divertissement', spec: 'narration', advances: 5 }, { id: 'langue', spec: 'classique', advances: 5 }, { id: 'marchandage', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 8 }, { id: 'recherche', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'savoir', spec: 'rats', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'evaluation', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 3 }, { id: 'langue', spec: 'bretonnien', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'tres-fort', times: 1 }, { id: 'perspicace', times: 1 }, { id: 'sixieme-sens', times: 1 }, { id: 'lire-ecrire', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }, { id: 'parchemin', qte: 1 }, { id: 'alcool', qte: 1 }, { id: 'livre', qte: 1 }, { id: 'lettre-de-recommandation', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  greta: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { soldat: 1 } },
    id: 'greta',
    label: 'Greta Hartmann',
    initiales: { 'capacite-de-combat': 39, 'capacite-de-tir': 28, force: 31, endurance: 39, initiative: 32, agilite: 25, dexterite: 35, intelligence: 38, 'force-mentale': 35, sociabilite: 37 },
    charAdvances: { 'capacite-de-combat': 2, endurance: 2, 'force-mentale': 1 },
    skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 8 }, { id: 'corps-a-corps', spec: 'base', advances: 10 }, { id: 'escalade', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'langue', spec: 'bataille', advances: 5 }, { id: 'musicien', spec: 'tambour', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 5 }, { id: 'charme', advances: 3 }, { id: 'marchandage', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'affinite-avec-les-animaux', times: 1 }, { id: 'imitation', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'guerrier-ne', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'plastron-de-cuir', qte: 1 }, { id: 'uniforme', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
    motivation: 'proteger-les-faibles',
  },
} satisfies Record<string, FicheDeHeros>;

/** Quatre héros, chacun à son POSTE de voyage (Étapes EDOC) ; Greta cumule le « mauvais état » qui fait
 *  parler le bilan de nuit (blessée, sans rations, Vérole contagieuse, cauchemars). */
function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  // Chasseur — Plein air (Survie) : sa réussite dispense le groupe d'Exposition. Porte les rations du groupe.
  const bjorn = heroDeFiche(FICHES.bjorn, idNeuf, cat);
  bjorn.travelRole = { activityId: 'plein-air' };
  renforcerCompetence(bjorn, 'survie-en-exterieur', 60, undefined, cat);
  poserLInventaire(bjorn, [...(bjorn.items ?? []), itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(bjorn, cat), cat)!, itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(bjorn, cat), cat)!, itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(bjorn, cat), cat)!]);
  bjorn.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  // Éclaireuse — Rester aux aguets (Perception) : le groupe ne peut être surpris cette Étape.
  const mira = heroDeFiche(FICHES.mira, idNeuf, cat);
  mira.travelRole = { activityId: 'rester-aux-aguets' };
  renforcerCompetence(mira, 'perception', 50, undefined, cat);
  mira.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  // Érudit — Établir des cartes (Métier Cartographe) : Test étendu cumulé ; PX pour l'Apprentissage (interlude).
  const aldric = heroDeFiche(FICHES.aldric, idNeuf, cat);
  aldric.travelRole = { activityId: 'etablir-cartes' };
  renforcerCompetence(aldric, 'metier', 70, 'cartographe', cat);
  aldric.xp = 300;
  aldric.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  // Soldate — Approvisionnement (Survie FAIBLE → Rencontres dangereuses) ET « mauvais état » : blessée,
  // SANS rations (faim RAW), Vérole Urticante contagieuse (LDB 20), cauchemars (Test de Calme/nuit).
  const greta = heroDeFiche(FICHES.greta, idNeuf, cat);
  greta.travelRole = { activityId: 'approvisionnement' };
  renforcerCompetence(greta, 'survie-en-exterieur', 0, undefined, cat);
  poserLesBlessures(greta, { ...greta.wounds, current: Math.max(1, greta.wounds.max - 6) });
  greta.nightmares = true;
  greta.diseases = [contractDisease('verole-urticante', { incubation: 'instant', duration: { dice: { n: 0, sides: 0, plus: 5 }, unite: 'days' } }, cat)!];
  greta.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };
  poserLesBlessures(bjorn, { ...bjorn.wounds, current: Math.max(1, bjorn.wounds.max - 8) }); // un blessé de plus → jet de Récupération de nuit

  return [bjorn, mira, aldric, greta];
}

// ── Scènes : village de départ (auberge), hameau, bourg, cité d'arrivée (interlude), embuscade ──
const construireVillage = (cat: Catalogue): Scene => buildScene({
  id: 'test-voyage-village',
  label: 'Village de Weiler',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'herbe',
  heroStart: [3, 4],
  meteo: { temps: { id: 'pluie' } }, // nuit dehors = Exposition (la météo de la scène de départ suit le voyage)
  rest: { auberge: true },
  startMessage:
    { texte: 'L’aubergiste essuie un verre en jaugeant le groupe. « La route du hameau (24 km) n’est pas sûre, mais le bourg ' +
    '(30 km) a ses relais et sa diligence — et depuis le hameau, la longue route d’Altdorf (96 km) vous prendra trois ' +
    'nuits. » Chacun tient déjà son poste de voyage : Bjorn au plein air, Mira aux aguets, Aldric cartographie, Greta ' +
    'fourrage. Le groupe part blessé : chaque nuit apportera son lot de récupération, de faim, de Vérole et de ' +
    'cauchemars. À Altdorf, un cercle au sol ouvrira le répit entre deux aventures. (Ouvrez la carte du monde pour ' +
    'voyager.)' },
  entities: [
    { id: 'aubergiste', kind: 'personnage', creature: { id: 'humain' }, label: 'Aubergiste', pos: { x: 8, y: 3 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-auberge' } },
  ],
  dialogues: [
    {
      id: 'dlg-auberge',
      start: { id: 'accueil' },
      nodes: [
        {
          id: 'accueil',
          desc: 'Une table, une chope, un lit ? Tout se paie, mais tout est bon.',
          choix: [
            { id: 'prendre-chambres', label: 'Prendre des chambres pour la nuit.', flow: flowFromEffects([{ type: 'rest', lodging: 'auberge' }]) },
            { id: 'juste-repas', label: 'Juste un repas.', price: { montant: { brass: 4 }, payeur: 'groupe' }, aliment: true, flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'nourrir' }, { op: 'nourrir' }] }, { type: 'journal', desc: 'Une assiette pleine, du pain et une chope : personne ne repart le ventre creux.' }]) },
            { id: 'autre-fois-partir', label: 'Une autre fois. (Partir)' },
          ],
        },
      ],
    },
  ],
}, cat);

const construireHameau = (cat: Catalogue): Scene => buildScene({
  id: 'test-voyage-hameau',
  label: 'Hameau de Federholz',
  desc: 'Arène de test.',
  size: [12, 8],
  terrain: 'herbe',
  heroStart: [3, 4],
  meteo: { temps: { id: 'pluie' } }, // la longue route part d'ici : camper sous la pluie expose
  startMessage: { texte: 'Vous voilà à Federholz. (Reprenez la carte pour repartir — la LONGUE route d’Altdorf part d’ici.)' },
}, cat);

const construireBourg = (cat: Catalogue): Scene => buildScene({
  id: 'test-voyage-bourg',
  label: 'Bourg de Steinbruck',
  desc: 'Arène de test.',
  size: [12, 8],
  terrain: 'herbe',
  heroStart: [3, 4],
  startMessage: { texte: 'Steinbruck, ses quais et sa halle. (Reprenez la carte pour repartir.)' },
}, cat);

// Cité d'arrivée + INTERLUDE (Entre deux aventures) : marcher sur le cercle ouvre les Activités.
const construireCite = (cat: Catalogue): Scene => buildScene({
  id: 'test-voyage-cite',
  label: 'Altdorf, la capitale',
  desc: 'Arène de test.',
  size: [12, 8],
  terrain: 'herbe',
  heroStart: [3, 4],
  startMessage: { texte: 'Altdorf, au bout de la longue route. Marchez sur le cercle runique pour l’entre-deux-aventures (Activités).' },
  entities: [
    { id: 'cercle', kind: 'prop', decor: { id: 'cercle-runique' }, pos: { x: 6, y: 4 } },
  ],
  triggers: [
    {
      id: 'interlude',
      rect: { x: 5, y: 3, w: 3, h: 3 },
      once: true,
      flow: flowFromEffects([
        effetDArgentDuGroupe({ gold: 30 }),
        { type: 'journal', desc: 'Au bout de la route, vous touchez votre dû — 30 couronnes pour cet entre-deux. Le reste s’évaporera.' },
        { type: 'interlude', semaines: 3 },
      ]),
    },
  ],
}, cat);

const construireEmbuscade = (cat: Catalogue): Scene => buildScene({
  id: 'test-voyage-embuscade',
  label: 'Sous-bois — embuscade',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'herbe',
  heroStart: [2, 4],
  // Le péril de la piste mène ici ; franchir la bande (x=5) déclenche l'embuscade.
  triggers: [
    {
      id: 'embuscade-sous-bois',
      rect: { x: 5, y: 0, w: 1, h: 9 },
      once: true,
      flow: flowFromEffects([
        { type: 'journal', desc: 'Des silhouettes vertes jaillissent des fourrés !' },
        { type: 'startCombat', encounter: { id: 'enc-vembuscade' } },
      ]),
    },
  ],
  encounters: [{
    id: 'enc-vembuscade',
    // embuscade de route : invisibles jusqu'au combat (hidden par ennemi, l'EncounterSpec n'a pas de hidden global)
    enemies: [
      { creature: { id: 'gobelin' }, pos: { x: 9, y: 3 }, hidden: true },
      { creature: { id: 'gobelin' }, pos: { x: 10, y: 5 }, hidden: true },
    ],
    surprise: 'groupe', // annulée si la Perception du voyage est réussie (« le groupe les voit venir »)
  }],
}, cat);

// ── Carte du monde : Weiler ↔ Federholz (piste dangereuse), Weiler ↔ Steinbruck (diligence), longue route ──
const construireCarte = (): CarteEcrite => ({
  id: 'test-voyage-carte',
  label: 'Marches de Weiler (test)',
  places: [
    { id: 'p-village', label: 'Weiler', pos: { x: 24, y: 62 }, scene: { id: 'test-voyage-village' }, motif: 'lieu/village',
      prose: 'Une rue de boue, un puits, une auberge dont l’enseigne grince. Weiler vit de ses champs et de ceux qui passent : la piste s’enfonce sous les arbres vers Federholz, la route descend vers le bourg de Steinbruck.' },
    { id: 'p-hameau', label: 'Federholz', pos: { x: 72, y: 30 }, scene: { id: 'test-voyage-hameau' }, motif: 'lieu/hameau',
      prose: 'Quelques toits de chaume serrés contre la lisière. Les bûcherons de Federholz regardent passer les étrangers sans hâte ; après la dernière clôture commence la longue route d’Altdorf.' },
    { id: 'p-bourg', label: 'Steinbruck', pos: { x: 70, y: 78 }, scene: { id: 'test-voyage-bourg' }, taille: 3, services: [{ id: 'auberge', kind: { id: 'auberge' } }, { id: 'forgeron', kind: { id: 'forgeron' } }],
      prose: 'Un bourg de pierre grise au carrefour des routes, où les diligences changent de chevaux. L’auberge et la forge se font face sur la place, et l’on entend le marteau jusque dans la cour du relais.' },
    // id 'altdorf' (pas juste 'p-cite') : les Activités d'Altdorf (ACE Annexe I) gatées `where:['altdorf']`
    // (activities.json — Pénitence, Entraînement, Tester des objets…) lisent le lieu du groupe (`positionDuGroupe`) par son id.
    { id: 'altdorf', label: 'Altdorf', pos: { x: 90, y: 20 }, scene: { id: 'test-voyage-cite' }, motif: 'lieu/capitale',
      prose: 'La capitale s’annonce par l’odeur de son fleuve bien avant ses murs. Passé la porte, la foule, les étals et les crieurs avalent le voyageur : ici tout s’achète, et tout se sait.' },
  ],
  routes: [
    {
      id: 'r-piste',
      a: { id: 'p-village' }, b: { id: 'p-hameau' }, points: [{ x: 37, y: 55 }, { x: 47, y: 43 }, { x: 60, y: 39 }],
      km: 24, // 1 jour plein à M4 (6 h/jour RAW) — nuit de camp garantie au-delà
      modes: ['pied'],
      perils: [{
        label: 'Des silhouettes vertes jaillissent des fourrés !',
        chance: 90,
        effects: [
          { type: 'transition', scene: { id: 'test-voyage-embuscade' } },
        ],
      }],
      ambush: { scene: { id: 'test-voyage-embuscade' }, encounter: 'enc-vembuscade' }, // cible du « Attaqués ! » (d10)
    },
    {
      id: 'r-grandroute',
      a: { id: 'p-village' }, b: { id: 'p-bourg' }, points: [{ x: 38, y: 69 }, { x: 54, y: 72 }],
      km: 30,
      modes: ['pied', 'diligence'],
      perilDie: 0,
      provenances: { perilDie: { maison: 'grand-route sûre du scénario de test : aucun d10 de péripétie' } },
      inns: true, // relais de diligence : la halte de nuit propose l'auberge (modale de Repos)
    },
    {
      // LONG voyage (96 km à M4 = 4 jours / 3 nuits à pied) : récupération nocturne, rations qui fondent,
      // faim de Greta, postes d'Étapes répétés — relais d'auberges en chemin (ou belle étoile, au choix).
      id: 'r-longue',
      a: { id: 'p-hameau' }, b: { id: 'altdorf' }, points: [{ x: 79, y: 30 }, { x: 84, y: 23 }],
      km: 96,
      modes: ['pied', 'diligence'],
      inns: true,
      ambush: { scene: { id: 'test-voyage-embuscade' }, encounter: 'enc-vembuscade' },
    },
  ],
});

export const scenario: TestScenario = {
  id: 'voyage',
  order: 6,
  category: 'survie',
  icon: 'scenario/voyage',
  title: 'Voyage & temps long',
  tests:
    'Carte du monde, voyage à pied/diligence, postes d’Étapes PERSISTANTS par héros (Plein air/Aguets/Cartes/' +
    'Fourrage, règle voyage-etapes activable), HALTES de nuit (modale de Repos), LONG voyage 96 km = 3 nuits, ' +
    'bilan de nuit COMPLET (récupération des blessés, faim RAW, Vérole de Greta + contagion, cauchemars, ' +
    'Exposition sous la pluie), péripéties + embuscade + reprise, et INTERLUDE d’Activités à l’arrivée (Revenus/' +
    'Artisanat/banque/Apprentissage, le temps passe) — la cité d’arrivée est le lieu `altdorf` de la carte : ' +
    'les Activités d’Altdorf (ACE Annexe I : Pénitence, Entraînement inhabituel, Tester des objets, Mécénat, ' +
    'Recherche universitaire), gatées `where`, y deviennent atteignables.',
  partyNote: 'Bjorn (plein air) · Mira (aguets) · Aldric (cartographe, 300 PX) · Greta (fourrage faible, blessée, Vérole, cauchemars)',
  construire: (idNeuf, cat) => ({
    party: groupe(idNeuf, cat),
    scene: construireVillage(cat),
    extraScenes: [construireHameau(cat), construireBourg(cat), construireCite(cat), construireEmbuscade(cat)],
    worldMap: carteEcrite(construireCarte()),
  }),
  rules: { 'voyage-etapes': true }, // mode Étapes EDOC pré-activé (coupable au panneau Règles maison)
  money: { gold: 6, silver: 10, brass: 0 },
};
