/**
 * Migration #7270 — la forme des données de maladie (#6367, #6963, #5189) :
 *   - l'op `contractDisease` sans `incubation` suit celle de la maladie : `"raw"` tombe, et les ops de `TEMPS` déclarent
 *     la leur (« instantanée », ou les temps que donne le livre) ;
 *   - un symptôme déclare en `persistance` ce que joue l'échec de son Test de fin, à la place de `capabilities.endTest` :
 *     `PERSISTANCE` sous chaque cœur, `null` aux autres variantes ;
 *   - la capacité `infectionDePlaie` d'un symptôme nomme la maladie que forme l'Infection (`FORMEE`), à la place de `true` ;
 *   - la table de `MAISON` trace ce qu'elle tient pour acquis ;
 *   - les enjeux de `ENJEUX` déclarent leur `entryCategory`.
 *
 * ENTRÉES : les documents de `DOCUMENTS` (les SEULS écrits).
 *
 * TABLES FIGÉES, relues au livre le 2026-12-23. IDEMPOTENT : une op qui déclare son incubation, un symptôme qui déclare
 * sa `persistance`, une Infection qui nomme sa maladie et un enjeu qui déclare sa catégorie ne sont pas des gestes. Un document à écrire hors de son
 * formatage : ARRÊT nominatif (exit 1), AUCUNE écriture.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DOCUMENTS = ['breath-types', 'criticals', 'qualities', 'spells', 'stakes', 'symptoms', 'tables', 'trappings', 'weather'];

const instant = { incubation: 'instant' };
const jours = (dice) => ({ dice, unit: 'days' });
/** Document → entrée → temps que déclarent ses `contractDisease`. */
const TEMPS = {
  // LDB 20 l.27, l.145 ; CRB 039 l.65, l.179
  symptoms: { blesse: instant, gangrene: instant },
  // ADE II 04 l.243
  qualities: { 'de-mort-languissante': instant },
  tables: {
    'animal-neglige-suite': instant,
    // VDM 12 l.918
    'vdm-maladie-coups-de-poing-maudits': { incubation: jours({ n: 1, sides: 2 }), duration: jours({ n: 0, sides: 0, plus: 1 }) },
  },
};

/** Table → son `maison`. VDM 12 l.918 */
const MAISON = {
  'vdm-maladie-coups-de-poing-maudits': 'VDM 12 l.918 : les maladies de cette malédiction « se résorbent dans les 24 heures, après que le Personnage ait eu au moins une interaction sociale gênante ». Valeur maison, révisable : cette interaction est tenue pour acquise dans la journée, la maladie finit 24 heures après son apparition, sans Test de fin.',
};

const effet = (op) => ({ kind: 'effet', effet: { type: 'ops', ops: [op], on: 'target' } });
const auDR = (value, alors, sinon) => ({ kind: 'si', condition: { kind: 'slThreshold', op: '<=', value }, alors, sinon });
const contracte = (id) => effet({ op: 'contractDisease', disease: { id }, ...instant });
/** LDB 20 l.200, aux DR « Échec » et « Échec Stupéfiant » du cœur (CRB 024 l.97-108). */
const persistance = (echec, stupefiant) => auDR(stupefiant, contracte('infection-du-sang'),
  auDR(echec, contracte('blessure-purulente'), effet({ op: 'contractDisease', duration: jours({ n: 1, sides: 10 }), contraction: false })));
const PERSISTANCE = { '4e': persistance(-2, -6), '5e': persistance(-1, -5) };
/** CRB 039 l.173-175 */
const FORMEE = 'blessure-purulente';
const ENJEUX = ['maladie-test-quotidien', 'maladie-perte-localisee', 'maladie-persistance', 'maladie-fin-de-symptome'];

let gestes = 0;

/** Les `contractDisease` sous `noeud`. */
function* contractions(noeud) {
  if (!noeud || typeof noeud !== 'object') return;
  if (noeud.op === 'contractDisease') yield noeud;
  for (const v of Object.values(noeud)) yield* contractions(v);
}

function dater(doc, temps) {
  for (const op of contractions(doc)) if (op.incubation === 'raw') { delete op.incubation; gestes += 1; }
  for (const [id, champs] of Object.entries(temps ?? {})) {
    for (const op of contractions(doc.find((e) => e.id === id))) {
      if (op.incubation !== undefined) continue;
      Object.assign(op, structuredClone(champs));
      gestes += 1;
    }
  }
}

/** `objet`, où `cle` prend la place de `apres`, qu'elle suit ou, à `remplace`, qu'elle retire. */
const poser = (objet, apres, cle, valeur, remplace = false) => {
  const clefs = Object.entries(objet);
  for (const [k] of clefs) delete objet[k];
  for (const [k, v] of clefs) {
    if (k !== apres || !remplace) objet[k] = v;
    if (k === apres) objet[cle] = valeur;
  }
  gestes += 1;
};

function persister(symptomes) {
  for (const s of symptomes) {
    for (const v of s.variants ?? []) if (!('persistance' in v)) poser(v, 'perteLocalisee', 'persistance', null);
    if (!s.capabilities?.endTest) continue;
    poser(s, 'capabilities', 'persistance', PERSISTANCE['4e'], true);
    s.variants = [{
      when: { coeur: '5e' }, descRef: structuredClone(s.descRef), source: { ...s.source, note: 'LDB 20 l.200 ; CRB 024 l.97-108' },
      passive: null, passiveBySeverity: null, effects: null, onTick: null, aLaFin: null, perteLocalisee: null, persistance: PERSISTANCE['5e'],
      visiblePassive: null, visibleLocations: null, capabilities: null, groupeDeRemede: null, incision: null,
    }];
  }
}

function tracer(tables) {
  for (const t of tables) if (MAISON[t.id] && !t.maison) poser(t, 'label', 'maison', MAISON[t.id]);
}

function former(symptomes) {
  for (const { capabilities } of symptomes.flatMap((s) => [s, ...(s.variants ?? [])])) {
    if (capabilities?.infectionDePlaie !== true) continue;
    capabilities.infectionDePlaie = { id: FORMEE };
    gestes += 1;
  }
}

function categoriser(enjeux) {
  for (const e of enjeux) if (ENJEUX.includes(e.id) && !e.entryCategory) { e.entryCategory = 'symptoms'; gestes += 1; }
}

const arrets = [];
const sorties = DOCUMENTS.map((nom) => {
  const chemin = join(ROOT, 'src/data', `${nom}.json`);
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  const canonique = brut === serializeDataset(doc);
  const avant = gestes;
  dater(doc, TEMPS[nom]);
  if (nom === 'symptoms') { persister(doc); former(doc); }
  if (nom === 'tables') tracer(doc);
  if (nom === 'stakes') categoriser(doc);
  const touche = gestes > avant;
  if (touche && !canonique) arrets.push(`${nom}.json : forme non canonique`);
  return { chemin, texte: touche ? serializeDataset(doc) : null };
});

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const { chemin, texte } of sorties) if (texte !== null) writeFileSync(chemin, texte, 'utf8');
console.log(`migration 7270 (incubation par défaut, persistance, Infection, catégories d'enjeu) : ${gestes} geste(s).`);
