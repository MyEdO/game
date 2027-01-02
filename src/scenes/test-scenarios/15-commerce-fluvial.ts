/**
 * « Commerce fluvial sur le Reik » — le commerce de cargaison de Mort sur le Reik Compagnon (ch.11
 * « Règles du commerce ») rendu JOUABLE. Une portion du Reikland avec ses VRAIES localités marchandes
 * (Index géographique, MSRC 40 l.178-261 — cf. `_reik-index.ts`), chacune un Lieu de la carte du monde
 * porteur de son `market` (Taille / Richesse / Produits VERBATIM du livre), reliées par des routes de
 * BARGE (voie navigable). La boucle du marchand (MSRC 40 l.11-13) : acheter bas en un lieu, descendre le fleuve,
 * revendre plus cher là où la Richesse est plus haute (Mise à prix par Richesse, MSRC 40 l.144-150).
 *
 * NB — Fidélité : les INDICES (Taille/Richesse/Produits) sont recopiés tels quels de l'Index. En revanche
 * l'ORDRE amont→aval et les DISTANCES (km) ne sont PAS fournis par le ch.11 (c'est un index d100, pas un
 * gazetteer positionné) : la disposition ci-dessous est SCHÉMATIQUE (regroupée par région : Ubersreik/
 * Auerswald en amont, Kemperbad sur la Stir, Reik central autour de Grünburg, Bögen, puis Altdorf en
 * aval), et les distances sont des valeurs d'auteur. Seuls les Hameaux (Taille 1) sont laissés hors carte
 * (MSRC 40 l.134 : « les hameaux n'ont généralement aucune demande de biens ») — ils restent dans les données.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { withBourseMoney } from '../../engine/bourse';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import type { Combatant, ItemInstance } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene } from '../../noyau/monde/scene';
import { carteEcrite, type CarteEcrite, type WorldMap } from '../../noyau/worldMap';
import { scenesDepuis } from '../../noyau/lancementDeScenario';
import { renforcerCompetence, type TestScenario } from './_shared';
import { REIK_INDEX, hasTradeGoods, reikMarket, type ReikEntry } from './_reik-index';
import { especeDApparence } from '../../engine/authoringAppearance';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poserLInventaire } from '../../engine/items/pose';

const FICHES = {
  berta: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { marchand: 1 } },
    id: 'com-berta',
    label: 'Berta Kaufmann',
    initiales: { 'capacite-de-combat': 30, 'capacite-de-tir': 31, force: 27, endurance: 28, initiative: 24, agilite: 36, dexterite: 34, intelligence: 36, 'force-mentale': 30, sociabilite: 42 },
    charAdvances: { 'force-mentale': 2, agilite: 2, sociabilite: 1 },
    skills: [{ id: 'charme', advances: 5 }, { id: 'conduite-d-attelage', advances: 5 }, { id: 'marchandage', advances: 8 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'subornation', advances: 5 }, { id: 'commandement', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'evaluation', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 3 }, { id: 'langue', spec: 'wastelander', advances: 3 }],
    talents: [{ id: 'perspicace', times: 1 }, { id: 'destinee', times: 1 }, { id: 'doigts-de-fee', times: 1 }, { id: 'dur-a-cuire', times: 1 }, { id: 'tres-fort', times: 1 }, { id: 'affable', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'chapeau', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'dejeuner', qte: 1 }, { id: 'boulier', qte: 1 }, { id: 'bache-de-toile', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  // Voile (Chaland), Spécialisation au choix : valeur d’ADAPTATION du scénario. LDB 09 l.40
  gunnar: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { batelier: 1 } },
    id: 'com-gunnar',
    label: 'Gunnar le Batelier',
    initiales: { 'capacite-de-combat': 34, 'capacite-de-tir': 28, force: 31, endurance: 39, initiative: 32, agilite: 25, dexterite: 35, intelligence: 38, 'force-mentale': 35, sociabilite: 37 },
    charAdvances: { force: 2, endurance: 2, agilite: 1 },
    skills: [{ id: 'corps-a-corps', spec: 'bagarre', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'natation', advances: 5 }, { id: 'ragot', advances: 5 }, { id: 'ramer', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'voile', spec: 'chaland', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 5 }, { id: 'charme', advances: 3 }, { id: 'calme', advances: 3 }, { id: 'marchandage', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'affinite-avec-les-animaux', times: 1 }, { id: 'imitation', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'combat-deloyal', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'flasque', spec: 'Alcool', qte: 1 }, { id: 'arme-simple', spec: 'Gaffe', qte: 1 }, { id: 'veste-de-cuir', qte: 1 }, { id: 'perche', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  otto: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { garde: 1 } },
    id: 'com-otto',
    label: 'Otto le Garde',
    initiales: { 'capacite-de-combat': 39, 'capacite-de-tir': 33, force: 26, endurance: 30, initiative: 26, agilite: 32, dexterite: 32, intelligence: 35, 'force-mentale': 24, sociabilite: 32 },
    charAdvances: { 'capacite-de-combat': 2, endurance: 2, agilite: 1 },
    skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'divertissement', spec: 'narration', advances: 5 }, { id: 'intuition', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'perception', advances: 5 }, { id: 'ragot', advances: 10 }, { id: 'resistance', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'charme', advances: 3 }, { id: 'evaluation', advances: 3 }, { id: 'commandement', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'reflexes-foudroyants', times: 1 }, { id: 'tireur-de-precision', times: 1 }, { id: 'guerrier-ne', times: 1 }, { id: 'maitrise-des-des', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'bouclier-targe', qte: 1 }, { id: 'veste-de-cuir', qte: 1 }, { id: 'lampe-tempete', qte: 1 }, { id: 'huile-de-lampe', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  lise: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { erudit: 1 } },
    id: 'com-lise',
    label: 'Lise la Scribe',
    initiales: { 'capacite-de-combat': 33, 'capacite-de-tir': 36, force: 28, endurance: 33, initiative: 39, agilite: 28, dexterite: 32, intelligence: 22, 'force-mentale': 31, sociabilite: 33 },
    charAdvances: { endurance: 2, intelligence: 2, 'force-mentale': 1 },
    skills: [{ id: 'divertissement', spec: 'narration', advances: 5 }, { id: 'langue', spec: 'classique', advances: 5 }, { id: 'marchandage', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 10 }, { id: 'recherche', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'savoir', spec: 'tzeentch', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 3 }, { id: 'evaluation', advances: 3 }, { id: 'charme', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'chanceux', times: 1 }, { id: 'lire-ecrire', times: 1 }, { id: 'ame-pure', times: 1 }, { id: 'noctambule', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }, { id: 'parchemin', qte: 3 }, { id: 'alcool', qte: 1 }, { id: 'livre', qte: 1 }, { id: 'lettre-de-recommandation', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
} satisfies Record<string, FicheDeHeros>;

/** Quatre marchands ambulants. Berta tient le commerce : Marchandage (négocier l'achat/la vente),
 *  Ragot (dénicher une rumeur commerciale au marché, MSRC 40 l.174) et Évaluation + Résistance à l'alcool
 *  (jauger la qualité secrète d'une cargaison de vin, MSRC 40 l.91). Les trois autres sont l'équipage de barge. */
