/**
 * Garde-fou d'INTÉGRITÉ des données app-owned (`src/data/*.json`). Attrape AU BUILD les corruptions de
 * donnée qui ne plantent qu'au runtime — typiquement une string template `"$indice"` qui atteint
 * `resolveFormula` et crashe en plein combat. GÉNÉRIQUE : balaie TOUS les `.json` (aucune liste codée
 * en dur), messages d'échec ACTIONNABLES (fichier + chemin JSON + valeur fautive).
 *
 * Quatre familles de checks :
 *  1. SYNTAXE        — chaque fichier `JSON.parse` (échec → rouge avec le fichier).
 *  2. OPS CONNUES    — toute `{op:'…'}` (hors Condition `kind`) a un `op` du vocabulaire `GameOp` réel
 *                      (les noms des schémas déclarés dans `OP_DEFS`).
 *  3. FORMULES       — tout champ Formula d'une `GameOp` (`amount`/`count`/… ) est `isValidFormula`
 *                      (number fini OU objet à clé connue). Une string qui fuit → rouge.
 *  4. PLACEHOLDERS   — une string `$…` n'est tolérée QUE si elle vaut `'$arg'`/`'$indice'` ET vit dans
 *                      les `effects` de `traits.json` (substituée par `withArg`, noyau/triggeredEffects).
 *
 * EXCLUSION `miscast.json` (famille 3) : ses Formules portent le terme de Péché (`opsAuPecheSchema`,
 * `grammaire/mecanique/opsRecursives.ts`), lié à l'expansion par `engine/miscast.ts::lierLesOps`. Ses `op` restent
 * vérifiés (famille 2).
 */
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';
import { ICON_DEFS } from './schemas/icons';
import { ACTIVITIES } from './index';
import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../engine/indiceDeLInstance';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isValidFormula } from '../engine/ops/formules';
import { OP_DEFS } from './schemas/grammaire/mecanique/opsRecursives';
import { sinPointsSchema } from './schemas/grammaire/valeurs/formules';
import { forceDEntraveSchema } from './schemas/grammaire/mecanique/valeursDOp';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';

const DIR = __dirname;
const files = listerDossier(DIR).filter((f) => f.endsWith('.json') && !f.startsWith('_'));

// Le registre des schémas fournit les noms. Le parcours des JSON bruts reste indépendant du parse.
const KNOWN_OPS = new Set(Object.keys(OP_DEFS));
// Opérateurs de comparaison d'une Condition `compare`/`slThreshold`/… (engine/conditionsDuFlux.ts `CompareOp`) :
// un AUTRE espace de noms pour la clé `op`, TOUJOURS porté par un objet à `kind` → exclu du dispatch GameOp.
const COMPARE_OPS = new Set(['>=', '<=', '==', '<', '>', '!=']);

// Formules au dialecte du Péché (cf. en-tête) : exclu de la famille Formule.
const MISCAST = 'miscast.json';

// Champs d'une `GameOp` typés `Formula` (ou `number`, qui passe `isValidFormula`) — au minimum amount/count.
const FORMULA_FIELDS = [
  'amount', 'count', 'value', 'durationRounds', 'escapeStrength', 'escapeThreshold', 'struggleDamage', 'radius', 'damage', 'metres',
  'maxBounces', 'hopM', 'delayDays', 'delayRounds', 'radiusM', 'longueurM', 'bonus', 'indice', 'mod',
  'rounds', 'minutes', 'heures', 'jours',
  // Extensions #50 : États à durée d'horloge (op `condition`) + ops différées (op `delayed`).
  'durationMinutes', 'durationHours', 'afterRounds', 'afterMinutes', 'afterHours', 'afterDays', 'forMinutes', 'forHours', 'forDays',
];

