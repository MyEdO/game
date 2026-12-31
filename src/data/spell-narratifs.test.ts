import { describe, it, expect } from 'vitest';
import { sitesNarratifsParaphrases, sortsNarratifs } from '../../scripts/data/lib/sortsNarratifs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { spells } from './index';
import { versDisque } from './schemas/grammaire/prose';

/** Les paraphrases de `corpus`, sa prose adressée résolue au lecteur de la porte du Source (`violationsDuLecteur`). */
const paraphrasesAuDepot = (corpus: Parameters<typeof sitesNarratifsParaphrases>[0]) =>
  violationsDuLecteur((lecteur) => [sitesNarratifsParaphrases(corpus, lecteur.lire)])[0];

it('aucun sort ne reste NARRATIF : chacun se mécanise par ses `effects` (#838, #6925)', () => {
  expect(sortsNarratifs().map((sort) => sort.id)).toEqual([]);
});

describe('une op `narrative` recopie sa prose VERBATIM (règle 5 d’`AGENTS.md`) — aucune paraphrase', () => {
  const sites = paraphrasesAuDepot(spells);

  it('aucune op `narrative` ne paraphrase sa prose — recopier la phrase, jamais la reformuler', () => {
    expect(sites, `op(s) \`narrative\` dont le \`text\` n'est pas une sous-chaîne de la prose du sort :\n${sites.map((x) => x.ref).join('\n')}`).toEqual([]);
  });

  /** Un sort à prose ADRESSÉE (`descRef`), forgé EN MÉMOIRE avec une seule op `narrative` : sa prose recopiée, ou une phrase
   *  qu'elle ne contient pas. Le dataset n'est jamais touché. */
  const adresse = spells.find((x) => x.descRef !== undefined && (x.desc ?? '').length > 40)!;
  const avecNarrative = (text: string) => ({ ...adresse, variants: undefined, effects: { kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [{ op: 'narrative' as const, texte: text }] } } });
  const verbatim = avecNarrative((adresse.desc ?? '').replace(/\s+/g, ' ').trim().slice(0, 40));
  const paraphrase = avecNarrative('Phrase absente de toute prose de sort.');

  it('la mesure MORD : une phrase absente de la prose est vue, une sous-chaîne de la prose ne l’est pas', () => {
    expect(paraphrasesAuDepot([verbatim, paraphrase]).map((x) => x.ref)).toEqual([adresse.id]);
    expect(paraphrasesAuDepot([paraphrase])).toHaveLength(1);
  });

  it('la prose ADRESSÉE fait foi : la forme DISQUE (`versDisque`, celle que lit la régénération sous tsx) mesure comme la forme matérialisée', () => {
    expect(paraphrasesAuDepot(versDisque([verbatim, paraphrase]))).toEqual(paraphrasesAuDepot([verbatim, paraphrase]));
  });
});
