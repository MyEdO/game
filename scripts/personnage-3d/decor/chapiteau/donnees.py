"""Données du chapiteau (#7264) : le GLB du décor `chapiteau-de-marche` de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`). Le plan d'Ubersreik en donne la forme et le diamètre (17 m), au
milieu du marché aux bestiaux : un toit rond en cône, un mât au centre, huit haubans.

- la toile : des lés en pointe de deux couleurs tour à tour, chacun creusé entre le mât et l'égout, un lambrequin à
  festons pendu à l'égout ;
- la charpente : le mât et sa boule, un poteau et un hauban tendu vers son piquet à chaque arête du cercle."""

REFERENCES = ("plan de ville du Livre d’Ubersreik : marché aux bestiaux",)

BOIS = ("bois", "bois-chene")
MATERIAUX = {"chapiteau-de-marche": {"bois": BOIS, "rayure": ("vet1", "toile-rouge"), "fond": ("vet2", "toile-ecrue"),
                                     "corde": ("accent", "corde")}}
BUDGET_TRIANGLES = {"chapiteau-de-marche": 5200}
ANGLE_LISSE = {"bois": 40, "rayure": 50, "fond": 50, "corde": 60}
RETRAIT = 0.0005

# Mètres. `les` : le nombre de lés ; `rangs` : ceux d'un lé de la pointe à l'égout (parts de la pente) ; `creux` : ce
# dont le lé fléchit à mi-pente ; `lambrequin` : sa chute et celle d'un feston ; `poteau` : son retrait de l'égout.
TOILE = {"rayon": 8.2, "pointe": 0.22, "faite": 7.2, "egout": 2.62, "creux": 0.55, "les": 24, "epais": 0.03,
         "rangs": (0.0, 0.12, 0.28, 0.46, 0.64, 0.82, 1.0), "lambrequin": (0.34, 0.16), "festons": 5}
CHARPENTE = {"mat": (0.14, 7.6), "boule": 0.17, "poteaux": 8, "poteau": (0.07, 0.25), "hauban": (0.02, 10.6), "piquet": (0.05, 0.42)}
