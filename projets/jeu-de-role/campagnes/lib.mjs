/**
 * Outillage d'AUTHORING de CAMPAGNE — helpers purs pour composer un projet (`ProjectDoc`, construit par
 * `documentDeProjet`, `src/noyau/documentDeProjet.ts`, via `projectDoc()` ci-dessous)
 * partagé par les générateurs `scripts/<dossier>/generate.mjs` (Arène, « Le Loup et la Saumure »,
 * « La Barge du sel »). Chaque générateur est le PROPRIÉTAIRE EXCLUSIF de son paquet
 * `projets/jeu-de-role/campagnes/<campagne>/<campagne>-projet.json` : l'artefact commité est l'octet de son `build()`
 * (`projets/jeu-de-role/suites/generateurs-byte-stables.test.ts`, #1522), et une édition du JSON hors générateur rougit
 * cette garde. Migration de ces campagnes vers un paquet MANUSCRIT : #1601.
 *
 * Lancé via tsx : `scene()` construit un `MapSpec` (format déclaratif) puis appelle `buildScene`
 * (`src/noyau/mapSpec.ts`) — MÊME compilateur headless-editor que les scénarios `src/scenes/…`. L'ASCII,
 * l'architecture, les murs, les couches et les rencontres passent par ce contrat. L'auteur écrit des IDS ; ce fichier ne fait
 * que les VALIDER exactement (fail-fast, doctrine « labels interdits »).
 */
import { buildScene, documentDeProjet, effetDArgentDuGroupe, emptyNarratif, idDuCorps } from '../../../src/noyau/index.ts';
import {
  especeDApparenceSchema,
  messageDEspeceInconnue,
  messageDeTenueInconnue,
  tenueFermeeSchema,
} from '../../../src/data/schemas/grammaire/valeurs/objets.ts';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references.ts';
import { entreeDe } from '../../../src/data/schemas/catalogue/catalogue.ts';
import { composerLeJeu } from '../../../src/hote/catalogue.ts';
import { estObjet } from '../../../src/lib/objet.mjs';

// ── VALIDATION id-only, à l'AUTHORING ───────────────────────────────────────────────────────
// L'auteur écrit des IDS STABLES (`snotling`, `resistance`, `arc`, `mendiant`) — le libellé est de
// l'AFFICHAGE (multilangue), jamais une clé (AGENTS.md, encadré id STABLE). Chaque résolveur VALIDE :
// un id valide passe tel quel, TOUT le reste → throw en pointant où trouver les ids (Compendium/
// catalogue). Les pickers de l'éditeur/Compendium aident à trouver l'id à la saisie.

/** Le catalogue de l'outil, hors de toute partie : la bibliothèque vivante sans règle maison (`composerLeJeu`). */
const CATALOGUE = () => composerLeJeu({ regles: {} });

/** Corps d'entité, chacun dans son catalogue : `creature` (bestiaire), `vehicule` (coque, `vehicles.json`, MDG 59-70),
 *  posés en `enemies[]` terse comme en `entities`. Valide → passe ; inconnu → throw (chercher au Compendium). */
const CORPS = {
  creature: { cle: 'creatures', catalogue: 'Bestiaire' },
  vehicule: { cle: 'vehicles', catalogue: 'Véhicules' },
  engin: { cle: 'siegeEngines', catalogue: 'Engins de siège' },
};
function corpsValide(e) {
  for (const [cle, { cle: dataset, catalogue }] of Object.entries(CORPS))
    if (e[cle] && !entreeDe(dataset, e[cle].id, CATALOGUE())) throw new Error(`campagne : ${cle} introuvable « ${e[cle].id} » (Compendium → ${catalogue}).`);
}
/** Compétence : skillId STABLE. Valide → passe ; inconnu → throw. */
function skillId(id) {
  if (entreeDe('skills', id, CATALOGUE())) return id;
  throw new Error(`campagne : compétence introuvable « ${id} » — attendu un id de skills.json (Compendium → Compétences).`);
}
/** Sort : id STABLE. Valide → passe ; inconnu → throw. */
function spellId(id) {
  if (entreeDe('spells', id, CATALOGUE())) return id;
  throw new Error(`campagne : sort introuvable « ${id} » — attendu un id de spells.json (Compendium → Sorts).`);
}
/** `appearance.species` : espèce d'apparence (`especeDApparenceSchema`), jugée sous le catalogue de l'outil. Valide →
 *  passe ; tout le reste → throw. */
