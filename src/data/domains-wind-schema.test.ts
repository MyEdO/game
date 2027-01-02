/**
 * Le champ `windModifiers` (`schemas/defs/magie/domains.ts`) est conçu sur les HUIT rubriques de Vent des
 * Vents de Magie, pas sur la seule Hysh : les sept autres Vents sont curés par leurs lots respectifs
 * et doivent entrer TELS QUELS, sans nouvelle forme de schéma. Ce module le prouve trois fois :
 *  1. les sept rubriques restantes PARSENT contre le schéma réel, leur prose adressée comme au catalogue ;
 *  2. chaque `desc` transcrite ici est retrouvée VERBATIM dans le span du folio déclaré du Source
 *     (`auditFolio`, même mécanique que `book-source-integrity.test.ts`) — le folio est LU, pas deviné.
 *  3. tout Vent DÉJÀ curé dans `domains.json` porte EXACTEMENT la rubrique transcrite ici.
 * Fixtures SYNTHÉTIQUES contre le VRAI corpus, patron déjà établi par `secondary-ref-integrity.test.ts`.
 */
import { describe, it, expect } from 'vitest';
import { schema } from './schemas/defs/magie/domains';
import { entreeDe } from './schemas/catalogue/catalogue';
import { auditFolio } from '../../scripts/guards/lib/folioIntegrity.mjs';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const BOOK = 'vents-de-la-magie';

/** VDM 29 l.25 (Chamon, folio 67). */
const CHAMON_EQUATEUR =
  "Dans le Vieux Monde, les sorciers Dorés ont accès à *Chamon* la plupart du temps. Comme c'est un vent lourd, il a tendance à se déposer près des pôles. Ainsi, les Personnages qui voyagent en direction de l'équateur subissent un malus de −1 DR aux Tests de Focalisation (*Chamon*).";
/** VDM 29 l.27. */
const CHAMON_METAUX =
  "Dans les endroits où l'on trouve des métaux en grande quantité (comme les mines des régions riches en gisements, les salles du trésor, les navires à vapeur des nains…), les Personnages reçoivent un bonus de +1 DR aux Tests de Focalisation (*Chamon*).";
/** VDM 35 l.21 (Ghyran, folio 79). */
const GHYRAN_EAU =
  "Les énergies magiques de *Ghyran* tombent à la surface du sol comme de la pluie et forment des étangs que seuls ceux capables de détecter les Vents de Magie peuvent voir. Ces réservoirs magiques s'écoulent dans des cours d'eau naturels. C'est pour cela qu'ils sont étroitement liés au pouvoir de *Ghyran*, à l'instar de toute végétation et chose vivante. Les Tests de Focalisation (*Ghyran*) ont un bonus de +1 DR là où l'eau est abondante (un ruisseau ne sera pas suffisant, contrairement aux fleuves, lacs et océans), mais subissent un malus de −1 DR dans les milieux secs.";
/** VDM 35 l.23. */
const GHYRAN_SAISONS =
  "Les pouvoirs des sorciers de Jade ont tendance à croître et à décroître selon les saisons, étant intimement liés à celui de la nature : ils sont vigoureux au printemps, puissants pendant l'été, diminués en automne et affaiblis durant l'hiver. Les Tests de Focalisation (*Ghyran*) bénéficient de +1 DR pendant les mois de Sommerzeit et de Vorgeheim, mais subissent un malus de −1 DR durant ceux de Ulriczeit et Vorhexen.";
/** VDM 41 l.31 (Azyr, folio 91). */
const AZYR_HAUTEUR =
  "Les lanceurs de sorts qui se servent du Domaine des Cieux obtiennent un bonus de +1 DR aux Tests de Focalisation lorsqu'ils se trouvent dans des tours ou sur des collines élevées. S'ils sont au sommet de hautes montagnes ou à bord d'un appareil en plein vol, ce bonus passe à +2 DR.";
/** VDM 47 l.23 (Ulgu, folio 103). */
const ULGU_METEO =
  "Les Tests de Focalisation (*Ulgu*) bénéficient de +1 DR lorsque le temps est suffisamment orageux ou brumeux. Ils subissent un malus de −1 DR les jours ensoleillés ou lorsqu'une brise légère balaye les nuages.";
