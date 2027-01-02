/**
 * #1694 train B2 — CONTRAT POSITIF des enums de GRAMMAIRE nommés (ceux que plusieurs defs partagent,
 * et ceux de l'algèbre `Condition`). Même contrat que `defs/enums-nommes.test.ts` : la table du nœud
 * est la SEULE, dans l'ordre de ses options, et le site d'affichage ne fait que la lire.
 *
 * Deux verrous s'ajoutent ici, propres aux enums PARTAGÉS :
 *  — `specsSourceSchema` couvre EXACTEMENT le registre `SOURCES_DE_SPECS` : une source
 *    ajoutée là-bas sans son libellé ici rougit, au lieu de retomber en silence sur sa clé technique
 *    (ce que faisait le `Partial` du Record mort) ;
 *  — les nœuds de l'algèbre sont UNIQUES : `conditionSchema` est un `z.lazy` non mémoïsé, une
 *    déclaration inline sous lui rendrait un jumeau par déroulé (1 475 mesurés pour `who`).
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { readCorpus } from '../../../../scripts/guards/lib/sourceCorpus.mjs';
import { valeursDe, libelleDeValeur, optionsDuNoeud } from './meta';
import { armeAdverseSchema } from './valeurs/armure';
import { specsSourceSchema, specsSourceDObjetSchema } from './valeurs/sources';
import { symptomSeveritySchema, mutationKindSchema, chaosAlignSchema, exposureLevelSchema, dir8Schema } from './valeurs/enums';
import { shipSizeSchema } from './valeurs/plan';
import { actorRefSchema, actorFieldSchema, hasWhatSchema, partyWhoSchema, relationOrCampSchema, startleCauseSchema } from './mecanique/conditions';
import { effectOnSchema, effectTriggerSchema } from './mecanique/declencheurs';
import { senseSchema } from './mecanique/valeursDOp';
import { SOURCES_DE_SPECS } from './sourcesDeSpecs';

/** Un vocabulaire migré : son nœud, et la table FR ATTENDUE — dans l'ordre de ses options. */
const MIGRES: readonly [string, unknown, Record<string, string>][] = [
  ['skills|talents|traits.specsSource', specsSourceSchema, {
    weaponGroupsMelee: 'Groupes d’arme (mêlée)', weaponGroupsRanged: 'Groupes d’arme (distance)',
    winds: 'Vents de magie', cultBlessings: 'Bénédictions (dieux)',
    cultMiracles: 'Miracles (dieux)', cultChaos: 'Magie du Chaos (dieux)', seaShanties: 'Chansons de marin', careers: 'Carrières',
    ciblesPsy: 'Cibles psychologiques (Groupes, personnes)', vices: 'Vices',
    diseases: 'Maladies', sizes: 'Tailles', mutations: 'Mutations',
    breathTypes: 'Types de Souffle', damageTypes: 'Types de Dégâts (immunité)',
    weaponsMelee: 'Armes de mêlée', weaponsRanged: 'Armes à distance',
    exposureLevels: 'Degrés d’Exposition', terrainsDElection: 'Terrains d’élection', astres: 'Astres (soleil et lunes)', runes: 'Runes naines', runesMajeures: 'Runes naines maîtresses', groupesDAppartenance: 'Groupes d’appartenance (hors Groupes relatifs)', metauxEtGemmes: 'Métaux et gemmes', arts: 'Arts (spécialisations de la Compétence)', savoirs: 'Savoirs (spécialisations de la Compétence)', arcaneDomains: 'Domaines arcaniques', sorts: 'Sorts', potions: 'Potions', remedes: 'Symptômes soignés par un remède', poisons: 'Poisons', metiers: 'Métiers', lieuxDeLaCarte: 'Routes et régions de la carte du monde', creaturesVisees: 'Créatures que vise un artefact', creatures: 'Créatures à dépecer', difficulties: 'Difficultés',
  }],
  ['trappings.specsSource', specsSourceDObjetSchema, { arcaneDomains: 'Domaines arcaniques', sorts: 'Sorts', potions: 'Potions', remedes: 'Symptômes soignés par un remède', poisons: 'Poisons', metiers: 'Métiers', lieuxDeLaCarte: 'Routes et régions de la carte du monde', creaturesVisees: 'Créatures que vise un artefact', creatures: 'Créatures à dépecer', difficulties: 'Difficultés' }],
  ['maladies.symptoms[].severity + ops aggravateSymptom/grantSymptom', symptomSeveritySchema, {
    moderee: 'Modérée', grave: 'Grave',
  }],
  ['Condition.who (acteur désigné)', actorRefSchema, { target: 'la cible', caster: 'le lanceur', victime: 'la victime' }],
  ['Condition compare.subject.field', actorFieldSchema, {
    woundsCurrent: 'PB courants', woundsMax: 'PB max', altitude: 'Hauteur au-dessus du sol (m)', size: 'Taille', cranDeTaille: 'Cran de Taille', advantage: 'Avantage', blessuresRecues: 'Blessures reçues de la touche',
    armureDuCorps: 'Armure portée au corps', armureDeLaTete: 'Armure portée à la tête', armureTouchee: 'Armure portée à la Localisation touchée', armureDeLObjet: 'Armure de l’objet d’où vient l’effet, à la Localisation touchée', armureDeMetal: 'Armure de métal portée', enCourse: 'En train de courir', meilleureArme: 'Dégâts de la meilleure arme', armesAPoudre: 'Armes à poudre portées', armesADistance: 'Armes à distance portées', sortsConnus: 'Sorts connus', piecesEnEtat: 'Pièces en état', allonge: 'Allonge de l’arme de mêlée : 0 Personnelle, 3 Moyenne, 4 Longue, 6 Considérable', joursSansManger: 'Jours sans manger', initiativeDeCombat: 'Initiative de combat', age: 'Âge', blessuresCritiques: 'Blessures critiques portées', destin: 'Points de Destin', mouvement: 'Mouvement', altitudeEnPieds: 'Altitude en pieds, négative sous la surface', mats: 'Mâts du navire', excesDeProfondeur: 'Pieds sous la profondeur sûre', chance: 'Points de Chance', focalisation: 'DR de Focalisation en cours', minutesDepuisCorruption: 'Minutes depuis son dernier gain de Corruption',
    heuresDepuisLaMort: 'Heures depuis sa mort', corruption: 'Points de Corruption', peche: 'Points de Péché', cauchemars: 'En proie aux cauchemars', echelonDeStatut: 'Échelon de Statut : 0 Bronze, 1 Argent, 2 Or',
  }],
  ['Condition has.what', hasWhatSchema, {
    group: 'le Groupe', talent: 'le Talent', trait: 'le Trait', psych: 'l’état psy', immunity: 'l’Immunité', skill: 'la Compétence', possession: 'l’objet possédé', arme: 'l’arme tenue', objet: 'l’effet de l’objet',
    effet: 'l’effet durable', sequelle: 'la séquelle', maladie: 'la maladie', sort: 'le Sort connu',
  }],
  ['Condition partyDead|skill|career|species|status.who', partyWhoSchema, {
    any: 'un héros au moins', majorite: 'plus de la moitié du groupe', all: 'tout le groupe',
  }],
  ['Condition relation.is', relationOrCampSchema, {
    soi: 'soi-même', allie: 'allié (même camp)', adversaire: 'adversaire (camp ≠)',
    groupe: 'du groupe (joueur)', neutre: 'neutre (PNJ)', ennemis: 'des ennemis', blesse: 'blessé par l’autre dans la rencontre',
  }],
  ['Condition armeAdverse.is', armeAdverseSchema, {
    corps: 'contact du corps', metal: 'métal', leather: 'cuir', chaos: 'armure du Chaos', peau: 'peau',
  }],
  ['Condition startleCause.is', startleCauseSchema, { noise: 'Bruits forts', magic: 'Magie' }],
  ['TriggeredEffect.on (cible simple)', effectOnSchema, {
    soi: 'soi-même', victime: 'l’autre partie de l’événement', engages: 'les adversaires engagés',
    empoigne: 'la victime empoignée (absorbée)', maitre: 'le propriétaire de la bête, où qu’il soit, ou l’invocateur de la créature', cavalier: 'celui qui le monte', temoins: 'les adversaires qui le voient',
    invocation: 'les créatures que le même sort a invoquées', aBord: 'les autres occupants de son véhicule', sonVehicule: 'le véhicule dont il tient une station, ou lui-même s’il en est un', porteurs: 'ceux que le même sort affecte',
  }],
  ['TriggeredEffect.trigger', effectTriggerSchema, {
    onHit: 'À la touche', onCrit: 'Sur un Critique', onCritSubi: 'En subissant un Critique', onWoundLoss: 'En perdant des PB',
    onSlain: 'À sa mise hors de combat', onDeath: 'À sa mort', onMortDUnAffecte: 'À la mort d’un être que son Sort affecte', onZeroWounds: 'À 0 Blessure', onBlessuresRegagnees: 'En regagnant des Blessures', onMutation: 'En gagnant une Mutation de Corruption', onMortDuMaitre: 'À la mort de son propriétaire', onRoundStart: 'Au début du Round',
    onStartled: 'Surpris (magie / bruit)', onKill: 'En tuant un adversaire',
    onCorpseFound: 'En tombant sur un cadavre récent', onCharged: 'Quand Chargé', onHitTaken: 'Quand touché', onAttacked: 'Quand attaqué',
    onGainCondition: 'En gagnant un État', onEtatPsychologique: 'En entrant dans un état psychologique', onCombatStart: 'Au début du combat', onDegaine: 'En dégainant',
    onCombatEnd: 'À la fin du combat', onRoundEnd: 'À la fin du Round', onTurnStart: 'Au début de son tour',
    onTurnEnd: 'À la fin de son tour', onEntreeDansLAura: 'En entrant dans l’aura', onBruit: 'En faisant un bruit fort', onHorloge: 'À intervalle régulier', onDeplacement: 'En se déplaçant', onWake: 'Au réveil', onReveilDuDormeur: 'Réveillé de force',
    onTestDArmeGagne: 'En gagnant avec l’arme un Test opposé de Corps à corps',
    onAttackResolved: 'Après une attaque résolue', onAttaquePerdue: 'En perdant le Test opposé de son attaque', onCastResolved: 'Après une incantation résolue',
    onInvocation: 'À l’arrivée d’une créature qu’il a invoquée', onMiscast: 'Sur une Imparfaite', onSonSortDissipe: 'Quand son Sort est dissipé', onRituelRompu: 'Quand son Rituel est rompu', onSortDissipe: 'En dissipant un Sort par sa Résistance à la Magie', onSortAdverse: 'Quand un adversaire réussit un Sort', onRuse: 'En trompant un adversaire par sa ruse', onAsperge: 'Arrosé d’eau',
    onRencontre: 'À une rencontre du voyage', onFinDuVoyage: 'À la fin du voyage', onProieTrouvee: 'En trouvant sa proie',
    onBattement: 'En battant la lame d’un adversaire', onProtectionPretee: 'En prêtant la protection de son bouclier',
    onHorsSurete: 'Sa réserve hors de sa plage sûre', onVehiculeBrise: 'Son véhicule brisé en marche', onAllureForcee: 'Lancé plus vite que le pas',
    onDesarmement: 'En désarmant un adversaire', onDesarme: 'En étant désarmé de cette arme', onDepouille: 'Dépouillé, mort', onSaisieEnLAir: 'En saisissant au vol l’arme d’un adversaire désarmé',
    onToucheMalgreLaDefense: 'Touché malgré sa défense réussie', onSauvegarde: 'En ignorant un coup par une sauvegarde', onOwnTestFailed: 'En échouant à un Test', onOwnTestPassed: 'En réussissant un Test',
    onObjetUtilise: 'En utilisant l’objet', onSortSubi: 'Quand un Sort le vise',
    onGainDeCorruption: 'En gagnant un Point de Corruption',
    onCorruptionProvoquee: 'Quand un autre gagne un Point de Corruption de son fait',
    onAgression: 'En s’en prenant à quelqu’un', onAgresse: 'Quand on s’en prend à lui', onPort: 'En portant ou prenant en main un objet',
    onActivite: 'En accomplissant une Activité', onAugmentation: 'En augmentant une Caractéristique',
    onBoisson: 'En buvant de l’alcool', onIssueChoisie: 'Après un Test dont il a décidé l’issue',
    onAvantDEntrer: 'Avant d’entrer', onDelit: 'En commettant un délit',
  }],
  ['op corruption.align', chaosAlignSchema, {
    toute: 'Toute Puissance', khorne: 'Khorne', nurgle: 'Nurgle', slaanesh: 'Slaanesh', tzeentch: 'Tzeentch',
  }],
  ['op corruptionExposure.niveau + effet de scène corruptionExposure.niveau', exposureLevelSchema, {
    mineure: 'Mineure', moderee: 'Modérée', majeure: 'Majeure',
  }],
  ['scene.entities[].facing + props.places[].facing (Dir8)', dir8Schema, {
    N: 'Nord', NE: 'Nord-Est', E: 'Est', SE: 'Sud-Est', S: 'Sud', SO: 'Sud-Ouest', O: 'Ouest', NO: 'Nord-Ouest',
  }],
  ['ship-construction.size + sea-perils.min|maxSize + tables-de-coque.tailles[]', shipSizeSchema, {
    minuscule: 'Minuscule', 'tres-petite': 'Très petite', petite: 'Petite', moyenne: 'Moyenne',
    grande: 'Grande', enorme: 'Énorme', monstrueuse: 'Monstrueuse',
  }],
  ['FlowTest.sense (op senseLoss)', senseSchema, { vue: 'la vue', ouie: "l'ouïe", odorat: "l'odorat", gout: 'le goût', toucher: 'le toucher' }],
];

