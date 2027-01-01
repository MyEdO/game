/**
 * #2968 L13 — les extrémités d'une route (`a`, `b`), son sens unique (`from`) et le départ d'un billet (`depuis`)
 * désignent un lieu par `ref(portee)` : `{ id }` jugé au parse contre la collection `places` de la MÊME carte, que
 * `worldMapSchema` ouvre (`ouvrirPortees`) ; la suite d'un billet, des routes de la même carte par `refs(portee)`.
 * Fixtures : référence connue, inconnue, écrite en id nu, d'une portée ÉTRANGÈRE (un lieu d'un autre projet),
 * liste, et portée locale.
 */
import { describe, expect, it } from 'vitest';
import { routePerilSchema, worldMapSchema } from './worldmap';
import { DIALOGUES_DE_LA_SCENE } from './communs';
import { idsDeLaPortee } from '../grammaire/collection-cle';
import { mesureDuParse } from '../grammaire/ref';
import { IDS_PAR_ESPACE } from '../../_ids.generated';
import paquetDeTest from '../../../scenes/fixtures/paquet-de-test.json';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

type Route = Omit<(typeof paquetDeTest.worldMap.routes)[number], 'billets'> & { billets?: (typeof paquetDeTest.worldMap.routes)[number]['billets'] };
type Carte = Omit<typeof paquetDeTest.worldMap, 'routes'> & { routes: Route[] };

/** Rang de la route de la carte de test qui porte le billet. */
const BILLETTEE = 0;

