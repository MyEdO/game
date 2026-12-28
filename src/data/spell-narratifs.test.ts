import { describe, it, expect } from 'vitest';
import { sitesNarratifs, sitesNarratifsParaphrases, FICHIER_DES_SORTS, regenerations } from '../../scripts/data/lib/sortsNarratifs';
import { SPELL_NARRATIF_STOCK } from '../../scripts/guards/lib/spellNarratifStock.mjs';
import { cleDeSite, ecartDuVolet, remedeNomme } from '../../scripts/guards/lib/stock.mjs';
import { ecartDeRegeneration, texteEnPlace } from '../../scripts/guards/lib/stockDeSites.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { spells } from './index';
import { versDisque } from './schemas/grammaire/prose';

/**
 * Cliquet décroissant des sorts NARRATIFS (DoD de #838) : l'écart NOMINATIF au stock
 * (`ecartDuVolet`, `scripts/guards/lib/stock.mjs`), dans les DEUX sens. Aucun plafond, aucun cardinal
 * en assertion : le compte s'imprime en diagnostic.
 */
const STOCK = 'scripts/guards/lib/spellNarratifStock.mjs';
const REGENERATION = 'npx tsx scripts/guards/lib/regenStock.mts scripts/data/lib/sortsNarratifs.ts';

/** Les paraphrases de `corpus`, sa prose adressée résolue au lecteur de la porte du Source (`violationsDuLecteur`). */
const paraphrasesAuDepot = (corpus: Parameters<typeof sitesNarratifsParaphrases>[0]) =>
  violationsDuLecteur((lecteur) => [sitesNarratifsParaphrases(corpus, lecteur.lire)])[0];

it('le stock committé est un point fixe de sa régénération', () => {
  for (const r of regenerations(sitesNarratifs())) expect(ecartDeRegeneration(r, texteEnPlace(r.chemin))).toBeNull();
});

describe('cliquet — tout sort NARRATIF est au stock, toute entrée du stock est narrative', () => {
  const sites = sitesNarratifs();
  const { neuves, perimees } = ecartDuVolet({ sites, stock: SPELL_NARRATIF_STOCK, ou: STOCK });
  console.info(`sorts narratifs mesurés : ${sites.length} · stock : ${SPELL_NARRATIF_STOCK.length}`);

  it('aucun sort narratif NEUF hors du stock — le mécaniser, jamais le stocker', () => {
    expect(neuves, `sort(s) NARRATIF(S) hors stock — mécaniser ses \`effects\` :\n${neuves.join('\n')}`).toEqual([]);
  });

  it('le stock ne peut que DÉCROÎTRE — toute entrée qui n’est plus narrative en sort', () => {
    expect(perimees, `entrée(s) du stock qui ne sont plus narratives — retirer leur ligne (ou :\n` +
      `${REGENERATION}) :\n${perimees.join('\n')}`).toEqual([]);
  });

  it('chaque entrée NOMME le dataset des sorts — c’est ce que la porte de plage voit', () => {
    const muettes = SPELL_NARRATIF_STOCK.filter((e) => e.fichier !== FICHIER_DES_SORTS);
    expect(muettes, `Entrées dont le \`fichier\` n'est pas ${FICHIER_DES_SORTS} :\n  ${JSON.stringify(muettes)}`).toEqual([]);
  });

  /** SUBSTITUTION à compte constant — forgée EN MÉMOIRE, le stock du disque n'est jamais touché. */
  it('une SUBSTITUTION à compte CONSTANT rougit : la découverte est neuve, la bidon est périmée', () => {
    const bidon = { fichier: FICHIER_DES_SORTS, ref: 'sort-qui-n-existe-pas', occurrence: 1 };
    const substitue = [...SPELL_NARRATIF_STOCK.slice(1), bidon];
    expect(substitue, 'la forge doit rester à taille CONSTANTE, sinon elle ne prouve rien')
      .toHaveLength(SPELL_NARRATIF_STOCK.length);
    const ecart = ecartDuVolet({ sites, stock: substitue, ou: STOCK });
    expect(remedeNomme(ecart.neuves, cleDeSite(SPELL_NARRATIF_STOCK[0])), 'la découverte doit ressortir NEUVE').toBe(true);
    expect(remedeNomme(ecart.perimees, cleDeSite(bidon)), "l'entrée bidon doit ressortir SOLDÉE").toBe(true);
  });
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
