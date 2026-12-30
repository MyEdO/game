/**
 * LES GESTES COMMUNS à toutes les scènes : où va une main qui porte une lanterne, lève une torche ou marche libre, en
 * longueurs du bras de qui la joue. MyEdO/game#7981
 */
import type { Corps } from './corps';
import { angleDegage, angleSurLEpaule, balancier, course, hauteurDuCorps, longueurDuBras, phaseDe, portee, trapu, vuA, type Allure, type Main } from './pose';

/** Un geste : l'avancée et la hauteur de la main, en longueurs de bras depuis l'épaule, l'angle de ce qu'elle tient, et de
 *  combien l'une et l'autre balancent au pas. */
interface Geste { devant: number; bas: number; angle: number; balance: number; roule: number }
const GESTES = {
  /** Une lanterne au bout du bras, le long du corps. */
  lanterne: { devant: 0.4, bas: 0.84, angle: 0, balance: 0.05, roule: 0.09 },
  /** La même, levée pour voir. */
  eclaire: { devant: 0.94, bas: 0.16, angle: 0, balance: 0.03, roule: 0.07 },
  torche: { devant: 0.95, bas: 0.2, angle: 0.72, balance: 0.03, roule: 0.08 },
  /** Une arme en garde. */
  garde: { devant: 0.44, bas: 0.62, angle: 0.24, balance: 0.05, roule: 0.04 },
  /** Une arme brandie, à la charge. */
  brandit: { devant: 0.26, bas: -0.84, angle: 0.2, balance: 0.03, roule: 0.06 },
  /** Une arme levée en arrière, prête à s'abattre au bout de la course. */
  charge: { devant: -0.96, bas: -0.26, angle: -1.6, balance: 0.14, roule: 0.2 },
  /** Une arme au repos, la hampe ou le dos de la lame sur l'épaule. */
  epaule: { devant: 0.44, bas: 0.42, angle: -0.7, balance: 0.03, roule: 0.05 },
  /** Une lame à l'épaule, tenue sous sa garde : elle passe derrière la tête. */
  lame: { devant: 0.66, bas: 0.31, angle: -1, balance: 0.03, roule: 0.04 },
  /** Un bâton planté devant soi. */
  baton: { devant: 0.56, bas: 0.5, angle: 0.05, balance: 0.06, roule: 0.03 },
  /** Une main sur la tête, de qui fuit. */
  couvre: { devant: 0.3, bas: -0.62, angle: 0, balance: 0.05, roule: 0 },
  /** Un objet offert ou montré, paume en l'air. */
  tend: { devant: 0.86, bas: 0.36, angle: 0.5, balance: 0, roule: 0 },
} satisfies Record<string, Geste>;
export type NomDeGeste = keyof typeof GESTES;
/** De combien une main glisse vers le bout de la hampe pour en poser le milieu sur l'épaule : le fer passe derrière. */
const AU_BOUT = 40;
/** L'arme à l'épaule, en prise de posture (`postures.ts`). */
export const A_L_EPAULE = [90 + (Math.atan2(GESTES.epaule.bas, GESTES.epaule.devant) * 180) / Math.PI, Math.hypot(GESTES.epaule.devant, GESTES.epaule.bas), (GESTES.epaule.angle * 180) / Math.PI, AU_BOUT] as const;

/** Ce que fait une main : un geste et ce qu'il tient ; la hampe que tient la droite ; ou rien, elle pend et balance à
 *  l'opposé de la jambe de son côté. */
export type Occupation = readonly [geste: NomDeGeste, tient?: Main['tient']] | 'hampe' | null;
/** De combien les deux mains s'écartent sur une hampe, en longueurs de bras. */
const ECART_SUR_LA_HAMPE = 0.34;

