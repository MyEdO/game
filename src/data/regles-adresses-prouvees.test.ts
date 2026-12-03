/**
 * PREUVE des tables figées de `scripts/migrations/2026-10-05-1887-regles-adresses-prouvees.mjs` (#1887
 * lot 6a-2c) et de `scripts/migrations/2026-10-06-1887-regles-navigation-progression.mjs` (lot 6a-2b T3),
 * rejouée sur la pré-image : chaque adresse RÉSOUT, CONTIENT la desc (`aligner`), et UN seul lieu du livre
 * (un bloc, ou une suite de blocs contigus) la contient, dont l'adresse est la plus petite unité. La
 * pré-image est `regles.json` au PARENT du commit qui ajoute la migration du 2026-10-05 ; tant qu'elle
 * n'est pas committée, c'est `HEAD`. Les preuves se jouent DANS la porte du Source (`violationsDesLivres`), au lecteur
 * du livre cité ; chaque cible de table est un `cite`, et la porte ne rend que les écarts. Les refus se jouent par `migrer`
 * DANS la porte, au lecteur des livres que citent les tables (`violationsDuLecteur`), qui ne rend que les écarts au refus.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADRESSES, FICHIER, migrer } from '../../scripts/migrations/2026-10-05-1887-regles-adresses-prouvees.mjs';
import { lieuxDe, prouver, type CibleFigee } from '../../scripts/source/lieux.mjs';
import { ADRESSES as ADRESSES_T3, migrer as migrerT3 } from '../../scripts/migrations/2026-10-06-1887-regles-navigation-progression.mjs';
import { violationsDesLivres, violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const MIGRATION = 'scripts/migrations/2026-10-05-1887-regles-adresses-prouvees.mjs';
const git = (...args: string[]) => execFileSync('git', args, { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 26 });

interface Entree { id: string; desc?: string; descRef?: unknown; source: { book: string } }

function preImage(): string {
  const ajout = git('log', '--diff-filter=A', '--format=%H', '--', MIGRATION).trim().split('\n').filter(Boolean).pop();
  return git('show', `${ajout ? `${ajout}^` : 'HEAD'}:${FICHIER}`);
}

const avant = preImage();
const inline = new Map((JSON.parse(avant) as Entree[]).filter((e) => typeof e.desc === 'string').map((e) => [e.id, e]));
const arbre = new Map((JSON.parse(readFileSync(join(RACINE, FICHIER), 'utf8')) as Entree[]).map((e) => [e.id, e]));
const entree = (id: string) => inline.get(id) as Entree & { desc: string };

/** Une preuve à jouer : l'entrée `id` contre la `cible` (une adresse figée, ou une variante fautive) ; avec `lieu`, le
 *  seul lieu attendu de sa desc au livre, et rien d'autre. Le `cas` nomme l'écart rendu. */
interface Cite { book: string; cas: string; id: string; cible: CibleFigee; lieu?: ReturnType<typeof lieuxDe>[number] }
type Ecart = { cas: string; ecart: string };

/** Les écarts de chaque cite, joués dans la porte au lecteur de son livre : une variante fautive rend l'`erreur` de
 *  `prouver` ; une adresse figée, chaque contrainte qu'elle viole. */
function ecartsDe(cites: readonly Omit<Cite, 'book'>[]): Ecart[] {
  return violationsDesLivres(
    (_chapitres, deLivre, lecteur): Ecart[] =>
      deLivre.flatMap(({ cas, id, cible, lieu }) => {
        const e = entree(id);
        if (lieu) {
          const lieux = lieuxDe(e.source.book, e.desc, lecteur);
          return JSON.stringify(lieux) === JSON.stringify([lieu]) ? [] : [{ cas, ecart: `lieux ${JSON.stringify(lieux)}` }];
        }
        const preuve = prouver(e, cible, lecteur);
        const ecarts: string[] = [];
        if (preuve.erreur !== undefined) ecarts.push(preuve.erreur);
        else {
          if (preuve.preuve.lieux !== 1) ecarts.push(`${preuve.preuve.lieux} lieux`);
          if (preuve.preuve.ecartDeLongueurNormalisee <= 0) ecarts.push(`écart de longueur ${preuve.preuve.ecartDeLongueurNormalisee}`);
          if (JSON.stringify(arbre.get(id)?.descRef) !== JSON.stringify(preuve.ref)) ecarts.push('adresse écrite ≠ adresse prouvée');
        }
        return ecarts.map((ecart) => ({ cas, ecart }));
      }),
    { cites: cites.map((c) => ({ ...c, book: entree(c.id).source.book })) },
  ).map(({ violation }) => violation);
}

