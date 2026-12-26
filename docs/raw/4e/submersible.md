# Atlas RAW — Submersible (Dwarf Player's Guide)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
> Chaque champ **Implémente** référence le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Profil d'un submersible](#profil-dun-submersible)
- [Plonger et remonter](#plonger-et-remonter)
- [Air d'un submersible](#air-dun-submersible)
- [Pression sur la coque](#pression-sur-la-coque)

---

## Profil d'un submersible

**Sources RAW :** `DPG 30 l.49` (table) · `DPG 30 l.109` · `DPG 30 l.113` · `DPG 30 l.121` · `DPG 30 l.151-167`

- Deux tourelles, l'une à la proue, l'autre à la poupe, chacune d'un canon *Breaker* ; deux tubes lance-torpilles à la proue (l.109, l.113).
- Équipage normal : 20 (l.121).
- Quatre torpilles à bord, tirées en surface ou sous l'eau, qui frappent sous la flottaison (l.151) ; leur profil est à
  l.157, leurs ratés à l.159-167 : [Les torpilles](deplacement.md#véhicules-à-vapeur-nains--dpg-21-28-à-30).

**Implémente :** [État calculé](../implemente.generated.md#4esubmersibleprofil-d-un-submersible)

**Voir aussi :** [Artillerie naine](combat.md#artillerie-naine--dpg-27), [Véhicules à vapeur nains](deplacement.md#véhicules-à-vapeur-nains--dpg-21-28-à-30)

---

## Plonger et remonter

**Sources RAW :** `DPG 30 l.111` · `DPG 30 l.115`

- Un équipage entraîné plonge en moins d'une minute ; remonter vide les ballasts à l'air comprimé (l.111).
- Sous l'eau : Mouvement 2, canons *Breaker* muets, torpilles permises ; hors d'atteinte du tir ennemi, sauf arme sous-marine ou retour forcé à la surface (l.115).

> **Verbatim** (`DPG 30 l.115`) : « Whilst underwater, it reduces its Move to 2, and cannot fire its Breaker Cannons. However, it may still fire its Nautilus Torpedoes, and is effectively immune to enemy fire — unless the enemy has a means to launch underwater attacks, or can force the submersible to resurface. »

**Implémente :** [État calculé](../implemente.generated.md#4esubmersibleplonger-et-remonter)

**Voir aussi :** [Air d'un submersible](#air-dun-submersible), [Pression sur la coque](#pression-sur-la-coque)

---

## Air d'un submersible

**Sources RAW :** `DPG 30 l.115-117`

- Une heure sous l'eau sans danger, à 30 yards au plus (l.115).
- L'heure passée, l'équipage suffoque, sauf après trois heures de surface au moins (l.117) : [Suffocation](traumatisme.md#14-noyade-et-suffocation).
- Une surface plus courte n'est pas chiffrée.

> **Verbatim** (`DPG 30 l.117`) : « After one hour, the effects of oxygen depletion and boiler fumes begin to suffocate the Nautilus' crew (**WFRP Core Rulebook**), unless the vessel resurfaces for at least three hours. »

**Implémente :** [État calculé](../implemente.generated.md#4esubmersibleair-d-un-submersible)

**Voir aussi :** [Plonger et remonter](#plonger-et-remonter)

---

## Pression sur la coque

**Sources RAW :** `DPG 30 l.119`

- Au-delà de 30 yards : Test d'Endurance de la coque **Intermédiaire (+0)** toutes les 10 minutes environ, plus difficile aux profondeurs extrêmes, sans chiffre ; manqué, 30 Blessures.
- Un équipage entraîné anticipe la limite par des Tests de Voile (Nautilus) et de Métier (Ingénieur).

> **Verbatim** (`DPG 30 l.119`) : « The Nautilus makes a **Challenging (+0) Toughness** Test every 10 minutes or so it spends at lower depths, with increased difficulties for extreme depths. If the Test is failed, the vehicle suffers 30 Wounds from springing leaks and the buckling hull. »

**Implémente :** [État calculé](../implemente.generated.md#4esubmersiblepression-sur-la-coque)

**Voir aussi :** [Air d'un submersible](#air-dun-submersible)