function traders(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const berta = withBourseMoney(heroDeFiche(FICHES.berta, idNeuf, cat), { gold: 0, silver: 14, brass: 0 }, idNeuf, cat);
  renforcerCompetence(berta, 'marchandage', 65, undefined, cat);
  renforcerCompetence(berta, 'ragot', 55, undefined, cat);
  renforcerCompetence(berta, 'evaluation', 50, undefined, cat);
  renforcerCompetence(berta, 'resistance-a-l-alcool', 45, undefined, cat);
  // #327
  const convoi: ItemInstance = { uid: 'com-convoi', label: 'Chariot de convoi', trappingId: 'diligence', kind: 'misc', qualities: [], enc: 0, equipped: false };
  poserLInventaire(berta, [...(berta.items ?? []), itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(berta, cat), cat)!, itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(berta, cat), cat)!, convoi]);
  berta.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  const gunnar = heroDeFiche(FICHES.gunnar, idNeuf, cat);
  renforcerCompetence(gunnar, 'ramer', 50, undefined, cat);
  renforcerCompetence(gunnar, 'voile', 40, 'chaland', cat);
  // Adaptation du scénario. Gunnar a 40 Avancements de Charpentier. MSRC 30 l.5
  renforcerCompetence(gunnar, 'metier', 40, 'charpentier', cat);
  gunnar.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const otto = heroDeFiche(FICHES.otto, idNeuf, cat);
  renforcerCompetence(otto, 'intimidation', 40, undefined, cat);
  otto.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const lise = heroDeFiche(FICHES.lise, idNeuf, cat);
  renforcerCompetence(lise, 'metier', 40, 'cartographe', cat);
  lise.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  return [berta, gunnar, otto, lise];
}

