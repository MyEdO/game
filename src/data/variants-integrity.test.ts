/**
 * Garde des VARIANTES réglées (#563/#564 Lot 3). Que `when.rule` soit un id de `OPTIONAL_RULES` (item 1)
 * se refuse au PARSE (`variantWhenSchema`, `idDe('regleOptionnelle')`, `grammaire/valeurs/variantes.ts`) ; reste ici
 * la règle stricte 5 (verbatim + folio), qui s'applique PAR VARIANTE comme pour l'ancre (item 2 — `folioIntegrity.mjs:citedEntriesOf` la découvre déjà, aucune
 * extension nécessaire : une variante est structurellement `{desc, source}` comme une entrée).
 *
 * Les morsures de la règle 5 sont des fixtures SYNTHÉTIQUES (patron partagé avec `secondary-ref-integrity.test.ts`).
 * Troisième garde (#564, #1816) : deux variantes d'une MÊME entrée ne doivent
 * jamais pouvoir être actives ensemble, sous aucun cœur ni aucun jeu de règles — `varianteActive`
 * (`src/engine/variantes.ts`) prend la première, silencieusement.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { citedEntriesOf, auditFolio } from '../../scripts/guards/lib/folioIntegrity.mjs';
import { entreeEffective } from '../engine/variantes';
import { books, characteristics, skills, traits, etats } from './index';
import { SCHEMA_DEFS } from './schemas/_registry.generated';
import { champsDeVariante } from './schemas/grammaire/variantes.testkit';
import { violationsDesLivres, violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
// @ts-expect-error - résolveur ESM JS (pas de types) — même convention que `vitest.config.ts`
import { materialiser } from '../../scripts/source/resoudre.mjs';
import { livresForges } from '../../scripts/raw/lib/livreForge.testkit.mjs';
// @ts-expect-error - registre ESM JS (pas de types) — même convention que `vitest.config.ts`
import { livreExtraitDe } from '../../scripts/source/registre-livres.mjs';

it('À Terre porte le texte et les contraintes de son cœur (LDB 16 l.35, CRB 042 l.109-111)', () => {
  const etat = etats.find((e) => e.id === 'a-terre')!;
  const ldb = entreeEffective(etat, () => undefined, '4e');
  expect(ldb.desc).toContain('vous ne pouvez que ramper');
  expect(ldb.resolveHeals).toBe(1);
  expect(ldb.lockedUntil).toBeDefined();
  const crb = entreeEffective(etat, () => undefined, '5e');
  expect(crb.source).toMatchObject({ book: 'core-rulebook-5e', page: 186 });
  expect(crb.desc).toContain('You lose the *Prone* Condition when you stand up.');
  expect([crb.lockedUntil, crb.lockedReason, crb.resolveHeals]).toEqual([undefined, undefined, undefined]);
});

const DIR = __dirname;
/** Les datasets `.json` de `src/data`, en ordre total. */
const DATASETS = listerDossier(DIR).filter((f) => f.endsWith('.json'));

/** id de la Caractéristique nommée par une ligne « Maxi : Bonus d'Agilité » — DÉRIVÉ de
 *  `characteristics.json` (le label est de l'affichage ; la logique compare des ids). */
