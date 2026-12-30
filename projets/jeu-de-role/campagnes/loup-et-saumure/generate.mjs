#!/usr/bin/env -S npx tsx
/**
 * Génère `projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json` (`projectDoc()` : paquet de projet au
 * schema courant, forme décidée par `documentDeProjet`).
 * Modelé sur `projets/jeu-de-role/campagnes/arene/generate.mjs` — RÉUTILISE `scene()`/`hero()`/`NPC()`/`P()`/`flowOf()`/
 * `flagWhen()`/`testNode()`/`poste()` de `projets/jeu-de-role/campagnes/lib.mjs` (IMPORT, zéro modification de ce fichier).
 *
 * `scene()` valide le corps des ennemis TERSE (`encounters[].enemies[]`) dans son catalogue (`corpsValide`) — un
 * `vehicule` de NAVIRE (`vehicles.json` : `cogue`/`langskip`/`loup-imperial`) passe (#218). Les entités-COQUE (Grimm/cogue/langskip) restent posées en `entities` BRUTES +
 * enrôlées via `encounters[].members` (ids explicites) car elles portent `crewIds`/`postes`/`upgrades`
 * (équipage exposé, artillerie montée, améliorations d'instance) — plus riche que le terse `enemies[]`.
 *
 * DÉMO du produit : chaque dénouement (refus de la jetée, lecture d'Intuition, démasquage de Kramer) a
 * une surface VISIBLE au moment (nœud de dialogue conditionnel `flagWhen`, ou modale `document`) — le
 * `journal` ne fait que doubler en archive (« personne ne lit le journal »). Les objectifs d'acte
 * (`setObjective`, id STABLE `ls-mission`) balisent chaque bascule ; `clearObjective` à l'épilogue.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scene, hero, NPC, P, flowOf, flagWhen, testNode, poste, resetIds, projectDoc, remetLeDocument } from '../lib.mjs';
import { dailyWaterLitres, effetDArgentDuGroupe, emptyNarratif } from '../../../../src/noyau/index.ts';

/** Construction PURE du document de projet : la SOURCE possède 100 % de la donnée de l'artefact
 *  (`projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json`), le CLI ci-dessous n'en est que la voie
 *  d'écriture. Rejouable à volonté dans un même process (toute séquence d'ids vit ICI ou est remise à
 *  zéro par `resetIds()`) — garde `projets/jeu-de-role/suites/generateurs-byte-stables.test.ts`. */
export function build() {
/** Documents remis au joueur (#679) — registre `narratif.documents` du paquet, dans l'ordre des scènes
 *  qui les remettent ; les Effects les désignent par `documentId` (`remetLeDocument`). */
const DOCUMENTS = {
  passerelle: { id: 'document-la-passerelle-du-grimm', titre: 'La passerelle du Grimm', prose: 'Le maître de quai croise les bras devant la passerelle. « Pas d’appareillage sans l’ordre du baron Köhler, capitaine. Voyez-le d’abord. »' },
  intuitionPercee: { id: 'document-votre-intuition', titre: 'Votre intuition', prose: 'Un éclair de calcul froid passe dans le regard de Dame Kramer, vite maîtrisé. Cette femme cache quelque chose — et ce n’est pas une simple affaire de fret.' },
  intuitionMuette: { id: 'document-votre-intuition-2', titre: 'Votre intuition', prose: 'Rien ne transparaît — une négociante comme une autre, en apparence.' },
  kramerDemasquee: { id: 'document-kramer-demasquee', titre: 'Kramer démasquée', prose: 'Elle craque. Ce n’est pas une négociante de Kislev, mais une initiée de Stromfels — c’est elle qui minait le Grimm depuis Salzenmund. Prise à découvert, elle n’a plus les mains libres : ses manigances cessent. L’équipage gronde.' },
  nuitDuChat: { id: 'document-la-nuit-du-chat', titre: 'La nuit du chat', prose: '« Une insomnie de plus, capitaine. La traversée est éprouvante pour tous. »' },
};
/** Poste d'artillerie ARMÉ (#241) : le `poste()` doté de son coffre (`coffre`, chaque munition du catalogue par son id, sa
 *  quantité) et de sa munition choisie, la première. MDG 57 l.45-59 */
function armedPoste(trappingId, side, coffre) {
  return { ...poste(trappingId, side), munitions: coffre, selectedAmmo: { id: Object.keys(coffre)[0] } };
}

// #241 — fond de cale du Grimm au départ, pour 43 personnes et 4 jours.
// MDG 76 l.9
const GRIMM_WATER_LITRES = dailyWaterLitres('mediane') * 43 * 4;

/** Entité-COQUE brute (navire = Combattant à PV, `vehicule` de `vehicles.json`) — chemin `entities` du
 *  MapSpec (jamais validé par `corpsValide`), cf. commentaire d'en-tête. `upgrades` = améliorations
 *  d'INSTANCE (`NavalTraitRef[]` : `{ id, value? }`, lues au spawn par `spawn.ts` puis par les Tests
 *  d'équipage de combat via `Combatant.upgrades`). */
function hull(id, ref, x, y, facing, label, crewIds, postes, upgrades) {
  return { id, kind: 'personnage', vehicule: { id: ref }, pos: { x, y }, facing, label, crewIds, postes, ...(upgrades ? { upgrades } : {}) };
}
/** Rangées ASCII d'une scène MER : `w`×`h` cases d'eau ('.') avec DEUX empreintes rectangulaires ('=')
 *  posées par coordonnées — construites par CODE (pas comptées à la main) pour éviter l'erreur de
 *  largeur de `parseAsciiRows` (chaque ligne DOIT faire exactement `w` caractères). */
function seaRows(w, h, footprints) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    const chars = new Array(w).fill('.');
    for (const f of footprints) if (y >= f.y && y < f.y + f.h) for (let x = f.x; x < f.x + f.w; x++) chars[x] = '=';
    rows.push(chars.join(''));
  }
  return rows;
}

/** Compétences NAVALES d'un marin représentant (MDG 72 l.34) : le Timonier tient la Voile, l'Artilleur la
 *  Poudre noire — de quoi que le navire MANŒUVRE et FASSE FEU à la couche Mer (Tests d'équipage). */
