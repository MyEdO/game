/**
 * Les ids d'un jeu se typent sous la base et SON livre (MyEdO/game#5849) : `JeuOuvert<L>` est la seule porte, ses profils
 * de compagnie ne compilent que sous la base et le livre littéral `L`, et l'hôte reçoit tout jeu sous `JeuOuvert<Livre>`.
 * La preuve est de TYPE (`npm run typecheck`) : chaque `@ts-expect-error` rougit (TS2578) si le refus tombe.
 */
import { describe, expectTypeOf, it } from 'vitest';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { CARRIERE_DE_LA_RECRUE, ESPECE_DE_LA_RECRUE, LIVRE_D_UNE_RECRUE, PLAN_DE_LA_RECRUE } from './catalogue.testkit';
import type { IdDuLivre, Livre, LivreVide } from '../data/schemas/catalogue/composition';
import type { RecrueDuProfil } from '../noyau/profilsDeCompagnie';
import type { JeuOuvert } from './partie';

/** Le livre d'un autre jeu : une autre carrière. */
const AUTRE_LIVRE = { 'careers.json': [{ id: 'carriere-d-un-autre-livre' }] } as const satisfies Livre;
const BUDGET = { px: 0, argent: { gold: 0, silver: 0, brass: 0 } };
/** Le jeu du livre `livre` qui déclare la seule recrue `recrue`. */
const jeuDuLivre = <L extends Livre>(livre: L, recrue: RecrueDuProfil<L>): JeuOuvert<L> => ({
  ...JEU_DE_TEST, composition: { regles: {}, livre }, profilsDeCompagnie: { errants: { effectif: 1, recrues: [recrue], periode: 60, recompense: { bareme: 'seance/bonne' } } },
});

describe('les ids d’un jeu sous la base et son livre', () => {
  it('le livre littéral rend ses ids, le livre vide aucun, le livre large tout id', () => {
    expectTypeOf<IdDuLivre<typeof LIVRE_D_UNE_RECRUE, 'career'>>().toEqualTypeOf<typeof CARRIERE_DE_LA_RECRUE>();
    expectTypeOf<IdDuLivre<LivreVide, 'career'>>().toBeNever();
    expectTypeOf<IdDuLivre<Livre, 'career'>>().toEqualTypeOf<string>();
  });

  it('un profil du livre compile sous son jeu, une coquille ou le livre d’un autre jeu non, et la base seule refuse l’id du livre', () => {
    const recrue = { carriere: CARRIERE_DE_LA_RECRUE, espece: ESPECE_DE_LA_RECRUE, plan: PLAN_DE_LA_RECRUE, budget: BUDGET } as const;
    const jeu: JeuOuvert<typeof LIVRE_D_UNE_RECRUE> = jeuDuLivre(LIVRE_D_UNE_RECRUE, recrue);
    // @ts-expect-error — une coquille n'est ni de la base ni du livre
    jeuDuLivre(LIVRE_D_UNE_RECRUE, { ...recrue, carriere: 'carriere-de-la-recrue-du-livr' });
    // @ts-expect-error — le livre d'un autre jeu n'est pas le livre du jeu
    const autre: JeuOuvert<typeof LIVRE_D_UNE_RECRUE> = { ...jeu, composition: { regles: {}, livre: AUTRE_LIVRE } };
    // @ts-expect-error — un jeu sans livre refuse l'id du livre
    const sansLivre: RecrueDuProfil = recrue;
    const large: RecrueDuProfil<Livre> = recrue;
    // @ts-expect-error — une recrue reçue sous un livre large ne se range pas sous la base seule
    const baseSeule: RecrueDuProfil = large;
    const hote: JeuOuvert<Livre> = jeu;
    // @ts-expect-error — le jeu reçu sous un livre large ne se range pas sous la base seule
    const sousLaBase: JeuOuvert = hote;
    expectTypeOf(autre).toEqualTypeOf<JeuOuvert<typeof LIVRE_D_UNE_RECRUE>>();
    expectTypeOf(sansLivre).toEqualTypeOf<RecrueDuProfil>();
    expectTypeOf(baseSeule).toEqualTypeOf<RecrueDuProfil>();
    expectTypeOf(sousLaBase).toEqualTypeOf<JeuOuvert>();
  });
});
