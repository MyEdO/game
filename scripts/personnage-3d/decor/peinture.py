"""Les peintures des tableaux d'Ubersreik, à l'huile et vernies : chacune une image calculée, un tableau (lignes, colonnes, 3)
de teintes sRVB de 0 à 1, que `tendre` porte aux sommets d'une toile. Un tableau se peint du fond au front, chaque
forme en volume sous le même jour, en haut à gauche. Repère : x de -1 à 1, y de -1 (bas) à 1. MyEdO/game#7949"""
import math

import numpy as np

JOUR = np.array((-.52, .5, .69))


def hexa(c):
    return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])


class Peinture:
    """Une toile de `colonnes` × `lignes` points, au rapport de côtés `rapport` ; `graine` tire sa touche."""

    def __init__(self, lignes, colonnes, rapport, graine):
        self.x, self.y = np.meshgrid(np.linspace(-1, 1, colonnes), np.linspace(1, -1, lignes))
        self.r, self.a = rapport, np.random.default_rng(graine)
        self.img, self.maille = np.zeros((lignes, colonnes, 3)), 2 / lignes

    def bruit(self, f, octaves=4, fx=1., fy=1.):
        """Un bruit doux de moyenne nulle, de `f` bosses par demi-toile, étiré par `fx` et `fy`."""
        total, poids = np.zeros_like(self.x), 0
        for k in range(octaves):
            u, v = (self.x + 1) * f * fx * self.r * 2 ** k, (self.y + 1) * f * fy * 2 ** k
            i, j = np.floor(u).astype(int), np.floor(v).astype(int)
            g = self.a.random((j.max() + 2, i.max() + 2))
            s, t = u - i, v - j
            s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
            total += .5 ** k * ((g[j, i] * (1 - s) + g[j, i + 1] * s) * (1 - t) + (g[j + 1, i] * (1 - s) + g[j + 1, i + 1] * s) * t - .5)
            poids += .5 ** k
        return 2 * total / poids

    def poser(self, voile, teinte):
        """Couvre la toile de `teinte`, à la part `voile` de chaque point."""
        v = np.clip(voile, 0, 1)[..., None]
        self.img = self.img * (1 - v) + teinte * v

    def degrade(self, haut, bas, y0=-1., y1=1.):
        t = np.clip((self.y - y0) / (y1 - y0), 0, 1)[..., None]
        return hexa(bas) * (1 - t) + hexa(haut) * t

    def bord(self, d, doux=1.):
        """La part couverte par une forme de distance `d` à son bord, négative dedans."""
        return np.clip(.5 - d / (doux * 2 * self.maille), 0, 1)

    def polygone(self, pts, doux=1.):
        """La part que couvre le polygone `pts`."""
        dedans, d = np.zeros_like(self.x, bool), np.full_like(self.x, 9.)
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            coupe = (ay > self.y) != (by > self.y)
            dedans ^= coupe & (self.x < (bx - ax) * (self.y - ay) / np.where(by == ay, 1e-9, by - ay) + ax)
            ux, uy = (bx - ax) * self.r, by - ay
            t = np.clip(((self.x - ax) * self.r * ux + (self.y - ay) * uy) / max(ux * ux + uy * uy, 1e-9), 0, 1)
            d = np.minimum(d, np.hypot((self.x - ax) * self.r - t * ux, self.y - ay - t * uy))
        return self.bord(np.where(dedans, -d, d), doux)

    def boule(self, x, y, rx, ry, clair, sombre, tour=0., eclat=0., doux=1., ombre=.3, masque=1., creux=0.):
        """Un volume rond de demi-axes `rx`, `ry` (en hauteur de toile), tourné de `tour` radians : sa lumière, son terminateur, son éclat."""
        c, s = math.cos(tour), math.sin(tour)
        u, v = (self.x - x) * self.r, self.y - y
        u, v = (c * u + s * v) / rx, (c * v - s * u) / ry
        q = np.hypot(u, v)
        n = np.stack((c * u - s * v, s * u + c * v, np.sqrt(np.clip(1 - q * q, .02, 1))), -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        jour = np.clip(n @ JOUR + creux, 0, 1)
        t = np.clip(ombre + (1 - ombre) * jour ** .85, 0, 1)[..., None]
        teinte = hexa(sombre) * (1 - t) + hexa(clair) * t
        if eclat:
            teinte = teinte + eclat * np.clip(n @ (JOUR / 1.0 + (0, 0, .35)) / 1.2, 0, 1)[..., None] ** 24
        self.poser(self.bord((q - 1) * min(rx, ry), doux) * masque, teinte)
        return q

    def ombrer(self, x, y, rx, ry, force=.6, teinte="#120c08", masque=1.):
        """Une ombre fondue."""
        q = np.hypot((self.x - x) * self.r / rx, (self.y - y) / ry)
        self.poser(force * np.exp(-2.2 * q * q) * masque, hexa(teinte))

    def trait(self, pts, large, teinte, force=1.):
        d = np.full_like(self.x, 9.)
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            ux, uy = (bx - ax) * self.r, by - ay
            t = np.clip(((self.x - ax) * self.r * ux + (self.y - ay) * uy) / max(ux * ux + uy * uy, 1e-9), 0, 1)
            d = np.minimum(d, np.hypot((self.x - ax) * self.r - t * ux, self.y - ay - t * uy))
        self.poser(self.bord(d - large / 2) * force, hexa(teinte))

    def vernir(self, ambre=.16, coins=.4):
        """La touche, le vernis qui a jauni, les coins que le temps a assombris."""
        self.img *= 1 + .07 * self.bruit(16, 2, .8, .8)[..., None]
        self.img = self.img * (1 - ambre) + self.img * hexa("#e0b060") * ambre * 1.3
        self.img *= 1 - coins * (np.clip(np.hypot(self.x, self.y) - .55, 0, 1) ** 1.4)[..., None]
        return np.clip(self.img, 0, 1)


def paysage(p):
    """La vallée du Teufel : un château sur son roc, la rivière et son pont, sous un ciel d'orage qui s'ouvre."""
    p.poser(1, p.degrade("#54697c", "#e3c48c", -.05, 1))
    nuages = p.bruit(2.2, 5, .7, 1.6)
    p.poser((nuages * 2.2 + .15) * np.clip(p.y * 2 + .1, 0, 1), p.degrade("#8f9296", "#f3dfb4", .1, .9))
    p.poser((-nuages * 2 - .15) * np.clip(p.y * 1.6 - .3, 0, 1), hexa("#3c4653"))
    monts = .14 + .13 * np.sin(2.7 * p.x + 1) + .1 * p.bruit(3, 4, 1, 0)
    p.poser(p.bord(p.y - monts), p.degrade("#8c98a0", "#a8a288", -.1, .35))
    roc = .1 + .42 * np.exp(-((p.x - .52) / .2) ** 4) + .07 * p.bruit(7, 3, 1, 0)
    p.poser(p.bord(p.y - roc) * (abs(p.x - .52) < .42), p.degrade("#8a7c66", "#55503c", 0, .5) * (1 + .5 * p.bruit(9, 3, 1.6, .5)[..., None]))
    for x, bas, haut, l in ((.36, .4, .66, .06), (.5, .42, .6, .2), (.66, .4, .78, .07), (.57, .45, .88, .055)):
        p.poser(p.polygone([(x - l / 2, bas), (x + l / 2, bas), (x + l / 2, haut), (x - l / 2, haut)]), hexa("#c9b189") - .32 * np.clip((p.x - x) / l + .35, 0, 1)[..., None])
        if l < .1:
            p.poser(p.polygone([(x - l * .7, haut), (x + l * .7, haut), (x, haut + .13)]), hexa("#4b4a56") + .12 * (p.x < x)[..., None])
    plaine = .02 + .06 * np.sin(1.9 * p.x + 2.2) + .03 * p.bruit(4, 3, 1, 0)
    champs = p.bruit(5, 4, .6, 2.6)[..., None]
    p.poser(p.bord(p.y - plaine), p.degrade("#a99b57", "#39401f", -1, .1) * (1 + .55 * champs))
    p.poser(p.bord(p.y - plaine) * np.clip(1 - abs(p.y + .12) * 6, 0, 1) * .5, hexa("#dcc277"))
    axe = .1 + .26 * np.sin(3.1 * (p.y + 1)) * (.3 - .7 * np.minimum(p.y, 0)); demi = .012 + .3 * np.clip(-p.y - .02, 0, 1) ** 1.5
    eau = p.bord((abs(p.x - axe) - demi) * p.r) * (p.y < plaine - .02)
    p.poser(eau, p.degrade("#e6d3a2", "#4d625f", -1, 0) * (1 + .35 * p.bruit(7, 3, .5, 4)[..., None]))
    y0 = -.36; xm = float(axe[np.argmin(abs(p.y[:, 0] - y0)), 0])
    p.poser(p.polygone([(xm - .36, y0 - .13), (xm + .36, y0 - .13), (xm + .36, y0 + .05), (xm, y0 + .13), (xm - .36, y0 + .05)]), p.degrade("#c4ab80", "#6d5b42", y0 - .05, y0 + .1))
    for s in (-1, 1):
        p.poser(p.bord(np.hypot((p.x - xm - s * .115) * p.r, np.maximum(p.y - y0 + .05, 0)) - .08) * (p.y > y0 - .14), hexa("#2c2a20"))
    for x, y, t in ((-.93, -.02, 1.), (-.62, -.28, 1.15), (-.86, -.6, 1.5), (.94, -.5, 1.3), (.72, -.16, .55), (-.34, -.1, .5)):
        p.ombrer(x + .06, y - .02 * t, .22 * t, .05 * t, .6)
        p.trait([(x, y), (x + .01, y + .2 * t)], .026 * t, "#33241a")
        for _ in range(16):
            a, d = p.a.uniform(0, 6.3), p.a.uniform(0, 1) ** .6
            p.boule(x + .11 * t * d * math.cos(a), y + .27 * t + .12 * t * d * math.sin(a), *(p.a.uniform(.035, .07, 2) * t), "#8b8a3d", "#1c2412", doux=1.6, ombre=.12)
    for x, y in ((-.2, .68), (-.13, .72), (-.03, .64)):
        p.trait([(x - .035, y + .02), (x, y), (x + .035, y + .02)], .008, "#2b2b30")
    return p.vernir(.2, .45)


def nature_morte(p):
    """Une table servie : un pichet d'étain, des pommes, du raisin, un fromage entamé et un couteau, sur fond brun."""
    p.poser(1, p.degrade("#2c2118", "#4a3524", -.4, 1) * (1 + .3 * p.bruit(3)[..., None]))
    p.ombrer(.6, .6, .9, .7, .6)
    p.poser(p.bord(p.y + .34), p.degrade("#6b4526", "#3a2415", -1, -.3) * (1 + .3 * p.bruit(6, 3, .3, 5)[..., None]))
    plis = .5 + .5 * np.sin(17 * p.x + 5 * p.y + 3 * p.bruit(2, 2))
    nappe = p.polygone([(-1.1, -1.1), (.12, -1.1), (.3, -.72), (.42, -.42), (-1.1, -.36)], 1.5)
    p.poser(nappe, (hexa("#8d8069") * (1 - plis[..., None]) + hexa("#efe4cb") * plis[..., None]) * (.72 + .28 * np.clip(-p.x + .4, 0, 1)[..., None]))
    p.ombrer(-.2, -.46, .55, .1, .75)
    q = abs(p.x + .46) * p.r; y = p.y
    profil = np.interp(y, (-.46, -.42, -.3, -.05, .2, .34, .46, .5), (.2, .2, .235, .25, .19, .14, .165, .17))
    corps = p.bord(np.where((y > -.46) & (y < .5), q - profil, .2))
    n = np.clip((p.x + .46) * p.r / profil, -1, 1); lueur = np.clip(.18 + .5 * np.exp(-((n + .5) / .2) ** 2) + .24 * np.exp(-((n - .72) / .13) ** 2) + .1 * (1 - n * n), 0, 1)[..., None]
    for a in np.linspace(-2.2, 2.2, 26):
        p.boule(-.46 + (-.24 - .14 * math.cos(a)) / p.r, .06 + .22 * math.sin(a) * .8, .026, .026, "#a7a79f", "#25242a")
    p.poser(corps, hexa("#2a2a2e") * (1 - lueur) + hexa("#e9e4d6") * lueur)
    for h in (-.36, .3, .44):
        p.poser(corps * p.bord(abs(y - h) - .012), hexa("#1d1c20")); p.poser(corps * p.bord(abs(y - h - .02) - .007) * lueur[..., 0] * 1.4, hexa("#fff6e2"))
    p.boule(-.46, .53, .17, .055, "#bdbab0", "#38373c", eclat=.5); p.boule(-.46, .6, .03, .035, "#d6d2c6", "#38373c", eclat=.6)
    p.ombrer(.52, -.52, .5, .12, .8)
    p.poser(p.polygone([(.28, -.5), (.86, -.55), (.84, -.18), (.3, -.12)]), p.degrade("#d9a13c", "#8d5a18", -.6, -.1) * (1 + .12 * p.bruit(8)[..., None]))
    p.poser(p.polygone([(.28, -.5), (.45, -.52), (.46, -.14), (.3, -.12)], .8), p.degrade("#f6dfa0", "#d8b266", -.55, -.1))
    p.poser(p.polygone([(.3, -.12), (.46, -.14), (.84, -.18), (.72, -.05), (.44, -.02)], .8), hexa("#e9bd62"))
    for x, h, r in ((.36, -.27, .02), (.4, -.4, .026), (.34, -.42, .014), (.42, -.22, .013)):
        p.boule(x, h, r, r, "#a06f28", "#e2bf78")
    for x, h, r, c, s in ((-.02, -.36, .125, "#d8452c", "#3d0d0c"), (.13, -.47, .13, "#dc9a35", "#5a2a10"), (-.17, -.5, .12, "#c23423", "#330a0a"), (.0, -.6, .115, "#b9b04a", "#3c3512")):
        p.ombrer(x + .07, h - r * .85, r * 1.5, r * .5, .7)
        p.boule(x, h, r, r * .95, c, s, eclat=.55, ombre=.1); p.ombrer(x, h + r * .72, r * .35, r * .18, .8); p.trait([(x, h + r * .68), (x + .02, h + r * 1.15)], .014, "#2f2010")
    for k in range(34):
        u, v = p.a.normal(0, .075), p.a.uniform(-.17, .12); u *= 1 - (v + .17) * -.2
        p.boule(.6 + u * (1.5 if v > 0 else 1), .06 + v * .9 + .02, .038, .038, "#6f4d74", "#170c1c", eclat=.5, ombre=.08)
    p.trait([(.6, .16), (.58, .3), (.63, .36)], .016, "#4a3a1c"); p.boule(.72, .26, .12, .06, "#7f8a3c", "#23300f", tour=-.5)
    p.ombrer(.42, -.78, .5, .05, .6)
    p.poser(p.polygone([(.08, -.84), (.56, -.7), (.55, -.65), (.2, -.73)], .8), p.degrade("#ece8dc", "#6d6d70", -.84, -.66)); p.trait([(.56, -.675), (.84, -.59)], .05, "#3a2413"); p.trait([(.57, -.66), (.83, -.58)], .012, "#a5754a")
    return p.vernir(.18, .5)


def visage(p, x, y, t, peau="#e8b996", creux="#5c2f20", ride=0.):
    """Un visage de trois quarts sous le jour, de demi-hauteur `t` : front, arcades, nez, joues, bouche, menton."""
    p.boule(x, y + .1 * t, .69 * t, .86 * t, peau, creux, ombre=.2, doux=1.4); p.boule(x - .02 * t, y - .3 * t, .53 * t, .7 * t, peau, creux, ombre=.24, doux=2.6)
    p.ombrer(x + .5 * t / p.r, y - .1 * t, .3 * t, .8 * t, .5, creux); p.ombrer(x, y - .95 * t, .5 * t, .2 * t, .5, creux)
    for s in (-1, 1):
        p.ombrer(x - (.06 - .3 * s) * t / p.r, y + .13 * t, .2 * t, .13 * t, .75, creux)
        p.ombrer(x - (.06 - .36 * s) * t / p.r, y - .26 * t, .19 * t, .15 * t, .2, "#c0432e")
    for s in (-1, 1):
        ox, oy = x - (.06 - .29 * s) * t / p.r, y + .09 * t
        p.boule(ox, oy, .108 * t, .047 * t, "#efe3d2", "#7d6353"); p.boule(ox - .02 * t, oy, .05 * t, .05 * t, "#4b3522", "#140b07"); p.boule(ox - .035 * t, oy + .022 * t, .016 * t, .016 * t, "#fffaf0", "#fffaf0")
        p.trait([(ox - .14 * t / p.r, oy + .02 * t), (ox - .02 * t, oy + .052 * t), (ox + .14 * t / p.r, oy + .01 * t)], .036 * t, "#3a1d12", .9)
        p.trait([(ox - .17 * t / p.r, oy + .16 * t), (ox, oy + .22 * t), (ox + .17 * t / p.r, oy + .16 * t)], .05 * t, "#4a2c1a" if ride < .5 else "#cfc4b2", .75)
        if ride:
            p.trait([(ox - .1 * t, oy - .1 * t), (ox + .1 * t, oy - .12 * t)], .02 * t, creux, ride)
            p.trait([(x - (.06 - .16 * s) * t / p.r, y - .2 * t), (x - (.06 - .3 * s) * t / p.r, y - .42 * t)], .025 * t, creux, ride)
    p.ombrer(x + .06 * t / p.r, y - .1 * t, .11 * t, .26 * t, .6, creux)
    p.boule(x - .07 * t / p.r, y - .02 * t, .062 * t, .26 * t, "#f6d3b0", peau, ombre=.5, doux=2.2); p.boule(x - .07 * t / p.r, y - .22 * t, .1 * t, .085 * t, "#f4c6a2", "#8a4a34", eclat=.18, doux=1.8)
    p.ombrer(x - .05 * t / p.r, y - .31 * t, .12 * t, .04 * t, .8, "#43170f")
    p.boule(x - .06 * t / p.r, y - .455 * t, .17 * t, .042 * t, "#b04a3c", "#5e1b17", doux=1.6); p.boule(x - .06 * t / p.r, y - .53 * t, .13 * t, .045 * t, "#d47a64", "#7c2a22", doux=1.6)
    p.trait([(x - .23 * t / p.r, y - .485 * t), (x - .06 * t / p.r, y - .497 * t), (x + .11 * t / p.r, y - .48 * t)], .018 * t, "#3f110e")
    p.ombrer(x - .05 * t / p.r, y - .64 * t, .14 * t, .04 * t, .45, creux)


def fond_de_portrait(p, clair, sombre):
    p.poser(1, hexa(sombre) * (1 + .35 * p.bruit(3)[..., None]))
    p.poser(.75 * np.exp(-1.6 * (((p.x + .5) * p.r) ** 2 + (p.y - .25) ** 2)), hexa(clair) * (1 + .2 * p.bruit(4)[..., None]))


def fraise(p, y, t):
    """Une fraise empesée, ses deux rangs de tuyaux, son milieu en `y`."""
    for h, rx, ry in ((y, .45, .12), (y + .05 * t, .4, .096)):
        for k in range(38):
            a = 2 * math.pi * k / 38
            p.boule(rx * t * math.cos(a) / p.r, h + ry * t * math.sin(a), .062 * t, .05 * t, "#f7f1e2", "#7c7466", ombre=.18, tour=a)
    p.ombrer(.05, y + .04 * t, .3 * t, .1 * t, .55, "#4a3527")


def barbiche(p, x, y, t, clair, sombre):
    """Une barbe taillée en pointe et sa moustache, sur un visage de demi-hauteur `t` au milieu en `(x, y)`."""
    poil = p.bruit(16, 3, 2.2, .5)
    q = lambda u, v: (x + u * t / p.r, y + v * t)
    contour = [q(*c) for c in ((-.68, .02), (-.52, -.3), (-.3, -.38), (-.06, -.34), (.18, -.38), (.46, -.3), (.68, .02), (.62, -.5), (.36, -.92), (.02, -1.22), (-.32, -.92), (-.6, -.5))]
    mousse = np.clip(.42 - .4 * (p.x - x) + .6 * poil, 0, 1)[..., None]
    p.poser(p.polygone(contour, 2.4), hexa(sombre) * (1 - mousse) + hexa(clair) * mousse)
    p.trait([q(-.2, -.48), q(-.05, -.5), q(.12, -.48)], .06 * t, "#8c3a2c")
    for s in (-1, 1):
        p.boule(*q(-.05 + s * .17, -.38), .2 * t, .055 * t, clair, sombre, tour=-s * .4, doux=2)


def chapeau(p, x, y, l, clair, sombre):
    """Un chapeau mou à bord, large de `l`, et sa plume blanche ; `y` le bas du bord."""
    p.poser(p.polygone([(x - .66 * l, y + .02), (x - .6 * l, y + .45 * l), (x - .2 * l, y + .63 * l), (x + .34 * l, y + .57 * l), (x + .66 * l, y + .36 * l), (x + .66 * l, y + .02)], 1.4), p.degrade(clair, sombre, y, y + .68 * l) * (1 + .35 * p.bruit(5)[..., None]))
    p.ombrer(x + .1, y - .06, .5 * l, .07, .7)
    p.boule(x, y + .04, l * p.r, .1 * l, clair, sombre, tour=.05, ombre=.1, doux=1.4)
    for k in range(26):
        v = k / 25
        p.boule(x + l * (.2 + .95 * v), y + .15 * l + .55 * l * math.sin(2.2 * v) + p.a.normal(0, .006), .11 * l * (1.15 - .7 * v), .075 * l, "#f6efdf", "#80786a", ombre=.15, doux=1.8, tour=1.1 - 1.4 * v)
    p.boule(x + .2 * l, y + .18 * l, .053 * l, .06 * l, "#f3cf72", "#6a4210", eclat=.6)


def chaine(p, y, demi, fleche, n, t):
    """Une chaîne d'or qui pend de `fleche` sous `y`, de demi-largeur `demi`."""
    for k in range(n):
        u = k / (n - 1) * 2 - 1
        p.boule(u * demi, y - fleche * (1 - u * u), .028 * t, .024 * t, "#f3cf72", "#6a4210", eclat=.6)


def marchand(p):
    """Un maître de maison à barbe brune, chapeau à plume, pourpoint grenat à crevés et chaîne d'or."""
    fond_de_portrait(p, "#5a5238", "#17150f")
    p.boule(0, -1.16, .84, .84, "#6e2024", "#170506", ombre=.12)
    for s in (-1, 1):
        for k in range(4):
            p.boule(s * (.46 + .13 * k), -.7 - .07 * k * k * .6, .03, .16, "#d8b05c", "#4c300f", tour=-s * .25, doux=1.6)
    for k in range(4):
        p.boule(0, -.6 - .13 * k, .024, .024, "#f3cf72", "#6a4210", eclat=.6)
    fraise(p, -.4, .86)
    p.boule(0, .2, .4, .44, "#3b2416", "#0b0503", ombre=.08)
    visage(p, 0, .1, .42, "#dda681", "#4f281a", .25)
    barbiche(p, 0, .1, .42, "#8a5a34", "#1d0f07")
    chapeau(p, 0, .36, .66, "#3c3a44", "#0a0a0d")
    chaine(p, -.52, .52, .3, 19, 1.1)
    return p.vernir(.18, .55)


def ancetre(p):
    """Un ancêtre des Karstadt, en cape fourrée, une main sur la hanche, sa fraise et sa chaîne aux deux marteaux."""
    p.poser(1, hexa("#191611") * (1 + .35 * p.bruit(3)[..., None])); p.poser(.8 * np.exp(-1.3 * ((p.x + .5) ** 2 + (p.y - .45) ** 2)), hexa("#5b4d36") * (1 + .2 * p.bruit(4)[..., None]))
    p.poser(p.polygone([(.52, -1.1), (1.1, -1.1), (1.1, 1.1), (.8, 1.1), (.66, .3)], 3), p.degrade("#6d231e", "#2a0b0a") * (1 + .7 * np.sin(26 * p.x + 3 * p.y)[..., None] * .5))
    p.poser(p.polygone([(-.8, -1.1), (.8, -1.1), (.74, -.1), (.5, .3), (.16, .42), (-.16, .42), (-.5, .3), (-.74, -.1)], 1.6), p.degrade("#6b4a36", "#22160f") * (1.15 - .5 * np.clip(p.x + .3, 0, 1)[..., None]) * (1 + .3 * p.bruit(4, 3, 2, .5)[..., None]))
    p.poser(p.polygone([(-.4, -1.1), (.4, -1.1), (.36, .0), (.24, .38), (-.24, .38), (-.36, .0)], 1.4), p.degrade("#39363c", "#0e0d10") * (1.2 - .6 * np.clip(p.x + .3, 0, 1)[..., None]) * (1 + .35 * p.bruit(7, 3, 2.4, .5)[..., None]))
    for s in (-1, 1):
        for k in range(44):
            v = k / 43
            p.boule(s * (.26 + .22 * min(1, v * 1.8)) + p.a.normal(0, .012), .36 - 1.45 * v, .075, .05, "#b48655", "#2c190d", ombre=.12, doux=2.2, tour=p.a.uniform(-.6, .6))
    for k in range(9):
        p.boule(0, .16 - .13 * k, .016, .016, "#f3cf72", "#6a4210", eclat=.6)
    p.poser(p.polygone([(-.42, -.62), (.42, -.62), (.42, -.54), (-.42, -.54)], 1.2), hexa("#6d4522") * (1 + .3 * p.bruit(5)[..., None])); p.boule(0, -.58, .06, .055, "#f0c964", "#5d3a0c", eclat=.7)
    fraise(p, .4, .56)
    p.boule(0, .66, .24, .26, "#4a3626", "#0b0503", ombre=.08)
    visage(p, 0, .63, .235, "#dda681", "#4f281a", .4)
    barbiche(p, 0, .63, .235, "#a08258", "#2a190d")
    chapeau(p, 0, .77, .42, "#33323b", "#08080b")
    chaine(p, .28, .34, .42, 23, .8)
    p.boule(0, -.16, .075, .07, "#f0c964", "#5d3a0c", eclat=.6)
    for s in (-1, 1):
        p.trait([(-s * .05, -.2), (s * .04, -.12)], .012, "#1b1009"); p.trait([(s * .015, -.105), (s * .062, -.14)], .022, "#1b1009")
    for s, h in ((-1, -.52), (1, -.74)):
        p.boule(s * .5, h - .02, .1, .07, "#f4eddc", "#7c7466", tour=s * .4, doux=1.6)
        p.boule(s * .39, h - .06, .085, .055, "#dba884", "#54301f", tour=s * .5, doux=1.6)
        for k in range(4):
            p.boule(s * (.33 - .012 * k), h - .035 - .026 * k, .05, .013, "#e4b390", "#4c2a1b", tour=s * .35, doux=1.2)
    return p.vernir(.2, .5)


def dame(p):
    """Une dame en velours grenat, fraise empesée, coiffe à perles et chaîne d'or."""
    fond_de_portrait(p, "#5d5a48", "#1c1a17")
    p.boule(0, -1.12, .86, .78, "#7d1f27", "#1c0508", ombre=.12); velours = p.bruit(6, 3, 2.4, .5)
    p.poser(np.clip(velours * 1.6 - .1, 0, .5) * p.bord(np.hypot(p.x * p.r / .84, (p.y + 1.12) / .76) - 1), hexa("#b5434a"))
    for s in (-1, 1):
        p.trait([(s * .2, -.5), (s * .34, -.8), (s * .3, -1.1)], .035, "#c79a45")
    p.boule(0, -.36, .2, .3, "#dcae8c", "#553022", ombre=.1)
    fraise(p, -.4, 1.)
    p.boule(0, .26, .5, .56, "#3b2114", "#0b0503", ombre=.08)
    visage(p, 0, .15, .46)
    meches = p.polygone([(-.62, .14), (-.5, .5), (0, .7), (.5, .5), (.62, .14), (.47, .2), (.33, .37), (.04, .46), (-.3, .38), (-.46, .2)], 1.6)
    p.poser(meches, hexa("#53301c") * (1 + .6 * p.bruit(14, 2, 2, .7)[..., None]))
    p.poser(p.polygone([(-.66, .3), (-.5, .62), (0, .84), (.5, .62), (.66, .3), (.62, .62), (.3, .94), (-.3, .94), (-.62, .62)], 1.2), p.degrade("#8d2930", "#33090d", .3, .95))
    for k in range(19):
        a = math.pi * (.09 + .82 * k / 18)
        p.boule(.6 * math.cos(a) / 1.02, .3 + .43 * math.sin(a), .03, .03, "#fdf6e6", "#7d7162", eclat=.5)
    chaine(p, -.62, .5, .22, 17, 1.)
    p.boule(0, -.9, .06, .07, "#3e7f6a", "#0b241d", eclat=.8)
    return p.vernir(.16, .55)


def ancien(p):
    """Un ancêtre à grande barbe blanche, bonnet rouge fourré et chaîne de charge."""
    fond_de_portrait(p, "#54432f", "#17120e")
    p.boule(0, -1.1, .95, .86, "#3b2f2a", "#0a0706", ombre=.1)
    for s in (-1, 1):
        for k in range(30):
            v = k / 29; p.boule(s * (.34 + .34 * v) + p.a.normal(0, .02), -.42 - .66 * v, .1, .075, "#a87a4b", "#2a170c", ombre=.12, doux=2.2, tour=p.a.uniform(-.6, .6))
    visage(p, 0, .2, .44, "#dfa27f", "#54281b", .6)
    poil = p.bruit(13, 3, 2.6, .45)
    barbe = p.polygone([(-.46, .1), (-.34, .0), (-.3, -.06), (-.1, -.03), (.1, -.03), (.28, -.06), (.34, .0), (.46, .1), (.52, -.24), (.38, -.6), (.12, -.86), (-.04, -.9), (-.3, -.68), (-.52, -.26)], 2.2)
    mousse = np.clip(.72 - .42 * p.x + .55 * poil, .2, 1.05)[..., None]
    p.poser(barbe, hexa("#6e6152") * (1 - mousse) + hexa("#f0e7d6") * mousse)
    p.trait([(-.2, -.04), (-.02, -.015), (.18, -.04)], .02, "#5c1d17")
    for s in (-1, 1):
        p.boule(-.03 + s * .17, .0, .17, .05, "#f3ebdb", "#7a6e60", tour=-s * .35, doux=2)
    p.poser(p.polygone([(-.52, .5), (-.5, .78), (-.18, .97), (.2, .95), (.48, .76), (.54, .5)], 1.4), p.degrade("#a32a22", "#4a0e0d", .45, 1) * (1.05 - .45 * np.clip(p.x + .2, 0, 1)[..., None]) * (1 + .3 * p.bruit(5)[..., None]))
    for k in range(34):
        u = k / 33 * 2 - 1
        p.boule(u * .56, .5 + .06 * (1 - u * u) + p.a.normal(0, .008), .085, .08, "#b98a58", "#2e1a0d", ombre=.14, doux=2, tour=p.a.uniform(-1, 1))
    for s in (-1, 1):
        for k in range(8):
            p.boule(s * (.5 - .055 * k), -.5 - .06 * k, .045, .04, "#f0c964", "#5d3a0c", eclat=.6)
    p.boule(0, -.99, .1, .09, "#f0c964", "#5d3a0c", eclat=.7)
    return p.vernir(.2, .6)


#: Par tableau : son peintre, sa graine, ses lignes et ses colonnes de points.
PEINTURES = {"paysage-au-mur": (paysage, 5, 60, 88), "nature-morte-au-mur": (nature_morte, 7, 66, 86),
             "portrait-de-dame": (dame, 3, 92, 70), "portrait-d-ancien": (ancien, 4, 92, 70),
             "portrait-au-mur": (marchand, 6, 92, 70), "portrait-de-famille": (ancetre, 8, 150, 98)}


def peindre(id_, large, haut):
    """L'image de la peinture `id_`, une toile de `large` par `haut` mètres."""
    peintre, graine, lignes, colonnes = PEINTURES[id_]
    return peintre(Peinture(lignes, colonnes, large / haut, graine))


def tendre(g, mat, id_, large, haut, z, f, epais=.006, lin=.55):
    """Tend au mur la toile de `id_`, son pied en `z` : la peinture aux sommets de `mat`, sur un tissu qui rend la part `lin` du jour."""
    image = peindre(id_, large, haut)
    lignes, colonnes, _ = image.shape
    m, avant = g.m[mat], len(g.m[mat].v)
    g.relief(mat, 0, f, z, large, haut, lambda u, v: epais, colonnes, lignes)
    lineaire = np.where(image <= .04045, image / 12.92, ((image + .055) / 1.055) ** 2.4)[::-1].reshape(-1, 3)
    m.teintes += [tuple(float(c) for c in t) for t in np.clip(lineaire / lin, 0, 1)] + [(.05, .04, .03)] * (len(m.v) - avant - len(lineaire))