/** Templates d'instance substitués au runtime par `avecLArgument` (`engine/flowCore`), PAR FICHIER et sous le champ que
 *  son porteur paramètre — un template n'est légitime que là où le paramètre existe :
 *  - `traits.json` : `$arg` (arg d'instance, « Venin (Difficile) ») ET `$indice` sous `effects` — un Trait porte les deux.
 *  - `qualities.json` : `$arg` et `$indice` sous `effects`, `passive` (`effectSourcesOf`, `resolveQualities`) et `magieSi` (`magieDesObjets`).
 *  - `psychology.json` : `$arg` SEUL sous `effects` — le Groupe que vise l'affliction (`sourcesPsychologiques`).
 *  - `trappings.json` : `$arg` SEUL sous `consumable` et `passive` — la spécialisation de l'objet (`consommableDe`, `passifsDeFicheDesObjets`).
 *  - `spells.json`, `activities.json`, `regles.json` : `$arg` SEUL sous `options` — l'entrée d'une source (`parmi`, `deployerLesOptions`).
 *  - `spells.json` : `$arg` SEUL sous `esprit` et `creature.id` — la créature que prend un Rituel (`ritual.creature`, `sousLeRituel`). VDM 12 l.88, l.350
 *  Ailleurs = bug. PÉRIMÈTRE DÉCLARÉ : la porte est le FICHIER + le chemin du champ, pas le champ de l'op. */
const TEMPLATES_PAR_FICHIER: Record<string, { readonly templates: readonly string[]; readonly sous: readonly string[] }> = {
  'traits.json': { templates: [ARG_TEMPLATE, INDICE_TEMPLATE], sous: ['effects'] },
  'qualities.json': { templates: [ARG_TEMPLATE, INDICE_TEMPLATE], sous: ['effects', 'passive', 'magieSi'] },
  'psychology.json': { templates: [ARG_TEMPLATE], sous: ['effects'] },
  'trappings.json': { templates: [ARG_TEMPLATE], sous: ['consumable', 'passive'] },
  'spells.json': { templates: [ARG_TEMPLATE], sous: ['options', 'esprit', 'creature.id'] },
  'activities.json': { templates: [ARG_TEMPLATE], sous: ['options'] },
  'regles.json': { templates: [ARG_TEMPLATE], sous: ['options'] },
};
const isTemplate = (v: unknown, file: string, path: string): boolean => {
  const porte = TEMPLATES_PAR_FICHIER[file];
  return typeof v === 'string' && !!porte && porte.templates.includes(v) && porte.sous.some((champ) => path.includes(champ));
};

/** Un objet est-il une `GameOp` à valider ? `op` string ET PAS de `kind` (les Conditions `compare`/… ont
 *  un `kind` et réutilisent la clé `op` pour un opérateur — jamais une GameOp). */
const isGameOp = (o: Record<string, unknown>): boolean => typeof o.op === 'string' && !('kind' in o);

interface Issue { file: string; path: string; detail: string }
interface Scan { parseErrors: Issue[]; unknownOps: Issue[]; badFormulas: Issue[]; badPlaceholders: Issue[] }

function walk(node: unknown, file: string, path: string, scan: Scan): void {
  if (Array.isArray(node)) { node.forEach((v, i) => walk(v, file, `${path}[${i}]`, scan)); return; }
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  if (isGameOp(o)) {
    const op = o.op as string;
    // (2) vocabulaire — un opérateur de comparaison orphelin (sans kind) n'est pas une GameOp : on l'ignore.
    if (!KNOWN_OPS.has(op) && !COMPARE_OPS.has(op)) scan.unknownOps.push({ file, path, detail: `op inconnue : ${JSON.stringify(op)}` });
    if (KNOWN_OPS.has(op) && file !== MISCAST) {
      // (3) formules
      for (const ff of FORMULA_FIELDS) {
        if (!(ff in o)) continue;
        const v = o[ff];
        if (isTemplate(v, file, `${path}.${ff}`)) continue; // template de trait substitué par withArg
        if (ff === 'escapeStrength' && forceDEntraveSchema.safeParse(v).success) continue; // l’Indice, ou sa formule de défaut (`forceDEntraveSchema`). AA 57 l.40-42
        if (op === 'rollTable' && sinPointsSchema.safeParse(v).success) continue; // lié au lancer (`lierLePeche`). MDG 50 l.55
        if (!isValidFormula(v)) scan.badFormulas.push({ file, path: `${path}.${ff}`, detail: `Formule invalide (op '${op}') : ${JSON.stringify(v)}` });
      }
    }
  }
  // (4) placeholders — toute string $… hors template toléré.
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string' && v.startsWith('$') && !isTemplate(v, file, `${path}.${k}`))
      scan.badPlaceholders.push({ file, path: `${path}.${k}`, detail: `placeholder $… non substitué : ${JSON.stringify(v)}` });
    walk(v, file, `${path}.${k}`, scan);
  }
}

