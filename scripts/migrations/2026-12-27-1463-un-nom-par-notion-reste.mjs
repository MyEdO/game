/**
 * Migration #1463, quatrième lot — les notions qui gardaient deux noms de champ : `localisation`, `domain`, `spell`, `gravite`,
 * `stake`, `issue`, `titre`, `texte`, `rule`, `target`, `who`, `value`, `effects`, `movement`, `blessures`, `when`, et le DR partout où
 * la donnée disait `SL`.
 *
 * GESTE : chaque clé de `REGLES`, à toute profondeur, prend le nom gardé, à son rang. Un homonyme prend le nom de sa propre
 * notion : l'État nommé (`etat`) contre le prédicat (`condition` d'un nœud `si`, `when` ailleurs), les terres gardées, les
 * valeurs d'un Sort, le DR à atteindre.
 *
 * ENTRÉES : `documentsDe` (`lib/renommage.mjs`).
 * CARDINAL ASSERTÉ par clé, IDEMPOTENT, FAIL-FAST avant toute écriture (`jouerLeRenommage`).
 */
import { fileURLToPath } from 'node:url';
import { estObjet } from '../../src/lib/objet.mjs';
import { jouerLeRenommage } from './lib/renommage.mjs';

const op = (nom) => (porteur) => porteur.op === nom;
const sous = (...cles) => (_, chemin) => cles.includes(chemin.at(-1));
const jeu = (...noms) => (_, __, rel) => noms.some((nom) => rel === `src/data/${nom}.json`);
const sauf = (test) => (...a) => !test(...a);
const nommeUnEtat = ({ condition }, _, rel) => (typeof condition === 'string' && !rel.startsWith('projets/')) || Array.isArray(condition);
const valeursDeSort = ({ sort }, _, rel) => rel === 'src/data/spells.json' && estObjet(sort) && sort.id === undefined;

const REGLES = [
  { cle: 'loc', nom: 'localisation' },
  { cle: 'location', nom: 'localisation' },
  { cle: 'domaine', nom: 'terresGardees', ou: (porteur) => porteur.type === 'chasser' },
  { cle: 'domaine', nom: 'domain' },
  { cle: 'domainId', nom: 'domain' },
  { cle: 'domaines', nom: 'domains' },
  { cle: 'domainIds', nom: 'domains' },
  { cle: 'wind', nom: 'ventDeMagie' },
  { cle: 'winds', nom: 'ventsDeMagie' },
  { cle: 'vents', nom: 'ventsDeMagie', ou: sauf(jeu('sea-weather', 'weather')) },
  { cle: 'sort', nom: 'devenir', ou: op('lotsIllicites') },
  { cle: 'sort', nom: 'valeursDuSort', ou: valeursDeSort },
  { cle: 'sort', nom: 'spell' },
  { cle: 'sorts', nom: 'spells' },
  { cle: 'condition', nom: 'etat', ou: nommeUnEtat },
  { cle: 'condition', nom: 'when', ou: (porteur, chemin) => estObjet(porteur.condition) && ['surincantation', 'groupes', 'lecture'].includes(chemin.at(-1)) },
  { cle: 'gate', nom: 'when', ou: ({ gate }) => estObjet(gate) && gate.kind !== undefined },
  { cle: 'maneuver', nom: 'manoeuvre' },
  { cle: 'severity', nom: 'gravite' },
  { cle: 'enjeu', nom: 'stake' },
  { cle: 'title', nom: 'titre' },
  { cle: 'seasons', nom: 'saisons' },
  { cle: 'onFail', nom: 'echec' },
  { cle: 'onSuccess', nom: 'reussite' },
  { cle: 'onFailure', nom: 'enCasDEchec' },
  { cle: 'outcome', nom: 'kind', ou: sous('issue') },
  { cle: 'outcome', nom: 'issue' },
  { cle: 'outcomes', nom: 'issues' },
  { cle: 'threshold', nom: 'seuil' },
  { cle: 'thresholds', nom: 'seuils' },
  { cle: 'uneFois', nom: 'once' },
  { cle: 'retire', nom: 'remove' },
  { cle: 'modifiers', nom: 'modificateurs' },
  { cle: 'ferme', nom: 'closed' },
  { cle: 'ammo', nom: 'munitions' },
  { cle: 'family', nom: 'famille' },
  { cle: 'profile', nom: 'profilDuToit' },
  { cle: 'minSL', nom: 'drMin' },
  { cle: 'maxSL', nom: 'drMax' },
  { cle: 'sl', nom: 'dr', ou: sauf(jeu('gabarits', 'raceAppearance')) },
  { cle: 'perSL', nom: 'parDR' },
  { cle: 'damagePerSL', nom: 'damageParDR' },
  { cle: 'countPerSL', nom: 'countParDR' },
  { cle: 'dicePerSL', nom: 'diceParDR' },
  { cle: 'unitesPerSL', nom: 'unitesParDR' },
  { cle: 'valuePerSL', nom: 'valueParDR' },
  { cle: 'indicePerSL', nom: 'indiceParDR' },
  { cle: 'daysPerSL', nom: 'joursParDR' },
  { cle: 'lengthPerSL', nom: 'longueurParDR' },
  { cle: 'rollModPerNegativeSL', nom: 'modDuJetParDRNegatif' },
  { cle: 'attackerSL', nom: 'drDeLAttaquant' },
  { cle: 'attackerBonusSL', nom: 'drBonusDeLAttaquant' },
  { cle: 'requireSL', nom: 'drRequis' },
  { cle: 'bonusSL', nom: 'drAjoutes' },
  { cle: 'capacites', nom: 'capabilities' },
  { cle: 'mouvement', nom: 'mouvementDuVortex', ou: jeu('tables') },
  { cle: 'mouvement', nom: 'movement' },
  { cle: 'equipage', nom: 'crew', ou: op('navireHostile') },
  { cle: 'wounds', nom: 'blessures' },
  { cle: 'regle', nom: 'rule' },
  { cle: 'order', nom: 'ordre' },
  { cle: 'file', nom: 'fichier' },
  { cle: 'files', nom: 'fichiers' },
  { cle: 'language', nom: 'langue' },
  { cle: 'pourcent', nom: 'pct' },
  { cle: 'chancePct', nom: 'chance' },
  { cle: 'eyes', nom: 'yeux' },
  { cle: 'hairs', nom: 'cheveux' },
  { cle: 'psych', nom: 'psychTypes', ou: ({ psych }) => Array.isArray(psych) },
  { cle: 'psych', nom: 'psychType' },
  { cle: 'psychologies', nom: 'psychTypes' },
  { cle: 'type', nom: 'psychType', ou: ({ op }) => op === 'beginPsych' || op === 'endPsych' },
  { cle: 'testType', nom: 'crewTestType' },
  { cle: 'alignement', nom: 'align' },
  { cle: 'effect', nom: 'effet' },
  { cle: 'effets', nom: 'effects' },
  { cle: 'scale', nom: 'echelle' },
  { cle: 'choices', nom: 'choix' },
  { cle: 'text', nom: 'texte' },
  { cle: 'target', nom: 'drCible', ou: jeu('tavernGames') },
  { cle: 'cible', nom: 'drCible', ou: sous('cumul') },
  { cle: 'cible', nom: 'target' },
  { cle: 'cibles', nom: 'drCible', ou: sous('evasion') },
  { cle: 'cibles', nom: 'targets' },
  { cle: 'qui', nom: 'who' },
  { cle: 'valeur', nom: 'value' },
  { cle: 'material', nom: 'matiere', ou: op('damageArmour') },
  { cle: 'category', nom: 'categorie' },
  { cle: 'archetype', nom: 'merchantArchetype' },
];

