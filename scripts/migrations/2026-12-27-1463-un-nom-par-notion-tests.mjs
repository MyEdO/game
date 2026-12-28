/**
 * Migration #1463, premier lot — les notions d'un Test n'ont qu'un nom de champ : `difficulty`, `skill`, `skills`,
 * `characteristic`, `characteristics`, `when` (une Condition), `count` (un nombre de choses), `sinon`.
 *
 * GESTE : chaque clé de `REGLES`, à toute profondeur, prend le nom gardé, à son rang. Un homonyme prend le nom de sa propre
 * notion : le terrain difficile (`terrainDifficile`), le niveau du constructeur d'escale (`valeur`), le moment d'une suite
 * d'événement (`moment`), le résultat que des chiffres font (`resultat`), la circonstance de Dégâts en plus
 * (`circonstance`), le dénombrement d'une sentinelle (`denombre`). La sorte `competence` d'un acquis perdu devient `skill`,
 * le champ qui la désigne.
 *
 * ENTRÉES : `documentsDe` (`lib/renommage.mjs`).
 * CARDINAL ASSERTÉ par clé, IDEMPOTENT, FAIL-FAST avant toute écriture (`jouerLeRenommage`).
 */
import { fileURLToPath } from 'node:url';
import { jouerLeRenommage } from './lib/renommage.mjs';

const op = (nom) => (porteur) => porteur.op === nom;
const sous = (cle) => (_, chemin) => chemin.at(-1) === cle;

const REGLES = [
  { cle: 'difficulte', nom: 'terrainDifficile', ou: (_, __, rel) => rel === 'src/data/terrains.json' },
  { cle: 'difficulte', nom: 'difficulty' },
  { cle: 'difficultes', nom: 'difficulties' },
  { cle: 'competence', nom: 'valeur', ou: op('constructeurDEscale') },
  { cle: 'competence', nom: 'skill' },
  { cle: 'competences', nom: 'skills' },
  { cle: 'caracteristique', nom: 'characteristic' },
  { cle: 'caracteristiques', nom: 'characteristics' },
  { cle: 'quand', nom: 'moment', ou: op('suiteDEvenement') },
  { cle: 'quand', nom: 'resultat', ou: sous('chiffres') },
  { cle: 'quand', nom: 'circonstance', ou: sous('degatsEnPlus') },
  { cle: 'quand', nom: 'when' },
  { cle: 'si', ou: (_, __, rel) => rel === 'src/data/generateurs.json' },
  { cle: 'si', nom: 'when' },
  { cle: 'cond', nom: 'when' },
  { cle: 'otherwise', nom: 'sinon' },
  { cle: 'nombre', nom: 'denombre', ou: op('sentinelle') },
  { cle: 'nombre', nom: 'count' },
  { cle: 'qty', nom: 'count' },
  { cle: 'quantite', nom: 'count' },
];

const CARDINAL = {
  'difficulte→difficulty': 25, 'difficulte→terrainDifficile': 5, 'difficultes→difficulties': 3, 'competence→skill': 57, 'competence→valeur': 1,
  'competences→skills': 176, 'caracteristique→characteristic': 1, 'caracteristiques→characteristics': 164, 'quand→when': 143, 'quand→moment': 7,
  'quand→resultat': 9, 'quand→circonstance': 5, 'si→when': 33, 'cond→when': 67, 'otherwise→sinon': 4, 'nombre→count': 353, 'nombre→denombre': 1,
  'qty→count': 43, 'quantite→count': 3, 'parmi:competence→skill': 2,
};

/** La sorte `competence` d'un `perdreUnAcquis` prend le nom du champ qui la désigne. TOS 28 l.115-117 */
function sorteDAcquis(v, compte) {
  if (Array.isArray(v)) v.forEach((x) => sorteDAcquis(x, compte));
  else if (v && typeof v === 'object') {
    if (v.op === 'perdreUnAcquis' && v.parmi.includes('competence')) {
      v.parmi = v.parmi.map((s) => (s === 'competence' ? 'skill' : s));
      compte['parmi:competence→skill'] = (compte['parmi:competence→skill'] ?? 0) + 1;
    }
    Object.values(v).forEach((x) => sorteDAcquis(x, compte));
  }
}

jouerLeRenommage({
  racine: fileURLToPath(new URL('../../', import.meta.url)), titre: 'migration 1463, les Tests', regles: REGLES, cardinal: CARDINAL,
  ensuite: (doc, _, compte) => sorteDAcquis(doc, compte),
});
