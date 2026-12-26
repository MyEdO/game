const NOMBRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf', 'vingt'];
/** Le nombre `n` en toutes lettres jusqu'à vingt, en chiffres au-delà ; `enTete` : à la majuscule. */
export const enLettres = (n: number, enTete = false): string => {
  const mot = NOMBRES[n] ?? String(n);
  return enTete ? mot[0].toUpperCase() + mot.slice(1) : mot;
};
