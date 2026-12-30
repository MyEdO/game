"""Données de la brasserie naine de Borgun, à Ubersreik (#7949) : un GLB par décor de `DECORS`, de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère, son dos vers -front.

D'après le Livre d'Ubersreik, ch. 03 l.212-216 : un bâtiment par étape, le moulin (`meules-a-malt`, `meule-usee`), l'étuve (`touraille`,
`claies-de-malt`), la maison de brassage (`cuve-matiere`, `chaudiere-a-mout`, `cuve-en-fermentation`), les halls où mûrissent les barils
(`foudre-runique`, `barils-en-chantier`), les chariots (`haquet-de-barils`, `haquet-attele`), les bières nommées (`tonnelets-des-trois-bieres`), l'aïeul
(`niche-de-l-aieul`), le houblon et les outils (`houblon-pendu`, `ratelier-du-brasseur`, `tuyaux-de-cuivre`, `marchepied-du-brasseur`,
`seaux-et-balai`). La tonnellerie (`tonneau-en-chauffe`, `banc-de-tonnelier`) est une adaptation. Les foudres à rune, la chaudière à col
la pierre à losanges et les têtes sculptées aux murs (`grande-tete-d-ancetre`), la vasque pendue (`suspension-naine`) suivent l'étude de Dawihafen."""
from matieres import NAINES, RONDS

REFERENCES = ("Livre d’Ubersreik, ch. 03 l.212-216",)

# Par décor : ses matériaux, puis son budget de triangles.
DECORS = {
    "foudre-runique": ("bois brun fer laiton granit clair", 14000),
    "chaudiere-a-mout": ("granit cuivre laiton fer braise brule flamme", 20000),
    "cuve-matiere": ("bois fer ble clair cuivre granit vapeur", 14000),
    "cuve-en-fermentation": ("bois fer cire biere clair granit", 20000),
    "meules-a-malt": ("bois granit fer clair jute ble", 14000),
    "meule-usee": ("granit meuliere", 7000),
    "touraille": ("granit fer braise ble bois clair brule flamme", 16000),
    "claies-de-malt": ("bois clair ble corde", 14000),
    "barils-en-chantier": ("bois fer laiton clair", 20000),
    "haquet-de-barils": ("bois brun fer corde clair", 26000),
    "haquet-attele": ("bois brun fer corde clair", 26000),
    "tonneau-en-chauffe": ("bois clair fer braise flamme", 9000),
    "banc-de-tonnelier": ("bois clair fer acier", 9000),
    "tonnelets-des-trois-bieres": ("granit bois fer laiton argent rouge bleu or", 18000),
    "niche-de-l-aieul": ("granit sable laiton cire flamme or", 18000),
    "grande-tete-d-ancetre": ("granit", 6000),
    "suspension-naine": ("bronze laiton fer braise brule flamme", 12000),
    "houblon-pendu": ("bois brun corde vegetal houblon", 24000),
    "ratelier-du-brasseur": ("bois brun clair fer cuivre argent corde ombre", 10000),
    "tuyaux-de-cuivre": ("cuivre laiton fer rougevif bois eau", 12000),
    "marchepied-du-brasseur": ("bois clair brun fer", 4000),
    "seaux-et-balai": ("bois clair brun corde fer eau ecru ble", 8000),
}
MATERIAUX = {id_: {m: NAINES[m] for m in mats.split()} for id_, (mats, _) in DECORS.items()}
BUDGET_TRIANGLES = {id_: budget for id_, (_, budget) in DECORS.items()}
ANGLE_LISSE = {**{m: 50 if m in RONDS else 32 for m in NAINES}, "emet": 50}
RETRAIT = 0.0005
