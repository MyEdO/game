/**
 * Migration #6551 — les tables de rencontre de voyage deviennent des documents de `tables.json` tirées (`kind: 'tiree'`)
 * de nature `rencontre` (`nature: 'rencontre'`).
 *
 * GESTES :
 * - `rencontres-edoc.json` (EDOC 08 l.182-233) : ses trois tables entrent dans `tables.json` (`rencontres-positives`,
 *   `rencontres-fortuites`, `rencontres-dangereuses`, chacune à sa `categorie`) ; chaque `desc` de rangée devient
 *   l'adresse de sa case au livre (`descRef`) ; `stageOutcome: 'fullRecovery'` devient ses ops (`guerisonComplete`,
 *   `removeCondition` de tous les Exténué) ; `embuscadeDeRoute` porte la surprise (`surpris`) ; l'enjeu d'un Test de
 *   rangée cite la fiche de sa rangée (`effectTableRows`). Le fichier et sa définition disparaissent.
 * - `peripeties.json` (LDB 51 l.210-221) : sa table entre dans `tables.json` (`peripeties`) ; son `kind` de rangée devient
 *   ses ops et sa conséquence (LDB 51 l.212, l.215, l.221) ; son `tirageQuotidien` part au modèle de progression du Cœur
 *   (`ModeleDeProgression.voyage.cadence`). Les rangées `voleurs` et `mauvaise-influence`, homonymes d'EDOC, prennent
 *   le suffixe `-ldb`. Le fichier disparaît.
 * - CRB 076 l.158-228 (route, rivière, compagnons de route, vie urbaine) et Lustria 83 l.110-127, l.135-147 (jungle,
 *   rivière) entrent dans `tables.json` : id, libellé, `descRef`, aucune prose, aucune op.
 * - `profils-de-voyage.json` : `edoc` nomme ses tables d'Étape (`tablesDEtape`) ; le profil `lustrie` entre avec les
 *   siennes et ses modificateurs d'Étapes exprimables (Lustria 83 l.15).
 * - `stakes.json` : l'enjeu `rencontre-du-jour` entre, à la fiche des péripéties (`peripeties-de-voyage`) ; `etape-rencontre`
 *   et `route-peripetie` ne nomment plus une seule table.
 * - `reglesOptionnelles.json` : `voyage-rencontres-du-jour`, la cadence 5e (CRB 076 l.183), entre.
 *
 * ENTRÉES : lues et écrites — `src/data/tables.json`, `src/data/profils-de-voyage.json`, `src/data/stakes.json`,
 * `src/data/reglesOptionnelles.json` ; lues puis supprimées — `src/data/rencontres-edoc.json`, `src/data/peripeties.json` ;
 * lu — `Source/` (EDOC 08, LDB 51, CRB 076, Lustria 83).
 * FORME D'AVANT SEULE : le geste ne s'ouvre que si les deux fichiers d'avant existent et qu'aucune des tables neuves
 * n'est dans `tables.json`. FAIL-FAST — avant toute écriture, sortie 1 : un fichier hors de son formatage, une adresse qui
 * ne résout pas, une rangée d'avant inconnue.
 * IDEMPOTENT : rejouée sur l'état final, les fichiers d'avant sont absents et rien ne s'écrit.
 */
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';
import { cellRefFor, estErreur, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { memeTexte } from '../../src/data/schemas/source/decoupe/unites.ts';
import { tablesDeLaLigne } from '../../src/data/schemas/source/decoupe/tables-de-section.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const chemin = (rel) => join(ROOT, rel);
const EDOC = 'src/data/rencontres-edoc.json';
const PERIPETIES = 'src/data/peripeties.json';
const TABLES = 'src/data/tables.json';
const PROFILS = 'src/data/profils-de-voyage.json';
const STAKES = 'src/data/stakes.json';
const OPTIONS = 'src/data/reglesOptionnelles.json';

if (!existsSync(chemin(EDOC)) || !existsSync(chemin(PERIPETIES))) {
  console.log('migration 6551 tables de rencontre : 0 geste.');
  process.exit(0);
}

const erreurs = [];
const lire = (rel) => {
  const texte = readFileSync(chemin(rel), 'utf8');
  const valeur = JSON.parse(texte);
  if (serializeDataset(valeur) !== texte) erreurs.push(`${rel} : formatage non canonique`);
  return valeur;
};
const edoc = lire(EDOC);
const peripeties = lire(PERIPETIES);
const tables = lire(TABLES);
const profils = lire(PROFILS);
const stakes = lire(STAKES);
const options = lire(OPTIONS);

/** L'adresse de la case `col` de la rangée `row` de la table de la section `sec` du chapitre `ch` du livre `book`, de titre
 *  `titre` s'il est donné : celle que `judge` rend (`cellRefFor`), qui ne nomme la table que si la rangée l'exige. */
function caseDuLivre(book, ch, sec, row, col, titre) {
  const chapitre = LECTEUR_DU_DISQUE.lire(book, ch);
  if (!chapitre) { erreurs.push(`${book} ${ch} : chapitre introuvable`); return undefined; }
  const section = chapitre.sections.find((s) => s.slug === sec);
  if (!section) { erreurs.push(`${book} ${ch} › ${sec} : section introuvable`); return undefined; }
  const tables = tablesDeLaLigne(section, row).filter((t) => titre === undefined || t.table.titre === titre);
  if (tables.length !== 1) { erreurs.push(`${book} ${ch} › ${sec} › ${row} : ${tables.length} table(s) portent la rangée`); return undefined; }
  const [{ table, cle }] = tables;
  const ligne = table.rows.find((r) => memeTexte(r[0] ?? '', row));
  const colonne = table.headers.findIndex((h) => memeTexte(h, col));
  const fragment = ligne && colonne >= 0 ? cellRefFor(chapitre, { sec, secOcc: section.occ, table: cle, headers: table.headers, row: ligne, col: colonne }) : null;
  if (!fragment) { erreurs.push(`${book} ${ch} › ${sec} › ${row} × ${col} : case sans adresse`); return undefined; }
  const descRef = { book, ch, parts: [fragment] };
  const unites = unitesDeLAdresse(chapitre, descRef);
  if (estErreur(unites)) erreurs.push(`${book} ${ch} › ${sec} › ${row} : ${unites.error} ${unites.detail ?? ''}`);
  return descRef;
}

const RIEN = { kind: 'sequence', etapes: [] };
const auGroupe = (...ops) => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops } });
const GUERISON = [{ op: 'guerisonComplete' }, { op: 'removeCondition', id: { id: 'extenue' }, all: true }];
const enjeuDeRangee = (kind, entryId) => ({ key: { dataset: 'voyage', kind, entryId, entryCategory: 'effectTableRows' } });

