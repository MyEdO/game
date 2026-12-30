/**
 * #6655, #6383, #6396 — une seule météo : `weather.json` porte tous les axes du ciel et leurs tables, `sea-navigation.json`
 * la navigation au vent ; `sea-weather.json` disparaît. EDOC 08 l.50-92 ; MDG 13 l.162-305
 *
 *   `sea-weather.json` `table`, `seasonMod`, `warmSeaMod`       `weather.json` `saisons[]` « mer-des-griffes », ses `decalages`
 *   `sea-weather.json` `precipitations`, `visibilites`, `vents` `weather.json`, mêmes noms
 *   `sea-weather.json` le reste                                 `sea-navigation.json` `vent`
 *   `weather.json` `saisons[].entries[].weather`                `temps`
 *   `weather.json` `conditions[].physicalTestMod: n`            `mods: [{ physiques: true, mod: n }]`
 *   `sea-weather.json` `skillMods`, `otherMod`, leur `desc`     `mods`, le reste des Tests en dernière rangée
 *   `sea-weather.json` « violente-tempete »                     `attaque: climat-extreme`. LDB 14 l.76
 *   `ambiance.json` `iso.weather` « pluie », « pluie-diluvienne » copiés à `iso.precipitations`, « legeres » de moitié
 *   op `meteoImposee` `temps`                                   `meteo.temps`
 *   scène `weather`, `visibilite`                               `meteo: { temps, visibilite }`
 *
 * ENTRÉES : `src/data/{weather,sea-weather,sea-navigation,profils-de-voyage,tables,spells,ambiance}.json`, les `*-projet.json` de `projets/`.
 * IDEMPOTENT : sans `sea-weather.json`, rien à faire ; FAIL-FAST avant toute écriture sur un formatage non canonique.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const TABLE_DE_MER = 'mer-des-griffes';
const donnee = (nom) => `${RACINE}src/data/${nom}.json`;
const ecrits = new Map();
const lire = (chemin) => {
  const texte = fs.readFileSync(chemin, 'utf8'), doc = JSON.parse(texte);
  if (serializeDataset(doc) !== texte) throw new Error(`${chemin} : formatage non canonique`);
  return doc;
};

/** `o`, sa clé `cle` remplacée sur place par les `champs`. */
const enPlace = (o, cle, champs) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (k === cle ? Object.entries(champs) : [[k, v]])));

/** `v`, chaque objet passé à `reecrire`, des feuilles vers la racine. */
const partout = (v, reecrire) => (Array.isArray(v) ? v.map((x) => partout(x, reecrire))
  : v && typeof v === 'object' ? reecrire(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, partout(x, reecrire)]))) : v);

const opDeMeteo = (o) => {
  if (o.op !== 'meteoImposee' || !o.temps) return o;
  const { meteo, ...reste } = o;
  return enPlace(reste, 'temps', { meteo: { temps: o.temps, ...meteo } });
};
const sceneSousLeCiel = (o) => {
  if (!o.layers || !(o.weather || o.visibilite)) return o;
  const { weather, visibilite, ...reste } = o;
  const [premiere] = Object.keys(o).filter((k) => k === 'weather' || k === 'visibilite');
  return Object.fromEntries(Object.entries(o).flatMap(([k]) => (k === premiere ? [['meteo', { ...(weather && { temps: weather }), ...(visibilite && { visibilite }) }]] : k in reste ? [[k, reste[k]]] : [])));
};