const scan: Scan = { parseErrors: [], unknownOps: [], badFormulas: [], badPlaceholders: [] };
for (const f of files) {
  let data: unknown;
  try { data = JSON.parse(readFileSync(join(DIR, f), 'utf8')); }
  catch (e) { scan.parseErrors.push({ file: f, path: '', detail: (e as Error).message }); continue; }
  walk(data, f, '', scan);
}

const fmt = (issues: Issue[]) => issues.map((i) => `  ${i.file}${i.path} → ${i.detail}`).join('\n');

describe('Intégrité des données src/data/*.json', () => {
  it('vocabulaire des schémas GameOp (méta — non vide, ops phares présentes)', () => {
    expect(KNOWN_OPS.size).toBeGreaterThan(60);
    for (const op of ['wounds', 'condition', 'summon', 'grantTrait', 'narrative']) expect(KNOWN_OPS.has(op)).toBe(true);
  });
  it('1 — chaque .json parse', () => {
    expect(scan.parseErrors, `JSON malformé :\n${fmt(scan.parseErrors)}`).toEqual([]);
  });
  it('2 — toute op appartient au vocabulaire GameOp', () => {
    expect(scan.unknownOps, `Op(s) hors vocabulaire GameOp (typo ?) :\n${fmt(scan.unknownOps)}`).toEqual([]);
  });
  it('3 — tout champ Formula est une Formule valide (number fini OU objet à clé connue)', () => {
    expect(scan.badFormulas, `Formule(s) invalide(s) — une string ici planterait resolveFormula :\n${fmt(scan.badFormulas)}`).toEqual([]);
  });
  it("4 — aucune string $… non substituée (sauf template $arg/$indice dans les effects de traits.json / qualities.json)", () => {
    expect(scan.badPlaceholders, `Placeholder(s) $… qui fuiraient au runtime :\n${fmt(scan.badPlaceholders)}`).toEqual([]);
  });
  it("4bis — le périmètre de template est PAR FICHIER : `$arg` hors de ses porteurs est un placeholder (contre-épreuve)", () => {
    const probe = (file: string, gabarit: string) => {
      const s: Scan = { parseErrors: [], unknownOps: [], badFormulas: [], badPlaceholders: [] };
      walk({ effects: [{ trigger: 'onCrit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' }, durationRounds: gabarit }] } } }] }, file, '', s);
      return s.badPlaceholders;
    };
    expect(probe('traits.json', '$arg'), 'un Trait porte un `$arg` : `withArg` le substitue.').toEqual([]);
    expect(probe('traits.json', '$indice'), 'un Trait porte un `$indice`.').toEqual([]);
    expect(probe('qualities.json', '$indice'), 'une qualité porte son Indice (`AA 49 l.11`).').toEqual([]);
    expect(probe('qualities.json', '$arg'), 'une qualité porte son argument (ADE II 21 l.118-133).').toEqual([]);
    expect(probe('spells.json', '$arg'), 'un sort n’a pas d’argument d’instance.').toHaveLength(1);
    expect(probe('spells.json', '$indice'), 'un template hors des deux fichiers porteurs doit rester un placeholder.').toHaveLength(1);
  });
  it("8 — activities.json : chaque Activité porte une icône du registre (ActivityDef.icon ∈ ICON_DEFS)", () => {
    const bad = ACTIVITIES.filter((a) => typeof a.icon !== 'string' || !(a.icon in ICON_DEFS)).map((a) => `${a.id} → ${JSON.stringify(a.icon)}`);
    expect(bad, `Activité(s) sans icône du registre (src/data/schemas/icons) :\n  ${bad.join('\n  ')}`).toEqual([]);
  });
  it("9 — actions.json : id unique, icône du registre (registre des actions, spec HUD zone 12)", () => {
    const actions = JSON.parse(readFileSync(join(DIR, 'actions.json'), 'utf8')) as { id: string; icon?: string }[];
    const badIcon = actions.filter((a) => typeof a.icon !== 'string' || !(a.icon in ICON_DEFS)).map((a) => `${a.id} → ${JSON.stringify(a.icon)}`);
    expect(badIcon, `Action(s) sans icône du registre (src/data/schemas/icons) :\n  ${badIcon.join('\n  ')}`).toEqual([]);
    const seen = new Set<string>();
    const dupes = actions.filter((a) => (seen.has(a.id) ? true : (seen.add(a.id), false))).map((a) => a.id);
    expect(dupes, `Id(s) d'action en double :\n  ${dupes.join('\n  ')}`).toEqual([]);
  });
});

