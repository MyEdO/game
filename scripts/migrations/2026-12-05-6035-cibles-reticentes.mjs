/**
 * Migration #6035 — la résistance réservée aux cibles réticentes (récalcitrantes, non volontaires) de six Sorts
 * (`src/data/spells.json`) passe du narratif « arbitrage MJ » à la donnée : la garde `relation { who: 'target', is:
 * 'adversaire' }` (Condition `relation`, `src/engine/flowCore.ts`), posée sur l'opposition de lancement
 * (`opposed.garde`, `src/data/schemas/defs/spells.ts`) ou sur un nœud `si` des `effects`.
 *
 * POURQUOI : la valeur maison « réticent = adversaire du lanceur » (design #6035) se déclare en donnée, taguée `maison`
 * sur chaque Sort, au lieu d'un narratif qui renvoie au MJ.
 *
 * ENTRÉES : `src/data/spells.json` (lu et écrit), seule donnée lue.
 *
 *   Sort                       réf.              avant                                après
 *   `rage-meurtriere-hcvm`     LRCC 23 l.129     Test de Calme pour toute cible        `si` adversaire : le Test, sinon Frénésie
 *   `chair-de-pierre`          VDM 06 l.296      narratif « résolue par le MJ »        `opposed` FM gardé
 *   `charme-changeant`         VDM 08 l.283      `opposed` FM pour toute cible         `opposed` FM gardé
 *   `transformation-de-kadon`  VDM 11 l.467      narratif                              `opposed` FM gardé
 *   `ailes-grises`             VDM 08 l.257      `choix` posé au lanceur               `si` adversaire : Esquive, sinon téléport
 *   `pont-des-ombres`          VDM 08 l.496      téléport de toute cible               téléport des seules non adversaires
 *
 * Chaque narratif réécrit recopie la `desc` VERBATIM (règle 5 d'`AGENTS.md`).
 * GARDE D'ENTRÉE : chaque Sort porte exactement la forme d'avant (empreinte `AVANT`) ou celle d'après ; un fichier hors
 * de son formatage (`serializeDataset`), un Sort absent ou d'une troisième forme : ARRÊT nominatif (exit 1), AUCUNE écriture.
 * IDEMPOTENT : un Sort déjà à sa forme d'après est laissé intact ; rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const CIBLE = fileURLToPath(new URL('../../src/data/spells.json', import.meta.url));

const ADVERSAIRE = { kind: 'relation', who: 'target', is: 'adversaire' };
const RETICENT = 'Cible réticente (récalcitrante) = cible adversaire du lanceur (Condition `relation`) : le lanceur et ses alliés consentent. Valeur maison révisable, design #6035.';
const opsSur = (on, ops) => ({ kind: 'effet', effet: { type: 'ops', on, ops } });
const narratif = (text) => ({ op: 'narrative', text });
const OPPOSITION_GARDEE = { characteristic: 'force-mentale', garde: ADVERSAIRE };

const teleportAiles = [{ op: 'teleport', meters: 100, perSL: { every: 2, formule: 100, de: 'option' } }];
const charmeDe = (mod) => opsSur('target', [{ op: 'charMod', characteristic: 'sociabilite', mod, durationHours: { bonusOf: 'force-mentale' } }]);

/** Les bêtes citées, par id, selon le lanceur. VDM 11 l.461-462 */
const BETES_D_AMBRE = { demigriffon: 'Demigriffon', dragon: 'Dragon', hyppogriffe: 'Hippogriffe', 'grand-aigle': 'Grand aigle', griffon: 'Griffon' };
const BETES_DU_CHAOS = { manticore: 'Manticore', hydre: 'Hydre', jabberslythe: 'Jabberslythe', vouivre: 'Vouivre' };
const formeParmi = (betes) => ({ kind: 'choix', invite: 'En quelle bête monstrueuse ?', options: Object.entries(betes)
  .map(([id, label]) => ({ id, label, flow: opsSur('target', [{ op: 'polymorph', creature: { id } }]) })) });

