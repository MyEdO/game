# Plan global — 2026-12-01

Ticket: #5197

Plan de Laurent du 2026-12-01 au matin, remis à l'état de GitHub le 2026-12-01 à 19 h UTC. Il remplace l'ordre de la passation du 2026-11-30 (`docs/plans/2026-11-30-passation-plan-du-compte.md`), dont les décisions de Clément, la section « CI et file de fusion » et les croisements avec Codex restent valides.

Demande de Laurent, 2026-12-01 : « J'ai un claude disponible qui peut avancer sur d'autres tickets. Tu peux mettre a jour le plan global ? »

Consigne de Laurent dans ce plan, 2026-12-01 : « Avance un chantier a la fois. »

Tenue des tickets : skill `se-coordonner-entre-comptes`. Un ticket se prend en écrivant `Statut` et `Tenu par`, jamais s'il nomme un autre fil.

## Libres et prêts, pour un Claude d'un autre compte

Relevé le 2026-12-01 à 19 h UTC : ticket ouvert, `Statut` vide, blocages déclarés au ticket fermés. Dans l'ordre. Aucun ne recoupe les deux fils du projet claude.ai (section suivante) ; les croisements avec d'autres fils sont dits, et se règlent par courrier avant de toucher le fichier commun.

| Rang | Ticket | Pourquoi maintenant | Croisement à prévenir |
|---|---|---|---|
| 1 | #5220 Kit d'interface commun (L7) | « À reprendre maintenant » de Laurent : les pions sont fusionnés, l'inventaire des composants peut commencer, en mesurant d'abord ce que les maquettes (#4585) conditionnent encore du kit. Débloque les écrans de #5202, #5204 et #5205 | `projets/roguelite/src/kit.ts` : le fil roguelite (#5213) |
| 2 | #5232 L2 : le roguelite compose son catalogue | Ses blocages sont levés : #5069 et #4932 fermés, la porte des armes Défensives de #5078 est sur `main` par #5511 (courrier du 2026-12-01 au ticket) | `projets/roguelite` : fil roguelite ; armes et Parade : #5078 (Codex), #5512 |
| 3 | #5488 Les valeurs `tire` d'un Flow par la porte unique des jets | Aucun blocage. Débloque #5489 du fil roguelite : courrier sur #5489 à la fusion | `src/noyau/combatEffects.ts` : #5078 (Codex) |
| 4 | #5347 L'auteur d'une mise hors de combat, `onSlain` et `onKill` | Aucun blocage. Débloque #5223 (PX), dont l'autre blocage #5251 est fermé ; #5223 suit dans le même couloir | `src/noyau/combatFlow.ts`, `src/engine/ops.ts` : #5078 (Codex) |
| 5 | #5081 lot B : Compendium et hôtes | #5079 est fermé. Tenu par le projet claude.ai qui a passé la main le 2026-11-30 : sa passation en confie la suite ; reprendre en écrivant `Tenu par` et en laissant au ticket un courrier qui cite la passation | Courriers de #5079 et #4932 du 2026-12-01 au ticket |
| 6 | #5041 Remesure de la file de fusion | Prévue mercredi 2026-12-02 (le ticket porte le protocole). Même tenue et même geste que #5081 | — |
| 7 | #4907 PX des Hommes de main (`LDB 75 l.11`) | Aucun blocage ; règle de jeu, donc cérémonie d'arbitrage pour la lacune de `LDB 76 l.9` | Prérequis partagé avec #5199 (fil roguelite) et #5222 |
| 8 | Petits tickets libres : #5509 (lint des marques), #5508 (rejeu de CI depuis un worktree), #5498 (Mise à sac), #5512 (Parade d'une arme Défensive) | À prendre entre deux lots | #5498 : `src/engine/items.ts` avec #5075 (Codex) ; #5512 : #5078 (Codex) |

Pas pour un Claude en cloud : #5520 (intégrer 9 PDF VF), les PDF ne sont que sur le poste de Clément.

## Tenus par le projet claude.ai, à ne pas prendre

**Fil roguelite.** #5122 lot B des soins est fermé (PR #5469). En cours : #5468, le prix commun des services (PR #5519). Ensuite #5213 (quêtes), puis #5199 (solde du parent des compagnies) et #5214 (compagnie de l'IA, qui déclare aussi « Bloqué par #5205 »), et #5489 (paiements des événements de mer et des tuteurs, après #5468 et #5488).

**Fil du lieu unique** (épique #5064, plan `docs/plans/2026-12-01-lieu-unique.md`). Fusionnés : la désignation unique (PR #5510), la spécialisation Main pourpre (#5517, PR #5518), les flux déclarés par un système (#5501, PR #5503). En cours : #5473 L2b, les factions (PR #5522). Ensuite #5513 (les Groupes d'un membre de faction), puis #5218 (le livre d'un projet, qui se déclare « Bloqué par #5068 »). #5212 et les sous-tickets de #5064 (#5490, #5491, #5493, #5484) sont dans ce couloir.

**Fusionnés aujourd'hui hors de ces deux fils.** #5330 (LRC, LRCC et PDTC intégrés, PR #5521).

## Tenus par d'autres comptes, à ne pas prendre sans courrier

- #4574 Journal du noyau : un Claude d'un autre compte. Les jets avancent (PR #5496, #5502, #5507, #5516 fusionnées le 2026-12-01).
- Codex : #5078 famille combat (PR #5515 en brouillon), #5075 objets et commerce, #5077 maritime et fluviale, #865, #4314.
- #5274 Fouille d'une ruine : son blocage #5224 est fermé, mais il reste tenu et vient après la bataille.
- D'autres projets : #4843, #4804. 3D hors plan : #4413, #4379, #4351, #4002, #3842, #3280, #3173.

## Chemin de Malepierre

1. #5078 (Codex) → #5222 → #5202 → #5203. Le catalogue de combat permet de reprendre les gages et la déroute (#5222), puis le coût d'une recrue (#5202, « Bloqué par #5222 »), puis la bataille (#5203, dont les autres blocages #5200 et #5098 sont fermés).
2. Après la bataille : la fouille #5274, l'après-bataille #5204 (bloqué par #5203 et #5199), les écrans de gestion #5205 (bloqué par #5204 et #5220). La première publication passe par la campagne #5215, dont la conception attend la validation de Clément.

## Autres dépendances

- #5068, la bascule du catalogue, attend les familles encore ouvertes, dont #5075, #5077 et #5078 (Codex). #5218 l'attend aussi.
- #5210 (plusieurs camps) et #5211 (déclencheurs en combat) attendent #5205 ; #5275 attend #5210 ; #5221 (tour de campagne) attend #5212 et #5199.
- En sommeil : #4585 et #4411 jusqu'à #5236, qui attend #5220. La 3D est hors plan.
