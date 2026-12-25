# Propositions : commerce (2026-11-17, #3935)

Compte rendu des dix états dessinés pour la halle, le Marchandage et le port, des écrans sans image d'intention.
Contenu lu au code (`src/hote/`, `src/noyau/`, `src/i18n/messages/fr.ts`), jamais le design d'un écran existant.
Sources au dépôt : trois écrans de `sources/maquettes/`, chacun la liste de ses états au format de
`sources/maquettes/maquette.ts`, dessinés par `sources/rendu.html` (`node scripts/maquettes/rendre.mjs <écran> <sortie.png>
--format 16:9 [--etat <état>]`) : `halle` (`halle-achat`, `halle-vente`, et `la-main`, la halle vue d'un invité, au compte rendu de `outils.md`), `marchandage` (`marchandage-avant-le-de`,
`marchandage`) et `port` (`port`, `port-negoce`, `port-achat`, `port-chantier`, `port-recrutement`,
`port-recrutement-surcharge`, `port-avitaillement`), et `tenir-un-lieu` et `gouverner-une-ville` (sections du même nom). Le kit les dessine sur les zones de l'hôte (`src/hote/commerce.ts`,
`src/hote/arrivee.ts`) : gabarits `commerce` (`hotes/kit/commerce.ts`) et `escale` (`hotes/kit/escale.ts`, le port vu comme
un lieu et les trois arrivées de `voyage.md`), l'achat et la vente composés par `sources/maquettes/negoce.ts` ; le Marchandage
est la fenêtre du jet du kit (`hotes/kit/tour.ts`) à la place du groupe. Les décors de la halle et du quai et la carte du
port vivent dans `sources/commerce/commerce.js`.
Premières maquettes : chaque « choix à valider » attend l'utilisateur.
- À valider (#4585) : la page d'un service garde au pied de son corps une place fixe (`page/pied`, 50 de haut),
  vide quand rien n'y va ; les bourses du groupe y tiennent en une rangée de cinq cases : chaque héros par son
  portrait et sa part, ce que sa bourse contient au survol, le −/+ autour du portrait de la part réglée, puis le
  total des parts ; le corps raccourci d'autant dans tous les états, sauf sur une page à cinq voies ou plus où rien ne se paie
  (`page/corps-sans-pied`, #7791).
- À valider (#4585) : pour tenir dans ce corps, une voie de la page (vente, travail du chantier, soin) montre son
  nom, son Test et son prix, ce qu'elle fait au survol ; le seuil de la recherche d’acheteur passe dans son Test (« Acheteur ≤ 60, puis Marchandage ») ;
  la phrase qui explique une quantité ou une ligne passe au survol de son libellé (la part minimale du négociant,
  la contenance d'un tonneau, sa contenance en litres restant écrite) ; les porteurs de la page sans rubrique
  « Porteur » ; les salariés du bord deux par rang.

Cible écrite suivie : `../ecrites/lieu.md` (halle : ligne par denrée, chargement, lots, billet de rumeur ; port : un
lieu ; Marchandage : le bandeau de jet du combat à sa place). Règles du 2026-11-16 appliquées par-dessus : un choix
parmi beaucoup d'éléments se met en scène dans son lieu avec ses PNJ ; un service vit sur la page des services de son
lieu.

Textes repris du jeu : libellés de `src/i18n/messages/fr.ts` (`ecran.marche.*` l.1150-1164, `out.bargain*`
l.1899-1910, `lm.rumeur` l.2589, `port.*` l.4061-4104) ; répliques d'accueil de `src/data/lieux-services.json` ; port
de Salzenmund de `src/data/naval-ports.json`.

Exemples chiffrés, sans valeur de règle : bourses des héros et part de chacun, seuil de Marchandage d'Aldric (45),
dés tirés, cale 240 / 300 Enc et coque 52 / 60 de la cogue, durées de mer (3 j, 2 j) ; aux pages du port, les avoirs
(31 CO, 30 CO 9/–, 32 CO 6/–, 31 CO 3/– : un groupe qui vient de vendre ses céréales), l'équipage à bord et les
quantités réglées.

Pièces : les hôtes de la scène (offres, porteurs, navire, services, constructeur) en colonne entre le rail et la
page, en deux colonnes devant la carte du port ; jauge de porteur ; réglette de quantité ; voies d'un lot. Le
bandeau de jet opposé est celui du combat.

## halle-achat
- Page des services de Kemperbad ouverte sur « Marché » (rail : Auberge, Marché, Forgeron, Temple, Port, de
  `src/data/lieux-services.json`). Les offres sont les négociants de la halle : un cartouche par denrée (Laine 350 Enc à 2/– / Enc ; Vin 280 Enc à 6/– / Enc, « Évaluer le vin »).
- Les porteurs du groupe (charrette 25 Enc, `src/data/vehicles.json` ; mule 14 Enc).
- Page « Le chargement » : porteur et sa jauge, Enc à acheter (de 10 à 25), prix de base, lot partagé +10 %,
  estimation, les bourses du groupe au pied de la page par `rangeeDeBourses(…)` (entreprise commune, #3004 : la part
  de chaque héros réglable et le total), « Conclure l'achat » (`src/noyau/marcheEnVue.ts:50-88`, `src/hote/ecran.ts:837-871`).
- Billet de rumeur cloué : « Vivres, Bois se vendraient le double à Eilhart. »
- RAW : disponibilité (Taille + Richesse) × 10 MSRC 13 l.26 ; taille de cargaison l.38 ; prix de base l.86-91 (laine,
  printemps) ; vin et Évaluation l.95-104 ; lot partagé +10 %, pas moins de 10 Enc l.131 ; rumeur l.180 ; Kemperbad
  l.227 ; Eilhart l.216. Formule : `src/noyau/cargaison.ts:72-85`.
- À valider : les offres en cartouches sur les négociants plutôt qu'en lignes d'un pupitre (la cible écrite du 13 dit
  « une ligne par denrée ») ; le rail des services du lieu gardé ouvert à gauche pendant le commerce ; les porteurs
  dessinés dans la scène et choisis sur la page ; la page de droite pour composer l'achat ; le billet de rumeur cloué
  sous le rail ; « mènera le Marchandage » dit sous le héros qui marchande.
- À valider (#4585) : chaque hôte de la scène dans la case de son genre, 340 de large (226 devant la carte du port) :
  l'enseigne (son nom seul) haute de 76, le porteur ou le navire et ce qu'il porte de 152, l'offre dépliée, l'accueil
  ou le constructeur de 196, 8 px entre deux ; la colonne montre les quatre hôtes de la vente (deux enseignes, la
  charrette et la mule) ; le corps d'une offre dépliée défile sous son cartouche, ses gestes au pied de la case ; la page du service sur la grille commune des colonnes : la tête, le corps qui défile
  (entrées à 6 px), le geste au pied, la note sous lui.

## halle-vente
- La même halle, charrette chargée. Les lots sont sur leurs porteurs : cartouche « Charrette » déplié sur son lot
  (Laine 25 Enc), mule vide ; les négociants ne montrent plus que leur enseigne.
- Page « Le lot » : prix de base, mise à prix à Kemperbad (+5 %), trois voies : Vendre (acheteur sur 60 ou moins,
  puis Marchandage), Brader (moitié du prix de base), Déplacer (vers la mule).
- RAW : acheteur Taille × 10, +30 en place de Commerce, moitié du lot sinon MSRC 13 l.146 ; mise à prix l.150-156 et
  exemple l.174 ; brader à la moitié l.160. Code : `src/noyau/landMarketFlow.ts`, `src/noyau/cargaison.ts:72-85`.
- La table de mise à prix (MSRC 13 l.150-156) et son exemple (l.174) ne donnent pas le même indice de richesse ;
  l'image suit l'exemple (+5 %).
- À valider : la vente lue sur les porteurs (un lot se choisit sur sa charrette) plutôt que dans une liste de
  cargaison ; les trois voies du lot en cartes, la voie choisie armée ; le nombre visé de l'acheteur dit en clair
  avant le jet ; l'achat et la vente en deux états de la même halle plutôt qu'en deux onglets.

## marchandage-avant-le-de
- Le bandeau de jet du combat prend la place du bandeau des héros : Aldric (≤ 45) contre « Le négociant en laine »
  (seuil masqué « ? », `RollMask`, `src/engine/combat.ts`), « Test opposé », les enjeux (Gagné −10 %, Succès Stupéfiant −20 %,
  Perdu +10 %, Négociateur 10 % de plus), les réserves, « Lancer », « Résilience », « Annuler ». Le cartouche du négociant et la page du chargement restent lisibles au-dessus.
- RAW : Marchandage, « augmenter ou diminuer le prix de 10 % », jusqu'à 20 % sur Succès Stupéfiant (+6) ou avec
  Négociateur LDB 59 l.43, MSRC 13 l.127 ; le marchand qui gagne monte le prix (`variationDuNegoce`, `src/engine/bargain.ts`) ;
  marchand 2d10+30 MSRC 13 l.129. Code : `src/engine/bargain.ts:15-29`, `src/noyau/merchantFlow.ts:236`, `:861`.
- À valider : le centre est celui de tout jet avant le dé (`combat.md`, grille d'avant le dé) : le lot et
  l'estimation au sous-titre, « Test opposé » en grande ligne, les quatre enjeux en cartes 1-4, le négociant à droite.
- À valider : tombé, le prix conclu reste visible dans la valeur de la conséquence prix (« −10 % », l'ancien prix
  barré, le nouveau), le chiffre qui décide entre « Conclure » et « Refuser le marché » (fiche
  `user-doctrine-icone-identifie-survol-detaille`).
- À valider : le Marchandage dans le bandeau de jet, la halle restant visible ; les enjeux affichés avant le dé ; le
  seuil du négociant masqué ; « Soutien du groupe » en pastille près du nom.

## marchandage
- Le jet résolu : dés et DR des deux camps, « DR net +4 », « Gagné (−10 % à l'achat) », prix barré et prix marchandé
  (2 CO 15/– vers 2 CO 9/– 6 sc), ligne « Marchandage gagné −10 % » ajoutée au compte de la page.
- Les parts des bourses suivent le prix marchandé. Suites : les réserves, « Conclure », « Relancer » et « Résilience »
  fermées sur une réussite, « Chance : +1 DR », « Pacte », « Refuser le marché » (`src/noyau/merchantFlow.ts:1024`,
  `:667-676`).
- RAW : LDB 59 l.43 ; MSRC 13 l.127, l.158 ; MDG 15 l.385.
- Code de la cargaison : le Marchandage est facultatif. À l'achat, une étape de choix « Marchander » / « Acheter à
  <prix> » (`etapeDAchat`) ; à la vente, l'étape de conclusion « Conclure à <prix> » / « Marchander » / « Refuser le
  marché » s'ouvre au prix proposé, puis, après le jet, « Conclure à <prix> » / « Refuser le marché »
  (`src/noyau/negoceDeCargaison.ts`, `etapeDeConclusion`). Acheteur introuvable : « Proposer la moitié (<n> Enc) » /
  « Renoncer », au meneur (`etapeDeLaMoitie`).
- À valider : le centre de tout jet (`combat.md`, « Bandeau du jet »), même structure que l'attaque : « Réussite », la
  conséquence `prix` −10 % (pictogramme `pieces`, le prix conclu, 594 sous au lieu de 660, au survol, montré ouvert),
  le DR net +4 en petit ; les suites en plaques, « Conclure » armée ; le compte de la page mis à jour dès le verdict.

## port
- Le port est un lieu (Salzenmund, `src/data/naval-ports.json`) : récit, quai, navire du groupe à l'amarre. Les
  services sont des cartouches, en deux colonnes devant la carte : L'entrepôt (déplié, réplique d'accueil,
  « Entrer »), Votre cogue (coque et cale), Chantier naval, La taverne, L'avitailleur.
- Fragment de carte, « Ouvrir la carte », départs « Prendre la mer » (Norden, Hargendorf) ; sortie « Explorer ».
- Code : `src/noyau/portFlow.ts` (`recruterLEquipage`, `avitaillerLeNavire`), `src/noyau/seaVoyageFlow.ts:2345-2403`
  (devis de chantier, réparation, carénage).
- À valider : le port dessiné comme un lieu, ses services en cartouches plutôt qu'en liste ; l'état du navire lu sur le
  navire ; les départs en mer sur la carte du lieu ; un seul cartouche déplié à la fois.
- À valider (#4585) : le récit garde la ligne de sa rubrique, vide hors d'une arrivée : son texte part du même y qu'à
  l'arrivée (`voyage.md`).

## port-negoce
- Page « Services du port » ouverte sur « Négoce de cargaison » (rail : Négoce de cargaison, Chantier naval,
  Recrutement, Avitaillement). Offres sur le quai : Bois 320 Enc, Produits de luxe 360 Enc « Surplus ». « La cale »
  porte le lot du groupe (Céréales 60 Enc).
- Page du lot : prix de base 120 CO, demande +1, prix d'offre, vendeur +2 DR, « Vendre » (nombre visé 80), « Brader »
  au quart (30 CO). Note : « Au port, seule la cale du navire se négocie. » (`src/noyau/cargaison.ts:60-71`).
- RAW : cargaisons et taille MDG 15 l.321-331 ; Marchandage 3d10+40, +1 DR lot partiel, +1 DR Surplus l.335-341 ;
  nombre visé (Taille + Demande) × 10, +30 l.362 ; prix d'offre l.378-383 ; +1 DR, +1 DR Demande l.389 ; brader au
  quart l.399 ; prix l.424-436.
- À valider : le négoce de mer sur la page des services du port, même mise en scène que la halle ; la cale comme seul
  porteur, dite en note ; les avantages de DR du vendeur annoncés avant le jet ; le rail propre au port, distinct du
  rail de la ville.

## port-achat (2026-11-17, #4411)
- Écran 11. La page des services du port sur « Négoce de cargaison », côté achat : l'offre « Bois » dépliée sur le
  quai, la page « Le lot » avec l'Encombrement à acheter (60 sur 320), le prix de base, le lot partiel (vendeur
  +1 DR), 90 CO, les parts des quatre bourses (22 CO 10/– chacun) par `rangeeDeBourses({parts,total})` et « Conclure
  l'achat ». Le bandeau ne porte plus les bourses : elles se lisent au pied de la page.
- Verbes : `fenetreChoisir('port','offre', id)`, `fenetreChoisir('port','encombrement', n)`,
  `fenetreChoisir('port','acheter')` ; paiement `payFromGroup` (entreprise commune, #3004).
- RAW : MDG 15 l.331-341. Code : `src/noyau/portFlow.ts` (`devisDAchatEnPort`, `acheterAuPort`).
- À valider : la réglette d'Encombrement sur la page ; le +1 DR du lot partiel annoncé avant le Marchandage ; les
  parts réglables par bourse, que le noyau ne prend pas en argument (il débite le groupe).

## port-chantier (2026-11-17, #4411)
- Le constructeur en cartouche sur sa cale sèche, ses Améliorations en lignes (Ancre, Bélier, Figure de proue,
  Nid-de-pie, Sabord ; Blindage (bronze) fermé : Salzenmund n'a pas de chantier spécialisé). Page « Le chantier » :
  l'état de la coque et des Salissures, trois voies (Réparer 8 CO, Caréner 15 CO, Poser le Nid-de-pie 5 CO), la
  voie choisie armée, les parts (2 CO chacun), « Réparer la coque ».
- Verbes : `reparerLeNavire()`, `reparerParLeGroupe()`, `carenerLeNavire()`, `installerLAmelioration(traitId, units?)`.
- RAW : réparation 1 CO par Blessure, 1d10 heures MDG 13 l.643 ; par le groupe, Charpentier −10 MDG 13 l.641,
  pièces détachées MDG 15 l.306 ; Salissures MDG 13 l.144-159 ; Améliorations MDG 12 l.197-366 ; pose MDG 15 l.254.
  Code : `src/noyau/seaVoyageFlow.ts` (`devisDeChantier`, `reparerAuPort`, `reparerParLeGroupe`,
  `portCareenVessel`, `installerLAmelioration`).
- À valider : une voie à la fois, pas de devis cumulé ; la durée de pose (1d10 jours) et le Métier 50 du constructeur
  sont des valeurs maison du noyau ; le carénage à 15 CO est 5 % des 300 CO de la cogue, Salissures de niveau 1.

## port-recrutement (2026-11-17, #4411)
- La taverne des marins : les neuf rôles de `src/data/crew-roles.json` en lignes, la solde à la semaine et le nombre
  à bord ; « Mousse » choisi, « Mousses à embaucher » réglé à 2, « Solde ajoutée 2 CO 8/– », « Solde de l'équipage
  18 CO », plaques « Embaucher » et « Débarquer ». Aucun bloc de bourses : l'embauche ne débite rien
  (`recruterLEquipage`, `src/noyau/portFlow.ts`), la solde tombe à la semaine.
- La cogue (#2853) : recrues embarquables (82), recrues sans surcharge (57), solde par semaine de l'équipage à bord
  (15 CO 12/–), aux libellés de l'escale (`ecran.escale.places`, `ecran.escale.sansSurcharge`, `ecran.escale.solde`,
  `src/hote/escale.ts`) ; au pied de la page, l'alerte « Aucun Capitaine à bord. ».
- `port-recrutement-surcharge` (#2853) : la même page sous une cale au-delà de sa Contenance, 27 recrues embarquables,
  7 sans surcharge, et l'alerte du palier de `port.overloaded` (110 %, « Surchargé », –1 M, –1 DR Manœuvre ;
  MDG 12 l.70-79).
- Verbes : `recruterLEquipage(roleId, count?)`, `renvoyerLEquipage(roleId, count?)`.
- RAW : soldes MDG 14 l.293-302. Code : `src/noyau/portFlow.ts` (`rolesRecrutables`, `recruterLEquipage`, `renvoyerLEquipage`).
- À valider : seuls Mousse et Chirurgien sont des lignes du livre, les sept autres soldes sont une correspondance
  maison de la donnée ; l'équipage sans portrait ; « Débarquer » sur la même page que l'embauche.

## port-avitaillement (2026-11-17, #4411)
- L'avitailleur : Biscuits de mer (120), Nourriture préservée (60), Tonneau d'eau (8), chacun sa réglette et son
  prix ; devis 15 CO 8/–, parts 3 CO 17/– chacun, « Avitailler la cale » ; la phrase du tonneau en verbatim.
- Verbe : `avitaillerLeNavire(quantites, tonneaux)`.
- RAW : MDG 14 l.236-252. Code : `src/noyau/portFlow.ts` (`vivresAchetables`, `devisDAvitaillement`, `avitaillerLeNavire`).
- À valider : les jours de vivres que l'achat donne à l'équipage ne sont pas montrés (aucun lecteur ne les sert) ;
  l'Encombrement des vivres dans la cale non montré.
- À valider (#4585) : la cale du port dit ses vivres et son eau douce sur une ligne.

## tenir-un-lieu (2026-12-24, #7672)
- Le lieu dont le groupe voit les hommes, au gabarit `commerce` : `sources/maquettes/tenir-un-lieu.ts`, cinq états validés
  le 2026-12-24 (`../validees.json`). `lieu-hommes` : les hommes par poste, ceux que l'on mobilise ou que l'on laisse, leur
  solde ; `lieu-travaux` : les travaux de défense et leur équipe ; `lieu-chefs` : un chef par poste, qui prend ou quitte sa
  place ; `lieu-habitants` : ce que la semaine fait à la Popularité, l'indemnité ; `lieu-vu-du-dehors` : le lieu qu'un autre commande.
- Le décor `champ` est celui de la bataille de masse (`decorDeLaBataille`, `hotes/kit/bataille.ts`).
- Zones : `src/hote/lieuTenu.ts`, sur `src/noyau/lieuTenuEnVue.ts`. Verbes : `affecterDesHommes`, `prendreLePoste`,
  `quitterLeCommandement`, `indemniserLesHabitants`.
- RAW : travaux EERC 103 l.11-41 ; corvée EERC 104 l.25 ; habitants EERC 108 l.5-39.

## gouverner-une-ville (2026-12-24, #7769)
- La ville dont le groupe voit le conseil, au gabarit `commerce` : `sources/maquettes/gouverner-une-ville.ts`, quatre états
  validés le 2026-12-24 (`../validees.json`). `conseil-qui-vote` : l'affaire à trancher, ses issues et leurs voix ;
  `seigneur-sous-influence` : les voix du conseil et les cinq façons de peser sur l'une d'elles, une par ligne (#7791) ; `charge-a-prendre` : les sièges, celui
  qu'un héros brigue ; `ville-que-l-on-gouverne` : l'humeur, la caisse, et les règles qu'un élu propose de changer.
- Le décor `salle` est celui des soins entre héros, la salle qui recule derrière eux.
- Zones : `src/hote/villeGouvernee.ts`, sur `src/noyau/villeEnVue.ts`. Verbes : `src/noyau/siegerEnVille.ts`.
- « Écarter la rivale » attend l'intrigue (#7489).
- RAW : EERC 100 l.63 ; LDB 09 l.91-93 ; MCLB 02 l.2304 ; MSR 04 l.327-331 ; EDOC 05 l.238-240 ; EDO 10 l.23-39.

## prisonniers (2026-12-24, #7707)
- Les captifs que garde le groupe et les siens aux mains d'un autre, au gabarit `commerce` : `sources/maquettes/prisonniers.ts`, trois
  états validés le 2026-12-24 (`../validees.json`). `un-chef-captif` : un officier, sa garde, et ses cinq sorts, une ligne chacun ;
  `une-troupe-rendue` : vingt soldats mal gardés, que l'on enrôle ; `un-des-votres-pris` : payer, échanger, ou s'évader.
- Une voie fermée dit son refus à la place de ce qu'elle demande.
- Zones : `src/hote/prisonniers.ts`, sur `src/noyau/captifsEnVue.ts`. Verbes : `src/noyau/sortDesCaptifs.ts`.
- RAW : LDB 09 l.124 ; LDB 18 l.46 ; DSLF 086 l.11 ; DSLF 095 l.5-15.

## Non dessiné
- L'achat à l'échoppe (acte individuel, payé par l'acheteur, #3004) n'a pas d'image dans cette famille.
- Halle et port : refus (bourse sous le plancher, porteur plein), aucun acheteur trouvé, moitié du lot proposée,
  évaluation du vin résolue, Marchandage de vente, Marchandage perdu.
- Port : refus des quatre pages (bourses courtes, cale pleine, effectif complet), Amélioration à unités, pose en
  cours.
