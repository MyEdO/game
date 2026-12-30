/**
 * LA CARACTÉRISTIQUE INEXISTANTE — celle que le profil d'origine d'un porteur note « – ». Elle vaut 0, et ni passif, ni
 * effet, ni parcours, ni Augmentation ne la fait exister : seul le peut ce que le livre dit la donner
 * (`caracteristiqueInexistante`). Seule couture de ce fait. LDB 77 l.109 ;
 * LDB 85 l.142 ; CRB 115 l.70 ; MyEdO/game#5912
 */
import { CHAR_KEYS, type Characteristics, type CharKey, type Combatant } from './types';
import { cleDeProgression, especeDuModele } from './modeleDeProgression';
import { profilDuPorteur } from './statblock';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Ce qui désigne le profil d'origine d'un porteur. */
export type PorteurDeProfil = Partial<Pick<Combatant, 'species' | 'progression' | 'creatureId' | 'porteurDeFiche'>>;

/** Le profil d'origine de `c` note-t-il « – » à `char` : celui de sa fiche, de sa créature, sinon de son espèce sous son
 *  modèle ? Un profil du Bestiaire qui tait une Caractéristique ne l'a pas ; un statbloc qui la tait prend celle d'un
 *  humain ordinaire. */
export function sansCaracteristique(c: PorteurDeProfil, char: CharKey, cat: Catalogue): boolean {
  if (c.porteurDeFiche?.statblock) return c.porteurDeFiche.statblock.char[char] === null;
  const profil = profilDuPorteur(c.porteurDeFiche, cat) ?? entreeDe('creatures', c.creatureId, cat);
  if (profil) return typeof profil.char[char] !== 'number';
  return !!c.species && especeDuModele(cleDeProgression(c), c.species, cat)?.baseChar[char] === null;
}

/** `c` n'a-t-il pas la Caractéristique `char` : son profil d'origine la note « – » (`sansCaracteristique`) et rien ne la lui
 *  a donnée depuis, un gabarit (EERC 027 l.17), une copie (LDB 48 l.353), une variante (ZI 02 l.140-142) ou le bonus
 *  tiré d'un Trait appris (LDB 85 l.106) ? */
export const caracteristiqueInexistante = (c: PorteurDeProfil & { characteristics: Characteristics } & Partial<Pick<Combatant, 'liveTraits'>>, char: CharKey, cat: Catalogue): boolean =>
  c.characteristics[char] === 0 && sansCaracteristique(c, char, cat)
  && !c.liveTraits?.some((t) => typeof t.value === 'number' && entreeDe('traits', t.id, cat)?.bonusDeCaracteristiqueAppris?.[char] !== undefined);

/** `profil` à 0 sur chaque Caractéristique que l'individu n'a pas : celles que le tirage de sa naissance en Personnage laisse
 *  à 0 (`charsRolled`), sinon celles que son profil d'origine `origine` n'a pas (`sansCaracteristique`) et que ni
 *  gabarit ni variante ne lui donnent (`fixees`). LDB 77 l.109 ; EERC 027 l.17 ; ZI 02 l.140-142 ; ADE3 68 l.14-31 ; MyEdO/game#5912 */
export const sansLesInexistantes = <P extends Partial<Record<CharKey, number>>>(profil: P, origine: PorteurDeProfil, { fixees, charsRolled }: { fixees?: Partial<Record<CharKey, number>>; charsRolled?: Characteristics }, cat: Catalogue): P => {
  const out = { ...profil };
  for (const k of CHAR_KEYS) if (out[k] && (charsRolled ? !charsRolled[k] : fixees?.[k] === undefined && sansCaracteristique(origine, k, cat))) out[k] = 0;
  return out;
};
