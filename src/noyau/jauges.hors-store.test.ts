/**
 * Une jauge de navire posée au catalogue, sans code propre, se déplace par l'op `jauge`, d'une variation ou d'un de ses
 * facteurs, et se nomme de son libellé au journal ; un facteur d'une autre jauge est refusé au chargement.
 */
import { beforeEach, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { OP_DEFS } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique/regimes';
import { faitsDe } from '../engine/faits';
import { redigerLEntree } from '../hote/journal';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { champsOfferts, choixDuNoeud, unionDuNoeud } from './codex/editFields';
import { avecLaValeur } from './edition/formulaire';
import { variantesAChoisir } from './valeursNeuves';
import { moralDeTest } from '../engine/moralDeTest.testkit';

const source = { book: 'mer-des-griffes', page: 130 };
const RENOM = idDeFixture('jauge', 'renom-du-banc');
const FERVEUR = idDeFixture('jauge', 'ferveur-du-banc');
const DE = { n: 0, sides: 10, plus: 4 };
poserLeDataset('jauges', (livrees) => [{
  id: RENOM, type: 'jauges', label: 'Renom du banc', porteur: 'navire', base: 10, source,
  facteurs: [{ id: 'exploit', label: 'Un exploit', effet: { sign: 1, dice: DE }, source }],
}, {
  id: FERVEUR, type: 'jauges', label: 'Ferveur du banc', porteur: 'personnage', base: 0, source,
  facteurs: [{ id: 'office', label: 'Un office', effet: { sign: 1, dice: DE }, source }],
}, ...livrees]);

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', label: 'La Sirène', jauges: moralDeTest() }, journal: [] });
});

it('se déplace par l’op, depuis sa base, d’une variation puis d’un facteur', () => {
  applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'navire', ops: [
    { op: 'jauge', jauge: { id: RENOM }, delta: { sign: -1, dice: DE } },
    { op: 'jauge', jauge: { id: RENOM }, facteur: { id: 'exploit' } },
    { op: 'jauge', jauge: { id: RENOM }, facteur: { id: 'exploit' } },
  ] }]);
  expect(banc.getState().vessel!.jauges[RENOM]).toEqual({ score: 14 });
  expect(faitsDe(banc.getState().journal).map((f) => f.genre === 'jauge' && [f.jauge, f.valeur, f.total, f.facteur?.id])).toEqual([
    [{ id: RENOM, nom: 'Renom du banc' }, -4, 6, undefined], [{ id: RENOM, nom: 'Renom du banc' }, 4, 10, 'exploit'], [{ id: RENOM, nom: 'Renom du banc' }, 4, 14, 'exploit'],
  ]);
  expect(redigerLEntree(banc.getState().journal[1])).toContain('Renom du banc +4 (10) (Un exploit)');
});

it('un facteur d’une autre jauge est refusé au chargement', () => {
  const opDeScene = mecaniqueDe(REGIMES_DE_SCENE).gameOp;
  const juger = (jauge: string, facteur: string) => parserSousCatalogue(opDeScene, { op: 'jauge', jauge: { id: jauge }, facteur: { id: facteur } }, catalogueDuProcessus()).error?.issues.map((i) => i.path) ?? [];
  expect([juger(RENOM, 'exploit'), juger('humeur-de-manann', 'petit-sacrifice')]).toEqual([[], []]);
  expect([juger(RENOM, 'petit-sacrifice'), juger('humeur-de-manann', 'exploit')]).toEqual([[['facteur', 'id']], [['facteur', 'id']]]);
});

it('le formulaire offre les seuls facteurs de la jauge désignée, et bascule vers eux par une valeur valide', () => {
  const cat = catalogueDuProcessus();
  const op = { op: 'jauge', jauge: { id: FERVEUR }, facteur: { id: 'office' } };
  const forme = unionDuNoeud(OP_DEFS.jauge, cat)!.variantes[2].noeud;
  const facteur = champsOfferts(forme, op, [], cat).find((c) => c.key === 'facteur')!;
  const id = champsOfferts(facteur.noeud, op.facteur, [], cat)[0];
  expect(choixDuNoeud(id.noeud, cat)).toEqual([{ valeur: 'office', libelle: 'Un office' }]);
  expect(avecLaValeur(forme, op, ['facteur', 'id'], 'petit-sacrifice', () => undefined, cat).ok).toBe(false);
  expect(variantesAChoisir(OP_DEFS.jauge, undefined, cat)![2].valeur).toEqual(op);
});
