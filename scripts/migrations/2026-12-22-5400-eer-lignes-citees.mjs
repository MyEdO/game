/**
 * Migration #5400 — les entrées tirées de L'Empire en Ruine et de son Compagnon CITENT leur ligne (`source.note`),
 * les deux livres étant entrés au registre avec leur texte (`src/data/folio-line-align.test.ts`).
 *
 * ENTRÉES :
 *   - les documents de `src/data` qui citent l'un des deux livres  (les SEULS écrits)
 *   - `Source/**`                                                  (les chapitres des deux livres)
 *
 * Une `source` paginée sans note reçoit « <sigle> <chapitre> l.<ligne> » :
 *  - d'une entrée qui adresse sa prose (`descRef`), la ligne du premier bloc de l'adresse ;
 *  - d'une entrée de `LIGNES`, relevée au livre le 2026-12-22 ;
 *  - sinon, la première rubrique de sa page qui porte son libellé.
 * La ligne tombe sous le folio déclaré, sinon ARRÊT nominatif (exit 1), AUCUNE écriture. `FOLIOS` : le folio que le
 * livre dément, et celui de la ligne déjà citée. IDEMPOTENT : une `source` à note n'est pas touchée.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { tableTotale } from '../../src/lib/tableTotale.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SIGLES = { 'empire-en-ruine': 'EER', 'empire-en-ruine-compagnon': 'EERC' };

/** `document id[.champ de la source]` → [chapitre, ligne]. */
const LIGNES = {
  'creatures plongeur-de-la-mort': ['035', 27],
  'creatures incendiaire-de-tzeentch': ['024', 39],
  'creatures mourngul.provenanceDesMilieux': ['077', 5],
  'creatures ettin-maudit': ['078', 17],
  'creatures squig-colossal': ['079', 11],
  'creatures squig-colossal.provenanceDesMilieux': ['079', 5],
  'creatures crane-volant': ['123', 7],
  'creatures spectre-invoque': ['124', 7],
  'creatures terreur-abyssale': ['125', 7],
  'creatures tintamarre-vert': ['034', 9],
  'creatures aigle-geant.provenanceDesMilieux': ['015', 17],
  'creatures cochon-heraldique-ivre': ['049', 81],
  'creatures molosse-du-chaos-a-trois-tetes': ['084', 17],
  'creatures homme-bete-a-tete-de-renard.provenanceDesMilieux': ['090', 37],
  'creatures chamane-du-clan-jabo-fou.provenanceDesMilieux': ['079', 245],
  'creatures gobalafre-du-clan-jabo-fou': ['079', 273],
  'creatures gobalafre-du-clan-jabo-fou.provenanceDesMilieux': ['079', 245],
  'creatures fanatique-du-clan-jabo-fou.provenanceDesMilieux': ['079', 245],
  'creatures morveux-du-clan-jabo-fou': ['079', 335],
  'creatures morveux-du-clan-jabo-fou.provenanceDesMilieux': ['079', 245],
  'creatures rural': ['010', 47],
  'creatures rural.provenanceDesMilieux': ['010', 45],
  'creatures serviteur': ['010', 63],
  'creatures soldat.provenanceDesMilieux': ['010', 139],
  'creatures sergent.provenanceDesMilieux': ['010', 139],
  'creatures soldat-de-l-avant-garde.provenanceDesMilieux': ['054', 5],
  'creatures zombie-du-seigneur-des-tombes': ['126', 7],
  'creatures agent-du-spionwerber': ['098', 55],
  'creatures soldat-ostlander-imperial': ['053', 11],
  'creatures soldat-ostlander-imperial.provenanceDesMilieux': ['053', 5],
  'domains waaagh-mineure': ['079', 69],
  'groups kastor-et-ses-amis': ['010', 17],
  'groups ennemis-de-sa-foi': ['010', 35],
  'groups ceux-qui-ne-partagent-pas-sa-foi': ['010', 35],
  'skills ostland': ['052', 5],
  'trappings ghal-maraz': ['084', 447],
};

/** `document id` → [folio déclaré, folio de la ligne citée]. */
const FOLIOS = { 'tables magie-sauvage-eerc': [19, 18], 'vehicles le-carroburg': [113, 114] };

