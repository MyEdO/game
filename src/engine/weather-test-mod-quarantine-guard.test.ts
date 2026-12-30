import { describe, it, expect } from 'vitest';
import {
  scanNamedImport,
  CHANNEL_SYMBOL, CHANNEL_ALLOWED,
} from '../../scripts/guards/lib/weatherTestModQuarantine.mjs';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';

// QUARANTAINE du CANAL de la météo (EDOC 052 l.35, #341 ; MDG 63 l.26, #1936 ; #6655). Le lecteur
// `lignesDuCiel` (qui produit la ligne « Météo : … ») n'est importable QUE par les étages de Test canoniques
// (`combat.ts` : attack/defenseModifiers/baseTestMods ; `ligneDeJet.ts` : le monteur d'une ligne de jet ;
// `travelPostes.ts` : rangées d'Activité). Garde
// STRUCTURELLE (doctrine « gardes structurelles, pas greps ») : pousser la météo dans une NOUVELLE surface
// (une future modale, un nouvel écran) est INEXPRIMABLE sans éditer la whitelist. Whitelist FIXE, zéro
// violation tolérée.

/** Les scripts de `src/` (hors tests) rendus par la primitive de marche `readCorpus` : chemin POSIX
 *  relatif à la racine repo + texte. */
function offendersFor(symbol: string, allowed: string[]): string[] {
  const out: string[] = [];
  for (const { rel, text } of readCorpus(['src'])) {
    if (allowed.includes(rel)) continue;
    const found = scanNamedImport(text, symbol);
    for (const f of found) out.push(`${rel}:${f.line} importe '${symbol}' de '${f.source}'`);
  }
  return out;
}

describe('quarantaine d’import — canal de la météo (#341, #6655)', () => {
  /** Le verdict de cette garde est une LISTE VIDE d'offenseurs : un corpus vide la rendrait verte
   *  sans rien mesurer. Le peuplement est asserté par les surfaces AUTORISÉES elles-mêmes — chacune
   *  est dans le corpus ET le scanner y VOIT l'import qu'elle a le droit de faire. Une whitelist
   *  dont plus aucune entrée ne porte l'import serait un cimetière, et le dirait ici. */
  it('PEUPLEMENT : chaque surface AUTORISÉE est dans le corpus, et le scanner y voit son import', () => {
    const parRel = new Map(readCorpus(['src']).map((f) => [f.rel, f.text]));
    expect(parRel.size, 'corpus vide : la garde serait verte sans rien scanner').toBeGreaterThan(0);
    for (const rel of CHANNEL_ALLOWED) {
      const text = parRel.get(rel);
      expect(text, `${rel} absent du corpus — le scan ne couvre plus la surface qu’il autorise`).toBeDefined();
      expect(
        scanNamedImport(text!, CHANNEL_SYMBOL),
        `${rel} n’importe plus '${CHANNEL_SYMBOL}' : exemption périmée, ou scanner muet`,
      ).not.toHaveLength(0);
    }
  });

  it(`'${CHANNEL_SYMBOL}' n’est importé QUE par les étages de Test canoniques (${CHANNEL_ALLOWED.join(', ')})`, () => {
    expect(
      offendersFor(CHANNEL_SYMBOL, CHANNEL_ALLOWED),
      'Canal météo câblé dans une surface non canonique — router le Test par combatModifiers/baseTestMods ou par une rangée d’Activité, ou ÉDITER la whitelist (revue).',
    ).toEqual([]);
  });

  it('FAIL-CLOSED : le scanner détecte un import nommé (valeur ET type, alias)', () => {
    expect(scanNamedImport("import { lignesDuCiel } from '../engine/ciel';", 'lignesDuCiel')).toHaveLength(1);
    expect(scanNamedImport("import { a, lignesDuCiel as w } from './x';", 'lignesDuCiel')).toHaveLength(1);
    expect(scanNamedImport("import type { lignesDuCiel } from './x';", 'lignesDuCiel')).toHaveLength(1);
    expect(scanNamedImport("import { degreDuCiel } from './x';", 'lignesDuCiel')).toHaveLength(0);
  });
});
