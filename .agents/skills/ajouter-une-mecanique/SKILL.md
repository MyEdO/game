---
name: ajouter-une-mecanique
description: À utiliser quand on implémente l'effet d'un trait, talent, qualité, mutation, maladie, atout ou consommable — ou dès qu'on est tenté d'ajouter un champ ad hoc, un type dédié ou un dispatch par nom d'entité pour un effet mécanique.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-une-mecanique/SKILL.md -->

# Ajouter une mécanique d'entité

Lire **`docs/ajouter-une-mecanique.md`** — d'abord CHOISIR LE CANAL : `passive: GameOp[]` (continu,
collecteur `passiveMods`), `effects: TriggeredEffect[]` (déclenché, dispatcher UNIQUE `fireTriggers`),
`capabilities` (lu par le moteur). Tout effet s'exprime en `GameOp[]` édité au Codex (`GameOpEditor`).
« Difficile à exprimer » n'autorise JAMAIS la machinerie : on étend le vocabulaire
(`GameOp`/`Formula`/`Condition`) — frontière détaillée dans `docs/combat-events-coherence.md`.

- Implémente à la granularité de l'unité de la phrase RAW (déplacement, Round, rencontre, nuit) :
  agrège jusqu'à elle avant d'évaluer le prédicat, jamais au grain du moteur. Avant de taguer
  `maison` une cadence, demande si le livre a déjà une unité d'événement : seul son vrai silence
  appelle la règle 7. Un garde anti-répétition keyé (`lastXKey`) signale l'agrégation manquante.
- RAW qui renvoie au MJ : une valeur qui dépend de ce que le CONTENU connaît est un champ éditable de
  l'entité (règle 2), pas un réglage global. Une fourchette « d'ambiance » est presque toujours un
  budget d'AUTEUR (XP d'objectifs mineurs) : cherche la branche ou l'objectif qui la porte.
- Le corps d'une créature n'est pas un objet : une règle qui nomme une armure ou une lame (Perforante
  LDB 62 l.270, Taille LDB 62 l.307) exclut le corps (LDB 85 l.33 et LDB 85 l.39) par la donnée
  (`appearance.armurePortee`, qui ne dit pas le matériau ; `TraitInstance.natural`), jamais par une
  exclusion au cas par cas. Ce qui est manufacturé devient un `ItemInstance` (patron
  `src/engine/conjuredWeapons.ts`) ; l'Indice du trait Arme inclut déjà le Bonus de Force
  (LDB 85 l.35), il ne se recompte pas. Fiche `user-doctrine-corps-de-creature-n-est-pas-un-objet`
