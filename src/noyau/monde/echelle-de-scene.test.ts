/**
 * ÉCHELLE DE LA SCÈNE — inventaire NOMINATIF des sites qui traduisent entre MÈTRES et CASES (#1507).
 *
 * `Scene.metresPerTile` (défaut 2, `LDB 15 l.12`) est la seule échelle du jeu. Tout ce qui est écrit
 * en mètres — une recette de décor, l'ancre d'une place, le foyer d'une lampe, le rayon d'une source,
 * la portée d'une aura, le gabarit d'un sort, une pente de toit — devient des cases PAR ELLE, et
 * nulle part ailleurs. Ce contrat tient la LISTE de ces sites : un site de plus se déclare ici, avec
 * son rôle, ou il sort ROUGE et NOMMÉ.
 *
 * CE QUE CE DÉTECTEUR VOIT, ET LUI SEUL : une DIVISION dont le diviseur est écrit `mpt` / `MPT` /
 * `metresPerTile` / `echelle.metresParUnite` / `sceneMetresPerTile(…)`, ou une RECOPIE du défaut (`metresPerTile ?? 2`), dans le
 * code de PRODUCTION de `src` (les tests, les snapshots et les commentaires sont hors mesure).
 * Il ne voit PAS : une division par une variable intermédiaire (`const e = mpt; x / e`), une
 * multiplication (le sens cases→mètres, qui n'a qu'un site canonique, `gpToWorld`), ni un littéral
 * `2` écrit à la main, qu'aucun grep ne distingue d'un autre 2. La liste ci-dessous est donc une CLÔTURE des sites
 * NOMMÉS, pas une preuve d'absence ailleurs.
 */
import { describe, it, expect } from 'vitest';
import { readCorpus } from '../../../scripts/guards/lib/sourceCorpus.mjs';

/** Le source SANS ses commentaires : une réf ou une explication n'est pas un site de conversion. */
const sansCommentaire = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');

