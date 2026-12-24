/** La quantité par DR (`quantiteParDR`) et ce qui la compose : le nombre d'un récit, les niveaux d'un Talent. LDB 47 l.17 */
import { describe, expect, it } from 'vitest';
import { humanizeOp } from '../noyau/codex/humanize';
import { combattantDeTest } from './combattantDeTest.testkit';
import { quantiteParDR } from './formule';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps, type GameOp } from './ops';
import { effectiveTalents } from './talentsPossedes';

const LANCEUR = combattantDeTest({ id: 'l', characteristics: { 'force-mentale': 40 } });

describe('quantiteParDR', () => {
  it.each([[0, 0], [1, 0], [2, 4], [5, 8]])('%i DR alloués, (Bonus de Force Mentale) par +2 DR : %i', (drDOption, attendu) => {
    expect(quantiteParDR({ every: 2, formule: { bonusOf: 'force-mentale' }, de: 'option' }, { drDOption }, LANCEUR)).toBe(attendu);
  });
  it('sans échelle : 0', () => expect(quantiteParDR(undefined, {}, LANCEUR)).toBe(0));
});

describe('narrative : base, par DR, au plus', () => {
  const RECIT = { op: 'narrative', text: 'Des corbeaux', nombre: 2, perSL: { every: 2, formule: 3, de: 'option' } } as const satisfies GameOp;
  const nombre = (op: GameOp, drDOption: number) => {
    const [entree] = applyOps(LANCEUR, [op], { idNeuf: idsDeTest, caster: LANCEUR, auteurId: 'l', drDOption });
    return 'nombre' in entree ? entree.nombre : undefined;
  };
  it('à +4 DR, 2 + 2 × 3', () => expect(nombre(RECIT, 4)).toBe(8));
  it('le plafond, une Formule, borne le total', () => expect(nombre({ ...RECIT, max: { bonusOf: 'force-mentale' } }, 4)).toBe(4));
  it('sans nombre ni échelle, aucun nombre ; sans base, l’échelle seule', () => {
    expect(nombre({ op: 'narrative', text: 'Rien' }, 4)).toBeUndefined();
    expect(nombre({ op: 'narrative', text: 'Des corbeaux', perSL: RECIT.perSL }, 2)).toBe(3);
  });
  it('se lit au Codex', () => expect(humanizeOp({ ...RECIT, max: 9 })).toBe('Des corbeaux : 2, +3 par 2 DR de Surincantation (au plus 9)'));
});

describe('grantTalent : des niveaux par DR', () => {
  const talent = { id: 'bon-marcheur', spec: 'regions-boisees' };
  const PAR_DR = { op: 'grantTalent', talent, enPlus: { every: 2, formule: 1, de: 'option' } } as const satisfies GameOp;
  const pose = (drDOption: number, possede = 1) => {
    const c = combattantDeTest({ id: 'c', talents: possede ? [{ talentId: talent.id, spec: talent.spec, times: possede }] : [] });
    const entrees = applyOps(c, [{ op: 'grantTalent', talent, enPlus: 1 }, PAR_DR], { idNeuf: idsDeTest, caster: c, auteurId: 'c', drDOption, sourceSpellId: 'traversee-rapide', lancement: 'x', defaultDurationRounds: 3 });
    return [effectiveTalents(c).find((t) => t.talentId === talent.id)?.times, entrees.length];
  };
  it('chaque tranche s’ajoute au niveau de base du même lancer, sans plafond ; sans tranche, rien ne se pose', () => {
    expect([pose(0), pose(1), pose(4), pose(14)]).toEqual([[2, 1], [2, 1], [4, 2], [9, 2]]);
  });
  it('sans le Talent, les niveaux du lancer sont les siens (LDB 47 l.17)', () => {
    expect([pose(0, 0), pose(4, 0)]).toEqual([[1, 1], [3, 2]]);
  });
  it('se lit au Codex', () => expect(humanizeOp(PAR_DR)).toBe('gagne +1 par 2 DR de Surincantation au niveau du Talent Bon marcheur (Régions boisées)'));
});
