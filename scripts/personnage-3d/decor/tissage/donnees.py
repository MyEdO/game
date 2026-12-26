"""Données des tapis d'Ubersreik (#7264) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`), dans son repère.

- ceux que vend un marchand d'Arabie, dont Malasa Nusa à la Bourse aux Grains (Livre d'Ubersreik, ch. 04 l.324-331) :
  `tapis-d-arabie`, `tapis-aux-etoiles` ;
- ceux qu'on tisse au pays : `tapis-raye`, `chemin-de-couloir`, `natte-de-jonc` ;
- celui qu'on rapporte de la chasse : `peau-d-ours`."""
from matieres import MATIERES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 04 l.324-331",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "tapis-d-arabie": ("velours nuit ocre ecru canard", 8600),
    "tapis-aux-etoiles": ("velours nuit ocre ecru canard", 5400),
    "tapis-raye": ("brique canard ecru ocre laine", 4800),
    "chemin-de-couloir": ("velours nuit ocre ecru", 2800),
    "natte-de-jonc": ("ble jute", 6400),
    "peau-d-ours": ("poil ivoire noir", 5200),
}
MATERIAUX = {id_: {m: MATIERES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in MATIERES}, "poil": 75}
RETRAIT = 0.0005

# La peau d'ours vue de dessus, moitié droite, en mètres (en travers, vers la tête) : du museau à la queue.
PEAU = ((.0, .6), (.13, .6), (.21, .54), (.34, .56), (.52, .68), (.66, .8), (.74, .8), (.79, .72), (.74, .62), (.62, .46), (.5, .3), (.45, .1), (.46, -.12),
        (.52, -.32), (.64, -.5), (.77, -.62), (.8, -.72), (.73, -.8), (.63, -.77), (.48, -.64), (.32, -.56), (.14, -.6), (.05, -.7), (.0, -.72))
