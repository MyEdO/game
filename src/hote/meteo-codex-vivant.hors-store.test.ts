/**
 * MÉTÉO ÉDITÉE AU COMPENDIUM (#5081) : la transaction d'une saison de `weather.json` (`enregistrerEntree`) se juge sous
 * le catalogue de la partie du banc. Une borne éditée seule, qui troue le d100 de la saison, est refusée sans rien
 * changer ; une édition cohérente, confirmée (`confirmerLaTransaction`) puis remise à la partie (`recomposer`), est vue
 * par la table de cascade de la saison (famille `tablesDuCiel`, posée par le module de voyage) sans rechargement.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesDuCiel } from '../engine/ciel';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { enregistrerEntree } from '../data/atelierDuCodex';
import { entreesDeLaCategorie } from '../data/schemas/catalogue/atelier';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { tableStepDef } from '../noyau/tableDEtape';
// La FAMILLE des tables de météo s'enregistre au chargement du module de voyage : on l'importe par ce
// qu'on en LIT (le gabarit des rangées d'une saison), jamais par un import d'effet de bord.
import { bibliothequeDeLHote, composerLeJeu } from './catalogue';
import { confirmerLaTransaction } from './compendium';
import { remettreLaDonnee } from './catalogue.testkit';

type Saison = ReturnType<typeof collectionDuCatalogue<'weather'>>[number];
type Rangee = Saison['entries'][number];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: {} }) }); });
afterEach(remettreLaDonnee);

/** Les saisons de la bibliothèque du catalogue de la partie, et le rang de la première. */
const saisons = (): Saison[] => entreesDeLaCategorie('weather', bibliothequeDe(banc.getState().catalogue)) as unknown as Saison[];
/** La table de cascade de la saison `s`. */
const table = (s: Saison) => tableStepDef(`ciel-temps-${s.id}`, banc.getState().catalogue)!;
/** Le rang de la première rangée de `s` qui couvre au moins deux faces et a une suivante. */
const rangDeLaBorne = (s: Saison): number => s.entries.findIndex((r, i) => i + 1 < s.entries.length && r.max! > r.min!);
/** La saison `s` dont la rangée `i` finit une face plus tôt ; `suivante`, la rangée d'après commence aussi une face plus tôt. */
function borneAvancee(s: Saison, i: number, suivante: boolean): Saison {
  const entries = s.entries.map((r: Rangee, j) => (j === i ? { ...r, max: r.max! - 1 } : suivante && j === i + 1 ? { ...r, min: r.min! - 1 } : r));
  return { ...s, entries };
}

describe('météo éditée au Compendium — la transaction d’une saison et la table de cascade', () => {
  it('une borne éditée seule troue le d100 : refusée, la bibliothèque de l’hôte, la base vivante et la table restent', () => {
    const [saison] = saisons();
    const i = rangDeLaBorne(saison);
    const bibliotheque = bibliothequeDeLHote();
    const base = collectionDuCatalogue('weather', catalogueDuProcessus());
    const rangees = table(saison).rows;
    const issue = enregistrerEntree('weather', borneAvancee(saison, i, false) as never, 0, [], banc.getState().catalogue);
    expect(issue.ok ? '' : issue.erreurs.join('\n')).toMatch(/couvert EXACTEMENT une fois/);
    expect(bibliothequeDeLHote()).toBe(bibliotheque);
    expect(collectionDuCatalogue('weather', catalogueDuProcessus())).toBe(base);
    expect(table(saison).rows).toEqual(rangees);
  });

  it('une édition cohérente, confirmée puis remise à la partie, est vue par la table de cascade sans rechargement', () => {
    const [saison] = saisons();
    const i = rangDeLaBorne(saison);
    const editee = borneAvancee(saison, i, true);
    const rangees = rangeesDuCiel(saison.id, 'temps', banc.getState().catalogue);
    const issue = enregistrerEntree('weather', editee as never, 0, [], banc.getState().catalogue);
    if (!issue.ok) throw new Error(issue.erreurs.join('\n'));
    expect(table(saison).rows, 'rien ne bouge avant la confirmation').toEqual(rangees);
    confirmerLaTransaction(issue);
    expect(table(saison).rows, 'la partie garde son catalogue jusqu’à la recomposition').toEqual(rangees);
    banc.recomposer(composerLeJeu(banc.getState().catalogue.composition));
    expect(table(saison).rows).toEqual(rangeesDuCiel(saison.id, 'temps', banc.getState().catalogue));
    expect(table(saison).rows[i].max).toBe(saison.entries[i].max! - 1);
  });
});
