/**
 * Cliquet décroissant de la dette de JSDoc de `src/engine`, et contrat POSITIF de l'index (#903bis).
 *
 * Volet 1 — cliquet : `docs/index-moteur.md` (`scripts/docs/build-index-moteur.mjs`) donne à CHAQUE
 * export public un concept de FICHIER (`FILE_CONCEPTS`), donc closure garantie ; mais un export SANS
 * JSDoc n'est cherchable que par le sujet de son module, pas par son contenu. Ce test fige le nombre
 * d'exports sans JSDoc pour qu'il ne CROISSE plus sans un geste visible en revue (même patron que
 * `MANUAL_DOCS_MAX` de `scripts/corpus/docs/manual-docs-ratchet.test.mjs` : le plafond vit ICI, dans le test, pas dans la
 * lib de mesure — sinon « ne peut que décroître » ne serait qu'un commentaire).
 *
 * Volet 2 — contrat POSITIF : l'incident fondateur de #903bis. Le tirage de carrière (src/engine/creation.ts)
 * portait un JSDoc qui documente que plusieurs Carrières peuvent partager une borne de tirage ; deux
 * agents de grounding successifs ont conclu à tort que ce mécanisme n'existait pas. Ce test verrouille
 * que chercher « carrière aléatoire » dans l'index GÉNÉRÉ fait remonter `carriereAuJet` — si ce cas précis
 * casse, l'index ne répond plus à la question qui a motivé sa création, quelle que soit sa taille.
 */
import { describe, it, expect } from 'vitest';
import { allEngineExports, ENGINE_ROOT } from '../../scripts/docs/lib/engineExports.mjs';
import { rendreCible } from '../../scripts/docs/build-all.mjs';
import { detenteur } from '../lib/detenteur.testkit';

/** `docs/index-moteur.md` tel que son générateur le rend (`rendreCible`), jamais le fichier du disque. */
const INDEX_MOTEUR = await rendreCible('docs/index-moteur.md');

/**
 * Plafond du cliquet. Mesuré au moment de ce lot : 296 exports publics de `src/engine` sans JSDoc
 * exploitable (sur 2480, instruments et kits de test hors mesure). Ne DESCEND qu'en documentant des exports, jamais en relâchant la mesure ;
 * ne MONTE qu'avec un geste visible dans CE fichier, jamais un ajustement silencieux de la lib.
 */
const UNDOCUMENTED_ENGINE_EXPORTS_MAX = 296;

describe('cliquet de la dette de JSDoc de src/engine (#903bis)', () => {
  const undocumented = detenteur(() => allEngineExports(ENGINE_ROOT).filter((r) => !r.role));

  it('le nombre d\'exports publics sans JSDoc ne dépasse pas le plafond cliqueté', { timeout: 30_000 }, () => {
    expect(undocumented().length).toBeLessThanOrEqual(UNDOCUMENTED_ENGINE_EXPORTS_MAX);
  });

  it('le plafond cliqueté n\'est pas resté périmé au-dessus de la mesure réelle (resserrer en documentant)', () => {
    expect(UNDOCUMENTED_ENGINE_EXPORTS_MAX - undocumented().length).toBeLessThan(50);
  });
});

describe('index par concept — contrat positif carriereAuJet (#903bis, incident fondateur)', () => {
  it('chercher « carrière aléatoire » dans docs/index-moteur.md fait remonter carriereAuJet (creation.ts)', () => {
    const text = INDEX_MOTEUR;
    const lines = text.split('\n');
    const conceptLine = lines.find((l) => l.startsWith('| ') && /carri[eè]re al[eé]atoire/i.test(l) && l.includes('`carriereAuJet`'));
    expect(conceptLine, 'aucune ligne de concept ne contient « carrière aléatoire » ET `carriereAuJet`').toBeDefined();
    // Le SITE est porté par l'index (fichier:ligne) — la ligne suit le source, elle ne se fige pas.
    expect(conceptLine).toMatch(/`carriereAuJet` \(creation\.ts:\d+\)/);
  });
});