const MAIN = ADRESSES['main-secondaire'];
const NAVIGATION = ADRESSES_T3['navigation-progression'];
const NAV_LIEU = { sec: 'irregularites-numeriques', secOcc: 1 };
const CITES: Omit<Cite, 'book'>[] = [
  ...Object.entries(ADRESSES).map(([id, cible]) => ({ cas: id, id, cible })),
  { cas: 'navigation-progression', id: 'navigation-progression', cible: NAVIGATION },
  { cas: 'lieu-un-bloc', id: 'main-secondaire', cible: MAIN, lieu: { ch: '14', depart: { sec: MAIN.sec, secOcc: MAIN.secOcc, idx: MAIN.b0 }, fin: { sec: MAIN.sec, secOcc: MAIN.secOcc, idx: MAIN.b0 }, blocs: 1 } },
  { cas: 'lieu-deux-blocs', id: 'navigation-progression', cible: NAVIGATION, lieu: { ch: '13', depart: { ...NAV_LIEU, idx: 4 }, fin: { ...NAV_LIEU, idx: 5 }, blocs: 2 } },
];
let ecarts: Ecart[] | undefined;
const joues = () => (ecarts ??= ecartsDe(CITES));
const ecartsDu = (cas: string) => joues().filter((e) => e.cas === cas).map((e) => e.ecart);
/** Les livres que citent les tables, par `book` : le domaine du lecteur d'un `migrer` de toute la table. */
const LIVRES_CITES = CITES.map(({ id }) => ({ book: entree(id).source.book }));

/** Les écarts au REFUS attendu de `migrer` de la pré-image par la table du 2026-10-05 dont l'entrée `id` prend la cible
 *  fautive, joué dans la porte au lecteur des livres cités : un seul échec, qui dit `attendu`, et aucune écriture — les
 *  autres entrées y restent des gestes prouvés, que le refus ne laisse pas écrire. */
const ecartsAuRefus = (id: string, fautive: CibleFigee, attendu: RegExp): string[] => violationsDuLecteur((lecteur) => {
  const r = migrer(avant, { ...ADRESSES, [id]: fautive }, lecteur);
  return [
    ...(r.echecs.length === 1 && attendu.test(r.echecs[0]) ? [] : [`échecs ${JSON.stringify(r.echecs)}, attendu ${attendu}`]),
    ...(r.texte === avant ? [] : ['texte écrit malgré le refus']),
  ];
}, { cites: LIVRES_CITES });

describe('migration #1887 lot 6a-2c — la table figée est prouvée', () => {
  it.each(Object.keys(ADRESSES))('%s : résout, contient sa desc, UN lieu au livre, adresse écrite = adresse prouvée', (id) => {
    expect(inline.has(id), `${id} n'est pas inline dans la pré-image`).toBe(true);
    expect(ecartsDu(id)).toEqual([]);
  });

  it('une adresse qui ne contient pas la desc est REFUSÉE, nommément, sans écriture', () => {
    expect(ecartsAuRefus('main-secondaire', { ...MAIN, b0: 0, b1: 0 }, /main-secondaire .*n'est pas contenue/)).toEqual([]);
  });

  it('une adresse qui contient la desc sans être la plus petite unité est REFUSÉE, sans écriture', () => {
    expect(ecartsAuRefus('main-secondaire', { ...MAIN, b0: 0, b1: 1 }, /main-secondaire .*plus petite unité/)).toEqual([]);
  });

  it('une desc d’UN bloc a ce bloc pour seul lieu', () => {
    expect(ecartsDu('lieu-un-bloc')).toEqual([]);
  });
});

describe('migration #1887 lot 6a-2b T3 — `navigation-progression` est prouvée par la relation étendue', () => {
  it('hors de la table du 2026-10-05, dans celle du 2026-10-06', () => {
    expect(Object.keys(ADRESSES)).not.toContain('navigation-progression');
    expect(Object.keys(ADRESSES_T3)).toEqual(['navigation-progression']);
  });

  it('sa desc couvre DEUX blocs : son seul lieu est la SUITE des blocs 4-5 de MDG 13 `irregularites-numeriques#1`', () => {
    expect(ecartsDu('lieu-deux-blocs')).toEqual([]);
  });

  it('résout, contient sa desc avec l’ajoute CONSIGNÉ (la bannière), UN lieu, adresse écrite = adresse prouvée', () => {
    expect(NAVIGATION.ajoute).toEqual([expect.objectContaining({ kind: 'ligne', habillage: true, cote: 'entiere', pos: expect.objectContaining({ rang: 5, ligne: 0 }) })]);
    expect(ecartsDu('navigation-progression')).toEqual([]);
  });

  it('un ajoute qui n’est pas l’ajoute consigné est REFUSÉ, sans écriture', () => {
    expect(ecartsAuRefus('navigation-progression', { ...NAVIGATION, ajoute: [] }, /navigation-progression .*n'est pas l'ajoute consigné/)).toEqual([]);
  });

  it('le rejeu sur l’arbre est no-op', () => {
    const texte = readFileSync(join(RACINE, FICHIER), 'utf8');
    expect(migrerT3(texte)).toEqual({ texte, gestes: [], restantes: [], echecs: [] });
  });
});
