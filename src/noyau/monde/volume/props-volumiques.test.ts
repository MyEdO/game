import { tableTotale } from '../../../lib/tableTotale';
import { describe, expect, it } from 'vitest';
import { idDeFixtureSousCatalogue } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { scenarioEntities } from '../../../scenes/opera/furnished';
import { buildOperaFloorplan } from '../../../scenes/opera/floorplan';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';
import {
  AU_DESSUS_DES_TETES_M,
    CAP_IDENTITE_PROP,
  empreinteDeriveeDuProp,
  placesLocalesDuProp,
  PROP_CYLINDER_AXES,
  REPERE_D_AXE,
  type PropCylinderSides,
  type PropData,
  type PropPrimitive,
} from '../../../data/schemas/props.types';
import { buildPropVolumes } from './propVolumes';
import { facePoly, polyNormal } from './worldTris';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { sceneEntitySchema } from '../../../data/schemas/defs-scenes/scene';
import { validateScene } from '../../validateScene';
import { DIR4_ORDER, type Dir4 } from '../../../geometry/dir8';
import { readCorpus } from '../../../../scripts/guards/lib/sourceCorpus.mjs';
import { dossierDe } from '../../../../scripts/guards/lib/couches.mjs';
import { detenteur } from '../../../lib/detenteur.testkit';
import {
  CATALOGUE_DU_DECOR as CAT,
  IDS,
  METRES_PAR_CASE,
  centroide,
  corpsEtSieges,
  emprise,
  propEntity,
  propsAvecPlaces,
  sceneWith,
} from './decorVolumique.testkit';
import { parserSousCatalogue } from '../../../data/schemas/catalogue/references';
import { aretesNonAppariees } from '../../../data/schemas/props.testkit';

// LE DÉCOR VOLUMIQUE — les refs de `props.json` dont le corps MONDE est leur recette : son identité (recette + places),
// son empreinte dérivée, sa population authorée et sa coquille. La vignette, l'émetteur et la cuisson se
// mesurent chez l'hôte. La liste (`IDS`) est DÉRIVÉE du
// catalogue (`decorVolumique.testkit.ts`).
/** La seule scène écrite en TS — le second gisement d'instances authorées, invisible au corpus. */
const SOURCE_TS = 'opera/furnished.ts';
/** NON-VACUITÉ PAR GISEMENT des deux contrats de POPULATION ci-dessous : ils jugent la MÊME
 *  population, et ce qui les rendrait muets n'est pas un CARDINAL — une carte s'édite, un décor se
 *  retire — mais la disparition d'une SOURCE : le corpus `.json` de `src/scenes`, ou la scène TS. */
const gisementsDe = (instances: readonly DecorAuthore[]): string[] =>
  [...new Set(instances.map((e) => (e.source === SOURCE_TS ? 'ts' : 'json')))].sort();
const GISEMENTS = ['json', 'ts'];
const SANS_GISEMENT = 'une SOURCE d’instances volumiques a disparu du scan (corpus `.json` de `src/scenes`, scène TS de l’Opéra)';

/** Les faces MONDE d'une recette à l'échelle de ces scènes. */
const cuire = (prop: PropData, ancrage: Parameters<typeof buildPropVolumes>[1]) =>
  buildPropVolumes(prop, ancrage, METRES_PAR_CASE);

/** Un décor authoré quelque part dans `src/scenes` : sa provenance, son id, son type et son cap. */
interface DecorAuthore { source: string; id: string; kind?: string; decor?: { id: string }; facing?: string; mpt: number }

/**
 * TOUTES les instances de décor AUTHORÉES : les documents `.json` de `src/scenes` (récursif, toute
 * liste `entities` à n'importe quelle profondeur) ET le seul jeu de scènes écrit en TS (l'Opéra).
 * ANGLE MORT NOMMÉ : une scène TS de plus devrait être branchée ici.
 */