const messages = (carte: unknown): string[] => {
  const r = parserSousCatalogue(worldMapSchema, carte, catalogueDuProcessus());
  expect(r.success, 'la carte a parsé alors qu’elle devait être REFUSÉE').toBe(false);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

/** Une route de `a` à `b` sans billet. */
const route = (id: string, a: string, b: string, modes: string[]): Route => ({ id, a: { id: a }, b: { id: b }, km: 10, modes, provenances: { km: { maison: 'fixture de test' } } });

/** La carte du paquet de test où s'ajoutent le lieu `lieu-de-boucle` et deux routes que le mode `diligence` parcourt
 *  aussi, `route-b-boucle` puis `route-boucle-a`, la route libre, qui ne porte aucun billet, retouchée par `retouche`
 *  sur une copie. */
const carte = (retouche: (copie: Carte) => void): Carte => {
  const copie: Carte = structuredClone(paquetDeTest.worldMap);
  copie.places.push({ id: 'lieu-de-boucle', label: 'Lieu de boucle', pos: { x: 50, y: 80 }, scene: { id: 'scene-de-test-b' } });
  copie.routes.push(route('route-b-boucle', 'lieu-b', 'lieu-de-boucle', ['diligence']), route('route-boucle-a', 'lieu-de-boucle', 'lieu-a', ['pied', 'diligence']));
  retouche(copie);
  return copie;
};

/** Rang de la route libre `route-boucle-a` dans la carte de test. */
const LIBRE = carte(() => {}).routes.findIndex((r) => r.id === 'route-boucle-a');

const billet = (c: Carte) => c.routes[BILLETTEE].billets!.diligence;

const LIEUX = 'lieux de la carte';
const PORTEURS = [
  {
    porteur: 'worldMap.routes[].a', chemin: `routes.${LIBRE}.a`, connue: 'lieu-de-boucle',
    avec: (v: unknown) => carte((c) => Object.assign(c.routes[LIBRE], { a: v })),
  },
  {
    porteur: 'worldMap.routes[].b', chemin: `routes.${LIBRE}.b`, connue: 'lieu-a',
    avec: (v: unknown) => carte((c) => Object.assign(c.routes[LIBRE], { b: v })),
  },
  {
    porteur: 'worldMap.routes[].from', chemin: `routes.${LIBRE}.from`, connue: 'lieu-de-boucle',
    avec: (v: unknown) => carte((c) => Object.assign(c.routes[LIBRE], { from: v })),
  },
  {
    porteur: 'worldMap.routes[].billets{}.depuis', chemin: `routes.${BILLETTEE}.billets.diligence.depuis`, connue: 'lieu-a',
    avec: (v: unknown) => carte((c) => Object.assign(billet(c), { depuis: v })),
  },
];

describe('#2968 L13 — routes et lieux de la carte désignés par `ref(portee)`', () => {
  it('les cartes livrées parsent', () => {
    for (const projet of [paquetDeTest]) expect(parserSousCatalogue(worldMapSchema, projet.worldMap, catalogueDuProcessus()).success).toBe(true);
  });

  it('chaque référence est un slot `local:places` / `local:routes` au parse de mesure, à son path', () => {
    const complete = carte((c) => {
      Object.assign(c.routes[LIBRE], { from: { id: 'lieu-de-boucle' } });
      Object.assign(billet(c), { suite: ['route-b-boucle', 'route-boucle-a'] });
    });
    expect(parserSousCatalogue(worldMapSchema, complete, catalogueDuProcessus()).success).toBe(true);
    const reperes = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(worldMapSchema, complete)).reperes;
    const paths = (type: string) => reperes.filter((r) => r.type === type).map((r) => r.path.join('.')).sort();
    expect(paths('local:places'), 'les extrémités de chaque route, le départ du billet et le sens de la route libre').toEqual([
      ...complete.routes.flatMap((_, i) => [`routes.${i}.a.id`, `routes.${i}.b.id`]),
      `routes.${BILLETTEE}.billets.diligence.depuis.id`, `routes.${LIBRE}.from.id`,
    ].sort());
    expect(paths('local:routes')).toEqual([`routes.${BILLETTEE}.billets.diligence.suite.0`, `routes.${BILLETTEE}.billets.diligence.suite.1`]);
  });

  it.each(PORTEURS)('$porteur : une référence connue parse', ({ avec, connue }) => {
    expect(parserSousCatalogue(worldMapSchema, avec({ id: connue }), catalogueDuProcessus()).success).toBe(true);
  });

  it.each(PORTEURS)('$porteur : une référence inconnue est refusée à son path, sa collection et son id nommés', ({ avec, chemin }) => {
    expect(messages(avec({ id: 'lieu-inexistant' }))).toContain(
      `${chemin}.id « lieu-inexistant » est absent du catalogue des ${LIEUX} (collection « places » du document).`,
    );
  });

  it.each(PORTEURS)('$porteur : une référence écrite en id nu est refusée', ({ avec, connue }) => {
    expect(parserSousCatalogue(worldMapSchema, avec(connue), catalogueDuProcessus()).success).toBe(false);
  });

  it.each(PORTEURS)('$porteur : le lieu d’un AUTRE projet est refusé', ({ avec }) => {
    expect(messages(avec({ id: 'lieu-d-un-autre-projet' })).join(' ')).toContain(`« lieu-d-un-autre-projet » est absent du catalogue des ${LIEUX}`);
  });

  describe('worldMap.routes[].billets{}.suite : liste de routes (`refs(portee)`)', () => {
    const avecSuite = (suite: unknown) => carte((c) => Object.assign(billet(c), { suite }));

    it('une suite de routes connues parse', () => {
      expect(parserSousCatalogue(worldMapSchema, avecSuite(['route-b-boucle', 'route-boucle-a']), catalogueDuProcessus()).success).toBe(true);
    });

    it('une route inconnue ou d’un autre projet est refusée à son rang, seule faute', () => {
      expect(messages(avecSuite(['route-b-boucle', 'route-d-un-autre-projet']))).toEqual([
        `routes.${BILLETTEE}.billets.diligence.suite.1 « route-d-un-autre-projet » est absent du catalogue des routes de la carte (collection « routes » du document).`,
      ]);
    });

    it('une route écrite en `{ id }` est refusée', () => {
      expect(parserSousCatalogue(worldMapSchema, avecSuite([{ id: 'route-b-boucle' }]), catalogueDuProcessus()).success).toBe(false);
    });
  });

  it('la portée est LOCALE : un lieu ajouté à la carte est désignable, un lieu retiré ne l’est plus', () => {
    const ajoute = carte((c) => {
      c.places.push({ ...structuredClone(c.places[0]), id: 'lieu-neuf', label: 'Lieu neuf' });
      Object.assign(c.routes[LIBRE], { b: { id: 'lieu-neuf' } });
    });
    expect(parserSousCatalogue(worldMapSchema, ajoute, catalogueDuProcessus()).success).toBe(true);
    const sansLieuA = carte((c) => {
      c.places = c.places.filter((p) => p.id !== 'lieu-a');
    });
    expect(messages(sansLieuA)).toContain(`routes.${LIBRE}.b.id « lieu-a » est absent du catalogue des ${LIEUX} (collection « places » du document).`);
  });

  it('un id local n’entre dans aucun espace de l’INDEX DES IDS', () => {
    expect(Object.keys(IDS_PAR_ESPACE).filter((c) => /worldMap|places|routes/.test(c))).toEqual([]);
  });
});

