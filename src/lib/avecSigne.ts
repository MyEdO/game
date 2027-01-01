/**
 * Un nombre signé tel qu'il se lit (« +10 », « −20 », « +0 ») : le signe moins typographique (#2940). SOURCE UNIQUE de
 * l'écriture du signe, en TypeScript comme en `.mjs` (importée par son chemin, extension comprise) ; `ecrire` met en
 * mots la valeur absolue quand elle n'est pas un nombre nu (une somme, un tirage).
 */
export const avecSigne = (n: number, ecrire: (absolu: number) => string = String): string => `${n >= 0 ? '+' : '−'}${ecrire(Math.abs(n))}`;

/** Le DR `sl` d'un Test tel qu'il se lit, « −0 » d'un échec sans DR. LDB 12 l.92-94 */
export const enDR = (sl: number, reussi: boolean): string => (sl === 0 && !reussi ? '−0' : avecSigne(sl));

/** Un score tel qu'il se lit : nu, au signe moins typographique sous zéro. */
export const enScore = (n: number): string => (n < 0 ? avecSigne(n) : String(n));