/** Réécrit l'enjeu d'un Test de rangée d'EDOC vers la fiche de sa rangée, et la surprise d'une embuscade. */
function migrerLaConsequence(noeud) {
  if (Array.isArray(noeud)) return noeud.map(migrerLaConsequence);
  if (noeud === null || typeof noeud !== 'object') return noeud;
  const sortie = Object.fromEntries(Object.entries(noeud).map(([k, v]) => [k, migrerLaConsequence(v)]));
  if (sortie.op === 'embuscadeDeRoute' && sortie.surpris === undefined) sortie.surpris = true; // EDOC 08 l.227
  if (sortie.key?.entryCategory === 'rencontresDangereuses' || sortie.key?.entryCategory === 'rencontresPositives' || sortie.key?.entryCategory === 'rencontresFortuites') sortie.key.entryCategory = 'effectTableRows';
  return sortie;
}

// ── EDOC 08 ─────────────────────────────────────────────────────────────────────────────────────────────────
const FOLIOS_EDOC = { positives: 35, fortuites: 35, dangereuses: 36 };
const LIGNES_EDOC = { positives: '186-199', fortuites: '201-217', dangereuses: '219-233' };
const LIBELLES_EDOC = { positives: 'Rencontres positives', fortuites: 'Rencontres fortuites', dangereuses: 'Rencontres dangereuses' };
const pad = (n) => (n === 100 ? '00' : String(n).padStart(2, '0'));
const tablesEdoc = Object.entries(edoc.tables).map(([categorie, rangees]) => {
  const ligneDuLivre = (r) => (categorie === 'positives' ? `${pad(r.min)}-${pad(r.max)}` : `${r.min}-${r.max === 100 ? '00' : r.max}`);
  return {
    id: `rencontres-${categorie}`, type: 'tables', kind: 'tiree', label: LIBELLES_EDOC[categorie],
    source: { book: 'ennemi-dans-l-ombre-compagnon', page: FOLIOS_EDOC[categorie], note: `EDOC 08 l.${LIGNES_EDOC[categorie]}` },
    die: edoc.die, enjeu: { key: { dataset: 'voyage', kind: 'etape-rencontre' } }, nature: 'rencontre', categorie,
    entries: rangees.map((r) => {
      const inconnus = Object.keys(r).filter((k) => !['min', 'max', 'id', 'label', 'desc', 'consequence', 'stageOutcome'].includes(k));
      if (inconnus.length) erreurs.push(`${EDOC} › ${r.id} : champs inconnus ${inconnus.join(', ')}`);
      return {
        min: r.min, max: r.max, id: r.id, label: r.label,
        descRef: caseDuLivre('ennemi-dans-l-ombre-compagnon', '08', `rencontres-${categorie}`, ligneDuLivre(r), 'Rencontre'),
        ops: r.stageOutcome === 'fullRecovery' ? GUERISON : [], // EDOC 08 l.198
        ...(r.consequence ? { consequence: migrerLaConsequence(r.consequence) } : {}),
      };
    }),
  };
});