const normaliser = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/<[^>]*>/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Les lignes d'un livre, chacune à son chapitre, son rang et les folios qu'elle porte (celui d'entrée, celui de sortie). */
const lignesDe = tableTotale(Object.keys(SIGLES), (livre) => {
  let folio;
  const lignes = LECTEUR_DU_DISQUE.textes(livre).filter(({ fichier }) => /^\d{3} /.test(fichier)).flatMap(({ fichier, texte }) => texte.split('\n').map((ligne, i) => {
    const ancres = [...ligne.matchAll(/data-folio="(\d+)"/g)].map((m) => Number(m[1]));
    const enTete = /^[#\s-]*<span/.test(ligne);
    const entree = enTete ? ancres[0] : folio;
    folio = ancres.at(-1) ?? folio;
    return { ch: fichier.slice(0, 3), l: i + 1, ligne, norme: normaliser(ligne), folio: entree };
  }));
  return lignes;
});

/** La ligne du premier bloc d'une adresse. */
function ligneDeLAdresse({ book, ch, parts: [{ sec, secOcc, b0 }] }) {
  const section = LECTEUR_DU_DISQUE.lire(book, ch).sections.find((s) => s.slug === sec && s.occ === secOcc);
  const tete = normaliser(section.blocks[b0].md.split('\n')[0]).slice(0, 50);
  return lignesDe[book].find((x) => x.ch === ch && x.norme.startsWith(tete));
}

const arrets = [];
const ecritures = [];
for (const fichier of readdirSync(join(ROOT, 'src/data')).filter((f) => f.endsWith('.json') && f !== 'books.json')) {
  const brut = readFileSync(join(ROOT, 'src/data', fichier), 'utf8');
  if (!brut.includes('"empire-en-ruine')) continue;
  const document = fichier.replace(/\.json$/, '');
  const doc = JSON.parse(brut);
  let notes = 0;
  const visiter = (noeud, id, libelle, champ) => {
    if (Array.isArray(noeud)) return noeud.forEach((e) => visiter(e, id, libelle, champ));
    if (!noeud || typeof noeud !== 'object') return undefined;
    const [ici, nom, suite] = noeud.id === undefined ? [id, libelle, champ] : [noeud.id, noeud.label, ''];
    const { source } = noeud;
    const cle = `${document} ${ici}${suite}`;
    if (source && SIGLES[source.book] && typeof source.page === 'number') {
      const [avant, apres] = FOLIOS[cle] ?? [];
      if (source.page === avant) { source.page = apres; notes += 1; }
      if (source.note === undefined) {
        const lignes = lignesDe[source.book];
        const [ch, l] = LIGNES[cle] ?? [];
        const trouvee = ch ? lignes.find((x) => x.ch === ch && x.l === l)
          : noeud.descRef ? ligneDeLAdresse(noeud.descRef)
            : lignes.find((x) => x.folio === source.page && x.ligne.startsWith('#') && x.norme.includes(normaliser(nom)));
        if (!trouvee) arrets.push(`${cle} : aucune ligne de ${source.book} p.${source.page}`);
        else if (trouvee.folio !== source.page) arrets.push(`${cle} : ${trouvee.ch} l.${trouvee.l} tombe au folio ${trouvee.folio}, la source dit ${source.page}`);
        else { source.note = `${SIGLES[source.book]} ${trouvee.ch} l.${trouvee.l}`; notes += 1; console.log(`  ${cle} → ${source.note}`); }
      }
    }
    for (const [k, v] of Object.entries(noeud)) if (k !== 'source') visiter(v, ici, nom, suite || (Array.isArray(v) || noeud.id === undefined ? '' : `.${k}`));
    return undefined;
  };
  visiter(doc, undefined, undefined, '');
  if (!notes) continue;
  if (serializeDataset(JSON.parse(brut)) !== brut) arrets.push(`${fichier} : hors de son formatage`);
  ecritures.push([fichier, serializeDataset(doc), notes]);
}
if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} constat(s), RIEN n'a été écrit :\n${arrets.map((a) => `  ${a}`).join('\n')}`);
  process.exit(1);
}
for (const [fichier, texte] of ecritures) writeFileSync(join(ROOT, 'src/data', fichier), texte);
console.log(`migration 5400 (lignes citées) : ${ecritures.reduce((n, [, , k]) => n + k, 0)} geste(s), ${ecritures.length} fichier(s).`);
