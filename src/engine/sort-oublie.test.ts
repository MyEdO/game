/** `oublierLeSort` à `auHasard` : l'un des Sorts de la cible, tiré à la porte, lui manque jusqu'au terme, grimoire compris.
 *  EDOC 104 l.116 */
import { describe, expect, it } from 'vitest';
import { removeActiveEffects } from './conditions';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { canCastFromGrimoire, casterTalents, talentOuvre } from './grimoire';
import { castInfoIsPrayer } from './canauxDeMagie';
import { opSansObjet } from './ops/sansObjet';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { demandesDeDes } from './faitsDOp';
import { opsAuxFaces } from './opsAuxDes.testkit';
import { sortsAOublier, sortsConnus, sortsDisponibles } from './sortsDuPnj';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Combatant } from './types';

const cat = catalogueDuProcessus();
const CTX = { auteurId: null, idNeuf: idsDeTest, catalogue: cat, now: 1000 };
const JOUR = 24 * 60;
const OP: GameOp = { op: 'oublierLeSort', auHasard: true, durationDays: 3 } as GameOp;
const PRIERE = cat['spells.json'].find((s) => castInfoIsPrayer(s))!.id;
const sorcier = (plus: Partial<Combatant> = {}): Combatant => combattantDeTest({ id: 's', camp: 'ennemis', talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }], ...plus } as never);
const LISIBLES = cat['spells.json'].filter((s) => s.famille === 'arcane' && s.cn != null && !s.ritual && casterTalents(sorcier(), cat).some((ct) => talentOuvre(ct, s, cat))).slice(0, 3).map((s) => s.id);

describe('un Sort tiré au sort, oublié un temps', () => {
  it('tombe au dé de la porte parmi les Sorts, prières exclues ; un seul part sans dé', () => {
    const c = sorcier({ spells: [...LISIBLES, PRIERE] });
    expect(demandesDeDes([OP], c, CTX as never).map((d) => d.spec)).toEqual([{ n: 1, sides: 3 }]);
    opsAuxFaces(c, [OP], CTX, () => 2);
    expect(sortsDisponibles(c, cat)).toEqual([LISIBLES[0], LISIBLES[2], PRIERE]);
    expect([c.spells, c.activeEffects?.map((e) => e.duration)]).toEqual([[...LISIBLES, PRIERE], [{ scale: 'clock', until: 1000 + 3 * JOUR }]]);
    const seul = sorcier({ spells: [LISIBLES[0]] });
    expect(demandesDeDes([OP], seul, CTX as never)).toEqual([]);
    applyOps(seul, [OP], CTX);
    expect(sortsConnus(seul, cat)).toEqual([]);
  });
  it('ne se lit plus au grimoire, et revient à terme', () => {
    const grimoire = { uid: 'g', label: 'Grimoire', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: LISIBLES, qualities: [], enc: 0, equipped: false };
    const c = sorcier({ spells: [LISIBLES[0]], items: [grimoire] as never });
    const sort = cat['spells.json'].find((s) => s.id === LISIBLES[0])!;
    const lisible = () => canCastFromGrimoire({ ...c, spells: [] }, sort, cat);
    expect(lisible()).toBe(true);
    applyOps(c, [OP], CTX);
    expect([sortsDisponibles(c, cat), lisible()]).toEqual([[], false]);
    removeActiveEffects(c, (e) => e.duration.scale === 'clock' && e.duration.until <= 1000 + 3 * JOUR, [], cat);
    expect([sortsDisponibles(c, cat), lisible()]).toEqual([[LISIBLES[0]], true]);
  });
  it('sans Sort, l’op le dit ; un tirage déjà fait ne se retire pas deux fois', () => {
    expect([opSansObjet(sorcier({ spells: [PRIERE] }), OP, CTX as never), opSansObjet(sorcier({ spells: LISIBLES }), OP, CTX as never)]).toEqual([{ op: 'oublierLeSort', auHasard: true }, null]);
    const c = sorcier({ spells: LISIBLES });
    opsAuxFaces(c, [OP], CTX, () => 1);
    expect(sortsAOublier(c, cat)).toEqual(LISIBLES.slice(1));
  });
  it('le tirage ne nomme pas de Sort', () => {
    const lus = [OP, { op: 'oublierLeSort' }, { op: 'oublierLeSort', auHasard: true, spell: { id: LISIBLES[0] } }].map((o) => jugerSousCatalogue(cat, () => gameOpSchema.safeParse(o).success));
    expect(lus).toEqual([true, true, false]);
  });
});