describe('enums de GRAMMAIRE nommés (#1694 B2) — le libellé de chaque VALEUR vit sur son nœud', () => {
  for (const [chemin, noeud, attendu] of MIGRES) {
    it(`${chemin} : toutes ses options portent leur libellé FR`, () => {
      const valeurs = valeursDe(noeud);
      expect(valeurs, `${chemin} n’est pas un enum NOMMÉ`).toBeDefined();
      expect(Object.keys(valeurs!)).toEqual(Object.keys(attendu));
      expect(valeurs).toEqual(attendu);
      for (const [v, l] of Object.entries(attendu)) expect(libelleDeValeur(noeud, v)).toBe(l);
    });
  }

  it('`optionsDuNoeud` rend les paires `[valeur, libellé]` du nœud dans l’ordre de ses options, aucune pour un nœud muet', () => {
    for (const [chemin, noeud, attendu] of MIGRES) expect(optionsDuNoeud(noeud), chemin).toEqual(Object.entries(attendu));
    expect(optionsDuNoeud(z.enum(['a', 'b']))).toEqual([]);
    expect(optionsDuNoeud(undefined)).toEqual([]);
  });

  it('les options d’un enum nommé SONT les clés de sa table — aucun libellé orphelin', () => {
    for (const [chemin, noeud] of MIGRES) {
      expect((noeud as { options: string[] }).options, chemin).toEqual(Object.keys(valeursDe(noeud)!));
    }
  });

  it('`specsSource` couvre EXACTEMENT le registre `SOURCES_DE_SPECS`, dans son ordre', () => {
    expect(Object.keys(valeursDe(specsSourceSchema)!)).toEqual(Object.keys(SOURCES_DE_SPECS));
  });

  it('un enum de grammaire est UNE instance — deux nœuds de même vocabulaire ne coexistent pas', () => {
    // `mutationKindSchema` (B1) est le témoin du patron : un vocabulaire partagé = une const importée.
    expect(valeursDe(mutationKindSchema)).toEqual({ physique: 'Physique', mentale: 'Mentale' });
    // Aucun des nœuds de l'algèbre n'est identique à un autre : ils portent des univers distincts.
    const noeuds = MIGRES.map(([, n]) => n);
    expect(new Set(noeuds).size).toBe(noeuds.length);
  });
});