const CARDINAL = {
  'outcomes→issues': 49, 'minSL→drMin': 50, 'maxSL→drMax': 49, 'scale→echelle': 36, 'regle→rule': 47,
  'valeur→value': 406, 'domaine→terresGardees': 1, 'pourcent→pct': 23, 'sl→dr': 135, 'thresholds→seuils': 5,
  'onSuccess→reussite': 18, 'perSL→parDR': 141, 'onFailure→enCasDEchec': 18, 'cibles→drCible': 1, 'cible→target': 115,
  'bonusSL→drAjoutes': 19, 'text→texte': 523, 'retire→remove': 9, 'requireSL→drRequis': 22, 'effets→effects': 109,
  'order→ordre': 5, 'domainId→domain': 427, 'wind→ventDeMagie': 18, 'domainIds→domains': 10,
  'location→localisation': 18, 'language→langue': 61, 'valuePerSL→valueParDR': 58, 'sorts→spells': 49,
  'domaine→domain': 94, 'alignement→align': 1, 'mouvement→movement': 60, 'title→titre': 960, 'wounds→blessures': 15,
  'condition→etat': 144, 'unitesPerSL→unitesParDR': 3, 'testType→crewTestType': 18, 'files→fichiers': 126,
  'file→fichier': 8, 'outcome→issue': 24, 'psych→psychTypes': 22, 'severity→gravite': 61, 'enjeu→stake': 106,
  'material→matiere': 4, 'loc→localisation': 950, 'uneFois→once': 15, 'effect→effet': 124, 'psych→psychType': 6,
  'attackerBonusSL→drBonusDeLAttaquant': 1, 'qui→who': 538, 'domaines→domains': 14, 'category→categorie': 14,
  'onFail→echec': 36, 'winds→ventsDeMagie': 16, 'cibles→targets': 15, 'sort→spell': 185, 'eyes→yeux': 13,
  'hairs→cheveux': 13, 'equipage→crew': 2, 'outcome→kind': 5, 'family→famille': 746, 'indicePerSL→indiceParDR': 6,
  'lengthPerSL→longueurParDR': 4, 'countPerSL→countParDR': 21, 'attackerSL→drDeLAttaquant': 3,
  'damagePerSL→damageParDR': 2, 'sort→valeursDuSort': 39, 'cible→drCible': 3, 'dicePerSL→diceParDR': 3,
  'vents→ventsDeMagie': 10, 'mouvement→mouvementDuVortex': 10, 'sort→devenir': 5, 'target→drCible': 3,
  'maneuver→manoeuvre': 1, 'daysPerSL→joursParDR': 1, 'psychologies→psychTypes': 2, 'ammo→munitions': 53,
  'ferme→closed': 2, 'rollModPerNegativeSL→modDuJetParDRNegatif': 1, 'modifiers→modificateurs': 1, 'seasons→saisons': 1,
  'capacites→capabilities': 2, 'choices→choix': 743, 'profile→profilDuToit': 265, 'archetype→merchantArchetype': 7,
  'chancePct→chance': 3, 'threshold→seuil': 4, 'type→psychType': 59, 'condition→when': 24, 'gate→when': 62,
};

jouerLeRenommage({ racine: fileURLToPath(new URL('../../', import.meta.url)), titre: 'migration 1463, le reste', regles: REGLES, cardinal: CARDINAL });
