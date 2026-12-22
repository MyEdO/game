/**
 * Migration #7488 — le Moral d'équipage passe au catalogue des jauges, ses effets en passifs de palier.
 *
 *   fichier              avant                                            après                                                      source
 *   `jauges.json`        une jauge                                        la jauge `moral-d-equipage`, sa cadence, ses paliers       MDG 14 l.141-202
 *   `crew-morale.json`   `{base, factors, bands}`                         `{jauge, paies, circonstances}`                            MDG 14 l.151-177
 *   `sea-events.json`    `cogue-pirate` : `navireHostile`                 son `tributLivre` note `deplaisir-de-manann`               MDG 14 l.170 ; MDG 15 l.150-151
 *   tout document        `{op: 'shipMorale', delta}`                      `{op: 'jauge', jauge, delta}`                              MDG 14 l.143
 *
 * `crewTestDR` d'une bande devient `skillDRBonus` sur `testType: 'tous'`, `desertionRoll` l'op `desertionALaRelache` ;
 * `captainCmdDR` devient `testMod` en DR de Commandement, au `parRole` du capitaine.
 *
 * Entrées : les jeux de données `src/data/*.json`, le paquet de test `src/scenes/fixtures/paquet-de-test.json` et tous les
 * projets livrés `<x>-projet.json` sous `projets/` (`cheminsDesProjetsLivres`).
 *
 * Un document à migrer hors de son formatage, un facteur désigné absent, une jauge ou un `cogue-pirate` déjà migrés à
 * moitié : ARRÊT nominatif (exit 1), AUCUNE écriture. Rejouée sur l'arbre migré : no-op byte-identique.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { cheminsDesProjetsLivres } from '../guards/lib/projetsLivres.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CATALOGUE = 'src/data/jauges.json';
const MORAL = 'src/data/crew-morale.json';
const JAUGE = 'moral-d-equipage';
const NOURRITURE = ['nourriture-au-dessus-des-rations', 'nourriture-biscuits-de-mer', 'nourriture-insuffisante'];
const CONSTATS = [
  { fait: 'manqueDeBras', facteur: 'manque-de-bras' },
  { fait: 'disette', facteur: 'nourriture-insuffisante' },
];
const TRIBUT = { evenement: 'cogue-pirate', facteur: 'deplaisir-de-manann', regle: 'mer-moral-deplaisir-de-manann-au-tribut' };

const lire = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const canoniqueDeScene = (doc) => `${JSON.stringify(doc, null, 1)}\n`;
const documents = [
  ...readdirSync(join(ROOT, 'src/data')).filter((f) => f.endsWith('.json')).map((f) => ({ rel: `src/data/${f}`, canonique: serializeDataset })),
  ...['src/scenes/fixtures/paquet-de-test.json', ...cheminsDesProjetsLivres(ROOT)].map((rel) => ({ rel, canonique: canoniqueDeScene })),
];

const arrets = [];
const ecritures = [];
let gestes = 0;

const moral = JSON.parse(lire(MORAL));
const catalogue = JSON.parse(lire(CATALOGUE));
const aMigrer = 'factors' in moral;
if (aMigrer && catalogue.some((j) => j.id === JAUGE)) arrets.push(`${CATALOGUE} : « ${JAUGE} » déjà là, alors que ${MORAL} porte encore « factors »`);

function passifsDeLaBande({ captainCmdDR, crewTestDR, desertionRoll }) {
  const passive = [
    ...(crewTestDR ? [{ op: 'skillDRBonus', testType: 'tous', bonus: crewTestDR }] : []),
    ...(desertionRoll ? [{ op: 'desertionALaRelache', seuil: desertionRoll }] : []),
  ];
  return {
    ...(passive.length ? { passive } : {}),
    ...(captainCmdDR ? { parRole: [{ role: { id: 'capitaine' }, passive: [{ op: 'testMod', amount: captainCmdDR, skills: [{ id: 'commandement' }], unite: 'dr' }] }] } : {}),
  };
}

if (aMigrer) {
  const { factors, bands } = moral;
  for (const id of [...NOURRITURE, ...CONSTATS.map((c) => c.facteur), TRIBUT.facteur]) if (!factors.some((f) => f.id === id)) arrets.push(`${MORAL} › factors : « ${id} » introuvable`);
  catalogue.push({
    id: JAUGE,
    type: 'jauges',
    label: moral.label,
    porteur: 'navire',
    base: moral.base,
    cadence: { semaines: 1 },
    facteurs: factors.map(({ id, label, effect, source }) => ({ id, label, effect, ...(NOURRITURE.includes(id) ? { groupe: 'nourriture' } : {}), source })),
    paliers: bands.map((b) => ({ min: b.min, max: b.max, id: b.id, label: b.label, desc: b.desc, ...passifsDeLaBande(b), source: b.source })),
    maison: 'Le livre ne dit pas comment se mêlent, dans une même semaine, des nourritures différentes (MDG 14 l.156, l.166, l.171) : la dernière mangée avant le recalcul compte seule.',
    source: moral.source,
  });
  ecritures.push([CATALOGUE, serializeDataset(catalogue)]);
}

/** `crew-morale.json` migré : la jauge, ses paies et ses constats. */
function config({ base: _base, factors, bands: _bands, source, ...enveloppe }) {
  const designe = (id) => ({ id });
  return {
    ...enveloppe,
    jauge: { id: JAUGE },
    paies: factors.filter((f) => f.wageMul !== undefined).map((f) => ({ facteur: designe(f.id), mul: f.wageMul, ...(f.recommendedPay ? { recommandee: true } : {}) })),
    circonstances: [
      ...factors.flatMap((f) => [
        ...(f.vivreSeul ? [{ fait: { vivreSeul: f.vivreSeul }, facteur: designe(f.id) }] : []),
        ...(f.maladieFaitRage ? [{ fait: 'maladie', facteur: designe(f.id) }] : []),
      ]),
      ...CONSTATS.map(({ fait, facteur }) => ({ fait, facteur: designe(facteur) })),
    ],
    maison: 'Le livre ne chiffre que l’effet de Moral d’une paie (MDG 14 l.151-177) : son coût, en multiple de la solde régulière, est une valeur maison.',
    source: { ...source, note: 'ch.14 « Navigation à bord de grands vaisseaux » — MODIFICATEURS DE MORAL (l.147-179).' },
  };
}