type Fichier = { readonly chemin: string; readonly source: string };

const sourcesDeSrc = (): Fichier[] =>
  readCorpus(['src']).map(({ rel, text }) => ({ chemin: rel, source: text }));

const RX_DECLARATION_NOMMEE = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)[^=\n]*=\s*enumNomme\s*\(/g;
/** Récepteur nommé, éventuellement CLONÉ en chemin (`X.describe(…).extract(…)`) — c'est justement le
 *  clone qui échappe au refus posé sur l'instance. */
const RX_SELECTION =
  /([A-Za-z_$][\w$]*)((?:\s*\.\s*[A-Za-z_$][\w$]*\s*\([^()]*\))*)\s*\.\s*(extract|exclude)\s*\(/g;
const RX_SELECTION_INLINE = /enumNomme\s*\(\s*\{[^{}]*\}\s*\)\s*\.\s*(extract|exclude)\s*\(/g;

/**
 * GARDE STRUCTURELLE (#1694) : `.extract(`/`.exclude(` posé sur un enum NOMMÉ. Le refus posé par
 * `enumNomme` sur l'instance ne survit pas à un clone (`.describe(…)`, `.meta(…)` rendent un nœud
 * neuf dont les méthodes zod sont intactes) — un sous-enum naîtrait alors SANS libellés, en silence.
 * Le récepteur se reconnaît par sa DÉCLARATION `const X = enumNomme(` où qu'elle vive dans `src/**`
 * (les deux sélections réelles, `defs/objets/disponibilite.ts` et `grammaire/valeurs/enums.ts`, portent sur
 * `availabilitySchema`/`difficultySchema`, deux `z.enum` NUS : elles restent légitimes).
 * Fonction PURE des sources — jouable sur une COPIE (contrôle positif).
 */
function selectionsSurEnumNomme(fichiers: readonly Fichier[]): string[] {
  const nommes = new Set<string>();
  for (const { source } of fichiers) {
    RX_DECLARATION_NOMMEE.lastIndex = 0;
    let d: RegExpExecArray | null;
    while ((d = RX_DECLARATION_NOMMEE.exec(source))) nommes.add(d[1]);
  }
  const fautes: string[] = [];
  for (const { chemin, source } of fichiers) {
    for (const rx of [RX_SELECTION, RX_SELECTION_INLINE]) {
      rx.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = rx.exec(source))) {
        const inline = rx === RX_SELECTION_INLINE;
        if (!inline && !nommes.has(m[1])) continue;
        const ligne = source.slice(0, m.index).split('\n').length;
        fautes.push(`${chemin}:${ligne} .${inline ? m[1] : m[3]}()`);
      }
    }
  }
  return fautes.sort();
}

describe('un sous-univers se déclare par son propre enumNomme, jamais par .extract/.exclude', () => {
  it('aucune sélection posée sur un enum NOMMÉ dans src/**', () => {
    expect(
      selectionsSurEnumNomme(sourcesDeSrc()),
      'zod rend un sous-enum SANS les libellés du parent : déclarer le sous-univers par son propre enumNomme',
    ).toEqual([]);
  });

  it('contrôle positif : une sélection injectée dans une COPIE de source est VUE', () => {
    const copie: Fichier[] = [
      { chemin: 'a.ts', source: "export const nature = enumNomme({ physique: 'Physique', mentale: 'Mentale' });\n" },
      { chemin: 'b.ts', source: 'const sous = nature.extract([\n  ‘physique’,\n]);\n' },
      { chemin: 'c.ts', source: "const direct = enumNomme({ a: 'A', b: 'B' }).exclude(['b']);\n" },
      { chemin: 'd.ts', source: "const clone = nature.describe('x').extract(['physique']);\n" },
    ];
    expect(selectionsSurEnumNomme(copie)).toEqual([
      'b.ts:1 .extract()',
      'c.ts:1 .exclude()',
      'd.ts:1 .extract()',
    ]);
  });

  it('une sélection sur un enum NU (jamais nommé) reste légitime', () => {
    const copie: Fichier[] = [{ chemin: 'a.ts', source: "const s = nuSchema.extract(['a']);\n" }];
    expect(selectionsSurEnumNomme(copie)).toEqual([]);
  });
});
