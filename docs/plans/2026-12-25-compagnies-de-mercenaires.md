# Engager une compagnie de mercenaires entière, la rejoindre, en prendre la tête

Ticket: #7860

## But

laurent, 2026-12-25 : « il existe des groupes de mercenaire. Y a un système qui gère ça ou un texte qui en parle ? », « le joueur peut faire partie d un groupe de mercenaire voir en diriger un ? ».

Fini : au duché d'Ubersreik, le joueur trouve une compagnie franche, l'engage avec son capitaine et ses soldats, la voit marcher et se battre avec lui, la paie, risque de la perdre au profit d'un ennemi, peut prendre celle d'un ennemi ; et le héros qui en a rejoint une peut en prendre la tête.

## Ce que disent les livres

- Un contrat pour une durée, au plus offrant ; certains changent de camp en pleine campagne ; malheur à l'employeur qui viole le sien (AA 04 l.32, l.57). « Si vous ne pouvez pas les battre, achetez-les ! » (AA 04 l.252).
- Une licence de recrutement s'achète au dirigeant du lieu, un noble ou le conseil d'une ville franche (AA 04 l.88-92).
- Les mercenaires se paient au Statut, chaque jour ; impayés deux jours, ils partent, sauf Commandement (ADE II 08 l.55-56). Déjà joué par `soldeDesTroupes.ts`.
- Au duché : les Maraudeurs du duc Trott, enrôlés par les Jungfreud alliés par mariage, tiennent Alteberg sous Absolem (AU2 55 l.9-27 ; AU2 49 l.7-9). La Compagnie Nuvala, des piquiers tiléens, doute de lui (AU2 55 l.71). Un chef se défie au combat (AU2 55 l.83).

## Audit du neuf

Déjà là et réemployé : la loyauté des capitaines, leur défection et le débauchage à quatre semaines de solde (`chefs.ts`, `viesDesChefs.ts`) ; la solde et ses impayés (`soldeDesTroupes.ts`) ; `Compagnie.sert`, qui impute déjà une garde à son joueur ; `compagnieRejointe.ts`. Neuf : un seul champ, `Compagnie.franche`, un module `franches.ts`, une règle `compagnies-franches` au catalogue, deux champs à la compagnie de départ de la carte.

## Choix (valeurs maison, la règle `compagnies-franches` le dit)

1. **Une compagnie franche est une compagnie**, pas une faction. `franche.jusqua` : la fin de son contrat ; absent, elle est libre et sans faction. Sous contrat, elle porte pour de bon la faction de son employeur, donc défend ses lieux, prend pour lui et se bat dans son camp sans rien de neuf ; l'employeur joueur est `sert`.
2. **Engager** : huit semaines, la première payée d'avance (solde de ses hommes et Statut de ses membres), plus une semaine de licence chez un noble ou un conseil autre que l'employeur, qui la refuse à son ennemi. Un capitaine qui tient l'employeur pour rival refuse. Aucun Test : elle est à vendre.
3. **La payer** : la solde existante, tirée sur la bourse de l'employeur. Impayée, elle ne se disperse pas : elle passe à l'ennemi le plus proche qui prend des hommes, sinon redevient libre.
4. **La perdre ou la prendre** : loyauté rompue, comme aujourd'hui ; à vendre (`seVend`) depuis une semaine au moins, un ennemi l'achète. Le joueur la débauche par le geste existant, même sans faction. Tous ses hommes suivent leur capitaine. Un contrat neuf court alors.
5. **Elle suit son employeur joueur** : même ordre que lui au même lieu, sinon elle le rejoint.
6. **L'ordinateur engage** : une compagnie libre depuis deux semaines sert la maison noble la plus proche qui a une ennemie, si elle n'en a pas déjà une : les bandes du duché, bien plus proches, l'engageaient d'abord.
7. **En prendre la tête**, pour le groupe qu'elle emploie : son capitaine mort, pendant une semaine, Test de Commandement, sans Test si le mort l'estimait au plus haut (le successeur désigné) ; ou défier le capitaine après quatre semaines, au Corps à corps opposé ; perdu, le groupe est chassé. Gagné, ses membres, ses hommes et son nom passent à la compagnie du groupe, et le contrat en cours devient un contrat d'épée (#7712), sauf si le groupe est déjà lié à l'employeur.
8. **Jamais relevée** : une compagnie franche n'est posée qu'au départ ; ni levée ni oubli. Le contrat d'épée paie la solde versée, demi-solde comprise.

Hors du duché : aucun temple de Myrmidia sur les cartes jouées, le hall de la guilde n'a pas où se poser ; on engage en parlant au capitaine. Les autres compagnies nommées sont à Rémas, Bergsburg ou Khypris, hors des cartes à tour de campagne.