// ── LDB 51 ──────────────────────────────────────────────────────────────────────────────────────────────────
const HOMONYMES = new Set(['voleurs', 'mauvaise-influence']);
const PAR_KIND = {
  reposant: () => ({ ops: GUERISON }), // LDB 51 l.212
  narratif: () => ({ ops: [] }),
  ereintant: (id) => ({ // LDB 51 l.215
    ops: [],
    consequence: {
      kind: 'test',
      test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'accessible', stake: enjeuDeRangee('route-peripetie-survie', id) },
      reussite: RIEN,
      echec: auGroupe({ op: 'condition', id: { id: 'extenue' }, value: 1 }, { op: 'jourDeRetard' }),
    },
  }),
  attaque: (id) => ({ // LDB 51 l.221
    ops: [],
    consequence: {
      kind: 'test',
      test: { skill: { id: 'perception' }, difficulty: 'accessible', stake: enjeuDeRangee('route-peripetie-perception', id) },
      reussite: auGroupe({ op: 'embuscadeDeRoute', surpris: false }),
      echec: auGroupe({ op: 'embuscadeDeRoute', surpris: true }),
    },
  }),
};
const tablePeripeties = {
  id: 'peripeties', type: 'tables', kind: 'tiree', label: peripeties.label, source: peripeties.source, die: peripeties.die,
  enjeu: { key: { dataset: 'voyage', kind: 'route-peripetie-table' } }, nature: 'rencontre',
  entries: peripeties.entries.map((r) => {
    const forme = PAR_KIND[r.kind];
    if (!forme) { erreurs.push(`${PERIPETIES} › ${r.id} : kind « ${r.kind} » inconnu`); return undefined; }
    const id = HOMONYMES.has(r.id) ? `${r.id}-ldb` : r.id;
    return { min: r.roll, max: r.roll, id, label: r.label, descRef: caseDuLivre('livre-de-base', '51', 'peripeties', String(r.roll), 'Péripéties'), ...forme(id) };
  }),
};

// ── CRB 076, Lustria 83 ─────────────────────────────────────────────────────────────────────────────────────
const D10 = { n: 1, sides: 10 };
const D100 = { n: 1, sides: 100 };
/** Les rangées qui renvoient à une autre table, tirée une fois pour le groupe (`tirageCommun`). CRB 076 l.166, l.193 ;
 *  Lustria 83 l.118 */