const DIVISION = /\/\s*(?:opts\.mpt\b|mpt\b|MPT\b|metresPerTile\b|echelle\.metresParUnite\b|sceneMetresPerTile\()/;
const RECOPIE = /metresPerTile\s*\?\?\s*2/;

/**
 * Les sites DÉCLARÉS, chacun avec son RÔLE. Le texte est la ligne elle-même : il ne dérive pas
 * avec les numéros de ligne, et un site NEUF porte forcément un texte neuf — donc un rouge nominatif.
 */
const SITES: readonly { fichier: string; texte: string; role: string }[] = [
  // ── LA LECTURE canonique de l'échelle (le seul endroit où le défaut RAW est écrit)
  { fichier: 'geometry/grid.ts', texte: 'return scene?.metresPerTile ?? 2;', role: 'sceneMetresPerTile — LE défaut du monde (LDB 15 l.12), lu par tous les autres' },

  // ── LES COUTURES du décor volumique (#1507) : une par CONCEPT, jamais deux pour le même
  { fichier: 'noyau/monde/volume/propVolumes.ts', texte: 'const [rx, ry] = tourner(echelle * p.xM / mpt, echelle * p.yM / mpt);', role: 'GÉOMÉTRIE d’une recette de décor → cases du monde' },
  { fichier: 'data/schemas/props.types.ts', texte: 'const [ax, ay] = rotatePropLocal(slot.anchor.xM / mpt, slot.anchor.yM / mpt, orientation);', role: 'ANCRE d’une place assise → case du corps assis' },
  { fichier: 'noyau/monde/vision.ts', texte: 'const [x, y] = emettrice ? rotatePropLocal(echelle * emettrice.center.xM / mpt, echelle * emettrice.center.yM / mpt, ent) : [0, 0];', role: 'FOYER d’une lampe (centre de la primitive émettrice) → offset en cases' },
  { fichier: 'data/schemas/props.types.ts', texte: 'const axe = (c: number, [lo, hi]: readonly [number, number]) => (c >= 0 ? c * hi : -c * lo) / mpt;', role: 'CALAGE d’un décor (part de son jeu libre, en mètres) → décalage de son ancre en cases' },
  { fichier: 'noyau/monde/vision.ts', texte: 'export const rayonEnCases = (radiusM: number, mpt: number): number => radiusM / mpt;', role: 'RAYON d’une source de lumière → cases (RÉEL : le dégradé le lit comme une longueur)' },
  { fichier: 'data/schemas/props.types.ts', texte: 'const enCases = (metres: number): number => Math.max(1, Math.ceil(metres / mpt - 1e-9));', role: 'EMPRISE du corps tourné d’un décor → cases de son empreinte (#1509, arrondi haut, plancher 1)' },

  { fichier: 'noyau/monde/footprint.ts', texte: 'return c.footprint !== undefined || rayon === undefined ? entier : Math.min(entier, Math.ceil(2 * rayon / mpt));', role: 'DIAMÈTRE du corps qui se serre (m) → côté de ses cases (#5855, arrondi haut)' },

  // ── LES PORTÉES de règle chiffrées en mètres
  { fichier: 'engine/grid.ts', texte: 'estContinue(echelle) ? Math.max(0, metres) / echelle.metresParUnite : enCases(metres / echelle);', role: 'PORTÉE et SEUIL de règle, escalade, dispersion, poussée → cases arrondies par la conversion qui l’appelle, exacts sur une scène au déplacement libre' },
  { fichier: 'noyau/combat/environnement.ts', texte: 'if (seLargue(weapon, cat)) return hauteurDeLargage(attacker) / sceneMetresPerTile(scene);', role: 'HAUTEUR d’un largage (m, DPG 27 l.115-117) → cases' },
  { fichier: 'noyau/pieges.ts', texte: 'const rayon = regle.fouilleM / sceneMetresPerTile(scene);', role: 'PORTÉE de la fouille d’un piège (m, `regleDesPieges`, CRB 027 l.126-138) → cases' },
  { fichier: 'noyau/visionState.ts', texte: 'const pas = metres / sceneMetresPerTile(scene);', role: 'PORTÉE d’un regard posé hors du porteur (m, `regardDepuis`) → cases' },
  { fichier: 'noyau/monde/relief.ts', texte: 'return Math.abs(hA - hB) / metresPerTile;', role: 'PENTE : dénivelé métrique rapporté au pas de grille' },

  { fichier: 'noyau/monde/exploreNav.ts', texte: 'return !pos.altitude && distanceALEntite(scene, pos, ent, cat) <= Math.max(porteeDuContact(scene), allonge / sceneMetresPerTile(scene)) && memeNiveau(scene, pos, { ...ent.pos, z: ent.z }, cat);', role: 'ALLONGE d’un effet (m) → cases de la portée des gestes d’exploration' },
  { fichier: 'noyau/monde/combatGeometry.ts', texte: 'const echelle = echelleDe(scene), pas = PAS_CONTINU_M / sceneMetresPerTile(scene);', role: 'PAS d’un chemin au déplacement libre (m) → longueur en cases de ses segments' },

  // ── LE MONDE NAVAL (portées de coque, en mètres au RAW)
  { fichier: 'noyau/combat/ouverture.ts', texte: 'const gap = Math.max(1, Math.round(75 / mpt));', role: 'ÉCART de départ d’un combat naval (75 m, MDG 57 l.40) → cases' },

  // ── L'ARCHITECTURE et le RENDU
  { fichier: 'hote/projection.ts', texte: 'const pixelsParMetre = HAUTEUR_D_ARETE / sceneMetresPerTile(scene);', role: 'HAUTEUR d’un plancher (m) → pixels dont il monte à l’écran devant le pion' },
  { fichier: 'noyau/sceneEdit/toitures.ts', texte: 'return Math.max(1, Math.floor(ROOF_GABLE_SPAN_MAX_M / sceneMetresPerTile(scene)));', role: 'PORTÉE maximale d’un pignon (m) → cases' },
  { fichier: 'noyau/monde/volume/creneaux.ts', texte: 'const enCases = (metres: number): number => metres / mpt;', role: 'LONGUEUR et PROFONDEUR d’une couronne (m, `structureAppearance.json` `parapet`) → cases de son parcours' },
  { fichier: 'noyau/monde/volume/passagesDuCorps.ts', texte: 'const ecrans = Math.min(...pleins.map((p) => p.bas)) - sol < ACCROCHE_M ? pleins : tenants(pleins, TENANT_M / sceneMetresPerTile(scene))', role: 'JEU (m) entre deux pièces d’un décor accroché → cases' },
  { fichier: 'noyau/monde/volume/pansDuToit.ts', texte: 'const overhang = (def.eaveOverhangM ?? 0) / sceneMetresPerTile(scene);', role: 'DÉBORD du soffite (m, `materials.json`) → cases' },
];

describe('échelle de la scène — les sites de traduction mètres ⇄ cases sont NOMMÉS', () => {
  const mesures = (): { fichier: string; texte: string }[] => {
    const out: { fichier: string; texte: string }[] = [];
    for (const { rel, text } of readCorpus(['src'])) {
      for (const l of sansCommentaire(text).split('\n')) {
        if (!DIVISION.test(l) && !RECOPIE.test(l)) continue;
        out.push({ fichier: rel.slice('src/'.length), texte: l.trim() });
      }
    }
    return out;
  };
  const cle = (s: { fichier: string; texte: string }) => `${s.fichier} :: ${s.texte}`;

  it('aucun site de division par l’échelle qui ne soit DÉCLARÉ (et aucune déclaration morte)', () => {
    const vus = mesures().map(cle).sort();
    const declares = SITES.map(cle).sort();
    expect(vus.length, 'aucun site lu : ce contrat ne mesurerait plus rien').toBeGreaterThan(10);
    expect(vus).toEqual(declares);
  });

  it('chaque site déclaré porte un RÔLE, et chaque rôle de conversion de DÉCOR est unique', () => {
    expect(SITES.filter((s) => !s.role.trim())).toEqual([]);
    // Les CINQ coutures du décor volumique : géométrie, ancre de place, foyer, rayon (#1507), et
    // l'emprise du corps tourné qui décide des cases (#1509).
    // Un CONCEPT = un site. Deux sites pour le même concept, c'est la divergence que ce lot supprime.
    const coutures = SITES.filter((s) => /GÉOMÉTRIE|ANCRE|FOYER|RAYON|EMPRISE/.test(s.role));
    expect(coutures.map((s) => s.role.split(' ')[0])).toEqual(['GÉOMÉTRIE', 'ANCRE', 'FOYER', 'RAYON', 'EMPRISE']);
  });

  it('plus AUCUNE recopie du défaut (`metresPerTile ?? 2`) hors de sa lecture canonique', () => {
    const recopies = mesures().filter((s) => RECOPIE.test(s.texte));
    expect(recopies.map((s) => s.fichier)).toEqual(['geometry/grid.ts']);
  });
});
