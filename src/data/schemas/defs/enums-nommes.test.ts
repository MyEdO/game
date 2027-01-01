/**
 * #1694 train B1 — CONTRAT POSITIF des enums de def NOMMÉS : chaque vocabulaire migré rend, depuis son
 * NŒUD, la totalité de ses options ET le libellé FR attendu pour chacune. La table du nœud est la SEULE
 * (`grammaire/records-de-libelles.test.ts` refuse tout Record UI qui la doublerait), et le site
 * d'affichage ne fait que la lire (`libelleDeValeur`).
 *
 * L'ordre compte : les options SONT les clés de la table, donc l'ordre du `select` de l'atelier et
 * celui des sous-titres du Codex se lisent ici.
 */
import { describe, it, expect } from 'vitest';
import { valeursDe, libelleDeValeur } from '../grammaire/meta';
import { equipeSchema } from '../grammaire/valeurs/enums';
import {
  outcomeOnSchema,
  battleCondSchema,
  battleOutcomeTargetSchema,
  battleOutcomeScaleSchema,
} from '../grammaire/issuesDActivite';
import { sceneKindSchema } from './regles/activities';
import { phenomenonKindSchema, phenomenonTestSchema, saturationTierSchema } from './magie/arcane-phenomena';
import { drivingMishapOutcomeSchema } from './voyage/driving-mishap';
import { drunkennessOutcomeSchema } from '../grammaire/valeurs/enums';
import { progressionModeSchema } from './mer/naval-progression';
import { missileBypassSchema } from './magie/domains';
import { waterAppliesToSchema, waterTableSchema } from './voyage/water-exposure';
import { rigSchema } from './voyage/vehicles';
import { coteDeCoqueSchema } from '../grammaire/localisation';
import { posteSideSchema } from '../grammaire/valeurs/plan';
import { attackKindSchema } from '../grammaire/valeurs/enums';
import { trappingCategorieSchema } from '../grammaire/valeurs/recolte';
import { critTableSchema } from '../grammaire/valeurs/plages';
import { favorLevelSchema } from '../grammaire/valeurs/recolte';
import { roofProfileSchema } from '../defs-scenes/architecture';
import { entityKindSchema } from '../grammaire/entiteDeScene';
import { windDirectionSchema } from '../defs-scenes/worldmap';

