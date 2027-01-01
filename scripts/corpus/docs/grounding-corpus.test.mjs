/**
 * Garde du CORPUS de grounding (#903) — `scripts/guards/lib/groundingCorpus.mjs` porte les cas,
 * ce fichier les relit. Le succès de #903 ne se mesure ni en nombre de documents générés ni en CI
 * verte : un agent SANS CONTEXTE doit trouver la bonne réponse. Rien d'autre dans le dépôt ne mesure
 * ça — fraîcheur/exhaustivité/couverture sont des proxys, une doc peut les satisfaire et rester
 * inutilisable. Ce corpus grandit à CHAQUE incident réel (un agent a cherché et n'a pas trouvé, ou a
 * trouvé un motif faux) : c'est le seul instrument dont la couverture suit les défauts au lieu de les
 * précéder.
 *
 * Portée volontairement ÉTROITE (cf. en-tête de `groundingCorpus.mjs`) : un motif trouvable par
 * mots-clefs dans une fenêtre de lignes, pas un agent qui comprend.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GROUNDING_CASES } from '../../guards/lib/groundingCorpus.mjs';
import { rendreCible } from '../../docs/build-all.mjs';

/** Le texte de chaque surface, tel que son générateur le rend (`rendreCible`), jamais le fichier du disque. */
const TEXTES = new Map();
for (const c of GROUNDING_CASES) if (!TEXTES.has(c.surface)) TEXTES.set(c.surface, await rendreCible(c.surface));

describe('corpus de grounding — chaque question trouve sa réponse (#903)', () => {
  for (const c of GROUNDING_CASES) {
    it(`« ${c.question} » (mots-clefs : ${c.keywords.join(', ')}) reste trouvable dans ${c.surface}`, () => {
      assert.equal(
        c.resolves(TEXTES.get(c.surface)),
        true,
        `cas "${c.id}" — motif introuvable dans ${c.surface}\nincident fondateur : ${c.incident}`,
      );
    });
  }
});

/**
 * Preuve MÉCANIQUE qu'aucun cas n'est décoratif (#903, incident du 2026-07-27 — le cas
 * `carriere-borne-partagee` était vert MÊME sans la ligne de concept générée, sauvé par le
 * préambule narratif de `docs/index-moteur.md` qui raconte l'incident et cite `rollCareer`).
 * Un cas dont on n'a pas prouvé qu'il vire au rouge quand sa propriété disparaît est décoratif.
 * `sabotage(text)` retire EXACTEMENT ce que le cas prétend vérifier ; ce bloc tourne à CHAQUE
 * exécution de la suite — pas une démonstration ponctuelle, ni une consigne de revue en plus.
 */
describe('corpus de grounding — chaque cas vire au ROUGE quand sa propriété disparaît', () => {
  for (const c of GROUNDING_CASES) {
    it(`« ${c.question} » — sabotage(text) fait basculer resolves() à false`, () => {
      const text = TEXTES.get(c.surface);
      const sabotaged = c.sabotage(text);
      assert.notEqual(sabotaged, text, `cas "${c.id}" — sabotage(text) n'a rien changé : la preuve ne prouve rien`);
      assert.equal(
        c.resolves(sabotaged),
        false,
        `cas "${c.id}" reste VERT après sabotage de sa propre propriété — cas décoratif (test qui ment)`,
      );
    });
  }
});