const CHAR_ID_BY_LABEL = new Map(characteristics.map((c) => [c.label.toLocaleLowerCase('fr'), c.id]));
function bonusCharId(printed: string): string | undefined {
  const m = /^Bonus (?:d'|de )(.+)$/i.exec(printed.trim());
  return m ? CHAR_ID_BY_LABEL.get(m[1].trim().toLocaleLowerCase('fr')) : undefined;
}

describe('règle 5 PAR VARIANTE — `variants[i].desc` verbatim dans `variants[i].source` (#563 Lot 3 item 2)', () => {
  // Livre FORGÉ (`livresForges`) au dossier que le registre déclare pour le livre de la variante : une section à cheval
  // sur deux folios inventés, prose inventée. Cf. `folioIntegrity.mjs` note l.241-244 : une variante est
  // structurellement `{desc, source}` sur le même nœud qu'une entrée, découverte à toute profondeur SANS extension de
  // `citedEntriesOf`.
  const LIVRE = 'zoo-imperial';
  const FOLIO = 901;
  const VERBATIM = 'la bête forgée de ce banc arpente sa page inventée sans jamais rien citer du livre réel.';
  const forge = livresForges({
    [livreExtraitDe(LIVRE).dir]: {
      '01 - Bete forgee.md': [
        `# <span id="page-1-0" data-folio="${FOLIO}"></span>**BÊTE FORGÉE**`, '', '#### **TRAIT FORGÉ**', '', VERBATIM, '',
        `<span id="page-2-0" data-folio="${FOLIO + 1}"></span>Une suite inventée.`, '',
      ].join('\n'),
    },
  });
  afterAll(forge.effacer);

  it('desc de variante VERBATIM + folio juste → folio-ok (aucune extension du walk nécessaire)', () => {
    const data = {
      id: 'porteur',
      variants: [{ when: { rule: 'test-bandes-auto' }, desc: VERBATIM, source: { book: LIVRE, page: FOLIO } }],
    };
    const entries = citedEntriesOf(data, forge.lecteur);
    // `citedEntriesOf` (`folioIntegrity.mjs`) chemine par PATH JSON, pas par id du porteur remonté :
    // même comportement que sur les 16 entrées anonymes réelles du dépôt (note l.252-253).
    expect(entries).toEqual([{ id: 'variants[0]', book: LIVRE, page: FOLIO, desc: VERBATIM, folios: [] }]);
    expect(auditFolio(entries[0], forge.lecteur).verdict).toBe('folio-ok');
  });

  it('MORSURE — desc de variante ALTÉRÉE d’un mot → desc-introuvable (rouge)', () => {
    const altered = VERBATIM.replace('arpente', 'SURVOLE');
    const entry = { id: 'variants[0]', book: LIVRE, page: FOLIO, desc: altered };
    expect(auditFolio(entry, forge.lecteur).verdict).toBe('desc-introuvable');
  });

  it('MORSURE — desc de variante juste mais folio menteur → folio-ment (rouge)', () => {
    const entry = { id: 'variants[0]', book: LIVRE, page: FOLIO - 1, desc: VERBATIM };
    expect(auditFolio(entry, forge.lecteur).verdict).toBe('folio-ment');
  });
});

// ── Conflit de variantes : deux gardes simultanément vraies sur la MÊME entrée (#564, #1816) ─────
type When = { coeur?: string; blessures?: string; rule?: string; equals?: unknown; sauf?: string };

/** Le cœur sous lequel chaque règle optionnelle est offerte (`coeur` de `reglesOptionnelles.json`) ; sans cœur, elle
 *  l'est sous tous. */
const COEUR_DE_LA_REGLE: ReadonlyMap<string, string | undefined> = new Map(
  (JSON.parse(readFileSync(join(DIR, 'reglesOptionnelles.json'), 'utf8')) as { id: string; coeur?: string }[]).map((r) => [r.id, r.coeur]),
);

/** Deux gardes peuvent-elles être vraies EN MÊME TEMPS ? Il faut une partie dont le cœur satisfait les deux (leurs
 *  `coeur` et le cœur où chacune de leurs règles est offerte s'accordent), et un jeu de règles qui satisfait les deux
 *  (elles ne contraignent pas la même règle à deux valeurs différentes, `equals` défaut `true`). */
function coActivable(a: When, b: When, coeurDe: ReadonlyMap<string, string | undefined> = COEUR_DE_LA_REGLE): boolean {
  if (a.blessures !== undefined && b.blessures !== undefined && a.blessures !== b.blessures) return false;
  if ([[a, b], [b, a]].some(([x, y]) => x.sauf !== undefined && x.sauf === y.rule && (y.equals ?? true) === true)) return false;
  if (a.rule !== undefined && a.rule === b.rule && (a.equals ?? true) !== (b.equals ?? true)) return false;
  const coeurs = [a.coeur, b.coeur, ...[a.rule, b.rule].map((r) => (r === undefined ? undefined : coeurDe.get(r)))];
  return new Set(coeurs.filter((c) => c !== undefined)).size <= 1;
}

/** Entrées portant DEUX variantes co-activables, par chemin JSON — `varianteActive` ne peut pas les départager
 *  (premier match). Walk générique, à toute profondeur, comme `citedEntriesOf`. */
function variantConflicts(node: unknown, path = '', coeurDe?: ReadonlyMap<string, string | undefined>): { key: string; gardes: When[] }[] {
  const out: { key: string; gardes: When[] }[] = [];
  if (Array.isArray(node)) {
    node.forEach((v, i) => out.push(...variantConflicts(v, `${path}[${i}]`, coeurDe)));
    return out;
  }
  if (!node || typeof node !== 'object') return out;
  const rec = node as Record<string, unknown>;
  const key = typeof rec.id === 'string' ? rec.id : path;
  const variants = rec.variants;
  if (Array.isArray(variants)) {
    const whens = variants.map((v) => (v as { when?: When }).when).filter((w): w is When => !!w);
    for (let i = 0; i < whens.length; i++)
      for (let j = i + 1; j < whens.length; j++)
        if (coActivable(whens[i], whens[j], coeurDe)) out.push({ key, gardes: [whens[i], whens[j]] });
  }
  for (const [k, v] of Object.entries(rec)) if (k !== 'variants') out.push(...variantConflicts(v, path ? `${path}.${k}` : k, coeurDe));
  return out;
}

describe('garde-fou « deux variantes jamais actives ensemble » (#564, #1816)', () => {
  /** Registre de FIXTURE : `r` et `s` offertes sous tous les cœurs, `r4` sous le seul cœur 4e. */
  const OFFRE = new Map<string, string | undefined>([['r', undefined], ['s', undefined], ['r4', '4e']]);
  const conflits = (gardes: When[]) => variantConflicts([{ id: 'fixture', variants: gardes.map((when) => ({ when })) }], '', OFFRE);

  it('0 entrée réelle de src/data/*.json ne porte deux variantes co-activables', () => {
    const offenders = DATASETS.flatMap((f) =>
      variantConflicts(JSON.parse(readFileSync(join(DIR, f), 'utf8'))).map((c) => ({ file: f, ...c })),
    );
    expect(offenders).toEqual([]);
  });

  it('MORSURE — deux variantes sur des règles DIFFÉRENTES (toutes deux activables) → rouge', () => {
    expect(conflits([{ rule: 'r' }, { rule: 's' }])).toEqual([{ key: 'fixture', gardes: [{ rule: 'r' }, { rule: 's' }] }]);
  });

  it('une variante que `sauf` ferme sous la règle de l’autre ne s’ouvre pas avec elle', () => {
    expect(conflits([{ rule: 'r' }, { rule: 's', sauf: 'r' }])).toEqual([]);
    expect(conflits([{ rule: 'r', equals: 'x' }, { rule: 's', sauf: 'r' }])).toHaveLength(1);
  });

  it('MORSURE — deux variantes sur la MÊME règle à la MÊME valeur → rouge (la seconde est morte)', () => {
    expect(conflits([{ rule: 'r', equals: true }, { rule: 'r' }])).toHaveLength(1);
  });

  it('deux variantes de la MÊME règle à des valeurs EXCLUSIVES passent (vert)', () => {
    expect(conflits([{ rule: 'r', equals: 'a' }, { rule: 'r', equals: 'b' }])).toEqual([]);
  });

  it('deux régimes de blessures distincts s’excluent, le régime et le cœur seuls peuvent coïncider', () => {
    expect(conflits([{ blessures: 'coeur' }, { blessures: 'aa' }])).toEqual([]);
    expect(conflits([{ blessures: 'aa' }, { coeur: '5e' }])).toHaveLength(1);
    expect(conflits([{ blessures: 'aa' }, { blessures: 'aa' }])).toHaveLength(1);
  });

  it('deux variantes de cœurs DIFFÉRENTS passent (vert), un cœur et une règle offerte sous lui rougissent', () => {
    expect(conflits([{ coeur: '4e' }, { coeur: '5e' }])).toEqual([]);
    expect(conflits([{ coeur: '5e' }, { coeur: '4e', rule: 'r' }])).toEqual([]);
    expect(conflits([{ coeur: '5e' }, { rule: 'r' }])).toHaveLength(1);
    expect(conflits([{ coeur: '5e' }, { coeur: '5e', rule: 'r' }])).toHaveLength(1);
  });

  it('une règle offerte sous le seul cœur 4e n’est jamais active avec une variante du cœur 5e (vert)', () => {
    expect(conflits([{ coeur: '5e' }, { rule: 'r4' }])).toEqual([]);
    expect(conflits([{ coeur: '4e' }, { rule: 'r4' }])).toHaveLength(1);
  });
});

// ── Couverture du « Maxi » republié par Aux Armes, Annexe III (#564) ──────────────────────────────
/** `label → ligne « Maxi » imprimée` des chapitres d'un livre, LUE dans le Source (jamais une liste recopiée). */
function maxiLinesOf(chapitres: { texte: string }[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const { texte } of chapitres) {
    let current: string | null = null;
    for (const line of texte.split('\n')) {
      const head = /^#{3,4} (?:<span [^>]*><\/span>)?\*\*(.+?)\*\*\s*$/.exec(line);
      if (head) { current = head[1].toLocaleLowerCase('fr'); continue; } // le label est de l'AFFICHAGE : la casse ne porte rien
      const maxi = /^\*\*Maxi :\*\*\s*(.+?)\s*$/.exec(line);
      if (maxi && current) { out.set(current, maxi[1]); current = null; }
    }
  }
  return out;
}

describe('couverture du « Maxi » d’Aux Armes Annexe III (#564) — la forme imprimée est PORTÉE en donnée', () => {
  type Porteur = {
    id: string; label: string; max?: unknown; variants?: { when: { rule: string }; max?: unknown; source?: { book: string } }[];
  };
  const carriers = (JSON.parse(readFileSync(join(DIR, 'talents.json'), 'utf8')) as Porteur[])
    .filter((t) => t.variants?.some((v) => v.source?.book === 'aux-armes'));
  /** Chaque porteur, cité par le livre de sa variante AA. */
  const cites = carriers.map((t) => ({ t, book: t.variants!.find((v) => v.source?.book === 'aux-armes')!.source!.book }));

  /** L'écart de la forme EFFECTIVE sous la règle à la ligne « Maxi » imprimée du livre cité, par porteur, joué DANS la
   *  porte du Source (`violationsDesLivres`, #5573) : `sans-entree` (aucun titre du livre ne porte son label),
   *  `sans-caracteristique` (la ligne ne nomme aucune Caractéristique de characteristics.json), `different`. */
  const ecarts = (): string[] =>
    violationsDesLivres(
      (chapitres, deLivre) => {
        const maxi = maxiLinesOf(chapitres);
        return deLivre.flatMap(({ t }) => {
          const printed = maxi.get(t.label.toLocaleLowerCase('fr'));
          if (printed === undefined) return [`${t.id} : sans-entree`];
          const v = t.variants!.find((x) => x.source?.book === 'aux-armes')!;
          const effective = 'max' in v ? v.max : t.max;
          if (/^\d+$/.test(printed)) return effective === Number(printed) ? [] : [`${t.id} : different`];
          const charId = bonusCharId(printed);
          if (!charId) return [`${t.id} : sans-caracteristique`];
          // la CARACTÉRISTIQUE imprimée, pas « un bonusOf quelconque »
          return JSON.stringify(effective) === JSON.stringify({ bonusOf: charId }) ? [] : [`${t.id} : different`];
        });
      },
      { cites },
    ).map(({ violation }) => violation);

  it('chaque porteur de variante AA a son entrée imprimée, et son « Maxi » est la forme EFFECTIVE sous la règle', () => {
    expect(carriers.length).toBeGreaterThan(0);
    expect(ecarts()).toEqual([]);
  });
});

// ── Une desc republiée sans ses ops (#880) ────────────────────────────────────────────────────────
/**
 * Une variante qui republie `desc` sans republier `effects` fait afficher la règle du livre variant
 * pendant que le moteur applique celle de l'ancre. Le point délicat est de séparer une DIVERGENCE de
 * règle d'une simple reformulation ; le critère retenu est étroit et assumé :
 *
 *  1. on extrait de chaque `desc` ses JETONS MÉCANIQUES — Compétences, Caractéristiques (nues ou en
 *     « Bonus de … »), Traits (labels lus dans `src/data`, jamais une liste à la main), modificateurs
 *     chiffrés entre parenthèses, et la mention des DR ;
 *  2. on prend la DIFFÉRENCE SYMÉTRIQUE des jetons de l'ancre et de la variante ;
 *  3. la variante est en faute si un jeton de cette différence appartient à une FAMILLE que les
 *     `effects` de l'ancre nomment déjà — ces ops parlent alors d'une règle que la desc effective ne
 *     dit plus.
 *
 * ANGLE MORT DÉCLARÉ : une divergence sans jeton mécanique (une condition de lancement en prose, un
 * moment de Round, un ajout de règle dont l'ancre ne parle pas du tout) reste invisible. Une garde
 * étroite et honnête sur sa portée vaut mieux qu'une large qui bruite.
 */
const MECHANICAL_FLOW_FIELD = 'effects';
/** Abréviations de bonus employées par la prose des ops, ramenées à la forme imprimée des descs. */
const BONUS_ABBR: [RegExp, string][] = [
  [/\bBFM\b/g, 'Bonus de Force Mentale'],
  [/\bBSoc\b/g, 'Bonus de Sociabilité'],
  [/\bBAg\b/g, "Bonus d'Agilité"],
  [/\bBE\b/g, "Bonus d'Endurance"],
  [/\bBI\b/g, "Bonus d'Initiative"],
  [/\bBF\b/g, 'Bonus de Force'],
];
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byLengthDesc = (a: string, b: string) => b.length - a.length;
const CHAR_LABELS = characteristics.map((c) => c.label).sort(byLengthDesc);
const SKILL_LABELS = [...new Set(skills.map((s) => s.label))].sort(byLengthDesc);
const TRAIT_LABELS = [...new Set(traits.map((t) => t.label))].sort(byLengthDesc);

/** Jetons mécaniques d'un texte de règle, préfixés de leur FAMILLE (`competence:`/`carac:`/…). */
function mechanicalTokens(raw: string): Set<string> {
  const text = BONUS_ABBR.reduce((s, [re, to]) => s.replace(re, to), raw).replace(/−/g, '-');
  const out = new Set<string>();
  for (const l of CHAR_LABELS) {
    if (new RegExp(`Bonus (?:de |d')${escapeRe(l)}`, 'i').test(text)) out.add(`bonus:${l}`);
    else if (new RegExp(`\\b${escapeRe(l)}\\b`, 'i').test(text)) out.add(`carac:${l}`);
  }
  for (const l of SKILL_LABELS) if (new RegExp(`\\b${escapeRe(l)}\\b`).test(text)) out.add(`competence:${l}`);
  for (const l of TRAIT_LABELS) if (new RegExp(`\\b${escapeRe(l)}\\b`).test(text)) out.add(`trait:${l}`);
  for (const m of text.matchAll(/\(([+-]\s?\d+)\)/g)) out.add(`mod:${m[1].replace(/\s/g, '')}`);
  if (/\bDR\b/.test(text)) out.add('dr');
  return out;
}

/** Prose portée par un Flow d'ops, concaténée (les `narrative` et tout autre champ textuel). */
function proseOf(node: unknown): string {
  let out = '';
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (!n || typeof n !== 'object') return;
    for (const v of Object.values(n as Record<string, unknown>)) {
      if (typeof v === 'string') out += ` ${v}`;
      else walk(v);
    }
  };
  walk(node);
  return out;
}

