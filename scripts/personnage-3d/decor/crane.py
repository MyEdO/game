"""Le crâne que partagent les familles de décors : voûte ovale, orbites et nez d'ombre, mâchoire et dents, tourné vers le
front de la recette."""
import math

from geometrie import CYLINDRE, FRONT, HAUT, X, Y, coque, normales, tournee
from maille import poutre


def crane(pieces, boite_, C):
    """Un crâne dans la boîte `boite_` (`geometrie.pave`) d'après `C` : voûte, orbites et nez d'ombre, mâchoire et dents."""
    c, (lx, ly, lz) = boite_
    dx, dy, dz = lx / 2, ly / 2, lz / 2
    os, ombre = pieces["os"], pieces["ombre"]

    def ovale(h, part):
        return [c + HAUT * (dz * h) + X * (dx * part * math.cos(t)) + Y * (dy * part * math.sin(t))
                for t in (2 * math.pi * j / C["cotes"] for j in range(C["cotes"]))]
    coque(os, [ovale(h, part) for h, part in C["profil"]], "os", c + HAUT * dz)
    for azimut, h, r in (C["orbites"], (-C["orbites"][0], *C["orbites"][1:]), C["nez"]):
        t = math.radians(azimut)
        d = (FRONT * math.cos(t) + X * math.sin(t)).normalized()
        p = c + FRONT * (dy * 0.90 * math.cos(t)) + X * (dx * 0.90 * math.sin(t)) + HAUT * (dz * h)
        tournee(ombre, p - d * (dy * 0.2), p + d * (dy * 0.10), *normales(d), dx * r, CYLINDRE, 8, "ombre")
    bas, haut, large, fond = C["machoire"]
    m = c + FRONT * (dy * (1 - fond))
    poutre(os, m + HAUT * (dz * bas), m + HAUT * (dz * haut), 2 * dx * large, 2 * dy * fond * 0.8, Y, "os")
    for k in range(C["dents"]):
        p = m + FRONT * (dy * fond * 0.82) + X * (dx * large * 0.85 * (2 * k / (C["dents"] - 1) - 1)) + HAUT * (dz * (bas * 0.35 + haut * 0.65))
        poutre(os, p - HAUT * (dz * 0.16), p + HAUT * (dz * 0.16), dx * 0.16, dy * 0.10, Y, "os")
