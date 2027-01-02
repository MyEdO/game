import { catalogueDuProcessus } from './data/catalogueDuProcessus';
import { entreeDe } from './data/schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { rule, setRule } from './engine/policy';
import { DES_FIXES_DEFAULT, desFixes, setDesFixes } from './engine/fixedDie';
import { CADENCE_DEFAULT, cadence, setCadence } from './engine/cadence';
import { TAVERN_FAST_RULE } from './engine/tavernGame';
import { remettreLesSingletons } from './singletons.testkit';
import { doctrines } from './data';
import { setDataset } from './data/overrides';
import { bibliothequeAuSeed } from './data/versionDataset';

/**
 * CONTRAT de la remise à zéro des singletons de module (`singletons.testkit.ts`) : elle rend chaque singleton à son
 * départ, et le setup l'appelle en fin de fichier. Sans l'appel de fin de fichier, une
 * règle posée par le dernier test d'un fichier se lit au corps de module du suivant (`tavern-lancers`, sous
 * `--sequence.shuffle.files --sequence.seed=3` derrière `tavern-regime-rapide`).
 */
describe('remise à zéro des singletons de module', () => {
  it('rend la règle, la cadence et les Dés fixés à leur départ', () => {
    setRule(TAVERN_FAST_RULE, !entreeDe('reglesOptionnelles', TAVERN_FAST_RULE, catalogueDuProcessus())!.default);
    setDesFixes(!DES_FIXES_DEFAULT);
    setCadence('auto');
    remettreLesSingletons();
    expect(rule(TAVERN_FAST_RULE)).toBe(entreeDe('reglesOptionnelles', TAVERN_FAST_RULE, catalogueDuProcessus())!.default);
    expect(desFixes()).toBe(DES_FIXES_DEFAULT);
    expect(cadence()).toBe(CADENCE_DEFAULT);
  });

  it('rend la base à son contenu livré', () => {
    setDataset('doctrines', []);
    expect([bibliothequeAuSeed(), doctrines.length]).toEqual([false, 0]);
    remettreLesSingletons();
    expect([bibliothequeAuSeed(), doctrines.length > 0]).toEqual([true, true]);
  });

  // Commentaires retirés : un appel commenté ne remet rien.
  const appelleDans = (texte: string, crochet: string): boolean =>
    texte.split(`${crochet}(`).slice(1)
      .map((suite) => suite.slice(0, suite.indexOf('\n});')).replace(/\/\/.*$/gm, ''))
      .some((corps) => corps.includes('remettreLesSingletons()'));

  // Le noyau ne l'appelle pas avant chaque test : l'ouverture du propriétaire pose ces singletons pour tout son fichier.
  it('src/test-setup-noyau.ts l’appelle en fin de fichier', () => {
    expect(appelleDans(readFileSync('src/test-setup-noyau.ts', 'utf8'), 'afterAll')).toBe(true);
  });
});