/** La variante `v` se lit-elle dans un livre en anglais (`books.langue`) ? */
const enVO = (v: Record<string, unknown>): boolean =>
  books.find((b) => b.id === (v.source as { book?: string } | undefined)?.book)?.langue === 'VO';

/** Entrées dont une variante republie `desc` en laissant des `effects` périmés (cf. critère ci-dessus). Une variante
 *  d'un livre en VO (`enVO`) porte sa prose anglaise : les jetons, lus aux labels français, ne la comparent pas. */
function staleFlowVariants(data: unknown): { id: string; tokens: string[] }[] {
  const out: { id: string; tokens: string[] }[] = [];
  for (const entry of (Array.isArray(data) ? data : []) as Record<string, unknown>[]) {
    const anchorDesc = entry.desc;
    const anchorFlow = entry[MECHANICAL_FLOW_FIELD];
    if (typeof anchorDesc !== 'string' || !anchorFlow || !Array.isArray(entry.variants)) continue;
    const families = new Set([...mechanicalTokens(proseOf(anchorFlow))].map((t) => t.split(':')[0]));
    for (const v of entry.variants as Record<string, unknown>[]) {
      if (typeof v.desc !== 'string' || MECHANICAL_FLOW_FIELD in v || enVO(v)) continue;
      const anchor = mechanicalTokens(anchorDesc);
      const variant = mechanicalTokens(v.desc);
      const drift = [...new Set([...anchor, ...variant])].filter((t) => anchor.has(t) !== variant.has(t));
      const stale = drift.filter((t) => families.has(t.split(':')[0])).sort();
      if (stale.length) out.push({ id: String(entry.id), tokens: stale });
    }
  }
  return out;
}

