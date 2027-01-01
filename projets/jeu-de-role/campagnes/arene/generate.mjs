#!/usr/bin/env -S npx tsx
/**
 * Génère `projets/jeu-de-role/campagnes/arene/arene-projet.json` (`projectDoc()` : paquet de projet au schema courant, forme décidée par `documentDeProjet`).
 * Propriétaire EXCLUSIF de l'artefact : le JSON commité est l'octet de `build()`
 * (`projets/jeu-de-role/suites/generateurs-byte-stables.test.ts`) ; #1601. Usage : `tsx projets/jeu-de-role/campagnes/arene/generate.mjs` (tsx car `projets/jeu-de-role/campagnes/lib.mjs` importe
 * `buildScene` du moteur — l'ASCII, l'architecture, les murs, les couches et les rencontres sont compilés par le compilateur
 * headless-editor `src/noyau/mapSpec.ts`, zéro fabrique de scène dupliquée).
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectDoc } from '../lib.mjs';
import { emptyNarratif } from '../../../../src/noyau/index.ts';
import { makeHub, DOC_TITRE_DE_CHAMPION } from './hub.mjs';
import { makeZone1, makeZone2, makeZone3, makeZone4, makeZone5, makeZone6, makeZone7, DOC_STELE_DES_RUINES } from './zones1-7.mjs';
import { makeZone8, makeZone9, makeZone10, makeZone11, makeZone12, makeZone13 } from './zones8-13.mjs';
import { makeForet, makeMarais, makeVillage, makeEmbuscade, DOC_JOURNAL_DU_PREVOT } from './expeditions.mjs';

/** Construction PURE du document de projet : la SOURCE possède 100 % de la donnée de l'artefact
 *  (`projets/jeu-de-role/campagnes/arene/arene-projet.json`), le CLI ci-dessous n'en est que la voie d'écriture.
 *  Rejouable à volonté dans un même process — garde `projets/jeu-de-role/suites/generateurs-byte-stables.test.ts`. */
