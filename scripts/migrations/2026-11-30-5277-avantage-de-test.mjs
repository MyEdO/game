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
 * Forme d'avant seule : une table ou le jeton absent ou révisé passe sans écriture. Pour une table à compléter,
 * une source documentaire introuvable arrête tout (exit 1), sans écriture.
 *
 * ENTRÉES : `src/data/tables.json`, `src/data/activities.json` et `src/data/regles.json`.
 * Chapitres CRB 046 et 047 sous `Source/`, lus par le lecteur du disque (`LECTEUR_DU_DISQUE`) lorsque les tables 5e sont à compléter.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { empreinteDeForme, remplacerLaFormeDAvant } from './lib/formeDAvant.mjs';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';
import { estErreur, fragmentBlocs, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TABLES = join(ROOT, 'src/data/tables.json');
const ACTIVITES = join(ROOT, 'src/data/activities.json');
const REGLES = join(ROOT, 'src/data/regles.json');
const CRB = 'core-rulebook-5e';

/** Empreintes des tables d'événements après L2b, avant leurs règles et l'Avantage de Test (`781bc9cf04`). */
const FORMES_L2B = {
  'tableau-des-evenements': '17b01b9c59ec9ffbda56b38b80e3874b0eee6ada545c0a4628b9ab00df67eb47',
  'evenements-regionaux': '2ebd1a0938b3ff9c08a0c871a41fdfd64457e5cf489b2dcf250cf394a05876b0',
  'evenements-de-personnage': '91ccff8c061a1fd32e1672f2453402b4f73ac08ab3cbaaa6b0fd8cae6bc24d06',
};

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
const aCompleter = tables.filter((table) => Object.hasOwn(FORMES_L2B, table.id) && empreinteDeForme(table) === FORMES_L2B[table.id]);
for (const doc of aCompleter) {
  const docId = doc.id;
  for (const [rid, patch] of Object.entries(RANGEES[docId] ?? {})) {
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
const reussite = marque?.outcomes?.find((o) => o.on === 'reussite');
const jetonDAvant = { op: 'grantReverseToken' };
const activitesModifiees = remplacerLaFormeDAvant(reussite?.ops, jetonDAvant, [{ ...jetonDAvant, sens: 'avantage' }]);

const regles = JSON.parse(readFileSync(REGLES, 'utf8'));
let reglesModifiees = false;
for (const table of aCompleter) {
  const r = REGLE_DE_LA_TABLE[table.id];
  table.rule = { id: r.id, type: 'regle' };
  if (!r.ch) { if (!regles.some((x) => x.id === r.id)) erreurs.push(`regles.json : ${r.id} introuvable`); continue; }
  const chapitre = LECTEUR_DU_DISQUE.lire(CRB, r.ch);
  const tete = chapitre?.sections.find((x) => x.slug === r.sec);
  if (!tete) { erreurs.push(`${r.id} : section ${r.sec} absente du chapitre ${r.ch}`); continue; }
  const descRef = { book: CRB, ch: r.ch, parts: [fragmentBlocs(chapitre, { sec: tete.slug, secOcc: tete.occ, b0: 0, b1: 0 })] };
  const unites = unitesDeLAdresse(chapitre, descRef);
  if (estErreur(unites)) { erreurs.push(`${r.id} : ${unites.error} ${unites.detail}`); continue; }
  const entree = { id: r.id, type: 'regles', label: r.label, descRef, source: { book: CRB, page: r.page, note: r.note } };
  if (!regles.some((x) => x.id === r.id)) {
    regles.push(entree);
    reglesModifiees = true;
  }
}

if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
for (const [cible, donnee, modifie] of [[TABLES, tables, aCompleter.length], [ACTIVITES, activites, activitesModifiees], [REGLES, regles, reglesModifiees]]) {
  if (!modifie) { console.log(`${cible} : aucune forme d’avant, rien à écrire`); continue; }
  writeFileSync(cible, serializeDataset(donnee));
  console.log(`${cible} : écrit`);
}
