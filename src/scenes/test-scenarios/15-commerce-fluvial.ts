/**
 * « Commerce fluvial sur le Reik » — le commerce de cargaison de Mort sur le Reik Compagnon (ch.11
 * « Règles du commerce ») rendu JOUABLE. Une portion du Reikland avec ses VRAIES localités marchandes
 * (Index géographique, MSRC 13 l.185-270 — cf. `_reik-index.ts`), chacune un Lieu de la carte du monde
 * porteur de son `market` (Taille / Richesse / Produits VERBATIM du livre), reliées par des routes de
 * BARGE (voie navigable). La boucle du marchand (l.11-13) : acheter bas en un lieu, descendre le fleuve,
 * revendre plus cher là où la Richesse est plus haute (Mise à prix par Richesse, l.150-156).
 *
 * NB — Fidélité : les INDICES (Taille/Richesse/Produits) sont recopiés tels quels de l'Index. En revanche
 * l'ORDRE amont→aval et les DISTANCES (km) ne sont PAS fournis par le ch.11 (c'est un index d100, pas un
 * gazetteer positionné) : la disposition ci-dessous est SCHÉMATIQUE (regroupée par région : Ubersreik/
 * Auerswald en amont, Kemperbad sur la Stir, Reik central autour de Grünburg, Bögen, puis Altdorf en
 * aval), et les distances sont des valeurs d'auteur. Seuls les Hameaux (Taille 1) sont laissés hors carte
 * (l.139 : « les hameaux n'ont généralement aucune demande de biens ») — ils restent dans les données.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { createHero } from '../../engine/character';
import { contexteDeNaissanceDObjet, itemFromTrappingById } from '../../engine/items';
import type { Combatant, ItemInstance } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene } from '../../noyau/monde/scene';
import { carteEcrite, type CarteEcrite, type WorldMap } from '../../noyau/worldMap';
import { renforcerCompetence, type TestScenario } from './_shared';
import { REIK_INDEX, hasTradeGoods, reikMarket, type ReikEntry } from './_reik-index';
import { especeDApparence } from '../../engine/authoringAppearance';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { levelsForCareer } from '../../data/schemas/catalogue/porteurs';

/** Quatre marchands ambulants. Berta tient le commerce : Marchandage (négocier l'achat/la vente),
 *  Ragot (dénicher une rumeur commerciale au marché, l.180) et Évaluation + Résistance à l'alcool
 *  (jauger la qualité secrète d'une cargaison de vin, l.95). Les trois autres sont l'équipage de barge. */
function traders(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const berta = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Berta Kaufmann', motivation: 'Test', seed: 1501, id: 'com-berta' });
  renforcerCompetence(berta, 'marchandage', 65, undefined, cat);
  renforcerCompetence(berta, 'ragot', 55, undefined, cat);
  renforcerCompetence(berta, 'evaluation', 50, undefined, cat);
  renforcerCompetence(berta, 'resistance-a-l-alcool', 45, undefined, cat);
  // #327
  const convoi: ItemInstance = { uid: 'com-convoi', label: 'Chariot de convoi', trappingId: 'diligence', kind: 'misc', qualities: [], enc: 0, equipped: false };
  berta.items = [...(berta.items ?? []), itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(berta))!, itemFromTrappingById('ration', idNeuf, undefined, contexteDeNaissanceDObjet(berta))!, convoi];
  berta.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  // Spécialisation Chaland de la Voile (Au choix) du Batelier : valeur d'ADAPTATION du scénario. LDB 09 l.40
  const voileDeCarriere = adresseDeCreation.carriereCompetence(levelsForCareer('batelier', cat)[0]!.skills.findIndex((r) => 'id' in r && r.id === 'voile'));
  const gunnar = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar le Batelier', motivation: 'Test', seed: 1502, id: 'com-gunnar', specChoices: { [voileDeCarriere]: 'chaland' } });
  renforcerCompetence(gunnar, 'ramer', 50, undefined, cat);
  renforcerCompetence(gunnar, 'voile', 40, 'chaland', cat);
  // Adaptation du scénario. Gunnar a 40 Avancements de Charpentier. MSRC 7 l.109
  renforcerCompetence(gunnar, 'metier', 40, 'charpentier', cat);
  gunnar.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const otto = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Otto le Garde', motivation: 'Test', seed: 1503, id: 'com-otto' });
  renforcerCompetence(otto, 'intimidation', 40, undefined, cat);
  otto.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const lise = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'erudit', label: 'Lise la Scribe', motivation: 'Test', seed: 1504, id: 'com-lise' });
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
const SELL_ID = 'altdorf'; // Florissant (R 5) → Mise à prix +10 % (l.156) : le débouché le plus cher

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

