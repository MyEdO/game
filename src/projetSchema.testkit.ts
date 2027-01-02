/** Les projets des essais du schéma. */
import { expect } from 'vitest';
import { projetSchema } from './data/schemas/defs-scenes/projet';
import { narratifSchema } from './data/schemas/defs-scenes/narratif';
import { cheminLisible, validateDocument } from './data/schemas/validate';
import { emptyNarratif } from './noyau/monde/campaignNarratif';
import { catalogueDuProcessus } from './data/catalogueDuProcessus';
import { catalogueDuBanc } from './noyau/banc.testkit';

export const CAT = catalogueDuBanc();

export type Jouet = Record<string, unknown>;

export const sceneMinimale = (over: Jouet = {}): Jouet => ({
  type: 'scene',
  id: 'scene-1',
  label: 'Une salle',
  desc: 'Scène minimale de fixture.',
  dimensions: { w: 4, h: 4 },
  // EXIGÉ (#1691) : la matière de chaque partie de relief vient de la scène, le rendu n'en devine
  // aucune — une scène qui n'en porte pas est refusée ici même.
  reliefDefaults: { cliff: { id: 'terre' }, ramp: { id: 'terre' }, deck: { id: 'pierre' }, pilier: { id: 'pilier' } },
  // EXIGÉE (#1715) : la couverture, la pente de référence et la borne de comble des toitures
  // dérivées viennent de la scène — même refus nominatif si elle manque.
  roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: 45, riseMaxStoreys: 1 },
  ...over,
});

/** Projet-JOUET au format COURANT : l'enveloppe exige le `type`, l'identité et la provenance. */
export const projet = (over: Jouet = {}): Jouet => ({
  type: 'projet',
  id: 'projet-jouet',
  label: 'Projet jouet',
  versionContenu: 1,
  maison: 'fixture de test — aucun livre ne publie ce projet-jouet',
  narratif: emptyNarratif(),
  scenes: [sceneMinimale()],
  ...over,
});

/** LIEU + message des fautes, tels que la porte les rend (`validateDocument`) : l'erreur NOMME le
 *  fautif par son lieu, jamais par un préfixe recopié dans son message. */
export const fautes = (valeur: unknown, schema: typeof projetSchema | typeof narratifSchema = projetSchema) => {
  const trouvees = validateDocument(schema, valeur, catalogueDuProcessus());
  expect(trouvees).not.toBeNull();
  return (trouvees ?? []).map((f) => `${cheminLisible(f.lieu)} :: ${f.message}`);
};