export function build() {
// L'ordre compte : scenes[0] = arene-zone1 (départ de « Nouvelle partie »). Le Bourg est TOUT-EN-SCÈNE :
// les 4 corps architecturaux (taverne/chapelle/forge/échoppe) sont DANS `arene-hub`.
const scenes = [
  makeZone1(),
  makeHub(),
  makeZone2(),
  makeZone3(),
  makeZone4(),
  makeZone5(),
  makeZone6(),
  makeZone7(),
  makeZone8(),
  makeZone9(),
  makeZone10(),
  makeZone11(),
  makeZone12(),
  makeZone13(),
  makeForet(),
  makeMarais(),
  makeVillage(),
  makeEmbuscade(),
];

/** Carte du monde (#T2) : le Bourg + 3 destinations de contrat, routes paramétrées
 *  (km, modes, prix, péripéties d'auteur, embuscade « Attaqués ! »). */
const TERRES = { id: 'terres-de-l-arene' };
const FUTAIE = { id: 'vieille-futaie' };
const TOURBIERE = { id: 'tourbiere-noire' };
const worldMap = {
  id: 'arene-carte',
  label: 'Les Terres de l’Arène',
  // LDB 22 l.64, CRB 046 l.5, l.89 ; le groupe se tient au Bourg dès la première zone (`depart`), MyEdO/game#5490.
  regions: [
    { id: TERRES.id, label: 'Les Terres de l’Arène', milieux: ['prairie-temperee'], provenanceDesMilieux: { maison: 'les champs du Bourg et de Felsbach, valeur d’adaptation' }, etendue: 'localite', provenanceDeLEtendue: { maison: 'un bourg et quelques villages, valeur d’adaptation' } },
    { id: FUTAIE.id, parent: TERRES, label: 'La Vieille Futaie', milieux: ['foret-temperee'], provenanceDesMilieux: { maison: 'une vieille futaie de feuillus, valeur d’adaptation' } },
    { id: TOURBIERE.id, parent: TERRES, label: 'La Tourbière Noire', milieux: ['marais-tempere'], provenanceDesMilieux: { maison: 'une tourbière, valeur d’adaptation' } },
  ],
  depart: { id: 'bourg' },
  places: [
    { id: 'bourg', region: TERRES, label: 'Le Bourg de l’Arène', pos: { x: 22, y: 55 }, scene: { id: 'arene-hub' }, entry: 'route', taille: 3,
      // DSLF 067 l.13, l.17 ; cellule posée au Bourg, valeur d'adaptation (#5361)
      services: [{ id: 'poissons', kind: { id: 'gang' }, label: 'Les Poissons', niveau: 2, tenant: { faction: { id: 'poissons' } } }] },
    { id: 'foret', region: FUTAIE, label: 'La Vieille Futaie', pos: { x: 55, y: 30 }, scene: { id: 'arene-exp-foret' }, motif: 'vegetation/feuillu' },
    { id: 'marais', region: TOURBIERE, label: 'La Tourbière Noire', pos: { x: 72, y: 62 }, scene: { id: 'arene-exp-marais' }, motif: 'eau/marais' },
    { id: 'village', region: TERRES, label: 'Felsbach', pos: { x: 48, y: 80 }, scene: { id: 'arene-exp-village' }, motif: 'lieu/ruine' },
  ],
  routes: [
    {
      id: 'route-futaie',
      region: FUTAIE,
      a: { id: 'bourg' },
      b: { id: 'foret' },
      km: 18,
      points: [{ x: 28, y: 51 }, { x: 35, y: 49 }, { x: 41, y: 41 }, { x: 48, y: 37 }],
      modes: ['pied'],
      perils: [
        {
          label: 'Hurlements dans la nuit',
          chance: 25,
          effects: [{ type: 'journal', desc: 'Des hurlements suivent la colonne toute la nuit — au matin, des empreintes de loups cernent le bivouac.' }],
        },
      ],
      ambush: { scene: { id: 'arene-route-embuscade' }, encounter: 'enc-embuscade' },
    },
    {
      id: 'route-felsbach',
      a: { id: 'bourg' },
      b: { id: 'village' },
      km: 24,
      points: [{ x: 25, y: 62 }, { x: 32, y: 66 }, { x: 36, y: 74 }, { x: 42, y: 77 }],
      modes: ['pied', 'diligence'],
      inns: true, // relais de diligence : la halte de nuit propose l'auberge (modale de Repos)
      region: TERRES,
      perils: [
        {
          label: 'Charrette de réfugiés',
          chance: 20,
          effects: [{ type: 'journal', desc: 'Une charrette de réfugiés de Felsbach passe sans s’arrêter. Une femme crie : « N’y allez pas ! L’EAU ! »' }],
        },
      ],
      ambush: { scene: { id: 'arene-route-embuscade' }, encounter: 'enc-embuscade' },
    },
    {
      id: 'route-tourbiere',
      region: TOURBIERE,
      a: { id: 'foret' },
      b: { id: 'marais' },
      km: 14,
      points: [{ x: 59, y: 36 }, { x: 58, y: 44 }, { x: 64, y: 51 }, { x: 67, y: 58 }],
      modes: ['pied'],
      perilDie: 7,
      provenances: { perilDie: { maison: "tourbière de l'Arène : seuil de démonstration (LDB 51 l.208 propose 8, au choix du MJ)" } },
      perils: [
        {
          label: 'Feux follets',
          chance: 30,
          effects: [{ type: 'journal', desc: 'Des lueurs dansent hors du sentier, insistantes. Ceux qui les suivent ne reviennent pas — vous ne les suivez PAS.' }],
        },
      ],
      ambush: { scene: { id: 'arene-route-embuscade' }, encounter: 'enc-embuscade' },
    },
    {
      id: 'route-basse',
      region: TERRES,
      a: { id: 'village' },
      b: { id: 'marais' },
      km: 12,
      points: [{ x: 54, y: 78 }, { x: 59, y: 71 }, { x: 65, y: 69 }],
      modes: ['pied'],
      ambush: { scene: { id: 'arene-route-embuscade' }, encounter: 'enc-embuscade' },
    },
  ],
};

// ── Garde-fous d'authoring (le gros de la validation vit dans les tests vitest) ─────────────
const ids = new Set();
for (const s of scenes) {
  if (ids.has(s.id)) throw new Error(`id de scène dupliqué : ${s.id}`);
  ids.add(s.id);
  const starts = s.entities.filter((e) => e.kind === 'heroStart');
  if (starts.length !== 1) throw new Error(`${s.id} : ${starts.length} heroStart (1 attendu)`);
}

return projectDoc({
  identite: { id: 'arene', label: 'L’Arène', icon: 'objet/arme', versionContenu: 1, maison: "bac à sable de combat authoré pour le jeu — aucun livre ne publie cette arène ; les créatures, armes et règles qu'elle compose portent chacune sa propre source" },
  scenes,
  worldMap,
  // Documents remis au joueur (#679), dans l'ordre des scènes qui les remettent.
  narratif: { ...emptyNarratif(), documents: [DOC_TITRE_DE_CHAMPION, DOC_STELE_DES_RUINES, DOC_JOURNAL_DU_PREVOT] },
});
}

/** Chemin de l'artefact écrit par le CLI — lu aussi par la garde byte-stable. */
export const OUT = join(dirname(fileURLToPath(import.meta.url)), 'arene-projet.json');

if (import.meta.main) {
  const doc = build();
  writeFileSync(OUT, JSON.stringify(doc, null, 1) + '\n');
  console.log(`arene-projet.json : ${doc.scenes.length} scènes, ${doc.worldMap.places.length} lieux, ${doc.worldMap.routes.length} routes.`);
}
