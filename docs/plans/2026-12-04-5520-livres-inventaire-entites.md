# Inventaire de complétude — les 9 livres VF de #5520 (ISS, AU2, NDS, CQF, CSTF, EDSH, BDR, MDR, BI)

Ticket: #5533, #5922

> Artefact DATÉ 2026-12-04 — sortie de l'inventaire par TYPE d'entité de `docs/ajouter-un-livre-source.md` § 5 (patron `docs/plans/2026-07-22-vdm-inventaire-entites.md`), un agent par groupe de livres, réconcilié contre `src/data/` et `projets/` à la tête `f082c53542`. Sert de base au #5922 ; se supprime quand #5922 est soldé.

## Réconciliation (décisions)

| Livre | Contenu | Couche | Disposition |
|---|---|---|---|
| ISS | 25 sorts des huit Domaines (ch.08-15), republiés en cartes (ch.16) | système | ajoutés, `source` au chapitre et `alsoIn` à la carte (#5920) ; Coup de vent des Cieux = `coup-de-vent-iss`, homonyme de `coup-de-vent` (LDB) |
| ISS | règle des huit Domaines (ch.08-15, l.5-7) | système | emplacement ISS sur chaque Domaine de `domains.json` (#5920) ; le +20 en Discrétion des Ombres (ISS 13 l.5, VDM 08 l.241) → #5917 |
| AU2 | 3 sorts neufs (Invitation de Vanhel à la danse macabre, Excrétions incontrôlables, Torpeur soporifique) | système | ajoutés (#5920), au stock des sorts narratifs |
| AU2, MDR, NDS | sorts, objet, traits et créature republiés tels quels | système | emplacement du livre ajouté (#5920) |
| AU2, NDS, CQF, CSTF, EDSH, MDR | PNJ et créatures statblockés, variantes de génériques, objets de scénario, règles et tables locales | scénario | #5922, à l'adaptation de chaque aventure |
| BDR, MDR, AU2, CQF | lieux à valeurs chiffrées (Pégase bondissant, monuments, duché de Roche Noire…) | scénario | #5922 |
| BI | 6 prétirés, règles simplifiées (Destin, Résilience, sorts mineurs précalculés) | hors règles | hors périmètre : la BI est exclue des règles (`docs/raw/sources.md`, « EXCLU des règles ») ; l'inventaire confirme l'écart (BI 02 l.45-57 contre LDB) |

## Synthèse par type

| Livre | Sorts neufs | Republiés (emplacement) | PNJ / créatures | Objets | Règles / tables locales | Lieux |
|---|--:|--:|--:|--:|--:|--:|
| ISS | 25 | 25 cartes + 8 Domaines | 0 | 0 | 0 | 0 |
| AU2 | 3 | 5 sorts, 1 trait, 1 objet | 43 (dont 4 variantes) | 3 | 30 | 1 |
| NDS · CQF · CSTF · EDSH | 0 | 1 trait, 1 créature | 45 (dont 6 variantes) | 8 | 12 | 3 |
| MDR | 0 | 4 sorts | 2 | 3 | 4 | 6 |
| BDR | 0 | 0 | 0 | 0 | 0 | 1 |
| BI | 0 | 0 | 6 prétirés | 0 | 4 | 0 |


## Détail par livre et par chapitre

Réf nue `<ABRÉV> NN l.X` (numéro du fichier `Source/`, ligne 1-based). Réconciliation : `present`, `variante`, `homonyme` ou `absent`, avec la sonde lancée.

Sondes générales (périmètre `src/data` + `projets`, `git grep -n -i`) : cf. chaque ligne.
Constat transversal : `src/data/books.json` porte les 4 livres (ISS l.48, BDR l.128, MDR l.139, BI l.271) ; aucun `source.book` du catalogue ne cite `indispensables-sorts-de-sullasara` (`git grep -c "indispensables-sorts-de-sullasara" -- src projets` → books.json seul).

## ISS — Les Indispensables Sorts de Sullasara

### 05 - Préface (0)
Aucune entité (narratif).

### 06 - Les Vents de Magie (1)
- `ISS 06 l.9` **[règle-mécanique·republie]** Accès aux sorts — les sorts du grimoire « peuvent être appris par quiconque possède le talent approprié en matière de magie des arcanes » (l.5-7 : elfe/humain, un seul Domaine, narratif sans valeur) — `present:src/data/domains.json` (mécanique Magie des Arcanes par Domaine) ; rien d'ISS-spécifique chiffré.

### 07 - Sorts (0)
`ISS 07 l.5` : texte de cadrage (huit listes de trois sorts, Bête quatre) — pas d'entité. Constat : 25 sorts = 4+3×7 ; le compte tombe juste.

### 08 - Domaine de la Bête (5)
- `ISS 08 l.5` **[règle-mécanique·republie]** Règle de Domaine Bête (Ghur) — sort réussi : Peur 1 pour 1d10 Rounds — `present:domains.json#bete` (desc identique ; alsoIn VDM 146) ; emplacement ISS à ajouter
- `ISS 08 l.9` **[sort·neuf]** Allié de Wyssan — NI 4 · Contact · Cible 1 · (BFM) Rounds — absent (sonde : `git grep -n -i "wyssan" -- src/data projets` → seulement `spells.json#incarnation-de-wyssan` (l.3235), sort distinct ; pas d'« Allié de Wyssan »)
- `ISS 08 l.21` **[sort·neuf]** Appel sauvage — NI 2 · Vous · ZdE (BFM) km · Instantané — absent (sonde `appel sauvage` : 0)
- `ISS 08 l.35` **[sort·neuf]** Bête en forme — NI 3 · Contact · Cible 1 · Instantané — absent (sonde : 0)
- `ISS 08 l.47` **[sort·neuf]** Repousser la cruauté — NI 2 · Contact · Cible 1 · (BFM) jours — absent (sonde : 0)

### 09 - Domaine de la Lumière (4)
- `ISS 09 l.5-7` **[règle-mécanique·republie]** Règle de Domaine Lumière (Hysh) — Aveuglé aux cibles sauf Magie des Arcanes (Lumière) ; frappe supplémentaire (Bonus d'Intelligence) vs Démoniaque/Mort-vivant — `present:domains.json#lumiere` (alsoIn VDM 62) ; emplacement ISS à ajouter
- `ISS 09 l.11` **[sort·neuf]** Dégoût — NI 5 · Contact · Cible 1 · (BFM) heures — absent (`git grep -n -i "dégoût"` : seules occurrences = prose dans creatures/criticals/symptoms ; `spells.json` l.10236 est une desc d'un autre sort)
- `ISS 09 l.23` **[sort·neuf]** Illuminer — NI 3 · Portée (FM) m · Cible 1 · (BFM) Rounds — absent (sonde : 0)
- `ISS 09 l.37` **[sort·neuf]** Restauration — NI 3 · Contact · Cible 1 · Instantané — absent (sonde `restauration` : hits `gods.json` et tests seulement, aucun sort)

### 10 - Domaine du Métal (4)
- `ISS 10 l.5` **[règle-mécanique·republie]** Règle de Domaine Métal (Chamon) — ignore PA métalliques, bonus Dégâts = PA métal — `present:domains.json#metal` (alsoIn VDM 74) ; emplacement ISS à ajouter
- `ISS 10 l.9` **[sort·neuf]** Histoire du métal — NI 3 · Contact · Cible 1 · Instantané — absent (sonde : 0)
- `ISS 10 l.21` **[sort·neuf]** Rigidité de l'acier — NI 3 · Contact · Cible 1 · (BFM) minutes — absent (sonde : 0)
- `ISS 10 l.45` **[sort·neuf]** Sentir le métal — NI 1 · Portée (FM) m · Cible Vous · (BFM) Rounds — absent (sonde : 0)

### 11 - Domaine de la Vie (4)
- `ISS 11 l.7` **[règle-mécanique·republie]** Règle de Domaine Vie (Ghyran) — +10 Incanter/Focaliser en milieu rural/sauvage ; retire Exténué/Hémorragique ; dégâts BFM aux Mort-vivants — `present:domains.json#vie` (alsoIn vide) ; emplacement ISS à ajouter
- `ISS 11 l.11` **[sort·neuf]** Coffre en bois — NI 4 · Contact · Cible 1 · Instantané — absent (sonde : 0)
- `ISS 11 l.35` **[sort·neuf]** Fermentation — NI 3 · Contact · Cible 1 · Instantané — absent (sonde : 0)
- `ISS 11 l.49` **[sort·neuf]** Passé de la piste — NI 3 · Portée Vous · Cible 1 · Spécial — absent (sonde : 0)

### 12 - Domaine des Cieux (4)
- `ISS 12 l.5` **[règle-mécanique·republie]** Règle de Domaine Cieux (Azyr) — ignore PA métal, propagation à 2 m (Projectile magique, dégâts BFM) — `present:domains.json#cieux` (alsoIn VDM 98) ; emplacement ISS à ajouter
- `ISS 12 l.9` **[sort·neuf]** Coup de vent — NI 5 · Portée (FM) m · Cible ZdE (BFM) m · Durée Spécial (BFM) Rounds/heures — **homonyme:spells.json#coup-de-vent** (LDB p.240 : CN 0, sort mineur, Portée FM m, Durée instantané, Cible Spécial). Sonde : `git grep -n -i "coup de vent" -- src/data projets` → spells.json (2 occ., le sort LDB) ; entité ISS distincte (NI 5, durée BFM)
- `ISS 12 l.23` **[sort·neuf]** Girouette — NI 2 · Vous · Cible Vous · Instantané — absent comme sort (sonde : `props.json#girouette` = objet décor, **homonyme** non-sort ; `projets/roguelite/src/hameau.ts`, `projets/jeu-de-role/campagnes/diligence/diligence-projet.json` = usage décor)
- `ISS 12 l.41` **[sort·neuf]** Parole d'oiseau — NI 4 · Vous · Cible Vous · (BFM) minutes — absent (sonde : 0 ; `parole-de-tzeentch` = autre sort)

### 13 - Domaine des Ombres (4)
- `ISS 13 l.5` **[règle-mécanique·modifie]** Règle de Domaine Ombres (Ulgu) — sorts de protection : immatériel ; ignorent PA non magiques ET « bonus de +20 en Discrétion » — **variante:domains.json#ombres** : desc catalogue = « ignorent tous les PA non magiques » seulement ; le +20 Discrétion n'y figure pas (`sed` des l.850-906 : aucun « discr »). Le LDB version corrigée (`Source/Warhammer v4 - Livre de base version corrigee/48 - Magie des Couleurs.md:588`) ne porte pas le +20 : ajout propre à ISS.
- `ISS 13 l.9` **[sort·neuf]** Cape d'activité — NI 6 · Vous · Cible Vous · (BFM) minutes — absent (sonde : 0)
- `ISS 13 l.27` **[sort·neuf]** Splendeur ombreuse — NI 4 · Contact · Cible 1 · (BFM) minutes — absent (sonde : 0)
- `ISS 13 l.47` **[sort·neuf]** Voile de ténèbres — NI 5 · Portée (FM) m · Cible ZdE (BFM) m · (BFM) Rounds — absent (sonde : 0)

### 14 - Domaine de la Mort (4)
- `ISS 14 l.5` **[règle-mécanique·republie]** Règle de Domaine Mort (Shyish) — +1 Exténué par cible vivante, un seul à la fois — `present:domains.json#mort` (alsoIn VDM 122) ; emplacement ISS à ajouter
- `ISS 14 l.9` **[sort·neuf]** Préservation — NI 5 · Contact · Cible 1 · (BFM) jours — absent (sonde : hits `careers/gods/trappings/primitives.manifest` = prose/mots, aucun sort)
- `ISS 14 l.21` **[sort·neuf]** Suspendre la Mort — NI 3 · Contact · Cible 1 · (BFM) Rounds — absent (sonde : 0)
- `ISS 14 l.33` **[sort·neuf]** Vision de la Mort — NI 2 · Contact · Cible 1 · (BFM) Rounds — absent (sonde : 0)

### 15 - Domaine du Feu (4)
- `ISS 15 l.5` **[règle-mécanique·republie]** Règle de Domaine Feu (Aqshy) — +1 En flammes ; +10 par En flammes dans BFM m — `present:domains.json#feu` (alsoIn VDM 134 ; castBonus déjà modélisé) ; emplacement ISS à ajouter
- `ISS 15 l.9` **[sort·neuf]** Confort — NI 3 · Portée (FM) m · Cible ZdE (BFM) m · (BFM) heures — absent (sonde : hits `confort` = prose seulement)
- `ISS 15 l.27` **[sort·neuf]** Cuisson instantanée — NI 2 · Contact · Cible 1 · Instantané — absent (sonde : 0)
- `ISS 15 l.45` **[sort·neuf]** Flamme incessante — NI 2 · Contact · Cible 1 · (BFM) heures — absent (sonde : 0)

### 16 - Cartes de sorts (25 emplacements, republie)
Chaque carte = même sort que le chapitre (NI/Portée/Cible/Durée identiques, texte abrégé « FM » pour Force Mentale). Réconciliation : celle du sort de domaine renvoyé.
- `ISS 16 l.3` **[sort·republie]** Allié de Wyssan → ISS 08 l.9
- `ISS 16 l.15` **[sort·republie]** Appel sauvage → ISS 08 l.21
- `ISS 16 l.29` **[sort·republie]** Bête en forme → ISS 08 l.35
- `ISS 16 l.41` **[sort·republie]** Repousser la cruauté → ISS 08 l.47
- `ISS 16 l.53` **[sort·republie]** Dégoût → ISS 09 l.11
- `ISS 16 l.65` **[sort·republie]** Illuminer → ISS 09 l.23
- `ISS 16 l.79` **[sort·republie]** Restauration → ISS 09 l.37
- `ISS 16 l.93` **[sort·republie]** Histoire du métal → ISS 10 l.9
- `ISS 16 l.105` **[sort·republie]** Rigidité de l'acier → ISS 10 l.21
- `ISS 16 l.121` **[sort·republie]** Sentir le métal → ISS 10 l.45
- `ISS 16 l.133` **[sort·republie]** Coffre en bois → ISS 11 l.11
- `ISS 16 l.147` **[sort·republie]** Fermentation → ISS 11 l.35
- `ISS 16 l.161` **[sort·republie]** Passé de la piste → ISS 11 l.49
- `ISS 16 l.175` **[sort·republie]** Coup de vent (NI 5) → ISS 12 l.9 (homonyme de spells.json#coup-de-vent, idem)
- `ISS 16 l.189` **[sort·republie]** Girouette → ISS 12 l.23
- `ISS 16 l.203` **[sort·republie]** Parole d'oiseau → ISS 12 l.41
- `ISS 16 l.215` **[sort·republie]** Cape d'activité → ISS 13 l.9
- `ISS 16 l.229` **[sort·republie]** Splendeur ombreuse → ISS 13 l.27
- `ISS 16 l.243` **[sort·republie]** Voile de ténèbres → ISS 13 l.47
- `ISS 16 l.255` **[sort·republie]** Préservation → ISS 14 l.9
- `ISS 16 l.267` **[sort·republie]** Suspendre la Mort → ISS 14 l.21
- `ISS 16 l.279` **[sort·republie]** Vision de la Mort → ISS 14 l.33
- `ISS 16 l.293` **[sort·republie]** Confort → ISS 15 l.9
- `ISS 16 l.305` **[sort·republie]** Cuisson instantanée → ISS 15 l.27
- `ISS 16 l.319` **[sort·republie]** Flamme incessante → ISS 15 l.45
Réconciliation globale : les 25 cartes = `absent` (idem sorts), sauf Coup de vent = homonyme.
Non-entités ISS : « CE QU'EN DIT SULLASARA » / « NOTES DES TRADUCTEURS » (ch.08-15) = commentaires narratifs (ISS 09 l.51, 10 l.39, 11 l.31, 12 l.37, 13 l.23 et l.43, 14 l.47, 15 l.21 et l.41) ; ch.00-04 = index, couverture, crédits, sommaire.

## BDR — Bâtiments du Reikland

Constat : livre de cadre (`books.json` teneur « mixte ») ; 12 établissements types, tous en prose narrative (PNJ sans profil, accroches). Seule valeur mécanique chiffrée : les prix du Pégase bondissant. Sonde numérique : `grep` des motifs `\d+ (couronnes|pistoles|sous|sc|PA|Blessures|mètres|places|lits|chambres)` + « profil/règle/statistique » sur 05-09 → 2 hits (07 l.19 ; 08 l.31 n° de tour).

### 05 - Les bâtiments commerciaux (0)
Échoppe `BDR 05 l.9` (Harzert, fromager) ; Entrepôt `BDR 05 l.24` (Oldenhaller) — narratifs, aucune valeur mécanique : pas d'entité. (`oldenhaller` → `names.json` seul ; `harzert` : 0.)

### 06 - Les habitations (0)
Ferme `BDR 06 l.9` (Limburg), Maison de ville `BDR 06 l.27` (pension Hurkle) — narratifs. (sondes `limburg`, `hurkle` : 0.)

### 07 - Auberges et tavernes (1)
- `BDR 07 l.9-19` **[lieu·neuf]** Le Pégase bondissant (auberge-relais) — 6 chambres à 7/6 la nuit, chambre commune 20 sc/pers/nuit (l.19), 14 employés (l.21), 3 écuries, forge, brasserie « Houblon triste » — absent. Sonde : `git grep -n -i "pégase bondissant" -- src/data projets` → seul `projets/jeu-de-role/dossiers/EDO/01.json:2379` (note de dossier EDO renvoyant au Pégase, pas une entité) ; `locations.json` : aucun.
- Taverne `BDR 07 l.33` (Le Tambour et le Chapeau) : narratif, pas d'entité (sonde : 0).

### 08 - Les bâtiments municipaux (0)
Écluse de Hartsklein `BDR 08 l.9` ; Tour à signaux NG-163-HY `BDR 08 l.25` ; Péage de Pfieffer `BDR 08 l.42` — narratifs (aucun tarif de péage chiffré lu). Sondes `hartsklein`, `NG-163`, `pfieffer` : 0.

### 09 - Les bâtiments religieux (0)
Temple de Sigmar (Wallen) `BDR 09 l.9` ; Autel de Diesdorf `BDR 09 l.29` — narratifs. (`diesdorf` = ville `locations.json#diesdorf` l.420, autre entité ; temple absent.)

Non-entités BDR : ch.00-04 (index, couverture, crédits, sommaire) ; accroches (« ÇA SENT MAUVAIS », « QUI GARDE LE GARDIEN ? », etc.).

## MDR — Monuments du Reikland (un seul chapitre de contenu : 04)

Sondes : noms propres listés plus bas, `git grep -n -i … -- src/data projets` ; 0 hit sauf mention contraire.

### 04 - Cinq monuments notables (18)
- `MDR 04 l.9-19` **[lieu·neuf]** Statue du bourgmestre Holger Rauck (Rauckplatz, Grünburg) — monument à effets magiques (Ulgu/Chamon) — absent (`rauck` : 0 ; `grünburg` : locations.json l.5 hits = ville, autre entité)
- `MDR 04 l.27-35` **[règle-mécanique·neuf]** Perturbation des Vents de la Rauckplatz — Critique sur double ou sur un 1 pour Langue (Magick)/Focalisation ; Test de Calme (Intermédiaire +0) puis d10 ; 30 %/heure sort aléatoire (Métal/Ombres/Sorcellerie puis +Démonologie/Nécromancie) ; Test de FM Difficile (-20) ; destruction : 1d10 sorts, Esquive Complexe (-10), 12 Blessures, rayon 30 m — absent (sonde `rauck`, `trouble émotionnel` : 0)
- `MDR 04 l.37-43` **[table aléatoire·neuf]** Trouble émotionnel (d10, 5 lignes : Confusion, Paranoïa, Cupidité, Égocentrisme, Violence) — absent (sonde `trouble émotionnel` : 0)
- `MDR 04 l.55-63` **[lieu·neuf]** Monument aux morts de la bataille d'Auerswald — 108 noms gravés, socle à entrée secrète — absent (`auerswald` = ville `locations.json`, autre entité)
- `MDR 04 l.65-81` **[lieu·neuf]** Temple secret de Ranald (sous le monument) — 2 pièces annexes ; accès : offrande + serment — absent (sonde `ranald` + `belbmann` : pas d'entité temple)
- `MDR 04 l.91-93` **[objet magique·neuf]** Dés pipés de Wyssan — +1 DR aux Tests de Pari avec dés ; 1×/session inverser dizaines/unités d'un jet ; jet supplémentaire, double = perte de la magie — absent (sonde `dés pipés|des pipes` : 0 ; `wyssan` : 3 hits spells/arcane-phenomena, sans rapport)
- `MDR 04 l.99-122` **[PNJ statblocké·neuf]** Holst Belbmann, prêtre de Ranald / Capitaine du Guet d'Auerswald — M4 CC35 CT33 F37 E34 I25 Ag24 Dex37 Int36 FM40 Soc30 B13 ; Athlétisme 34, Calme 60, Commandement 40, CàC (Base) 45, Escalade 43, Esquive 34, Guérison 41, Pari 45, Perception 45, Prière 45, Résistance 44, Rés. alcool 45, Savoir (Théologie) 56 ; Béni (Ranald), Lire/Écrire, Savoir-vivre (Culte de Ranald) ; Arme (Gourdin) +7, Armure (Veste de cuir) 1 ; possessions dont cartes marquées, 3d10 couronnes — absent (sonde `belbmann` : 0)
- `MDR 04 l.124-130` **[lieu·neuf]** Tour d'horloge de von Plotzkanal (Kemperbad) — 3,5 m, laiton, 9 faces — absent (`plotzkanal` : 0 ; `kemperbad` = ville, autre entité)
- `MDR 04 l.136-149` **[table aléatoire·neuf]** Touché par l'esprit de Tzeentch (d100, 12 tranches 01-09 … 00 : Intelligence +5/Corruption, Augmentation Langue (Magick), Seconde vue temporaire 1d10 jours, Point de Corruption, Possession…) — absent (sonde `esprit de tzeentch` : 0)
- `MDR 04 l.155-157` **[règle-mécanique·neuf]** Exposition à l'horloge — 1 % par heure d'observation, +1 %/heure, reset après 1 h d'arrêt ; si touché, Test d'Intelligence Difficile (-20), réussite = table l.136 — absent
- `MDR 04 l.169-203` **[lieu·neuf]** Faucon de Mackenstein (hiérotitan « Fidèle d'Ualatp » enfoui) — 42,5 m ; **aucune caractéristique donnée** (MDR 04 l.197 le dit explicitement) : le hiérotitan n'est pas une entité statblockée — absent (`Ualatp`, `hiérotitan`, `Rahotep` : 0)
- `MDR 04 l.207-223` **[lieu·neuf]** Colonne de Paranoth (Eilhart) — obélisque 20 m, base 5,5 m ; Escalade Facile (+40), Natation Intermédiaire (+0), noyade — absent (`eilhart` = ville, autre entité). Sort cité l.219 « La germination accélérée de Paranoth » : mention sans profil, non entité ; `spells.json#la-voie-de-paranoth` = homonyme de personne, sort différent (aucun lien).
- `MDR 04 l.231-240` **[créature statblockée·neuf]** Joncs sanguinaires — CC35 F35 E40 I60 Ag10 B23 ; Armure 1, Endurant 3, 4 Tentacules (+5) ; Spécial (Critique tranche une branche), Comportement (jusqu'à 4 cibles/5 m, Empêtré, traîné 1 m, 8 Blessures + 1 Dégât équipement à 5 m) ; Savoir (Plantes) Intermédiaire (+0) pour l'identifier — absent (`jonc sanguinaire` : 0). Traits/états réutilisés présents : `traits#armure`, `traits#endurant`, `traits#tentacules` (LDB 338-343), `etats#empetre` (LDB 168).
- `MDR 04 l.256-261` **[objet·neuf]** Grimoire de Beltran — 2 cadenas (Crochetage Difficile -20), contient 4 sorts du Domaine des Cieux — absent comme objet (sonde `beltran` : 0)
- `MDR 04 l.258` **[sort·republie]** Bouclier céruléen — présent: `spells.json#bouclier-ceruleen` (LDB 246) ; emplacement MDR à ajouter
- `MDR 04 l.259` **[sort·republie]** Ironie du Destin — présent: `spells.json#ironie-du-destin` (LDB 247) ; emplacement MDR à ajouter
- `MDR 04 l.260` **[sort·republie]** Le Premier Signe d'Amul — présent: `spells.json#le-premier-signe-d-amul` (LDB 247) ; emplacement MDR à ajouter
- `MDR 04 l.261` **[sort·republie]** Le Second Signe d'Amul — présent: `spells.json#le-second-signe-d-amul` (LDB 247) ; emplacement MDR à ajouter
- `MDR 04 l.263-265` **[objet·neuf]** « L'affaire de Lokratia » (Marek Steglitz) — lecture : +1 Augmentation en Savoir (Magick) — absent (sonde `lokratia` : 0)

(« Le Livre Céleste des Divinations » `MDR 04 l.267-269` : aucune valeur mécanique, « aucun aperçu réel de l'avenir » — non entité. Hiérotitan, Sarthorael, Rahotep, Meket, Snefre, Adebakh, Isyeni Ventdelaube, Frumm, Kohn, Wanfalke : PNJ/entités sans profil, non entités.)
Compte de la rubrique : 14 entrées neuves/modifiées listées + 4 sorts republiés = 18 lignes.

## BI — Boîte d'Initiation, Personnages

`docs/raw/sources.md:58-62` classe la BI « EXCLU des règles » (« Starter Set à ruleset simplifié divergent », « JAMAIS une source de règles ni de stats »). **Confirmé par lecture** : les fiches portent des définitions de Destin/Chance/Résilience/Détermination qui divergent du LDB (cf. BI 02 l.45-57 vs `docs/raw/4e/destin.md:177-204` : la Résilience du LDB sacrifie 1 point permanent pour « Je te renie ! »/« Je ne faillirai pas ! », la BI en fait un « choisir le résultat d'1d100 » ; la Détermination LDB = immunité Psychologie/ignorer Critique/…, la BI = supprimer 1 État/ignorer Peur/ignorer Critique 1 Round), des valeurs précalculées (sorts mineurs avec « 43 mètres », « 43 mn »), une fortune de départ en dés par secret, et des Points d'Armure par localisation précalculés. `books.json#boite-d-initiation` (l.271) la range en « Scénario ». Les entités ci-dessous sont recensées pour la complétude ; leur statut de règle reste l'exclusion de sources.md.

### 01 - À lire en premier (0)
Contenu de la boîte, présentation du jeu ; aucune entité (mentionne les « 6 Rumeurs », aides de jeu non fournies ici).

### 02 - Salundra von Drakenberg (1)
- `BI 02 l.35-225` **[prétiré·neuf]** Salundra von Drakenberg, Soldat, humaine — CC49 CT35 F36 E43 I32 Ag33 Dex28 Int37 FM46 Soc28 ; Destin 3 Chance 4 Résilience 3 Détermination 3 B15 ; talents Chanceux, Guerrier né, Lire/Écrire, Noblesse, Perspicace ; PA 1/1/1/3/1/1 (Plastron +2, Armure de cuir +1) ; Épée 62 (+4), Dague 62 (+2) ; 5 Secrets (+1d10 argent chacun, +3 Corruption ; Test de Calme…) ; fortune 1d10 pièces d'argent — absent de `pregens.json` (sondes `salundra|drakenberg|drakenburg` dans src/data projets : 0). Carrière `careers#soldat` / `soldat-5e`, espèce humaine, talents LDB présents.

### 03 - Gunnar Hrolfsson (1)
- `BI 03 l.80-222` **[prétiré·neuf]** Gunnar Hrolfsson, Tueur, nain — CC45 CT26 F38 E51 I34 Ag23 Dex38 Int28 FM52 Soc18 ; Destin 1 Chance 1 Résilience 3 Détermination 3 B18 ; Artisan (Joailler) 48, Calme 67, Résistance 63, Rés. alcool 63… ; talents Déterminé, Lire/Écrire, Sans peur (Tous), Vision nocturne ; PA 0 ; Hache 60 (+4), Dague 60 (+2) ; secrets +4d10 sous ; fortune 4d10 sous — absent (sonde `gunnar` : seul le cocher « Gunnar et Hultz » d'EDO, autre entité ; `hrolfsson` : 0). Carrière `careers#tueur`, talents présents.

### 04 - Molrella Tuilecaramel (1)
- `BI 04 l.85-229` **[prétiré·neuf]** Molrella « Molli » Tuilecaramel, Voleur, halfling — CC23 CT39 F20 E32 I43 Ag44 Dex46 Int26 FM48 Soc50 ; Destin 2 Chance 3 Résilience 3 Détermination 3 B10 ; talents Chanceux, Orientation, Résistance (Chaos), Sens aiguisé (Goût), Vision nocturne ; PA corps 1 (veste de cuir) ; Dague 23 (+2), Épée courte 23 (+3), Fronde 49 (60 m, +6, Assommante) + 12 billes, Potion de guérison (1d10 Blessures), outils de crochetage ; secrets +1d10 sous (États Exténué) — absent (sondes `molrella|tuilecaramel|molli` : 0). Carrière `careers#voleur`.

### 05 - Ferdinand Gruber (1)
- `BI 05 l.89-236` **[prétiré·neuf]** Ferdinand Gruber, Sorcier, humain — CC42 CT24 F25 E28 I32 Ag31 Dex27 Int48 FM43 Soc23 ; Destin 3 Chance 3 Résilience 3 Détermination 3 B10 ; Langue (Magick) 61 ; talents Imperturbable, Lire/Écrire, Perspicace, Sorts mineurs ; Faux 47 (+6, Dévastatrice) ; **sorts mineurs réécrits** : Fléchette (43 m, +0 dégâts + DR), Lumière (Vous, 43 mn), Choc (Touché, Assommé) ; secrets +6d10 sous, +3 Corruption — absent (sonde `ferdinand gruber|gruber` : 0). Sorts : **variante** de `spells#flechette`, `#lumiere` (LDB : durée (BFM) minutes ; BI « 43 mn » = valeur FM, non BFM), `#choc` — valeurs précalculées d'un ruleset simplifié.

### 06 - Amris Pluiedebraise (1)
- `BI 06 l.81-220` **[prétiré·neuf]** Amris Pluiedebraise, Marchand, haut elfe — CC48 CT42 F28 E28 I56 Ag48 Dex47 Int60 FM43 Soc41 ; Destin 1 Chance 1 Résilience 1 Détermination 1 B10 ; Soins aux animaux 60, Navigation 61, Perception 61, Survie en extérieur 60 ; talents Lire/Écrire, Sens aiguisé (Vision), Sixième sens, Vision nocturne ; PA 2 corps/jambes (Haubert d'écailles) ; Dague 53, Épée 53 ; Potion de guérison ; secrets +2d10 argent, +3 Corruption — absent (sondes `amris|pluiedebraise` : 0). Carrière `careers#marchand`.

### 07 - Else Sigloben (1)
- `BI 07 l.93-235` **[prétiré·neuf]** Else Sigloben, Répurgateur, humaine — CC42 CT48 F32 E45 I29 Ag28 Dex24 Int33 FM48 Soc26 ; Destin 2 Chance 2 Résilience 4 Détermination 4 B15 ; talents Déterminé, Imperturbable, Lire/Écrire, Vision nocturne ; PA 1/1/1/3/1/1 (Armure légère, Plastron) ; Pistolet ×2 56 (20 m, +8, Dévastatrice, Empaleuse, Perforante, Pistolet, Recharge 1), Dague 42, Épée 42 ; secrets +1d10 sous (Fatigué 2 h, +3 Corruption ×2) — absent (sonde `else sigloben|sigloben` : 0). Carrière `careers#repurgateur`.

### Règles propres aux fiches BI (transversales, 02-07)
- `BI 02 l.45-57` (répété 03-07) **[règle-mécanique·modifie]** Définitions Destin / Chance / Résilience / Détermination — **variante** de `docs/raw/4e/destin.md` (cf. ci-dessus) ; exclu par sources.md.
- `BI 02 l.176-186` (idem 03-07) **[règle-mécanique·neuf]** Motivation (3 propositions, regain +1 Détermination) — absent (sonde `git grep -n -i "motivation" -- src/data/*.json` : seul `activities.json#motivation` (l.1411), scène de bataille ADE II = homonyme sans lien ; `richesse|fortune de départ` : 0).
- `BI 02 l.188-200`, `l.202-214`, `l.216-218` (idem 03-07) **[règle-mécanique·neuf]** Relations du groupe ; Secrets (bonus de dés d'argent par secret) ; Fortune de départ (dés par prétiré) — absent. Conversion monétaire énoncée : 1 couronne d'or = 20 pièces d'argent = 240 sous de cuivre (`BI 02 l.220`).
Non-entités BI : 00 (index), citations, « Qui est … ? », apparence, relations narratives.

## Hors périmètre / non couvert
- ISS : 00-04 (index, couverture, crédits, sommaire, titre) lus seulement en index/sommaire ; textes complets des sorts lus mais plusieurs paragraphes d'effet tronqués à 700 caractères à l'affichage (ISS 10 l.19, 10 l.55, 11 l.59, 12 l.51, 13 l.37, 14 l.19) — NI/Portée/Cible/Durée complets, détails d'effet (jets, seuils) non relevés ; comparaison fine texte ISS 16 vs ISS 08-15 non faite (seules les quatre valeurs en-tête ont été comparées : identiques) ; comparaison du texte des règles de Domaine avec LDB/VDM faite sur `domains.json` (desc) seulement, pas contre `Source/` LDB hormis Ombres.
- ISS 06 l.9 : classification de la règle d'accès non confirmée contre `docs/vocabulaire-mecanique.md` / `docs/index-moteur.md` (non consultés dans ce lot, aucune conclusion d'absence de vocabulaire moteur n'est émise).
- BDR : 00-04 non lus ; 05-09 parcourus par titres et recherche de valeurs chiffrées, prose des accroches non relue ligne à ligne (risque : tarifs de péage ou capacités chiffrés en toutes lettres non détectés).
- MDR : 00-03 non lus (index/crédits/sommaire) ; ch.04 lu en entier sauf fins de paragraphes tronqués à 1100 caractères (l.189, l.193, l.223 : fin du coffre scellé et contenu de la tour de Beltran).
- BI : `Source/Warhammer v4 - Boite d'Initiation Personnages/` seulement ; le Livre d'Aventures, le Guide d'Ubersreik, `docs/…` autres dossiers BI listés en sources.md (`WH4_FR_BI_Livre_Aventure/`, `WH4_FR_BI_Livre_Ubersreik/`, `Boite d'Initiation WFRP 4e Edition VF/`) non lus (hors lot). Les lignes des règles transversales sont celles de 02 (répétées à l'identique en 03-07 sauf variantes de pronoms/secrets). Sections « Citations/Qui est… » non reportées.
- Réconciliation des sorts de domaine contre `projets/*` : sondes `git grep` faites sur `src/data` + `projets` ; aucune lecture des tests.

## AU2 — Aventures à Ubersreik II

Source : `Source/Warhammer v4 - Aventures a Ubersreik II/` (76 fichiers). Réf nue `AU2 NN l.X` (NN = numéro de fichier, ligne 1-based ; pour un statblock, X = ligne du titre du tableau).
Constat global de réconciliation : `git grep -n -i -E "AU2|Ubersreik II" -- src/data projets` ne trouve que l'entrée de livre (`src/data/books.json:298-301`, id `aventures-a-ubersreik-2`) et une mention de `raw.manifest.json:120` ; AUCUNE entité du catalogue ne cite AU2 en `source`. Donc tout `present`/`variante` ci-dessous = « emplacement AU2 à ajouter ».
Sondes de nom propre (`git grep -l -i -F "<nom>" -- src/data projets`) : aucun PNJ nommé d'AU2 au catalogue (Fritz, Gele, Leidtragende [seulement `names.json`], Rojas, Gutele, Boniel, Hellin, Dietgar, Specht, Blixa, Ingwer, Mittelmäss, Wanda Grimmig, Möhren, Sabrina Ghurst, Lena Stein, Bartoli, Begrin, Dieter Werner, Friedrich Müller, Gragni, Absolem Trott, Skarost, Florine, Greta Trott, Gotlinde, Hild, Palt, Sagornus). Faux positifs écartés : `creatures.json#moritz-valgeir` et `#hugo-vallonvert` (autres PNJ, autres livres), `creatures.json:14257` (« Ottokar » dans un Destin d'un autre PNJ), `careers.json` (« Lena Stein »/« Friedrich Müller » = mots dans une description).
Primitives consultées : `docs/vocabulaire-mecanique.md` / `docs/index-moteur.md` non requis (aucune conclusion d'absence de vocabulaire moteur ici ; seulement d'absence de donnée).
Créatures génériques de référence lues : `creatures.json#zombie` (LDB 330), `#squelette` (LDB 329), `#banshee` (LDB 327), `#doppelgangers` (BNO 21), `#necromancien` (guide-frenchy 516).

### 01-03 - Couverture / Crédits / Sommaire (0)
Aucune entité.

### 04 - Colis mortel (0)
Introduction narrative (résumé, « avant de commencer »). Aucune entité.

### 05 - Un temps peu clément (20)
- `AU2 05 l.23` **[créature/PNJ·neuf]** Fritz le Vif — Estafette — M5 CC36 CT27 F38 E42 I43 Ag42 Dex31 Int36 FM41 Soc36 B15 ; Ragot 61, Résistance 68, Savoir (Héraldique 62, Région 66) ; Arme (Massue) +7 — absent (carrière `messager-3` « Estafette » existe : `careerLevels#messager-3`, mais pas ce PNJ ; sonde `git grep -i "Fritz le Vif" -- src/data projets` = 0)
- `AU2 05 l.66` **[créature/PNJ·neuf]** Gele — Ancienne du fleuve — M4 CC39 CT32 F30 E43 I42 Ag43 Dex38 Int25 FM30 Soc42 B14 ; Calme 43, Corps à corps (Arme d'hast) 49 ; Arme (Hallebarde) +7 — absent (sonde `git grep -i -w "Gele" -- src/data projets` : seuls faux positifs de sous-chaîne)
- `AU2 05 l.141` **[créature/PNJ·neuf]** Rule Leidtragende — Nécromancien (Lanceur de sorts Nécromancie, Peur 1) — M4 CC35 CT32 F37 E37 I54 Ag44 Dex30 Int56 FM63 Soc21 B15 ; Calme 73, Esquive 55, Focalisation (Nécromancie) 83, Langue (Magick) 86 ; Arme (Épée) +7, Infravision, Insensible à la douleur, Lanceur de Sorts (Nécromancie), Peur 1 ; sorts : tout le Domaine de la Nécromancie (LDB p.256) en versions Carreau/Pont/Perturbant/Chute — absent (`names.json` seulement ; générique voisin `creatures.json#necromancien` guide-frenchy 516 = autres valeurs)
- `AU2 05 l.156` **[créature/PNJ·neuf]** Rojas — Esprit/Revenant (ancien diestro estalien) — M5 CC65 CT55 F45 E45 I30 Ag40 Dex30 Int25 FM55 Soc20 B17 ; Arme (Rapière) +8, Armure 2, Élite, Furtif, Immunité Psychologique, Infravision, Insensible à la douleur, Mort-vivant, Peur 2, Rapide — absent (sonde `git grep -i "Rojas" -- src/data projets` = 0 ; `creatures.json#chevalier-mort-vivant-revenant` = autre créature)
- `AU2 05 l.171` **[créature·modifie]** Zombies Jungfreud — M4 CC15 CT- F30 E20 I05 Ag10 Dex15 B10 ; Arme (Dents) +7, Fabriqué, Infecté, Infravision, Insensible à la douleur, Instable, Mort-vivant, Peur 2 — variante:creatures#zombie (LDB 330 : E30, B12, Arme improvisée +7, pas d'Infecté ; ici E20, B10, Arme (Dents), + Infecté)
- `AU2 05 l.180` **[créature·modifie]** Gardes squelettes — M4 CC35 CT25 F30 E40 I20 Ag20 Dex25 B18 ; Arme (épée) +7, Armure 2, Dur à Cuire, Fabriqué, Infravision, Insensible à la douleur, Mort-vivant, Peur 2 (sans Instable) — variante:creatures#squelette (LDB 329 : CC25 E30 B12, Instable, pas de Dur à Cuire ; ici CC35 E40 B18, + Dur à Cuire, − Instable)
- `AU2 05 l.227` **[créature/PNJ·neuf]** Sir Galleran — chevalier squelette (revenant) — M5 CC85 CT55 F55 E45 I30 Ag40 Dex30 Int25 FM55 Soc20 B18 ; Arme (Zweihänder) +10, Armure 2, Champion, Élite, Immunité Psychologique, Infravision, Insensible à la douleur, Mort-vivant, Peur 2, Rapide — absent (sonde `git grep -i "Galleran" -- src/data projets` = 0)
- `AU2 05 l.244` **[créature/PNJ·neuf]** Hugo — Ancien chevalier (gardien de la chapelle du Graal) — M4 CC39 CT14 F36 E27 I30 Ag31 Dex31 Int31 FM30 Soc39 B10 ; Arme (Épée) +7 — absent (`creatures.json#hugo-vallonvert` = homonyme halfling d'un autre livre, non confondu)
- `AU2 05 l.205` **[sort·neuf]** Invitation de Vanhel à la danse macabre — NI 16, Portée Vous, Cible Zone (BFM×100 m), Durée jusqu'au lever du jour ; relève les cadavres non sanctifiés en squelettes/zombies sous contrôle, +1 Corruption par 100 m de rayon, prend fin si le lanceur gagne Inconscient — absent (sonde `git grep -n -i -E "danse macabre|Invitation de Vanhel" -- src/data projets` = 0 ; proche non identique : `spells.json#l-appel-de-vanhel` LDB 256, NI 6, nom et valeurs différents)
- `AU2 05 l.152-154` **[objet·neuf]** Urne à tête de chacal (urne de Néhékhara) — vase canope, foyer de Magie noire ; écraser le cœur contenu lors d'un sort de Nécromancie = réussite instantanée avec +4 DR — absent (sonde `git grep -i -E "chacal|Néhékhara" -- src/data projets` = 0)
- `AU2 05 l.44-50` **[règle-mécanique·neuf]** Boîte mystère — ouverture par Test d'Intelligence Intermédiaire (+0), Accessible (+20) avec argument de Compétence ; Savoir (Magie) Intermédiaire pour déceler le sort ; briser la boîte rompt l'enchantement (alerte le nécromancien) — absent (règle de scénario)
- `AU2 05 l.52`, `l.189-193` **[règle-mécanique·neuf]** Briser la boîte / perdre le colis déclenche l'invocation (zombies par quartier, `l.213`: nombre à vaincre par quartier traversé) ; Seconde vue perçoit la chapelle « s'embraser de Dhar » — absent (règle de scénario)
- `AU2 05 l.267-278` **[règle-mécanique·neuf]** Récompenses PX (10/20/5/20/10/10/20/10/30/50 PX) — absent (barème de scénario)
- `AU2 05 l.117` **[objet·neuf]** Trésor de Leidtragende — ≈20 CO de pièces + pierres d'onyx 20 CO (`l.115-117`) ; réserve de dons de Hugo 50 CO (`l.257`) — valeurs de butin, absent
- `AU2 05 l.113`, `l.239` **[lieu·neuf]** La Danseuse émérite (navire de Gele, cales/dunette) ; Chapelle du Graal à Ubersreik (`l.234-238`, ossuaire de crânes bretonniens) — lieux sans données chiffrées (mentionnés par complétude), absent (`locations.json` ne les contient pas ; sonde `git grep -i -E "Danseuse|Chapelle du Graal" -- src/data projets` = 0)

### 06 - PNJ (8) — rappel intra-livre des statblocks de 05
- `AU2 06 l.5` **[créature/PNJ·republie]** Fritz le Vif — mêmes valeurs que 05 l.23 — absent
- `AU2 06 l.14` **[créature/PNJ·republie]** Gele — mêmes valeurs que 05 l.66 — absent
- `AU2 06 l.23` **[créature/PNJ·republie]** Rojas — mêmes valeurs que 05 l.156 (titre « Revenant » au lieu d'« Esprit ») — absent
- `AU2 06 l.30` **[créature/PNJ·republie]** Rule Leidtragende — mêmes valeurs que 05 l.141 (trait écrit « Lanceur de sorts ») — absent
- `AU2 06 l.41` **[créature·republie]** Zombies Jungfreud — mêmes valeurs que 05 l.171 — variante:creatures#zombie
- `AU2 06 l.50` **[créature·republie]** Gardes squelettes — mêmes valeurs que 05 l.180 — variante:creatures#squelette
- `AU2 06 l.59` **[créature/PNJ·republie]** Hugo — « Chevalier antique » (titre différent de 05 l.244, valeurs identiques) — absent
- `AU2 06 l.66` **[créature/PNJ·republie]** Sir Galleran — mêmes valeurs que 05 l.227 — absent

### 07 - Le Retour du Freux-pêcheur (0)
Résumé, avant de commencer, extrait de roman. Aucune entité.

### 08 - Contexte (0)
Récit (Freux-pêcheur oiseau/légende, roman). Pas de valeur mécanique. Aucune entité.

### 09 - La famille von Bruner (1)
- `AU2 09 l.43` **[créature/PNJ·neuf]** Moritz — Serviteur (Argent 3) — M4 CC35 CT30 F25 E35 I40 Ag35 Dex35 Int40 FM40 Soc35 B12 ; Athlétisme 40, Conduite d'attelage 40, Discrétion (Urbaine) 40, Escalade 40, Esquive 40, Intuition 45, Marchandage 65, Perception 50, Ragot 40, Résistance 45 ; Talents Destinée, Insignifiant, Lire/Écrire, Savoir-vivre (Nobles, Serviteurs) ; Arme (Dague) +4 ; 1d10 pistoles d'argent — absent (homonyme de nom seulement : `creatures.json#moritz-valgeir`)

### 10 - Rencontre avec Gutele (3)
- `AU2 10 l.27` **[créature/PNJ·neuf]** Gutele von Bruner — Héritier (Or 1) — M4 CC35 CT40 F35 E35 I35 Ag40 Dex30 Int35 FM35 Soc40 B12 ; Compétences dont Corps à corps (Escrime) 55, Projectiles (Poudre noire) 55 ; Talents Chanceux, Destinée, Fuite !, Lire/Écrire, Noblesse, Savoir-vivre (Nobles) ; À distance (Pistolet) +8 (20), Arme (Rapière) +7, Armure (Corps, Bras, Jambes) 1 ; possessions « en tant que Freux-pêcheur » (pistolet 12 munitions, bijoux 1d10 CO…) — absent (carrière `noble-1`/`noble-5e-1` « Héritier » existe)
- `AU2 10 l.42` **[créature/PNJ·neuf]** Boniel von Bruner — Héritier (Or 1) — M4 CC30 CT35 F30 E35 I35 Ag35 Dex30 Int40 FM30 Soc35 B12 ; Chevaucher (Cheval) 40, Corps à corps (Escrime) 31, Musicien (Luth) 50, Subornation 50… ; Talents Destinée, Lire/Écrire, Noblesse, Savoir-vivre (Nobles) ; À distance (Pistolet) +8 (20), Arme (Rapière) +7 — absent
- `AU2 10 l.15` **[règle-mécanique·neuf]** Contrat de Gutele : 1 couronne/jour + bonus 10 couronnes si le bandit est capturé vivant — tarif de scénario, absent

### 11 - Les victimes (0)
Témoignages et liste des attaques (l.65-75, liste narrative). Aucune valeur mécanique. Aucune entité.

### 12 - En route pour Sigmartempel (4)
- `AU2 12 l.29` **[créature/PNJ·neuf]** Les Corbillats (jeunes paysans) — M4 CC35 CT30 F35 E35 I30 Ag35 Dex30 Int30 FM30 Soc30 B12 ; Corps à corps (Base 45, Armes d'hast 50), Projectiles (Poudre noire) 40 ; À distance (Tromblon) +8 (20), Arme (Massue +7, Lance +7), Préjugé (Nobles) ; tromblon 3 munitions, 1d10 sous de cuivre — absent
- `AU2 12 l.80-82` **[objet/drogue·republie]** Mystracine (plants à l'auberge du Griffon et du Marteau) ; Test de Force Mentale Intermédiaire (+0) pour résister à la cueillette chez un consommateur régulier — present:trappings#mystracine (LDB 307) + règle de scénario locale (Test FM), emplacement AU2 à ajouter
- `AU2 12 l.180` **[service·neuf]** Perpugilliam « Péri » Maurer — avocate halfeline, conseil juridique ; épargne les Tests du procès si un avocat est engagé (`l.164`) — sans profil chiffré, absent (règle locale : récompense en allègement de Tests)
- `AU2 12 l.124` **[règle-mécanique·neuf]** Embuscade au Freux-pêcheur : Test opposé Intermédiaire (+0) pour les deux partis, Complexe (–10) pour Gutele costumée — règle de scénario, absent
- `AU2 12 l.88`, `l.100` **[règle-mécanique·neuf]** Trappe pourrie (Perception Accessible +20 pour la remarquer), tonneau caché cave (Perception Difficile –20) — règles de lieu de scénario, absent
- `AU2 12 l.58` **[lieu·neuf]** Auberge ruinée Le Griffon et le Marteau (potence, guérite, écurie, cave) — plan de scénario, sans données chiffrées au sens `locations.json`, absent

### 13 - Répercussions (1)
- `AU2 13 l.29-40` **[règle-mécanique·neuf]** Récompenses PX (50/25/25/25/10/10/10/10) — barème de scénario, absent

### 14-15 - Troubles en double / Avant de commencer (1)
- `AU2 15 l.35` **[règle-mécanique·neuf]** Karstadt-Stampf : Test de Savoir (Région/Politique) Accessible (+20) ou Savoir (Héraldique) Intermédiaire (+0) = renseignements de famille — absent (règle locale d'information)

### 16 - La maison Karstadt (2)
- `AU2 16 l.15-19` **[lieu·neuf]** Manoir Karstadt (labyrinthe de haies 3,5 m, grande salle, aile est/ouest, grenier) — plan de scénario, absent
- `AU2 16 l.41` **[règle-mécanique·neuf]** Autel de Khaine au grenier (treize pouces, dague serpentine) : Test Intermédiaire (+0) de Guérison/Pistage/Savoir pour dater les pouces ; Succès Impressionnant (4 DR) — absent

### 17 - Les suspects insolites (13)
- `AU2 17 l.19` **[créature/PNJ·modifie]** Brandt/Brunhilde — Doppelgänger (Argent 5/0) — M4 CC40 CT30 F40 E40 I30 Ag33 Dex33 Int39 FM35 Soc10 B15 ; Arme +4, Doppelgänger, Effrayé (Feu), Immunité Psychologique, Taille (Moyenne) — variante:creatures#doppelgangers (BNO 21 : E30 Ag35 Dex35 Int40 B16 ; ici E40 Ag33 Dex33 Int39 B15)
- `AU2 17 l.26` **[trait·republie]** Doppelgänger — +5 DR en Test étendu de Perception, 2 Rounds pour prendre la forme, Intuition Difficile (–20) pour les proches ; AU2 précise « créature à l'apparence humaine de Taille Moyenne » (BNO : « n'importe quel être humain de taille moyenne ») — present:traits#doppelganger (BNO 6), mêmes valeurs ; emplacement AU2 à ajouter
- `AU2 17 l.15-18` **[objet·neuf]** La Lame sans nom — dague serpentine consacrée à Khaine : Atout Empaleuse ; Défaut Dangereuse si le porteur n'a pas tué au nom de Khaine ce mois ; arme Magique — absent (sonde `git grep -i "Lame sans nom" -- src/data projets` = 0 ; qualités `qualities#empaleuse`, `#dangereuse`, `#magique` existent)
- `AU2 17 l.53` **[créature/PNJ·neuf]** Lucius Karstadt-Stampf — Noble poète (Or 1) — M4 CC25 CT30 F25 E30 I30 Ag35 Dex33 Int35 FM35 Soc35 B11 ; Charme 40, Divertissement (Poésie) 40, Esquive 45, Savoir (Tragédies épiques) 45 ; Talents Baratiner, Lire/Écrire, Orateur ; Traits Effrayé (Mère), Nerveux ; ignore les effets du Statut aux Tests sociaux (`l.66`, règle locale) — absent
- `AU2 17 l.72` **[créature/PNJ·neuf]** Hellin Karstadt-Stampf — Prince marchand (Or 3) — M4 CC27 CT31 F25 E33 I60 Ag30 Dex37 Int73 FM48 Soc58 B12 ; Évaluation 81, Intuition 76, Langue (Guilde) 77, Marchandage 68, Perception 80, Savoir (Région) 80, Subornation 62… ; Talents Lire/Écrire, Négociateur, Savoir-vivre (Guilde, Nobles) ; bijoux 100 CO — absent
- `AU2 17 l.91` **[créature/PNJ·neuf]** Dietgar Horstmann — Valet/majordome (Argent 5) — M4 CC40 CT40 F35 E35 I35 Ag35 Dex40 Int30 FM30 Soc35 B15 ; Talents Coopératif, Infatigable, Prévoyant, Savoir-vivre (Serviteurs) ; Arme +5, Endurant — absent
- `AU2 17 l.108` **[créature/PNJ·neuf]** Josef Specht — Assassin (Or 1), adepte de Khaine — M4 CC83 CT68 F53 E53 I57 Ag57 Dex55 Int39 FM62 Soc48 B21 ; Corps à corps (Base) 90, Discrétion (Urbaine) 72, Esquive 81, Pistage 81, Projectiles (Lancer) 80… ; À distance +7 (10), Arme (Épée) +9, Armure (Veste de cuir) 1, Champion, Insensible à la douleur, Vision nocturne ; garrot, 10 couteaux de lancer — absent
- `AU2 17 l.127` **[créature·neuf]** Valets de pied et femmes de chambre (Argent 1) — M4 CC27 CT25 F30 E35 I38 Ag35 Dex35 Int30 FM35 Soc40 B12 ; Talent Insignifiant ; Arme +5 — absent
- `AU2 17 l.136` **[créature·neuf]** Gardes (Argent 2) — M4 CC40 CT30 F35 E35 I35 Ag30 Dex30 Int30 FM30 Soc25 B12 ; Corps à corps (Base) 50 ; Arme +7, Armure 3 — absent (génériques voisins `creatures#garde-du-village`, valeurs non comparées ligne à ligne : classé absent faute d'égalité de nom)
- `AU2 17 l.145` **[créature·neuf]** Palefreniers et jardiniers (Argent 1) — M4 CC30 CT30 F40 E40 I38 Ag30 Dex30 Int30 FM30 Soc30 B15 ; Athlétisme 40, Corps à corps (Base) 35 ; Arme +7 (fourches) — absent
- `AU2 17 l.9-13` **[règle-mécanique/religion·republie]** Khaine, dieu du Meurtre — Test Savoir (Théologie) Facile (+40) ou Savoir (Région) Intermédiaire (+0) pour identifier l'autel ; culte interdit — present:gods#khaine (emplacement AU2 à ajouter pour la règle d'identification)

### 18-21 - Partie 1 / 2 / 3 / Copier-coller (4)
- `AU2 20 l.15-35` **[règle-mécanique·neuf]** Plaidoyer devant Hellin : points d'arguments (+/-1, +2 bras tranché, –1 marque de Dietgar) puis Résultats (<0 / 0 / 1–2 / ≥3) — absent
- `AU2 20 l.73-75` **[règle-mécanique·neuf]** Poursuite de Brandt : Distance de départ 6 (renvoi LDB p.166 = règle `regles#poursuite` déjà au catalogue), Tests opposés Discrétion/Perception — renvoi à règle existante, scénario local seulement
- `AU2 19 l.11-15` **[règle-mécanique·neuf]** Fouille de la chambre de Brunhilde par DR de Perception Accessible (+20) : 0 DR / 1 DR (boîte : 34/27, pendentif argent 20/-) / 2 DR (robe sanglante) — absent
- `AU2 21 l.27-33` **[règle-mécanique·neuf]** Récompenses PX (50-75 / 50 / 50 / 25 / 20 / 15 / 10) — barème de scénario, absent

### 22-23 - Bénédiction sanglante / Résumé (0)
Titre et résumé narratif. Aucune entité.

### 24 - Le démon de minuit (11)
- `AU2 24 l.71` **[créature/PNJ·neuf]** Blixa — démon déchu (forme de chien noir) — M5 CC35 CT– F20 E20 I30 Ag30 Dex– Int30 FM70 Soc45 B11 ; Arme +5, Foulée, Lanceur de Sorts (Slaanesh), Magique, Pisteur, Taille (Petit), Vision nocturne ; sorts Consentement, Excrétions incontrôlables — absent (traits `foulee`, `pisteur`, `magique`, `lanceur-de-sorts`, `taille` présents ; sonde `git grep -i "Blixa" -- src/data projets` = 0)
- `AU2 24 l.110` **[créature/PNJ·neuf]** Ingwer — démon déchu (forme de chat) — M5 CC45 CT– F20 E10 I35 Ag45 Dex– Int30 FM70 Soc45 B9 ; Arme +5, Bond, Foulée, Lanceur de Sorts (Slaanesh), Magique, Pisteur, Taille (Petit), Vision nocturne ; sorts Consentement, Torpeur soporifique — absent (`traits#bond` présent)
- `AU2 24 l.125` **[créature/PNJ·neuf]** Béatrice Mittelmäss — démon déchu (forme de femme d'âge mûr) — M4 CC24 CT23 F23 E33 I31 Ag31 Dex32 Int30 FM70 Soc45 B15 ; Arme +5, Lanceur de Sorts (Slaanesh, Sorcellerie), Magique, Vision nocturne ; sorts Consentement, Horreur obsédante, Malédiction de douleur paralysante, Malédiction de malchance, Mauvais œil — absent
- `AU2 24 l.80` **[sort·neuf]** Excrétions incontrôlables — NI 6, Portée (FM) m, Cible 1, Durée (BFM) Rounds ; d10 – BFM symptômes (Convulsions, Toux/éternuements, Fièvre, Intoxication alimentaire, Nausées), fin du sort = guérison des États — absent (sonde `git grep -i -E "Excr[ée]tions" -- src/data projets` = 0)
- `AU2 24 l.92` **[sort·neuf]** Torpeur soporifique — NI 6, Portée 2×(FM) m, Cible 1, Durée (BFM) Rounds ; d10 – BFM États Exténué, si > BFM la cible s'endort comme sous Sommeil — absent (sonde `git grep -i "Torpeur sopor" -- src/data projets` = 0 ; `spells#sommeil` présent, cité en renvoi)
- `AU2 24 l.132` **[sort·republie]** Sorts connus du Trio : Consentement, Horreur obsédante, Malédiction de douleur paralysante, Malédiction de malchance, Mauvais œil — present:spells#consentement, #horreur-obsedante, #malediction-de-douleur-paralysante, #malediction-de-malchance, #mauvais-oeil (emplacement AU2 à ajouter ; usage par créature, pas redéfinition)
- `AU2 24 l.39-63` **[règle-mécanique·neuf]** Restrictions de Slaanesh (6 interdits du Trio : pas d'interaction directe avec Lena, violence seulement en légitime défense, apparence mortelle, pas d'aide des cultes, motivation divertissante, souiller les justes) — règle de scénario, absent
- `AU2 24 l.17-27` **[table·neuf]** Chronologie des meurtres (5 victimes/dates/lieux) — table narrative de scénario, absent
- `AU2 24 l.19` **[règle-mécanique·neuf]** Calendrier de départ fixé (Marktag 31 Vorgeheim 2512 CI) — absent
- `AU2 24 l.130` **[état/domaine·neuf]** Domaine de magie « Slaanesh » (trait Lanceur de Sorts (Slaanesh)) — absent comme Domaine : sonde `git grep -n -i "slaanesh" -- src/data/domains.json` = 0 (existent `gods#slaanesh`, `groups#slaanesh`, `domains#sorcellerie`)
- `AU2 24 l.134` **[règle-mécanique·neuf]** Tactiques du Trio (consignes d'emploi) — sans valeur chiffrée, non comptée

### 25 - Mener l'enquête (3)
- `AU2 25 l.65-70` **[table·neuf]** Les actions de Blixa (d10 : 1 = devant les PJ, Perception Intermédiaire +0 ; 2–9 ailleurs ; 10 = derrière, suit à distance) — absent
- `AU2 25 l.74-82` **[règle-mécanique·neuf]** Se faire des amis et influencer les PNJ (Succès Impressionnant précoce = PNJ conquis ; Intimidation = un cran de difficulté en plus ; Subornation par don caritatif) — règle locale d'interrogatoire, absent
- `AU2 25 l.94-140` **[objet·neuf]** Documents à distribuer (« Recherché ! », Trakt de la Vérité Totale d'Ottokar) — aides de jeu sans valeur mécanique, non comptées

### 26 - À l'auberge Le Loup et le Hobgobelyn (1)
- `AU2 26 l.11` **[créature/PNJ·neuf]** L'Onnête Ottokar Johanson — Fauteur de troubles (Bronze 3) — M4 CC32 CT37 F47 E38 I35 Ag38 Dex59 Int51 FM54 Soc49 B15 ; Art (Écriture) 65, Métier (Imprimeur) 65… ; Talents Bricoleur, Destinée, Ergoteur, Infatigable, Lire/Écrire, Négociateur, Perspicace, Très fort — absent (carrière « Fauteur de troubles » : à vérifier `careerLevels`, non sondé ; PNJ lui-même `git grep -i Ottokar` : faux positif unique `creatures.json:14257`)
- (même chapitre) récompense du Grand Temple de Sigmar : 60 couronnes pour le meurtrier de Klein Calvin (`l.70`) — valeur de scénario, absent

### 27 - Les prémonitions de Wanda Grimmig (2)
- `AU2 27 l.19` **[créature/PNJ·neuf]** Wanda Grimmig — Prêtre de Morr (Argent 1) — M4 CC30 CT31 F32 E36 I42 Ag38 Dex31 Int53 FM40 Soc45 B13 ; Charme 55, Prière 50, Savoir (Théologie) 63… ; Talents Affable, Baratiner, Béni (Morr), Destinée, Invocation (Morr), Lire/Écrire, Perspicace, Studieux — absent
- `AU2 27 l.11` **[règle-mécanique·neuf]** Engagement de Wanda : 10 pistoles/jour comme gardes du corps ; tests de Charme (Complexe –10 / Difficile –20 / Très Difficile –30) pour obtenir ses prémonitions (`l.45-71`) — absent

### 28 - Pas de pitié pour Katherine Hartung (1)
- `AU2 28 l.31-39` **[règle-mécanique·neuf]** Scène de crime au Temple de Shallya (Savoir (Science) Difficile –20, Perception Intermédiaire +0, indices) — règles d'enquête de scénario, absent

### 29 - Poursuivre l'enquête (2)
- `AU2 29 l.23` **[créature/PNJ·neuf]** Jacob Möhren — Prêtre guerrier de Sigmar (Argent 2) — M4 CC48 CT33 F37 E39 I29 Ag33 Dex33 Int30 FM38 Soc40 B12 ; Corps à corps (Base) 58, Commandement 50, Prière 50… ; Talents Affable, Béni (Sigmar), Destinée, Guerrier né, Lire/Écrire, Savoir-vivre (Cultistes) ; deux États Exténué (dépression), Guérison Difficile (–20) pour diagnostiquer ; Béni inutilisable avant pénitence — absent
- `AU2 29 l.32` **[état·republie]** États Exténué ×2 appliqués à un PNJ — present: état Exténué (usage, non redéfini)

### 30-31 - Orphelinat du Parc de la Victoire / Mort sur les quais (2)
- `AU2 30 l.75` **[règle-mécanique·neuf]** Charme Très Difficile (–30) pour interroger les enfants — règle de scénario, absent
- `AU2 31 l.21-25` **[règle-mécanique·neuf]** Ragot Complexe (–10), Facile (+40) pour les PJ du Langage des voleurs ; Charme Complexe (–10) — règle de scénario, absent

### 32 - Le Marteau Tordu (2)
- `AU2 32 l.19` **[créature·neuf]** La clique de Klep (voleurs) — M4 CC40 CT30 F30 E30 I40 Ag40 Dex30 Int30 FM30 Soc30 B12 ; Arme +7, Armure 1, Haine (Mouchards), Langue (Langage des voleurs), Préjugé (Fouineurs, Snobs) — absent (générique voisin `creatures#voleur` non égal)
- `AU2 32 l.26-32` **[règle-mécanique·neuf]** Sorcellerie au Marteau Tordu : bruit de la taverne couvre l'incantation de Béatrice — règle locale de discrétion, absent

### 33 - La Lune Rouge (0)
Interrogatoire (Jared) sans valeur mécanique. Aucune entité.

### 34 - La Chapelle d'Ulric (1)
- `AU2 34 l.13` **[créature/PNJ·neuf]** Arnulf et Gunther — Chevaliers grisonnants du Loup Blanc — M4 CC45 CT30 F45 E40 I25 Ag20 Dex25 Int30 FM45 Soc30 B16 ; Corps à corps (Base 65, Cavalerie 55, Escrime 55, Parade 50)… ; Talents Chanceux, Guerrier né, Infatigable 2, Noblesse, Porte-bouclier, Suborneur, Tireur de précision… ; Arme +8, Armure 3, Préjugé (…) — absent (sonde `git grep -i Arnulf` = `names.json` seulement)

### 35-36 - Pension de Rugger / La Maison du Pont (1)
- `AU2 35 l.9` **[service·neuf]** Pension de Rugger — couche en salle commune 3 sc/nuit ; chambre double privée 6 sc/nuit (auberge la moins chère d'Ubersreik) — tarif d'hébergement, absent (sonde `git grep -n -i "Rugger" -- src/data` : à comparer aux tarifs `trappings`/Ubersreik, non lu)

### 37 - Conclure l'enquête (3)
- `AU2 37 l.13` **[créature/PNJ·neuf]** Sabrina Ghurst — Garde du corps humain — M4 CC49 CT36 F48 E45 I38 Ag40 Dex35 Int39 FM40 Soc22 B16 ; Corps à corps (Base) 69, Esquive 55, Intimidation 63, Projectiles (Arc) 46 ; Arme +8, Armure 2, Préjugé — absent
- `AU2 37 l.89` **[créature/PNJ·neuf]** Lena Stein — Troubadour (Argent 3) — M4 CC41 CT40 F44 E34 I57 Ag42 Dex54 Int32 FM41 Soc32 B17 ; Musicien (Luth) 64, Escamotage 64, Perception 77, Représentation (Danse) 57… ; Talents Attirant, Baratiner, Destinée, Dur à Cuire, Nomade, Orateur, Saut carpé, Savoir-vivre (Nobles) ; Arme +6, Préjugé — absent
- `AU2 37 l.102` **[objet·neuf]** Le Cistre de Slaanesh — oint du sang de six religieux dévots depuis l'avant-dernier Geheimnisnacht : +3 DR aux Tests de Musicien (Luth) ; compte comme source mineure de Corruption — absent (sonde `git grep -i "Cistre de Slaanesh" -- src/data projets` = 0)
- `AU2 37 l.76-81` **[table·neuf]** Quand le marteau tombe (issue selon nb de membres du Trio restants : 3/2/1/0 → Möhren tué, Lena blessée critique ×2, appréhendée, ou Möhren tue Lena) — absent

### 38-40 - L'or des montagnes grises / Avant de commencer / Résumé (0)
Introduction narrative. Aucune entité.

### 41 - Les arnaqueurs (3)
- `AU2 41 l.7` **[créature/PNJ·neuf]** Johanna Bartoli — Rançonneur humain (Bronze 5) — M4 CC45 CT30 F40 E40 I30 Ag30 Dex30 Int30 FM30 Soc30 B15 ; Corps à corps (Bagarre 55, Base 60), Intimidation 50, Langue (Tiléen) 35 ; Arme +8, Armure 1 — absent
- `AU2 41 l.16` **[créature/PNJ·neuf]** Begrin Belbaksson du clan Harataki — Voleur nain (Bronze 3) — M3 CC45 CT30 F30 E40 I40 Ag30 Dex30 Int30 FM55 Soc25 B16 ; Athlétisme 40, Discrétion (Urbaine) 40, Escalade 40, Esquive 40 ; À distance +9 (60), Arme +7 — absent
- `AU2 41 l.51` **[créature/PNJ·neuf]** Dieter Werner — Arnaqueur humain (Argent 2) — M4 CC25 CT25 F30 E30 I40 Ag30 Dex35 Int35 FM35 Soc45 B12 ; Charme 60, Divertissement (Interprétation) 55, Escamotage 45… ; Talents Lire/Écrire, Menteur, Négociateur ; Arme +5 ; sacoche 23 pistoles, nécessaire de déguisement, outils de crochetage — absent

### 42 - La cible (2)
- `AU2 42 l.19` **[créature/PNJ·neuf]** Friedrich Müller — Entrepreneur humain extraordinaire — M4 CC25 CT25 F30 E30 I38 Ag30 Dex30 Int25 FM30 Soc40 B12 ; Charme 50 ; Effrayé (Dur labeur) — absent
- `AU2 42 l.60` **[créature/PNJ·neuf]** Gragni Gelrikssnev — Batelier (Argent 2), nain — M3 CC40 CT30 F40 E50 I35 Ag25 Dex30 Int30 FM50 Soc20 B19 ; Arme (Improvisée) +5 — absent

### 43 - Achat du matériel (3)
- `AU2 43 l.47` **[créature·neuf]** Groupe de nains (foule du clan Harataki) — M3 CC50 CT30 F40 E45 I25 Ag20 Dex30 Int30 FM50 Soc20 B85 ; Arme (Improvisée) +5, Nuée — absent (trait `nuee` présent ; entité « groupe » traitée comme une seule entité en Poursuite, Distance de départ 1)
- `AU2 43 l.19` **[objet/service·neuf]** Équipement de montagne (vêtements chauds Pratiques et Solides, outils d'escalade, lanternes) ; jusqu'à 10 pistoles de matériel de camping offert ; boutique de Gudrum — sans prix unitaire, absent
- `AU2 43 l.56-66` **[règle-mécanique·neuf]** Poursuite contre les nains (Distance de départ 1 ; Athlétisme Facile +40 pour escalader ; Dressage / Emprise sur les animaux / Intimidation Accessible +20 dans la cour) — règles de scénario sur `regles#poursuite` existante, absent côté scénario

### 44-45 - La rançon / Résolution (2)
- `AU2 44 l.11` **[règle-mécanique·neuf]** Rançon 100 pistoles d'argent (Todburgstrasse) ; Intuition vs Intimidation de Johanna (2 DR) — valeur de scénario, absent
- `AU2 45 l.9-19` **[règle-mécanique·neuf]** Paie finale 5 pistoles chacun + Récompenses PX (100-150, 50, 25/escroc, 15, 10) — barème de scénario, absent

### 46-54 - Guide de Roche Noire (introduction, histoire, géographie, lieux) (3)
- `AU2 48 l.19-81` **[lieu·neuf]** Chronologie du duché de Roche Noire (–650 CI … 2512 CI) — chronologie narrative, sans valeur mécanique, non comptée
- `AU2 52 l.15` **[lieu·neuf]** Duché de Roche Noire — environ 20 milles de diamètre, mines de fer et de charbon, rivières Elster/Ruhig — présentation géographique ; `locations.json` n'a pas ce duché (`git grep -n -i "Roche Noire" -- src/data/locations.json` : mention dans la description d'Ubersreik uniquement) — absent
- `AU2 53 l.31-86` **[table·neuf]** Accroches par route/rivière (Charbon et conjurations, La pomme de la discorde, Une lettre de marque, Le prix du troll, Têtards et patrouilleurs, Chuchotis mortels) — listes narratives de scénario sans valeur chiffrée, non comptées

### 55 - Alteberg (3)
- `AU2 55 l.29` **[créature/PNJ·neuf]** Capitaine Absolem Trott — Capitaine mercenaire humain — M4 CC54 CT35 F51 E51 I28 Ag32 Dex35 Int28 FM41 Soc29 B19 ; Corps à corps (Deux-mains 67)… ; Talents Charge berserk, Coude-à-coude, Infatigable 2, Maîtrise du combat, Vigilance… ; Arme (Coup-de-poing +7, Marteau de guerre +11), Armure (Cotte de mailles et Chausses) 2 — absent
- `AU2 55 l.46` **[créature/PNJ·neuf]** Vidar Skarost, thane d'Horvenghaast — Chef mercenaire humain (Argent 5) — M4 CC48 CT31 F42 E47 I37 Ag41 Dex35 Int31 FM36 Soc40 B15 ; Talents Ambidextre, Combat déloyal, Combat instinctif, Combattant au contact, Mâchoires d'acier, Maniement de deux armes, Menaçant, Renversement ; Arme (Haches) +8, Armure (Plastron) 3 — absent (tous les talents présents au catalogue, sondés dans l'index)
- `AU2 55 l.61-77` **[groupe/faction·neuf]** Maraudeurs de Trott (compagnies : Mangeurs d'hommes d'Ulfug, Compagnons de Fullagar, Sabres de la Gloire, Lances frontalières de la Main Noire, Compagnie Nuvala, Agbeiten Armbrustschützen, Redoutables tueurs d'hommes, Jumeaux des Feux de l'enfer) — liste narrative d'unités sans profil ; aucune notion « réservé à X » ; absent de `groups.json` (sonde `git grep -i "Maraudeurs de Trott" -- src/data projets` = 0)

### 56 - Mine de Roche Noire (2)
- `AU2 56 l.29-81` **[règle-mécanique/glossaire·neuf]** Argot des mines (adit, brog, brynman… wulthman : 25 termes) — glossaire de vocabulaire, sans valeur mécanique, absent
- `AU2 56 l.55` **[maladie·neuf]** Grisou noir (gaz mortel et maladie pulmonaire des mineurs) ; « mauvaise toux » (`l.17-19`) — mentions sans profil de maladie, non comptées en entité (sonde `git grep -n -i "grisou" -- src/data projets` non lancée)

### 57 - Crête de Nagel (0)
Territoire des hommes-bêtes Sabot-Tempête (≈40) — narratif sans profil. Aucune entité.

### 58 - Oberteufel (1)
- `AU2 58 l.11` **[mutation·neuf]** Klaus Laufft — répurgateur retraité mutant (pieds en nageoires à écailles argentées) — mutation sans profil ni règle, non comptée comme entité

### 59 - Flussberg (1)
- `AU2 59 l.29` **[créature/PNJ·modifie]** Abbesse Mathild — Banshee — M6 CC40 CT- F45 E40 I35 Ag30 Dex30 Int45 FM45 Soc25 B16 ; Corps à corps (Base) 60, Perception 50, Savoir (Théologie) 65 ; Arme (symbole souillé de Sigmar) +8, Éthéré, Haine (Jungfreud, Sigmarites), Hurlement fantomatique, Infravision, Instable, Mort-vivant, Rage, Terreur 4, Vol 20 — variante:creatures#banshee (LDB 327 : CC30 F30 E30 I20 Ag30 FM40 Soc20 B13, Terreur 3, sans Haine/Rage/Vol/Compétences) ; traits `ethere`, `hurlement-fantomatique`, `rage`, `vol`, `terreur`, `instable`, `mort-vivant`, `infravision` présents

### 60-61 - Ermitage / Veloren (0)
Lukas l'ermite et Veloren : narratif, sans profil. Aucune entité.

### 62 - Château de Neufaljung (1)
- `AU2 62 l.9-11` **[objet·neuf]** Encre de Neufaljung (encre à reflets verdâtres, ossements calcinés) — aucune valeur de prix ni règle (non comptée comme objet mécanique)

### 63-64 - Ailes Dyrath / Haleth (1)
- `AU2 64 l.13` **[objet·neuf]** Tablette d'obsidienne (focus slaan, protégée par un crapaud d'obsidienne) — objet d'intrigue sans règle chiffrée, non compté

### 65 - Les résidents (8)
- `AU2 65 l.21` **[créature/PNJ·neuf]** Graf Sigismund von Jungfreud — Noble Seigneur humain — M4 CC44 CT40 F37 E38 I31 Ag35 Dex35 Int39 FM41 Soc34 B13 ; Corps à corps (Escrime 64, Parade 74)… ; Talents Destinée, Intrigant, Lire/Écrire, Noblesse, Présence imposante, Savoir-vivre (Nobles), Suborneur ; Arme (Rapière) +7 — absent (carrière `noble-4` « Noble Seigneur » existe)
- `AU2 65 l.80` **[créature/PNJ·neuf]** Dame Florine Heine-Jungfreud — Magnat humain (Or 5) — M4 CC25 CT30 F29 E35 I35 Ag30 Dex30 Int42 FM35 Soc41 B11 ; Charme 62, Savoir (Averland 62, Héraldique 52, Reikland…) ; Talents Attirant 2, Destinée, Négociateur, Noblesse, Noctambule… ; Arme (Rapière) +6 ; réserve secrète de 500 couronnes d'or — absent
- `AU2 65 l.99` **[créature/PNJ·neuf]** Sigismund le Jeune — Noble humain (Or 3) — M4 CC35 CT35 F34 E30 I40 Ag30 Dex30 Int26 FM25 Soc29 B11 ; Arme (Épée) +7, Armure (Cotte et chausses de mailles) 2, Bouclier 2 — absent
- `AU2 65 l.130` **[créature/PNJ·neuf]** Dame Greta Trott — Noble humain, ancien diplomate (Or 3) — M4 CC34 CT41 F29 E34 I41 Ag32 Dex35 Int52 FM55 Soc41 B13 ; Calme 65, Charme 62, Langue (Tiléen) 62… ; Talents Attirant, Baratiner, Chanceux, Intrigant, Menteur, Noblesse, Suborneur… ; Arme (Dague) +4 — absent
- `AU2 65 l.165` **[créature/PNJ·neuf]** Dame Gotlinde von Jungfreud — Magnat humain (Or 5), burgravine — M4 CC24 CT30 F25 E28 I35 Ag32 Dex33 Int41 FM65 Soc24 B12 ; Intimidation 55, Langue (Khazalid) 41, Musicien (Clavecin) 42, Savoir (Fauconnerie 61…) ; Talents Destinée, Lire/Écrire, Noblesse, Savoir-vivre (Nobles) ; faucon dressé Sigward — absent
- `AU2 65 l.188` **[créature/PNJ·neuf]** Dame Hild von Jungfreud — Soldat, ancien noble (Or 3), Maréchal de Roche Noire — M4 CC51 CT33 F38 E41 I38 Ag39 Dex28 Int34 FM35 Soc33 B18 ; Corps à corps (Base 66, Escrime 61, Parade 60)… ; Talents Dur à Cuire, Infatigable, Noblesse, Savoir-vivre (Nobles, Soldats) ; Arme (Épée) +7, Armure (Plate et Maille) 3 — absent
- `AU2 65 l.215` **[créature/PNJ·neuf]** Maximillian Palt — Régisseur humain (Or 1) — M4 CC28 CT33 F41 E38 I29 Ag31 Dex33 Int41 FM38 Soc25 B13 ; Soin aux animaux 56, Savoir (Reikland) 51… ; Talents Escroquer, Insignifiant, Obstiné, Résistance (Poison), Savoir-vivre (Nobles, Serviteurs) ; 3d10 pistoles d'argent — absent (talent `resistance` LDB 144, argument « Poison » : emploi ordinaire)
- `AU2 65 l.248` **[créature/PNJ·neuf]** Leo Sagornus — Espion humain (Argent 3) — M4 CC34 CT32 F35 E38 I41 Ag42 Dex41 Int52 FM38 Soc56 B12 ; Charme 66, Métier (Empoisonneur) 66, Marchandage 66, Ragot 66… ; Talents Baratiner, Discret, Identité Secrète, Lire sur les lèvres, Sociable ; Arme simple (Épée) +7 — absent

### 66 - Complots et intrigues (0)
Complots, alliés et ennemis (baronne von Böhrn, Grodni Sûrmarteau, Temple du Loup Gris, Maison Holswig-Schliestein, Guilde des Marchands…) : prose narrative, sans profil ni valeur ; factions mentionnées non « au sens `groups.json` ». Aucune entité.

### 67-72 - Ubersreik et l'Ennemi intérieur (L'Ennemi dans l'Ombre / Mort sur le Reik / Le Pouvoir derrière le Trône / Le Rat Cornu / L'Empire en Ruines) (0)
Répercussions de campagne en prose (réfugiés de Bögenhafen, héritage von Wittgenstein, etc.). Aucune valeur mécanique. Aucune entité.

### 73-75 - Index / Aides de jeu / Quatrième de couverture (0)
`73` index alphabétique (aucune entité). `74` reprend les documents distribués de 05/25 (lettre de Gele, journal de Gutele, affiche « Recherché ! », tract d'Ottokar) : prose sans valeur mécanique. `75` quatrième de couverture. Aucune entité.

## Synthèse (comptes d'entités mécaniques inventoriées, hors doublons de ch. 06 et hors éléments « non comptés »)

| Type | neuf | modifié | republié | catalogue |
|---|---|---|---|---|
| Créature/PNJ statblocké | 43 | 0 | 0 | absent 43 |
| Créature générique modifiée (zombie, squelette, banshee, doppelgänger) | 0 | 4 | 0 | variante 4 |
| Créature/PNJ rappel intra-livre (ch. 06) | 0 | 0 | 8 | absent 6, variante 2 |
| Sort | 3 | 0 | 0 | absent 3 (Invitation de Vanhel, Excrétions incontrôlables, Torpeur soporifique) |
| Sort republié (usage) | 0 | 0 | 5 | present 5 |
| Trait | 0 | 0 | 1 | present 1 (Doppelgänger) |
| Objet (urne, Lame sans nom, Cistre) | 3 | 0 | 1 (mystracine) | absent 3, present 1 |
| Service/tarif (Pension de Rugger, matériel) | 2 | 0 | 0 | absent 2 |
| Table aléatoire / de résultats | 4 | 0 | 0 | absent 4 |
| Règle-mécanique locale | 26 | 0 | 0 | absent |
| Domaine (Slaanesh) | 1 | 0 | 0 | absent |
| Lieu chiffré | 1 (duché de Roche Noire) | 0 | 0 | absent |
| Groupe/faction | 1 (Maraudeurs de Trott, non chiffré) | 0 | 0 | absent |
| Talent / compétence / carrière / qualité / état / maladie / mutation / race / rituel / activité | 0 | 0 | 0 | aucune entité nouvelle (talents/traits/qualités cités tous présents ; Klaus mutant et grisou noir sans profil) |

(Recompte vérifié : 43 lignes créature/PNJ·neuf ; règles-mécaniques locales neuves : 26 lignes ; tables : 4 lignes dont 1 chronologie.)

## Poison rencontré dans le dépôt
Aucun lu (aucune lecture de commentaire de code hors `src/data`/`creatures.json` par sondes).

## Hors périmètre / non couvert
- `01-03` (couverture, crédits, sommaire) et `73` (index) : parcourus par titre seulement, non lus en détail.
- Prose des chapitres `07, 08, 11, 14, 22, 23, 33, 38-40, 46-54, 60, 61, 66-72` lue en filtre (titres + lignes à valeur chiffrée) : une règle noyée dans un paragraphe narratif sans mot-clé (Test, CO, DR, PX, +N, Traits, Talents) a pu m'échapper. Passages lus en entier : 04-06, table des PNJ, 17, 24, 25 (règles), 37, 41-43, 55, 59, 65 (stats).
- Chapitres `12`, `16`, `18-21`, `26-36`, `62-64` lus par filtre (titres + lignes mécaniques) ; les dialogues d'interrogatoire (« Ce que X sait ») non lus ligne à ligne.
- Prétirés de la Boîte d'initiation (Gruber, Sigloben, Drakenberg) : cités seulement, non statblockés dans AU2.
- Non sondé : carrière « Fauteur de troubles » et autres intitulés de carrière des PNJ (sauf Estafette, Héritier, Noble Seigneur, Magnat) ; tarifs d'hébergement `Rugger` face aux tarifs `trappings` ; `grisou` ; égalité fine des gardes (17 l.136) face aux génériques `creatures#garde-du-village`.
- `projets/` : sondé uniquement par `git grep` de noms propres (aucune donnée de projet citant AU2 ; `projets/roguelite/src/jeu/catalogue.test.ts` contient la sous-chaîne « AU2 » hors sujet, non lu).
- Aucune lecture de `docs/vocabulaire-mecanique.md` / `docs/index-moteur.md` : aucune conclusion d'absence de vocabulaire moteur n'est formulée dans ce rapport.

Réconciliation faite contre un index des labels de `src/data` puis `git grep` dans `src/data` et `projets/`. Profil lu dans l'ordre M CC CT F E I Ag Dex Int FM Soc B.
Note générale : `books.json` porte déjà les 4 livres (NDS l.316, CQF l.328, CSTF l.340, EDSH l.354) ; seules les entités `locations#hallt` et `locations#mellerfelden` citent EDSH comme source ; aucune entité de `creatures.json`, `trappings.json`, `etats.json` ne cite NDS, CQF, CSTF ni EDSH (sondes ci-dessous). Les créatures de `creatures.json` dont la `source` est `guide-frenchy` (Guide de Frenchy, fan) sont des homonymes de métier, jamais le même profil.

## NDS

Chapitres sans entité : `01 Couverture`, `02 Credits`, `03 Nuit de Sang` (récit d'ouverture), `05 Passer a autre chose` (tests de Conduite d'attelage/Chevaucher/Orientation Intermédiaires (+0) seulement, aucune règle neuve), `09 Recompenses` (barème de PX, pas une entité).

### 04 - La chasse (2)
- `NDS 04 l.13-22` **[créature·neuf]** Hommes-bêtes mutants (×2) — M4 CC45 CT30 F35 E45 I30 Ag35 Dex25 Int25 FM30 Soc25 B14 ; Traits Arboricole, Corruption (Mineure), Rage, Vision nocturne ; individu 1 tête bovine Armure 2, Cornes +6, Frénésie, épée +7 ; individu 2 Mouvement 6, griffes +6, morsure +6 — **variante:creatures#gor** (même profil chiffré ; `gor` : Arme +7 hache, Armure 1, Cornes 6, SANS Corruption (Mineure) ; Armure 2/Cornes +6/Frénésie/M6/griffes/morsure sont des déclinaisons d'individus propres au livre) ; `source` de `gor` ne cite pas NDS, emplacement à ajouter.
- `NDS 04 l.24-33` **[créature·republie]** Mutants du Chaos (×4) — M4, toutes caractéristiques 30, B12 ; Corruption (Mineure), Arme +7 (dagues/massues) ; mutations individuelles : yeux pédonculés (Initiative 40), 2 Tentacules +6, fourrure (Armure 1) ×2 — **present:creatures#mutant** (char identique, Corruption mineure, Arme 7 massue ; `mutations#oeil-pedoncule`, `mutations#fourrure`, `traits#tentacules` existent ; valeurs d'individu non vérifiées une à une) ; emplacement NDS à ajouter.

### 06 - L'homme à la capuche (6)
- `NDS 06 l.29-36` **[PNJ·neuf]** Hans Jinkerst (cultiste de Tzeentch, charlatan déguisé en patrouilleur routier) — M4 CC35 CT30 F33 E45 I49 Ag37 Dex54 Int46 FM32 Soc51 B14 ; Traits Corruption (Mineure), Arme (épée) +7, Armure 2 ; possessions chemise de mailles, 26 pistoles d'argent, fiole de 18 doses de kurts — **absent** (sonde : `git grep -n -i "jinkerst" -- src/data projets` = 0 ; `creatures#charlatan` guide-frenchy est un autre profil).
- `NDS 06 l.42-55` **[créature·republie]** Mutants nommés Grat (Grimpant, pattes d'araignée à ventouses), Otto, Fagor, Wilhem (Peur 1, sans visage) — profil des Mutants du Chaos (M4, 30 partout, B12 ; Corruption (Mineure), Arme +7) — **present:creatures#mutant** pour le profil ; les 4 noms et leurs traits individuels (Grimpant `traits#grimpant` LDB 339, Peur 1) absents comme entités nommées (sonde : `git grep -n -i -E "grat|wilhem|fagor" -- src/data projets` = 0 pertinent).
- `NDS 06 l.65` **[règle-mécanique·neuf]** Piétinement par les chevaux de l'écurie — d10+4 Dégâts à la jambe, modifié par BE et PA ; évité par Esquive Accessible (+20) ; apaisement par Dressage (Cheval) Accessible (+20) / Emprise sur les animaux Intermédiaire (+0) — **absent** (sonde : `git grep -n -i "piétin|pietin" -- src/data` = 0).
- `NDS 06 l.101-105` **[objet·neuf — drogue]** Kurts (plante de Gortsiete) — 1 dose = État Exténué, 2 doses = État Inconscient ; effet après 2d10 + BE minutes, durée 1d10 heures, réduite de 1 h par Test de Résistance Intermédiaire (+0) réussi, +1 h par DR, minimum 1 h ; goût détecté par Perception Très Difficile (-30) (Sens aiguisé (Goût) réussit auto), identifié par Savoir (Herbes) Intermédiaire (+0) ou Savoir (Poison) Facile (+40) — **absent** (sonde : `git grep -n -i -E "kurts|gortsiete" -- src/data projets` = seulement `names.json:2718` « Kurts » patronyme ; `etats#empoisonne`, `etats#inconscient` LDB 168-169 existent pour les états cités).
- `NDS 06 l.133` **[objet·neuf — objet magique/lieu]** Statue de Tzeentch du sanctuaire (60 cm, motifs oscillants) — Calme Intermédiaire (+0) ou 1 point de Corruption ; destructible BE 5 / B 5 ; si non détruite en 1 Round, le démon gardien (Horreur rose) apparaît ; abattue la créature, la statue se détruit facilement — **absent** (sonde : `git grep -n -i -E "statue de tzeentch|statue magique" -- src/data projets` = 0).
- `NDS 06 l.135` **[objet·neuf — potion]** Potion de Force — +20 Force pendant 2d10 tours, puis État Empoisonné 1d10 − BE — **absent** (sonde : `git grep -n -i "potion de force" -- src/data projets` = 0 ; voisines non identiques : `trappings#potion-de-puissance` VDM 163, `trappings#potion-de-vitalite` LDB 307).

### 07 - La cérémonie (3)
- `NDS 07 l.17-24` **[créature·modifie]** Horreur rose — M4 CC50 CT35 F45 E35 I60 Ag50 Dex40 Int50 FM60 Soc15 B15 ; Arme (Griffes) +8, Corruption (Modérée), Dédoublement, Démoniaque 8+, Peur 2, Instable (ignorée dans le sanctuaire) — **variante:creatures#horreur-rose** (data : CT30 E30 I35 Ag30 Dex35 Int25 FM30 Soc10 B12 ; + Feu de Tzeentch, skills Focalisation 65 / Langue (magick) 55 ; NDS est un profil distinct pour la même créature).
- `NDS 07 l.26-28` **[trait·republie]** Dédoublement (Blessure Critique ou toutes Blessures → deux Horreurs bleues) — **present:traits#dedoublement** (EDO p148, même règle) ; emplacement NDS à ajouter.
- `NDS 07 l.30-35` **[créature·modifie]** Horreurs bleues — M4 CC30 CT30 F35 E30 I35 Ag30 Dex35 Int25 FM30 Soc10 B12 ; Arme (Griffes) +7, Corruption (Modérée), Démoniaque 9+, Peur 1, Instable — **variante:creatures#horreur-bleue** (char identique ; data : Arme 6 au lieu de +7, + Feu de Tzeentch).

### 08 - Les patrouilleurs routiers (1)
- `NDS 08 l.9-16` **[créature·neuf]** 4 Patrouilleurs routiers — M4 CC40 CT40 F40 E40 I40 Ag30 Dex30 Int30 FM40 Soc30 B16 ; Armure 1 (cuir), À distance (60) +9, Arme (épée) +8 ; possessions arbalète + 10 carreaux, cheval, corde 9 m, épée — **absent** comme créature (sonde : `git grep -n -i "patrouilleur routier" -- src/data` = carrière seulement `careers#patrouilleur-routier` / `careerLevels#patrouilleur-routier-2` LDB 82 ; homonyme de métier `creatures#patrouilleur-rural` guide-frenchy : CT45 I45 FM35 B14, profil différent).

## CQF

Chapitres sans entité : `01-05` (couverture, crédits, sommaire, titre, introduction), `06 Resume de l'aventure`.

### 07 - Avant de commencer (3)
- `CQF 07 l.21-33` **[table·neuf]** Les contes du bord de l'eau : Rumeurs — 12 rumeurs au choix (fantômes, île disparue, Janni Verdtfang et naïades, signal oui/non par coups ou flamme de lampe, invitation à bord) — **absent** (sonde : `git grep -n -i -E "contes du bord|janni verdtfang" -- src/data projets` = 0).
- `CQF 07 l.35-41` **[règle-mécanique·neuf]** Événement bateau abandonné — remorquage au port d'attache = commission de 5 couronnes d'or — **absent** (même sonde que ci-dessus ; valeur seule).
- `CQF 07 l.59-70` **[PNJ·neuf]** Yevgeni Dostal (batelier kislevite, apprenti chaman) — M4 CC35 CT30 F42 E35 I35 Ag40 Dex35 Int30 FM30 Soc40 B13 ; Compétences Athlétisme 48, Charme 48, Chevaucher (Cheval) 55, Savoir (Mort-vivant) 48, Savoir (Nomades des steppes) 45, Natation 49, Ramer 48… ; Talents Bon marcheur (Marais), Cavalier émérite, Nageur endurant, Pêcheur, Seconde vue, Sociable ; Traits Arme (Arc +7, Lance +8, Sabre +8), Armure 1 — **absent** (sonde : `git grep -n -i -E "yevgeni|dostal" -- src/data projets` = 0) ; talents tous présents (`talents#bon-marcheur`, `cavalier-emerite`, `nageur-endurant`, `pecheur`, `seconde-vue`).

### 08 - Partie 1 - Ce qui frappe (10)
- `CQF 08 l.13-18` **[règle-mécanique·modifie]** Voie d'eau par coups sur la coque (résumé de MSRC p29-30) — le navire coule en minutes = son Endurance (45 min barge moyenne), écoper double le délai, Test de Métier (Constructeur de navires) ou (Charpentier) Facile (+40) toutes les 20 min (petit trou) — **variante:regles#reparation-temporaire-bateau** (MSRC 7 l.115, difficulté Complexe (-10) à Très Difficile (-30), `reglesOptionnelles#fleuve-reparation-temporaire-reparation-difficulte` défaut Complexe) ; compteur « coule en E minutes » / écopage ×2 : sonde `git grep -n -i -E "minutes égal|écope" -- src/data` = 0 pertinent ; `etats#voie-d-eau` (MDG 117) existe, mécanique d'Inondation distincte.
- `CQF 08 l.32` **[rituel·neuf]** Cadran de Morr — lettres, chiffres, « oui »/« non » en cercle + récipient renversé ; connu des Nonnes/Prêtres/Prêtres guerriers de Morr ou par Savoir (Religion) Facile (+40) / Savoir (Empire) Intermédiaire (+0) ; abaissement de température et givre à l'usage — **absent** (sonde : `git grep -n -i -E "cadran de morr" -- src/data projets` = 0 ; `trappings#cadran-lunaire` MDG est un homonyme partiel, autre objet).
- `CQF 08 l.118-123` **[PNJ·neuf]** Klara von Holgau (fantôme, mariée noble) — M6 CC30 CT- F30 E30 I30 Ag30 Dex20 Int30 FM30 Soc30 B12 ; Arme +6, Éthéré, Haine (Pirates), Infravision, Instable, Mort-vivant, Peur 2, Rage — **absent** (sonde : `git grep -n -i -E "holgau" -- src/data` = `locations#holgau` lieu seulement) ; base `creatures#fantome` (LDB 328).
- `CQF 08 l.131-136` **[PNJ·neuf]** Ombre (fantôme) — M6 CC30 CT- F30 E30 I30 Ag30 Dex30 Int30 FM30 Soc30 B12 ; mêmes Traits que Klara — **absent** (sonde : `git grep -n -w "Ombre" -- src/data/creatures.json` = 0).
- `CQF 08 l.142-147` **[créature·modifie]** Les autres fantômes (Nuée) — M6 CC40 CT- F30 E30 I10 Ag30 Dex20 Int15 FM15 Soc- B50 ; Arme +6, Éthéré, Haine (Pirates), Infravision, Instable, Mort-vivant, Nuée, Peur 2, Rage — **variante:creatures#fantome** (data : CC30, B10, sans Haine/Nuée/Rage).
- `CQF 08 l.153-158` **[créature·modifie]** Zombies de rivière — M4 CC15 CT- F30 E30 I5 Ag10 Dex15 Int10 FM- Soc- B12 ; Arme +7, Fabriqué, Insensible à la douleur, Infravision, Instable, Mort-vivant, Peur 2, Perturbant — **variante:creatures#zombie** (data : Int absente ; + Perturbant ici).
- `CQF 08 l.160-165` **[créature·modifie]** Squelettes — M4 CC25 CT25 F30 E30 I20 Ag20 Dex25 Int10 FM- Soc- B12 ; Arme +7, Armure 2, Fabriqué, Insensible à la douleur, Infravision, Instable, Mort-vivant, Peur 2 — **variante:creatures#squelette** (data : Int absente, sinon identique).
- `CQF 08 l.167-173,185` **[talent·neuf — pouvoir de scénario]** Vision des morts — attribuée par le doigt d'un fantôme sur les globes oculaires (Calme Intermédiaire (+0), 2e échec = État Paniqué, 3e = impossible) ; Seconde vue limitée à Shyish et Dhar ; permet de voir/aborder l'île ; porteur peut transporter d'autres ; perdu à la mort définitive des esprits ; Seconde vue seule perçoit l'île avec Tests +2 niveaux de difficulté — **absent** (sonde : `git grep -n -i "vision des morts" -- src/data projets` = 0 ; `talents#seconde-vue` LDB 145 existe).
- `CQF 08 l.175-181` **[état·neuf]** État Paniqué — gagné sur Calme raté dans un environnement sinistre ou intimidé ; +10 aux Tests de Perception, -10 à tous les autres ; ne se cumule pas ; perdu quand Brisé ou cause disparue ; Calme Facile (+20) toutes les demi-heures ; annulé par tout ce qui annule Brisé — **absent** (sonde : `git grep -n -i "paniqu" -- src/data/etats.json` = seulement la prose de `etats#brise` l.147).

(Le crâne de Klaas le Sanglant est dans le chapitre 08 : `CQF 08 l.219-231`)
- `CQF 08 l.219-231` **[objet·neuf — objet magique maudit]** Crâne de Klaas le Sanglant et sa mâchoire — le crâne cache un lieu aux limites claires imbibé du sang d'une victime (décalé hors réalité, aucun son ne sort) ; hurlement d'une minute à sa destruction ; la mâchoire (sur le Kaye spectral) rend invisible mais pas silencieux (Perception (Ouïe) Très Difficile (-30)), du sang d'1 Blessure requis du crépuscule à l'aube, sinon, au moins un arrosage par mois, le porteur reçoit le Trait psychologique Animosité (Tout le monde) ; détruire la mâchoire lève la malédiction — **absent** (sonde : `git grep -n -i -E "klaas|kaye" -- src/data projets` = 0 pertinent ; `traits#animosite` LDB 338 existe).

### 09 - Partie 2 - Sur l'île (6)
- `CQF 09 l.5` **[lieu·neuf]** Île des pirates (plateau ovale 600 m × 400 m, flancs de 2 m, chapelle ≈ 10 × 6 m) — Escalade Complexe (-10) pour aborder ; Jardin de Morr, prison, 2 entrepôts, enclos à chèvres — **absent** (sonde : `git grep -n -i -E "île des pirates|ile des pirates" -- src/data projets` = 0).
- `CQF 09 l.15-24` **[table·neuf]** Rencontres et dangers de l'île — 5 événements (Discrétion Intermédiaire (+0) ; oie, Discrétion Facile (+40) ; creux rocheux, Agilité Intermédiaire (+0), 1d10+1 Dégâts ; ronces, Force Mentale Intermédiaire (+0) ; bélier territorial) — « choisissez deux » — **absent** (sonde : `git grep -n -i "rencontres et dangers" -- src/data` = 0).
- `CQF 09 l.36` **[objet·neuf]** Dague ornée de diamants (3 CO) de Meinard Links — **absent** (sonde : `git grep -n -i "dague ornée\|dague incrustée" -- src/data` = 0).
- `CQF 09 l.76-89` **[PNJ·neuf]** Flusskapitän Meinard Links (prêtre de Khaine, pirate) — M5 CC42 CT35 F35 E40 I51 Ag52 Dex40 Int48 FM34 Soc47 B14 ; Talents Béni (Khaine), Bon marcheur (Marais), Exaltant, Fuite !, Imperturbable, Maniement de deux armes, Nageur endurant, Pêcheur, Perspicace, Sixième sens ; Traits À distance (Couteaux de lancer) +5 (6), Arme (Dague large) +6, Armure 1, Rapide, Rusé ; Bénédictions de Bataille, Courage, Finesse, Grâce, Sauvagerie, Vivacité — **absent** (sonde : `git grep -n -i "meinard" -- src/data projets` = 0) ; talents/traits/bénédictions présents (`spells#benediction-de-bataille`, `-de-courage` LDB 221 ; `talents#beni`, `fuite`, `exaltant`, `imperturbable`, `perspicace`, `sixieme-sens` ; `traits#rapide`, `ruse` LDB 341).
- `CQF 09 l.119-130` **[créature·neuf]** Les Pirates (20 à 30) — M4 CC35 CT30 F30 E30 I30 Ag30 Dex30 Int30 FM30 Soc30 B12 ; Talents Infatigable, Marinier 2 ; Arme (Sabre d'abordage) +7, Armure 1 ; Compétences Athlétisme 37, Corps à corps (Base) 45, Natation 42, Voile 38… — **absent** (sonde : `git grep -n -i -E "sabre d.abordage" -- src/data` = 0 ; homonyme de métier `creatures#pirate-fluvial` guide-frenchy : CC40 F40 Ag30 I40 Soc30, profil différent ; carrière `careerLevels#naufrageur-3` « Pirate des rivières » LDB 98).
- `CQF 09 l.134-142` **[règle-mécanique·neuf]** En chasse ! — distances de départ de poursuite : chapelle (2), périphérie du campement (4), hors de vue (8) ; Meinard : 2 si gardé à l'œil, sinon 4 — **absent** (la règle de poursuite elle-même est WFJDR 166 ; paramètres de scénario absents : sonde `git grep -n -i "en chasse" -- src/data` = 0).

## CSTF

Chapitres sans entité : `01-05` (couverture, crédits, sommaire, titre, introduction), `07 Commencer l'aventure` (accroches), `08 Resumes des intrigues` (récit), `12 Carte des joueurs` (image).

### 06 - Le jardin de Morr (1)
- `CSTF 06 l.9-31` **[lieu·neuf]** Jardin de Morr typique (grilles de fer à pointes 3,5 m, maison du sacristain, remise, chapelle ouverte sans porte, roseraie de roses noires, caveaux familiaux, parcelle des indigents) — **absent** (sonde : `git grep -n -i "jardin de morr" -- src/data projets` = 0).

### 09 - Evenements (1)
- `CSTF 09 l.119` **[règle-mécanique·neuf]** Rivalités — Tests de Sociabilité entre membres de groupes rivaux un cran plus difficiles (Ledermann/Fürstenrecht, gardes/milice, prêtre/sorcier, fils illégitime, anciens collègues/apprenti), difficulté croissante — **absent** (sonde : `git grep -n -i "rivalit" -- src/data` = 0 pertinent).

### 10 - Resolution (1)
- `CSTF 10 l.9-19` **[règle-mécanique·neuf]** Faveurs des factions (familles Ledermann et Fürstenrecht, Capitaine de la malice, Christof Burcke, Ordre d'Améthyste, Culte de Morr) — gratitude des Fürstenrecht brève sauf Talent Noblesse, bourse ≤ 20 CO, parrainage de Weil = formation à l'art de la mort pour un magicien sans Ordre — **absent** (sonde : `git grep -n -i -E "ledermann|fürstenrecht|furstenrecht" -- src/data projets` = 0 ; `groups`/`gods#morr` n'ont pas ces factions).

### 11 - Personnages Non-Joueurs (PNJ) (20)
Tous **absents** sauf mention contraire (sonde commune : `git grep -n -i -E "erwin|küster|schäler|ledermann|burcke|weil|belbrag|einzel|kautabach|ute maller|wenger|fürstenrecht" -- src/data projets` = 0 hors patronymes de `names.json`).
- `CSTF 11 l.11-22` **[PNJ·neuf]** Erwin Trauer, Prêtre de Morr (Argent 1) — M4 CC27 CT30 F31 E35 I32 Ag34 Dex33 Int37 FM34 Soc34 B12 ; Prière 56, Savoir (Théologie) 75 ; Béni (Morr), Haine (Pilleurs de tombes, Nécromanciens), Invocation (Morr) ; Arme (Dague) +5.
- `CSTF 11 l.28-39` **[PNJ·neuf]** Hans Küster, Sacristain (Bourgeois, Argent 2) — M4 CC32 CT34 F33 E36 I33 Ag35 Dex32 Int37 FM35 Soc32 B15 ; Costaud, Dur à cuire, Infatigable ; Arme (Dague +5, Massue +7) ; initié sacristain (supplée un prêtre, `CSTF 09 l.87`).
- `CSTF 11 l.47-58` **[créature·neuf]** Milicien typique (Argent 1) — M4 CC35 CT30 F35 E30 I30 Ag30 Dex30 Int35 FM35 Soc30 B12 ; Flairer les ennuis, Savoir-vivre (Guilde), Sans peur (Criminels) ; Arme (Hallebarde +7, Épée +7), Armure (Bras 1, Corps 1) ; carrière `careers#milicien` LDB 59 — aucune créature « Milicien » au catalogue (index `creatures` : 0).
- `CSTF 11 l.64-75` **[PNJ·neuf]** Robert Schäler, Capitaine de la milice (Or 1) — M4 CC45 CT32 F52 E36 I35 Ag29 Dex32 Int38 FM49 Soc61 B15 ; Ergoteur, Flairer les ennuis, Présence imposante, Sans peur (Criminels), Savoir-vivre (Guilde) ; Arme (Épée +9, Hallebarde +9), Armure (Bras 1, Corps 3, Tête 2).
- `CSTF 11 l.83-94` **[PNJ·neuf]** Greta Ledermann, Maître contrebandier (Bronze 5) — M4 CC28 CT32 F33 E36 I45 Ag42 Dex46 Int53 FM52 Soc36 B14 ; Calme 57, Évaluation 58, Savoir (Remèdes) 58, Signes secrets (Contrebandiers) 58 ; Menteur, Négociateur, Suborneur, Savoir-vivre (Criminels, Guilde) ; Arme (Dague) +5 ; carrière `careers#contrebandier` LDB 94.
- `CSTF 11 l.100-111` **[PNJ·neuf]** Reiner et Dieter Ledermann, Contrebandiers (Bronze 3) — M4 CC33 CT33 F32 E35 I38 Ag41 Dex39 Int33 FM37 Soc38 B12 ; Criminel, Négociateur, Suborneur, Savoir-vivre (Criminels, Doktors, Guildes) ; Arme (Dague +5, Épée +7) ; homonyme de métier `creatures#contrebandier` guide-frenchy (CC30 E40 I40 Ag40 Soc30 B12) : profil différent.
- `CSTF 11 l.117-128` **[créature·neuf]** Le riverain typique (Bourgeois, Argent 2) — M4 CC33 CT33 F33 E33 I38 Ag35 Dex33 Int38 FM33 Soc38 B12 ; Sociable, Savoir-vivre (Guildes) ; Arme (Dague) +5 — **homonyme:creatures#riverain** (guide-frenchy p134 : CC40 E40 I30 Ag40 Dex40 B14, talents Bon marcheur/Sociable/Pêcheur).
- `CSTF 11 l.136-145` **[PNJ·neuf]** Comtesse Minette von Fürstenrecht, Magnat (Or 5) — M4 CC25 CT28 F27 E32 I41 Ag26 Dex35 Int48 FM37 Soc48 B11 ; Intrigant, Noblesse, Savoir-vivre (Nobles) ; Arme (Dague) +4, Préjugé (Les classes inférieures).
- `CSTF 11 l.151-162` **[créature·neuf]** Fürstenrecht de moindre importance, Héritier (Or 1) — M4 CC35 CT30 F30 E30 I35 Ag30 Dex35 Int30 FM30 Soc35 B12 ; Noblesse ; Arme (Dague +5, Rapière +7), Préjugé (les classes inférieures).
- `CSTF 11 l.168-179` **[créature·neuf]** Domestiques Fürstenrecht (Argent 1) — M4 CC30 CT30 F30 E30 I35 Ag35 Dex30 Int30 FM30 Soc30 B12 ; Insignifiant, Savoir-vivre (Servants) ; Arme (Dague) +5.
- `CSTF 11 l.185-196` **[créature·neuf]** Gardes Fürstenrecht (Garde, Argent 2) — M4 CC40 CT30 F35 E40 I30 Ag35 Dex30 Int30 FM30 Soc30 B14 ; Frappe assommante, Savoir-vivre (Servants) ; Arme (Épée +7, Hallebarde +7), Armure (Corps 2, Tête 2).
- `CSTF 11 l.204-219` **[PNJ·neuf]** Christof Burcke, Sorcier novice (Bronze 3) — M4 CC35 CT31 F33 E35 I31 Ag28 Dex31 Int37 FM36 Soc29 B12 ; Langue (Magick) 43, Savoir (Magick) 41 ; Magie mineure, Pansement de fortune ; Arme (Dague) +6, Préjugé (Étrangers) ; sorts mineurs Fléchette, Drain, Putréfaction (`spells#flechette`, `#drain`, `#putrefaction` LDB 240-241 présents) ; grimoire Relever les morts (`spells#relever-les-morts` LDB 257) et L'appel de Vanhel (`spells#l-appel-de-vanhel` LDB 256) présents.
- `CSTF 11 l.225-236` **[créature·neuf]** Pilleurs de tombes Morri, Klaus et Willi (Bronze 3) — M4 CC45 CT30 F40 E35 I40 Ag30 Dex35 Int30 FM40 Soc35 B14 ; Fuite ! 2 ; Arme (Massue +8, Dague +6), Armure (Bras 1, Corps 1), Préjugé (La loi) — **homonyme:creatures#pilleur-de-tombes** (guide-frenchy p114 : CC40 F40 Soc30 B14, talents Chat de gouttière/Effraction/Fuite).
- `CSTF 11 l.244-263` **[PNJ·neuf]** Gustav Weil, Maître sorcier d'Améthyste (Or 1) — M4 CC45 CT32 F34 E42 I37 Ag41 Dex37 Int48 FM46 Soc35 B15 ; Focalisation (Shyish) 51 ; Diction instinctive, Harmonisation aethyrique, Magie des Arcanes (Domaine de la Mort), Magie mineure, Menaçant, Seconde vue ; sorts mineurs Alerte, En catimini, Protection contre la pluie ; Arcane Aura ordinaire, Armure aethyrique, Téléportation ; Domaine de la Mort Caresse de Laniph, Dernières paroles, Mort rapide, Sanctifier — sorts tous présents (`spells#alerte`, `#en-catimini`, `#protection-contre-la-pluie`, `#aura-ordinaire`, `#armure-aethyrique`, `#teleportation`, `#caresse-de-laniph`, `#dernieres-paroles`, `#mort-rapide`, `#sanctifier`) ; `careerLevels#sorcier-3`.
- `CSTF 11 l.271-282` **[PNJ·neuf]** Albrecht Wenger, fils illégitime (Riverains, Argent 2) — M4 CC32 CT33 F30 E31 I37 Ag41 Dex32 Int36 FM32 Soc37 B12 ; Négociateur, Savoir-vivre (Guilde) ; Arme (Dague) +5, Préjugé (Famille Ledermann).
- `CSTF 11 l.290-301` **[PNJ·neuf]** Ute Maller, actrice (Saltimbanque, Bronze 5) — M4 CC32 CT28 F29 E32 I31 Ag37 Dex35 Int32 FM33 Soc37 B11 ; Divertissement (Interprétation) 54 ; Attirant, Imitation ; Arme (Dague) +4.
- `CSTF 11 l.309-322` **[PNJ·neuf]** Willa « la Couturière » Belbrag, halfling tueur à gages (Argent 4) — M3 CC45 CT27 F23 E40 I47 Ag55 Dex42 Int42 FM53 Soc26 B15 ; Athlétisme 63, Discrétion (Urbaine 64, Rurale 68) ; Combattant au contact, Combat déloyal 3, Combat instinctif 4, Frappe précise 3, Insignifiant, Renversement ; Arme (Dague +4, Coup-de-poing +7 incluant le bonus de Combat déloyal) ; poupée aux membres détachables révélant une aiguille enduite de Lotus noir (WFJDR 307 : `trappings#lotus-noir` LDB 306 présent) — la poupée (objet à règle) : **absent** (sonde : `git grep -n -i "poupée" -- src/data` = 0) ; espèce `creatures#halfling` présente (M3).
- `CSTF 11 l.330-341` **[PNJ·neuf]** Hannes Einzel, contrebandier (Bronze 3) — M4 CC33 CT36 F34 E41 I42 Ag38 Dex37 Int33 FM36 Soc30 B14 ; Projectile (Poudre noire) 45, Signes secrets 48 ; Criminel, Négociateur, Tir mortel ; À distance (Pistolet) +8, Arme (Épée) +7, Armure (Bras 1, Corps 1), Préjugé (La loi).
- `CSTF 11 l.347-358` **[PNJ·neuf]** Kautabach (Vivian), contrebandier (Bronze 3) — M4 CC43 CT45 F55 E48 I38 Ag32 Dex33 Int36 FM42 Soc28 B21 ; Intimidation 68, Projectile (Arbalète) 51 ; Criminel, Tir rapide 2, Dur à cuire, Coup puissant 4, Infatigable 4 ; À distance (Arbalète) +9, Arme (Épée) +9, Armure 1, Préjugé (La loi).
- `CSTF 11 l.366-373` **[créature·neuf]** Doktor Albrecht Ledermann, mort-vivant — M4 CC45 CT- F30 E30 I5 Ag10 Dex15 Int5 FM5 Soc5 B12 ; Arme (Griffes) +5, Arme (Morsure) +3, Effrayé (tout le monde sauf Christof Burcke), Frénésie (acculé), Infravision, Insensible à la douleur, Mort-vivant, Peur 2 (sans Fabriqué ni Instable) ; anneau valant 3 CO — **absent** (voisin non identique : `creatures#zombie` LDB 330, CC15, avec Fabriqué/Instable) ; traits `effraye`, `frenesie` présents (LDB 339).

## EDSH

Chapitres sans entité : `01-03` (couverture, crédits, sommaire).

### 04 - L'enfer déferle sur Hallt (2)
- `EDSH 04 l.33-45` **[lieu·neuf]** Hallt (ville fortifiée agricole/brassicole au pied des Montagnes Grises, auberges, temple sigmarite, hôtel de ville, marché couvert, entrepôts à grains, moulins ; dernier arrêt avant les montagnes ; préfète Elva Fellgiebel) — **present:locations#hallt** (source EDSH p4, `taille` 2 maison 5620, `descRef` EDSH 04 blocs 0-2) ; `locations#mellerfelden` (EDSH p10) cité narrativement en `EDSH 06 l.17`, déjà présent.
- `EDSH 04 l.59-75` **[faction·neuf]** Conseil de la Vicissitude (culte de Tzeentch se croyant culte de la fertilité ; rituel du moulin à vent chaque Hexensnacht ; marque : tatouage « Œil de l'Hétéroclite » à l'auriculaire droit) — **absent** (sonde : `git grep -n -i -E "vicissitude|hétéroclite|heteroclite" -- src/data projets` = 0 ; `Main pourpre` existe seulement dans `projets/chroniques/chroniques-projet.json:13142` etc., autre faction).

### 05 - Partie 1 - La grand-route d'Hallt (7)
- `EDSH 05 l.9-22` **[table·neuf]** Les derniers cultistes — 11 membres (métier, position : Grande prêtresse, Gardien de la voie, Œil inébranlable, Cueilleur de courges, Tisseur de mensonges, Interrogateur, Détenteur de la lentille, Simple membre ; statut) — **absent** (même sonde que le Conseil).
- `EDSH 05 l.38-49` **[PNJ·neuf]** Goswin Samter, Maître du Barreau (Or 1) — M4 CC35 CT35 F35 E45 I30 Ag30 Dex30 Int50 FM55 Soc45 B16 ; Charme 65, Langue (Classique) 55, Savoir (Loi 67, Théologie 53), Subornation 65 ; Baratiner ; Arme (Dague) +5 ; livres de loi (3 CO), dague en argent — **absent** (sonde : `git grep -n -i "samter" -- src/data projets` = 0) ; `talents#baratiner` présent.
- `EDSH 05 l.53` **[règle-mécanique·modifie]** Chute de 3 m de la diligence — Athlétisme Accessible (+20) ou blessé ; Dégâts de Chute 3 m (WFJDR 166) non modifiés par BE ni Armure — **absent** (variante locale de la règle de Chute ; sonde `git grep -n -i "diligence se renverse\|renvers" -- src/data` = 0 pertinent).
- `EDSH 05 l.61-63` **[règle-mécanique·modifie]** Notation d'Armure « Armure N (M) » — M = total indicatif (PA + Bonus d'Endurance) à retirer à la plupart des attaques n'ignorant pas l'armure (ex. Armure 2 (8)) ; reprise sur Gismondo, Anfer (2 (6)), Markolf (1 (6)), Diomira (2 (6)), Rejeton (5 (10)) — **variante:traits#armure** (data : champ `indice` seul, `parLocalisation` ; aucun champ total) ; sonde : `git grep -n -i "indicatif" -- src/data/traits.json` = 0.
- `EDSH 05 l.69-82` **[PNJ·neuf]** Gismondo, le cavalier sans tête (mutant, ex-forgeron Friedwart Hauptfehlt) — M4 CC75 CT42 F61 E67 I47 Ag39 Dex34 Int43 FM48 Soc24 B28 ; Chevaucher (Cheval) 55, Corps à corps (Base) 85, Discrétion (Rurale) 60, Intimidation 78, Projectiles (Lancer) 66 ; Cavalier émérite, Dur à cuire, Effrayant, Maîtrise du combat 2, Maniement de deux armes, Tir mortel ; À distance (Bombes incendiaires) 6, Arme (Hache de bourreau) +10, Armure 2 (8), Mutation (Pas de tête – ignorer toute attaque touchant la tête) ; 2 points de Destin et 2 de Chance — **absent** comme PNJ (sonde : `git grep -n -i -E "gismondo|dullahan|friedwart|hauptfehlt" -- src/data projets` = 0) ; mutation **variante:mutations#sans-tete** (EDOC p67 : « coups portés à la tête considérés comme ratés » + octroie Peur 2, absent chez Gismondo) ; talents présents (`maitrise-du-combat`, `effrayant`, `tir-mortel`, `maniement-de-deux-armes`, `cavalier-emerite`) ; `trappings#bombe-incendiaire` LDB 295 présent (citrouilles sculptées = déguisement, valeurs non comparées).
- `EDSH 05 l.86` **[objet·neuf — arme]** Hache de bourreau — Arme simple (WFJDR 294) ; Qualité Percutante depuis une position surélevée (à cheval, haut d'escalier, tête sur billot) ; Blessure Critique à la tête : deux jets sur le tableau, résultat le plus défavorable — **absent** (sonde : `git grep -n -i "hache de bourreau" -- src/data projets` = 0 ; `trappings#grande-hache` LDB 294 est une autre arme).
- `EDSH 05 l.92-97` **[créature·neuf]** Anfer, destrier du cavalier sans tête — M7 CC45 CT- F55 E45 I15 Ag30 Dex- Int15 FM15 Soc10 B28 ; Arme +7, Armure 2 (6), Dressé (Dompté, Guerre, Magie, Monture), Foulée, Taille (Grande) — **absent** (sonde : `git grep -n -i "\banfer\b" -- src/data projets` = 0 ; profils voisins `creatures#cheval-de-guerre-leger` EDOC 24 : M7 CC35 F45, `creatures#destrier-cheval-de-guerre-lourd` AA 29 : différents).

### 06 - Partie 2 - Repose-toi, voyageur fatigué (4)
- `EDSH 06 l.25` **[règle-mécanique·republie]** Repas et boisson chauds à l'auberge : les Personnages se débarrassent de l'État Exténué acquis en voyage — **present:etats#extenue** (LDB 168) ; la règle de retrait par repas n'est pas cherchée dans `etats.json` (sonde : `git grep -n -i "repas chaud\|boisson chaude" -- src/data/etats.json` = 0) ; emplacement EDSH à ajouter.
- `EDSH 06 l.35-47` **[table·neuf]** Les rumeurs du Crapaud tranquille — 13 rumeurs « au hasard » (Drachenfels, bourreau fantôme, saule/pleine lune, mains coupées, grain gâté, Dankwater Brewery…) — **absent** (sonde : `git grep -n -i -E "crapaud tranquille|dankwater" -- src/data projets` = 0).
- `EDSH 06 l.61-72` **[PNJ·neuf]** Markolf Bachmaye, Brasseur (Argent 5) — M4 CC38 CT29 F41 E52 I30 Ag30 Dex30 Int35 FM40 Soc45 B18 ; Charme 55, Métier (Brasseur) 40, Résistance à l'alcool 55 ; Destinée (Un cou raide t'aurait servi), Noctambule ; Arme (Coup-de-poing) +6, Armure (Corps) 1 (6) — **absent** (sonde : `git grep -n -i "bachmaye" -- src/data projets` = 0) ; `talents#destinee`, `#noctambule` présents.
- `EDSH 06 l.78-97` **[PNJ·neuf]** Elva Fellgiebel, préfète et cheffe du culte (Or 1) — M4 CC46 CT34 F32 E31 I54 Ag43 Dex49 Int67 FM61 Soc42 B15 ; Calme 67, Focalisation (Dhar) 66, Langue (Magick) 74, Savoir (Dhar) 72 ; Caïd, Effrayant (Peur 1), Magie des Arcanes (Démonologie), Magie mineure ; Arme (Épée) +7 ; sorts mineurs Drain, Fléchette, Tendre l'oreille ; Arcane Bouclier magique, Explosion, Sang corrosif ; Démonologie Manifestation de démon mineur — **absent** (sonde : `git grep -n -i "fellgiebel" -- src/data projets` = 0) ; sorts présents (`spells#tendre-l-oreille`, `#bouclier-magique`, `#explosion`, `#sang-corrosif`, `#manifestation-de-demon-mineur`, `domains#demonologie`) ; `talents#caid`, `#effrayant` présents.

### 07 - Partie 3 - Des têtes vont tomber (2)
- `EDSH 07 l.37` **[objet·neuf]** Carnet de Markolf — illisible sans la lentille d'ambre ; Savoir (Alchimie ou Magie) Intermédiaire (+0) avec Perception de la magie : enchanté par le Vent de Jade, +2 DR : traces de Dhar — **absent** (sonde : `git grep -n -i "carnet" -- src/data` = 0 pertinent ; `talents#perception-de-la-magie` LDB présent).
- `EDSH 07 l.59-61` **[table·neuf]** Il y a quelque chose de pourri à Hallt — événements surréalistes à disséminer au hasard (bougie qui s'allonge, horloge à contretemps, arbre feuillu/nu, chien à reculons, citrouilles qui implosent, chat noir en boucle, rues en boucle) — **absent** (sonde : `git grep -n -i "pourri à hallt\|chat noir" -- src/data` = 0 pertinent).

### 08 - Partie 4 - Des têtes pour trophée (2)
- `EDSH 08 l.59-61` **[objet·neuf — objet magique]** Lentille d'ambre — déchiffre le carnet de Markolf ; révèle sur les tapisseries des images de sacrifices — **absent** (sonde : `git grep -n -i "lentille d.ambre" -- src/data projets` = 0 ; `spells#lentille-celeste` VDM 99 est un homonyme partiel).
- `EDSH 08 l.73-84` **[PNJ·neuf]** Anselm Buchberger, Bourreau (Or 1) — M4 CC56 CT28 F47 E42 I43 Ag47 Dex39 Int25 FM45 Soc24 B16 ; Corps à corps (Deux mains) 63, Intimidation 67 ; Assaut féroce, Coup puissant ; Arme (Grande hache) +11 — **absent** (sonde : `git grep -n -i "buchberger" -- src/data projets` = 0).

### 09 - Partie 5 - Hexensnacht (5)
- `EDSH 09 l.33` **[règle-mécanique·neuf]** Échec au moulin : tout le monde dans 1 km reçoit 3 points de Corruption, récoltes perdues sur 100 km — **absent** (sonde : `git grep -n -i "rayon d.un kilom" -- src/data` = 0).
- `EDSH 09 l.39-48` **[PNJ·neuf]** Diomira Kiefer, Fauconnier (Bronze 4) — M4 CC31 CT58 F39 E43 I34 Ag24 Dex43 Int27 FM32 Soc23 B18 ; Dressage (Faucon) 55, Projectiles (Arc) 63, Piégeage 48 ; Dur à cuire, Tireur de précision, Tir rapide, Trappeur ; À distance (Arc) +6 (50), Arme (Dague) +5, Armure 2 (6) — **absent** (sonde : `git grep -n -i "kiefer" -- src/data projets` = 0).
- `EDSH 09 l.50-55` **[créature·neuf]** Chassevermine, faucon de Diomira — M2 CC25 CT- F15 E25 I40 Ag10 Dex- Int15 FM30 Soc10 B7 ; Arme (Griffes) +4, Bestial, Dressé (Dompté, Guerre, Magie), Nerveux, Revenir à la maison, Taille (Petite), Vol 100 — **absent** (sonde : `git grep -n -i -E "chassevermine|chasse-vermine" -- src/data projets` = 0 ; voisins non identiques : `creatures#faucon` BNO p25 M1, `creatures#faucon-des-montagnes-grises` ZI p62 M2 Taille Grande) ; traits `bestial`, `nerveux`, `vol`, `dresse-revenir-a-la-maison` présents.
- `EDSH 09 l.61-70` **[PNJ·neuf]** Ewald Auffarth, Maçon (Argent 1) — M4 CC24 CT22 F48 E41 I32 Ag27 Dex51 Int32 FM24 Soc37 B14 ; Esquive 65, Métier (Maçon) 56, Résistance 63 ; Infatigable, Maître artisan (Maçon), Très fort ; Arme (Marteau) +8 — **absent** (sonde : `git grep -n -i "auffarth" -- src/data projets` = 0).
- `EDSH 09 l.76-85` **[créature·neuf]** Rejeton du Chaos — M5 CC65 CT- F42 E56 I23 Ag24 Dex27 Int- FM- Soc- B56 ; Armure 5 (10), Bestial, Corruption (Modérée), Immunité Psychologique, Insensible à la douleur, Morsure +7, Peur 2, Taille (Énorme), 4 Tentacules +5 (enchevêtrement, Avantage → morsure sur tous les enchevêtrés) ; Taille Énorme : Terreur 2, Dégâts doublés contre Taille Moyenne, Terreur 3 et triplés contre halflings — **absent** (sonde : `git grep -n -i -E "rejeton du chaos|chaos spawn" -- src/data projets` = 0 ; seule trace : `projets/atelier-pnj/conversion-v1.ts:110` `'guide-chaos-spawn': 'Rejeton de Slaanesh'`, et aucune créature « Rejeton » dans `creatures.json`) ; traits `immunite-psychologique`, `insensible-a-la-douleur`, `tentacules`, `morsure`, `taille` présents.

## Hors périmètre / non couvert

- Chaque livre : fichiers `00 Index`, `01 Couverture`, `02 Credits`, `03 Sommaire` non lus en détail (index/crédits/sommaire, pas de contenu de jeu) ; lus seulement les titres en listing.
- Lignes très longues tronquées à l'affichage (jusqu'à ~900-1500 caractères par ligne selon les fichiers) : NDS 05 (fin de la ligne 5), NDS 06 l.65, l.81 (fin), CQF 07 l.45 (fin du chaman vagabond), CQF 08 l.66, l.76, l.209, l.221, l.225, CQF 09 l.60, l.107, l.113, CSTF 11 l.81 : lus pour partie (compléments par `cut -c` ciblés sur NDS/CQF 08), jamais intégralement. Aucune entité chiffrée n'y a été repérée dans les parties lues.
- Les fichiers `Source/` de CQF 08 et 09 contiennent des octets non UTF-8 (lus via `iconv -c`) : les numéros de ligne restent valides, certains caractères accentués ont pu être perdus à l'affichage.
- Non rapprochés valeur par valeur : `trappings#bombe-incendiaire` vs Gismondo ; mutations individuelles des mutants NDS (tentacules, fourrure) ; `traits#armure-gardiens-runiques`.
- Narratif sans valeur mécanique, volontairement ignoré : L'Homme à la Capuche (auberge, enceinte, relais ; seules valeurs : porte D +0 DR 2 `NDS 06 l.73,113`, chambres Crochetage +0 DR 3 `l.119`, boîte D -10 DR 3 `l.135`), le bac, la bourse 12 pistoles et 42 sous (`NDS 06 l.9`), Bertille Lindemann, père Lothar Schmitt, Gerwine Brotzmann et Gunter (EDSH, sans profil), le Kaye spectral (sans profil), les rumeurs-textes des têtes parlantes (`EDSH 08 l.98-108`, scénarisées non aléatoires), le carnet d'Ute (`EDSH 08 l.27-33`), le pendentif d'Ute, les barèmes de PX (NDS 09, CQF 09 l.182-191, CSTF 10 l.23-32, EDSH 09 l.101-111), la boîte « 10 CO 29/15 » de `NDS 06 l.135` (valeur illisible à la source).
- Aucun commentaire de poison (paraphrase RAW / excuse / pierre tombale) rencontré dans les fichiers de données lus ; les fichiers de code `projets/` n'ont été lus que par `git grep` ciblé.
- Vocabulaire moteur : aucune conclusion d'absence de couture/op/Condition n'est rapportée ici (inventaire d'entités de données seulement) ; `docs/vocabulaire-mecanique.md` et `docs/index-moteur.md` non consultés.