describe('`routePerilSchema` — un péril de route n’a pas de scène : il en ouvre les portées VIDES (`ouvrirPortees`, source `\'vide\'`)', () => {
  const avecPeril = (effet: unknown) => carte((c) => Object.assign(c.routes[LIBRE], { perils: [{ label: 'Péripétie', chance: 10, effects: [effet] }] }));
  const ouvrir = { type: 'startDialogue', dialogue: { id: 'dlg' } };
  const differe = (effet: unknown) => ({ type: 'delayedEffect', afterMinutes: 5, flow: { kind: 'effet', effet } });
  const journal = { type: 'journal', desc: 'Un colporteur partage la route.' };

  it('un `startDialogue` est absent du catalogue, au premier niveau du péril comme sous un `delayedEffect`', () => {
    expect(messages(avecPeril(ouvrir))).toEqual([`routes.${LIBRE}.perils.0.effects.0.dialogue.id « dlg » est absent du catalogue des dialogues de la scène (collection « dialogues » du document).`]);
    expect(messages(avecPeril(differe(ouvrir)))).toEqual([`routes.${LIBRE}.perils.0.effects.0.flow.effet.dialogue.id « dlg » est absent du catalogue des dialogues de la scène (collection « dialogues » du document).`]);
  });

  it('un `startCombat` est absent du catalogue des rencontres : un péril n’a aucune rencontre de scène (#3606 M4a)', () => {
    expect(messages(avecPeril({ type: 'startCombat', encounter: { id: 'enc-brigands' } }))).toEqual([`routes.${LIBRE}.perils.0.effects.0.encounter.id « enc-brigands » est absent du catalogue des rencontres de la scène (collection « encounters » du document).`]);
  });

  it('un effet sans référence locale parse, au premier niveau comme sous un `delayedEffect`', () => {
    expect(parserSousCatalogue(worldMapSchema, avecPeril(journal), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(worldMapSchema, avecPeril(differe(journal)), catalogueDuProcessus()).success).toBe(true);
  });

  it('l’offre d’une référence locale dans un péril est vide, par la lecture du parse (`idsDeLaPortee`)', () => {
    const peril = { label: 'Péripétie', chance: 10, effects: [ouvrir] };
    expect(idsDeLaPortee(routePerilSchema, peril, DIALOGUES_DE_LA_SCENE)).toEqual([]);
  });
});

describe('`MapPlace.rapporte` — ce que rapporte un lieu n’a pas de scène : il en ouvre les portées VIDES (MyEdO/game#7431)', () => {
  const quiRapporte = (effet: unknown) => carte((c) => Object.assign(c.places[0], { rapporte: { kind: 'effet', effet } }));

  it('un Flow sans référence locale parse', () => {
    expect(parserSousCatalogue(worldMapSchema, quiRapporte({ type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: 240 } }] }), catalogueDuProcessus()).success).toBe(true);
  });

  it('une entité de la scène et les participants d’aucun Test sont refusés', () => {
    expect(messages(quiRapporte({ type: 'startDialogue', dialogue: { id: 'dlg' } }))).toEqual(['places.0.rapporte.effet.dialogue.id « dlg » est absent du catalogue des dialogues de la scène (collection « dialogues » du document).']);
    expect(messages(quiRapporte({ type: 'ops', on: 'participants', ops: [{ op: 'wounds', amount: 1 }] })).map((m) => m.split(' ')[0])).toEqual(['places.0.rapporte.effet.on']);
  });
});