const HELM_SKILLS = [{ id: 'voile', value: 55 }, { id: 'ramer', value: 45 }];
const GUN_SKILLS = [{ id: 'projectiles', spec: 'poudre-noire', value: 55 }];

/** Membre d'équipage exposé (MDG 71-77) SANS ref de bestiaire dédiée (aucune créature générique
 *  « marin »/« matelot » au catalogue, cf. journal) : CustomStatblock minimal justifié (règle stricte 7 —
 *  omission documentée, pas un « MJ décide »). `skills` (optionnel) : compétences navales du représentant.
 *  `appearance` : descripteur d'apparence EXPLICITE de l'entité. */
function marinDuGrimm(id, x, y, label, skills, appearance) {
  return {
    id, kind: 'personnage', pos: { x, y }, label,
    appearance,
    statblock: {
      type: 'statblock',
      label,
      // Clés = `CharKey` (slugs pleins, #311/`src/engine/types.ts`) ∪ `M`/`B` (`CustomStatblock.char`).
      char: {
        M: 4,
        'capacite-de-combat': 35,
        'capacite-de-tir': 40,
        force: 33,
        endurance: 35,
        agilite: 30,
        dexterite: 30,
        intelligence: 30,
        'force-mentale': 30,
        sociabilite: 30,
        B: 12,
      },
      ...(skills ? { skills } : {}),
    },
  };
}

/** Objectif d'acte (surface « je fais quoi ? », #238) sur la pile `store.objectives`, keyé par id STABLE
 *  UNIQUE `ls-mission` : re-poser met à jour le texte et le remonte en tête (doc §10). */
const OBJ = (titre, desc) => ({ type: 'setObjective', id: 'ls-mission', titre, desc });

const KRAMER_APPEARANCE = { species: 'humains-reiklander', tenue: 'marchand', sex: 'F' };
const KOHLER_APPEARANCE = { species: 'humains-reiklander', tenue: 'noble', sex: 'M' };
const ALDO_APPEARANCE = { species: 'humains-reiklander', tenue: 'pretre', sex: 'M' };
const GRIET_APPEARANCE = { species: 'humains-reiklander', tenue: 'artiste', sex: 'F' };
// Équipage ADVERSE anonyme : tenue de fonction (matelot au gouvernail, servant de pièce).
const MARIN_APPEARANCE = { species: 'humains-reiklander', tenue: 'marin' };
const ARTILLEUR_APPEARANCE = { species: 'humains-reiklander', tenue: 'artilleur-de-navire' };

const scenes = [];