/** Le Flow du tribut livré : le facteur noté, sous sa règle optionnelle. */
const tributLivre = () => ({
  kind: 'si',
  condition: { kind: 'regle', regle: { id: TRIBUT.regle }, valeur: true },
  alors: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: JAUGE }, facteur: { id: TRIBUT.facteur } }] } },
});

/** Le nœud `noeud` migré, au chemin `ou` sous l'entrée `entree` : l'op `shipMorale`, et l'op `navireHostile` du tribut. */
function migre(noeud, ou, entree) {
  if (Array.isArray(noeud)) return noeud.map((e, i) => migre(e, `${ou}[${i}]`, e?.id ?? entree));
  if (typeof noeud !== 'object' || noeud === null) return noeud;
  if (noeud.op === 'shipMorale') {
    const { op: _op, ...charge } = noeud;
    gestes += 1;
    return { op: 'jauge', jauge: { id: JAUGE }, ...charge };
  }
  if (aMigrer && noeud.op === 'navireHostile' && entree === TRIBUT.evenement) {
    if (noeud.exigence !== 'fouille' || noeud.tributLivre) arrets.push(`${ou} : « navireHostile » n'exige pas la fouille, ou porte déjà son tribut`);
    gestes += 1;
    return { ...noeud, tributLivre: tributLivre() };
  }
  return Object.fromEntries(Object.entries(noeud).map(([cle, v]) => [cle, migre(v, `${ou}.${cle}`, entree)]));
}

for (const { rel, canonique } of documents) {
  if (aMigrer && rel === CATALOGUE) continue;
  const brut = lire(rel);
  const doc = JSON.parse(brut);
  const avant = gestes;
  let neuf = migre(doc, rel);
  if (aMigrer && rel === MORAL) { neuf = config(neuf); gestes += 1; }
  if (gestes === avant) continue;
  if (brut !== canonique(doc)) arrets.push(`${rel} : forme non canonique`);
  ecritures.push([rel, canonique(neuf)]);
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const [rel, texte] of ecritures) writeFileSync(join(ROOT, rel), texte, 'utf8');
console.log(`migration 7488 (Moral en jauge) : ${gestes} geste(s), ${ecritures.length} fichier(s).`);