const tirageCommun = (id) => [{ op: 'tirageCommun', table: { id } }];
const RENVOIS = {
  'voyageurs-sur-la-route': tirageCommun('compagnons-de-route'),
  'voyageurs-sur-la-riviere': tirageCommun('compagnons-de-route'),
  'mal-nauseabond': tirageCommun('poxes-du-chaudron'),
};
/** Une table du chapitre `chapitre` (livre, chapitre, colonne des rangées, dé par défaut, enjeu) : ses rangées
 *  `[clé de ligne, min, max, id, libellé]`, chacune adressée à sa case `col`. */
function tableDuLivre({ book, ch, col, die: deDuChapitre, enjeu }, { id, label, page, note, sec, titre, die = deDuChapitre, lieu, rangees }) {
  return {
    id, type: 'tables', kind: 'tiree', label, source: { book, page, note }, die, enjeu: { key: { dataset: 'voyage', kind: enjeu } }, nature: 'rencontre',
    ...(lieu ? { lieu: { id: lieu } } : {}),
    entries: rangees.map(([row, min, max, rid, libelle]) => ({ min, max, id: rid, label: libelle, descRef: caseDuLivre(book, ch, sec, row, col, titre), ops: RENVOIS[rid] ?? [] })),
  };
}
const d10 = (liste) => liste.map(([rid, libelle], i) => [String((i + 1) % 10), i + 1, i + 1, rid, libelle]);
const CRB = { book: 'core-rulebook-5e', ch: '076', col: 'Encounter', die: D10, enjeu: 'rencontre-du-jour' };
const tablesDuCrb = [
  tableDuLivre(CRB, { id: 'rencontres-de-route', label: 'Voyage par la route', page: 268, note: 'CRB 076 l.158-171', sec: 'roads-rivers', titre: 'TRAVELLING BY ROAD', lieu: 'route', rangees: d10([
    ['sanctuaire-de-bord-de-route', 'Sanctuaire en bord de route'], ['barriere-de-peage', 'Barrière de péage'], ['cortege-funebre', 'Cortège funèbre'],
    ['gibet-de-la-route', 'Gibet'], ['voyageurs-sur-la-route', 'Compagnons de route'], ['auberge-de-bord-de-route', 'Auberge de bord de route'],
    ['totem-d-hommes-betes', 'Totem d’hommes-bêtes'], ['troupes-en-marche', 'Troupes en marche'], ['cadavre-sur-la-route', 'Cadavre'], ['bucher-de-la-route', 'Bûcher'],
  ]) }),
  tableDuLivre(CRB, { id: 'rencontres-de-riviere', label: 'Voyage par la rivière', page: 269, note: 'CRB 076 l.185-198', sec: 'sights-and-sounds-of-the-empire', titre: 'TRAVELLING BY RIVER', lieu: 'riviere', rangees: d10([
    ['arbre-noye', 'Arbre noyé'], ['bac-de-la-riviere', 'Bac'], ['barque-du-mort', 'Barque du mort'], ['prise-du-pecheur', 'Prise du pêcheur'],
    ['voyageurs-sur-la-riviere', 'Compagnons de route'], ['barge-pestiferee', 'Barge pestiférée'], ['fete-au-fil-de-l-eau', 'Fête au fil de l’eau'],
    ['camp-abandonne', 'Camp abandonné'], ['tir-de-semonce', 'Tir de semonce'], ['gibets-de-la-rive', 'Gibets de la rive'],
  ]) }),
  tableDuLivre(CRB, { id: 'compagnons-de-route', label: 'Compagnons de route', page: 270, note: 'CRB 076 l.200-213', sec: 'sights-and-sounds-of-the-empire', titre: 'FELLOW TRAVELLERS', rangees: d10([
    ['voyageurs-gens-du-vieux-monde', 'Gens du Vieux Monde'], ['voyageurs-marchands', 'Marchands'], ['voyageurs-la-loi', 'La Loi'],
    ['voyageurs-individus-louches', 'Individus louches'], ['voyageurs-saltimbanques', 'Saltimbanques'], ['voyageurs-nobles', 'Noblesse'],
    ['voyageurs-halflings', 'Halflings'], ['voyageurs-nains', 'Nains'], ['voyageurs-elfes', 'Elfes'], ['voyageurs-de-contrees-lointaines', 'Voyageurs de contrées lointaines'],
  ]) }),
  tableDuLivre(CRB, { id: 'vie-urbaine', label: 'Vie urbaine', page: 271, note: 'CRB 076 l.215-228', sec: 'sights-and-sounds-of-the-empire', titre: 'CITY LIFE', lieu: 'ville', rangees: d10([
    ['tas-d-ordures', 'Tas d’ordures'], ['boucherie-de-la-rue', 'Boucherie'], ['sorciere-brulee', 'Sorcière brûlée'], ['carrosse-de-noble', 'Carrosse de noble'],
    ['avis-de-chasseur-de-sorcieres', 'Avis de chasseur de sorcières'], ['bouche-d-egout', 'Bouche d’égout'], ['precheur-de-rue', 'Prêcheur de rue'],
    ['etal-de-tourtes-halfling', 'Étal de tourtes halfling'], ['soldats-en-permission', 'En permission'], ['ogre-endormi', 'Ogre endormi'],
  ]) }),
];
const LUSTRIA = { book: 'lustria', ch: '83', col: 'Encounter', enjeu: 'etape-rencontre' };
const tablesDeLustria = [
  tableDuLivre(LUSTRIA, { id: 'rencontres-de-jungle', label: 'Rencontres de la jungle', page: 205, note: 'Lustria 83 l.106-127', sec: 'jungle-encounters', titre: 'JUNGLE ENCOUNTERS TABLE', die: D100, rangees: [
    ['01–05', 1, 5, 'migration-de-lezards-tonnerre', 'Migration de lézards-tonnerre'], ['06-15', 6, 15, 'pieges-des-hommes-lezards', 'Pièges des hommes-lézards'],
    ['16-25', 16, 25, 'predateurs-a-l-affut', 'Prédateurs à l’affût'], ['26-35', 26, 35, 'crues-subites', 'Crues subites'],
    ['36-45', 36, 45, 'mal-nauseabond', 'Mal nauséabond'], ['46-50', 46, 50, 'vivres-gates', 'Vivres gâtés'], ['51-60', 51, 60, 'terre-avide', 'Terre avide'],
    ['61-65', 61, 65, 'malediction-magique', 'Malédiction magique'], ['66-70', 66, 70, 'pistes-mouvantes', 'Pistes mouvantes'],
    ['71-75', 71, 75, 'nuage-de-spores', 'Nuage de spores'], ['76-85', 76, 85, 'nuee-d-insectes', 'Nuée d’insectes'],
    ['86-90', 86, 90, 'eruption-volcanique', 'Éruption volcanique'], ['91-95', 91, 95, 'mauvais-presages', 'Mauvais présages'],
    ['96-100', 96, 100, 'protections-de-desorientation', 'Protections de désorientation'],
  ] }),
  tableDuLivre(LUSTRIA, { id: 'rencontres-de-riviere-lustrie', label: 'Rencontres de rivière (Lustrie)', page: 206, note: 'Lustria 83 l.129-147', sec: 'river-travel', titre: 'RIVER ENCOUNTERS', die: D10, lieu: 'riviere', rangees: [
    ['1', 1, 1, 'greement-arrache', 'Gréement arraché'], ['2', 2, 2, 'gouvernail-brise', 'Gouvernail brisé'], ['3', 3, 3, 'machoires-claquantes', 'Mâchoires claquantes'],
    ['4', 4, 4, 'hauts-fonds-traitres', 'Hauts-fonds traîtres'], ['5', 5, 5, 'rapides-de-la-riviere', 'Rapides'], ['6', 6, 6, 'bome-folle', 'Bôme folle'],
    ['7-8', 7, 8, 'debris-genants', 'Débris gênants'], ['9-10', 9, 10, 'vent-contraire', 'Vent contraire'],
  ] }),
];