// ════════════════════════════════════════════════════════════════════════════════════════════
// Scène 0 — Salzenmund, le quai (Acte 0 : commission, armement, départ sous les auspices)
// ════════════════════════════════════════════════════════════════════════════════════════════
resetIds();
scenes.push(scene({
  id: 'ls-quai-salzenmund',
  label: 'Salzenmund — le quai de la Seconde Flotte',
  desc:
    "L'automne rend la Mer des Griffes mauvaise et le fret précieux. Le baron Ludolf Köhler attend sur le quai, " +
    "à côté du Grimm amarré. Frère Aldo bénit les départs ; Dame Kramer surveille le chargement de son fret ; " +
    "Griet accorde son luth.",
  meteo: { visibilite: { id: 'brouillard' } },
  base: 'sable',
  legend: { '~': 'eau', '=': 'planches' },
  rows: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '================',
    '~~~~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~~~~',
  ],
  // Trigger d'ARRIVÉE de RETOUR (patron obj-erengrad) : au premier pas sur le quai, si le fret a été livré
  // à Erengrad (`ls_fret_livre`), on bascule vers l'épilogue. Au DÉPART (Acte 0) le flag est absent → il ne
  // se déclenche pas : ce même quai sert l'ouverture ET la clôture, l'épilogue n'arrive qu'après la livraison.
  triggers: [
    {
      id: 'ls-retour-epilogue', rect: { x: 0, y: 0, w: 16, h: 8 }, once: true, when: flagWhen('ls_fret_livre'),
      flow: flowOf([{ type: 'transition', scene: { id: 'ls-epilogue-salzenmund' }, entry: 'retour' }]),
    },
  ],
  entities: [
    hero(2, 4),
    NPC('kohler', 5, 3, 'Baron Ludolf Köhler', { facing: 'S', dialogueId: { id: 'dlg-kohler' }, appearance: KOHLER_APPEARANCE }),
    NPC('aldo', 8, 3, 'Frère Aldo', { facing: 'S', dialogueId: { id: 'dlg-aldo' }, appearance: ALDO_APPEARANCE }),
    NPC('kramer', 11, 3, 'Dame Vasilika Kramer', { facing: 'S', dialogueId: { id: 'dlg-kramer' }, appearance: KRAMER_APPEARANCE }),
    NPC('griet', 5, 6, 'Griet', { facing: 'N', dialogueId: { id: 'dlg-griet' }, appearance: GRIET_APPEARANCE }),
    NPC('avitailleuse', 9, 6, 'Cambuse du port (rations/eau)', { facing: 'N', merchant: { merchantArchetype: { id: 'taverniere' } }, appearance: { species: 'humains-reiklander', tenue: 'bourgeois', sex: 'F' } }),
    NPC('armurier', 12, 6, 'Arsenal du port (munitions/pièces)', { facing: 'N', merchant: { merchantArchetype: { id: 'armurier' } }, appearance: { species: 'humains-reiklander', tenue: 'artisan', sex: 'M' } }),
    NPC('avitailleur', 13, 4, 'Chandelier du quai (eau, rations de mer, pièces, boulets)', { facing: 'S', merchant: { merchantArchetype: { id: 'avitailleur' } }, appearance: { species: 'humains-reiklander', tenue: 'bourgeois', sex: 'M' } }),
    P(2, 8, 'tonneau', {
      label: 'La jetée d’appareillage',
      usable: { actions: [{
        id: 'fouiller',
        flow: {
          kind: 'si', condition: flagWhen('ls_commission_acceptee'),
          alors: flowOf([{ type: 'openWorldMap' }]),
          // Refus VISIBLE (modale) : « personne ne lit le journal » — le maître de quai barre la passerelle.
          sinon: flowOf([remetLeDocument(DOCUMENTS.passerelle)]),
        },
        unique: true,
      }] },
    }),
  ],
  dialogues: [
    {
      id: 'dlg-kohler', start: { id: 'k1' },
      nodes: [
        {
          id: 'k1',
          desc:
            "« Capitaine. Le Grimm est vôtre pour cette traversée — porter à Erengrad une cargaison " +
            "d'armes, en rapporter de la laine kislevite avant les glaces. Voici votre lettre de mission, et " +
            "une avance de 40 couronnes. Dame Kramer voyage avec vous : sa cargaison, sa cabine, son contrat. " +
            "Les trois pièces du Grimm sont servies, soutes garnies de poudre et de boulets pour la traversée ; " +
            "mais le fond de cale est avitaillé au minimum — le chandelier du quai vous vendra l'eau et les vivres du voyage. »",
          choix: [
            {
              id: 'accepter-commission',
              label: 'Accepter la commission (40 CO, le Grimm à quai)',
              when: { kind: 'flag', expr: '!ls_commission_acceptee' },
              flow: flowOf([
                effetDArgentDuGroupe({ gold: 40 }),
                // saboteurDR: -2 [maison] — le sabotage discret de l'affréteuse Kramer pèse sur les Tests
                // d'équipage de COMBAT dès le départ (MDG 72 l.40-42), posé par cette MÊME commission qui
                // embarque Kramer à bord. Levé au démasquage (nuit du chat) via `adjustVessel { saboteurDR: 0 }`.
                // crew : roster SALARIÉ du Grimm, Loup impérial de 55 m, grand navire (paie hebdo `tickCampaignVesselWeek`, `crew-roles.json`). MDG 54 l.98, MDG 55 l.17-24 ; #216
                {
                  type: 'setVessel', navire: { id: 'loup-imperial' }, label: 'Le Grimm',
                  morale: 75, hullCurrent: 180, hullMax: 180, saboteurDR: -2, waterLitres: GRIMM_WATER_LITRES,
                  crew: [
                    { role: 'navigateur', count: 1 },
                    { role: 'chirurgien', count: 1 },
                    { role: 'cuisinier', count: 1 },
                    { role: 'chansonnier', count: 1 },
                    { role: 'vigie', count: 1 },
                    { role: 'mousse', count: 25 },
                  ],
                },
                { type: 'setFlag', flag: 'ls_commission_acceptee' },
                OBJ('Livrer le fret à Erengrad', 'Livrer le fret de Dame Kramer à Erengrad avant les glaces.'),
                { type: 'journal', desc: 'Le Grimm est à vous. Trente marins pour cinquante places, de quoi tenir la voilure et pas un bras de plus, et une avance qui ne couvre pas le carénage.' },
              ]),
              next: { id: 'k1' },
            },
            {
              id: 'demander-financer-carenage',
              label: 'Lui demander de financer le carénage (60 CO)',
              next: { id: 'k-careene' },
            },
            {
              id: 'prendre-conge',
              label: 'Prendre congé',
              when: { kind: 'flag', expr: 'ls_commission_acceptee' },
              flow: flowOf([{ type: 'endDialogue' }]),
            },
          ],
        },
        {
          id: 'k-careene',
          desc: '« L’avance de 40 couronnes est tout ce que la Seconde Flotte peut avancer, capitaine. Le reste sort de votre poche — ou vous partez sale, et vous traînerez la salissure dans chaque manœuvre. »',
          choix: [{ id: 'revenir-commission', label: 'Revenir à la commission', next: { id: 'k1' } }],
        },
      ],
    },
    {
      id: 'dlg-aldo', start: { id: 'a1' },
      nodes: [
        {
          id: 'a1',
          desc:
            "« Un navire qui appareille sans la bénédiction de Manann navigue nu, capitaine. Un petit sacrifice, " +
            "et je bénis la coque. »",
          choix: [
            {
              id: 'demander-benediction-navire',
              // Aldo est prêtre initié et sans Point de Péché (texte de présentation) — sa propre bénédiction,
              // sans offrande du capitaine, mappe sur le facteur « prêtre à bord sans péché » (jauges.json,
              // id `pretre-sans-peche`).
              label: 'Demander la bénédiction du navire',
              flow: flowOf([
                { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, facteur: { id: 'pretre-sans-peche' } }] },
                { type: 'setFlag', flag: 'ls_benediction_aldo' },
              ]),
              next: { id: 'a-benediction' },
            },
            {
              id: 'faire-petit-sacrifice',
              label: 'Faire un petit sacrifice (une pièce jetée à la mer)',
              flow: flowOf([effetDArgentDuGroupe({ gold: -1 }), { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, facteur: { id: 'petit-sacrifice' } }] }]),
              next: { id: 'a-petit' },
            },
            {
              id: 'faire-sacrifice-moyen',
              label: 'Faire un sacrifice moyen (une gemme de votre bourse)',
              flow: flowOf([effetDArgentDuGroupe({ gold: -20 }), { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, facteur: { id: 'sacrifice-moyen' } }] }]),
              next: { id: 'a-moyen' },
            },
            {
              id: 'faire-grand-sacrifice',
              label: 'Faire un grand sacrifice (une vache entière, la moitié des provisions)',
              flow: flowOf([effetDArgentDuGroupe({ gold: -50 }), { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, facteur: { id: 'grand-sacrifice' } }] }]),
              next: { id: 'a-grand' },
            },
            { id: 'demander-origine-ordre', label: 'Lui demander l’origine de son ordre', next: { id: 'a-origine' } },
            { id: 'saluer', label: 'Le saluer', flow: flowOf([{ type: 'endDialogue' }]) },
          ],
        },
        {
          id: 'a-benediction',
          desc: 'Frère Aldo asperge la proue d’eau de mer et prie Manann à voix basse. L’équipage se signe. « La coque est bénie, capitaine. Manann veille. »',
          choix: [{ id: 'remercier', label: 'Le remercier', next: { id: 'a1' } }],
        },
        {
          id: 'a-petit',
          desc: 'Une pièce tombe dans l’écume. Aldo hoche la tête, satisfait. « Manann prend note, capitaine. »',
          choix: [{ id: 'revenir', label: 'Revenir', next: { id: 'a1' } }],
        },
        {
          id: 'a-moyen',
          desc: 'La gemme disparaît sous les vagues. « Un sacrifice qui compte, capitaine. Manann s’en souviendra. »',
          choix: [{ id: 'revenir', label: 'Revenir', next: { id: 'a1' } }],
        },
        {
          id: 'a-grand',
          desc: 'La vache est jetée par-dessus bord avec la moitié des provisions. L’équipage retient son souffle — puis Aldo sourit. « Manann ne vous oubliera pas. »',
          choix: [{ id: 'revenir', label: 'Revenir', next: { id: 'a1' } }],
        },
        {
          id: 'a-origine',
          desc: '« J’ai prêché sur tous les quais de la Mer des Griffes, capitaine. Je connais le Requin — Stromfels, le dieu des naufrageurs — mieux que je ne le voudrais. On ne le paie pas : on le nourrit. »',
          choix: [{ id: 'revenir', label: 'Revenir', next: { id: 'a1' } }],
        },
      ],
    },
    {
      id: 'dlg-kramer', start: { id: 'kr1' },
      nodes: [
        {
          id: 'kr1',
          desc:
            "« Ma cargaison est dans la cale, capitaine, et j'entends qu'elle y reste jusqu'à Erengrad. »",
          choix: [
            { id: 'enquerir-fret', label: 'S’enquérir du fret', next: { id: 'kr-fret' } },
            {
              id: 'observer-discretement',
              label: 'L’observer discrètement',
              flow: testNode(
                { skill: { id: 'intuition' }, difficulty: 'difficile', label: 'Intuition — quelque chose cloche chez Kramer', stake: { authored: 'Percer le masque de Dame Kramer : vous la soupçonnez pour la suite du voyage ; raté, elle passe pour une négociante ordinaire.' } },
                // Révélation VISIBLE au moment (modale document) + flag + archive au journal.
                [
                  { type: 'setFlag', flag: 'ls_kramer_soupconnee' },
                  remetLeDocument(DOCUMENTS.intuitionPercee),
                  { type: 'journal', desc: 'Intuition : Dame Kramer cache quelque chose.' },
                ],
                [remetLeDocument(DOCUMENTS.intuitionMuette)],
              ),
              next: { id: 'kr1' },
            },
            { id: 'laisser-affaires', label: 'La laisser à ses affaires', flow: flowOf([{ type: 'endDialogue' }]) },
          ],
        },
        {
          id: 'kr-fret',
          desc: '« Des étoffes, des piécettes d’ambre. Rien qui vous regarde, capitaine. »',
          choix: [{ id: 'revenir', label: 'Revenir', next: { id: 'kr1' } }],
        },
      ],
    },
    {
      id: 'dlg-griet', start: { id: 'g1' },
      nodes: [
        {
          id: 'g1',
          desc: "« Une chanson pour la route, capitaine ? »",
          choix: [
            // Après écoute, le choix ne reboucle plus à l'identique : la réplique change (flag ls_chant_griet).
            { id: 'ecouter-chanson', label: 'Écouter sa chanson', when: { kind: 'flag', expr: '!ls_chant_griet' }, flow: flowOf([{ type: 'setFlag', flag: 'ls_chant_griet' }]), next: { id: 'g-chant' } },
            { id: 'demander-autre-air', label: 'Lui demander un autre air', when: { kind: 'flag', expr: 'ls_chant_griet' }, next: { id: 'g-chant-encore' } },
            { id: 'saluer', label: 'La saluer', flow: flowOf([{ type: 'endDialogue' }]) },
          ],
        },
        {
          id: 'g-chant',
          // Narration VISIBLE : le refrain répond (le vrai effet « Camarades d'équipage »/« Jacques Bret »
          // est un buff de DR de COMBAT — inexprimable à quai, cf. journal d'authoring).
          desc: 'Griet entonne « Jacques Bret a rencontré notre acier ». Le refrain court de bouche en bouche ; les gabiers tapent du pied sur le pont et reprennent en chœur.',
          choix: [{ id: 'applaudir', label: 'Applaudir', next: { id: 'g1' } }],
        },
        {
          id: 'g-chant-encore',
          desc: '« Toujours la même rengaine ? » Elle rit et enchaîne une complainte plus douce, pour ceux qui restent à quai.',
          choix: [{ id: 'saluer', label: 'La saluer', next: { id: 'g1' } }],
        },
      ],
    },
  ],
  entryPoints: { retour: { x: 2, y: 4 } },
}));

