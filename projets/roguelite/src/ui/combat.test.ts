import { type Coup } from '../../../../src/hote/combat';
import { describe, expect, it } from 'vitest';
import { annonceDuCoupSurUnAllie } from '../../../../hotes/pions/mesuresDesPions';
import { combattreEnAuto, JEU_DU_ROGUELITE, redigerLEntree, type IssueDuCombat } from '../noyau';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { groupeDeTrois as groupe } from '../jeu/groupe.testkit';
import { t } from '../../../../src/i18n';


/** Les coups d'arme d'une figure sur une autre de son camp, lu sur le plateau du pas qui les porte. */
function coupsSurUnAllie(issue: IssueDuCombat): Coup[] {
  return issue.pas.flatMap((p) => {
    const camp = (id: string) => p.plateau.find((q) => q.id === id)?.camp;
    return p.coups.filter((c) => c.genre !== 'spell' && c.de !== c.vers && camp(c.de) === camp(c.vers));
  });
}

describe('l’écran de combat annonce un coup porté sur son propre camp', () => {
  const { composition } = JEU_DU_ROGUELITE;

  it('sous la 4e, un tir dévié dans la mêlée : l’écran de combat annonce la touche et la ligne du noyau, qui en dit la cause (LDB 14 l.114)', () => {
    const issue = combattreEnAuto(groupe(35, '4e'), ['gobelin'], 1, composerLeJeu({ ...composition, coeur: '4e', regles: { ...composition.regles, 'difficultes-extremes': false } }));
    const [coup] = coupsSurUnAllie(issue);
    expect(coup).toMatchObject({ genre: 'distance', touche: true });
    const victime = issue.pas.flatMap((x) => x.plateau).find((q) => q.id === coup.vers)!.nom;
    expect(coup.coup?.incidents, 'la cause du coup est un incident typé').toContainEqual({ genre: 'tirDevieDansLaMelee' });
    expect(annonceDuCoupSurUnAllie(coup)?.ruban).toContain(t('cf.touchePerdueEnMelee', { name: victime }));
  });

  it('deux gobelins qui se battent : l’écran de combat rend le coup tel que le noyau le journalise, sans cause que le noyau ne porte pas', () => {
    const issue = combattreEnAuto(groupe(), ['gobelin', 'gobelin'], 1, composerLeJeu(JEU_DU_ROGUELITE.composition));
    const coups = coupsSurUnAllie(issue);
    expect(coups.length).toBeGreaterThan(0);
    for (const c of coups) expect(annonceDuCoupSurUnAllie(c)).toEqual({ flash: c.touche ? 'Touche un allié !' : null, ruban: redigerLEntree(c.coup!) });
  });
});
