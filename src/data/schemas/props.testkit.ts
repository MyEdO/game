import { enTexte } from '../../lib/enTexte';
import {
  CAP_IDENTITE_PROP, empreinteDuProp, empriseLocaleM, placesLocalesDuProp, polygonesDePrimitive, PROP_CYLINDER_AXES, PROP_CYLINDER_SIDES,
  type PropData, type PropPoint3, type PropPrimitive,
} from './props.types';

/**
 * Un SOMMET pour la mesure de FERMETURE : trois coordonnées, SANS unité. La fermeture est une
 * propriété TOPOLOGIQUE — elle vaut aussi bien sur la géométrie LOCALE d'une recette (mètres,
 * `PropPoint3`) que sur les faces MONDE qu'un builder en tire (cases dans le plan, mètres en
 * hauteur — `GP`). Ces deux repères ne portent PLUS les mêmes noms de
 * champs depuis #1507, et c'est le verrou : le triplet est l'unique forme qu'ils partagent, et
 * chaque appelant DIT lequel des deux il mesure.
 */
type Sommet3 = readonly [number, number, number];

/** Le sommet LOCAL d'une recette, réduit à son triplet. */
export const sommetLocal = (p: PropPoint3): Sommet3 => [p.xM, p.yM, p.hM];

/** Clé d'un sommet, arrondie au nanomètre — deux sommets calculés par des chemins différents
 *  (coin partagé de deux faces) doivent porter la MÊME clé. `+ 0` normalise le zéro négatif. */
const cléSommet = (s: Sommet3): string =>
  `${Math.round(s[0] * 1e9) / 1e9 + 0},${Math.round(s[1] * 1e9) / 1e9 + 0},${Math.round(s[2] * 1e9) / 1e9 + 0}`;

/**
 * ARÊTES NON APPARIÉES d'un jeu de polygones — le défaut de FERMETURE, nommé. Une COQUILLE CLOSE porte
 * chaque arête par EXACTEMENT deux faces, parcourues en sens OPPOSÉS (a→b sur l'une, b→a sur l'autre) :
 * c'est ce qui rend le volume étanche ET son orientation cohérente. Rend la liste des arêtes fautives
 * (clé `sommet→sommet` et le compte des deux sens), `[]` = coquille close.
 * Prend des POLYGONES de `Sommet3`, pas une primitive : le même contrat se mesure sur la géométrie
 * LOCALE du catalogue (`polygonesDePrimitive`, via `sommetLocal`) comme sur les faces MONDE que le
 * builder en tire — la transformation rigide du cap, de l'échelle et de l'ancre doit le préserver. PURE.
 */
export function aretesNonAppariees(polys: readonly (readonly Sommet3[])[]): { arete: string; sens: number; contreSens: number }[] {
  const compte = new Map<string, number>();
  for (const poly of polys)
    for (let i = 0; i < poly.length; i++) {
      const a = cléSommet(poly[i]);
      const b = cléSommet(poly[(i + 1) % poly.length]);
      const k = `${a}→${b}`;
      compte.set(k, (compte.get(k) ?? 0) + 1);
    }
  const out: { arete: string; sens: number; contreSens: number }[] = [];
  for (const [k, n] of compte) {
    const [a, b] = k.split('→');
    const inverse = compte.get(`${b}→${a}`) ?? 0;
    if (n !== 1 || inverse !== 1) out.push({ arete: k, sens: n, contreSens: inverse });
  }
  return out.sort((x, y) => (x.arete < y.arete ? -1 : x.arete > y.arete ? 1 : 0));
}

/** Anomalies d'UNE primitive : coordonnées finies, dimensions positives, côtés et axe admis, puis,
 *  sur la géométrie, aucun sommet SOUS LE SOL de la case (`hM < 0`) et la FERMETURE en coquille close.
 *  La géométrie n'est mesurée que déjà non ambiguë — des dimensions folles n'ajouteraient qu'un
 *  bruit d'arêtes par-dessus leur propre diagnostic. `mesurable` dit si cette géométrie existe. */
