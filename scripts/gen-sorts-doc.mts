/**
 * Génère docs/sorts-implementation.md — INVENTAIRE des sorts/miracles :
 * pour chacun, son niveau de prise en charge mécanique et CE QUI RESTE à
 * implémenter (la phrase verbatim journalisée en jeu).
 *
 * Les métadonnées de résolution (durée, ZdE, etc.) vivent dans `SpellData` (`spells.json`).
 *
 * Le lanceur des dérivés applique le mode `--check` en CLI et depuis `build-all.mjs`.
 *
 *   npx tsx scripts/gen-sorts-doc.mts
 */
import { spells } from '../src/data';
import { catalogueDuProcessus } from '../src/data/catalogueDuProcessus';
import { natureDuSort } from '../src/data/schemas/catalogue/libelles';
import { opsDuSort, spellSupportOf } from '../src/engine/spellspec';
import { lancerDepuisCLI } from './docs/lib/ecriture-derives.mjs';
import { parLibelle } from './guards/lib/lister.mjs';

/** Le corps rendu et les messages du lanceur, sans rien écrire. */
function rendu() {
  const ICON = { mecanique: '✅', partiel: '🟡', narratif: '📜' } as const;

  const lines: string[] = [
    '# Sorts & Miracles — état d\'implémentation',
    '',
    '> GÉNÉRÉ par `npx tsx scripts/gen-sorts-doc.mts` — ne pas éditer à la main.',
    '> ✅ = effets connus appliqués par le moteur ·',
    '> 🟡 = partiel (volet non modélisé journalisé verbatim) · 📜 = rien de mécanique',
    '> (effet journalisé verbatim).',
    '',
    '**Périmètre mesuré / angles morts** — la classification (État/Reste) lit `s.effects` (le `Flow` authoré) et les effets de ses options de Surincantation via ' +
    '`spellOps(s.effects, on)`, appelé seulement pour `on: \'target\'` et `on: \'caster\'`. `EffectOp.on` admet aussi ' +
    '`\'party\'` et `\'hero\'` (`src/engine/flowCore.ts`) : un effet authoré sur ces deux cibles est invisible ici — ni ' +
    'compté dans État, ni listé dans « Reste à mécaniser ». Mesuré sur `src/data/spells.json` : 0 occurrence ' +
    'de `party`/`hero` aujourd\'hui (angle mort inerte). Second angle mort, DISTINCT : `spellOps` ne descend jamais ' +
    'dans les `Flow` imbriqués d\'un `GameOp.onHitEffects` (`augmentWeapon`/`grantWeapon`, ex. Serres d\'ambre → ' +
    '« En flammes » à la touche) — ces ops ciblent la victime touchée via `TriggeredEffect.on: \'victim\'` (un champ ' +
    'DIFFÉRENT d\'`EffectOp.on`, cf. `EffectTargeting`). Mesuré : 5 sorts / 6 occurrences (`serres-d-ambre`, ' +
    '`l-epee-ardente-de-rhuin`, `marteau-ardent-de-sigmar`, `morsure-de-l-hiver`, `epee-de-justice`) — mais chacun ' +
    'porte déjà un autre op non-narratif au premier niveau (`augmentWeapon`/`grantWeapon`), donc la classification ' +
    'affichée n\'est PAS sous-évaluée par ce trou aujourd\'hui ; seul le détail « Reste à mécaniser » de ces 5 lignes ' +
    'est incomplet. Troisième angle mort : la mesure est STRUCTURELLE ' +
    '(le `Flow` authoré existe), pas une preuve d\'exécution — une op comptée « mécanique » ici peut rester ' +
    '« lue » par un collecteur, sans joueur au moteur (cf. `docs/vocabulaire-mecanique.md`).',
    '',
  ];

  const groups = new Map<string, typeof spells>();
  for (const s of spells) {
    const key = natureDuSort(s, catalogueDuProcessus()).filter(Boolean).join(' — ');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(s);
  }

  const totals = { mecanique: 0, partiel: 0, narratif: 0 };
  for (const [group, list] of [...groups.entries()].sort(([a], [b]) => parLibelle(a, b))) {
    lines.push(`## ${group} (${list.length})`, '');
    lines.push('| Sort | État | Reste à mécaniser (journalisé en jeu) |');
    lines.push('|---|---|---|');
    for (const s of [...list].sort((a, b) => parLibelle(a.label, b.label))) {
      const ops = opsDuSort(s);
      const support = spellSupportOf(s);
      totals[support]++;
      const reste = ops
        .filter((o) => o.op === 'narrative')
        .map((o) => (o as { texte: string }).texte)
        .join(' ')
        .replace(/\|/g, '/');
      lines.push(`| ${s.label} | ${ICON[support]} | ${reste} |`);
    }
    lines.push('');
  }

  lines.splice(10, 0,
    `**Synthèse** : ${spells.length} sorts — ✅ ${totals.mecanique} mécaniques · 🟡 ${totals.partiel} partiels · ` +
    `📜 ${totals.narratif} narratifs.`,
    '');

  const out = lines.join('\n');
  const summary = `${spells.length} sorts — ✅ ${totals.mecanique} · 🟡 ${totals.partiel} · 📜 ${totals.narratif}`;
  const path = 'docs/sorts-implementation.md';
  return {
    out,
    path,
    staleMsg: `docs:sorts — ${path} est PÉRIMÉ (diverge de src/data spells / src/engine/spellspec).`,
    rerunMsg: '  → relancer `npm run docs:sorts` (dérivé jamais commité, #2203).',
    okMsg: `docs:sorts — OK (${path} à jour, ${summary})`,
    writeMsg: `${path} : ${summary}`,
  };
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const { path, out } = rendu();
  return new Map([[path, out]]);
}

export function* produire() {
  yield rendu();
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire);