/** Ordre amont→aval SCHÉMATIQUE des localités marchandes portées à la carte (regroupées par région,
 *  cf. l'avertissement d'en-tête) : la source ne donne pas de séquence fluviale. Le groupe démarre à
 *  Grünburg (Ville de construction de bateaux — port naturel d'un équipage de barge). */
const RIVER_ORDER = [
  // Amont : Teufel (Ubersreik) et Freistadt d'Auerswald.
  'ubersreik', 'hahnbrandt', 'koch', 'auerswald', 'messingen', 'hugeldal',
  // Stir : Kemperbad et sa région viticole.
  'kemperbad', 'brandenburg', 'jungbach', 'stockhausen',
  // Reik central autour de Grünburg (départ).
  'eilhart', 'grunburg', 'hornlach', 'silberwurt', 'worlitz', 'dunkelburg', 'diesdorf', 'rottefach', 'buchedorf',
  // Bögen (Freistadt de Bögenhafen).
  'bogenhafen', 'finsterbad', 'ardlich', 'herzhald',
  // Bas Reik → capitale.
  'walfen', 'autler', 'weissbruck', 'altdorf',
];

const START_ID = 'grunburg';
const SELL_ID = 'altdorf'; // Florissant (R 5) → Mise à prix +10 % (MSRC 40 l.150) : le débouché le plus cher

const byId = (id: string): ReikEntry => {
  const e = REIK_INDEX.find((x) => x.id === id);
  if (!e || !hasTradeGoods(e)) throw new Error(`Lieu marchand introuvable : ${id}`);
  return e;
};

/** Scène-quai générée pour un Lieu (petit débarcadère de planches). Le port de DÉPART porte le message
 *  d'accueil qui explique la boucle ; les autres, un rappel bref. */
function quay(e: ReikEntry, start: boolean, cat: Catalogue): Scene {
  const size: [number, number] = [12, 7];
  return buildScene({
    id: `quai-${e.id}`,
    label: `${e.label} — les quais`,
    desc: 'Arène de test.',
    size,
    terrain: 'planches',
    heroStart: [3, 4],
    startMessage: { texte: start
      ? `Berta Kaufmann inspecte les étals de ${e.label} d’un œil connaisseur. « On achète bon marché ici, on redescend ` +
        `le Reik en barge, et on revend plus cher où la ville est florissante — à Altdorf, on paiera dix bons pour cent ` +
        `de plus. Chargez la cargaison dans la cale. La coque a pris des coups et ici je n’ai qu’un anneau pour l’amarrer. ` +
        `À Altdorf, on pourra la mettre au sec. » (Ouvrez le marché pour acheter, puis la carte du monde pour prendre la barge.)`
      : e.id === SELL_ID
        ? 'Vous êtes aux quais d’Altdorf. Ouvrez le marché pour vendre la cargaison et le lieu pour utiliser la cale sèche. ' +
          'Le constructeur peut réparer la coque, ou Gunnar peut se servir du matériel de l’atelier.'
        : `${e.label}, sur le Reik. (Le marché pour acheter ou vendre, la carte du monde pour reprendre la barge.)` },
  }, cat);
}