function speciesId(id) {
  if (parserSousCatalogue(especeDApparenceSchema, id, CATALOGUE()).success) return id;
  throw new Error(`campagne : appearance.species — ${messageDEspeceInconnue(id)}`);
}
/** `appearance.tenue` : tenue qui se ferme sur la donnée (`tenueFermeeSchema`), jugée sous le catalogue de l'outil.
 *  Valide → passe ; tout le reste → throw (Compendium → Carrières). */
function tenueId(id) {
  if (parserSousCatalogue(tenueFermeeSchema, id, CATALOGUE()).success) return id;
  throw new Error(`campagne : appearance.tenue — ${messageDeTenueInconnue(id)}`);
}
/** `inventaire` d'entité de scène : chaque clé est un `trappingId` STABLE du catalogue. Valide → passe ; tout le
 *  reste → throw (chercher au Compendium → Objets). */
function inventaire(objets) {
  for (const id of Object.keys(objets)) {
    if (!entreeDe('trappings', id, CATALOGUE())) throw new Error(`campagne : objet d'inventaire introuvable « ${id} » — attendu un trappingId du catalogue (Compendium → Objets).`);
  }
  return objets;
}

function traitInstance(entry, field) {
  if (!estObjet(entry) || typeof entry.id !== 'string') {
    throw new Error(`campagne : ${field} — attendu un TraitInstance à id structuré, jamais un libellé.`);
  }
  if (!entreeDe('traits', entry.id, CATALOGUE())) {
    throw new Error(`campagne : ${field} — trait introuvable « ${entry.id} » (attendu un id de traits.json).`);
  }
  return { ...entry };
}

function optionalEntry(entry) {
  if (estObjet(entry) && typeof entry.note === 'string') {
    if (entry.note === 'swap') {
      for (const id of entry.remove ?? []) {
        if (!entreeDe('traits', id, CATALOGUE())) throw new Error(`campagne : optionals.remove — trait introuvable « ${id} » (attendu un id de traits.json).`);
      }
    }
    return { ...entry };
  }
  return traitInstance(entry, 'optionals');
}

/** `presetId` d'entité/ennemi (#671) : id STABLE d'un preset de PNJ nommé du bloc `narratif.presetsPnj`.
 *  Ce module n'a PAS le narratif ; si l'ensemble des ids connus est fourni (`knownPresetIds`), on valide
 *  fail-fast ; sinon on accepte l'id comme chaîne (la garde de PARSE runtime `validateSceneNarratifRefs`
 *  tranche, coexistence scenes+narratif). Passe → id ; inconnu (si ensemble fourni) → throw. */
function presetRef(id, knownPresetIds) {
  if (!knownPresetIds || knownPresetIds.has(id)) return id;
  throw new Error(`campagne : presetId introuvable « ${id} » — attendu un id de narratif.presetsPnj (${[...knownPresetIds].join(', ') || 'aucun preset déclaré'}).`);
}

/** Un ennemi authored terse : VALIDE son corps/`spells`/`inventaire`/`appearance`/`presetId` (ids stables, throw
 *  sinon), ainsi que les ids structurés de `optionals`/`statblock.traits`. PUR (copie ; ne mute pas les statblocs
 *  partagés). `knownPresetIds` optionnel : fourni → `presetId` validé fail-fast, sinon accepté (parse runtime). */
function validateEnemy(e, knownPresetIds) {
  const out = { ...e };
  corpsValide(out);
  if (out.presetId) out.presetId = presetRef(out.presetId, knownPresetIds);
  if (out.inventaire) out.inventaire = inventaire(out.inventaire);
  if (out.optionals) out.optionals = out.optionals.map(optionalEntry);
  if (out.spells) out.spells = out.spells.map(spellId);
  if (out.appearance?.species != null || out.appearance?.tenue != null) out.appearance = validateAppearance(out.appearance);
  if (out.statblock?.traits) out.statblock = { ...out.statblock, traits: out.statblock.traits.map((entry) => traitInstance(entry, 'statblock.traits')) };
  return out;
}

/** VALIDE `appearance.species`/`appearance.tenue` (ids stables) — copie, throw si un libellé s'y glisse. */
function validateAppearance(app) {
  const out = { ...app };
  if (out.species != null) out.species = speciesId(out.species);
  if (out.tenue != null) out.tenue = tenueId(out.tenue);
  return out;
}

/** Valide EN PLACE les ids nichés dans les flows d'une scène : `FlowTest.skill`
 *  (et l'`attackerSkill` d'un test opposé), `spell` des effets qui l’enseignent ou l’incantent. Balayage récursif unique. */