/** Champs que la migration réécrit, par Sort : la forme d'APRÈS. Tout autre champ reste tel quel. */
const APRES = {
  'rage-meurtriere-hcvm': {
    maison: RETICENT,
    effects: { kind: 'sequence', etapes: [{
      kind: 'si', condition: ADVERSAIRE,
      alors: {
        kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire', menace: 'magie' },
        reussite: opsSur('target', [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }]),
        echec: opsSur('target', [{ op: 'grantTrait', trait: { id: 'frenesie' } }]),
      },
      sinon: opsSur('target', [{ op: 'grantTrait', trait: { id: 'frenesie' } }]),
    }] },
  },
  'chair-de-pierre': {
    maison: RETICENT,
    opposed: OPPOSITION_GARDEE,
    effects: { kind: 'sequence', etapes: [opsSur('target', [
      { op: 'charMod', characteristic: 'force', mod: 30 },
      { op: 'charMod', characteristic: 'endurance', mod: 30 },
      { op: 'ap', amount: 4 },
      { op: 'moveScale', num: 1, den: 2 },
      { op: 'noBreath' },
      { op: 'sansVoix' },
    ])] },
  },
  'charme-changeant': {
    maison: RETICENT,
    opposed: OPPOSITION_GARDEE,
    effects: { kind: 'sequence', etapes: [{
      kind: 'choix', invite: 'Comment changer la cible ?',
      options: [
        { id: 'charme', label: 'Augmenter son charme (+10 de Sociabilité)', flow: charmeDe(10) },
        { id: 'laideur', label: 'Réduire son charme (−10 de Sociabilité)', flow: charmeDe(-10) },
        { id: 'mort', label: 'Elle semble être morte', flow: opsSur('target', [
          narratif('Charme changeant : La cible semble être morte, même avec un examen minutieux.'), { op: 'sansVoix' }, { op: 'moveScale', num: 0, den: 1 }, { op: 'loseTurn' },
          { op: 'effetsDeclenches', effects: [{ trigger: 'onRoundStart', on: 'soi', flow: opsSur('target', [{ op: 'loseTurn' }]) }] },
        ]) },
        { id: 'meconnaissable', label: 'Elle devient méconnaissable', flow: opsSur('target', [narratif('Charme changeant : La cible devient méconnaissable pour les personnes qui la connaissaient. Si elle souhaite qu\'on la reconnaisse, les personnages ciblés peuvent lancer des Tests de **Force Mentale**.')]) },
      ],
    }] },
  },
  'transformation-de-kadon': {
    maison: `${RETICENT} Type de la bête déterminé par le MJ : le lanceur choisit parmi celles que le livre cite pour lui, homme-bête, sorcier dissident et Chaos d’un côté, tout autre lanceur de l’autre.`,
    opposed: OPPOSITION_GARDEE,
    effects: { kind: 'sequence', etapes: [{
      kind: 'si', condition: { kind: 'any', of: ['homme-bete', 'sorciers-dissidents', 'chaos'].map((id) => ({ kind: 'has', who: 'caster', what: 'group', ref: { id } })) },
      alors: formeParmi(BETES_DU_CHAOS), sinon: formeParmi(BETES_D_AMBRE),
    }, opsSur('target', [
      { op: 'castPenalty', skill: { id: 'langue' }, blocked: true },
      narratif('Transformation de Kadon : Vous conservez vos scores d\'Intelligence et de Force Mentale, mais toutes les autres Caractéristiques sont remplacées par celles du monstre.'),
      narratif('Transformation de Kadon : tous vos Talents et Compétences sont remplacés par les Traits de créature et Compétences du monstre.'),
    ])] },
  },
  'ailes-grises': {
    maison: RETICENT,
    effects: { kind: 'sequence', etapes: [
      {
        kind: 'si', condition: ADVERSAIRE,
        alors: {
          kind: 'test', test: { skill: { id: 'esquive' }, difficulty: 'facile', menace: 'magie' },
          reussite: { kind: 'sequence', etapes: [] },
          echec: opsSur('target', teleportAiles),
        },
        sinon: opsSur('target', teleportAiles),
      },
      opsSur('caster', [narratif('Ailes grises : La cible peut passer au travers d\'objets solides, même si la destination n\'est pas dans votre Ligne de Vue.')]),
    ] },
  },
  'pont-des-ombres': {
    maison: 'Cible volontaire = cible non adversaire du lanceur (Condition `relation`) : le lanceur et ses alliés consentent. Valeur maison révisable, design #6035.',
    effects: { kind: 'sequence', etapes: [
      { kind: 'si', condition: { kind: 'not', of: ADVERSAIRE }, alors: opsSur('target', [{ op: 'teleport', meters: { charOf: 'force-mentale' } }]) },
      opsSur('caster', [narratif('Pont des ombres : Vous pouvez voler avec le groupe si vous êtes dans la Zone d\'Effet. Les cibles ne peuvent pas passer au travers d\'objets solides, mais survoler des obstacles situés à une hauteur maximale égale à votre Force Mentale en mètres. Le groupe arrive à destination lorsque le Sort prend fin.')]),
    ] },
  },
};

/** Empreinte des champs réécrits, AVANT (mesurée le 2026-12-05) : `maison` et `opposed` absents sauf mention. */
const AVANT = {
  'rage-meurtriere-hcvm': (s) => s.effects?.etapes?.[0]?.kind === 'test' && s.effects.etapes.length === 1,
  'chair-de-pierre': (s) => !s.opposed && /résolue par le MJ/.test(JSON.stringify(s.effects)),
  'charme-changeant': (s) => isDeepStrictEqual(s.opposed, { kind: 'resist', characteristic: 'force-mentale' }) && /arbitrage MJ/.test(JSON.stringify(s.effects)),
  'transformation-de-kadon': (s) => !s.opposed && /arbitrage MJ/.test(JSON.stringify(s.effects)),
  'ailes-grises': (s) => s.effects?.etapes?.[0]?.kind === 'choix',
  'pont-des-ombres': (s) => s.effects?.etapes?.[0]?.kind === 'effet' && /arbitrage MJ/.test(JSON.stringify(s.effects)),
};

const brut = readFileSync(CIBLE, 'utf8');
const doc = JSON.parse(brut);
const arrets = [];
if (brut !== serializeDataset(doc)) arrets.push('spells.json : formatage non canonique');
let gestes = 0;
for (const [id, apres] of Object.entries(APRES)) {
  const s = doc.find((e) => e.id === id);
  if (!s) continue; // retiré du corpus depuis : rien à migrer (#3080)
  if (Object.entries(apres).every(([k, v]) => isDeepStrictEqual(s[k], v))) continue;
  if (s.maison !== undefined || !AVANT[id](s)) { arrets.push(`${id} : ni la forme d'avant ni celle d'après`); continue; }
  Object.assign(s, apres);
  gestes += 1;
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(CIBLE, serializeDataset(doc), 'utf8');
console.log(`migration 6035 (cibles réticentes) : ${gestes} Sort(s).`);