/** VDM 53 l.23 (Shyish, folio 115). */
const SHYISH_MORT =
  "Les Tests de Focalisation (*Shyish*) bénéficient de +1 DR aux endroits où de nombreux corps sont enterrés et là où des massacres ont eu lieu. Dans les zones épargnées par la violence et la mort, les Tests de Focalisation (*Shyish*) ont une pénalité de −1 DR.";
/** VDM 59 l.27 (Aqshy, folio 127). */
const AQSHY_FEU =
  "Les sorciers Flamboyants gagnent +1 DR aux Tests de Focalisation (*Aqshy*) lorsqu'ils sont suffisamment proches de feux comme des feux de joie ou des bâtiments en flammes. S'ils sont à proximité d'un volcan actif ou d'une ville en proie aux flammes, ce bonus passe à +2 DR.";
/** VDM 65 l.23 (Ghur, folio 139). */
const GHUR_SAUVAGE =
  "*Ghur* n'occupe pas facilement les environnements urbains, les Tests de Focalisation (*Ghur*) subissent donc −1 DR dans les villes et −2 DR dans les cités. Le Vent d'Ambre est plus facile à percevoir dans les régions sauvages du Vieux Monde où les Tests de Focalisation (*Ghur*) ont un bonus de +1 DR en pleine nature. Dans les régions vraiment reculées où de nombreuses bêtes chassent ou se rassemblent, il est de +2 DR.";
/** VDM 65 l.25. */
const GHUR_MIDDENHEIM =
  "La cité de Middenheim est une exception notable puisqu'une puissante Source de *Ghur* émane des profondeurs du rocher du Fauschlag. Les Tests de Focalisation (*Ghur*) qui y sont effectués ont un bonus de +2 DR. Pour plus d'informations, consultez **Middenheim - La Cité du Loup Blanc**.";

const foc = ['focalisation'] as const;
const mod = (dr: number, when: string[], page: number, desc: string, unless?: string[]) => ({
  tests: [...foc],
  dr,
  when,
  ...(unless ? { unless } : {}),
  source: { book: BOOK, page },
  desc,
});

/** `source` d'ancrage du Domaine, LUE dans `domains.json` — jamais un folio inventé : la fabrique
 *  exige une provenance par entrée, et ces 7 fixtures rejouent des Domaines RÉELS. */
const sourceReelle = (id: string) => entreeDe('domains', id, catalogueDuProcessus())?.source;

/** Les 7 Vents restants, tels qu'ils devront être curés par leurs lots. */
const SEPT_VENTS = [
  {
    id: 'metal',
    type: 'domains',
    source: sourceReelle('metal'),
    label: 'Métal',
    windModifiers: [
      mod(-1, ['voyage-vers-equateur'], 67, CHAMON_EQUATEUR),
      mod(1, ['metaux-abondants'], 67, CHAMON_METAUX),
    ],
  },
  {
    id: 'vie',
    type: 'domains',
    source: sourceReelle('vie'),
    label: 'Vie',
    windModifiers: [
      mod(1, ['eau-abondante'], 79, GHYRAN_EAU),
      mod(-1, ['milieu-sec'], 79, GHYRAN_EAU),
      mod(1, ['mois-sommerzeit', 'mois-vorgeheim'], 79, GHYRAN_SAISONS),
      mod(-1, ['mois-ulriczeit', 'mois-vorhexen'], 79, GHYRAN_SAISONS),
    ],
  },
  {
    id: 'cieux',
    type: 'domains',
    source: sourceReelle('cieux'),
    label: 'Cieux',
    windModifiers: [
      mod(1, ['tour', 'colline-elevee'], 91, AZYR_HAUTEUR, ['sommet-de-montagne', 'en-vol']),
      mod(2, ['sommet-de-montagne', 'en-vol'], 91, AZYR_HAUTEUR),
    ],
  },
  {
    id: 'ombres',
    type: 'domains',
    source: sourceReelle('ombres'),
    label: 'Ombres',
    windModifiers: [
      mod(1, ['temps-orageux', 'temps-brumeux'], 103, ULGU_METEO),
      mod(-1, ['temps-ensoleille', 'brise-legere'], 103, ULGU_METEO),
    ],
  },
  {
    id: 'mort',
    type: 'domains',
    source: sourceReelle('mort'),
    label: 'Mort',
    windModifiers: [
      mod(1, ['charnier', 'lieu-de-massacre'], 115, SHYISH_MORT),
      mod(-1, ['lieu-sans-mort'], 115, SHYISH_MORT),
    ],
  },
  {
    id: 'feu',
    type: 'domains',
    source: sourceReelle('feu'),
    label: 'Feu',
    windModifiers: [
      mod(1, ['feu-proche'], 127, AQSHY_FEU, ['volcan-actif', 'ville-en-flammes']),
      mod(2, ['volcan-actif', 'ville-en-flammes'], 127, AQSHY_FEU),
    ],
  },
  {
    id: 'bete',
    type: 'domains',
    source: sourceReelle('bete'),
    label: 'Bête',
    windModifiers: [
      mod(-1, ['ville'], 139, GHUR_SAUVAGE, ['cite', 'middenheim']),
      mod(-2, ['cite'], 139, GHUR_SAUVAGE, ['middenheim']),
      mod(1, ['pleine-nature'], 139, GHUR_SAUVAGE, ['region-reculee', 'middenheim']),
      mod(2, ['region-reculee'], 139, GHUR_SAUVAGE, ['middenheim']),
      mod(2, ['middenheim'], 139, GHUR_MIDDENHEIM),
    ],
  },
];

