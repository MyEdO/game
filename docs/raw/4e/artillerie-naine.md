# Atlas RAW — Artillerie naine (Dwarf Player's Guide)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
> Chaque champ **Implémente** référence le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Équipe et Compétence d'une pièce naine](#équipe-et-compétence-dune-pièce-naine)
- [Incident de Tir d'une pièce naine](#incident-de-tir-dune-pièce-naine)
- [Canon de campagne et canon Tempest](#canon-de-campagne-et-canon-tempest)
- [Pièces de campagne : profils et règles propres](#pièces-de-campagne--profils-et-règles-propres)
- [Canon Breaker](#canon-breaker)
- [Armes installées à bord ou en fortification](#armes-installées-à-bord-ou-en-fortification)
- [Torpille et ses incidents](#torpille-et-ses-incidents)

---

## Équipe et Compétence d'une pièce naine

**Source :** DPG 27 l.5-7

Une pièce suit les règles des armes à distance, et le Groupe Catapulte est neuf (DPG 27 l.5) :

> « Unlike Human Engineering weapons, not every Dwarf Engineering weapon uses blackpowder — the *Blackpowder* and *Damaging* Qualities only apply to Engineering weapons if explicitly listed in their profile. » — DPG 27 l.5

Le malus par servant qui manque ou qui ignore la Compétence (DPG 27 l.7) :

> « All weapons in this section require a crew of three and the Ranged (Engineering) Skill. For each crew member lacking the appropriate skill, or for every skilled crew member below the required number, the Test is made at a (-10) penalty. » — DPG 27 l.7

Cet effectif de trois contredit les profils, qui portent chacun leur *Crewed* (DPG 27 l.24-36, l.101-108) : le Projet lit celui du profil.

**Implémente :** [État calculé](../implemente.generated.md#4eartillerie-naineequipe-et-competence-d-une-piece-naine)

---

## Incident de Tir d'une pièce naine

**Source :** DPG 27 l.9-18

La table remplace, pour ces pièces, celle du cœur (DPG 27 l.11) :

> « This table replaces the section on misfires in ***WFRP*** Core Rulebook. On any failed roll that is also a double, roll a d100 and consult this chart. For Torpedos, see the Misfire Table under that entry. » — DPG 27 l.11

> « | 01-45 | The weapon fails to fire. The weapon can be cleared and reloaded in 1d3 rounds.                         | » — DPG 27 l.16

> « | 46-85 | Hang fire. The weapon fails to fire as above, but there is a 50% chance it will fire in the next round. | » — DPG 27 l.17

> « | 86-00 | Catastrophe! The weapon explodes, dealing its maximum damage to the crew.                               | » — DPG 27 l.18

**Implémente :** [État calculé](../implemente.generated.md#4eartillerie-naineincident-de-tir-d-une-piece-naine)

---

## Canon de campagne et canon Tempest

**Source :** DPG 27 l.26, l.56-58, l.103, l.127-129

> « | Field Cannon | 100 GC | 50 | Rare | 75 | +14 | Blackpowder, Blast 2, Crewed 3, Damaging, Dangerous, Reload 6 | » — DPG 27 l.26

> « A Dwarf field cannon only misfires on an even-numbered double that is also a failed roll. Barak Varr makes use of a somewhat larger version on its heavy ships, called the 'Tempest' cannon, with 50% greater range and an additional D+2. » — DPG 27 l.58

> « | Tempest Cannon | 150 GC | 60 | Exotic | 120 | +15 | Blackpowder, Blast 2, Crewed 3, Damaging, Dangerous, Reload 6 | » — DPG 27 l.103

Le canon des Barbe-de-Bronze en part : [Forteresses naines](forteresses-naines.md#canon-des-barbe-de-bronze).

**Implémente :** [État calculé](../implemente.generated.md#4eartillerie-nainecanon-de-campagne-et-canon-tempest)

---

## Pièces de campagne : profils et règles propres

**Source :** DPG 27 l.20-92

> « | Swivel Gun (with bullets) | 20 GC | 5 | Scarce | 30 | +15 | Blackpowder, Damaging, Dangerous, Impale, Penetrating, Reload 4, Spread 3 | » — DPG 27 l.23

> « | Bombard (small cannon) | 40 GC | 30 | Scarce | 50 | +10 | Blackpowder, Blast 2, Crewed 2, Damaging, Dangerous, Reload 4 | » — DPG 27 l.24

> « | Dwarf Mortar* | 45 GC | 30 | Rare | 75 | +10 | Blackpowder, Blast 2, Crewed 2, Damaging, Dangerous, Reload 3 | » — DPG 27 l.25

> « | Grudge Thrower* | 40 GC | 60 | Rare | 50 | +15 | Crewed 3, Damaging, Imprecise, Reload 3 | » — DPG 27 l.28

> « | Bolt Thrower | 40 GC | 30 | Scarce | 100 | +13 | Accurate, Crewed 3, Impale, Penetrating, Reload 3 | » — DPG 27 l.30

> « | Firethrower | 25 GC | 5 | Rare | 15 | +9** | Crewed 2, Dangerous, Reload 4, Spread 4 | » — DPG 27 l.32

> « | Flame Cannon | 300 GC | 75 | Exotic | 30*** | +11** | Crewed 3, Dangerous, Reload 6, Spread 6 | » — DPG 27 l.33

> « | Dwarf Volley Gun | 15 GC | 5 | Exotic | 30 | +10 | Blackpowder, Crewed 2, Damaging, Dangerous, Impale, Penetrating, Reload 4, Salvo 10 | » — DPG 27 l.34

> « | Organ Gun | 250 GC | 60 | Exotic | 50 | +13 | Blackpowder, Blast 1, Crewed 3, Damaging, Dangerous, Reload 4, Salvo 4 | » — DPG 27 l.35

> « | Goblin-hewer | 150 GC | 50 | Exotic | 50 | +10 | Crewed 3, Hack, Reload 2, Salvo 8 | » — DPG 27 l.36

Tir indirect, flammes et tir forcé (DPG 27 l.38-42) :

> « \*Indirect fire weapons can shoot at targets the attacker cannot see, though this imposes a –30 modifier to hit. Carefully positioned spotters and signallers can provide Assistance (**WFRP Core Rulebook**) to help mitigate these penalties, even if they are not adjacent to the Testing Character. » — DPG 27 l.38

> « \*\*In addition to inflicting Damage, this weapon inflicts 1+SL *Ablaze* Conditions. » — DPG 27 l.40

> « \*\*\*A Flame Cannon can only attack at Long or Extreme Range by supercharging the shot. Any supercharged shot that generates a Fumble automatically generates a Misfire. » — DPG 27 l.42

Canon pivotant, bombarde et mortier (DPG 27 l.46-54) :

> « When firing multiple projectiles, the swivel gun has the **Blast (2)** Quality. Effective use of the swivel gun requires two trained crew with the Ranged (Swivel Gun) Skill, one to fire the gun, the other to set up the tripod. » — DPG 27 l.46

> « A crew of two Dwarfs can carry it to a new location and set it up in 1d3 rounds. It can then be fired on the next round. Both gunners must have the Ranged (Bombard) Skill. A single crewman can operate the bombard, but not move it, and the reload time is doubled. » — DPG 27 l.50

> « While a line of sight to the target is not necessary, all shots from a mortar are a **Hard (-20)** Test, unless there is a spotter to relay precise information about the target. The mortar crew consists of two Dwarfs, each of whom has the Ranged (Mortar) Skill. » — DPG 27 l.54

Canon à salves et orgue (DPG 27 l.80-88) :

> « The volley gun requires a crew of two with the Ranged (Blackpowder) Skill. A crew of one can fire it with no penalty, but the reload time is doubled, nor can it be moved. » — DPG 27 l.80

> « The organ gun consists of five light cannons set on a frame and designed to fire in a volley, though each may fire individually, too. » — DPG 27 l.88

**Implémente :** [État calculé](../implemente.generated.md#4eartillerie-nainepieces-de-campagne-profils-et-regles-propres)

---

## Canon Breaker

**Source :** DPG 27 l.102, l.123-125

> « | Breaker Cannon | 60 GC | 40 | Rare | 60 | +12 | Blackpowder, Blast 2, Crewed 2, Damaging, Dangerous, Reload 4 | » — DPG 27 l.102

> « The breaker is the standard gun on Barak Varr's ships and is a lighter version of the field cannon. » — DPG 27 l.125

**Implémente :** [État calculé](../implemente.generated.md#4eartillerie-nainecanon-breaker)

---

## Armes installées à bord ou en fortification

**Source :** DPG 27 l.94-117, l.119-149

> « Other weapons are only suitable when fired from the range and vantage point of skycraft. The weapons below can be found installed in Dwarfen vehicles or fortifications, and cannot usually be operated except when occupying those positions. » — DPG 27 l.96

> « | Clattergun | 15 GC | 5 | Rare | 50 | +10 | Blackpowder, Damaging, Dangerous, Impale, Penetrating, Reload 4, Spread 2 | » — DPG 27 l.101

> « | Thunder Cannon | 500 GC | 100 | Exotic | 200 | +20 | Blackpowder, Blast 2, Crewed 5, Damaging, Dangerous, Reload 10 | » — DPG 27 l.104

> « | Steam Gun | 10 GC | 10 | Rare | 5 | +8 | Dangerous, Penetrating, Reload 3, Spread 5 | » — DPG 27 l.106

> « | Brimstone Gun | 25 GCC | 10 | Rare | 30 | +12* | Blackpowder, Damaging, Dangerous, Penetrating, Reload 4, Repeater 3 | » — DPG 27 l.107

> « | Nautilus Torpedo Tube | 250 GC | 40 | Exotic | 100 | +14 | Blackpowder, Blast 4, Crewed 2, Damaging, Dangerous, Reload 8 | » — DPG 27 l.108

> « | Aerial Bomb | 3 GC | 1 | Rare | 50** | +10 | Blast 3, Dangerous, Impact, Penetrating | » — DPG 27 l.110

> « | Grudgebuster Bomb*** | 10 GC | 1 | Exotic | 50** | +10 | Blast 6, Dangerous, Impact, Penetrating | » — DPG 27 l.111

> « \*In addition to inflicting Damage, this weapon inflicts the *Ablaze* Condition on affected targets. » — DPG 27 l.113

> « \*\*This weapon can only fire at targets directly below the vehicle. The weapon's Range denotes vertical distance, with shots beyond Extreme Range presumed to land far wide of the target. Explosives installed in a vehicle's bomb racks may be fired at any point during a vehicle's Move, allowing the pilot to fly over a target, drop their payload, then continue their movement after if they wish. » — DPG 27 l.115

> « \*\*\*After making an attack with a Grudgebuster Bomb, scatter the attack (**WFRP Core Rulebook**) as though it had missed, then inflict Damage a second time, this time with the *Blast 3* Quality. If the scatter roll is a 9 or 10, the bomb fails to bounce, and the second instance of Damage does not trigger. » — DPG 27 l.117

Le canon *Thunder* se pointe par un Test de plus (DPG 27 l.133) :

> « In addition to the Ranged (Engineering) Skill to fire, properly operating the aiming mechanisms requires a successful **Challenging (+0) Trade (Engineering)** Test. On a failure, each -1 SL counts as a -10 penalty to the **Ranged (Engineering)** Test. » — DPG 27 l.133

**Implémente :** [État calculé](../implemente.generated.md#4eartillerie-nainearmes-installees-a-bord-ou-en-fortification)

---

## Torpille et ses incidents

**Source :** DPG 30 l.149-167

> « Each submersible carries four, which may be fired either while on the surface or, ideally, from below at an unsuspecting enemy. » — DPG 30 l.151

> « | 500 | 100 | Exotic | 1,000 | +14 | Damaging, Dangerous, Reload 5 | » — DPG 30 l.157

> « Torpedoes have a reputation for being somewhat unreliable. While a failed **Challenging (+0) Ranged (Engineering)** Test indicates a simple miss, and failure that is also a double requires a roll on the Torpedo Misfire Table. » — DPG 30 l.159

> « | 01-45 | The clockwork engine stalls, and the torpedo fails to fire. Another attempt is possible in 1d3 rounds. | » — DPG 30 l.165

> « | 46-85 | The warhead is a dud. | » — DPG 30 l.166

> « | 86-00 | Catastrophe! The torpedo becomes stuck in the tube, but the timer on the explosive is running. The crew have 2d3 rounds to either eject the torpedo or stop the timer before it explodes. | » — DPG 30 l.167

**Implémente :** [État calculé](../implemente.generated.md#4eartillerie-nainetorpille-et-ses-incidents)

---