const neuves = [...tablesEdoc, tablePeripeties, ...tablesDuCrb, ...tablesDeLustria];
for (const t of neuves) if (tables.some((x) => x.id === t.id)) erreurs.push(`${TABLES} › ${t.id} : déjà présente`);

// ── Profils de voyage ───────────────────────────────────────────────────────────────────────────────────────
const profilEdoc = profils.find((p) => p.id === 'edoc');
if (!profilEdoc || profilEdoc.tablesDEtape) erreurs.push(`${PROFILS} › edoc : absent ou déjà migré`);
if (profils.some((p) => p.id === 'lustrie')) erreurs.push(`${PROFILS} › lustrie : déjà présent`);

// ── Enjeux, règle optionnelle ───────────────────────────────────────────────────────────────────────────────
const enjeu = (id) => stakes.find((s) => s.id === id);
if (!enjeu('etape-rencontre') || !enjeu('route-peripetie') || enjeu('rencontre-du-jour')) erreurs.push(`${STAKES} : enjeux d'avant introuvables ou déjà migrés`);
if (options.some((o) => o.id === 'voyage-rencontres-du-jour')) erreurs.push(`${OPTIONS} › voyage-rencontres-du-jour : déjà présente`);

if (erreurs.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${erreurs.join('\n')}`);
  process.exit(1);
}

tables.push(...neuves);
profilEdoc.tablesDEtape = tablesEdoc.map((t) => t.id);
profils.push({
  id: 'lustrie', type: 'profils-de-voyage', label: 'Expédition dans la jungle', source: { book: 'lustria', page: 202, note: 'Lustria 83 l.9-17' },
  modificateurs: [
    { quand: { kind: 'mouvementDuGroupe', op: '<=', value: 3 }, effet: { ajoute: 1 } },
    { quand: { kind: 'all', of: [{ kind: 'groupeEnSelle' }, { kind: 'mouvementDuGroupe', op: '>=', value: 6 }] }, effet: { ajoute: -1 } },
  ],
  tablesDEtape: tablesDeLustria.map((t) => t.id),
});
enjeu('etape-rencontre').template = 'La Rencontre de l’Étape : l’entrée tirée arrive au groupe.';
enjeu('route-peripetie').template = 'Sur un résultat de {seuil}, un événement survient et se tire sur la table de rencontres du jour ; sinon, rien ce jour-là.';
stakes.splice(stakes.indexOf(enjeu('etape-rencontre')) + 1, 0, {
  id: 'rencontre-du-jour', type: 'stakes', label: 'Rencontre du jour', cascade: 'voyage',
  template: 'La rencontre du jour : l’entrée tirée arrive au groupe.', form: 'descripteur', rule: { id: 'peripeties-de-voyage', type: 'regle' },
  source: { book: 'core-rulebook-5e', page: 269, note: 'CRB 076 l.183' },
});
const voisine = options.findIndex((o) => o.id === 'voyage-etapes-supplementaires');
options.splice(voisine, 0, {
  id: 'voyage-rencontres-du-jour', type: 'reglesOptionnelles', label: 'Rencontres du jour', ref: 'CRB 076 l.183',
  maison: 'CRB 076 l.183 laisse le tirage au MJ (« You may roll ») sans cadence : le dé quotidien d10 et la face de la route (LDB 51 l.208) sont maison.',
  group: 'Voyage', kind: 'flag', default: true, coeur: '5e',
  hint: 'Chaque jour de trajet, un d10 sur la face de la route fait survenir une rencontre, tirée sur la table de la route ou de la rivière du Core Rulebook.',
});

writeFileSync(chemin(TABLES), serializeDataset(tables));
writeFileSync(chemin(PROFILS), serializeDataset(profils));
writeFileSync(chemin(STAKES), serializeDataset(stakes));
writeFileSync(chemin(OPTIONS), serializeDataset(options));
unlinkSync(chemin(EDOC));
unlinkSync(chemin(PERIPETIES));
console.log(`migration 6551 tables de rencontre : ${neuves.length} table(s), 2 profil(s), 1 enjeu, 1 règle optionnelle, 2 fichier(s) retiré(s).`);