function validateFlowRefs(node) {
  if (Array.isArray(node)) { node.forEach(validateFlowRefs); return; }
  if (!node || typeof node !== 'object') return;
  if (typeof node.skill === 'string') node.skill = skillId(node.skill);
  if (typeof node.attackerSkill?.id === 'string') node.attackerSkill.id = skillId(node.attackerSkill.id);
  if (node.type === 'learnSpell' || node.type === 'castSpell') spellId(node.spell.id);
  for (const v of Object.values(node)) validateFlowRefs(v);
}

/** Fabrique de scène : construit un `MapSpec` déclaratif puis délègue à `buildScene`. Les
 *  réfs par ids stables des rencontres et des flows sont validées SUR LE SPEC avant compilation.
 *  `hidden` (défaut false = VISIBLE, RAW : le groupe voit
 *  ses adversaires) pose `combat.hiddenUntilCombat` sur les entités enrôlées. */
export function scene({ id, label, desc, ambiance = 'exterieur', meteo, music, startMessage, rows, base, legend, metresPerTile, rest, entities = [], architecture = [], walls = [], terrainRects = [], effectZones = [], dialogues = [], triggers = [], encounters = [], entryPoints, flags = {}, ...inconnues }) {
  const cles = Object.keys(inconnues);
  if (cles.length) throw new Error(`campagne : scène « ${id} » — option(s) inconnue(s) de scene() : ${cles.join(', ')}.`);
  const spec = {
    id,
    label,
    ambiance,
    size: [rows[0].length, rows.length],
    terrain: base,
    levels: { z0: rows.join('\n') },
    entities, // BRUTS : ids CONSERVÉS (dont `id:'start'` du héros — pas de passage par heroStart).
    architecture,
    walls,
    terrainRects,
    effectZones,
    dialogues,
    triggers,
    // Rencontres terse (`enemies[]`) validées avant expansion par `buildEncounter`.
    encounters: encounters.map((enc) => ({
      ...enc,
      ...(enc.enemies ? { enemies: enc.enemies.map(validateEnemy) } : {}),
    })),
    flags,
  };
  if (desc) spec.desc = desc; // `desc` est `min(1).optional()` (defs-scenes/scene.ts) : vide ⇒ clé ABSENTE
  if (legend) spec.legend = legend;
  if (metresPerTile != null) spec.metresPerTile = metresPerTile; // échelle de la scène (MER = 4 m/case) — forwardée au MapSpec (sinon défaut 2 m/case)
  if (meteo) spec.meteo = meteo;
  if (music) spec.music = music;
  if (rest !== undefined) spec.rest = rest; // offre de couchage de la scène (`Scene.rest`) — déclarée à l'AUTHORING, jamais par une table d'ids côté générateur
  if (startMessage) spec.startMessage = startMessage;
  // entryPoints d'auteur `{name:{x,y}}` → `{name:[x,y]}` (forme MapSpec).
  if (entryPoints) spec.entryPoints = Object.fromEntries(Object.entries(entryPoints).map(([k, p]) => [k, [p.x, p.y]]));
  // Compétences/sorts des flows (tests, corruption, learnSpell) → ids : dialogues, triggers, onVictory des
  // rencontres, ET les flows des actions authorées (`entities[].usable.actions[]` — décor piégé).
  validateFlowRefs({ dialogues, triggers, entities, encounters: spec.encounters });
  return buildScene(spec, CATALOGUE());
}

/** Le document de projet d'un générateur : DÉLÈGUE au constructeur `documentDeProjet`
 *  (`src/noyau/documentDeProjet.ts`), qui décide la forme et l'ordre des clés. Le `type` est POSÉ ICI : un
 *  document s'annonce, et son schéma l'exige — aucun générateur ne le retape. L'IDENTITÉ et la
 *  PROVENANCE (`source` ∨ `maison`) restent à l'appelant : elles nomment SA campagne et ne se devinent
 *  pas. `narratif` par défaut = bloc vide (`emptyNarratif()`, mêmes clés que `NarratifBlock`). */
export function projectDoc({ identite, scenes, narratif = emptyNarratif(), ...options }) {
  return documentDeProjet({ ...identite, type: 'projet' }, scenes, { ...options, narratif });
}

let propSeq = 0;
/** Décor. `extra` : interact / anim / label… L'empreinte vient du catalogue (le corps de `PropData.volume`), jamais de
 *  l'instance. L'id est auto (réinitialisé par scène via resetIds). */