const CORPUS_SCENES = () => readCorpus([dossierDe('scenes')], { exts: ['.json'], tests: true });
/** Le dépouillement d'un corpus donné. */
function moissonDe(corpus: ReturnType<typeof CORPUS_SCENES>): DecorAuthore[] {
  const out: DecorAuthore[] = [];
  const recolte = (o: unknown, fichier: string): void => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { for (const x of o) recolte(x, fichier); return; }
    const noeud = o as Record<string, unknown>;
    if (Array.isArray(noeud.entities))
      // L'ÉCHELLE de la scène PORTEUSE voyage avec l'instance : l'empreinte d'un décor à recette en
      // dépend (#1509), la juger à une autre échelle que la sienne ne mesurerait rien de réel.
      // Lue par la MÊME règle que le monde (`sceneMetresPerTile`), jamais par un littéral.
      for (const e of noeud.entities as DecorAuthore[]) out.push({ ...e, source: fichier, mpt: sceneMetresPerTile(noeud as { metresPerTile?: number }) });
    for (const v of Object.values(noeud)) recolte(v, fichier);
  };
  for (const f of corpus) recolte(JSON.parse(f.text), f.rel.replace(/^src\/scenes\//, ''));
  const mptOpera = sceneMetresPerTile(buildOperaFloorplan(CAT));
  for (const e of scenarioEntities() as unknown as DecorAuthore[]) out.push({ ...e, source: SOURCE_TS, mpt: mptOpera });
  return out;
}
/** La moisson, une fois par fichier (#1801). */
const entitesAuthorees = detenteur(() => moissonDe(CORPUS_SCENES()));

type Emprise = ReturnType<typeof emprise>;
const seChevauchent = (a: Emprise, b: Emprise): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

describe('décor volumique — chaque recette du catalogue et son corps monde', () => {
  // PLANCHER de la dérivation : `IDS` vient du catalogue, le comparer à sa propre définition ne
  // rougirait jamais. Ce qui peut vraiment casser, c'est une jointure VIDE (dataset non chargé,
  // `volume` renommé) : les `it.each` ci-dessous passeraient alors sans rien mesurer. L'existence de
  // recette pour chaque décor authoré est vérifiée ci-dessous.
  it('la dérivation ne rend pas une liste VIDE (les contrats ci-dessous mesureraient du néant)', () => {
    expect(IDS.length).toBeGreaterThanOrEqual(11);
  });

  /**
   * QUESTION OUVERTE, volontairement NON verrouillée ici : l'assise des sièges AUTONOMES (chaise,
   * banc, tabouret — #1644) attend son design. Le patron canonique ci-dessous est celui des meubles
   * ENSEMBLES, qui portent l'assise ET le plan de travail dont les contrats géométriques mesurent
   * l'écart ; un siège seul n'a rien au-dessus de son assise. Ce contrat dit donc ce que les
   * ensembles DÉCLARENT, jamais que les autres n'ont pas le droit d'en déclarer — toute recette qui
   * pose des `seatSlots` tombe d'office sous les contrats géométriques `propsAvecPlaces` plus bas.
   */
  it('la table ronde offre quatre places, la table murale deux', () => {
    expect(entreeDe('props', 'table-ronde-4-tabourets', CAT)!.seatSlots).toEqual([
      { id: 'place-1', anchor: { xM: 0, yM: 0.96, hM: 0.46 }, facing: 'N', approach: { x: 0, y: 1 } },
      { id: 'place-2', anchor: { xM: -0.96, yM: 0, hM: 0.46 }, facing: 'E', approach: { x: -1, y: 0 } },
      { id: 'place-3', anchor: { xM: 0, yM: -0.96, hM: 0.46 }, facing: 'S', approach: { x: 0, y: -1 } },
      { id: 'place-4', anchor: { xM: 0.96, yM: 0, hM: 0.46 }, facing: 'O', approach: { x: 1, y: 0 } },
    ]);
    expect(entreeDe('props', 'table-murale-2-tabourets', CAT)!.seatSlots?.map((s) => s.id)).toEqual(['place-1', 'place-2']);
  });

  /** Ancres FIGÉES de la table murale : la sonde d'implantation de la salle les attend au millimètre.
   *  Ses deux places sont à ±1 m, soit le CENTRE de chacune des deux cases de son empreinte à 2 m/case
   *  (#1509 L9′) : une place par case, et donc un abord DROIT (0,−1) — depuis la salle, en face de son
   *  siège. La diagonale d'avant tenait à l'empreinte 1×1, où les deux sièges tombaient dans la MÊME
   *  case et où deux abords droits n'en auraient fait qu'un. */
  it('la table murale porte ses deux ancres canoniques, caps S et abords droits, une place par case', () => {
    expect(entreeDe('props', 'table-murale-2-tabourets', CAT)!.seatSlots).toEqual([
      { id: 'place-1', anchor: { xM: 1, yM: -0.4, hM: 0.46 }, facing: 'S', approach: { x: 0, y: -1 } },
      { id: 'place-2', anchor: { xM: -1, yM: -0.4, hM: 0.46 }, facing: 'S', approach: { x: 0, y: -1 } },
    ]);
    // Une place PAR CASE : deux sièges distincts, donc deux abords distincts, hors de l'empreinte 2×1.
    expect(placesLocalesDuProp(entreeDe('props', 'table-murale-2-tabourets', CAT), { facing: CAP_IDENTITE_PROP }, METRES_PAR_CASE)
      .map((p) => `${p.slot.id}: siège ${p.siege.x},${p.siege.y} abord ${p.abord.x},${p.abord.y}`))
      .toEqual(['place-1: siège 1,0 abord 1,-1', 'place-2: siège 0,0 abord 0,-1']);
  });

  /**
   * ASSISE SERVIE PAR SON MEUBLE — pour TOUT décor du catalogue qui offre une place, le corps porte au SOL (aucun
   * meuble suspendu à un mur qui n'est pas dans sa case) ; la portée du plan de travail se mesure sur les faces
   * cuites, chez l'hôte web. Sans elles, une recette peut déclarer des places qu'aucun corps assis n'atteint.
   */
  it.each(propsAvecPlaces.map((p) => p.id))('%s : chaque volume porte, au sol ou sur un appui', (id) => {
    const primitives = entreeDe('props', id, CAT)!.volume!.primitives.map(emprise);
    // Un volume PORTE s'il touche terre, ou s'il repose sur un volume déjà porté qui monte jusqu'à lui.
    const portes = primitives.map((p) => p.bas <= 1e-6);
    for (let passe = 0; passe < primitives.length; passe++)
      primitives.forEach((p, i) => {
        if (portes[i]) return;
        portes[i] = primitives.some((q, k) => portes[k] && k !== i && q.haut >= p.bas - 1e-6 && q.bas <= p.bas && seChevauchent(p, q));
      });
    const suspendus = primitives.filter((_, i) => !portes[i]).map((p) => `bas à ${p.bas} m`);
    expect(suspendus, `${id} : volumes suspendus dans le vide`).toEqual([]);
  });

  // EMPREINTE — les cases d'un décor à recette sont celles de son CORPS TOURNÉ, sièges exclus
  // (`empreinteDeriveeDuProp`, #1509) ; le `foot` déclaré est la vérité d'un BILLBOARD seul. Ces
  // contrats mesurent donc la DÉRIVÉE, en positif.
  //
  // L'exclusion des sièges EST le prédicat : un tabouret n'est pas un obstacle, c'est par lui qu'on
  // s'assoit — sans elle, la table ronde passerait de 1×1 à 2×2 solide et ses quatre abords
  // sauteraient. Le discriminant est STRUCTUREL, jamais un nom de ref (`placeAssiseDe`,
  // `data/schemas/props.types.ts`) : la primitive dont l'emprise au plan CONTIENT l'ancre d'une place ET qui
  // ne monte pas plus haut que cette assise ; un plateau qui survole l'ancre reste du corps.
  /** Demi-empreinte DÉRIVÉE du type à ce cap, en cases — la borne du repère local (1×1 ⇒ 0,5 × 0,5). */
  const demiAuCap = (id: string, facing: Dir4) => {
    const { w, h } = empreinteDeriveeDuProp(entreeDe('props', id, CAT)!, { facing }, METRES_PAR_CASE);
    return { x: w / 2, y: h / 2 };
  };

  /**
   * LE CONTRAT DU SOCLE, en ATTENDUS NOMINAUX : l'empreinte de chaque recette, à chacun de ses quatre
   * caps. C'est un GOLDEN voulu : l'intention de l'auteur, écrite une fois, contre laquelle se mesure
   * ce que la dérivation rend — aucun décor ne déclare de cases (#3198), et se
   * comparer à ce que le code dérive lui-même ne rougirait jamais. La liste est CLOSE, et c'est la
   * COUVERTURE qui la ferme (ses clés sont EXACTEMENT le catalogue).
   *
   * COÛT D'UN MEUBLE N+1 : sa recette + sa vignette + sa pose en scène + UNE ligne d'attendu ici. Aucune
   * ligne de CODE : `meuble-multicase-neuf.test.ts` le prouve sur une recette de fixture.
   */
  const EMPREINTES_ATTENDUES: Readonly<Record<string, { ns: [number, number]; eo: [number, number] }>> = {
    // Les deux recettes MULTI-CASE du catalogue : leur plateau (3,80 m pour la table longue, 3,00 m
    // pour la murale) tient sur deux cases en x, une en y — et les échange au quart de tour. C'est
    // TOUT le socle #1509, sur deux lignes. La murale les a rejointes par ré-authoring de ses cotes
    // (migration `2026-09-03-1509-murale-1x2.mjs`, fait utilisateur du 2026-08-31 : une table contre
    // un mur fait 1×2), jamais par un `foot` déclaré — qui ne tournerait pas avec le cap.
    'table-2x1': { ns: [2, 1], eo: [1, 2] },
    'table-murale-2-tabourets': { ns: [2, 1], eo: [1, 2] },
    // #1343 #1509 : trois recettes dont le corps dérivé tient l'emprise de l'objet — un bureau et
    // un établi longs de 3,40 m, un manteau de scène de 5,60 m.
    'bureau-2x1': { ns: [2, 1], eo: [1, 2] },
    'etabli-2x1': { ns: [2, 1], eo: [1, 2] },
    'rideau-scene': { ns: [3, 1], eo: [1, 3] },
    // La rangée de fauteuils du parterre : trois assises sous une même ménuiserie de 5,40 m, séparées
    // par quatre accoudoirs — son 3×1 vient de ce corps, là où elle le DÉCLARAIT en billboard.
    'rangee-sieges': { ns: [3, 1], eo: [1, 3] },
    // #1343 : la charrette à bras, plateau et brancards de 3,30 m — son 2×1 vient de ce corps,
    // là où elle le DÉCLARAIT en billboard.
    'charrette': { ns: [2, 1], eo: [1, 2] },
    // Toutes les autres tiennent sur UNE case, à tous les caps. La table ronde n'y tient que parce
    // que ses quatre tabourets sont exclus du corps (sans eux elle mesurerait 2×2 — cf. le contrat de
    // cache de `data/props-integrity.test.ts`).
    ...tableTotale([
      'tonneau', 'tonneaux-pile', 'caisse', 'coffre', 'urne', 'table', 'chaise', 'banc', 'tabouret',
      'armoire', 'etagere', 'etal-marche', 'cheminee-interieure', 'comptoir-droit', 'comptoir-angle',
      'table-ronde-4-tabourets', 'cheminee', 'enseigne', 'clocheton',
      // #4471 — les ornements de façade et de faîte de La Diligence.
      'ecu', 'epi-de-faite', 'girouette',
      'applique-murale',
      // #1343 — le mobilier de l'opéra/théâtre : chacun tient sur sa case à tous ses caps.
      'siege', 'fauteuil-loge', 'canape', 'coiffeuse', 'pupitre-chef', 'miroir', 'paravent',
      'portant-costumes', 'rack-armes', 'scie-chevalet', 'decor-flat',
      // … et les deux BASES courtes, converties avec leurs variantes longues : une demi-migration
      // aurait laissé le même meuble en volume ici et en billboard là, selon sa longueur.
      'bureau', 'etabli',
      // #1343 — les décors organiques en volume sobre, chacun sur sa case à tous ses caps.
      'plante-pot', 'statue', 'colonne-brisee', 'lustre-opera', 'mannequin', 'mannequin-couturier',
      // #3198 — le décor qui n'était dessiné qu'en SVG, modelé à son tour.
      'feu-camp', 'brasero', 'chandelier', 'lampadaire', 'lanterne-de-poupe', 'marmite', 'foyer-de-forge',
      'barriere', 'cloture', 'palissade', 'balustrade-loge', 'bastingage', 'escalier-bois', 'escalier-loge',
      'gargouille', 'menhir', 'rocher', 'stalagmite', 'autel', 'arche-ruine', 'fontaine', 'puits',
      'sarcophage', 'cercueil', 'cercueil-ouvert', 'tombe', 'gibet', 'pilori', 'cage', 'cercle-runique', 'gravats',
      'arbre', 'grand-chene', 'grand-hetre', 'tilleul', 'bouleau', 'pommier', 'saule', 'haie-de-buis', 'if-taille', 'buis-en-pot', 'massif-de-fleurs', 'hetre', 'orme', 'pin', 'arbre-mort', 'souche', 'buisson', 'champignon', 'roseaux', 'nenuphars', 'tas-foin', 'terrier',
      'cocon', 'toile', 'oeuf-dragon', 'cadavre', 'ossements', 'crane-monstre', 'trophee-cranes', 'mare-sang',
      'detritus', 'banniere-chaos', 'etendard', 'rack-lances', 'tas-or', 'bourse', 'cle', 'lettre', 'panneau',
      'pieu', 'grille', 'roue-dentee', 'enclume', 'cuve-brasserie', 'stalle-ecurie', 'rouleau-de-cordage',
      'ecoutille', 'canon-de-pont', 'barre-de-navire', 'cabestan', 'mat-de-navire', 'ancre-de-navire', 'grappin',
      // #3686 — le hamac de l'équipage, montants compris, tient sous les 2 m d'une case.
      'hamac',
      // #3790 — le fanal de bord de la barge, sorti de son modèle 3D.
      'fanal',
      // #6477 — les décors qui manquaient aux plateaux de combat de Chroniques.
      'bitte-d-amarrage', 'grue-de-quai', 'statue-d-ancetre-nain', 'colonne', 'portail-de-tombeau', 'calvaire',
      'borne-milliaire', 'cairn', 'epouvantail', 'haie-vive', 'tronc-couche', 'tas-de-bois', 'bruyere',
      'oie', 'poule', 'meule-de-foin', 'carre-de-ble', 'rang-de-choux', 'tas-de-fumier', 'auge', 'pilotis', 'filet',
      // #7142 — l'étagère et le lampadaire d'Ubersreik.
      'etagere-de-taverne', 'lampadaire-a-deux-lanternes',
      // #7260 — la Boulangerie des Deux Sœurs.
      'four-a-pain', 'comptoir-de-boutique', 'etageres-de-pains', 'sacs-de-grain',
      // MyEdO/game#5215 — ce que la malepierre fait aux ruines.
      'eclats-de-malepierre', 'fissure-de-malepierre', 'bloc-de-malepierre', 'arbre-mutant', 'ronces-noires',
      'excroissance-de-chair', 'champignons-luisants', 'mare-empoisonnee', 'charnier', 'barricade-de-fortune',
      'statue-de-sorcier', 'racines-tentacules', 'gibet-a-cage', 'cranes-aux-bougies', 'trophee-de-piques',
      'tete-de-colosse', 'cloche-tombee', 'corbeaux', 'etal-effondre', 'forge-froide', 'grille-de-jardin',
      'tambours-de-colonne', 'pilier-gothique', 'jambes-de-colosse', 'pilier-gothique-brise', 'souche-de-mur', 'angle-de-mur',
      // #7260 — la Hache et le Marteau.
      'table-de-pierre', 'banc-de-pierre', 'chaise-de-pierre', 'comptoir-de-pierre', 'fut-en-perce',
      // #7260 — l'auberge de la Lune Rouge.
      'rideau-de-box',
      // #7260 — les forges des guildes d'Ubersreik.
      'bac-de-trempe', 'meule-de-remouleur', 'outils-muraux', 'presentoir-de-lames', 'bas-fourneau',
      // #7260 — les tavernes et les auberges d'Ubersreik.
      'lustre-a-bougies', 'vaisselier', 'table-de-cuisine', 'diable-de-debardeur', 'crochets-de-debardeur',
      'tableau-des-equipes', 'casiers-a-lettres', 'lits-superposes', 'paillasse', 'nid-de-chiffons',
      'guichet-de-poste', 'harnais-au-mur', 'table-de-jeu', 'latrines', 'soue-a-cochons',
      'alcove-a-banquettes', 'table-de-des', 'oratoire-de-ranald', 'table-de-comptable', 'butin-recele', 'jambons-pendus',
      // #7260 — l'Enclos à Chiens, les Ratiers de Wahlund et les Ailes du Pégase.
      'table-a-the', 'presentoir-a-gateaux', 'fourneau-de-cuisine', 'table-dressee', 'buffet-de-mets-exotiques', 'pupitre-de-maitre-d-hotel',
      'box-de-chenil', 'autel-de-stromfels', 'porte-des-egouts', 'attirail-de-ratier',
      // #7460 — la jungle et les cités-temples de Lustrie.
      'fromager', 'fougere-arborescente', 'palmier', 'bananier', 'fougeres', 'blocs-moussus', 'stele-glyphee',
      'serpent-de-pierre', 'pilier-glyphe', 'poteau-sculpte', 'pierre-runique', 'recif-de-corail', 'recif-d-ossements',
      'torche-plantee', 'paletuvier', 'nid-de-rapace', 'mais',
      // #7553 — les décors qui manquaient aux plateaux du duché d'Ubersreik.
      'chevalement-de-mine', 'wagonnet-de-mine', 'tas-de-charbon', 'gibier-pendu', 'affut-de-chasse',
      // MyEdO/game#7464 : l'Enclume du Destin, au corps de l'enclume.
      'enclume-du-destin',
      // #7260 — la nef du Grand Temple de Sigmar, à Ubersreik.
      'pilier-de-nef',
      // #7260 — les boutiques d'Ubersreik.
      'alambic', 'etagere-a-fioles', 'etagere-a-tissus', 'mur-de-masques', 'presentoir-d-expedition', 'poteau-de-halle',
      // #7260 — les demeures et les comptoirs d'Ubersreik.
      'comptoir-de-marchand', 'portrait-au-mur',
      // #7264 — les bêtes des rues, du marché et de l'arène d'Ubersreik.
      'chien', 'chat', 'rat', 'cochon', 'mouton', 'ours',
      // #7264 — le chevalet des tables de Morgenseite et des quais, les éventaires du Chemin du Magicien.
      'chevalet-de-menu', 'eventaire-de-livres', 'eventaire-d-herbes', 'eventaire-de-curiosites',
      // #5217 — les remparts et les toits crevés de Malepierre.
      'creneaux-ebreches', 'treuil-a-cordages', 'garde-corps-de-corde',
      // #7264 — les tapis qui tiennent dans une case.
      'natte-de-jonc', 'peau-d-ours',
    ], () => ({ ns: [1, 1], eo: [1, 1] })),
    // #3198 — les grands décors gardent, par leur corps, les cases que leur billboard déclarait.
    ...tableTotale(['abreuvoir', 'barque', 'lit', 'cheval-mort', 'cheval', 'cheval-de-selle', 'boeuf', 'passerelle-d-embarquement', 'cargaison-bachee', 'arcade', 'trilithe', 'bouche-de-grotte', 'pirogue', 'sechoir-a-poisson', 'grande-tablee', 'grande-table-dressee', 'lit-double', 'tapis', 'tapis-d-arabie', 'tapis-aux-etoiles', 'chemin-de-couloir', 'tapis-raye', 'appentis-a-chevaux', 'portail-de-cour', 'atre-a-chaudron', 'atre-a-broche', 'comptoir-de-soupe', 'engrenage-geant',
      'pan-de-mur-gothique', 'pan-de-mur-gothique-brise', 'pan-de-mur-a-etages', 'pan-de-mur-ecroule', 'pan-de-bibliotheque',
      'maitre-autel-de-sigmar', 'portail-gothique', 'estrade', 'charpente-tombee', 'pan-de-toit-effondre'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['idole-chaos', 'epave-carrosse', 'tente', 'hutte-de-peaux', 'table-ronde-2-bancs', 'statue-de-chien', 'tete-monolithique', 'racines-etrangleuses', 'cabane-sur-pilotis', 'masure-de-bois-flotte', 'chaines-au-roc', 'voute-tombee', 'beffroi'], () => ({ ns: [2, 2], eo: [2, 2] })),
    ...tableTotale(['portique-a-fronton'], () => ({ ns: [3, 2], eo: [2, 3] })),
    ...tableTotale(['tribune', 'balustrade-bois', 'drakkar'], () => ({ ns: [3, 1], eo: [1, 3] })),
    'pan-de-tour-d-horloge': { ns: [5, 1], eo: [1, 5] },
    ...tableTotale(['pignon-creve-a-colombages', 'pignon-creve-d-enduit', 'pignon-creve-de-pierre'], () => ({ ns: [4, 1], eo: [1, 4] })),
    ...tableTotale(['cadran-d-horloge'], () => ({ ns: [3, 3], eo: [3, 3] })),
    // #7260 — le foyer rond de 2,40 m de la Hache et le Marteau.
    'foyer-central': { ns: [2, 2], eo: [2, 2] },
    // #7142 — le socle de la statue d'Ulric, à Ubersreik.
    'statue-d-ulric': { ns: [3, 3], eo: [3, 3] },
    // #7264 — la Marktplatz d'Ubersreik : étals de 3,90 × 2,30 m et de 3,62 m de côté, tentes de 5,40 × 4 m, souche de 4,10 m, socle de 5,40 × 4,40 m.
    ...tableTotale(['etal-de-primeurs', 'etal-de-drapier', 'etal-de-charcutier', 'etal-de-potier', 'etal-pavillon'], () => ({ ns: [2, 2], eo: [2, 2] })),
    'grande-tente-de-marche': { ns: [3, 2], eo: [2, 3] },
    // #7264 — les quais du Teufel, à Ubersreik : pieux de 1,70 m, garde-corps de 4,20 m, épave de 6,60 × 2,50 m, tour de 8,60 m.
    'pieux-d-amarrage': { ns: [1, 1], eo: [1, 1] },
    'garde-corps-a-chaines': { ns: [3, 1], eo: [1, 3] },
    'epave-engloutie': { ns: [4, 2], eo: [2, 4] },
    'tour-en-ruine': { ns: [5, 5], eo: [5, 5] },
    // #7264 — le chapiteau du marché aux bestiaux et ses haubans.
    'chapiteau-de-marche': { ns: [11, 11], eo: [11, 11] },
    'souche-geante': { ns: [3, 3], eo: [3, 3] },
    'autel-de-sigmar': { ns: [2, 2], eo: [2, 2] },
    'banc-d-eglise': { ns: [2, 1], eo: [1, 2] },
    'pile-de-sacs': { ns: [1, 1], eo: [1, 1] },
    'statue-de-magnus': { ns: [3, 3], eo: [3, 3] },
    'banniere-au-laurier': { ns: [1, 1], eo: [1, 1] },
    // #7264 — le coin du Soleil, à Ubersreik : la charrette chargée de la charrette à bras, la table nappée.
    'charrette-chargee': { ns: [2, 1], eo: [1, 2] },
    'charrette-de-choux': { ns: [2, 1], eo: [1, 2] },
    // #7264 — les deux arbres dont les branches descendent au sol.
    'epicea': { ns: [4, 4], eo: [4, 4] },
    'aubepine': { ns: [2, 2], eo: [2, 2] },
    'etal-nappe': { ns: [1, 1], eo: [1, 1] },
    'maison-longue-sur-pilotis': { ns: [3, 2], eo: [2, 3] },
    // #7264, #7374 — le mobilier des forteresses d'Ubersreik.
    ...tableTotale([
      'buffet-a-la-carafe', 'vitre-percee', 'caque-de-brochets', 'pile-de-boulets', 'barils-de-poudre', 'ratelier-de-hallebardes', 'harnais-de-la-reiksgard',
      'table-aux-soldats-de-plomb', 'table-a-dessin', 'banniere-d-altdorf', 'trophee-de-cerf', 'lit-de-dispensaire', 'table-de-chirurgien', 'pupitre-de-copiste',
      'globe-celeste', 'lunette-astronomique', 'rayonnage-a-linge', 'lit-de-camp', 'vases-du-cathay', 'gravure-1', 'gravure-2', 'gravure-3', 'gravure-4',
      'gravure-5', 'gravure-6', 'gravure-7', 'benitier-de-pierre', 'graffitis-orques',
    ], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale([
      'table-du-caporal', 'tapis-au-verre-brise', 'treuil-a-contrepoids', 'piece-en-revision', 'ratelier-d-arbaletes', 'corne-a-soufflet', 'bannieres-arrachees',
      'trone-ducal', 'table-de-siege', 'carte-au-mur', 'malles-et-draps', 'coffre-des-taxes', 'grande-bibliotheque', 'puits-d-oubliette', 'chevalet-de-question',
      'baignoire-au-drap', 'paravent-du-cathay', 'lit-lune-du-cathay', 'table-basse-laquee', 'tableau-de-la-main-pourpre', 'statue-de-saint-arnold',
      'travee-de-lecture', 'chaire-a-precher', 'banc-a-la-comete', 'autel-de-saint-arnold', 'cachette-de-wendelin',
    ], () => ({ ns: [2, 1], eo: [1, 2] })),
    'cheminee-monumentale': { ns: [3, 1], eo: [1, 3] },
    'clavecin': { ns: [1, 2], eo: [2, 1] },
    ...tableTotale([
      'lit-a-baldaquin', 'estrade-des-musiciens',
    ], () => ({ ns: [2, 2], eo: [2, 2] })),
    // L'hôpital Saint-Bastien et la Guilde des Marchands (BIU 14 l.38-63). MyEdO/game#7264
    'cuvier-d-enfants': { ns: [2, 1], eo: [1, 2] },
    'pateres-aux-petits-manteaux': { ns: [2, 1], eo: [1, 2] },
    'coffre-a-jouets': { ns: [2, 1], eo: [1, 2] },
    'fauteuils-du-cercle': { ns: [2, 1], eo: [1, 2] },
    'ecus-des-quatre-maisons': { ns: [2, 1], eo: [1, 2] },
    'table-du-conseil': { ns: [3, 2], eo: [2, 3] },
    ...tableTotale([
      'tableau-noir', 'pupitre-d-ecolier', 'vitrine-d-histoire-naturelle', 'tableau-des-bienfaiteurs',
      'bureau-aux-registres', 'octagramme-a-la-craie', 'maquette-de-la-facade', 'cote-des-cours',
      'balance-aux-echantillons', 'lits-d-enfants', 'etagere-aux-fromages',
    ], () => ({ ns: [1, 1], eo: [1, 1] })),
    // Le Vieux Grenier à Grains et ses meuniers (BIU 14 l.47-56). MyEdO/game#7264
    'sacs-de-farine': { ns: [2, 1], eo: [1, 2] },
    ...tableTotale([
      'bac-a-grain', 'crible-a-grain', 'tremie-d-ensachage', 'treuil-a-sacs', 'panneau-du-decret',
      'lanterne-fermee', 'seaux-a-incendie', 'table-des-plaques', 'tableau-des-plaques',
      'enseigne-des-meuniers', 'comptoir-a-farine', 'pateres-aux-blouses', 'restes-de-la-fete',
    ], () => ({ ns: [1, 1], eo: [1, 1] })),
    // #7264 — le mobilier des intérieurs d'Ubersreik, en versions pauvre et riche.
    ...tableTotale(['lit-de-planches', 'lit-a-colonnettes', 'lit-double-a-colonnettes'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale([
      'coffre-de-planches', 'coffre-peint', 'coffre-sculpte', 'armoire-de-planches', 'armoire-a-corniche', 'etagere-de-planches', 'bibliotheque-a-fronton',
      'chaise-paillee', 'chaise-a-haut-dossier', 'tabouret-a-trois-pieds', 'tabouret-de-velours', 'banc-de-rondin', 'banc-a-dossier',
      'table-a-treteaux', 'table-a-balustres', 'bureau-de-planches', 'bureau-a-caissons', 'roue-aux-bougies', 'lustre-de-laiton',
      'chandelle-au-clou', 'applique-au-miroir', 'miroir-dore', 'caisse-a-claire-voie', 'tonneau-ouvert',
      'portrait-de-dame', 'portrait-d-ancien', 'paysage-au-mur', 'nature-morte-au-mur',
    ], () => ({ ns: [1, 1], eo: [1, 1] })),
    // #7264 — le Chemin du Magicien, le Théâtre des Variétés, la charcuterie de Satrioli, la Chapelle du Graal et le temple d'Ulric d'Ubersreik.
    ...tableTotale([
      'rayonnage-a-echelle', 'comptoir-du-bouquiniste', 'table-de-livres', 'sechoir-a-simples', 'rayonnage-de-simples', 'claies-a-simples', 'grande-armille',
      'ciel-etoile-au-mur', 'rayonnage-de-globes', 'casier-a-plis', 'table-de-copiste', 'panier-de-rouleaux', 'panier-de-parchemins', 'peaux-en-rouleaux', 'paniers-empiles', 'chandelles-au-sechoir',
      'modeles-d-ecriture', 'meuble-a-tiroirs',
      'comptoir-a-balance', 'mur-de-charmes', 'table-de-cristaux', 'presse-a-relier', 'cousoir', 'cuirs-pendus', 'mur-de-couronnes', 'gradins-de-bouquets',
      'etabli-de-tresseuse', 'chassis-de-coulisse', 'loge-d-apparat', 'guichet-du-theatre', 'affiches-de-theatre', 'barre-a-salaisons',
      'enseigne-des-salaisons', 'billot-de-charcutier', 'saloir', 'autel-de-myrmidia', 'fresque-de-la-dame', 'fresque-du-chevalier', 'fresque-au-destrier',
      'fresque-du-serment', 'poteau-aux-ecussons', 'poteau-a-l-encensoir', 'pilier-du-graal', 'autel-du-graal', 'ecu-aux-fleches', 'cierge-sur-socle',
      'table-aux-cierges', 'ecu-a-l-epee', 'casque-aux-offrandes', 'fresque-au-navire', 'fresque-au-cerf', 'fresque-au-siege', 'frise-aux-lys',
      'panneau-sculpte', 'volets-du-graal', 'gobelet-terni', 'cierge-eteint', 'colonne-de-balcon', 'tableau-des-varietes', 'masque-dore',
      'tete-de-loup-de-pierre', 'depouille-de-loup-blanc', 'marteaux-du-loup-blanc',
    ], () => ({ ns: [1, 1], eo: [1, 1] })),
    // #7949 — l'apothicairerie de Cordelia, à Ubersreik.
    ...tableTotale([
      'mur-de-tiroirs-d-apothicaire', 'couronne-de-simples', 'bouquets-au-clou', 'racines-pendues', 'perche-aux-simples', 'rideau-d-arriere-boutique', 'enseigne-au-mortier', 'jardiniere-de-simples', 'dames-jeannes', 'table-a-remedes',
    ], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['comptoir-d-apothicaire', 'guirlande-de-simples'], () => ({ ns: [2, 1], eo: [1, 2] })),
    // #7949 — la Guilde des Serruriers, à Ubersreik.
    ...tableTotale(['mur-de-serrures', 'tableau-de-cles', 'enseigne-a-la-cle', 'porte-d-exercice', 'table-de-crochetage', 'etabli-de-serrurier', 'panneau-d-outils-de-serrurier'], () => ({ ns: [1, 1], eo: [1, 1] })),
    // #7949 — la Guilde des Charpentiers, à Ubersreik.
    ...tableTotale(['chene-sculpte', 'banniere-des-charpentiers', 'chaire-du-maitre', 'armoire-de-maitrise', 'maquette-de-charpente', 'escalier-de-chef-d-oeuvre', 'etabli-de-charpentier'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['fronton-aux-charpentiers', 'lambris-aux-feuilles'], () => ({ ns: [2, 1], eo: [1, 2] })),
    // #7949 — les temples de Shallya et de Verena, à Ubersreik.
    ...tableTotale(['fresque-de-shallya', 'statue-de-shallya', 'vasque-des-larmes', 'banniere-au-lys', 'colonne-de-shallya', 'chouette-de-verena', 'caisse-de-livres', 'caisses-de-parchemins', 'armoire-aux-livres-enchaines'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['autel-de-shallya', 'autel-de-verena', 'table-de-lecture'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['portail-de-shallya', 'portail-de-verena'], () => ({ ns: [4, 1], eo: [1, 4] })),
    // #7949 — le temple nord de Sigmar et les casernes, à Ubersreik.
    ...tableTotale(['sanctuaire-aux-des', 'sanctuaire-aux-armes', 'enseigne-du-guet', 'banniere-du-guet', 'bureau-du-capitaine'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['porche-au-marteau', 'autel-au-marteau', 'banniere-des-cerfs', 'couchette-au-cerf', 'front-de-cellule'], () => ({ ns: [2, 1], eo: [1, 2] })),
    // #7949 — la forteresse Harataken et le domaine Karstadt, à Ubersreik.
    ...tableTotale(['siege-de-la-reine', 'livre-des-rancunes', 'vasque-de-braises', 'pateres-vides', 'banniere-des-harataki', 'gradins-des-reliques', 'pilastre-de-l-ancetre', 'chaise-de-banquet', 'fauteuil-de-hellin', 'grand-candelabre', 'portrait-de-famille', 'banniere-des-karstadt', 'coffre-fort-des-karstadt'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['candelabre-d-argent-eteint', 'echelle'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['table-de-la-reine', 'vantaux-des-ancetres'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['table-de-banquet'], () => ({ ns: [3, 1], eo: [1, 3] })),
    ...tableTotale(['table-sous-sa-nappe'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['autel-de-khaine', 'haie-du-labyrinthe'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['bassin-aux-nenuphars'], () => ({ ns: [2, 2], eo: [2, 2] })),
    ...tableTotale(['estrade-d-honneur'], () => ({ ns: [3, 2], eo: [2, 3] })),
    // #7949 — les bas-fonds de Wandiene, à Ubersreik.
    ...tableTotale(['rechaud-d-argile', 'seau-sous-la-fuite', 'mur-creve', 'ballots-de-hardes', 'natte-rapiecee', 'table-des-resistants', 'etabli-de-savetier', 'corde-de-souliers', 'baquets-de-ruelle', 'tas-d-ordures'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['abri-de-fortune', 'couchettes-de-paille', 'etai-traversant', 'planches-sur-la-boue', 'linge-tendu', 'perche-aux-echeveaux'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['foudre-runique', 'cuve-de-tanneur', 'cuve-matiere'], () => ({ ns: [2, 2], eo: [2, 2] })),
    ...tableTotale(['cadre-a-peau', 'chevalet-de-corroyeur', 'cuve-de-teinturier', 'four-de-potier', 'planche-de-pots', 'tour-de-potier'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['soufflet-de-forge'], () => ({ ns: [1, 2], eo: [2, 1] })),
    ...tableTotale(['chaudiere-a-mout', 'meules-a-malt'], () => ({ ns: [1, 2], eo: [2, 1] })),
    ...tableTotale(['touraille', 'barils-en-chantier', 'tuyaux-de-cuivre', 'guichet-a-claire-voie', 'fleau-a-ballots'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['cuve-en-fermentation', 'meule-usee', 'claies-de-malt', 'grande-tete-d-ancetre', 'suspension-naine', 'houblon-pendu', 'ratelier-du-brasseur', 'marchepied-du-brasseur', 'seaux-et-balai', 'etalons-de-mesure', 'ballots-sous-scelles', 'eau-de-vie-saisie', 'coffre-a-claire-voie', 'aigle-de-pierre', 'tonneau-en-chauffe', 'banc-de-tonnelier', 'tonnelets-des-trois-bieres', 'niche-de-l-aieul'], () => ({ ns: [1, 1], eo: [1, 1] })),
    'haquet-de-barils': { ns: [1, 3], eo: [3, 1] },
    // #7949 — la brasserie Borgun, les adresses du livre, la Fosse aux Cochons et Dawihafen, à Ubersreik.
    ...tableTotale(['ancetre-colossal', 'echoppe-du-forgeron-nain', 'echoppe-du-brasseur-nain', 'echoppe-du-lapidaire-nain', 'stalle-aux-pantheres'], () => ({ ns: [2, 2], eo: [2, 2] })),
    ...tableTotale(['cochon-qui-fouille', 'porc-noir', 'truie-et-porcelets', 'porcelets', 'cuve-d-eaux-grasses', 'tas-d-epluchures', 'poulies-pendues', 'squelette-d-etude', 'planche-anatomique', 'vitrine-de-bocaux', 'tenue-de-medecin-de-peste', 'autel-du-seigneur-de-la-peste', 'capitonnage-mural', 'chat-de-cuivre', 'tenture-au-chat', 'colonne-de-malachite', 'vase-de-lys', 'enseigne-au-chat-de-cuivre', 'barre-aux-menottes', 'sac-de-contrebande', 'caisse-de-la-vente', 'tableaux-emballes', 'dressoir-a-l-argenterie', 'buste-sur-gaine', 'lion-couche', 'casques-et-cuirasses', 'corbeau-sur-sa-console', 'rosier-noir', 'panthere-rugissante', 'tenture-a-la-panthere', 'table-du-fumoir', 'heaumes-empanaches', 'tenture-a-l-eperon', 'tete-de-dragon', 'table-des-accessoires', 'pieu-aux-chaines', 'ardoise-des-paris', 'trone-de-la-douairiere', 'tableau-voile', 'lit-nain', 'coffre-nain', 'armoire-naine', 'table-naine', 'tabouret-nain', 'vaisselier-nain', 'autel-des-ancetres', 'etabli-nain', 'ratelier-a-haches'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['potence-a-seau', 'porcs-a-la-perche', 'maquette-de-coque', 'etagere-d-accastillage', 'banc-d-epreuve', 'gabarits-de-membrures', 'autel-de-katya', 'console-de-l-accueil', 'autel-de-morr', 'corps-sous-linceul', 'armoiries-aux-lions', 'quintaine', 'tapis-nain'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['coque-en-chantier'], () => ({ ns: [5, 3], eo: [3, 5] })),
    ...tableTotale(['tins-de-cale'], () => ({ ns: [4, 2], eo: [2, 4] })),
    ...tableTotale(['brouette-du-fossoyeur'], () => ({ ns: [1, 2], eo: [2, 1] })),
    ...tableTotale(['barge-de-plaisance'], () => ({ ns: [2, 4], eo: [4, 2] })),
    ...tableTotale(['voiture-de-maitre'], () => ({ ns: [1, 3], eo: [3, 1] })),
    // #7949 — l’Imprimerie Engbart, à Ubersreik.
    ...tableTotale(['rames-de-papier', 'presse-a-imprimer', 'casse-de-typographe'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['feuilles-qui-sechent'], () => ({ ns: [2, 1], eo: [1, 2] })),
    // #7949 — Thulmannplatz et les écuries d’Hocheim, à Ubersreik.
    ...tableTotale(['brouette-a-fumier', 'chaise-d-hocheim', 'ratelier-et-mangeoire'], () => ({ ns: [1, 1], eo: [1, 1] })),
    ...tableTotale(['porte-selles', 'grabat'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['caisse-eventree', 'escabeau-de-rebut', 'fumier-de-ruelle', 'table-de-rebut', 'tonneau-creve'], () => ({ ns: [1, 1], eo: [1, 1] })),
    'bat-flanc': { ns: [1, 2], eo: [2, 1] },
    'paire-de-trait': { ns: [1, 2], eo: [2, 1] },
    'haquet-attele': { ns: [1, 3], eo: [3, 1] },
    ...tableTotale(['oies-au-pre', 'stele-au-corbeau', 'pleureuse-de-morr', 'tombe-au-portique', 'pilier-de-l-ancetre', 'table-ronde-naine', 'table-ronde-naine-servie', 'siege-de-pierre-nain', 'vache', 'cible-d-archerie', 'pile-de-bois-d-oeuvre', 'enseigne-sur-pied'], () => ({ ns: [1, 1], eo: [1, 1] })),
    'panneau-des-ancetres': { ns: [2, 1], eo: [1, 2] },
    'estrade-des-piloris': { ns: [3, 2], eo: [2, 3] },
    'cage-a-poules': { ns: [1, 1], eo: [1, 1] },
    'alcove-a-rideaux': { ns: [2, 2], eo: [2, 2] },
    ...tableTotale(['gradin-de-balcon', 'gradin-de-balcon-haut'], () => ({ ns: [2, 1], eo: [1, 2] })),
    ...tableTotale(['cadre-de-scene'], () => ({ ns: [4, 1], eo: [1, 4] })),
    ...tableTotale(['flamme-d-ulric', 'moutons-au-pre', 'fosse-commune', 'foyer-des-ancetres', 'stand-aux-tentures'], () => ({ ns: [2, 2], eo: [2, 2] })),
    ...tableTotale([
      'rose-des-vents',
    ], () => ({ ns: [2, 2], eo: [2, 2] })),
    ...tableTotale([
      'plateau-de-scene',
    ], () => ({ ns: [3, 2], eo: [2, 3] })),
    ...tableTotale([
      'rampe-de-chandelles', 'rideau-rouge', 'toile-de-fond',
    ], () => ({ ns: [3, 1], eo: [1, 3] })),
    ...tableTotale([
      'rang-de-fauteuils', 'appui-de-velours', 'comptoir-du-charcutier', 'rayon-des-salaisons', 'ossuaire-des-prisonniers',
    ], () => ({ ns: [2, 1], eo: [1, 2] })),
  };

  it('la liste des empreintes attendues couvre EXACTEMENT le catalogue des recettes', () => {
    expect(Object.keys(EMPREINTES_ATTENDUES).sort()).toEqual([...IDS].sort());
    // Au moins une recette MULTI-CASE, sans quoi la rotation d'empreinte ne serait mesurée sur rien.
    expect(Object.values(EMPREINTES_ATTENDUES).filter((a) => a.ns[0] > 1 || a.ns[1] > 1).length).toBeGreaterThan(0);
  });

  it.each(IDS)('%s : son empreinte DÉRIVÉE, à chacun de ses quatre caps, est celle que le catalogue MESURE', (id) => {
    const attendu = EMPREINTES_ATTENDUES[id];
    for (const facing of DIR4_ORDER) {
      const [w, h] = facing === 'E' || facing === 'O' ? attendu.eo : attendu.ns;
      expect(empreinteDeriveeDuProp(entreeDe('props', id, CAT)!, { facing }, METRES_PAR_CASE), `${id} cap ${facing}`).toEqual({ w, h });
    }
  });

  it.each(IDS)('%s : son CORPS (sièges et parties au-dessus des têtes exclus) tient dans son empreinte dérivée, à chacun de ses caps', (id) => {
    for (const facing of DIR4_ORDER) {
      const demi = demiAuCap(id, facing);
      const bornes = facing === 'E' || facing === 'O' ? { x: demi.y, y: demi.x } : demi;
      const debordants = corpsEtSieges(id).corps.filter(({ e }) => e.bas < AU_DESSUS_DES_TETES_M).filter(({ e }) =>
        Math.max(Math.abs(e.x0), Math.abs(e.x1)) - bornes.x > 1e-9
        || Math.max(Math.abs(e.y0), Math.abs(e.y1)) - bornes.y > 1e-9);
      expect(debordants.map((v) => v.e), `${id} cap ${facing}`).toEqual([]);
    }
  });

  it.each(IDS)('%s : chaque siège déborde vers l’abord de SA place, jamais du côté opposé', (id) => {
    const demi = demiAuCap(id, CAP_IDENTITE_PROP);
    for (const { e, slot } of corpsEtSieges(id).sieges) {
      // Le débord suit l'abord : jamais un tabouret jeté du côté opposé à la case d'où l'on s'assoit.
      if (e.x1 > demi.x) expect(Math.sign(slot!.approach.x), `${id}/${slot!.id} débord est`).toBe(1);
      if (e.x0 < -demi.x) expect(Math.sign(slot!.approach.x), `${id}/${slot!.id} débord ouest`).toBe(-1);
      if (e.y1 > demi.y) expect(Math.sign(slot!.approach.y), `${id}/${slot!.id} débord sud`).toBe(1);
      if (e.y0 < -demi.y) expect(Math.sign(slot!.approach.y), `${id}/${slot!.id} débord nord`).toBe(-1);
    }
  });

  /**
   * POPULATION — l'empreinte tourne avec le cap (#1509) : tout cap cardinal est licite pour un meuble
   * multi-case. Ce que ce contrat mesure, c'est que le catalogue est authoré
   * POUR l'échelle de ses scènes : à l'échelle RÉELLE de la scène qui la porte, chaque instance
   * volumique couvre exactement les cases que le catalogue mesure à la grille terrestre (2 m/case,
   * `LDB 15 l.12`). Une scène à une AUTRE échelle — le monde naval est à 4 m/case et plus — y ferait
   * fondre ses meubles, ou les ferait enfler sur une grille plus fine ; ce contrat le NOMME au lieu
   * de le laisser sortir en pixels.
   */
  it('chaque instance authorée d’un décor volumique couvre, à l’échelle RÉELLE de sa scène, les cases du catalogue', () => {
    const volumiques = new Set<string>(IDS);
    const instances = entitesAuthorees().filter((e) => e.kind === 'prop' && e.decor !== undefined && volumiques.has(e.decor.id));
    expect(gisementsDe(instances), SANS_GISEMENT).toEqual(GISEMENTS);
    const ecarts = instances.filter((e) => {
      const prop = entreeDe('props', e.decor?.id, CAT)!;
      const cap = (e.facing ?? CAP_IDENTITE_PROP) as Dir4;
      const chezElle = empreinteDeriveeDuProp(prop, { facing: cap }, e.mpt);
      const auCatalogue = empreinteDeriveeDuProp(prop, { facing: cap }, METRES_PAR_CASE);
      return chezElle.w !== auCatalogue.w || chezElle.h !== auCatalogue.h;
    });
    expect(ecarts.map((e) => `${e.source}/${e.id} (${e.decor?.id}, cap ${e.facing ?? CAP_IDENTITE_PROP}, ${e.mpt} m/case)`)).toEqual([]);
  });

  /**
   * POPULATION, second volet — le contrat POSITIF du cap CARDINAL (#1680 ligne 3) sur TOUTE la donnée
   * authorée, y compris la seule scène écrite en TS (l'Opéra). Le schéma refuse déjà la diagonale au
   * parse d'un projet ; ce contrat couvre ce que le parse ne voit pas : une scène TS n'est pas un
   * document chargé. Contrairement au contrat ci-dessus, celui-ci NE TOMBE PAS avec #1509 — un décor
   * volumique ne prendra jamais de cap diagonal.
   */
  it('aucune instance authorée d’un décor VOLUMIQUE ne porte un cap DIAGONAL', () => {
    const volumiques = new Set<string>(IDS);
    const instances = entitesAuthorees().filter((e) => e.kind === 'prop' && e.decor !== undefined && volumiques.has(e.decor.id));
    expect(gisementsDe(instances), SANS_GISEMENT).toEqual(GISEMENTS);
    expect(instances.filter((e) => e.facing && !DIR4_ORDER.includes(e.facing as Dir4))
      .map((e) => `${e.source}/${e.id} (${e.decor?.id}, cap ${e.facing})`)).toEqual([]);
  });

  /**
   * POPULATION, troisième volet (#877) — TOUTE instance authorée NOMME son type, et ce type RÉSOUT au
   * catalogue. Un décor se DIT ou se REFUSE : aucun n'est remplacé par un id en dur, et aucun ne
   * s'appuie sur un défaut du rendu. Le schéma tient les documents CHARGÉS (`defs-scenes/scene.ts`) ;
   * ce contrat couvre le gisement que le parse ne voit pas — la scène écrite en TS — et le même geste
   * juge les deux gisements d'un coup.
   */
  it('chaque décor authoré NOMME un type que le catalogue RÉSOUT — aucun défaut, aucun repli', () => {
    const decors = entitesAuthorees().filter((e) => e.kind === 'prop');
    expect(gisementsDe(decors), SANS_GISEMENT).toEqual(GISEMENTS);
    expect(decors.filter((e) => !entreeDe('props', e.decor?.id, CAT))
      .map((e) => `${e.source}/${e.id} (${e.decor?.id ?? 'aucun type nommé'})`)).toEqual([]);
  });
});

/**
 * CAP CARDINAL — LA CHAÎNE ENTIÈRE, sur une seule donnée fautive (#1680 ligne 3). Un décor dont le
 * TYPE porte une recette ne prend qu'un cap cardinal : `data/schemas/props.types.ts` `capVolumique`. Quatre
 * verrous, du plus AMONT au dernier filet, et ce test les tient ENSEMBLE — la règle est celle du
 * CATALOGUE (`refEstVolumique`), donc un BILLBOARD au même cap reste licite à chaque étage :
 *   1. SCHÉMA (bloquant) : `sceneEntitySchema` refuse au parse, `parseProject` lève ;
 *   2. VALIDATEUR (signalant) : `validateScene` nomme l'entité à l'éditeur — il n'interdit rien, il
 *      montre (le panneau d'avertissements d'`Editor.tsx` est son seul consommateur) ;
 *   3. ÉDITEUR : le sélecteur d'orientation n'offre pas la diagonale (`Inspector.tsx`), et changer le
 *      type d'un décor fait retomber un cap refusé au cap d'identité (`changePropRef`) — testés chez eux ;
 *   4. ÉMETTEUR, chez l'hôte : `buildProps` est TOTAL — une donnée fautive arrivée quand même (autosave, scène déjà
 *      chargée) sort en billboard d'ERREUR (#877), jamais dans l'art de son type, et le monde de
 *      l'éditeur survit pour que l'auteur lise la faute au validateur.
 */
describe('décor volumique — le cap DIAGONAL est refusé de bout en bout', () => {
  const entiteBrute = (ref: string, facing: string) =>
    ({ id: 'e-1', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: ref }, facing });

  it('1. SCHÉMA : le parse refuse un décor volumique en diagonale, et l’accepte au cardinal', () => {
    expect(parserSousCatalogue(sceneEntitySchema, entiteBrute('table-ronde-4-tabourets', 'NE'), CAT).success).toBe(false);
    expect(parserSousCatalogue(sceneEntitySchema, entiteBrute('table-ronde-4-tabourets', 'E'), CAT).success).toBe(true);
    // Le message NOMME la recette et le cap — un refus muet n'apprendrait rien à l'auteur.
    const echec = parserSousCatalogue(sceneEntitySchema, entiteBrute('table-ronde-4-tabourets', 'NE'), CAT);
    expect(echec.success ? [] : echec.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([
      "facing: décor volumique « table-ronde-4-tabourets » au cap NE — un décor volumique ne prend qu'un cap cardinal (N/E/S/O)",
    ]);
  });

  it('2. VALIDATEUR : `validateScene` signale l’entité, sans rien interdire', () => {
    const scene = sceneWith(propEntity({ id: 'e-1', ref: 'table-ronde-4-tabourets', pos: { x: 2, y: 2 }, facing: 'N' }));
    const diagonale = { ...scene, entities: [{ ...scene.entities[0], facing: 'NE' as const }] };
    expect(validateScene([diagonale], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => w.message)).toEqual([
      "entité « e-1 » › orientation : décor volumique « table-ronde-4-tabourets » au cap NE — un décor volumique ne prend qu'un cap cardinal (N/E/S/O)",
    ]);
    expect(validateScene([scene], undefined, undefined, CAT)).toEqual([]);
  });
});

/**
 * LE DEHORS — un décor volumique est une COQUILLE FERMÉE : chacune de ses faces regarde le dehors de la
 * primitive qui la porte, et ce sens survit à la cuisson du monde. Mesuré dans la convention du RENDU
 * (`gpToWorld` : `(x, y, h) → three (X, Y, Z) = (x, h, y)`, `worldTris.ts`), la seule qui décide de
 * la frontalité au GPU et de la carte d'ombre — une normale retournée pousse sa face dans sa propre
 * ombre, ce qui se lit à l'écran comme un TROU dans le meuble.
 *
 * La liste est DÉRIVÉE du catalogue : une recette de plus entre sous contrat par sa seule déclaration.
 */
describe('décor volumique — chaque face regarde le DEHORS, de la recette au monde cuit', () => {
  it.each(IDS)('%s : chaque face de chaque primitive est FRONT-visible depuis l’extérieur, le long de sa normale', (id) => {
    const prop = entreeDe('props', id, CAT)!;
    const ancre = { x: 0, y: 0 };
    const àRebours: string[] = [];
    prop.volume!.primitives.forEach((primitive, ip) => {
      const faces = cuire({ ...prop, volume: { ...prop.volume!, primitives: [primitive] } }, { ancre, facing: 'N', baseHeightM: 0 });
      // Le DEDANS de référence est le barycentre des sommets de la primitive : un point strictement
      // intérieur pour une boîte comme pour un coin de prisme, que le sens de parcours n'influence pas.
      const centre = centroide(faces.flatMap((f) => facePoly(f, METRES_PAR_CASE)));
      faces.forEach((face, k) => {
        const poly = facePoly(face, METRES_PAR_CASE);
        const n = polyNormal(poly);
        expect(n, `${id} primitive ${ip} face ${k} : aire nulle`).not.toBeNull();
        const g = centroide(poly);
        if (n!.x * (g.x - centre.x) + n!.y * (g.y - centre.y) + n!.z * (g.z - centre.z) <= 0)
          àRebours.push(`primitive ${ip} (${primitive.kind}) face ${k}`);
      });
    });
    expect(àRebours, `${id} : faces tournées vers le DEDANS`).toEqual([]);
  });

  /**
   * FERMETURE sur les FACES MONDE — indépendant de l'instrument « barycentre » du contrat ci-dessus :
   * une coquille close porte chaque arête par exactement DEUX faces, parcourues en sens OPPOSÉS. C'est
   * le même prédicat que le validateur de catalogue applique à la géométrie LOCALE
   * (`validatePropCatalog` → `aretesNonAppariees`) ; ici il tombe sur ce que le builder a réellement
   * produit, cap et ancre compris — la transformation rigide doit préserver la fermeture.
   */
  it.each(IDS)('%s : chaque primitive sort du builder en COQUILLE CLOSE (arêtes appariées à contre-sens)', (id) => {
    const prop = entreeDe('props', id, CAT)!;
    const défauts: string[] = [];
    prop.volume!.primitives.forEach((primitive, ip) => {
      const faces = cuire({ ...prop, volume: { ...prop.volume!, primitives: [primitive] } }, { ancre: { x: 3, y: 4 }, facing: 'E', baseHeightM: 1.5 });
      // Les faces MONDE réduites à leurs triplets : la fermeture est TOPOLOGIQUE, et un point monde
      // (cases dans le plan, mètres en hauteur) ne porte plus les noms d'un point de recette (#1507).
      for (const { arete, sens, contreSens } of aretesNonAppariees(faces.map((f) => f.poly.map((p) => [p.x, p.y, p.h] as const))))
        défauts.push(`primitive ${ip} (${primitive.kind}, ${primitive.material}) : arête ${arete} — ${sens} dans le sens, ${contreSens} à contre-sens`);
    });
    expect(défauts, `${id} : arêtes non appariées`).toEqual([]);
  });

  /**
   * ARÊTE DE COUTEAU du modelé de forme : deux composantes maximales égales placent la normale à
   * 45°. C'est ce qui
   * exclut `sides: 12` du type (`PropCylinderSides`). Une face LATÉRALE est une face dont la normale
   * est orthogonale à l'AXE, lu dans `REPERE_D_AXE` comme la géométrie : le critère ne suppose aucun
   * axe. Mesuré sur la géométrie CUITE, à chaque (côtés × axe), 12 compris.
   */
  const COUTEAU_ATTENDU: Readonly<Record<number, number>> = { 8: 0, 12: 4, 16: 0 };
  // Les cas ci-dessous ITÈRENT la table : un axe retiré y disparaîtrait sans rougir. L'énumération se fixe ici.
  it('les axes mesurés sont exactement les trois de la table', () => {
    expect(PROP_CYLINDER_AXES).toEqual(['h', 'x', 'y']);
  });
  it.each(Object.keys(COUTEAU_ATTENDU).flatMap((s) => PROP_CYLINDER_AXES.map((axis) => [Number(s), axis] as const)))(
    'cylindre à %i côtés, axe %s : ses `sides` faces latérales, et le compte attendu sur l’arête de couteau',
    (sides, axis) => {
      const primitive: PropPrimitive = { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.3 }, axis, radiusM: 0.3, longueurM: 0.5, sides: sides as PropCylinderSides, material: 'fer-noirci' };
      const prop: PropData = { id: idDeFixtureSousCatalogue('prop', 'cylindre-epreuve', undefined, CAT), type: 'props', label: 'Cylindre d’épreuve', volume: { capIdentite: CAP_IDENTITE_PROP, primitives: [primitive] } };
      // L'axe en convention three (X = est, Y = haut, Z = sud), tiré de la MÊME table que la géométrie.
      const d = REPERE_D_AXE[axis](0, 0, 1);
      const axe = { x: d.xM, y: d.hM, z: d.yM };
      let laterales = 0, couteau = 0;
      for (const face of cuire(prop, { ancre: { x: 0, y: 0 }, facing: CAP_IDENTITE_PROP, baseHeightM: 0 })) {
        const brute = polyNormal(facePoly(face, METRES_PAR_CASE))!;
        const l = Math.hypot(brute.x, brute.y, brute.z);
        const n = { x: brute.x / l, y: brute.y / l, z: brute.z / l };
        if (Math.abs(n.x * axe.x + n.y * axe.y + n.z * axe.z) > 1e-6) continue; // un bout : pas une face latérale
        laterales++;
        const [g1, g2] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)].sort((u, v) => v - u);
        if (g1 - g2 < 1e-6) couteau++;
      }
      expect(laterales, 'faces latérales mesurées').toBe(sides);
      expect(couteau, 'faces latérales sur l’arête de couteau').toBe(COUTEAU_ATTENDU[sides]);
    },
  );
});