/** Un vocabulaire migré : son nœud, et la table FR ATTENDUE — dans l'ordre de ses options. */
const MIGRES: readonly [string, unknown, Record<string, string>][] = [
  ['activities.issues[].on', outcomeOnSchema, { reussite: 'Succès', critique: 'Réussite critique', echec: 'Échec', maladresse: 'Maladresse' }],
  ['activities.issues[].when', battleCondSchema, {
    generalDown: 'Général ennemi tombé', intervention: 'Un autre PJ a frappé',
    noIntervention: 'Aucune intervention', combatWon: 'Combat gagné', combatLost: 'Combat perdu',
  }],
  ['activities.issues[].battle[].target', battleOutcomeTargetSchema, {
    might: 'Puissance courante', startMight: 'Puissance de départ',
    allyTestMod: 'Mod. Tests alliés (permanent)', firstRoundBonus: 'Bonus au 1er Round',
    planningBonus: 'Bonus au prochain Test de Planification',
  }],
  ['activities.issues[].battle[].echelle', battleOutcomeScaleSchema, {
    fixed: 'Plat', perDR: '× DR', perHit: '× touches', perKill: '× ennemis tués',
  }],
  ['activities.issues[].battle[].side', equipeSchema, { allie: 'Allié', ennemi: 'Ennemi' }],
  ['activities.sceneKind', sceneKindSchema, {
    test: 'Test', combat: 'Combat', threat: 'Menace', hold: 'Tenue', rally: 'Rassemblement',
  }],
  ['arcane-phenomena.phenomena[].kind', phenomenonKindSchema, {
    'ligne-de-force': 'Ligne de force', 'pierre-gardienne': 'Pierre gardienne', vortex: 'Vortex',
    nexus: 'Jonction tellurique', 'appui-arcanique': 'Appui arcanique', tempete: 'Tempête de magie',
    corruption: 'Corruption', site: 'Site',
  }],
  ['arcane-phenomena.testMods[].tests[]', phenomenonTestSchema, {
    incantation: 'Incantation', focalisation: 'Focalisation', dissipation: 'Dissipation', 'langue-magick': 'Langue (Magick)',
  }],
  ['arcane-phenomena.windSaturationEffects[].effects[].tier', saturationTierSchema, {
    premier: 'Premier signe', courant: 'Signe courant', extreme: 'Signe extrême',
  }],
  ['driving-mishap.outcome', drivingMishapOutcomeSchema, {
    harness: 'Harnais cassé', jolt: 'Cahots de la route', wheel: 'Roue brisée', crash: 'Essieu cassé (Accidenté)',
  }],
  ['drunkenness.outcome', drunkennessOutcomeSchema, {
    bravoure: 'Bravoure du Marienburgher', ami: 'Meilleur ami', staggering: 'La pièce tourne',
    belligerent: 'Tous, un par un', blackout: 'Trou noir (gueule de bois)',
  }],
  ['naval-progression.mode', progressionModeSchema, {
    plus2: 'Progression maximale (M+2)', plus1: 'Bonne progression (M+1)', normal: 'Progression normale (M)',
    minus1: 'Progression lente (M−1)', half: 'Lutte pour avancer (M÷2)',
  }],
  ['domains.missile.bypass', missileBypassSchema, { metal: 'PA métalliques', nonMagic: 'PA non magiques' }],
  ['water-exposure.modifiers[].table', waterTableSchema, {
    'source-d-eau': 'Source d’eau', 'blessures-et-etats': 'Blessures et États',
  }],
  ['water-exposure.modifiers[].appliesTo[]', waterAppliesToSchema, {
    ingestion: 'Ingestion', immersion: 'Immersion',
  }],
  ['rigDuNavire (gréement dérivé)', rigSchema, { avirons: 'Avirons', voile: 'Voile', mixte: 'Mixte (voile et avirons)' }],
  ['tables-de-coque.tirage (côté de l’attaque)', coteDeCoqueSchema, { avant: 'Avant', cote: 'Côté', arriere: 'Arrière' }],
  ['posteSideSchema (bord du poste, fiche de navire)', posteSideSchema, {
    proue: 'Proue', tribord: 'Tribord', poupe: 'Poupe', babord: 'Bâbord',
  }],
  ['maneuvers.kind', attackKindSchema, {
    arme: 'Arme / griffes', morsure: 'Morsure', caudale: 'Attaque caudale', cornes: 'Cornes',
    souffle: 'Souffle', vomi: 'Vomissement', tentacules: 'Tentacules', etreinte: 'Étreinte',
    regard: 'Regard pétrifiant', langue: 'Langue préhensile', hurlement: 'Hurlement', pietinement: 'Piétinement', technique: 'Technique', empoignade: 'Tentative d’empoigner',
  }],
  ['trappings.categorie', trappingCategorieSchema, {
    melee: 'Armes de mêlée', distance: 'Armes à distance', ammunition: 'Munitions',
    armor: 'Armures', trapping: 'Équipement',
  }],
  ['criticals.localisation', critTableSchema, {
    tete: 'Tête', bras: 'Bras', corps: 'Corps', jambe: 'Jambe',
  }],
  ['effets.favor.niveau', favorLevelSchema, {
    mineure: 'Faveur Mineure', majeure: 'Faveur Majeure', importante: 'Faveur Importante',
  }],
  ['scene.entities[].kind', entityKindSchema, {
    heroStart: 'Départ héros', personnage: 'Personnage', prop: 'Décor',
  }],
  ['scene.architecture[].masses[].profile', roofProfileSchema, {
    hip: 'Croupe (hip) — 4 pans', gable: 'Pignon (gable) — 2 pans + faîte',
    shed: 'Appentis (shed) — 1 pan', flat: 'Terrasse (flat) — plat',
  }],
  ['worldmap.routes[].windFrom (WindDirection)', windDirectionSchema, {
    nord: 'Nord', sud: 'Sud', est: 'Est', ouest: 'Ouest',
  }],
];

describe('enums de def NOMMÉS (#1694 B1) — le libellé de chaque VALEUR vit sur son nœud', () => {
  for (const [chemin, noeud, attendu] of MIGRES) {
    it(`${chemin} : toutes ses options portent leur libellé FR`, () => {
      const valeurs = valeursDe(noeud);
      expect(valeurs, `${chemin} n’est pas un enum NOMMÉ`).toBeDefined();
      expect(Object.keys(valeurs!)).toEqual(Object.keys(attendu));
      expect(valeurs).toEqual(attendu);
      for (const [v, l] of Object.entries(attendu)) expect(libelleDeValeur(noeud, v)).toBe(l);
    });
  }

  it('les options d’un enum nommé SONT les clés de sa table — aucun libellé orphelin', () => {
    for (const [chemin, noeud] of MIGRES) {
      const options = (noeud as { options: string[] }).options;
      expect(options, chemin).toEqual(Object.keys(valeursDe(noeud)!));
    }
  });

  it('une valeur HORS de l’univers se rend BRUTE, jamais vide', () => {
    expect(libelleDeValeur(attackKindSchema, 'hors-univers')).toBe('hors-univers');
  });
});
