/** EDOC 16 l.421 ; MSRC 19 l.486 ; ZI 14 l.55 ; PDTP 01 l.3 */
import type { Combatant } from '../engine/types';
import { ecrireLesGrimoires } from '../engine/grimoire';
import { heroDeFiche } from '../engine/heroDeFiche';
import type { FabriqueDId } from '../engine/fabriqueDId';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { partDeLaFiche, type FicheDeHerosEcrite, type IdentiteDeLaFiche } from './schemas/grammaire/ficheDeHeros';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './schemas/catalogue/catalogue';

/** Le héros de la fiche de héros `d` sous l'identité `identite` (`heroDeFiche`). */
export function heroDeLaFiche(d: FicheDeHerosEcrite, identite: IdentiteDeLaFiche, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const hero = heroDeFiche({ ...partDeLaFiche(d), ...identite }, idNeuf, cat);
  ecrireLesGrimoires(hero, cat);
  return hero;
}

/** L'identité imprimée du prétiré `d`. */
const identiteDuPretire = (d: EntreeDuDataset<'pregens'>): IdentiteDeLaFiche => ({
  id: idDuPretire(d.id),
  label: d.label,
  xp: d.xp,
  motivation: d.motivation.id,
  details: { age: d.age },
  apparence: { sex: d.sex },
});

/** Le héros du prétiré `d` du catalogue `cat`. */
export const heroDuPretire = (d: EntreeDuDataset<'pregens'>, idNeuf: FabriqueDId, cat: Catalogue): Combatant => heroDeLaFiche(d, identiteDuPretire(d), idNeuf, cat);

/** Le héros du prétiré `id` ; lève si `pregens.json` ne le porte pas. */
export function pretire(idNeuf: FabriqueDId, id: string, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const d = entreeDe('pregens', id, cat);
  if (!d) throw new Error(`Prétiré « ${id} » introuvable (pregens.json).`);
  return heroDuPretire(d, idNeuf, cat);
}

/** Les héros de tous les prétirés, dans l'ordre de `pregens.json`. */
export function pretires(idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return collectionDuCatalogue('pregens', cat).map((d) => heroDuPretire(d, idNeuf, cat));
}

export const GROUPE_VITRINE = ['wanda-weltschmertz', 'harbull-piedvelu', 'malmir-giluviel', 'werner-murrmann'] as const;

/** Les héros de `GROUPE_VITRINE`, dans son ordre. */
export function groupeVitrine(idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return GROUPE_VITRINE.map((id) => pretire(idNeuf, id, cat));
}
