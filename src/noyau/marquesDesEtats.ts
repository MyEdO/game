/**
 * Les marques des États (#3834) : ce que chaque État montre sur son porteur, sa marque en donnée (`etats.json ›
 * marqueCouleur`, `marqueVisuel`, `marqueSon`, `couche`). L’hôte dessine et joue ce qu’il reçoit, sans rien décider. Aucune
 * conséquence de règle.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { VisuelDeMarque } from '../data/schemas/defs/etats';
import { visuelDeLumiereSchema } from '../data/schemas/defs/lightTones';
import { sonDEffet, type SonDEffet } from '../data/schemas/sons/registre';
import { t as tr } from '../i18n';

/**
 * Une marque d'État (`vue.marques`, #3834) montre un État porté au-dessus de son porteur, tant qu'il le porte : son nom
 * à sa teinte, son visuel, son son en boucle et s'il couche son porteur, en donnée (`etats.json › marqueCouleur`,
 * `marqueVisuel`, `marqueSon`, `couche`).
 * @contrat Effets
 */
export interface MarqueDEtat {
  /** l'id de l'État. */
  id: string;
  /** son nom, suivi de sa valeur au-delà d'un (« Hémorragique 3 »). */
  texte: string;
  /** sa teinte `#rrggbb`. */
  couleur: string;
  /** le visuel qui entoure le porteur (`res://effets/<famille>/<visuel>.tscn`) ; `null` : son nom seul. */
  visuel: VisuelDeMarque | null;
  /** la famille de scènes de son visuel : `flammes` pour un visuel de lumière, `marques` pour une marque de figure ;
   *  `null` sans visuel. */
  famille: 'flammes' | 'marques' | null;
  /** le son joué en boucle sur le porteur ; `null` : aucun. */
  son: SonDEffet | null;
  /** son porteur se dessine couché tant qu'il le porte (`etats.json › couche`). */
  couche: boolean;
}

const familleDuVisuel = (visuel: VisuelDeMarque): 'flammes' | 'marques' =>
  visuelDeLumiereSchema.safeParse(visuel).success ? 'flammes' : 'marques';

/** Le texte de l'État d'id `id` porté à la valeur `valeur`. */
export function texteDeLEtat(id: string, valeur: number, cat: Catalogue = catalogueDuProcessus()): string {
  const etat = refLabel('etats', { id }, undefined, cat);
  return valeur > 1 ? tr('fx.etatCumule', { etat, n: valeur }) : etat;
}

/** Les marques des États `etats` (`{ id, valeur }`, ceux d'un combattant projeté), dans leur ordre. */
export function marquesDesEtats(etats: readonly { id: string; valeur: number }[], cat: Catalogue = catalogueDuProcessus()): MarqueDEtat[] {
  return etats.map(({ id, valeur }) => {
    const { marqueCouleur, marqueVisuel, marqueSon, couche } = entreeDe('etats', id, cat)!;
    return {
      id,
      texte: texteDeLEtat(id, valeur, cat),
      couleur: marqueCouleur,
      visuel: marqueVisuel ?? null,
      famille: marqueVisuel ? familleDuVisuel(marqueVisuel) : null,
      son: marqueSon ? sonDEffet(marqueSon.id) : null,
      couche: !!couche,
    };
  });
}