// ── Génère lieux + scènes + routes depuis l'Index (RIVER_ORDER) ──────────────────────────────────────
function construireReik(cat: Catalogue): { scenes: Scene[]; carte: WorldMap } {
  const entries = RIVER_ORDER.map(byId);
  const scenes: Scene[] = entries.map((e) => quay(e, e.id === START_ID, cat));

  const places: CarteEcrite['places'] = entries.map((e, i) => ({
    id: `p-${e.id}`,
    label: e.label,
    // Ruban fluvial schématique : x croît amont→aval, y ondule (sans chevauchement des médaillons).
    pos: { x: Math.round(6 + (i / (RIVER_ORDER.length - 1)) * 88), y: Math.round(34 + 20 * Math.sin(i * 0.8)) },
    scene: { id: `quai-${e.id}` },
    taille: e.taille,
    richesse: e.r!,
    market: reikMarket(e),
  }));

  const placeIdOf = (id: string) => `p-${id}`;
  // Adaptation du scénario. Grünburg offre un amarrage. Altdorf fournit une cale, son matériel et un constructeur à 65. MSRC 7 l.109-111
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
      km,
      modes: ['barge-fluviale', 'pied'],
      perilDie: 0,
      provenances: { perilDie: { maison: 'démo de commerce fluvial : les périls de voyage sont couverts par le scénario « Voyage & temps long »' } },
      inns: true, // relais d'auberges le long du fleuve : la halte de nuit propose l'auberge (et le Ragot, l.180)
    };
  }

  // Chaîne fluviale : chaque Lieu relié au suivant (barge). Distances d'auteur (amont hâché ~30 km, bas Reik plus long).
  const routes: CarteEcrite['routes'] = [];
  for (let i = 0; i < RIVER_ORDER.length - 1; i++) {
    routes.push(bargeRoute(RIVER_ORDER[i], RIVER_ORDER[i + 1], 30));
  }
  // Route DIRECTE Grünburg → Altdorf (le grand axe du Reik) : ~45 km, une journée de barge (M8 × 6 h = 48 km) —
  // permet la boucle d'arbitrage en un seul saut (achat à Grünburg → vente à Altdorf, l.150-156). Cette descente
  // est JOUÉE (MSRC 7 « Navigation fluviale ») : Test de Navigation par étape, table des vents, et un péril
  // atteignable : débris flottants (l.123-125) et barrage de débris (l.128).
  const grunburgAltdorf = bargeRoute(START_ID, SELL_ID, 45, 'r-grunburg-altdorf');
  grunburgAltdorf.voie = { id: 'fluvial' };
  // Débris à 55 % : valeur d'ADAPTATION du scénario, la chance du péril sur cette route n'est pas au
  // Source. MSRC 7 l.125
  // Barrage à 35 % : valeur d'ADAPTATION du scénario, la chance du péril sur cette route n'est pas au
  // Source. MSRC 7 l.128
  grunburgAltdorf.riverPerils = [{ perilId: 'debris', chancePct: 55 }, { perilId: 'barrage', chancePct: 35 }];
  // Exposition hydrique de la descente (MSRC 16, l.5) : l'équipage boit l'eau du Reik non bouillie en
  // approchant d'Altdorf (grande ville en aval → tableau 1 « Source d'eau », −20, l.23-33). Chaque étape à
  // flot, un tirage pose le Test d'Exposition de la descente (`MapRoute.riverExposure`).
  grunburgAltdorf.riverExposure = { source: 'aval-grande-ville-8km', mode: 'ingestion', chancePct: 60 };
  routes.push(grunburgAltdorf);

  const carte = carteEcrite({
    id: 'reik-commerce-carte',
    // MSRC 13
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
    // MSRC 13
    'Commerce de cargaison JOUABLE : le Reik peuplé de ses VRAIES localités marchandes (Index ' +
    'géographique l.185-270, indices Taille/Richesse/Produits verbatim), reliées par des routes de BARGE. ' +
    'Achetez une cargaison à Grünburg (R 2), puis emportez-la dans la cale de votre barge et revendez-la à Altdorf ' +
    '(Florissant R 5, Mise à prix +10 %, l.156). Berta marchande, jauge le vin et écoute les rumeurs à chaque marché. ' +
    // MSRC 7 l.109-111, l.125, l.128
    'À Grünburg, la barge est endommagée et simplement amarrée. Rejoignez la cale sèche d’Altdorf pour engager le ' +
    'constructeur ou faire travailler Gunnar avec le matériel de l’atelier. La descente expose la barge aux débris et aux barrages. ' +
    // MSRC 16
    'En approchant d’Altdorf, l’équipage risque une maladie de l’eau.',
  partyNote: 'Berta (Marchande — Marchandage/Ragot/Évaluation) · Gunnar (batelier et charpentier) · Otto (garde) · Lise (scribe)',
  construire: (idNeuf, cat) => {
    const { scenes, carte } = construireReik(cat);
    const barge = entreeDe('vehicles', 'barge-fluviale', cat)!;
    const max = barge.hull!.char.B;
    return {
      party: traders(idNeuf, cat),
      scene: scenes.find((s) => s.id === `quai-${START_ID}`)!,
      extraScenes: scenes.filter((s) => s.id !== `quai-${START_ID}`),
      worldMap: carte,
      // Adaptation du scénario. La barge commence avec 8 Dégâts et un Moral de 75.
      vessel: { vehicleId: barge.id, morale: { score: 75, lastMoraleWeek: 0, factors: [] }, wounds: { current: max - 8, max } },
    };
  },
  money: { gold: 5000, silver: 0, brass: 0 }, // de quoi acheter une cargaison entière (lot plein = pas de surcoût, l.131)
};