function erreursDePrimitive({ id: propId, profondeurM = 0 }: Pick<PropData, 'id' | 'profondeurM'>, primitive: PropPrimitive): { errors: string[]; mesurable: boolean } {
  const errors: string[] = [];
  const centre = [primitive.center.xM, primitive.center.yM, primitive.center.hM];
  const dimensions = primitive.kind === 'cylinder'
    ? [primitive.radiusM, primitive.longueurM]
    : [primitive.size.xM, primitive.size.yM, primitive.size.hM];
  const fini = [...centre, ...dimensions].every((n) => Number.isFinite(n));
  const positif = dimensions.every((n) => !Number.isFinite(n) || n > 0);
  // Le JSON n'est pas typé à l'EXÉCUTION : les unions `PropCylinderSides` et `PropCylinderAxis` se re-vérifient ici.
  const côtésAdmis = primitive.kind !== 'cylinder' || PROP_CYLINDER_SIDES.includes(primitive.sides);
  const axeAdmis = primitive.kind !== 'cylinder' || PROP_CYLINDER_AXES.includes(primitive.axis);
  if (!fini) errors.push(`${propId}: coordonnée non finie`);
  if (!positif) errors.push(`${propId}: dimension non positive`);
  if (!côtésAdmis) errors.push(`${propId}: cylindre à ${(primitive as { sides: number }).sides} côtés (admis : ${PROP_CYLINDER_SIDES.join(' ou ')})`);
  if (!axeAdmis) errors.push(`${propId}: cylindre d’axe « ${enTexte((primitive as { axis: unknown }).axis)} » (admis : ${PROP_CYLINDER_AXES.join(', ')})`);
  if (!(fini && positif && côtésAdmis && axeAdmis)) return { errors, mesurable: false };
  const { bas } = empriseLocaleM(primitive);
  if (bas < -profondeurM - 1e-9)
    errors.push(`${propId}: primitive ${primitive.kind} « ${primitive.material} » — descend à ${bas} m, ${profondeurM ? 'plus bas que la profondeur dite' : 'sous le sol de sa case'}`);
  for (const { arete, sens, contreSens } of aretesNonAppariees(polygonesDePrimitive(primitive).map((poly) => poly.map(sommetLocal))))
    errors.push(`${propId}: primitive ${primitive.kind} « ${primitive.material} » — arête non appariée ${arete} (${sens} dans le sens, ${contreSens} à contre-sens)`);
  return { errors, mesurable: true };
}

/**
 * Invariants de CATALOGUE que le schéma seul ne peut pas voir (cohérence géométrique, FERMETURE de
 * chaque primitive en coquille close, côtés admis d'un cylindre, unicité des places). Renvoie la liste
 * des anomalies en français, `[]` = catalogue intègre. Ce validateur juge la GÉOMÉTRIE ; la RÉFÉRENCE
 * au matériau, elle, est tenue AU PARSE par le schéma, contre la sous-liste `prop` de `materials.json`
 * (`idDe('material', 'prop')`, `schemas/defs/scene/props.ts`).
 *
 * `mpt` — l'ÉCHELLE à laquelle le catalogue est jugé. L'abord d'une place se mesure contre l'empreinte
 * EFFECTIVE (`empreinteDuProp`), qui dépend de l'échelle depuis #1509 : un catalogue intègre à 2 m/case
 * ne l'est pas forcément à 1. Un catalogue n'a pas de scène, donc l'échelle lui est DONNÉE, jamais
 * devinée — et l'anomalie la NOMME, pour qu'un verdict ne se lise jamais hors de son échelle.
 */