// ════════════════════════════════════════════════════════════════════════════════════════════
// Scène 1 — L'aller : la Dent de Manann (combat naval d'artillerie, Acte I scène 1.3)
// ════════════════════════════════════════════════════════════════════════════════════════════
resetIds();
scenes.push(scene({
  id: 'ls-abordage-cogue',
  label: 'La Dent de Manann — voile noire sous le vent (J4)',
  // MDG 79 l.68
  desc:
    "La cogue pirate intercepte le Grimm en haute mer. Sommation complète : fouille " +
    "de cale et pillage, PUIS un prisonnier à sacrifier à Stromfels. Frère Aldo nomme l'ennemi à voix haute.",
  meteo: { visibilite: { id: 'brouillard' } },
  base: 'eau',
  legend: { '=': 'planches' },
  // COUCHE MER (10 m/case, MDG 65 l.11 : 1 point de Distance = 10 m → 1 case ; portées 50/75/150 m = 5/7,5/15
  // cases). Le combat se joue en NAVIRE-UNITÉ (équipage passager, tour de coque, Bordée) : l'IA de coque
  // (`runShipAI`) manœuvre la Dent de Manann pour aligner sa bordée puis fait feu ; le joueur joue le tour du Grimm.
  // Les coques s'ouvrent à ~150 m (15 cases) : l'approche se JOUE sur plusieurs Rounds.
  metresPerTile: 10,
  rows: seaRows(24, 14, []),
  entities: [
    hero(3, 7),
    hull('grimm', 'loup-imperial', 3, 7, 'E', 'Le Grimm', ['aldo-crew', 'griet-crew'],
      [armedPoste('canon-moyen', 'tribord', { 'boulet-et-poudre': 12, 'mitraille-et-poudre': 4 }),
       armedPoste('canon-moyen', 'babord', { 'boulet-et-poudre': 12, 'mitraille-et-poudre': 4 }),
       armedPoste('pierrier', 'proue', { 'balles-et-poudre-pierrier': 16 })]),
    marinDuGrimm('aldo-crew', 3, 6, 'Frère Aldo (équipage exposé)', HELM_SKILLS, ALDO_APPEARANCE),
    marinDuGrimm('griet-crew', 3, 8, 'Griet (équipage exposé)', GUN_SKILLS, GRIET_APPEARANCE),
    // Dent de Manann — passagers : les pirates + le chef (hors ordre/rendu à la Mer) ET des marins représentants
    // compétents (barreur/canonnier) pour que la coque manœuvre et fasse feu. Deux bordées + chasse de proue.
    hull('cogue', 'cogue', 18, 7, 'O', 'La Dent de Manann', ['pirate-1', 'pirate-2', 'chef-cogue', 'cogue-helm', 'cogue-gun'],
      [armedPoste('canon-moyen', 'tribord', { 'boulet-et-poudre': 12 }),
       armedPoste('canon-moyen', 'babord', { 'boulet-et-poudre': 12 }),
       armedPoste('canon-moyen', 'proue', { 'boulet-et-poudre': 8 })]),
    { id: 'pirate-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 18, y: 6 }, label: 'Pirate' },
    { id: 'pirate-2', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 18, y: 8 }, label: 'Pirate' },
    { id: 'chef-cogue', kind: 'personnage', creature: { id: 'jaego-roth' }, pos: { x: 19, y: 7 }, label: 'Le chef de la Dent de Manann' },
    marinDuGrimm('cogue-helm', 18, 5, 'Barreur de la Dent de Manann', HELM_SKILLS, MARIN_APPEARANCE),
    marinDuGrimm('cogue-gun', 18, 9, 'Canonnier de la Dent de Manann', GUN_SKILLS, ARTILLEUR_APPEARANCE),
  ],
  encounters: [
    {
      id: 'enc-cogue',
      butinDesVaincus: true,
      // Surprise NAVALE → avantage de POSITION (couche Mer : pas d'État Surpris sur une coque) : si la vigie n'a
      // pas repéré la voile (Perception ratée → `noSurprise:false`), la Dent de Manann surgit plus PRÈS, bordée
      // déjà alignée (`applyNavalSurprisePosition`). Repérée → placement authoré (~150 m, aucun avantage).
      surprise: 'groupe',
      // Reddition à mi-coque (#215) : la Dent de Manann amène son pavillon quand la coque `cogue` tombe
      // à 50 % de ses Blessures ou moins — la victoire se déclenche à la reddition, pas au naufrage.
      victoryCondition: { type: 'woundsThreshold', targetId: { id: 'cogue' }, atOrBelowPercent: 50 },
      members: [
        { entityId: { id: 'grimm' }, camp: 'groupe', navireDeCampagne: true },
        { entityId: { id: 'aldo-crew' }, camp: 'groupe' },
        { entityId: { id: 'griet-crew' }, camp: 'groupe' },
        { entityId: { id: 'cogue' }, camp: 'ennemis' },
        { entityId: { id: 'pirate-1' }, camp: 'ennemis' },
        { entityId: { id: 'pirate-2' }, camp: 'ennemis' },
        { entityId: { id: 'chef-cogue' }, camp: 'ennemis' },
        { entityId: { id: 'cogue-helm' }, camp: 'ennemis' },
        { entityId: { id: 'cogue-gun' }, camp: 'ennemis' },
      ],
      onVictory: flowOf([
        { type: 'setFlag', flag: 'ls_cogue_vaincue' },
        { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 150 }] },
        effetDArgentDuGroupe({ gold: 15 }),
        OBJ('Rallier Erengrad avec le fret', 'Rallier Erengrad avec le fret — la Dent de Manann écartée.'),
        { type: 'journal', desc: 'La Dent de Manann amène son pavillon à mi-coque — la cogue se rend. Des épaves flottent : Séquestre à faire valoir à quai.' },
        // Pas de transition en dur : l'abordage n'est qu'une INTERRUPTION de la traversée. Le combat gagné,
        // le voyage REPREND (bouton carte « voyage interrompu ») vers SA destination (Erengrad) — accostage
        // naturel (relâche à terre, événement de port). Le sens du trajet décide de la destination, jamais l'ennemi.
      ]),
    },
  ],
  entryPoints: { arrivee: { x: 3, y: 7 } },
}));

