/**
 * La compagnie levée sans richesse de départ (MyEdO/game#5236) : créée avec `sansRichesseDeDepart`, elle ne doit plus
 * la richesse que le jeu déclare (`richesseDeDepartDeCompagnie`), son premier recruté ne la reçoit pas ; une compagnie
 * levée sans l'option la verse toujours. MyEdO/game#5202 ; MyEdO/game#5201 § 7
 */
import { describe, expect, it } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { creerPartie } from './partie';
import { engage } from './creation/engagement.testkit';
import { intentionDeCreationDeCompagnie } from './creation/engagement';
import { placeDuHeros } from './compagnies';
import { bourseOf } from '../engine/bourse';
import { faitsDe } from '../engine/faits';
import { toBrass, type Money } from '../engine/money';
import { t } from '../i18n';

const RICHESSE: Money = { gold: 3, silver: 7, brass: 5 };

/** Une partie qui déclare `RICHESSE`, où l'intention de créer la compagnie « Candidats » aux options `o` est envoyée,
 *  puis `c` y est recruté. Rend sa bourse en sous, les héros crédités de la richesse et la compagnie créée. */
function leveeAvec(o?: Parameters<typeof intentionDeCreationDeCompagnie>[1]) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4, tientUneReserve: true, richesseDeDepartDeCompagnie: RICHESSE } });
  const p = creerPartie(banc.getState(), ENTREES_DU_BANC);
  try {
    expect(p.envoyer(intentionDeCreationDeCompagnie('Candidats', o))).toMatchObject({ issue: 'appliquee' });
    const candidats = p.etat().compagnies[p.etat().compagnies.length - 1]!;
    expect(p.envoyer({ type: 'recruterLeHeros', args: [engage('c'), candidats.id] })).toMatchObject({ issue: 'appliquee' });
    const s = p.etat();
    return {
      bourse: toBrass(bourseOf(placeDuHeros(s, 'c')!.heros)),
      credites: faitsDe(s.journal).filter((f) => f.genre === 'argent' && f.valeur === toBrass(RICHESSE)).map((f) => f.cible),
      compagnie: candidats,
      argent: s.journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.cible === 'c' ? [{ valeur: e.fait.valeur, source: e.source }] : [])),
    };
  } finally {
    p.fermer();
  }
}

describe('la compagnie levée sans richesse de départ', () => {
  it('ne la doit plus dès sa création : son premier recruté ne la reçoit pas, aux mêmes dés qu’une compagnie qui la verse', () => {
    const sans = leveeAvec({ sansRichesseDeDepart: true });
    const avec = leveeAvec();
    expect(sans.compagnie.richesseVersee).toBe(true);
    expect(avec.compagnie.richesseVersee).toBeUndefined();
    expect(sans.credites).toEqual([]);
    expect(avec.credites).toEqual(['c']);
    expect(avec.bourse - sans.bourse).toBe(toBrass(RICHESSE));
  });
});

describe('la richesse de départ du recruté', () => {
  it('personnelle puis de compagnie : EXACTEMENT deux faits d’argent, chacun à la source de la richesse de départ', () => {
    const { bourse, argent } = leveeAvec();
    const source = { libelle: t('pf.richesseDeDepart') };
    expect(argent).toEqual([{ valeur: bourse - toBrass(RICHESSE), source }, { valeur: toBrass(RICHESSE), source }]);
  });
});
