import { auxDes, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { t } from '../i18n';
import { describe, expect, it, onTestFinished } from 'vitest';
import { campaignStart } from '../engine/clock';
import { blesseDeTest, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { syncDerivedConditions } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { contractDiseaseOnce } from '../engine/disease';
import { libelleDeLActe } from '../engine/healing';
import { deFixe } from '../engine/dice.testkit';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { avecLesProfils } from '../engine/profilsDeVoyageDeTest.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import type { Possession } from '../engine/possession';
import type { Jeu } from './etat';
import { emptyNarratif } from './monde/campaignNarratif';
import { documentDeProjet, parseProject } from './documentDeProjet';
import { type WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { gesteDuReglage, reglageDuChoix } from './reglages';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

const depart = emptyScene('depart-camp', 10, 10);
const arrivee = emptyScene('arrivee-camp', 10, 10);
const carte: WorldMap = {
  id: 'camp', label: 'Campement',
  params: { perilDie: 0 },
  places: [
    { id: lieuDeTest('depart'), label: 'Départ', pos: { x: 0, y: 0 }, scene: { id: depart.id } },
    { id: lieuDeTest('arrivee'), label: 'Arrivée', pos: { x: 5, y: 5 }, scene: { id: arrivee.id } },
  ],
  routes: [{ id: 'route-du-camp', a: { id: lieuDeTest('depart') }, b: { id: lieuDeTest('arrivee') }, km: 5, modes: ['pied'] }],
};

function preparerVoyage(options: {
  fatigue: boolean; blessures: boolean; competence: 'survie-en-exterieur' | 'guerison'; secondCamp?: boolean; malaise?: boolean; plaies?: boolean; egratigne?: boolean; campeurIA?: boolean; offert?: boolean; betes?: Possession[];
}) {
  const fond = livreDe(avecLesProfils(catalogueDuBanc()));
  const livre = options.offert ? { ...fond, 'activities.json': fond['activities.json']!.map((a) => (a.id === 'monter-camp' ? { ...a, camp: { drOffert: 1, soinPar: { id: 'guerison' } } } : a)) } : fond;
  const catalogue = composer(livre, { coeur: options.plaies ? '5e' : '4e', regles: { 'voyage-etapes': true } });
  const banc = ouvrirLeBanc({ catalogue, etat: { gameTime: campaignStart(catalogue) } });
  const { getState: get } = banc;
  const campeur = combattantDeTest({
    id: 'campeur', label: 'Campeur', camp: 'groupe', aiControlled: options.campeurIA,
    skills: [{ id: options.competence, characteristic: 'intelligence', advances: 20 }],
  });
  const marcheur = combattantDeTest({
    id: 'marcheur', label: 'Marcheur', camp: 'groupe', characteristics: { intelligence: 40 },
    skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 10 }],
  });
  if (options.egratigne) poserLesBlessures(marcheur, { ...marcheur.wounds, current: marcheur.wounds.max - 1 });
  if (options.fatigue) poserLEtat(marcheur, 'extenue', 1, catalogueDuProcessus());
  if (options.malaise) {
    contractDiseaseOnce(marcheur, 'courante-de-test', auxDes(deFixe(5), catalogue), { incubation: 'instant' }, catalogue);
    syncDerivedConditions(marcheur, catalogue);
  }
  const profilDuBlesse = { id: 'blesse', label: 'Blessé', camp: 'groupe' } as const;
  const blesse = options.blessures ? blesseDeTest(3, profilDuBlesse) : combattantDeTest(profilDuBlesse);
  if (options.plaies) {
    marcheur.plaieOuverte = true;
    blesse.plaieOuverte = true;
  }
  get().fixerLeGroupe([campeur, marcheur, blesse]);
  const identite = { type: 'projet', id: 'voyage-camp', label: 'Voyage et camp', versionContenu: 1, maison: 'Banc de voyage.' } as const;
  const projet = parseProject(documentDeProjet(identite, [depart, arrivee], { worldMap: carte, narratif: emptyNarratif() }));
  get().chargerLeProjet({ scenes: projet.scenes, entryId: depart.id, worldMap: projet.worldMap, projet });
  if (options.betes) banc.setState({ possessions: options.betes });
  get().affecterAuRoleDeMarche(campeur.id, { activityId: 'monter-camp' });
  get().affecterAuRoleDeMarche(marcheur.id, { activityId: options.secondCamp ? 'monter-camp' : 'recuperer' });
  get().affecterAuRoleDeMarche(blesse.id, { activityId: 'recuperer' });
  return get;
}

function optionDeCamp(etat: Jeu) {
  const cascade = etat.pendingCascade;
  const etape = cascade?.participants[cascade.cursor];
  return etape?.kind === 'etapePosteCamp' ? reglageDuChoix(gesteDuReglage('cascade', 'choix'))(etape) : undefined;
}

describe('Monter un camp sur la route (EDOC 053 l.54, LDB 09 l.260)', () => {
  it('grise, par sa raison, le soin de celui que la seule magie soigne ; l’Exténué se retire toujours (VDM 83 l.189, EDOC 053 l.50)', () => {
    const get = preparerVoyage({ fatigue: true, blessures: true, competence: 'guerison' });
    get().fixerLeGroupe(get().party.map((h) => ({ ...h, traits: [{ id: 'familier-cree' }] })));
    setDesFixes(true);
    onTestFinished(resetDesFixes);
    get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'jourParJour' });
    expect(avanceEtapeCascade(get, () => 42)).toBe('etape-meteo');
    expect(avanceEtapeCascade(get, (_step, row) => row?.id === 'campeur' ? 3 : undefined)).toBe('etapePosteEnBande');
    expect(optionDeCamp(get())).toMatchObject({ valeurs: [{ libelle: 'Retirer un Exténué à Marcheur' }, { refus: { motif: 'soinMagiqueSeul' } }, { libelle: 'Renoncer aux DR restants' }] });
  });

  // LDB 09 l.519 ; VDM 83 l.189 ; #7465
  it('propose les bêtes blessées des voyageurs : le cheval se soigne, le familier créé dit sa raison, la bête intacte ne s’offre pas', () => {
    const bete = (uid: string, id: string, plus: Partial<Possession>): Possession =>
      ({ uid, nature: 'bete', ownerId: 'marcheur', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id }, ...plus }) as Possession;
    const get = preparerVoyage({ fatigue: false, blessures: false, competence: 'guerison', betes: [
      bete('roncin', 'cheval-de-monte', { label: 'Roncin', blessures: 5 }), bete('gris', 'cheval-de-monte', { label: 'Gris' }), bete('cree', 'familier-de-combat', { label: 'Braise', blessures: 5 }),
    ] });
    setDesFixes(true);
    onTestFinished(resetDesFixes);
    get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'jourParJour' });
    expect(avanceEtapeCascade(get, () => 42)).toBe('etape-meteo');
    expect(avanceEtapeCascade(get, (_step, row) => row?.id === 'campeur' ? 3 : undefined)).toBe('etapePosteEnBande');
    const valeurs = optionDeCamp(get())!.valeurs!;
    expect(valeurs.map((v) => v.libelle)).toEqual([expect.stringContaining('à Roncin'), expect.stringContaining('à Braise'), 'Renoncer aux DR restants']);
    expect(valeurs.map((v) => (v.refus as { motif?: string } | undefined)?.motif)).toEqual([undefined, 'soinMagiqueSeul', undefined]);
    const pb = (uid: string) => (get().possessions.find((p) => p.uid === uid) as { blessures?: number }).blessures;
    const avant = pb('roncin')!;
    expect(avanceEtapeCascade(get, undefined, () => 'guerison:roncin')).toBe('etapePosteCamp');
    expect(pb('roncin')).toBeGreaterThan(avant);
  });

  // EDOC 053 l.54, CRB 038 l.31
  it('le soin de camp panse la plaie du blessé tandis que le retrait d’Exténué laisse celle du marcheur ouverte', () => {
    const get = preparerVoyage({ fatigue: true, blessures: true, competence: 'guerison', plaies: true });
    setDesFixes(true);
    onTestFinished(resetDesFixes);
    get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'jourParJour' });
    expect(avanceEtapeCascade(get, () => 42)).toBe('etape-meteo');
    expect(avanceEtapeCascade(get, (_step, row) => row?.id === 'campeur' ? 3 : undefined)).toBe('etapePosteEnBande');
    expect(get().party[2].plaieOuverte).toBe(true);
    expect(avanceEtapeCascade(get, undefined, () => 'extenue:marcheur')).toBe('etapePosteCamp');
    expect(get().party[1].plaieOuverte).toBe(true);
    expect(avanceEtapeCascade(get, undefined, () => 'guerison:blesse')).toBe('etapePosteCamp');
    expect(get().party[2].wounds.current).toBeGreaterThan(3);
    expect(get().party[2].plaieOuverte).toBeFalsy();
    expect(get().party[1].plaieOuverte).toBe(true);
  });

  it.each(['survie-en-exterieur', 'guerison'] as const)(
    'répartit 3 DR d’un test %s entre une fatigue retirable et un blessé, avec un Exténué de Malaise',
    (competence) => {
      const get = preparerVoyage({ fatigue: true, blessures: true, competence, malaise: true });
      setDesFixes(true);
      onTestFinished(resetDesFixes);
      const pbs = () => get().party.find((h) => h.id === 'blesse')!.wounds.current;
      const etats = () => stacks(get().party.find((h) => h.id === 'marcheur')!, 'extenue');
      get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'jourParJour' });
      avanceJusquAuGenre(get, 'etape-meteo'); // le Malaise expose d'abord le groupe aux heures de route
      expect(avanceEtapeCascade(get, () => 42)).toBe('etape-meteo');
      expect(avanceEtapeCascade(get, (_step, row) => row?.id === 'campeur' ? 24 : undefined)).toBe('etapePosteEnBande');

      const avant = get().pendingCascade;
      expect(avant?.purpose).toBe('travelDay');
      expect(avant?.participants.find((s) => s.kind === 'etapePosteEnBande')?.participants?.find((r) => r.id === 'campeur')?.result)
        .toMatchObject({ success: true, sl: 3 });
      expect([etats(), pbs()]).toEqual([2, 3]);
      expect(optionDeCamp(get())).toMatchObject({
        valeurs: [{ libelle: 'Retirer un Exténué à Marcheur' }, { libelle: 'Rendre 4 PB à Blessé' }, { libelle: 'Renoncer aux DR restants' }],
      });

      const avantLeSoin = get().journal.length;
      expect(avanceEtapeCascade(get, undefined, () => 'extenue:marcheur')).toBe('etapePosteCamp');
      expect([etats(), pbs()]).toEqual([1, 3]);
      expect(get().journal.slice(avantLeSoin).filter((e) => e.sorte === 'fait'), 'le soin du camp : exactement son fait, à la source du camp (EDOC 053 l.50)')
        .toMatchObject([{ sorte: 'fait', fait: { genre: 'etat', cible: 'marcheur', id: 'extenue', valeur: -1 }, source: { libelle: t('step.campement') } }]);
      expect(optionDeCamp(get())).toMatchObject({
        valeurs: [{ libelle: 'Rendre 4 PB à Blessé' }, { libelle: 'Renoncer aux DR restants' }],
      });
      expect(avanceEtapeCascade(get, undefined, () => 'guerison:blesse')).toBe('etapePosteCamp');
      expect(pbs()).toBe(7);
      expect(optionDeCamp(get())).toMatchObject({
        valeurs: [{ libelle: 'Rendre 1 PB à Blessé' }, { libelle: 'Renoncer aux DR restants' }],
      });
      expect(avanceEtapeCascade(get, undefined, () => 'guerison:blesse')).toBe('etapePosteCamp');
      draineCascade(get);
      expect([etats(), pbs(), positionDuGroupe(get())?.lieu]).toEqual([1, 8, 'arrivee']);
    },
  );

  it('sous ordres, attend la décision même quand il faut renoncer faute de cible', () => {
    const get = preparerVoyage({ fatigue: false, blessures: false, competence: 'guerison' });
    get().ensemencerLeTirage(1);
    get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'commande' });
    const etape = () => {
      const cascade = get().pendingCascade;
      return cascade?.participants[cascade.cursor];
    };
    expect(etape()).toMatchObject({ kind: 'etapePosteCamp', actorId: 'campeur' });
    expect(etape()?.defaultChoice).toBeUndefined();
    expect(optionDeCamp(get())).toMatchObject({ valeurs: [{ libelle: 'Renoncer aux DR restants' }] });
    get().jetValider('cascade');
    expect(etape()?.kind).toBe('etapePosteCamp');
    expect(positionDuGroupe(get())).toBeNull();
    avanceEtapeCascade(get, undefined, () => 'renoncer');
    draineCascade(get);
    expect(positionDuGroupe(get())?.lieu).toBe('arrivee');
  });

  it.each([
    ['un Exténué à retirer, avant un blessé', { fatigue: true, blessures: true }, { genre: 'etat', cible: 'marcheur', id: 'extenue', valeur: -1 }],
    ['le plus blessé, sans Exténué', { fatigue: false, blessures: true, egratigne: true }, { genre: 'blessures', cible: 'blesse' }],
  ] as const)('le campeur qu’aucun humain ne tient dépense d’office son premier DR sans le gaspiller : %s (MyEdO/game#7138)', (_, etat, premier) => {
    const get = preparerVoyage({ ...etat, competence: 'guerison', campeurIA: true });
    get().ensemencerLeTirage(1);
    const avant = get().journal.length;
    get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'commande' });
    const cascade = get().pendingCascade;
    expect(cascade?.participants[cascade.cursor]?.kind, 'aucun choix de camp parqué').not.toBe('etapePosteCamp');
    const soins = get().journal.slice(avant).flatMap((e) => (e.sorte === 'fait' && (e.fait.genre === 'blessures' || (e.fait.genre === 'etat' && e.fait.id === 'extenue')) ? [e.fait] : []));
    expect(soins[0], 'le premier DR du camp').toMatchObject(premier);
  });

  describe('un camp qui offre 1 DR : un Exténué retiré, un de plus par DR, ou tout le jet de Guérison ; Lustria 83 l.88 ; LSS 36 l.27 ; LDB 09 l.260', () => {
    const valeurs = (get: ReturnType<typeof preparerVoyage>) => (optionDeCamp(get()) as { valeurs: { libelle: string }[] } | undefined)?.valeurs.map((v) => v.libelle);
    const camper = (competence: 'survie-en-exterieur' | 'guerison', d100: number, saigne = false) => {
      const get = preparerVoyage({ fatigue: !saigne, blessures: true, competence, offert: true });
      setDesFixes(true);
      onTestFinished(resetDesFixes);
      get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'jourParJour' });
      avanceEtapeCascade(get, () => 42);
      if (saigne) get().fixerLeGroupe(get().party.map((h) => {
        const c = structuredClone(h);
        if (c.id === 'marcheur') poserLEtat(c, 'hemorragique', 2, get().catalogue, { auteur: null });
        return c;
      }));
      avanceEtapeCascade(get, (_step, row) => (row?.id === 'campeur' ? d100 : undefined));
      return get;
    };
    const blesse = (get: ReturnType<typeof preparerVoyage>) => get().party.find((h) => h.id === 'blesse')!;

    it('sous la Guérison, le soin rend le Bonus d’Intelligence et le DR, une fois, et ferme le camp', () => {
      const get = camper('guerison', 24);
      expect(valeurs(get)).toEqual(['Retirer un Exténué à Marcheur', 'Rendre 6 PB à Blessé', 'Renoncer aux DR restants']);
      avanceEtapeCascade(get, undefined, () => 'guerison:blesse');
      expect([blesse(get).wounds.current, blesse(get).soinRencontreUtilise]).toEqual([9, true]);
      expect(optionDeCamp(get()), 'le camp dépensé d’un coup').toBeUndefined();
    });

    it('sous la Guérison, un État qui se soigne perd un pion et un de plus par DR, et ferme le camp ; LDB 09 l.261', () => {
      const get = camper('guerison', 24, true);
      const marcheur = () => get().party.find((h) => h.id === 'marcheur')!;
      expect(stacks(marcheur(), 'hemorragique'), 'prémisse : le marcheur saigne').toBeGreaterThan(0);
      expect(valeurs(get)).toContain(`${libelleDeLActe('hemorragique', get().catalogue)} : Marcheur`);
      avanceEtapeCascade(get, undefined, () => 'hemorragique:marcheur');
      expect(stacks(marcheur(), 'hemorragique')).toBe(0);
      expect(optionDeCamp(get()), 'le camp dépensé d’un coup').toBeUndefined();
    });

    it('sous la Survie, aucun soin ; l’Exténué retiré, le camp sans autre Exténué se ferme', () => {
      const get = camper('survie-en-exterieur', 24);
      expect(valeurs(get)).toEqual(['Retirer un Exténué à Marcheur', 'Renoncer aux DR restants']);
      avanceEtapeCascade(get, undefined, () => 'extenue:marcheur');
      expect(stacks(get().party.find((h) => h.id === 'marcheur')!, 'extenue')).toBe(0);
      expect(optionDeCamp(get())).toBeUndefined();
    });
  });

  it('le renoncement du premier campeur laisse le second répartir ses propres DR', () => {
    const get = preparerVoyage({ fatigue: false, blessures: true, competence: 'guerison', secondCamp: true });
    setDesFixes(true);
    onTestFinished(resetDesFixes);
    get().partirEnVoyage('route-du-camp', 'pied', { cadence: 'jourParJour' });
    avanceEtapeCascade(get, () => 42);
    avanceEtapeCascade(get, (_step, row) => row?.id === 'campeur' ? 24 : 44);
    expect(avanceEtapeCascade(get, undefined, () => 'guerison:blesse')).toBe('etapePosteCamp');
    expect(avanceEtapeCascade(get, undefined, () => 'renoncer')).toBe('etapePosteCamp');

    const cascade = get().pendingCascade;
    expect(cascade?.participants[cascade.cursor]).toMatchObject({ kind: 'etapePosteCamp', actorId: 'marcheur' });
    expect(optionDeCamp(get())).toMatchObject({ valeurs: [{ libelle: 'Rendre 5 PB à Blessé' }, { libelle: 'Renoncer aux DR restants' }] });
    expect(avanceEtapeCascade(get, undefined, () => 'guerison:blesse')).toBe('etapePosteCamp');
    draineCascade(get);
    expect(get().party.find((h) => h.id === 'blesse')?.wounds.current).toBe(12);
  });
});
