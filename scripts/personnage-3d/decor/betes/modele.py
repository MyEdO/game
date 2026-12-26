"""Les bêtes de la rue, du marché et de l'arène (#7264) : un GLB par décor de `BETES`, chacune une `geometrie.bete` par
matériau, dans une boîte posée au sol sous l'ancre."""
import geometrie
from geometrie import FRONT, HAUT, X, bete

BETES = {"chien": "CHIEN", "chat": "CHAT", "rat": "RAT", "cheval": "CHEVAL", "cheval-de-selle": "CHEVAL_DE_SELLE",
         "boeuf": "BOEUF", "cochon": "COCHON", "mouton": "MOUTON", "ours": "OURS"}


def batir(D, G, pieces, a):
    B = D[BETES[G.id]]
    long, travers, haut = B["demi"]
    for mat, m in pieces.items():
        bete(m, lambda p: X * (p[0] * long) + FRONT * (p[1] * travers) + HAUT * ((p[2] + 1) * haut), long, B[mat], mat)


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, BETES, construire)
