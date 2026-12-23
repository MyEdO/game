/**
 * Migration #7490 — les passages étroits du combat sous terre (LSS 38 l.13-27) entrent par la donnée.
 *
 * GESTES :
 * - `regles.json` : `boyau` et `passage-bas` entrent, avec les Tailles qui y tiennent et ce qu'y subit chaque occupant.
 * - `terrains.json` : `boyau` et `passage-bas` entrent, chacun sous sa règle.
 * - `groups.json`, `creatures.json` : les Groupes `gobelins`, `goules`, `trolls` et `rats-ogres`, que ces règles nomment,
 *   entrent, et leurs créatures les déclarent.
 * - `actions.json` : `mise-a-terre` entre.
 * - `reglesOptionnelles.json` : `maladresse-en-passage` entre.
 *
 * ENTRÉES : lues et écrites — les six fichiers ci-dessus ; lu — `Source/` (LSS 38).
 * FORME D'AVANT SEULE : le geste ne s'ouvre que si aucune règle `boyau` n'existe. FAIL-FAST — avant toute écriture,
 * sortie 1 : un fichier hors de son formatage, une adresse qui ne résout pas, une créature absente, une entrée neuve déjà présente.
 * IDEMPOTENT : rejouée sur l'état final, la règle existe et rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';
import { estErreur, fragmentBlocs, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { tableTotale } from '../../src/lib/tableTotale.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FICHIERS = ['regles', 'terrains', 'groups', 'creatures', 'actions', 'reglesOptionnelles'];
const chemin = (nom) => join(ROOT, 'src/data', `${nom}.json`);
const erreurs = [];
const donnees = tableTotale(FICHIERS, (nom) => {
  const texte = readFileSync(chemin(nom), 'utf8');
  const valeur = JSON.parse(texte);
  if (serializeDataset(valeur) !== texte) erreurs.push(`${nom}.json : formatage non canonique`);
  return valeur;
});
if (donnees.regles.some((r) => r.id === 'boyau')) {
  console.log('migration 7490 combat sous terre : 0 geste.');
  process.exit(0);
}

const LSS = 'lords-of-stone-and-steel';
const lss = (page, note) => ({ book: LSS, page, note: `LSS ${note}` });
/** La section `sec` de LSS 38, entière. */
function section(sec) {
  const chapitre = LECTEUR_DU_DISQUE.lire(LSS, '38');
  const s = chapitre?.sections.find((x) => x.slug === sec);
  if (!s) { erreurs.push(`LSS 38 : section « ${sec} » introuvable`); return undefined; }
  const descRef = { book: LSS, ch: '38', parts: [fragmentBlocs(chapitre, { sec, secOcc: s.occ, b0: 0, b1: s.blocks.length - 1 })] };
  const unites = unitesDeLAdresse(chapitre, descRef);
  if (estErreur(unites)) erreurs.push(`LSS 38 › ${sec} : ${unites.error} ${unites.detail ?? ''}`);
  return descRef;
}

const A_TERRE = { id: 'a-terre' };
const groupe = (id) => ({ kind: 'has', who: 'target', what: 'group', ref: { id } });
const CONTORSIONNISTE = { kind: 'has', who: 'target', what: 'talent', ref: { id: 'contorsionniste' } };
const BON_MARCHEUR = { kind: 'has', who: 'target', what: 'talent', ref: { id: 'bon-marcheur', spec: 'rocailleux' } };
const taille = (op, value) => ({ kind: 'compare', subject: { who: 'target', field: 'size' }, op, value });
const un = (...of) => ({ kind: 'any', of });
const tous = (...of) => ({ kind: 'all', of });
const MARCHE = [{ op: 'marcheSousEtat', etat: A_TERRE }];
const PETITS = ['skaven', 'gobelins', 'goules'].map(groupe);
const MOYENNE = 3;
const GRANDE = 4;

// ── Les passages ──
donnees.regles.push(
  {
    id: 'boyau', type: 'regles', label: 'Boyau', descRef: section('ratholes'), source: lss(57, '38 l.13-17'),
    passage: {
      debout: 'petite', rampant: 'moyenne',
      occupants: [{ si: un(...PETITS, CONTORSIONNISTE, BON_MARCHEUR), passive: MARCHE }],
    },
  },
  {
    id: 'passage-bas', type: 'regles', label: 'Passage bas', descRef: section('underpass'), source: lss(57, '38 l.21-27'),
    passage: {
      debout: 'moyenne',
      occupants: [
        {
          si: tous(taille('==', MOYENNE), { kind: 'not', of: un(...PETITS, BON_MARCHEUR) }),
          passive: [{ op: 'testMod', amount: -10, movementOnly: true }],
          maladresse: [{ op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: false, min: 1, localisation: 'tete' }, { op: 'condition', id: { id: 'sonne' }, value: 1 }],
        },
        { si: un(groupe('trolls'), groupe('rats-ogres'), tous(taille('==', GRANDE), un(CONTORSIONNISTE, BON_MARCHEUR))), passive: MARCHE },
      ],
    },
  },
);