describe('`offresDEtablissementSchema` — l’offre d’un établissement n’a pas de scène : elle en ouvre les portées VIDES (#5476)', () => {
  const avecOffre = (effet: unknown) => carte((c) => Object.assign(c.places[0], { services: [{ id: 'auberge', kind: { id: 'auberge' }, offres: [{ id: 'parler', label: 'Parler', flow: { kind: 'effet', effet } }] }] }));

  it('une offre qui cite une entité de scène est refusée à la validation', () => {
    expect(messages(avecOffre({ type: 'ouvrirLeMarchand', entityId: { id: 'pnj' } }))).toContain('places.0.services.0.offres.0.flow.effet.entityId.id « pnj » est absent du catalogue des marchands de la scène (collection « entities » du document).');
  });

  it('une offre qui ouvre l’écran de son établissement parse', () => {
    expect(parserSousCatalogue(worldMapSchema, avecOffre({ type: 'ouvrirLEtablissement', ecran: 'repos' }), catalogueDuProcessus()).success).toBe(true);
  });
});

describe('le nombre d’Étapes d’une route est une valeur de scénario tracée (EDOC 050 l.5)', () => {
  const avecEtapes = (provenances: Record<string, { maison: string }>) => carte((c) => Object.assign(c.routes[LIBRE], { etapes: 3, provenances }));

  it('posé sans provenance, il est refusé', () => {
    expect(messages(avecEtapes({ km: { maison: 'fixture de test' } }))).toContain(`routes.${LIBRE}.provenances.etapes provenance manquante : cite le livre et la page, ou dis la raison maison du nombre d’Étapes.`);
  });

  it('posé avec sa provenance, il parse', () => {
    expect(parserSousCatalogue(worldMapSchema, avecEtapes({ km: { maison: 'fixture de test' }, etapes: { maison: 'fixture de test' } }), catalogueDuProcessus()).success).toBe(true);
  });
});

describe('le courant d’une route fluviale (`aval`, `courantNegligeable`, `sansCourant`) : LDB 51 l.197, CRB 076 l.175', () => {
  const surLaLibre = (champs: object, provenances: object = { courant: { maison: 'fixture de test' } }) =>
    carte((c) => Object.assign(c.routes[LIBRE], champs, { provenances: { ...c.routes[LIBRE].provenances, ...provenances } }));
  const fleuve = (champs: object, provenances?: object) => surLaLibre({ voie: { id: 'fluvial' }, ...champs }, provenances);
  const [bout, ailleurs] = [{ id: 'lieu-a' }, { id: 'lieu-b' }];

  it('dit le bout où l’eau descend, ou qu’elle est sans courant', () => {
    for (const juste of [fleuve({ aval: bout }), fleuve({ aval: bout, courantNegligeable: true }), fleuve({ sansCourant: true })])
      expect(parserSousCatalogue(worldMapSchema, juste, catalogueDuProcessus()).error?.issues ?? []).toEqual([]);
  });
  it.each([
    ['sans l’un ni l’autre', fleuve({}, {}), ['aval']],
    ['avec les deux', fleuve({ aval: bout, sansCourant: true }), ['aval']],
    ['au courant négligeable, sans aval', fleuve({ sansCourant: true, courantNegligeable: true }), ['courantNegligeable']],
    ['dont l’aval n’est pas un bout', fleuve({ aval: ailleurs }), ['aval']],
    ['sans la provenance de son sens', fleuve({ aval: bout }, {}), ['provenances.courant']],
    ['de terre, avec un aval', surLaLibre({ aval: bout }), ['aval']],
    ['de terre, sans courant', surLaLibre({ sansCourant: true }), ['aval']],
  ])('refuse une route %s', (_nom, fausse, champs) => {
    expect(messages(fausse).map((m) => m.split(' ')[0])).toEqual(champs.map((c) => `routes.${LIBRE}.${c}`));
  });
});
