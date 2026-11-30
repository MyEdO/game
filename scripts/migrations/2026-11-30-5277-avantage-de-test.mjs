/**
 * Migration #5277 lot L2c — l'Avantage et le Désavantage de Test (CRB 024 l.46-50) déclarés par les rangées des tables
 * d'événements du CRB (`src/data/tables.json`) et par l'Endeavour Study a Mark (`src/data/activities.json`), et le −1 DR
 * aux Tests sociaux de la prochaine aventure (CRB 046 l.57, l.85). Chaque table d'événements nomme la règle dont elle est
 * l'outil (`rule`), où renvoie l'enjeu de son tirage ; les deux règles du CRB entrent dans `src/data/regles.json`, prose par
 * adresse (le paragraphe d'ouverture du chapitre), comme celle du LDB 22.
 *
 * Une source d'Avantage est une op `grantReverseToken` à `sens` ; « pendant cet intermède » se dit `entreDeuxAventures`,
 * « pendant la prochaine aventure » est sa portée par défaut. Les Tests sociaux sont les Tests de Sociabilité du moteur
 * (`isSocialTest`, `src/engine/skills.ts`).
 *
 * FAIL-FAST : une rangée ou une entrée introuvable arrête tout (exit 1), sans écriture. Rejouée sur sa propre sortie,
 * elle n'écrit rien.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { lireChapitre } from '../source/lecteur-fs.mjs';
import { estErreur, fragmentBlocs, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TABLES = join(ROOT, 'src/data/tables.json');
const ACTIVITES = join(ROOT, 'src/data/activities.json');
const REGLES = join(ROOT, 'src/data/regles.json');
const CRB = 'core-rulebook-5e';

/** La règle de chaque table d'événements : celle du LDB existe, celles du CRB naissent du paragraphe d'ouverture de leur
 *  section de tête (`sec`). */
const REGLE_DE_LA_TABLE = {
  'tableau-des-evenements': { id: 'evenements-d-intermede' },
  'evenements-regionaux': { id: 'evenements-regionaux-d-intermede', label: 'Regional Events', ch: '046', sec: 'regional-events', page: 192, note: 'CRB 046 l.5' },
  'evenements-de-personnage': { id: 'evenements-de-personnage-d-intermede', label: 'Character Events', ch: '047', sec: 'character-events', page: 194, note: 'CRB 047 l.5' },
};

/** Une source d'Avantage, valable entre deux aventures seulement quand `intermede`. */
const avantage = (porte, { intermede = false, illimite = false } = {}) => ({
  op: 'grantReverseToken', ...porte, sens: 'avantage', ...(illimite ? { illimite: true } : {}), ...(intermede ? { entreDeuxAventures: true } : {}),
});
/** −1 DR aux Tests de Sociabilité pendant la prochaine aventure. */
const socialMoinsUn = { op: 'charDRBonus', characteristic: 'sociabilite', bonus: -1, pourLaProchaineAventure: true };

const SOCIAL = 'Tests sociaux = Tests de Sociabilité du moteur (`isSocialTest`)';

/** Ce que chaque rangée gagne : ses ops d'office (`ops`), les ops de la branche « oui » de son achat (`achat`). */
const RANGEES = {
  'evenements-regionaux': {
    // CRB 046 l.41
    festivities: { ops: [avantage({ skill: { id: 'ragot' } }, { intermede: true, illimite: true })] },
    // CRB 046 l.57
    'inclement-weather': { ops: [socialMoinsUn], maison: `Inclement Weather : ${SOCIAL}` },
    // CRB 046 l.61
    'religious-mania': { ops: [avantage({ skill: { id: 'priere' } }, { intermede: true, illimite: true })] },
    // CRB 046 l.85
    'glorious-weather': { ops: [socialMoinsUn], maison: `Glorious Weather : ${SOCIAL}` },
    // CRB 046 l.97 : les deux Tests de Foment Dissent (CRB 048 l.133-135).
    riots: { ops: [
      avantage({ activite: { id: 'semer-dissension-5e' } }, { intermede: true, illimite: true }),
      avantage({ activite: { id: 'semer-dissension-emeute-5e' } }, { intermede: true, illimite: true }),
    ] },
  },
  'evenements-de-personnage': {
    // CRB 047 l.49
    'a-useful-connection': {
      ops: [avantage({ activite: { id: 'recherche-de-savoir-5e' } }, { intermede: true })],
      maison: 'A Useful Connection : l’Avantage vaut sur le Test du Research Lore offert ; la Commission attend la Commission 5e',
    },
    // CRB 047 l.57
    'arcane-auction': { achat: [avantage({ activite: { id: 'recherche-de-savoir-5e' } }, { intermede: true })] },
  },
};