if (!fs.existsSync(donnee('sea-weather'))) console.log('RIEN À FAIRE — sea-weather.json n’est plus.');
else {
  const mer = lire(donnee('sea-weather')), ciel = lire(donnee('weather')), navigation = lire(donnee('sea-navigation')), profils = lire(donnee('profils-de-voyage'));
  const { id: _id, type: _type, label: _label, table, seasonMod, warmSeaMod, precipitations, visibilites, vents, ...navigationAuVent } = mer;
  const [{ source }] = table.entries;
  if (table.entries.some((r) => JSON.stringify(r.source) !== JSON.stringify(source))) throw new Error('sea-weather.json › table : rangées de sources différentes');

  const saisons = ciel.saisons.map((s) => ({ ...s, entries: s.entries.map((r) => enPlace(r, 'weather', { temps: r.weather })) }));
  const derniere = table.entries.length - 1;
  saisons.push({
    id: TABLE_DE_MER, label: 'Mer des Griffes', lieu: { id: 'mer' }, die: table.die,
    decalages: { saison: seasonMod.saisons, merChaude: { temperature: warmSeaMod, visibilite: warmSeaMod } },
    entries: table.entries.map(({ source: _source, ...r }, i) => (i === derniere ? { ...r, max: null } : r)),
    source: { ...source, note: 'MDG 13 l.164-182' },
  });
  ecrits.set(donnee('weather'), {
    ...ciel,
    saisons,
    conditions: ciel.conditions.map((c) => (c.physicalTestMod === undefined ? c : enPlace(c, 'physicalTestMod', { mods: [{ physiques: true, mod: c.physicalTestMod }] }))),
    precipitations: precipitations.map(({ skillMods, otherMod, desc: _desc, ...p }) => {
      const mods = [...(skillMods ?? []), ...(otherMod === undefined ? [] : [{ mod: otherMod }])];
      return mods.length ? enPlace(p, 'source', { mods, source: p.source }) : p;
    }),
    visibilites,
    vents: vents.map((v) => (v.id === 'violente-tempete' ? enPlace(v, 'source', { attaque: { id: 'climat-extreme' }, source: v.source }) : v)),
  });
  const { source: sourceDeNavigation, ...sections } = navigation;
  ecrits.set(donnee('sea-navigation'), { ...sections, vent: navigationAuVent, source: sourceDeNavigation });
  ecrits.set(donnee('profils-de-voyage'), profils.map((p) => (p.parDefaut ? { ...p, saisons: [...p.saisons, TABLE_DE_MER] } : p)));
  const ambiance = lire(donnee('ambiance')), { pluie, 'pluie-diluvienne': deluge } = ambiance.iso.weather;
  const rendus = { legeres: { ...pluie, alpha: 0.08, precip: { ...pluie.precip, density: 0.15 } }, abondantes: pluie, 'tres-abondantes': deluge };
  ecrits.set(donnee('ambiance'), { ...ambiance, iso: enPlace(ambiance.iso, 'visibilite', { precipitations: rendus, visibilite: ambiance.iso.visibilite }) });
  for (const nom of ['tables', 'spells']) ecrits.set(donnee(nom), partout(lire(donnee(nom)), opDeMeteo));

  const projets = fs.readdirSync(`${RACINE}projets`, { recursive: true }).filter((f) => f.endsWith('-projet.json'));
  for (const f of projets) {
    const chemin = `${RACINE}projets/${f}`, texte = fs.readFileSync(chemin, 'utf8');
    if (!/"(weather|visibilite)": \{/.test(texte)) continue;
    const doc = JSON.parse(texte), neuf = partout(doc, sceneSousLeCiel);
    const formes = [(d) => serializeDataset(d), (d) => `${JSON.stringify(d, null, 1)}\n`];
    const serialiser = formes.find((forme) => forme(doc) === texte);
    if (!serialiser) throw new Error(`${chemin} : formatage non canonique`);
    if (JSON.stringify(neuf) !== JSON.stringify(doc)) ecrits.set(chemin, serialiser(neuf));
  }
  for (const [chemin, contenu] of ecrits) fs.writeFileSync(chemin, typeof contenu === 'string' ? contenu : serializeDataset(contenu));
  fs.rmSync(donnee('sea-weather'));
  console.log(`migration 6655 : ${ecrits.size} fichiers écrits, sea-weather.json fondu.`);
}