/** Les mains de `corps` à l'`allure`, chacune à son occupation ; aucune pour une bête. Une arme longue garde son pied au-dessus du sol. */
export function porter(corps: Corps, allure: Allure, occupations: readonly [Occupation, Exclude<Occupation, 'hampe'>]): [Main, Main] | undefined {
  if (!corps.bras) return undefined;
  const ampleur = allure.marche?.ampleur ?? 0, p = phaseDe(corps, allure.marche), quart = allure.vue === 'profil' ? 1 : allure.quart ?? 0;
  const main = (i: 0 | 1): Main => {
    const occupation = occupations[i], b = balancier(corps, allure, p, i) * ampleur;
    if (occupation === 'hampe') return surLaHampe(corps, main(1));
    if (!occupation) {
      /** Au pas, le bras balance ; à la course, il plie et pompe, de la hanche au menton. */
      const a = (allure.vue === 'profil' ? 0.06 : i ? 0.1 : -0.1) + 0.5 * b, r = course(corps, allure.marche), va = (lent: number, vif: number) => lent + (vif - lent) * r, long = 0.97 - 0.03 * b;
      return { ou: portee(corps, i, va(long * Math.sin(a), 0.3 + 0.46 * b), va(long * Math.cos(a), 0.46 - 0.26 * b), quart), ...(r > 0.5 && quart === 1 ? { doigts: 'serres' as const } : {}) };
    }
    /** À la course, ce qu'il tient monte et retombe avec ses foulées. */
    const secousse = course(corps, allure.marche) * ampleur * Math.cos(2 * p);
    const [voulu, tient] = occupation, nom = voulu === 'epaule' && tient === 'arme' && (corps.arme?.sousLePoing ?? Infinity) < AU_BOUT / 2 ? 'lame' : voulu, { devant, bas, angle, balance, roule } = GESTES[nom];
    const [x, y] = portee(corps, i, devant + balance * b, bas - 0.02 * Math.abs(b) - 0.05 * secousse, quart), penche = (quart < 1 ? angle : nom === 'epaule' || nom === 'lame' ? angleSurLEpaule(corps, [x, y], nom === 'lame' ? 3 : undefined) : angleDegage(corps, [x, y], angle)) + roule * Math.sin(2 * p + 0.6) * ampleur;
    const appui = tient === 'arme' && corps.arme ? hauteurDuCorps(corps, allure) - corps.arme.sousLePoing * Math.cos(penche) : 0;
    return { ou: [x, Math.min(y, appui)], ...(tient ? { tient } : {}), ...(nom === 'epaule' ? { plusBas: AU_BOUT } : nom === 'lame' && quart === 1 ? { devant: true } : {}), angle: penche };
  };
  return [main(0), main(1)];
}

/** L'allure de `corps` qui va à `marche`, de profil : au pas il se tient droit ; à la course il se jette en avant, ses épaules tournent contre ses
 *  hanches et tout son poids retombe à chaque foulée, d'autant plus qu'il est lourd. */
export function enMarche(corps: Corps, marche: NonNullable<Allure['marche']>, versLaGauche: boolean): Allure {
  const r = course(corps, marche) * marche.ampleur, p = phaseDe(corps, marche), lourd = trapu(vuA(corps, { vue: 'profil' })) ? 1 : corps.robe ? 0.8 : 0.5, foule = Math.cos(2 * p) * lourd;
  return { vue: 'profil', marche, versLaGauche, penche: 0.03 * marche.ampleur + r * (0.44 + 0.11 * lourd + 0.08 * foule), hoche: -r * (0.16 + 0.12 * lourd + 0.1 * foule), torse: 0.7 * balancier(corps, { vue: 'profil' }, p, 1) * marche.ampleur * (0.4 + 0.6 * r), traine: 0.5 * r };
}

/** La main gauche qui rejoint la `droite` de `corps` sur la hampe de ce qu'elle tient. */
export function surLaHampe(corps: Corps, { ou: [x, y], angle = 0 }: Main): Main {
  const d = Math.min(ECART_SUR_LA_HAMPE * longueurDuBras(corps.bras![1]), Math.max(6, (corps.arme?.sousLePoing ?? Infinity) - 3));
  return { ou: [x - d * Math.sin(angle), y + d * Math.cos(angle)], tient: 'hampe', angle };
}