const erreurs = [];
const contient = (liste, op) => liste.some((o) => JSON.stringify(o) === JSON.stringify(op));
const ajouter = (liste, ops) => { for (const op of ops) if (!contient(liste, op)) liste.push(op); };

const tables = JSON.parse(readFileSync(TABLES, 'utf8'));
for (const [docId, rangees] of Object.entries(RANGEES)) {
  const doc = tables.find((t) => t.id === docId);
  if (!doc) { erreurs.push(`tables.json : document ${docId} introuvable`); continue; }
  for (const [rid, patch] of Object.entries(rangees)) {
    const r = doc.entries.find((e) => e.id === rid);
    if (!r) { erreurs.push(`${docId} › ${rid} : rangée introuvable`); continue; }
    if (patch.ops) ajouter(r.ops, patch.ops);
    if (patch.achat) {
      const oui = r.consequence?.kind === 'si' && r.consequence.alors?.kind === 'choix' ? r.consequence.alors.oui : undefined;
      if (oui?.kind !== 'effet' || oui.effet.type !== 'ops') { erreurs.push(`${docId} › ${rid} : branche d’achat introuvable`); continue; }
      ajouter(oui.effet.ops, patch.achat);
    }
    if (patch.maison) r.maison = patch.maison;
  }
}

// CRB 048 l.212 : l'Avantage sur un Test concernant la cible, une fois pendant la prochaine aventure.
const activites = JSON.parse(readFileSync(ACTIVITES, 'utf8'));
const marque = activites.find((a) => a.id === 'observer-une-cible-5e');
const jeton = marque?.outcomes?.find((o) => o.on === 'reussite')?.ops?.find((o) => o.op === 'grantReverseToken');
if (!jeton) erreurs.push('activities.json › observer-une-cible-5e : jeton de la réussite introuvable');
else jeton.sens = 'avantage';

const regles = JSON.parse(readFileSync(REGLES, 'utf8'));
for (const [tableId, r] of Object.entries(REGLE_DE_LA_TABLE)) {
  const table = tables.find((t) => t.id === tableId);
  if (!table) { erreurs.push(`tables.json : document ${tableId} introuvable`); continue; }
  table.rule = { id: r.id, type: 'regle' };
  if (!r.ch) { if (!regles.some((x) => x.id === r.id)) erreurs.push(`regles.json : ${r.id} introuvable`); continue; }
  const chapitre = lireChapitre(CRB, r.ch);
  const tete = chapitre.sections.find((x) => x.slug === r.sec);
  if (!tete) { erreurs.push(`${r.id} : section ${r.sec} absente du chapitre ${r.ch}`); continue; }
  const descRef = { book: CRB, ch: r.ch, parts: [fragmentBlocs(chapitre, { sec: tete.slug, secOcc: tete.occ, b0: 0, b1: 0 })] };
  const unites = unitesDeLAdresse(chapitre, descRef);
  if (estErreur(unites)) { erreurs.push(`${r.id} : ${unites.error} ${unites.detail}`); continue; }
  const entree = { id: r.id, type: 'regles', label: r.label, descRef, source: { book: CRB, page: r.page, note: r.note } };
  const i = regles.findIndex((x) => x.id === r.id);
  if (i >= 0) regles[i] = entree; else regles.push(entree);
}

if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
for (const [cible, donnee] of [[TABLES, tables], [ACTIVITES, activites], [REGLES, regles]]) {
  const texte = serializeDataset(donnee);
  if (texte === readFileSync(cible, 'utf8')) { console.log(`${cible} : déjà migré, rien à écrire`); continue; }
  writeFileSync(cible, texte);
  console.log(`${cible} : écrit`);
}
