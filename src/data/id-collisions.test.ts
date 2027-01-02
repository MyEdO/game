/**
 * Collisions d'identifiants ENTRE catalogues — l'unicité DANS un catalogue est refusée au parse
 * (collection à clé, `schemas/grammaire/collection-cle.ts`).
 *
 * Un même id peut exister dans deux catalogues distincts. Les
 *     lookups étant SCOPÉS par catégorie (`findTraitById`/`findTalentById`/`findManeuverById`/…),
 *     ces collisions sont inoffensives à l'exécution, MAIS sources de confusion. On VERROUILLE
 *     l'ensemble connu/voulu : toute NOUVELLE collision accidentelle (un id réutilisé sans le
 *     vouloir) casse ce test → décision consciente (renommer, ou ajouter à la liste ci-dessous).
 *     Familles documentées :
 *       • trait↔manœuvre : un trait de créature confère une manœuvre de même id (`grantsManeuvers`)
 *         — arme, cornes, morsure, tentacules, etreinte-glaciale, hurlement-fantomatique,
 *           langue-prehensile, regard-petrifiant, vomissement.
 *       • trait↔talent : homonymes distincts (créature vs joueur) — beni, frenesie, haine,
 *           resistance-a-la-magie, vision-nocturne.
 *       • trait↔qualité : homonymes (créature vs qualité d'arme/armure) — infecte, magique, rapide, taille.
 *       • trait↔sort : un trait de créature porte le nom d'un sort/effet homonyme — perturbant,
 *           protection, regeneration, sang-corrosif, souffle, mauvais-oeil (le Trait de l'œil
 *           cyclopéen fimir, VDM 97 folio 217, vs le Sort du Domaine de la Sorcellerie homonyme, LDB 49 l.64),
 *           telepathie (le Trait de créature, Lustria 62 folio 151, vs le Sort homonyme).
 *       • qualité↔sort : maudit (l'Atout d'objet porté par tout objet maudit, VDM 78 folio 170, vs le
 *           Sort du Domaine des Cieux homonyme, LDB 48 l.185, alarme-magique (la Particularité d'un grimoire, VDM 76 folio 166,
 *           vs le Sort d'Arcane homonyme, HEPG 37 folio 82), bouclier-magique (la capacité d'un bouclier, ADE II 21 l.389,
 *           vs le Sort d'Arcane homonyme, LDB folio 243).
 *       • sort↔possession : un sort et l'objet homonyme (Carreau le sort vs le carreau) —
 *           broyeur-d-os, carreau, flechette, silence (l'arme de corps à corps « Silence » ZI folio 115 vs
 *           le Sort d'Arcane homonyme, VDM 11 folio 27).
 *       • divers : effrayant (sort↔talent), pistolet (qualité↔possession), resistance (compétence↔talent),
 *           filet (trapping « Filet » ZI 13 l.49 ↔ qualité « Filet » ZI 13 l.51 — l'arme PORTE la qualité
 *           qui pose son Empêtré),
 *           poudre-impregnee-d-aqshy (trapping ↔ qualité, AA 64 l.29 — la munition PORTE la qualité
 *           qui pose son seuil de Maladresse élargi {8,9}, même patron que `filet`).
 *       • créature↔trapping : une créature existe aussi comme trapping ORDINAIRE (objet de sac, hors
 *           bestiaire possédable) — vers. Les trappings-bêtes MONTABLES homonymes
 *           (cheval-de-guerre-leger, cheval-de-trait, chien, mule, poney) sont RETIRÉS depuis le SOCLE
 *           POSSESSIONS T1-c1 (#617/#618 Lot 2, bascule au registre de possessions), poulet et singe
 *           depuis leur facette d'achat au bestiaire (#4131) — ces ids ne collisionnent plus.
 *       • créature↔trait : une créature confère à ses combattants un trait de même id — ogre (PERMANENT).
 *       • décor↔véhicule : un DÉCOR (meuble, `props.json`) homonyme d'un VÉHICULE à coque (`vehicles.json`)
 *           — l'entité porte sa NATURE (`SceneEntity.kind`), qui dit dans quel catalogue lire sa réf, donc
 *           SANS DANGER, mais actée : chaise (chaise de meuble vs chaise à porteurs EDOC 044 l.11),
 *           charrette, barge-de-plaisance.
 *       • décor↔trapping : un DÉCOR homonyme d'une POSSESSION ordinaire (le sac PORTE l'objet, la scène
 *           POSE le décor — deux entités, même mot) — rocher, tonneau, marmite, tente, hamac, brasero, coffre, etendard, bourse (la
 *           Bourse de sac, LDB folio 301, vs la bourse POSÉE au sol — #1680 ligne 14), grappin (le Grappin de sac, LDB folio 308, vs
 *           celui qu'une ligne d'abordage plante, #6616), alambic (l'Alambic d'apothicaire vs celui de cuivre des boutiques),
 *           enclume-du-destin (le décor montre l'objet, `props.json:objet`, DPG folio 97), presse-a-imprimer (l'outil d'atelier vs la
 *           presse d'une imprimerie), tete-de-dragon.
 *       • décor↔sort : girouette — le Sort du Domaine des Cieux (ISS 12 l.23, folio 9) vs la girouette
 *           posée en décor (`props.json`) : même mot, deux entités.
 *       • décor↔qualité : siege — la qualité d'arme « Siège » (ADE II folio 89) vs le FAUTEUIL d'opéra
 *           (#1680 ligne 14). Même patron que `belier`,
 *           déjà listé : le vocabulaire de siège (au sens militaire) et le mobilier partagent le mot.
 *       • décor↔trait : toile — le Trait de créature « Toile » (LDB folio 343, pose l'État Empêtré)
 *           vs la TOILE d'araignée posée en décor (#1680 ligne 14) : le trait la TISSE, le décor la montre.
 *       • règle↔entité : une fiche de RÈGLE (`regles.json`) adresse une PROCÉDURE du livre, l'entité
 *           homonyme en est une autre ; confrontées au Source, aucune ne porte la règle de l'autre —
 *           fuite (la procédure de Fuite, LDB 15 l.59 folio 165, vs le Talent « Fuite ! », LDB 10 l.506
 *           folio 138, qui la RENVOIE), chute (les Dégâts de chute, LDB 15 l.78 folio 166, vs le Sort
 *           d'Arcane « Chute », LDB 47 l.378 folio 243), mouvement (le Mouvement au cours d'un combat,
 *           LDB 15 l.14 folio 165, vs l'Attribut « Mouvement (M) », LDB 06 l.131 folio 35), aeskhaine (l'état conté,
 *           HEPG 49 l.19-23 folio 113, vs le Trait qui en porte l'effet, HEPG 49 l.23),
 *           escalade (la procédure, LDB 15 l.53-57 folio 165, vs la Compétence homonyme).
 *       • règle↔sort : mal-de-mer — la maladie de bord (MDG 75 l.10-21 folio 125), que la fiche de RÈGLE adresse,
 *           vs le Miracle homonyme (MDG folio 91), qui y renvoie.
 *       • cargaison↔trapping : pieces-detachees-de-navire — la possession de bord (MDG 76 l.21, l.47)
 *           vs la cargaison en vrac du tableau des cargaisons (MDG 81 l.110, l.126).
 *       • créature↔décor : epouvantail — la créature animée (FOB 15 l.9) vs l'épouvantail des champs ; chien, boeuf,
 *           cheval, cochon, mouton, ours, rat — la bête du bestiaire vs celle qui se tient dans une rue ou un enclos, sans fiche.
 *       • créature↔sort : rebouteux — le PNJ rebouteux vs le Sort *Bonesetter* de la Magie naturelle (RM 48 l.23) ;
 *           ombre-errante — l'ombre qu'anime le Sort homonyme (VDM 51 l.209) ; oeil-invisible — l'œil que pose le Sort homonyme (HEPG 42 l.171).
 *       • sort↔qualité : voile-de-contagion — le Sort de la Peste (LRCC 23 l.389) vs ce qu'il laisse sur les vêtements (LRCC 23 l.399).
 *       • sort↔trapping : malveillance — le Sort *Badwill* (RM 48 l.9) vs l'arme nommée du ZI (folio 109).
 *       • caractéristique↔trait : corruption — le compteur de Points de Corruption (LDB 19 l.7 folio
 *           182) vs le Trait de créature « Corruption (Degré) » (LDB 85 l.85 folio 338).
 *       • talent↔trait↔manœuvre : les techniques de la danse de l'épée (HEPG 30) et les Dons de Khaine (TOS 29) — le
 *           Talent acheté, le Trait qu'il octroie et la manœuvre que ce Trait porte.
 */