export function validatePropCatalog(entries: readonly PropData[], mpt: number): string[] {
  const errors: string[] = [];
  for (const prop of entries) {
    const slots = new Set<string>();
    /** Abord RÉSOLU → case de SIÈGE qui l'a posé le premier (cf. la règle d'ambiguïté plus bas). */
    const approaches = new Map<string, string>();
    // Le JSON n'est pas typé à l'EXÉCUTION (même raison que les côtés de cylindre ci-dessus) : le REPÈRE
    // déclaré par la recette doit être celui que `rotatePropLocal` implémente, sans quoi la géométrie
    // sort d'un demi-tour sans que rien ne le dise.
    if (prop.volume.capIdentite !== CAP_IDENTITE_PROP)
      errors.push(`${prop.id}: recette au repère « ${prop.volume.capIdentite} » (seul ${CAP_IDENTITE_PROP} est implémenté)`);
    // COUVERT D'UN DÉCOR OPAQUE — un décor qui coupe la Ligne de Vue est une masse de la grille
    // (`noyau/monde/opacite.ts:grilleDesMasses`), que `regardSurLaGrille` rend « bloqué » ou « totale » au contact sans lire
    // la classe de `cover` : toute autre classe déclarée sous `opaque` est une règle que le
    // moteur n'applique jamais. Le catalogue ne peut donc pas la porter.
    if (prop.opaque && prop.cover !== 'totale')
      errors.push(`${prop.id}: opaque avec cover ${prop.cover ? `« ${prop.cover} »` : 'absent'} — un décor opaque ne rend que « totale » (lineOfSight)`);
    const formes = prop.volume.primitives.map((primitive) => erreursDePrimitive(prop, primitive));
    for (const forme of formes) errors.push(...forme.errors);
    // FOYER D'UNE SOURCE VOLUMIQUE (#1680 ligne 5) — les trois anomalies sont les trois façons dont
    // `emet` et `light` peuvent se contredire, et aucune n'est rattrapable au rendu : une lumière dont
    // le foyer n'est pas DÉCLARÉ se devinerait, et deviner l'ancre d'une lampe est ce que ce lot supprime.
    const emettrices = prop.volume.primitives.filter((p) => p.emet);
    if (emettrices.length > 1)
      errors.push(`${prop.id}: ${emettrices.length} primitives « emet » — une source ponctuelle n’a qu’UN foyer`);
    if (emettrices.length && !prop.light)
      errors.push(`${prop.id}: primitive « emet » sans \`light\` — un foyer sans source n’éclaire rien`);
    if (prop.light && !emettrices.length)
      errors.push(`${prop.id}: \`light\` sur une recette volumique sans primitive « emet » — le foyer d’un volume se DÉCLARE, il ne se devine pas`);
    for (const slot of prop.seatSlots ?? []) {
      if (!slot.id.trim()) errors.push(`${prop.id}: slot sans id`);
      else if (slots.has(slot.id)) errors.push(`${prop.id}: slot dupliqué « ${slot.id} »`);
      slots.add(slot.id);
    }
    // ABORD au CAP D'IDENTITÉ : c'est le seul cap auquel `approach` (écrit par l'auteur) et l'empreinte
    // sont dans le même repère. Aux autres caps, les deux tournent ENSEMBLE — la mesure est la même.
    // La case d'abord est celle que le RUNTIME posera (`placesLocalesDuProp`, la règle unique) : une
    // formule propre au validateur jugerait dans un repère que la scène n'emploie pas.
    // L'empreinte se MESURE sur la géométrie : une primitive sans géométrie (axe inconnu, cote non
    // finie) n'en a pas, et son diagnostic est déjà rendu.
    if (formes.some((forme) => !forme.mesurable)) continue;
    const { w, h } = empreinteDuProp(prop, { facing: CAP_IDENTITE_PROP }, mpt);
    for (const { slot, siege, abord } of placesLocalesDuProp(prop, { facing: CAP_IDENTITE_PROP }, mpt)) {
      const key = `${abord.x},${abord.y}`;
      const siegeKey = `${siege.x},${siege.y}`;
      // AMBIGUÏTÉ D'ABORD — une case d'abord qui dessert DEUX SIÈGES DISTINCTS ne dit plus où l'on
      // s'assoit : c'est l'anomalie. Deux places qui S'EFFONDRENT dans la MÊME case de siège n'en sont
      // pas une : à une échelle grossière (la barge du sel et le Loup & Saumure sont à 10 m/case), tout
      // meuble à N places tient sur une case, et ses places n'y sont plus distinguables SPATIALEMENT.
      // Elles restent occupables une à une — `noyau/monde/seating.ts` (`placesResolues`, 2ᵉ passe) réserve les
      // abords sur la SCÈNE et replie la seconde sur une voisine atteignable du siège.
      const parLeMemeAbord = approaches.get(key);
      if (parLeMemeAbord !== undefined && parLeMemeAbord !== siegeKey)
        errors.push(`${prop.id}: abord AMBIGU (${key}) — il dessert deux sièges distincts, (${parLeMemeAbord}) et (${siegeKey})`);
      else approaches.set(key, siegeKey);
      const dansEmpreinte = abord.x >= 0 && abord.x < w && abord.y >= 0 && abord.y < h;
      if (prop.solid && dansEmpreinte) errors.push(`${prop.id}: approche « ${slot.id} » (${slot.approach.x},${slot.approach.y}) tombe sur la case (${key}) de l’empreinte ${w}×${h} à ${mpt} m/case`);
    }
  }
  return errors;
}