// ════════════════════════════════════════════════════════════════════════════════════════════
// Scène 2 — Erengrad, l'escale (Acte II)
// ════════════════════════════════════════════════════════════════════════════════════════════
resetIds();
scenes.push(scene({
  id: 'ls-quai-erengrad',
  label: 'Erengrad — le port kislevite',
  // MDG 81 l.132-195
  desc:
    "Erengrad (Taille 4, Richesse 4, surplus Laine +1). Négoce, rumeurs, et une nuit où " +
    "le chat du bord tombe malade.",
  meteo: { temps: { id: 'neige' } },
  base: 'sable',
  legend: { '~': 'eau', '=': 'planches' },
  rows: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '================',
    '~~~~~~~~~~~~~~~~',
  ],
  // Objectif d'acte II posé à l'ARRIVÉE (premier pas sur le quai — `checkTriggers` sur le rect de scène).
  // Le même pas pose `ls_fret_livre` : le fret d'armes de Köhler EST livré en atteignant Erengrad — flag
  // qui gâche (gate) l'épilogue de retour à Salzenmund (« l'épilogue n'arrive qu'après la livraison »).
  triggers: [
    { id: 'obj-erengrad', rect: { x: 0, y: 0, w: 16, h: 8 }, once: true, flow: flowOf([
      { type: 'setFlag', flag: 'ls_fret_livre' },
      OBJ('Vendre la laine kislevite', 'Vendre la laine kislevite et découvrir qui en veut à la cargaison.'),
    ]) },
  ],
  entities: [
    hero(2, 4),
    NPC('docker', 7, 3, 'Docker du port', { facing: 'S', dialogueId: { id: 'dlg-rumeur-olg' }, appearance: { species: 'humains-reiklander', tenue: 'debardeur', sex: 'M' } }),
    NPC('kramer-erengrad', 11, 3, 'Dame Vasilika Kramer', { facing: 'S', dialogueId: { id: 'dlg-kramer-nuit-du-chat' }, appearance: KRAMER_APPEARANCE }),
    NPC('charpentier', 9, 6, 'Charpentier de bord', { facing: 'N', dialogueId: { id: 'dlg-reparation' }, appearance: { species: 'humains-reiklander', tenue: 'artisan', sex: 'M' } }),
    P(2, 7, 'tonneau', {
      label: 'Reprendre la mer vers Salzenmund',
      usable: { actions: [{ id: 'fouiller', flow: flowOf([OBJ('Ramener le Grimm à Salzenmund', 'Ramener le Grimm et sa cargaison à Salzenmund.'), { type: 'openWorldMap' }]), unique: true }] },
    }),
  ],
  dialogues: [
    {
      id: 'dlg-rumeur-olg', start: { id: 'r1' },
      nodes: [{
        id: 'r1',
        desc:
          "« Vous naviguez vers Salzenmund ? Faites gaffe à Olg Blóðsalt — un skaeling qui « boit la saumure » " +
          "et écume la route avec son langskip. La guilde marchande a mis une prime sur sa tête. »",
        choix: [{ id: 'merci-pour-avertissement', label: 'Merci pour l’avertissement', flow: flowOf([{ type: 'setFlag', flag: 'ls_rumeur_olg' }, { type: 'endDialogue' }]) }],
      }],
    },
    {
      id: 'dlg-kramer-nuit-du-chat', start: { id: 'nc1' },
      nodes: [{
        id: 'nc1',
        desc:
          "Au matin de l'appareillage, le chat du bord est malade et un albatros mort est cloué au beaupré. " +
          "Kramer était « à terre toute la nuit ».",
        choix: [
          {
            id: 'interroger-sur-nuit',
            label: 'L’interroger sur sa nuit',
            flow: testNode(
              { skill: { id: 'intuition' }, difficulty: 'difficile', label: 'Intuition — la nuit du chat', stake: { authored: 'La coincer sur son alibi : démasquée, le sabotage du Grimm cesse ; raté, elle garde les mains libres et le navire continue de souffrir.' } },
              // Démasquage : dénouement VISIBLE (document) + le sabotage CESSE (adjustVessel { saboteurDR: 0 }
              // — patch INCRÉMENTAL, la coque/l'Humeur/le Moral accumulés depuis le départ sont préservés, #233).
              [
                { type: 'setFlag', flag: 'ls_kramer_demasquee' },
                { type: 'adjustVessel', saboteurDR: 0 },
                remetLeDocument(DOCUMENTS.kramerDemasquee),
                { type: 'journal', desc: 'Dame Kramer démasquée : initiée de Stromfels, saboteuse. Le sabotage cesse.' },
              ],
              [remetLeDocument(DOCUMENTS.nuitDuChat)],
            ),
            next: { id: 'nc1' },
          },
          { id: 'laisser-tranquille', label: 'La laisser tranquille', flow: flowOf([{ type: 'endDialogue' }]) },
        ],
      }],
    },
    {
      id: 'dlg-reparation', start: { id: 'rp1' },
      nodes: [{
        id: 'rp1',
        desc: "« Calfeutrons la coque avant de reprendre la mer, capitaine — la traversée l'a mise à mal. »",
        choix: [
          {
            id: 'superviser-reparation',
            label: 'Superviser la réparation',
            // MDG 69 l.13
            flow: flowOf([{ type: 'extendedTest', skill: { id: 'metier', spec: 'charpentier' }, difficulty: 'complexe', label: 'Réparation temporaire du Grimm', drCible: 5, flag: 'ls_coque_reparee' }]),
            next: { id: 'rp1' },
          },
          { id: 'plus-tard', label: 'Plus tard', flow: flowOf([{ type: 'endDialogue' }]) },
        ],
      }],
    },
  ],
  entryPoints: { arrivee: { x: 2, y: 4 } },
}));