/** Datasets dont la liste blanche admet le Flow mécanique — DÉRIVÉ des defs, jamais une liste. */
const FLOW_FILES = SCHEMA_DEFS.filter((d) => champsDeVariante(d.schema).includes(MECHANICAL_FLOW_FIELD)).map((d) => d.file);

/** Stock nominatif DÉCROISSANT de #880 : divergences par OMISSION que le critère voit, hors du lot
 *  des 4 contradictions franches. La liste ne remonte JAMAIS — une entrée soldée la fait rougir. */
const A_TRAITER_880: { id: string; tokens: string[] }[] = [];

describe('garde-fou « une desc republiée n’abandonne pas ses ops » (#880)', () => {
  it('des datasets à Flow mécanique se lisent aux defs', () => {
    expect(FLOW_FILES).toEqual(expect.arrayContaining(['spells.json', 'talents.json', 'traits.json']));
  });

  it('aucune variante réelle hors du reste-à-traiter #880 ne laisse ses `effects` périmés', () => {
    const offenders = violationsDuLecteur(({ lire }) => FLOW_FILES.flatMap((f) => staleFlowVariants(materialiser(JSON.parse(readFileSync(join(DIR, f), 'utf8')), { lecteur: lire }).racine)));
    expect(offenders).toEqual(A_TRAITER_880);
  });

  it('MORSURE — la desc variante change la Compétence testée, les ops gardent l’ancienne → rouge', () => {
    const data = [{
      id: 'fixture',
      desc: 'La cible doit réussir un Test de Perception Complexe.',
      effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'narrative', texte: 'Test de Perception' }] } },
      variants: [{ when: { rule: 'magie-vdm-incantation' }, desc: "La cible doit réussir un Test d'Intuition Complexe." }],
    }];
    expect(staleFlowVariants(data)).toEqual([{ id: 'fixture', tokens: ['competence:Intuition', 'competence:Perception'] }]);
  });

  it('la MÊME variante qui republie ses `effects` passe (vert) — c’est la sortie de faute', () => {
    const data = [{
      id: 'fixture',
      desc: 'La cible doit réussir un Test de Perception Complexe.',
      effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'narrative', texte: 'Test de Perception' }] } },
      variants: [{
        when: { rule: 'magie-vdm-incantation' },
        desc: "La cible doit réussir un Test d'Intuition Complexe.",
        effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'narrative', texte: "Test d'Intuition" }] } },
      }],
    }];
    expect(staleFlowVariants(data)).toEqual([]);
  });

  it('une reformulation SANS delta de jeton mécanique passe (vert) — la garde ne bruite pas', () => {
    const data = [{
      id: 'fixture',
      desc: 'La cible doit réussir un Test de Perception Complexe.',
      effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'narrative', texte: 'Test de Perception' }] } },
      variants: [{ when: { rule: 'magie-vdm-incantation' }, desc: 'Un Test de Perception Complexe est exigé de la cible.' }],
    }];
    expect(staleFlowVariants(data)).toEqual([]);
  });
});