/** Le point du ruban fluvial schématique au rang `i` de `RIVER_ORDER` : x croît amont→aval, y ondule. */
const auRuban = (i: number) => ({ x: Math.round(6 + (i / (RIVER_ORDER.length - 1)) * 88), y: Math.round(34 + 20 * Math.sin(i * 0.8)) });
/** Le point à mi-chemin de `a` et `b`, par où passe la route qui les relie. */
const aMiChemin = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// ── Génère lieux + scènes + routes depuis l'Index (RIVER_ORDER) ──────────────────────────────────────
function construireReik(cat: Catalogue): { scenes: Scene[]; carte: WorldMap } {
  const entries = RIVER_ORDER.map(byId);
  const scenes: Scene[] = entries.map((e) => quay(e, e.id === START_ID, cat));

  const places: CarteEcrite['places'] = entries.map((e, i) => ({
    id: `p-${e.id}`,
    label: e.label,
    pos: auRuban(i),
    scene: { id: `quai-${e.id}` },
    taille: e.taille,
    richesse: e.r!,
    market: reikMarket(e),
  }));

  const placeIdOf = (id: string) => `p-${id}`;
  // Adaptation du scénario. Grünburg offre un amarrage. Altdorf fournit une cale, son matériel et un constructeur à 65. MSRC 30 l.5-7
  places.find((p) => p.id === placeIdOf(START_ID))!.amarrage = 'simple';
  const altdorf = places.find((p) => p.id === placeIdOf(SELL_ID))!;
  altdorf.amarrage = 'cale-seche';
  altdorf.motif = 'lieu/capitale';
  altdorf.constructeurDeBateaux = 65;
  altdorf.materiauxCaleSeche = true;

  /** Route de barge entre deux Lieux (voie navigable) — modes barge + pied, sans péripétie (démo commerce ;
   *  les périls de voyage sont couverts par le scénario « Voyage & temps long »). */
  function bargeRoute(aId: string, bId: string, km: number, id?: string): CarteEcrite['routes'][number] {
    return {
      id: id ?? `r-${aId}-${bId}`,
      a: { id: placeIdOf(aId) }, b: { id: placeIdOf(bId) },
      points: [aMiChemin(auRuban(RIVER_ORDER.indexOf(aId)), auRuban(RIVER_ORDER.indexOf(bId)))],
      km,
      modes: ['barge-fluviale', 'pied'],
      perilDie: 0,
      provenances: { perilDie: { maison: 'démo de commerce fluvial : les périls de voyage sont couverts par le scénario « Voyage & temps long »' } },
      inns: true, // relais d'auberges le long du fleuve : la halte de nuit propose l'auberge (et le Ragot, MSRC 40 l.174)
    };
  }

  // Chaîne fluviale : chaque Lieu relié au suivant (barge). Distances d'auteur (amont hâché ~30 km, bas Reik plus long).
  const routes: CarteEcrite['routes'] = [];
  for (let i = 0; i < RIVER_ORDER.length - 1; i++) {
    routes.push(bargeRoute(RIVER_ORDER[i], RIVER_ORDER[i + 1], 30));
  }
  // Route DIRECTE Grünburg → Altdorf (le grand axe du Reik) : ~45 km, une journée de barge vers l'aval —
  // permet la boucle d'arbitrage en un seul saut (achat à Grünburg → vente à Altdorf, MSRC 40 l.144-150). Cette descente
  // est JOUÉE (MSRC 26 « Navigation fluviale ») : Test de Navigation par étape, table des vents, et un péril
  // atteignable : débris flottants (MSRC 31 l.7-9) et barrage de débris (MSRC 31 l.11).
  const grunburgAltdorf = bargeRoute(START_ID, SELL_ID, 45, 'r-grunburg-altdorf');
  grunburgAltdorf.voie = { id: 'fluvial' };
  grunburgAltdorf.aval = { id: placeIdOf(SELL_ID) };
  // LDB 53 l.9 ; LDB 52 l.100
  grunburgAltdorf.provenances = { ...grunburgAltdorf.provenances, courant: { maison: 'La Teufel passe à Grünburg et rejoint le Reik, qui descend vers Altdorf.' } };
  // Débris à 55 % : valeur d'ADAPTATION du scénario, la chance du péril sur cette route n'est pas au
  // Source. MSRC 31 l.9
  // Barrage à 35 % : valeur d'ADAPTATION du scénario, la chance du péril sur cette route n'est pas au
  // Source. MSRC 31 l.11
  grunburgAltdorf.riverPerils = [{ perilId: 'debris', chance: 55 }, { perilId: 'barrage', chance: 35 }];
  // Exposition hydrique de la descente (MSRC 53 l.5) : l'équipage boit l'eau du Reik non bouillie en
  // approchant d'Altdorf (grande ville en aval → tableau 1 « Source d'eau », −20, MSRC 54 l.15-25). Chaque étape à
  // flot, un tirage pose le Test d'Exposition de la descente (`MapRoute.riverExposure`).
  grunburgAltdorf.riverExposure = { source: 'aval-grande-ville-8km', mode: 'ingestion', chance: 60 };
  routes.push(grunburgAltdorf);

  const carte = carteEcrite({
    id: 'reik-commerce-carte',
    // MSRC 40 l.150, l.178-261
    label: 'Le Reik marchand (Index géographique)',
    params: { perilDie: 0 },
    places,
    routes,
  });
  return { scenes, carte };
}