describe('windModifiers — le champ accueille les HUIT Vents sans modification du schéma (#729)', () => {
  it('les 7 rubriques restantes parsent contre le schéma réel de domains.json', () => {
    const adressees = SEPT_VENTS.map((v) => ({
      ...v, windModifiers: v.windModifiers.map(({ desc: _transcrite, ...m }, i) => ({ ...m, descRef: entreeDe('domains', v.id, catalogueDuProcessus())?.windModifiers?.[i]?.descRef })),
    }));
    const r = parserSousCatalogue(schema, adressees, catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([]);
  });

  it('les 7 rubriques hors Hysh portent 7 ids de Domaine distincts', () => {
    expect(new Set(SEPT_VENTS.map((d) => d.id)).size).toBe(7);
  });

  it('les Vents DÉJÀ curés dans domains.json portent EXACTEMENT la rubrique transcrite ici', () => {
    const cures = SEPT_VENTS.filter((v) => entreeDe('domains', v.id, catalogueDuProcessus())?.windModifiers);
    expect(cures.map((v) => v.id)).toEqual(['metal', 'vie', 'cieux', 'ombres', 'mort', 'feu', 'bete']);
    for (const v of cures) {
      expect(entreeDe('domains', v.id, catalogueDuProcessus())?.windModifiers?.map(({ descRef: _adresse, ...m }) => m)).toEqual(v.windModifiers);
    }
  });

  const RUBRIQUES = ([
    ['Chamon — équateur', 67, CHAMON_EQUATEUR],
    ['Chamon — métaux', 67, CHAMON_METAUX],
    ['Ghyran — eau', 79, GHYRAN_EAU],
    ['Ghyran — saisons', 79, GHYRAN_SAISONS],
    ['Azyr — hauteur', 91, AZYR_HAUTEUR],
    ['Ulgu — météo', 103, ULGU_METEO],
    ['Shyish — mort', 115, SHYISH_MORT],
    ['Aqshy — feu', 127, AQSHY_FEU],
    ['Ghur — sauvage', 139, GHUR_SAUVAGE],
    ['Ghur — Middenheim', 139, GHUR_MIDDENHEIM],
  ] as [string, number, string][]).map(([nom, page, desc]) => ({ nom, book: BOOK, page, desc }));
  let verdicts: Map<string, string> | undefined;
  /** Le verdict d'`auditFolio` de chaque rubrique, joué DANS la porte du Source (`violationsDesLivres`, patron de
   *  `book-source-integrity.test.ts`). Mémoïsé : un seul passage pour toutes les rubriques. */
  const verdictDe = (nom: string) => (verdicts ??= new Map(violationsDesLivres(
    (_, deLivre, lecteur) => deLivre.map((r) => [r.nom, auditFolio(r, lecteur).verdict] as const),
    { cites: RUBRIQUES },
  ).map(({ violation }) => violation))).get(nom);

  for (const { nom, page } of RUBRIQUES) {
    it(`${nom} : desc verbatim retrouvée dans le span du folio ${page}`, () => {
      expect(verdictDe(nom)).toBe('folio-ok');
    });
  }
});
