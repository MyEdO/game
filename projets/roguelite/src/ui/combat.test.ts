import { beforeAll, describe, expect, it } from 'vitest';
import { annonceDuCoupSurUnAllie } from '../../../../hotes/pions/ecranDeCombat';
import { combattreEnAuto, poserLesReglesDuRoguelite, redigerLEntree, type Coup, type IssueDuCombat } from '../noyau';
import { groupeDeTrois as groupe } from '../jeu/groupe.testkit';
import { t } from '../../../../src/i18n';

beforeAll(() => poserLesReglesDuRoguelite());


/** Les coups d'arme d'une figure sur une autre de son camp, lu sur le plateau du pas qui les porte. */
function coupsSurUnAllie(issue: IssueDuCombat): Coup[] {
  return issue.pas.flatMap((p) => {
    const camp = (id: string) => p.plateau.find((q) => q.id === id)?.camp;
    return p.coups.filter((c) => c.genre !== 'spell' && c.de !== c.vers && camp(c.de) === camp(c.vers));
  });
}

describe('l’écran de combat annonce un coup porté sur son propre camp', () => {
  it('un tir dévié dans la mêlée : l’écran de combat annonce la touche et la ligne du noyau, qui en dit la cause (LDB 14 l.116)', () => {
    const issue = combattreEnAuto(groupe(), ['gobelin'], 5);
    const [coup] = coupsSurUnAllie(issue);
    expect(coup).toMatchObject({ genre: 'distance', touche: true });
    const victime = issue.pas.flatMap((x) => x.plateau).find((q) => q.id === coup.vers)!.nom;
    expect(coup.coup?.incidents, 'la cause du coup est un incident typé').toContainEqual({ id: 'tirDevieDansLaMelee' });
    expect(annonceDuCoupSurUnAllie(coup, true)?.ruban).toContain(t('cf.touchePerdueEnMelee', { name: victime }));
  });

  it('deux gobelins qui se battent : l’écran de combat rend le coup tel que le noyau le journalise, sans cause que le noyau ne porte pas', () => {
    const issue = combattreEnAuto(groupe(), ['gobelin', 'gobelin'], 1);
    const coups = coupsSurUnAllie(issue);
    expect(coups.length).toBeGreaterThan(0);
    for (const c of coups) expect(annonceDuCoupSurUnAllie(c, true)).toEqual({ flash: c.touche ? 'Touche un allié !' : null, ruban: redigerLEntree(c.coup!) });
  });
});
