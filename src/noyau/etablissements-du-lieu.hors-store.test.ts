/**
 * L'IDENTITÉ DE L'ÉTABLISSEMENT (#4277 B1) : un lieu porte plusieurs établissements d'un même type, chacun désigné par
 * son `id` (`PlaceService.id`). Chaque geste du lieu porte l'id de l'établissement : le repos ouvert est celui de
 * l'auberge désignée, son nom et ses couchages ; l'échoppe ouverte tient son propre stock (`placeServiceMerchantId`).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { couchagesDuType, resolvePortRef, type CouchageDAuberge, type WorldMap } from './worldMap';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { accueilDeLArrivee, lieuEnVue } from './lieuEnVue';
import { recitEnVue } from './recitEnVue';
import { draineCascade } from './cascade.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { DESIGNATIONS } from './designations';
import { refusDuRepos } from './ouvertureDuRepos';
import { refusDesRumeurs } from './innFlow';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

const LITS_MITEUX = [{ id: 'commune', source: { book: 'livre-de-base', page: 302 } }] as const satisfies CouchageDAuberge[];

const worldMap: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: lieuDeTest('bourg'), label: 'Ubersreik', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 3,
    services: [
      { id: etablissementDeTest('auberge-du-port'), kind: { id: 'auberge' }, label: 'Auberge du Port' },
      { id: etablissementDeTest('lits-miteux'), kind: { id: 'auberge' }, label: 'Les lits miteux', rest: { couchages: [...LITS_MITEUX] } },
      { id: etablissementDeTest('forge-nord'), kind: { id: 'forgeron' }, label: 'Forge du Nord' },
      { id: etablissementDeTest('forge-sud'), kind: { id: 'forgeron' }, label: 'Forge du Sud' },
    ],
  }],
};

let banc: Banc;
const g = () => banc.getState();
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = () => g().refus?.raison;

/** Le groupe se tient au lieu de la carte `carte`, son écran ouvert. */
function monter(carte: WorldMap = worldMap): void {
  resetSceneRegistry();
  banc = ouvrirLeBanc();
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  g().chargerLeProjet({ scenes: [place], entryId: 'place', worldMap: carte, projet: null });
  g().ouvrirLeLieu();
}


describe('deux établissements d’un même type dans un lieu', () => {
  beforeEach(() => monter());

  it('l’écran du lieu les projette chacun, ses gestes portant SON id', () => {
    expect(lieuEnVue(g())?.services.map((s) => [s.id, s.nom, s.gestes.map((x) => [x.geste.verbe, ...x.geste.args])])).toEqual([
      ['auberge-du-port', 'Auberge du Port', [['prendreLOffre', 'auberge-du-port', 'dormir'], ['prendreLOffre', 'auberge-du-port', 'informations']]],
      ['lits-miteux', 'Les lits miteux', [['prendreLOffre', 'lits-miteux', 'dormir'], ['prendreLOffre', 'lits-miteux', 'informations']]],
      ['forge-nord', 'Forge du Nord', [['prendreLOffre', 'forge-nord', 'entrer']]],
      ['forge-sud', 'Forge du Sud', [['prendreLOffre', 'forge-sud', 'entrer']]],
    ]);
  });

  const VERBES_DU_LIEU = [
    ['ouvrirLaBoutique', 'IdDEchoppeDuLieu', ['forge-nord', 'forge-sud'], () => g().merchant !== null],
    ['ouvrirLeRepos', 'IdDHebergementDuLieu', ['auberge-du-port', 'lits-miteux'], () => g().pendingRest !== null],
  ] as const;

  it.each(VERBES_DU_LIEU)('`%s` énumère (`%s`) les seuls établissements de son genre', (_verbe, cle, attendus) => {
    expect(DESIGNATIONS[cle].lire(g())).toEqual(attendus);
  });

  it.each(VERBES_DU_LIEU.flatMap(([verbe, cle, , joue]) => worldMap.places[0].services!.map((svc) => [verbe, svc.id, cle, joue] as const)))(
    '`%s` « %s » se joue si et seulement si l’hôte l’énumère (`%s`)',
    (verbe, id, cle, joue) => {
      const enumere = DESIGNATIONS[cle].lire(g()).includes(id);
      g()[verbe](id);
      expect(joue()).toBe(enumere);
    },
  );

  it.each([
    ['auberge-du-port', 'Auberge du Port', couchagesDuType('auberge')],
    ['lits-miteux', 'Les lits miteux', LITS_MITEUX],
  ])('l’auberge « %s » s’ouvre par son id : le repos porte SON nom et SES couchages', (id, nom, couchages) => {
    g().ouvrirLeRepos(id);
    expect([g().pendingRest?.lieu, g().pendingRest?.places, g().pendingRest?.couchages]).toEqual([{ nom }, { auberge: true }, couchages]);
  });

  it('un id qui n’est pas un hébergement du lieu : le repos et les rumeurs sont refusés, et le refus est dit', () => {
    g().ouvrirLeRepos('forge-nord');
    expect([dernier(), g().pendingRest]).toEqual([{ motif: 'etablissementInconnu', id: 'forge-nord' }, null]);
    expect([refusDuRepos(g(), 'forge-nord'), refusDesRumeurs(g(), 'forge-nord')])
      .toEqual([{ motif: 'etablissementInconnu', id: 'forge-nord' }, { motif: 'etablissementInconnu', id: 'forge-nord' }]);
    g().prendreLOffre('forge-sud', 'informations');
    expect([dernier(), g().pendingCascade]).toEqual([{ motif: 'offreAbsente', action: 'Recueillir des informations' }, null]);
  });

  it('les rumeurs se recueillent à l’auberge désignée, par son offre', () => {
    g().prendreLOffre('lits-miteux', 'informations');
    expect(g().pendingCascade).not.toBeNull();
  });

  it('deux échoppes du même type tiennent deux stocks distincts, chacun à la clé de son établissement', () => {
    g().ouvrirLaBoutique('forge-nord');
    expect(g().merchant?.entityId).toBe('lieu:bourg:forge-nord');
    banc.setState({ merchant: null });
    g().ouvrirLaBoutique('forge-sud');
    expect(g().merchant?.entityId).toBe('lieu:bourg:forge-sud');
    expect(Object.keys(g().merchantStocks).filter((k) => k.startsWith('lieu:bourg:')).sort()).toEqual(['lieu:bourg:forge-nord', 'lieu:bourg:forge-sud']);
  });
});