// ════════════════════════════════════════════════════════════════════════════════════════════
// Scène 3 — Le retour : Olg Blóðsalt attaque (Acte III, climax scène 3.2)
// ════════════════════════════════════════════════════════════════════════════════════════════
resetIds();
scenes.push(scene({
  id: 'ls-abordage-olg',
  label: 'Rames dans l’eau ! — le Serpent-de-Sel attaque (banc de Norden, J10-J11)',
  desc:
    "Au petit matin, le langskip d'Olg Blóðsalt fond sur le Grimm chargé de laine. Poursuite, feu de chasse, " +
    "collision, abordage — le morceau de bravoure de la traversée.",
  // MDG 63 l.3-11
  meteo: { precipitations: { id: 'tres-abondantes' }, temperature: { id: 'froide' }, visibilite: { id: 'brume' }, vent: { id: 'vent-violent' } },
  base: 'eau',
  legend: { '=': 'planches' },
  // COUCHE MER (10 m/case) : duel de coques NAVIRE-UNITÉ. Le langskip d'Olg (rapide, M6 aux avirons) FOND sur le
  // Grimm : l'IA de coque (`runShipAI`) ferme la distance et lâche ses bordées ; le joueur joue le tour du Grimm.
  // Poursuite, feu de chasse et collision (éperonnage) se jouent en Distance-points (1 case = 10 m). Cf. scène 1.
  metresPerTile: 10,
  rows: seaRows(24, 14, []),
  entities: [
    hero(3, 7),
    hull('grimm2', 'loup-imperial', 3, 7, 'E', 'Le Grimm', ['aldo-crew-2', 'griet-crew-2'],
      [armedPoste('canon-moyen', 'tribord', { 'boulet-et-poudre': 12, 'mitraille-et-poudre': 4 }),
       armedPoste('canon-moyen', 'babord', { 'boulet-et-poudre': 12, 'mitraille-et-poudre': 4 }),
       armedPoste('pierrier', 'poupe', { 'balles-et-poudre-pierrier': 16 })]),
    marinDuGrimm('aldo-crew-2', 3, 6, 'Frère Aldo (équipage exposé)', HELM_SKILLS, ALDO_APPEARANCE),
    marinDuGrimm('griet-crew-2', 3, 8, 'Griet (équipage exposé)', GUN_SKILLS, GRIET_APPEARANCE),
    // Le Serpent-de-Sel : Proue-idole de Stromfels (amélioration d'INSTANCE, #221) + Bélier de proue par sa
    // culture d'abordage. Passagers : les Norses + Olg (hors ordre/rendu) ET des marins représentants compétents.
    hull('serpent-de-sel', 'langskip', 18, 7, 'O', 'Le Serpent-de-Sel', ['norse-1', 'norse-2', 'olg', 'serpent-helm', 'serpent-gun'],
      [armedPoste('canon-moyen', 'tribord', { 'boulet-et-poudre': 10 }),
       armedPoste('canon-moyen', 'babord', { 'boulet-et-poudre': 10 }),
       armedPoste('canon-moyen', 'proue', { 'boulet-et-poudre': 8 })],
      [{ id: 'proue-idole-de-stromfels' }]),
    { id: 'norse-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 18, y: 6 }, label: 'Norse' },
    { id: 'norse-2', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 18, y: 8 }, label: 'Norse' },
    { id: 'olg', kind: 'personnage', creature: { id: 'olg-blodsalt' }, pos: { x: 19, y: 7 }, label: 'Olg Blóðsalt', inventaire: { 'hache-d-armes': false } },
    marinDuGrimm('serpent-helm', 18, 5, 'Barreur du Serpent-de-Sel', HELM_SKILLS, MARIN_APPEARANCE),
    marinDuGrimm('serpent-gun', 18, 9, 'Canonnier du Serpent-de-Sel', GUN_SKILLS, ARTILLEUR_APPEARANCE),
  ],
  encounters: [
    {
      id: 'enc-olg',
      butinDesVaincus: true,
      // Surprise navale = avantage de POSITION (couche Mer, cf. scène 1) : Perception ratée → le langskip surgit
      // plus près, bordée alignée ; repéré → ~150 m sans avantage.
      surprise: 'groupe',
      // Reddition à mi-coque (#215), comme la Dent de Manann : le Serpent-de-Sel amène son pavillon quand
      // la coque `serpent-de-sel` tombe à 50 % de ses Blessures ou moins — la victoire = la reddition (texte VRAI),
      // pas le naufrage. `targetId` référence la coque ENNEMIE réelle enrôlée dans cette scène.
      victoryCondition: { type: 'woundsThreshold', targetId: { id: 'serpent-de-sel' }, atOrBelowPercent: 50 },
      members: [
        { entityId: { id: 'grimm2' }, camp: 'groupe', navireDeCampagne: true },
        { entityId: { id: 'aldo-crew-2' }, camp: 'groupe' },
        { entityId: { id: 'griet-crew-2' }, camp: 'groupe' },
        { entityId: { id: 'serpent-de-sel' }, camp: 'ennemis' },
        { entityId: { id: 'norse-1' }, camp: 'ennemis' },
        { entityId: { id: 'norse-2' }, camp: 'ennemis' },
        { entityId: { id: 'olg' }, camp: 'ennemis' },
        { entityId: { id: 'serpent-helm' }, camp: 'ennemis' },
        { entityId: { id: 'serpent-gun' }, camp: 'ennemis' },
      ],
      threat: { camp: 'ennemis', tier: 'dangereuse' },
      onVictory: flowOf([
        { type: 'setFlag', flag: 'ls_olg_vaincu' },
        { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 250 }] },
        effetDArgentDuGroupe({ gold: 40 }),
        { type: 'journal', desc: 'Olg Blóðsalt tombe. Le Serpent-de-Sel amène pavillon — la prise à armer, ~40 survivants à répartir sur deux coques.' },
        // Pas de transition en dur : l'abordage n'INTERROMPT que la traversée. Le voyage REPREND vers SA
        // destination (Salzenmund) et accoste ; l'épilogue se joue à l'ARRIVÉE au quai, gaté par la livraison
        // du fret (`ls_fret_livre`, trigger de `ls-quai-salzenmund`) — jamais court-circuité par l'aller.
      ]),
    },
  ],
  entryPoints: { arrivee: { x: 3, y: 7 } },
}));