import { describe, it, expect } from 'vitest';
import { traits, talents, qualities, maneuvers, spells, trappings, skills, creatures, props, vehicles, structures, regles, characteristics } from './index';
import cargoes from './cargoes.json';

const CATEGORIES: Record<string, { id: string }[]> = {
  traits, talents, qualities, maneuvers, spells, trappings, skills, creatures, props, vehicles, structures, regles, characteristics,
  cargoes,
};

/** Ensemble VOULU des ids partagés entre ≥ 2 catalogues (cf. familles documentées ci-dessus). */
const KNOWN_CROSS = [
  'aeskhaine', 'alambic', 'alarme-magique', 'arme', 'barge-de-plaisance', 'beni', 'boeuf', 'bouclier-magique', 'bourse', 'brasero', 'broyeur-d-os', 'carreau', 'chaise', 'charrette', 'cheval', 'chien', 'chute', 'cochon', 'coffre',
  'cornes', 'corruption', 'effrayant', 'enclume-du-destin', 'epouvantail', 'escalade', 'etendard', 'etreinte-glaciale',
  'filet', 'flechette', 'frenesie', 'frisson-paralysant', 'fuite', 'girouette', 'grappin', 'haine', 'hamac', 'hurlement-de-la-bete-indomptable',
  'hurlement-fantomatique', 'infecte', 'langue-prehensile', 'magique', 'mal-de-mer', 'malveillance', 'marmite', 'maudit', 'mauvais-oeil',
  'morsure', 'mouton', 'mouvement', 'obsession', 'ogre', 'ombre-errante', 'oeil-invisible', 'ours', 'perturbant', 'pieces-detachees-de-navire', 'pistolet', 'pointes', 'poudre-impregnee-d-aqshy', 'presse-a-imprimer',
  'protection', 'rapide', 'rat', 'rebouteux', 'regard-petrifiant', 'regard-vampirique', 'regeneration', 'resistance', 'resistance-a-la-magie',
  'rocher', 'sang-corrosif', 'siege', 'silence', 'souffle', 'taille', 'telepathie', 'tente', 'tentacules', 'tete-de-dragon', 'toile', 'tonneau', 'vers', 'vice',
  'vision-nocturne', 'voile-de-contagion', 'vomi-bileux', 'vomi-de-saumure', 'vomissement',
  'runes-des-cadai', 'coup-final-du-maitre', 'envol-du-phenix', 'ombres-de-loec', 'voie-de-la-pluie', 'voie-de-la-tempete', 'voie-des-eaux-vives', 'voie-du-faucon', 'voie-du-givre', 'voie-du-soleil',
  'cri-de-guerre-de-khaine', 'dague-de-khaine', 'danse-funeste-de-khaine', 'dard-de-khaine', 'lame-cachee-de-khaine', 'main-de-khaine', 'toucher-de-khaine', 'tourment-eternel-de-khaine',
  'tir-parfait-de-fanmaris', 'defense-de-leitdorf',
  'brouillard-d-amethyste', 'sablier-de-shyish',
].sort();

describe('intégrité des ids de données', () => {
  it("collisions inter-catégorie = exactement l'ensemble documenté (toute nouvelle collision échoue)", () => {
    const where = new Map<string, Set<string>>();
    for (const [name, arr] of Object.entries(CATEGORIES)) {
      for (const id of new Set(arr.map((x) => x.id))) {
        (where.get(id) ?? where.set(id, new Set()).get(id)!).add(name);
      }
    }
    const cross = [...where].filter(([, cats]) => cats.size > 1).map(([id]) => id).sort();
    expect(cross).toEqual(KNOWN_CROSS);
  });
});
