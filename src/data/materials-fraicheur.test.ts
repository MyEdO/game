import { matieresDe } from './collections';
import { describe, it, expect, afterEach } from 'vitest';
import { materials } from './index';
import { setDataset, resetData } from './overrides';
import type { MaterialEntry } from './schemas/materials.types';
import type { EntreeVivante } from './schemas/datasets';
import { editees } from './materials.testkit';
import { validateScene } from '../noyau/validateScene';
import { type Scene } from '../noyau/monde/scene';
import { emptyScene } from '../noyau/monde/sceneNeuve';

/**
 * FRAÎCHEUR DES MATIÈRES (#1686 lot 3a-1) — le document des matières se mute EN PLACE
 * (`overrides.setDataset`, seam de l'éditeur du Codex et des surcharges de campagne). Toute vue de ce
 * document — les vues par domaine, la porte par id, le sous-filtre des couvertures ici, les façades de
 * rendu — doit donc voir la valeur NEUVE au coup d'après,
 * sans rechargement de page.
 *
 * Ce que la garde interdit, nommément : re-figer une vue au niveau MODULE (`const MAP = …`,
 * `const propMaterials = matieresDe('prop')`). Une telle vue rend VERT tout test qui lit la donnée
 * committée, et FAUX tout ce que l'éditeur affiche après une retouche.
 *
 * L'édition est jouée par `setDataset('materials', …)` — le dataset est une clé d'`ARRAYS`
 * (`data/overrides.ts`) : c'est ce qui rend le splice en place possible. Aucune route d'ÉDITION
 * (`exposition.edit`) n'est encore déclarée au def : le dataset ne se SAUVEGARDE pas, mais il se mute,
 * et c'est la mutation que les vues doivent suivre.
 */

const COULEUR_NEUVE = '#0f0f0f';
const PENTE_NEUVE = '#0e0e0e';
const FACE_NEUVE = '#0d0d0d';

afterEach(() => resetData());

describe('matières — toute vue du document est VIVANTE (aucun index figé à l’import)', () => {
  it('les trois domaines, les trois façades de rendu et `findPropMaterialById` voient la valeur ÉDITÉE', () => {
    const prop = matieresDe('prop')[0];
    const roof = matieresDe('roof').find((m) => m.N !== undefined)!;
    const relief = matieresDe('relief')[0];
    expect(prop.couleur, 'la sonde partirait d’une valeur déjà égale à la valeur neuve').not.toBe(COULEUR_NEUVE);
    expect(roof.N).not.toBe(PENTE_NEUVE);
    expect(relief.face).not.toBe(FACE_NEUVE);

    setDataset('materials', editees((e) => {
      if (e.id === prop.id && e.domain === 'prop') return { ...e, couleur: COULEUR_NEUVE };
      if (e.id === roof.id && e.domain === 'roof') return { ...e, N: PENTE_NEUVE };
      if (e.id === relief.id && e.domain === 'relief') return { ...e, face: FACE_NEUVE };
      return e;
    }));

    // Vues par domaine (`matieresDe`) …
    expect(matieresDe('prop').find((m) => m.id === prop.id)!.couleur).toBe(COULEUR_NEUVE);
    expect(matieresDe('roof').find((m) => m.id === roof.id)!.N).toBe(PENTE_NEUVE);
    expect(matieresDe('relief').find((m) => m.id === relief.id)!.face).toBe(FACE_NEUVE);
    // … et la porte par id de la façade `src/data`.
    expect(matieresDe('prop').find((m) => m.id === prop.id)!.couleur).toBe(COULEUR_NEUVE);
  });

  it('une matière AJOUTÉE au document est résolvable sans rechargement', () => {
    const neuve: EntreeVivante<MaterialEntry> = {
      id: 'matiere-neuve-du-banc', type: 'materials', label: 'Matière neuve du banc',
      domain: 'prop', couleur: COULEUR_NEUVE, roughness: 0.5, metalness: 0,
    };
    expect(matieresDe('prop').find((m) => m.id === neuve.id)).toBeUndefined();
    setDataset('materials', [...materials.map((e) => structuredClone(e)), neuve]);
    expect(matieresDe('prop').find((m) => m.id === neuve.id)!.label).toBe(neuve.label);
  });

  it('le sous-filtre des COUVERTURES suit la donnée — et le validateur de scène avec lui', () => {
    const plan = matieresDe('roof').find((m) => !m.couverture)!;
    expect(matieresDe('roof').filter((m) => m.couverture).map((m) => m.id)).not.toContain(plan.id);
    // La scène minimale qui pose UNE masse de toit sur la matière non couvrante : refusée, nommément.
    const scene = (materiau: string): Scene => ({
      ...emptyScene('scene-test'),
      id: 'toiture', label: 'Toiture',
      architecture: [{
        id: 'corps', storeys: [], facades: [],
        masses: [{ id: 'toit', z: 0, footprint: [{ x: 0, y: 0, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'gable', pitchDeg: 40, material: { id: materiau }, ridge: 'x' }],
      }],
    });
    const erreursDeCouverture = (materiau: string) =>
      validateScene([scene(materiau)]).filter((w) => w.refId === 'toit' && w.message.includes('couverture'));
    expect(erreursDeCouverture(plan.id)).toHaveLength(1);

    // La donnée DÉCLARE `plan` couvrant : le sous-filtre et le validateur le suivent, au coup d'après.
    setDataset('materials', editees((e) => (e.id === plan.id && e.domain === 'roof' ? { ...e, couverture: true, vueDeDessus: undefined } : e)));
    expect(matieresDe('roof').filter((m) => m.couverture).map((m) => m.id)).toContain(plan.id);
    expect(erreursDeCouverture(plan.id)).toEqual([]);
  });
});