const tuile = (corps) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${corps}</svg>`;
const eclat = (d) => `<path d="${d}" fill="none" stroke="var(--sombre, #1d1712)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const caillou = (cx, cy, r) => `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 0.7}" fill="var(--clair, #6a5a48)" stroke="#15131a" stroke-width=".8"/>`;
donnees.terrains.push(
  {
    id: 'boyau', type: 'terrains', label: 'Boyau', source: lss(57, '38 l.13'),
    walkable: true, passage: { id: 'boyau' }, priority: 2, swatch: '#3d3128', stops: { '0%': '#4b3c30', '100%': '#29201a' },
    motif: { dessus: tuile(`${eclat('M8 14L15 20L13 27')}${eclat('M12 12L20 19L18 27')}${eclat('M40 40L47 46L45 54')}${eclat('M44 38L52 45L50 53')}${caillou(34, 12, 4)}${caillou(20, 46, 5)}${caillou(54, 22, 3.5)}${caillou(30, 30, 2.5)}`) },
  },
  {
    id: 'passage-bas', type: 'terrains', label: 'Passage bas', source: lss(57, '38 l.21'),
    walkable: true, passage: { id: 'passage-bas' }, priority: 2, swatch: '#5a4d40', stops: { '0%': '#6b5c4c', '100%': '#41372d' },
    motif: { dessus: tuile(`${eclat('M4 32L18 30L30 33L46 31L60 32')}${eclat('M12 8L26 10L38 7')}${eclat('M28 54L42 56L54 53')}${caillou(14, 20, 4)}${caillou(48, 18, 3.5)}${caillou(12, 48, 3)}${caillou(40, 44, 4.5)}`) },
  },
);

// ── Les Groupes que ces règles nomment ──
const GROUPES = [
  ['gobelins', 'Gobelins', ['gobelin', 'gobelin-des-forets', 'chamane-gobelin-des-forets', 'gobelin-de-la-nuit', 'jeune-gobelin', 'gobelin-hcvm', 'eclaireur-gobelin', 'archer-gobelin',
    'guerrier-gobelin', 'quadrilleur-gobelin', 'fanatique-gobelin', 'chef-de-clan-gobelin', 'chef-de-guerre-gobelin', 'shaman-gobelin', 'grand-shaman-gobelin']],
  ['goules', 'Goules', ['goule-de-crypte', 'jeune-goule', 'goule', 'necrophage', 'reine-des-cryptes']],
  ['trolls', 'Trolls', ['troll', 'troll-des-rivieres', 'sorciere-troll-des-rivieres', 'jeune-troll', 'troll-hcvm', 'troll-veteran', 'grand-troll-sanguinaire', 'sorciere-troll-des-marais',
    'vieille-sorciere-troll-des-marais', 'affreuse-vieille-sorciere-troll-des-marais']],
  ['rats-ogres', 'Rats-ogres', ['rat-ogre', 'rat-ogre-briseur-d-os', 'rat-ogre-fonctionnel', 'rat-ogre-augmente']],
];
for (const [id, label, membres] of GROUPES) {
  donnees.groups.push({ id, type: 'groups', label, source: lss(57, '38 l.15-25') });
  for (const membre of membres) {
    const creature = donnees.creatures.find((c) => c.id === membre);
    if (!creature) erreurs.push(`creatures.json › ${membre} : introuvable`);
    else creature.grantGroups = [...(creature.grantGroups ?? []), id];
  }
}

donnees.actions.splice(donnees.actions.findIndex((a) => a.id === 'relevement') + 1, 0, {
  id: 'mise-a-terre', type: 'actions', label: 'Se mettre à terre', icon: 'etat/a-terre', surface: 'situation', gate: 'passage-a-ramper', run: 'seMettreATerre',
  coutAction: 'gratuit', rule: { id: 'boyau', type: 'regle' }, source: lss(57, '38 l.15, l.25'), rendu: null,
});
donnees.reglesOptionnelles.push({
  id: 'maladresse-en-passage', type: 'reglesOptionnelles', label: 'Maladresse dans un passage bas : le crâne au plafond', ref: 'LSS 38 l.23',
  maison: 'LSS 38 l.23 laisse au MJ le choix entre le coup au crâne et le Tableau des Oups !. Sans MJ, la règle le donne toujours, ou jamais.',
  group: 'Combat', kind: 'flag', default: true,
  hint: 'Dans un passage bas, la Maladresse d’un Personnage de Taille Moyenne lui cogne la tête (8 Dégâts et l’État Sonné) au lieu d’un tirage au Tableau des Oups !.',
});

for (const nom of FICHIERS) {
  const vus = new Set();
  for (const { id } of donnees[nom]) { if (vus.has(id)) erreurs.push(`${nom}.json › ${id} : déjà présent`); vus.add(id); }
}
if (erreurs.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${erreurs.join('\n')}`);
  process.exit(1);
}
for (const nom of FICHIERS) writeFileSync(chemin(nom), serializeDataset(donnees[nom]));
console.log(`migration 7490 combat sous terre : ${FICHIERS.length} fichiers, ${GROUPES.length} Groupes.`);