export function P(x, y, ref, extra = {}) {
  return { id: `p${propSeq++}`, kind: 'prop', pos: { x, y }, decor: { id: ref }, ...extra };
}
/** Remet à zéro la séquence d'ids de props de scène — à appeler au début de CHAQUE scène. */
export function resetIds() {
  propSeq = 0;
}

/** Personnage (PNJ) : apparence/dialogue/marchand via opts. `inventaire`/`appearance.species`/`appearance.tenue`
 *  sont VALIDÉS (ids stables, fail-fast).
 *  FICHE (#1882) : sans corps/`statblock`/`presetId`, sa `creature` est le profil standard de son espèce
 *  (`LDB 77 l.7`, `species.json › profilStandard`), posée en QUEUE ; une espèce sans profil → throw. */
export function NPC(id, x, y, label, opts = {}, knownPresetIds) {
  const e = { id, kind: 'personnage', pos: { x, y }, label, ...opts };
  if (e.inventaire != null) e.inventaire = inventaire(e.inventaire);
  if (e.presetId != null) e.presetId = presetRef(e.presetId, knownPresetIds); // #671 : PNJ nommé instancié base+surcharges
  if (e.appearance != null) e.appearance = validateAppearance(e.appearance);
  if (idDuCorps(e) === undefined && e.statblock == null && e.presetId == null) e.creature = { id: profilStandardDe(id, e.appearance?.species) };
  return e;
}

/** Profil standard (`LDB 77 l.7`) de l'espèce d'un PNJ sans fiche — throw si l'espèce n'en porte pas. */
function profilStandardDe(id, speciesId) {
  const profil = entreeDe('species', speciesId, CATALOGUE())?.profilStandard?.id;
  if (profil) return profil;
  throw new Error(`campagne : PNJ « ${id} » sans fiche — ni corps, ni statblock, ni presetId, et l'espèce « ${speciesId} » ne porte aucun profil standard (species.json › profilStandard, LDB 77 l.7).`);
}

export function hero(x, y) {
  return { id: 'start', kind: 'heroStart', pos: { x, y } };
}

/** Poste d'artillerie MONTÉ (#222) : émet la forme AUTHORÉE de référence `{ engin: { id }, side }`, l'uid
 *  d'instance dérivé de sa place au spawn (#2907)
 *  — la base (Dégâts/Qualités/Enc/Portée) N'est PAS matérialisée, elle est HYDRATÉE au spawn depuis
 *  `engin.id` (`hydratePoste`, `src/engine/items/postes.ts`). Cette référence désigne le catalogue des engins.
 *  Sans `servants` : le poste est servable en jeu (`serveAtPoste`). */
export function poste(trappingId, side) {
  if (!entreeDe('siegeEngines', trappingId, CATALOGUE())) throw new Error(`campagne : poste « ${trappingId} » — attendu un engin du catalogue (Compendium → Engins de siège).`);
  return { engin: { id: trappingId }, side };
}

/** Poste d'artillerie ARMÉ (#241) : le `poste()` doté de son coffre (`coffre`, chaque munition du catalogue par son id, sa
 *  quantité) et de sa munition choisie, la première. MDG 57 l.45-59 */
export function armedPoste(trappingId, side, coffre) {
  return { ...poste(trappingId, side), munitions: coffre, selectedAmmo: { id: Object.keys(coffre)[0] } };
}

/** Une coque armée : la fiche `ref` de `vehicles.json`, l'`equipage` exposé des personnages de la scène de ces ids, ses `postes` et ses
 *  `upgrades` (`NavalTraitRef[]`). Elle s'enrôle par `encounters[].members`. MDG 71-77 */
export function hull(id, ref, x, y, facing, label, equipage, postes, upgrades) {
  return { id, kind: 'personnage', vehicule: { id: ref }, pos: { x, y }, facing, label, equipage: equipage.map((entite) => ({ kind: 'entite', entityId: { id: entite } })), postes, ...(upgrades ? { upgrades } : {}) };
}

/** Les rangées d'une scène de mer : `w`×`h` cases d'eau (`.`), les empreintes `footprints` en pont (`=`). */
export function seaRows(w, h, footprints) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    const chars = new Array(w).fill('.');
    for (const f of footprints) if (y >= f.y && y < f.y + f.h) for (let x = f.x; x < f.x + f.w; x++) chars[x] = '=';
    rows.push(chars.join(''));
  }
  return rows;
}

/** Flow PLAT (séquence de `effet`) à partir d'une liste d'Effets — forme attendue par `Trigger.flow`. */
export function flowOf(effects) {
  return { kind: 'sequence', etapes: effects.map((effet) => ({ kind: 'effet', effet })) };
}
/** Effect `document` (#679) qui remet au joueur l'entrée `doc` (`{ id, titre, prose }`) du registre
 *  `narratif.documents` du paquet — le générateur la déclare à ce registre et la désigne par son id. */