describe('une auberge sans lit', () => {
  const [lieu] = worldMap.places;
  const REPAS = { id: 'repas', source: { book: 'livre-de-base', page: 302 } } as const satisfies CouchageDAuberge;

  it.each([['sans couchage', []], ['qui ne vend que des repas', [REPAS]]])('%s : la nuit est refusée, et le refus est dit', (_cas, couchages) => {
    monter({ ...worldMap, places: [{ ...lieu, services: [{ id: etablissementDeTest('bouge'), kind: { id: 'auberge' }, rest: { couchages: [...couchages] } }] }] });
    expect(lieuEnVue(g())!.services[0].gestes.map((x) => [x.id, x.refus])).toEqual([['dormir', { motif: 'sansRepos' }], ['informations', null]]);
    g().ouvrirLeRepos('bouge');
    expect([dernier(), g().pendingRest]).toEqual([{ motif: 'sansRepos' }, null]);
  });
});

describe('une auberge sans nom d’auteur', () => {
  const [lieu] = worldMap.places;
  beforeEach(() => monter({ ...worldMap, places: [{ ...lieu, services: [{ id: etablissementDeTest('chambres'), kind: { id: 'auberge' } }] }] }));

  it('la nuit se passe au lieu, nommé par son libellé', () => {
    g().ouvrirLeRepos('chambres');
    expect(g().pendingRest?.lieu).toEqual({ nom: 'Ubersreik' });
  });
});

describe('le lieu d’un port du catalogue naval', () => {
  const PORT = idDeFixture('navalPort', 'port-de-fixture');
  const DIRIGEANT = 'Le gouverneur de fixture';
  poserLeDataset('navalPorts', (livre) => [...livre, {
    id: PORT, type: 'naval-ports', label: 'Port de fixture', region: 'Fixture', taille: 1, richesse: 1, dirigeant: DIRIGEANT,
    source: { book: 'livre-de-base', page: 1 },
  }]);

  /** Le groupe part du bourg et arrive au lieu-port, qui porte `champs` : la prose du récit d'arrivée,
   *  puis celle de l'écran du lieu. */
  function arriverAuPort(champs: Partial<Pick<WorldMap['places'][number], 'prose' | 'site'>> = {}): { arrivee: string | null; lieu: string | null } {
    resetSceneRegistry();
    banc = ouvrirLeBanc();
    const depart = emptyScene('depart', 6, 6);
    depart.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    const quai = emptyScene('quai', 6, 6);
    quai.entities.push({ id: 'hs-quai', kind: 'heroStart', pos: { x: 0, y: 0 } });
    const carte: WorldMap = {
      id: 'carte', label: 'Carte',
      places: [
        { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'depart' } },
        { id: lieuDeTest('quai'), label: 'Quai', pos: { x: 10, y: 0 }, scene: { id: 'quai' }, port: resolvePortRef({ navalPort: { id: PORT } }), ...champs },
      ],
      routes: [{ id: 'route', a: { id: lieuDeTest('bourg') }, b: { id: lieuDeTest('quai') }, km: 12, modes: ['pied'], perilDie: 0 }],
    };
    g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
    g().chargerLeProjet({ scenes: [depart, quai], entryId: 'depart', worldMap: carte, projet: null });
    g().partirEnVoyage('route', 'pied');
    draineCascade(g);
    const recit = recitEnVue(g());
    expect(recit?.issue).toBe('arrivee');
    const arrivee = accueilDeLArrivee(g(), recit!)!.prose;
    g().fenetreFermer('recitDeVoyage');
    g().ouvrirLeLieu();
    return { arrivee, lieu: lieuEnVue(g())!.prose };
  }

  it('sans prose propre, le lieu montre le dirigeant de son port, à l’arrivée et sur son écran', () => {
    expect(arriverAuPort()).toEqual({ arrivee: DIRIGEANT, lieu: DIRIGEANT });
  });

  it('un lieu à site s’accueille comme un autre (MyEdO/game#5274)', () => {
    expect(arriverAuPort({ site: { table: { id: 'cite-temple' } } }).arrivee).toBe(DIRIGEANT);
  });

  it('un lieu qui porte sa prose garde la sienne', () => {
    expect(arriverAuPort({ prose: 'Les docks sentent le goudron.' })).toEqual({ arrivee: 'Les docks sentent le goudron.', lieu: 'Les docks sentent le goudron.' });
  });
});