// ════════════════════════════════════════════════════════════════════════════════════════════
// Scène 4 — Salzenmund, l'épilogue (J13)
// ════════════════════════════════════════════════════════════════════════════════════════════
resetIds();
scenes.push(scene({
  id: 'ls-epilogue-salzenmund',
  label: 'Salzenmund — le retour (J13)',
  desc: "Les parts, le chantier, le conseil final. Köhler regarde la prise avec des yeux gourmands.",
  base: 'sable',
  legend: { '~': 'eau', '=': 'planches' },
  rows: [
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '==============',
    '~~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~~',
  ],
  entities: [
    hero(2, 3),
    NPC('kohler-epilogue', 6, 3, 'Baron Ludolf Köhler', { facing: 'S', dialogueId: { id: 'dlg-epilogue' }, appearance: KOHLER_APPEARANCE }),
  ],
  dialogues: [
    {
      id: 'dlg-epilogue', start: { id: 'e1' },
      nodes: [{
        id: 'e1',
        desc: "« La Seconde Flotte manque de coques, capitaine. La prise du Serpent-de-Sel est à vendre ? »",
        choix: [
          {
            id: 'toucher-solde-mission',
            label: 'Toucher la solde de la mission (parts + prime)',
            when: { kind: 'flag', expr: '!ls_solde_versee' },
            flow: flowOf([
              effetDArgentDuGroupe({ gold: 60 }),
              { type: 'setFlag', flag: 'ls_solde_versee' },
              { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 100 }] },
              { type: 'clearObjective' }, // fin d'acte : la pile d'objectifs de la campagne est vidée
              { type: 'journal', desc: 'Köhler verse la solde et la prime d’Olg. Le chantier attend le Grimm — carénage enfin, critiques réparés.' },
            ]),
            next: { id: 'e1' },
          },
          { id: 'prendre-conge', label: 'Prendre congé', flow: flowOf([{ type: 'endDialogue' }]) },
        ],
      }],
    },
  ],
  entryPoints: { retour: { x: 2, y: 3 } },
}));

