// La fiche d'un Sort ou d'un Talent, lue au livre : ce qu'il imprime au-dessus de la prose (« NI », « Portée », « Maxi »…)
// se retrouve en donnée. L'adresse de la prose (`descRef`) dit où lire ; les rubriques sont les blocs qui la précèdent.
// Angles morts : une rubrique que le livre met en tableau, une prose sans adresse, et la valeur d'une rubrique autre que
// chiffrée (seule sa présence se compare).
import { describe, expect, it } from 'vitest';
import type { LecteurDeLivres } from '../../scripts/source/lieux.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import type { DescRef } from './schemas/grammaire/valeurs/prose';
import { spells, talents } from './index';

interface Rubrique {
  motif: RegExp;
  champ: string;
  /** Le champ vide dit-il ce que le livre imprime ? */
  vide?: (imprime: string, forme: Record<string, unknown>) => boolean;
}
interface Entree { id: string; descRef?: DescRef; variants?: readonly object[] }

const RUBRIQUE = /\*\*\s*([\p{L} ’']+?)\s*:?\s*\*\*\s*:?\s*([^*\n]*)/gu;

const SORT: readonly Rubrique[] = [
  { motif: /^(NI|CN)$/, champ: 'cn', vide: (_imprime, sort) => sort.parts !== undefined || !!(sort.ritual as { cnFrom?: string } | undefined)?.cnFrom },
  { motif: /^(Portée|Range)$/, champ: 'range' },
  { motif: /^(Cible|Target)$/, champ: 'target' },
  { motif: /^(Durée|Duration)$/, champ: 'duration' },
];
const TALENT: readonly Rubrique[] = [
  { motif: /^(Maxi|Max)$/, champ: 'max', vide: (imprime) => /^(aucun$|spécial )/i.test(imprime) },
  { motif: /^Tests?$/, champ: 'test' },
];

/** Les rubriques imprimées au-dessus de la prose à `ref` : de proche en proche, les blocs qui ouvrent sur l'une d'elles. */
function imprimees(ref: DescRef, connues: readonly Rubrique[], lecteur: LecteurDeLivres): Map<string, string> {
  const lues = new Map<string, string>();
  const [prose] = ref.parts;
  if (prose.kind !== 'blocs') return lues;
  const blocs = lecteur.lire(ref.book, ref.ch)?.sections.find((s) => s.slug === prose.sec && s.occ === prose.secOcc)?.blocks ?? [];
  for (let i = prose.b0 - 1; i >= 0; i -= 1) {
    const ici = [...blocs[i].md.matchAll(RUBRIQUE)].flatMap(([, nom, valeur]) => {
      const rubrique = connues.find((r) => r.motif.test(nom));
      return rubrique && !lues.has(rubrique.champ) ? [[rubrique.champ, valeur.trim()] as const] : [];
    });
    if (!ici.length) break;
    for (const [champ, valeur] of ici) lues.set(champ, valeur);
  }
  return lues;
}

/** Les écarts entre le livre et chaque forme écrite d'une entrée (elle-même, ses variantes) qui porte sa propre adresse. */
function ecarts(entrees: readonly Entree[], connues: readonly Rubrique[]) {
  const formes = entrees.flatMap((entree) => ([entree, ...(entree.variants ?? [])] as Entree[])
    .flatMap(({ descRef, ...ecrit }) => (descRef ? [{ id: entree.id, ref: descRef, forme: { ...entree, ...ecrit } as unknown as Record<string, unknown> }] : [])));
  let lues = 0;
  const fautes = violationsDuLecteur((lecteur) => formes.flatMap(({ id, ref, forme }) => [...imprimees(ref, connues, lecteur)].flatMap(([champ, imprime]) => {
    lues += 1;
    const valeur = forme[champ] ?? null;
    const juste = valeur === null
      ? connues.find((r) => r.champ === champ)?.vide?.(imprime, forme)
      : !/^\d+$/.test(imprime) || typeof valeur !== 'number' || valeur === Number(imprime);
    return juste ? [] : [`${id} (${ref.book} ${ref.ch}) : ${champ} « ${imprime} » au livre, ${JSON.stringify(valeur)} en donnée`];
  })), { cites: formes.map(({ ref }) => ref) });
  return { fautes, lues };
}

describe('rubriques imprimées au livre', () => {
  it.each([['Sorts', spells, SORT], ['Talents', talents, TALENT]] as const)('%s : ce que le livre imprime est en donnée', (_nom, entrees, connues) => {
    const { fautes, lues } = ecarts(entrees, connues);
    expect(fautes).toEqual([]);
    expect(lues).toBeGreaterThan(entrees.length);
  });
});