export const scenario: TestScenario = {
  id: 'commerce-fluvial',
  order: 2,
  category: 'marche',
  icon: 'scenario/marche',
  title: 'Commerce fluvial (le Reik)',
  tests:
    // MSRC 40 l.150, l.178-261
    'Commerce de cargaison JOUABLE : le Reik peuplé de ses VRAIES localités marchandes (Index ' +
    'géographique, indices Taille/Richesse/Produits verbatim), reliées par des routes de BARGE. ' +
    'Achetez une cargaison à Grünburg (R 2), puis emportez-la dans la cale de votre barge et revendez-la à Altdorf ' +
    '(Florissant R 5, Mise à prix +10 %). Berta marchande, jauge le vin et écoute les rumeurs à chaque marché. ' +
    // MSRC 30 l.5-7, MSRC 31 l.9, l.11
    'À Grünburg, la barge est endommagée et simplement amarrée. Rejoignez la cale sèche d’Altdorf pour engager le ' +
    'constructeur ou faire travailler Gunnar avec le matériel de l’atelier. La descente expose la barge aux débris et aux barrages. ' +
    // MSRC 53-56
    'En approchant d’Altdorf, l’équipage risque une maladie de l’eau.',
  partyNote: 'Berta (Marchande — Marchandage/Ragot/Évaluation) · Gunnar (batelier et charpentier) · Otto (garde) · Lise (scribe)',
  construire: (idNeuf, cat) => {
    const { scenes, carte } = construireReik(cat);
    const barge = entreeDe('vehicles', 'barge-fluviale', cat)!;
    const max = barge.hull!.char.B;
    return {
      party: traders(idNeuf, cat),
      ...scenesDepuis(scenes, `quai-${START_ID}`),
      worldMap: carte,
      // Adaptation du scénario. La barge commence avec 8 Dégâts et un Moral de 75.
      vessel: { vehicleId: barge.id, wounds: { current: max - 8, max } },
    };
  },
  money: { gold: 5000, silver: 0, brass: 0 }, // de quoi acheter une cargaison entière (lot plein = pas de surcoût, MSRC 40 l.126)
};