// ── Carte du monde ──────────────────────────────────────────────────────────────────────────
const worldMap = {
  id: 'carte-loup-et-saumure',
  label: 'La Mer des Griffes — Salzenmund ⇄ Erengrad',
  // MDG 81 l.143, l.152 ; EDOC 050 l.9 ; ADE I 05 l.33
  regions: [
    { id: 'nordland', label: 'Nordland', savoir: 'nordland', provenanceDuSavoir: { source: { book: 'ennemi-dans-l-ombre-compagnon', page: 31 } },
      milieux: ['foret', 'regions-cotieres', 'marais-tempere'], provenanceDesMilieux: { source: { book: 'archives-de-l-empire-1', page: 8 } }, etendue: 'grande-province', provenanceDeLEtendue: { maison: 'le Nordland, grande province de l’Empire' } },
    { id: 'kislev', label: 'Kislev', milieux: ['regions-cotieres'], provenanceDesMilieux: { maison: 'le littoral d’Erengrad, port de la mer des Griffes, valeur d’adaptation' }, etendue: 'grande-province', provenanceDeLEtendue: { maison: 'tout un pays, valeur d’adaptation' }, savoir: 'Kislev', provenanceDuSavoir: { maison: 'Erengrad est un port de Kislev.' } },
  ],
  places: [
    {
      id: 'salzenmund', region: { id: 'nordland' }, label: 'Salzenmund', pos: { x: 25, y: 60 }, scene: { id: 'ls-quai-salzenmund' }, motif: 'lieu/port',
      backdrop: { id: 'port' }, // #371
      port: { navalPort: { id: 'salzenmund' } }, // #217 — Taille/Richesse/Production/Surplus/Demande RAW coulent du catalogue
      // `temple` : `naval-ports.json#salzenmund.desc` (MDG 81 l.143) — Frère Aldo (NPC de la scène) l'incarne (bénédiction du départ, #360).
      services: [
        { id: 'auberge', kind: { id: 'auberge' }, label: 'Auberge du Port' },
        { id: 'forgeron', kind: { id: 'forgeron' }, label: 'Arsenal du Port' },
        { id: 'temple', kind: { id: 'temple' }, dieu: { id: 'manann' }, label: 'Temple de Manann' },
      ],
      // POI (#345 phase 5, densifié #360) : onglet Plan du hub — services réels du quai, cliquables sur le plan, nommés par
      // leur établissement (#4277).
      poi: [
        { id: 'salzenmund-auberge', pos: { x: 30, y: 45 }, service: { id: 'auberge' } },
        { id: 'salzenmund-forgeron', pos: { x: 62, y: 60 }, service: { id: 'forgeron' } },
        { id: 'salzenmund-temple', pos: { x: 48, y: 30 }, service: { id: 'temple' } },
        { id: 'salzenmund-port', pos: { x: 15, y: 70 }, service: { id: 'port' } },
      ],
    },
    {
      id: 'erengrad', region: { id: 'kislev' }, label: 'Erengrad', pos: { x: 78, y: 20 }, scene: { id: 'ls-quai-erengrad' }, motif: 'lieu/port',
      backdrop: { id: 'port' },
      port: { navalPort: { id: 'erengrad' } }, // #217
      // `guilde` : la guilde marchande d'Erengrad (dlg-rumeur-olg, prime sur Olg Blóðsalt) ; `chantier` :
      // `naval-ports.json#erengrad.surplus` (MDG 81 l.152) — le Charpentier de bord (NPC de la scène, réparation du Grimm) l'incarne (#360).
      services: [
        { id: 'auberge', kind: { id: 'auberge' }, label: 'Auberge du Quai' },
        { id: 'guilde', kind: { id: 'guilde' }, label: 'Guilde marchande' },
        { id: 'chantier', kind: { id: 'chantier' } },
      ],
      poi: [
        { id: 'erengrad-auberge', pos: { x: 40, y: 50 }, service: { id: 'auberge' } },
        { id: 'erengrad-port', pos: { x: 20, y: 70 }, service: { id: 'port' } },
        { id: 'erengrad-guilde', pos: { x: 60, y: 25 }, service: { id: 'guilde' } },
        { id: 'erengrad-chantier', pos: { x: 75, y: 55 }, service: { id: 'chantier' } },
      ],
    },
  ],
  routes: [
    {
      // Route de l'ALLER, À SENS UNIQUE (`from` Salzenmund) : elle n'est offerte au clic QUE depuis
      // Salzenmund (`routesFrom`) — le joueur y rencontre DÉTERMINISTEMENT la Dent de Manann, jamais Olg.
      id: 'route-salzenmund-erengrad-aller', from: { id: 'salzenmund' },
      a: { id: 'salzenmund' }, b: { id: 'erengrad' }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'nord',
      ambush: { scene: { id: 'ls-abordage-cogue' }, encounter: 'enc-cogue' },
    },
    {
      // Route du RETOUR, À SENS UNIQUE (`from` Erengrad) : offerte QUE depuis Erengrad — le retour porte
      // DÉTERMINISTEMENT l'embuscade d'Olg. Deux routes entre les mêmes ports, mais discernables par le SENS :
      // depuis chaque port, une seule est cliquable, donc l'embuscade tirée ne dépend plus du hasard du clic.
      id: 'route-salzenmund-erengrad-retour', from: { id: 'erengrad' },
      a: { id: 'salzenmund' }, b: { id: 'erengrad' }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'sud',
      ambush: { scene: { id: 'ls-abordage-olg' }, encounter: 'enc-olg' },
    },
  ],
};

// ── Garde-fous d'authoring (patron `projets/jeu-de-role/campagnes/arene/generate.mjs`) ───────────────────────────
const ids = new Set();
for (const s of scenes) {
  if (ids.has(s.id)) throw new Error(`id de scène dupliqué : ${s.id}`);
  ids.add(s.id);
  const starts = s.entities.filter((e) => e.kind === 'heroStart');
  if (starts.length !== 1) throw new Error(`${s.id} : ${starts.length} heroStart (1 attendu)`);
}

return projectDoc({
  identite: { id: 'loup-et-saumure', label: 'Le Loup et la Saumure', icon: 'voyage/ancre', versionContenu: 1, maison: "scénario naval authoré pour le jeu — aucun livre ne le publie (mesuré : absent de `Source/`) ; il compose des règles de la Mer des Griffes, qui portent leur source à leur foyer" },
  scenes,
  worldMap,
  narratif: { ...emptyNarratif(), documents: Object.values(DOCUMENTS) },
});
}

/** Chemin de l'artefact écrit par le CLI — lu aussi par la garde byte-stable. */
export const OUT = join(dirname(fileURLToPath(import.meta.url)), 'loup-et-saumure-projet.json');

if (import.meta.main) {
  const doc = build();
  writeFileSync(OUT, JSON.stringify(doc, null, 1) + '\n');
  console.log(`loup-et-saumure-projet.json : ${doc.scenes.length} scènes, ${doc.worldMap.places.length} lieux, ${doc.worldMap.routes.length} routes.`);
}