export function remetLeDocument(doc) {
  return { type: 'document', documentId: doc.id };
}
/** Condition d'entrée de flag (`Trigger.when`) à partir d'une expr « flag,!flag ». */
export function flagWhen(expr) {
  return { kind: 'flag', expr };
}
/** Nœud Flow `test` (jet de compétence → RÉUSSITE/ÉCHEC) ; `reussite`/`echec` = listes d'Effets (→ flowOf). */
export function testNode(test, reussite = [], echec = []) {
  return { kind: 'test', test, reussite: flowOf(reussite), echec: flowOf(echec) };
}

/** Trigger de combat standard (une fois) : entrer dans le rect lance la rencontre. */
export function fightTrigger(encounter, rect, extra = {}) {
  return { id: `fight-${encounter}`, rect, once: true, flow: flowOf([{ type: 'startCombat', encounter: { id: encounter } }]), ...extra };
}

/** onVictory standard d'une zone de l'échelle : bourse + PX + flag de porte + retour au Bourg.
 *  ÉCONOMIE : la vie coûte des PISTOLES (repas 1 pa, nuit 10 sb/tête, ration 2 pa) et la plate
 *  complète ~31 CO ; les bourses montent donc de quelques pa (échauffement) à ~10 co (dragon) —
 *  l'équipement lourd se GAGNE sur toute l'échelle, pas au premier combat. XP : ~100 → 450 par
 *  zone (progression de carrière sentie à CHAQUE victoire, pas tous les 3 combats). */
export function zoneVictory(n, { money, px, journal, extra = [] }) {
  return flowOf([
    effetDArgentDuGroupe(money),
    { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: px }] },
    { type: 'setFlag', flag: `zone${n}_clear` },
    { type: 'journal', desc: journal },
    ...extra,
    { type: 'transition', scene: { id: 'arene-hub' }, entry: 'porte-arene' },
  ]);
}

/** Fouille authorée (décor) — l'action `fouiller` de l'enveloppe `usable` (#1687). Accepte une LISTE
 *  d'Effets (butin ramassable, → flowOf) OU un Flow déjà construit (fouille à risque :
 *  `testNode(...)`). `consume` retire le décor une fois pris ; sinon le geste ne se joue qu'UNE fois
 *  (`unique`, drapeau `__action_<ent>_fouiller`). */
export function fouille(effectsOrFlow, consume = false) {
  const flow = Array.isArray(effectsOrFlow) ? flowOf(effectsOrFlow) : effectsOrFlow;
  return { usable: { actions: [{ id: 'fouiller', flow, ...(consume ? { consume: true } : { unique: true }) }] } };
}

/** Statblocks d'AUTEUR (sourcés à leur création). Sans réf de bestiaire, une entité `personnage` n'a
 *  d'Espèce que par son apparence : chaque statbloc d'auteur voyage donc avec l'apparence à poser sur
 *  l'entité qui le porte. La nuée porte une VRAIE espèce (`rat-geant`), pas un id de forme. */
export const NUEE_DE_RATS = {
  type: 'statblock',
  label: 'Nuée de rats',
  char: { M: 4, 'capacite-de-combat': 30, force: 25, endurance: 30, agilite: 40, B: 5 },
  traits: [{ id: 'nuee' }, { id: 'taille', arg: 'petite' }],
};
export const NUEE_DE_RATS_APPEARANCE = { species: 'rat-geant' };
export const DRAGON_DES_TENEBRES = {
  type: 'statblock',
  label: 'Dragon des ténèbres',
  char: {
    M: 6,
    'capacite-de-combat': 55,
    'capacite-de-tir': 45,
    force: 55,
    endurance: 55,
    initiative: 50,
    agilite: 35,
    dexterite: 30,
    intelligence: 40,
    'force-mentale': 60,
    sociabilite: 40,
    B: 104,
  },
  traits: [
    { id: 'taille', arg: 'monstrueuse' },
    { id: 'souffle', value: 15, arg: 'fumee' },
    { id: 'terreur', value: 2 },
    { id: 'armure', value: 5 },
    { id: 'arme', value: 10 },
    { id: 'morsure', value: 10 },
    { id: 'vol' },
  ],
  size: 'monstrueuse',
};
export const DRAGON_DES_TENEBRES_APPEARANCE = { species: 'dragon' };
