/**
 * L'ENTENTE DE DEUX FACTIONS (MyEdO/game#7194), en fonctions pures : ce que l'une pense de l'autre, un score sur la jauge de porteur `relation`
 * (`jauges.json`), dont chaque palier dit une attitude. Un constat se note quand il a lieu et se compte à la semaine, sous la règle optionnelle
 * `diplomatie`. LDB 54 l.84-86 ; DSLF 100 l.9-11
 */
import { attitudeSchema, type Attitude } from '../data/schemas/grammaire/faction';
import type { ConstatDeRelation } from '../data/schemas/grammaire/jauge';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { DiceSpec } from './dice';
import { compterAuxEcheances, dejaCompte, facteurDeLaJauge, jaugeDuCatalogue, noterLeFacteur, palierDeLaJauge, type EtatDeJauge, type Jauge } from './jauges';

const jaugeDEntente = (cat: Catalogue): Jauge => jaugeDuCatalogue('entente', cat);

/** Le rang de l'attitude `a`, de la meilleure à la pire. */
export const gravite = (a: Attitude): number => attitudeSchema.options.indexOf(a);

/** L'attitude que dit une entente au score `score`. */
export const attitudeDuScore = (score: number, cat: Catalogue): Attitude =>
  garanti(palierDeLaJauge(jaugeDEntente(cat), score)?.attitude, String(score), 'attitude d’une entente');

/** Le score qui dit l'attitude `a` : le milieu de son palier. */
export function scoreDeLAttitude(a: Attitude, cat: Catalogue): number {
  const { min, max } = garanti(jaugeDEntente(cat).paliers?.find((p) => p.attitude === a), a, 'palier d’une attitude');
  return Math.floor((min! + max!) / 2);
}

/** Le plus bas score qui dit encore l'attitude `a`. */
export const pireEntente = (a: Attitude, cat: Catalogue): number =>
  garanti(jaugeDEntente(cat).paliers?.find((p) => p.attitude === a), a, 'palier d’une attitude').min!;

/** L'entente posée d'un coup sur l'attitude `a`, à `now`. */
export const ententePosee = (a: Attitude, now: number, cat: Catalogue): EtatDeJauge => ({ score: scoreDeLAttitude(a, cat), depuis: now });

/** Les facteurs (ids) que suscite le constat `fait`. */
const suscites = (jauge: Jauge, fait: ConstatDeRelation): string[] => (jauge.circonstances ?? []).filter((c) => c.fait === fait).map((c) => c.facteur.id);

/** Le constat `fait` est-il noté à l'entente `etat`, en attente du compte de la semaine. */
export const estNote = (etat: EtatDeJauge | undefined, fait: ConstatDeRelation, cat: Catalogue): boolean => {
  const jauge = jaugeDEntente(cat);
  return etat !== undefined && suscites(jauge, fait).some((id) => dejaCompte(etat, jauge, id));
};

/** L'entente `etat`, le constat `fait` noté. CRB 028 l.158 */
export function ententeNotee(etat: EtatDeJauge, fait: ConstatDeRelation, cat: Catalogue): EtatDeJauge {
  const jauge = jaugeDEntente(cat);
  return suscites(jauge, fait).reduce((e, id) => noterLeFacteur(e, jauge, facteurDeLaJauge(jauge, id)), etat);
}

/** L'entente `avant` comptée à chaque semaine échue à `now`, aux dés que rend `lancer` : une semaine que rien ne ravive ou n'entretient la ramène vers `naturel`, sans le passer ;
 *  les actes ne la font pas descendre sous `plancher`, si elle n'y est déjà. */
export function ententeComptee(avant: EtatDeJauge, { naturel, plancher }: { readonly naturel: number; readonly plancher: number }, now: number, lancer: (de: DiceSpec) => number, cat: Catalogue): EtatDeJauge {
  const jauge = jaugeDEntente(cat);
  const oubli = ({ score, notes }: EtatDeJauge): ConstatDeRelation | undefined =>
    (notes?.length || score === naturel ? undefined : score < naturel ? 'rancuneOubliee' : 'amitieRefroidie');
  return compterAuxEcheances(jauge, avant, now, (e) => {
    const fait = oubli(e);
    return fait ? suscites(jauge, fait) : [];
  }, lancer, cat, (score, e) => (!oubli(e) ? Math.max(score, Math.min(e.score, plancher)) : e.score < naturel ? Math.min(score, naturel) : Math.max(score, naturel))).etat;
}