/**
 * Un État PORTÉ par un canal passif (op `condition` dans `passive`/`passiveBySeverity`/`visiblePassive`)
 * peut venir de N'IMPORTE quel porteur : ce qu'une dépense de Détermination y fait est dit par l'OP
 * elle-même (`resolveWindow`), plus par un drapeau de son porteur. Ce que cette garde tient encore :
 * chaque op porteuse doit déclarer une fenêtre DÉCLARABLE — `'none'` (refus, LDB 20 l.182), une durée
 * authorée (LDB 20 l.164), ou RIEN, auquel cas le défaut de LDB 16 l.117 (un Round) s'applique.
 */
describe('États portés par un canal PASSIF — la fenêtre de Détermination est DÉCLARABLE (#1599)', () => {
  // Tout canal PASSIF, quel que soit le schéma qui le déclare (`passive`, `passiveBySeverity`,
  // `visiblePassive`, `infectionPassive`…) : la garde se lie à la NOMENCLATURE, pas à une liste qu'un
  // canal neuf laisserait derrière elle.
  const estCanalPassif = (cle: string): boolean => /passive/i.test(cle);
  /** Chaque op `condition` trouvée sous un canal passif : fichier, id de l'entrée, État porté, fenêtre. */
  const porteurs: { file: string; id: string; cond: string; window: unknown }[] = [];
  const marche = (node: unknown, file: string, entree: string | undefined): void => {
    if (Array.isArray(node)) { node.forEach((n) => marche(n, file, entree)); return; }
    if (!node || typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id : entree;
    for (const [k, v] of Object.entries(obj)) {
      if (estCanalPassif(k)) {
        const listes: unknown[] = Array.isArray(v) ? [v] : v && typeof v === 'object' ? Object.values(v) : [];
        for (const ops of listes) {
          if (!Array.isArray(ops)) continue;
          for (const op of ops) {
            if ((op as Record<string, unknown>)?.op === 'condition') porteurs.push({ file, id: id ?? '?', cond: ((op as Record<string, unknown>).id as { id: string }).id, window: (op as Record<string, unknown>).resolveWindow });
          }
        }
      }
      marche(v, file, id);
    }
  };
  for (const f of files) {
    try { marche(JSON.parse(readFileSync(join(DIR, f), 'utf8')), f, undefined); } catch { /* parse déjà rapporté plus haut */ }
  }

  it('chaque op porteuse déclare une fenêtre de Détermination DÉCLARABLE (ou aucune = défaut l.117)', () => {
    const declarable = (w: unknown): boolean =>
      w === undefined || w === 'none'
      || (!!w && typeof w === 'object'
        && ((w as Record<string, unknown>).echelle === 'rounds' ? isValidFormula((w as Record<string, unknown>).left)
          : (w as Record<string, unknown>).echelle === 'clock' && isValidFormula((w as Record<string, unknown>).minutes)));
    const fautifs = porteurs
      .filter((p) => !declarable(p.window))
      .map((p) => `${p.file} › ${p.id} porte l'État « ${p.cond} » avec une fenêtre illisible : ${JSON.stringify(p.window)} — attendu « none », {echelle:'rounds',left:Formula}, {echelle:'clock',minutes:Formula}, ou rien (LDB 16 l.117).`);
    expect(fautifs, 'fenêtre de Détermination non déclarable').toEqual([]);
  });

  it('le scan VOIT les porteurs du RAW (Fièvre Grave l.170 → Inconscient, Malaise l.188 → Exténué, Blight CRB 039 l.147 → Inconscient, Ocular Discharge FOH 48 l.23 → Aveuglé)', () => {
    const vus = porteurs.filter((p) => p.file === 'symptoms.json').map((p) => `${p.id}→${p.cond}`).sort();
    expect(vus).toEqual(['ecoulement-oculaire→aveugle', 'ecoulement-oculaire→aveugle', 'ecoulement-oculaire→aveugle', 'fievre→inconscient', 'malaise→extenue', 'toxine→inconscient']);
    expect(porteurs.find((p) => p.id === 'malaise')!.window, 'le verrou de l.188 n’est plus en donnée').toBe('none');
    expect(porteurs.find((p) => p.id === 'fievre')!.window).toEqual({ echelle: 'clock', minutes: { rule: 'maladie-conscience-determination-minutes' } });
  });

  /**
   * Le moteur ne CHOISIT pas entre deux fenêtres : `fenetreDetermination` lit l'op porteuse trouvée
   * (`opPorteuseDEtat`, engine/conditions.ts) — la PREMIÈRE. Deux ops `condition` d'une MÊME entité qui
   * portent le MÊME État avec des fenêtres DIFFÉRENTES rendraient donc le verdict dépendant de l'ordre
   * des canaux dans le JSON. La donnée ne peut pas diverger : c'est ICI que ça se refuse, nominativement.
   */
  it('deux ops porteuses du MÊME État dans la MÊME entité déclarent la MÊME fenêtre', () => {
    const parCle = new Map<string, { p: (typeof porteurs)[number]; fenetres: Set<string> }>();
    for (const p of porteurs) {
      const cle = `${p.file} ${p.id} ${p.cond}`;
      const vu = parCle.get(cle) ?? { p, fenetres: new Set<string>() };
      vu.fenetres.add(JSON.stringify(p.window ?? null));
      parCle.set(cle, vu);
    }
    const fautifs = [...parCle.values()]
      .filter((v) => v.fenetres.size > 1)
      .map((v) => `${v.p.file} › ${v.p.id} porte l'État « ${v.p.cond} » avec ${v.fenetres.size} fenêtres de Détermination DIFFÉRENTES (${[...v.fenetres].join(' vs ')}) — la fenêtre lue dépendrait de l'ordre des canaux passifs.`);
    expect(fautifs, 'fenêtre de Détermination divergente pour un même État').toEqual([]);
  });
});

/**
 * Terme `{rule}` d'une `Formula` (`engine/ops/formules.ts`) : la quantité vient du registre des règles
 * optionnelles. Aucun schéma ne lit un registre — c'est donc ICI que l'id est tenu : il doit exister
 * ET porter une valeur NUMÉRIQUE (`kind: 'param'`), sans quoi `resolveFormula` rendrait 0 en silence.
 */
describe('terme `{rule}` d’une Formula — l’id résout dans le registre des règles optionnelles (#1599)', () => {
  // La MÊME graphie `{rule:'<id>'}` sert déjà de GATE de variante (`variants[].when`, `data/index.ts`),
  // où toute forme de règle est légitime (interrupteur, mode). Le terme de Formula, lui, vit sous une
  // `GameOp` et se RÉSOUT en nombre : c'est ce SITE qui exige une règle `param`.
  const termes: { file: string; id: string; dansOp: boolean }[] = [];
  const marche = (node: unknown, file: string, dansOp: boolean): void => {
    if (Array.isArray(node)) { node.forEach((n) => marche(n, file, dansOp)); return; }
    if (!node || typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    const sousOp = dansOp || typeof obj.op === 'string';
    if (typeof obj.rule === 'string' && Object.keys(obj).length === 1) termes.push({ file, id: obj.rule, dansOp: sousOp });
    for (const v of Object.values(obj)) marche(v, file, sousOp);
  };
  for (const f of files) {
    try { marche(JSON.parse(readFileSync(join(DIR, f), 'utf8')), f, false); } catch { /* parse déjà rapporté plus haut */ }
  }

  it('le scan VOIT les deux populations (gate de variante ET terme de Formula)', () => {
    expect(termes.length, 'aucun `{rule}` trouvé : la garde ne mesure rien').toBeGreaterThan(0);
    expect(termes.filter((t) => t.dansOp).length, 'aucun terme `{rule}` sous une op').toBeGreaterThan(0);
  });

  it('chaque `{rule}` authoré vise une règle EXISTANTE ; sous une op, elle est NUMÉRIQUE', () => {
    const fautifs = termes
      .filter(({ id, dansOp }) => (dansOp ? entreeDe('reglesOptionnelles', id, catalogueDuProcessus())?.kind !== 'param' : !entreeDe('reglesOptionnelles', id, catalogueDuProcessus())))
      .map(({ file, id, dansOp }) => `${file} : {rule:'${id}'} — ${dansOp ? "sous une op : règle inconnue ou non numérique (kind='param' attendu)" : 'règle inconnue'} (reglesOptionnelles.json).`);
    expect(fautifs, 'terme `{rule}` qui ne résout pas').toEqual([]);
  });
});

/** Une somme de Dégâts est UNE op `wounds` : scindée en ops sœurs de MÊME mitigation sur la même cible, chacune
 *  retrancherait BE et PA (LDB 85 l.447 ; #3060). Les branches d'un `si` sont exclusives. */
describe('un Dégât = une op `wounds` par cible, mitigation et liste', () => {
  type Compte = Map<string, number>;
  const cle = (on: unknown, o: Record<string, unknown>): string => {
    const mitigation = { ...o };
    delete mitigation.amount;
    return `${String(on)}|${JSON.stringify(Object.fromEntries(Object.entries(mitigation).sort(([a], [b]) => a.localeCompare(b))))}`;
  };
  const fusion = (a: Compte, b: Compte, f: (x: number, y: number) => number): Compte => {
    const out: Compte = new Map(a);
    for (const [k, v] of b) out.set(k, f(out.get(k) ?? 0, v));
    return out;
  };
  /** Les ops `wounds` qu'un nœud Flow joue au plus, par cible et mitigation. */
  const compte = (n: unknown): Compte => {
    const f = n as { kind?: string; effet?: { type?: string; on?: unknown; ops?: Record<string, unknown>[] }; etapes?: unknown[]; alors?: unknown; sinon?: unknown };
    if (f?.kind === 'effet' && f.effet?.type === 'ops') {
      return (f.effet.ops ?? []).filter((o) => o?.op === 'wounds').reduce<Compte>((m, o) => fusion(m, new Map([[cle(f.effet!.on, o), 1]]), (x, y) => x + y), new Map());
    }
    if (f?.kind === 'sequence') return (f.etapes ?? []).reduce<Compte>((m, s) => fusion(m, compte(s), (x, y) => x + y), new Map());
    if (f?.kind === 'si') return fusion(compte(f.alors), f.sinon ? compte(f.sinon) : new Map(), Math.max);
    return new Map();
  };
  const scindes = (n: unknown, file: string, path = ''): string[] => {
    if (Array.isArray(n)) return n.flatMap((v, i) => scindes(v, file, `${path}[${i}]`));
    if (!n || typeof n !== 'object') return [];
    const o = n as Record<string, unknown>;
    const ici = (o.kind === 'effet' || o.kind === 'sequence') && [...compte(o).values()].some((k) => k > 1) ? [`${file}${path}`] : [];
    return [...ici, ...Object.entries(o).flatMap(([k, v]) => scindes(v, file, `${path}.${k}`))];
  };

  it('aucune liste d’ops ni séquence n’inflige deux ops `wounds` de même mitigation à la même cible', () => {
    expect(files.flatMap((f) => scindes(JSON.parse(readFileSync(join(DIR, f), 'utf8')), f))).toEqual([]);
  });
  it('contre-épreuve : le scan voit une somme scindée, même sous un `if` ; pas deux cibles, deux mitigations ni deux branches', () => {
    const pas = (on: string, w: Record<string, unknown> = {}) => ({ kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'wounds', amount: 4, ...w }] } });
    const cond = { kind: 'always' };
    expect(scindes({ kind: 'sequence', etapes: [pas('target'), pas('target')] }, 'fixture')).toEqual(['fixture']);
    expect(scindes({ kind: 'sequence', etapes: [pas('target'), { kind: 'si', condition: cond, alors: pas('target') }] }, 'fixture')).toEqual(['fixture']);
    expect(scindes({ kind: 'sequence', etapes: [pas('target'), pas('caster')] }, 'fixture')).toEqual([]);
    expect(scindes({ kind: 'sequence', etapes: [pas('target'), pas('target', { ignoreAP: true })] }, 'fixture')).toEqual([]);
    expect(scindes({ kind: 'si', condition: cond, alors: pas('target'), sinon: pas('target') }, 'fixture')).toEqual([]);
  });
});
