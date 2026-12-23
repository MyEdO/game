/**
 * Migration #7490 — l'Intégrité et les ténèbres des lieux souterrains (LSS 38 l.39-118 ; LSS 35 l.41-79) entrent par la donnée.
 *
 * GESTES :
 * - `regles.json` : `souterrain` entre, avec ses paliers, sa table des actes risqués, son éboulement, son effondrement, le
 *   Test de qui court sans voir et ce que subit le porteur de la seule lumière ; `cible-dissimulee` reçoit la rangée 4e du
 *   Test à la vue d'une case sans lumière.
 * - `trappings.json` : la lumière de la lampe tempête est dirigée.
 * - `weather.json` : les cinq temps de tunnel portent leur Intégrité ; l'échec au Tunnel délabré laisse le choix entre
 *   l'État Exténué et l'instabilité du lieu.
 * - `stakes.json` : l'enjeu `etape-tunnel-delabre` dit ce choix ; `combat-integrite` et `combat-degagement` entrent.
 *
 * ENTRÉES : lues et écrites — les quatre fichiers ci-dessus ; lu — `Source/` (LSS 38).
 * FORME D'AVANT SEULE : le geste ne s'ouvre que si aucune règle `souterrain` n'existe. FAIL-FAST — avant toute écriture,
 * sortie 1 : un fichier hors de son formatage, une adresse qui ne résout pas, un temps ou un enjeu absent, une entrée neuve déjà présente.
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
const FICHIERS = ['regles', 'weather', 'stakes', 'trappings'];
const chemin = (nom) => join(ROOT, 'src/data', `${nom}.json`);
const erreurs = [];
const donnees = tableTotale(FICHIERS, (nom) => {
  const texte = readFileSync(chemin(nom), 'utf8');
  const valeur = JSON.parse(texte);
  if (serializeDataset(valeur) !== texte) erreurs.push(`${nom}.json : formatage non canonique`);
  return valeur;
});
if (donnees.regles.some((r) => r.id === 'souterrain')) {
  console.log('migration 7490 souterrains : 0 geste.');
  process.exit(0);
}

const LSS = 'lords-of-stone-and-steel';
const lss = (page, note) => ({ book: LSS, page, note: `LSS ${note}` });
/** LSS 38, de la section `sec` à la section `finSec` comprises. */
function deSectionEnSection(sec, finSec) {
  const chapitre = LECTEUR_DU_DISQUE.lire(LSS, '38');
  const [debut, fin] = [sec, finSec].map((slug) => chapitre?.sections.find((x) => x.slug === slug));
  if (!debut || !fin) { erreurs.push(`LSS 38 : section « ${debut ? finSec : sec} » introuvable`); return undefined; }
  const descRef = { book: LSS, ch: '38', parts: [fragmentBlocs(chapitre, { sec, secOcc: debut.occ, b0: 0, finSec, finSecOcc: fin.occ, b1: fin.blocks.length - 1 })] };
  const unites = unitesDeLAdresse(chapitre, descRef);
  if (estErreur(unites)) erreurs.push(`LSS 38 › ${sec} : ${unites.error} ${unites.detail ?? ''}`);
  return descRef;
}

const RIEN = 'aucune';
const USE = 'degradation';
const PIERRES = 'eboulement';
const TOUT = 'effondrement';
const GESTES = ['maladresse', 'course', 'renversement', 'traversee'];
const coup = (de, reste = {}) => ({ op: 'wounds', amount: { dice: { n: 1, sides: 10, ...de } }, ...reste, ignoreTB: false, ignoreAP: false, min: 1, localisation: 'tete' });
const surLaCible = (...ops) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });

donnees.regles.push({
  id: 'souterrain', type: 'regles', label: 'Souterrain',
  descRef: deSectionEnSection('visibility', 'actions-that-risk-instability'),
  source: lss(58, '38 l.39-118'),
  integrite: {
    paliers: [
      { id: 'solide', label: 'Solide', seuil: 0 },
      { id: 'erode', label: 'Érodé', seuil: 10 },
      { id: 'fragile', label: 'Fragile', seuil: 20 },
    ],
    colonnes: [50, 75, 99, 115],
    risques: [
      { id: 'seisme', label: 'Tremblement de terre', actes: ['seisme'], issues: [USE, PIERRES, TOUT, TOUT, TOUT] },
      { id: 'secousse', label: 'Secousse mineure', actes: ['secousse'], issues: [USE, USE, PIERRES, TOUT, TOUT] },
      { id: 'arme-d-equipe', label: 'Arme d’équipe', actes: ['attaque'], qualites: ['arme-d-equipe'], issues: [USE, USE, PIERRES, PIERRES, TOUT] },
      { id: 'geant', label: 'Geste d’une créature énorme', actes: GESTES, tailles: ['enorme', 'monstrueuse'], issues: [RIEN, USE, USE, PIERRES, TOUT] },
      { id: 'explosion', label: 'Arme à explosion ou de zone', actes: ['attaque'], qualites: ['a-explosion', 'tir-de-zone'], issues: [RIEN, USE, USE, PIERRES, PIERRES] },
      { id: 'magie-de-zone', label: 'Magie de zone', actes: ['sortDeZone'], issues: [RIEN, USE, USE, PIERRES, PIERRES] },
      { id: 'poudre', label: 'Arme à poudre noire', actes: ['attaque'], qualites: ['a-poudre-noire'], issues: [RIEN, RIEN, USE, USE, PIERRES] },
      { id: 'geste', label: 'Geste brusque', actes: GESTES, tailles: ['moyenne', 'grande'], issues: [RIEN, RIEN, RIEN, USE, PIERRES] },
    ],
    eboulement: {
      rayonM: 3,
      flow: {
        kind: 'test', test: { skill: { id: 'esquive' }, difficulty: 'complexe' },
        reussite: surLaCible(coup({ plus: -1 }, { perSL: { every: 1, amount: -1 } })),
        echec: surLaCible(coup({})),
      },
    },
    effondrement: {
      flow: surLaCible(coup({ plus: 10 }), { op: 'condition', id: { id: 'a-terre' }, value: 1 }),
      degagement: {
        voies: [{ skill: { id: 'resistance' }, difficulty: 'accessible' }, { skill: { id: 'savoir', spec: 'geologie' }, difficulty: 'accessible' }],
        drCible: 10,
      },
    },
  },
  tenebres: {
    course: {
      kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', requireSL: 3, noSupport: true },
      reussite: { kind: 'sequence', etapes: [] },
      echec: surLaCible({ op: 'condition', id: { id: 'a-terre' }, value: 1 }),
    },
    seulPorteur: [{ op: 'testMod', amount: -10, sense: 'vue' }, { op: 'incomingAttackMod', mode: 'distance', amount: 20 }],
  },
});
const dissimulee = donnees.regles.find((r) => r.id === 'cible-dissimulee');
if (!dissimulee?.rangees) erreurs.push('regles.json › cible-dissimulee : rangées introuvables');
else {
  dissimulee.rangees.push({ id: 'regard-dans-le-noir', label: 'Regarder dans le noir', palier: 'tresDifficile', famille: 'circonstance' });
  dissimulee.source.note += ' ; LSS 38 l.43';
}
const tempete = donnees.trappings.find((t) => t.id === 'lampe-tempete')?.passive?.find((o) => o.op === 'light');
if (!tempete) erreurs.push('trappings.json › lampe-tempete : lumière introuvable');
else tempete.dirigee = true;

// LSS 35 l.41, l.49, l.59, l.69, l.79
const SCORES = { 'tunnel-patrouille': 0, 'tunnel-entretenu': 0, 'tunnel-deserte': 10, 'tunnel-delabre': 20, 'tunnel-occupe': 10 };
for (const [id, score] of Object.entries(SCORES)) {
  const temps = donnees.weather.conditions.find((c) => c.id === id);
  if (!temps) erreurs.push(`weather.json › ${id} : introuvable`);
  else temps.integrite = { regle: { id: 'souterrain' }, score };
}
const delabre = donnees.weather.conditions.find((c) => c.id === 'tunnel-delabre');
if (delabre?.epreuve?.echec?.kind !== 'effet') erreurs.push('weather.json › tunnel-delabre : échec inattendu');
else {
  delabre.epreuve.echec = {
    kind: 'choix', invite: 'S’épuiser plutôt qu’ébranler le tunnel ?', oui: delabre.epreuve.echec,
    non: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'perilDuLieu', acte: 'traversee', plus: 2 }] } },
  };
}

const enjeu = donnees.stakes.find((s) => s.id === 'etape-tunnel-delabre');
if (!enjeu) erreurs.push('stakes.json › etape-tunnel-delabre : introuvable');
else enjeu.template = 'Réussi : le Personnage passe sans rien ébranler. Échec : il reçoit un État Exténué, ou il ébranle le tunnel, qui risque de s’effondrer.';
const dernierDuCombat = donnees.stakes.findLastIndex((s) => s.cascade === 'combat');
donnees.stakes.splice(dernierDuCombat + 1, 0, {
  id: 'combat-integrite', type: 'stakes', label: 'Ébranler le lieu', cascade: 'combat',
  template: 'L’instabilité du lieu s’ajoute au dé. Plus le total est haut, plus le lieu souffre : fissures, éboulement, effondrement.',
  form: 'descripteur', rule: { id: 'souterrain', type: 'regle' }, source: lss(59, '38 l.86-118'),
}, {
  id: 'combat-degagement', type: 'stakes', label: 'Se dégager des décombres', cascade: 'combat',
  template: 'Les DR de tous s’ajoutent. À {drCible} DR, les ensevelis creusent une sortie. En dessous, l’air manque et ils suffoquent, sauf Point de Destin.',
  form: 'descripteur', rule: { id: 'souterrain', type: 'regle' }, source: lss(59, '38 l.104-106'),
});

for (const nom of ['regles', 'stakes']) {
  const vus = new Set();
  for (const { id } of donnees[nom]) { if (vus.has(id)) erreurs.push(`${nom}.json › ${id} : déjà présent`); vus.add(id); }
}
if (erreurs.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${erreurs.join('\n')}`);
  process.exit(1);
}
for (const nom of FICHIERS) writeFileSync(chemin(nom), serializeDataset(donnees[nom]));
console.log(`migration 7490 souterrains : ${FICHIERS.length} fichiers, ${Object.keys(SCORES).length} temps.`);
