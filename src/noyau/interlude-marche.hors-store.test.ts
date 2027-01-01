/**
 * Le droit personnel issu du jet « What a Bargain! » et son achat par l'échoppe de l'intermède.
 * CRB 044 l.23 ; CRB 047 l.41.
 */
import { lotOuvert } from './cargaison.testkit';
import { describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { composerLeJeu } from '../hote/catalogue';
import type { Applique } from '../engine/faits';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { envoyerLIntention, intentionDuGeste, lireGeste } from '../hote/geste';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { effetActif, finDEffet } from '../engine/conditions';
import { EFFET_DU_RABAIS_D_INTERMEDE } from '../engine/effetsActifs';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { fromBrass, toBrass } from '../engine/money';
import { t } from '../i18n';
import { draineCascade, poseSansEffet, naitreDOffice } from './cascade.testkit';
import type { ArgumentsDuChoix } from './choixDesFenetres';
import { type EtatDeJeu } from './etat';
import { interludeEnVue } from './interludeEnVue';
import { echoppesDInterlude } from './interlude/evenement';
import { contexteDAchat, devisDuPanier, lignesDAchat, prixDeLigne, sansRabaisDIntermede } from './etalDuMarchand';
import { marchandEnVue } from './marchandEnVue';
import { emptyNarratif } from './monde/campaignNarratif';
import { creerPartie, type EntreesDeLaPartie, type Partie } from './partie';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { tableDIntermede } from './verdictsDInterlude/tirage';
import { placeServiceMerchantId, type PlaceService } from './worldMap';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { devisDeTroc, type DemandeDeTroc } from './troc';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const LIEU = lieuDeTest('bourg');
const FORGE = { id: etablissementDeTest('forge'), kind: { id: 'forgeron' }, label: 'Forge du Bourg' } satisfies PlaceService;
const TITULAIRE = 'titulaire-du-rabais';
const PAYEUR = 'payeur-du-panier';

function entreesDuMarche(graine = 7): EntreesDeLaPartie {
  return {
    graine, catalogue: composerLeJeu({ regles: { 'marche-mode': 'sans-disponibilite' } }),
    cadence: 'manuel', desFixes: true, persisterLeHeros: () => {},
  };
}

function preparerLaPartie(services: PlaceService[] = [FORGE], progression: '4e' | '5e' | 'mixte' = '5e') {
  const entrees = entreesDuMarche();
  const party = [TITULAIRE, PAYEUR].map((id) => {
    const cinquieme = progression === '5e' || (progression === 'mixte' && id === TITULAIRE);
    return withBourseMoney(createHero({
      idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: cinquieme ? 'soldat-5e' : 'soldat', label: id,
      id, seed: 7, progression: cinquieme ? '5e' : undefined,
    }), { gold: 100, silver: 0, brass: 0 }, idsDeTest);
  });
  const partie = creerPartie({
    ...etatInitialDuJeu(), screen: 'campaign', party, ...avecLaPosition(etatInitialDuJeu(), { lieu: LIEU }), scene: emptyScene('place', 2, 2), lieuOuvert: true,
    worldMap: { id: 'carte', label: 'Carte', routes: [], places: [
      { id: LIEU, label: 'Bourg', pos: { x: 0, y: 0 }, taille: 4, scene: { id: 'place' }, services },
    ] },
  }, entrees);
  return { partie, entrees };
}

function tirerLeRabais(partie: Partie) {
  partie.etat().ouvrirLInterlude(1);
  draineCascade(partie.etat, 200, (etape) => {
    if (!etape.table || etape.id !== `interlude-event-${TITULAIRE}`) return poseSansEffet(etape);
    return tableDIntermede(etape.table.tableId).entries.find((r) => r.id === 'what-a-bargain')!.min;
  });
}

function titulaire(partie: Partie) {
  return partie.etat().party.find((h) => h.id === TITULAIRE)!;
}

const droit = (partie: Partie) => effetActif(titulaire(partie), EFFET_DU_RABAIS_D_INTERMEDE);

describe('rabais personnel du marché d’intermède', () => {
  it('un groupe sans vivant engagé n’a aucune échoppe où acheter', () => {
    const { partie } = preparerLaPartie();
    try {
      const forge = (party: EtatDeJeu['party']) => echoppesDInterlude({ ...partie.etat(), party }).find((e) => e.id === FORGE.id)?.refus;
      expect([forge(partie.etat().party), forge([])]).toEqual([null, { motif: 'groupeVide' }]);
    } finally {
      partie.fermer();
    }
  });

  it('reprend le choix et le droit depuis une save, puis débite le devis du payeur désigné', () => {
    const { partie: premiere, entrees } = preparerLaPartie();
    let partie = premiere;
    try {
      tirerLeRabais(partie);
      expect(droit(partie)).toBeDefined();
      expect(effetActif(partie.etat().party.find((h) => h.id === PAYEUR)!, EFFET_DU_RABAIS_D_INTERMEDE)).toBeUndefined();
      partie.envoyer({ type: 'ouvrirLaBoutique', args: [FORGE.id] });
      const s = partie.etat();
      const m = s.merchant!;
      const contexte = contexteDAchat(s, m);
      const ligne = m.stock.find(({ id, qty }) => {
        const plein = prixDeLigne(m, id, contexte.ent, contexte.party[0]);
        const demi = prixDeLigne(m, id, contexte.ent, contexte.party[0], 0.5);
        return qty >= 2 && plein !== null && demi !== null && toBrass(demi) > 0 && toBrass(demi) < toBrass(plein);
      })!;
      expect(ligne).toBeDefined();
      const id = ligne.id;
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'beneficiaireDuRabais', TITULAIRE] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'articleAuRabais', id] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payeur', PAYEUR] });
      expect(partie.etat().merchant?.cart).toEqual([{ id, qty: 2 }]);
      expect(partie.etat().merchant?.selectionRabais).toEqual({ beneficiaireId: TITULAIRE, articleId: id });
      const normal = prixDeLigne(m, id, contexte.ent, contexte.party[0])!;
      const reduit = prixDeLigne(m, id, contexte.ent, contexte.party[0], 0.5)!;
      const total = toBrass(normal) + toBrass(reduit);

      const texte = exporterLaSauvegarde(snapshotSave(partie.etat(), '2026-11-30T00:00:00Z'));
      const lue = lireSave(texte, null);
      expect(typeof lue).toBe('object');
      if (typeof lue === 'string') throw new Error(lue);
      const reprise = chargerLaSave(lue);
      partie.fermer();
      partie = creerPartie(reprise.etat, { ...entrees, graine: reprise.graine });
      const repris = partie.etat().merchant!;
      expect(droit(partie)).toBeDefined();
      expect(devisDuPanier(repris, contexteDAchat(partie.etat(), repris)).rabaisApplique)
        .toEqual({ beneficiaireId: TITULAIRE, articleId: id });
      expect(toBrass(marchandEnVue(partie.etat())!.panier.total)).toBe(total);
      const argentDuPayeur = () => toBrass(bourseOf(partie.etat().party.find((h) => h.id === PAYEUR)!));
      const avant = argentDuPayeur();
      const argentDuTitulaire = toBrass(bourseOf(titulaire(partie)));

      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });

      expect(avant - argentDuPayeur()).toBe(total);
      expect(toBrass(bourseOf(titulaire(partie)))).toBe(argentDuTitulaire);
      expect(droit(partie)).toBeUndefined();
      expect(partie.etat().merchant?.selectionRabais).toBeUndefined();
      expect(partie.etat().merchant?.pendingDistribution).toHaveLength(2);
    } finally {
      partie.fermer();
    }
  });

  it.each([true, false])('expire en passant aux Activités (échoppe ouverte au lieu : %s)', (avecEchoppe) => {
    const { partie } = preparerLaPartie(avecEchoppe ? [FORGE] : []);
    try {
      tirerLeRabais(partie);
      if (avecEchoppe) {
        expect(partie.etat().interlude?.phase).toBe('achats');
        expect(droit(partie)).toBeDefined();
        partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      }
      expect(partie.etat().interlude?.phase).toBe('activities');
      expect(droit(partie)).toBeUndefined();
    } finally {
      partie.fermer();
    }
  });
  it('le retrait du droit dit sa fin au recueil (CRB 044 l.23 ; #6994)', () => {
    const { partie } = preparerLaPartie();
    try {
      tirerLeRabais(partie);
      const recueil: Applique = [];
      sansRabaisDIntermede(partie.etat(), [TITULAIRE], recueil, partie.etat().catalogue);
      expect(recueil).toEqual([finDEffet(titulaire(partie), droit(partie)!)]);
      const auCombat: Applique = [];
      const etat = partie.etat();
      sansRabaisDIntermede({ ...etat, battle: { combatants: [structuredClone(titulaire(partie))] } as never }, [TITULAIRE], auCombat, etat.catalogue);
      expect(auCombat, 'la copie de la file de combat ne redit pas la fin (MyEdO/game#7045)').toEqual(recueil);
    } finally {
      partie.fermer();
    }
  });
});

describe('l’échoppe de l’intermède s’achète par l’offre qui ouvre sa boutique (#5477)', () => {
  it('le geste d’achat prend l’offre de boutique de l’établissement, joué sous la fenêtre de l’intermède : l’étal s’ouvre', () => {
    const { partie } = preparerLaPartie();
    try {
      tirerLeRabais(partie);
      expect(partie.etat().interlude?.phase).toBe('achats');
      const achat = interludeEnVue(partie.etat())?.achats?.find((a) => a.id === FORGE.id);
      expect([achat?.geste, achat?.refus]).toEqual([{ verbe: 'prendreLOffre', args: [FORGE.id, 'entrer'] }, null]);
      partie.envoyer({ type: 'prendreLOffre', args: [FORGE.id, 'entrer'] });
      expect(partie.etat().merchant?.entityId).toBe(placeServiceMerchantId({ lieu: LIEU, etablissement: FORGE.id }));
    } finally {
      partie.fermer();
    }
  });
});

/** LDB 22 l.62-64 ; CRB 046 l.5, l.89 */
describe('conditions du marché pour la prochaine aventure', () => {
  const ALIMENT = 'nourriture-courses-journee';
  const BOISSON = 'biere-pinte';
  const LIMITE = 'cimeterre';
  const EXOTIQUE = 'miroir-a-main';
  const PREMIER = 'marchand-du-bourg';
  const SECOND = 'autre-marchand-du-bourg';
  const AUTRE_BOURG = lieuDeTest('autre-bourg');
  const HORS_REGION = lieuDeTest('hors-region');
  const ICI_INCONNU = lieuDeTest('lieu-sans-region');
  const REIKLAND = regionDeTest('reikland');
  const OSTLAND = regionDeTest('ostland');

  const commerceDe = (id: string) => `commerce-${id}`;

  function monterLeMarche(edition: '4e' | '5e' | 'mixte', services = [FORGE], argentDuPayeur?: number, mj = false, lieu: IdDeLieu = LIEU) {
    const { partie, entrees } = preparerLaPartie(services, edition);
    const scene = structuredClone(partie.etat().scene!);
    scene.ambientLight = 'jour';
    scene.entities.push({
      id: 'homonyme', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 },
      usable: { actions: [{ id: 'commercer', label: 'Offre sans commerce', flow: EMPTY_FLOW, temps: { minutes: 1 } }] },
    });
    scene.entities.push(...[PREMIER, SECOND].map((id, x) => ({
      id, kind: 'personnage' as const, creature: { id: 'humain' }, pos: { x, y: 0 },
      merchant: { merchantArchetype: { id: 'armurier' }, settlement: mj ? 'ville' as const : 'village' as const, rayon: [ALIMENT, BOISSON, LIMITE, EXOTIQUE], buyMarkup: 1 },
    })));
    const copie = snapshotSave(partie.etat(), '2026-11-30T00:00:00Z');
    partie.fermer();
    const etat = chargerLaSave(copie).etat;
    const party = etat.party.map((h) => h.id === PAYEUR && argentDuPayeur !== undefined
      ? withBourseMoney(h, fromBrass(argentDuPayeur), idsDeTest) : h);
    const carte = etat.worldMap!;
    const bourg = carte.places[0];
    const autresLieux = [AUTRE_BOURG, HORS_REGION, ICI_INCONNU];
    const regionsDesLieux = new Map<string, IdDeRegion>([[AUTRE_BOURG, REIKLAND], [HORS_REGION, OSTLAND]]);
    const worldMap = {
      ...carte, regions: [{ id: REIKLAND, label: 'Reikland' }, { id: OSTLAND, label: 'Ostland' }], places: [
        { ...bourg, region: { id: REIKLAND } },
        ...autresLieux.map((id) => {
          const region = regionsDesLieux.get(id);
          return { ...bourg, id, scene: { id }, ...(region ? { region: { id: region } } : {}) };
        }),
      ],
    };
    return creerPartie({
      ...etat, party, scene, ...avecLaPosition(etat, { lieu }), lieuOuvert: true, worldMap,
      campaignDoc: {
        scenes: [scene, ...autresLieux.map((id) => ({
          ...emptyScene(id, 2, 2), ambientLight: 'jour' as const,
          entities: scene.entities.filter((e) => e.id === PREMIER).map((e) => ({ ...e, id: commerceDe(id) })),
        }))],
        startSceneId: scene.id, narratif: emptyNarratif(), projet: null, worldMap,
      },
      net: { ...etat.net, ...(mj ? { gmSeat: 0 } : {}) },
    }, entrees);
  }

  function tirer(partie: Partie, source: string, cible: 'personnage' | 'region') {
    partie.etat().ouvrirLInterlude(1);
    draineCascade(partie.etat, 200, (etape) => {
      if (!etape.table || etape.kind !== (cible === 'region' ? 'evenementRegional' : 'evenementDInterlude')) return poseSansEffet(etape);
      return tableDIntermede(etape.table.tableId).entries.find((r) => r.id === source)!.min;
    });
  }

  function quotiteDuStock(partie: Partie, marchand: string) {
    return Object.fromEntries(partie.etat().merchantStocks[marchand].stock.map(({ id, qty }) => [id, qty]));
  }

  it.each([
    ['4e', 'meteo-defavorable', 'personnage', 12, undefined],
    ['5e', 'inclement-weather', 'region', 15, undefined],
    ['4e', 'mauvaise-recolte', 'personnage', 20, 'reikland'],
    ['5e', 'local-crop-failure', 'region', 20, 'reikland'],
  ] as const)('%s, %s : tarifie les aliments selon sa portée jusque dans la sauvegarde', (edition, source, cible, prix, region) => {
    let partie = monterLeMarche(edition);
    try {
      tirer(partie, source, cible);
      const effets = partie.etat().modificateursDuMarcheDIntermede;
      expect(effets).toHaveLength(1);
      expect(effets[0]?.source).toBe(source);
      expect(effets[0]?.region).toBe(region);
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', BOISSON] });
      const lue = lireSave(exporterLaSauvegarde(snapshotSave(partie.etat(), '2026-11-30T00:00:00Z')), null);
      if (typeof lue === 'string') throw new Error(lue);
      const reprise = chargerLaSave(lue);
      partie.fermer();
      partie = creerPartie(reprise.etat, entreesDuMarche(reprise.graine));
      const s = partie.etat();
      expect(s.modificateursDuMarcheDIntermede).toEqual(effets);
      expect(toBrass(marchandEnVue(s)!.panier.total)).toBe(prix + 3);

      const m = s.merchant!;
      const totalAvec = (etat: typeof s) => toBrass(devisDuPanier(m, contexteDAchat(etat, m)).total);
      expect(totalAvec({ ...s, ...avecLaPosition(s, { lieu: AUTRE_BOURG }) })).toBe(prix + 3);
      expect(totalAvec({ ...s, ...avecLaPosition(s, { lieu: HORS_REGION }) })).toBe(region ? 13 : prix + 3);
      expect(totalAvec({ ...s, ...avecLaPosition(s, { lieu: ICI_INCONNU }) })).toBe(region ? 13 : prix + 3);
      expect(totalAvec({ ...s, ...avecLaPosition(s, null), worldMap: null })).toBe(region ? 13 : prix + 3);
      partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] });
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      expect(partie.etat().modificateursDuMarcheDIntermede).toHaveLength(1);
      partie.etat().ouvrirLInterlude(1);
      expect(partie.etat().modificateursDuMarcheDIntermede).toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it.each([
    { lieu: LIEU, region: 'reikland', toutResoudre: false },
    { lieu: ICI_INCONNU, region: undefined, toutResoudre: false },
    { lieu: ICI_INCONNU, region: undefined, toutResoudre: true },
  ])('joue la récolte au lieu $lieu avec Tout résoudre : $toutResoudre', ({ lieu, region, toutResoudre }) => {
    const partie = monterLeMarche('5e', [FORGE], undefined, false, lieu);
    try {
      partie.etat().ouvrirLInterlude(1);
      const tirage = partie.etat().pendingCascade?.participants[0];
      expect(tirage).toMatchObject({ kind: 'evenementRegional' });
      const de = tableDIntermede(tirage!.table!.tableId).entries.find((r) => r.id === 'local-crop-failure')!.min;
      partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascadeTirage', de, tirage!.id] });
      if (toutResoudre) partie.envoyer({ type: 'jetLancer', args: ['cascade'] });
      else partie.envoyer({ type: 'jetValider', args: ['cascade'] });

      const s = partie.etat();
      const vue = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
      const zones = zonesDeLEcran(s, vue, fenetreADessiner(s), null, null, []);
      const texte = t('if.marcheRegionInconnue');
      const affichages = zones['fenetre.corps'].filter((e) => e.type === 'ligne' && e.texte === texte);
      expect(affichages).toHaveLength(region || toutResoudre ? 0 : 1);
      if (!region && !toutResoudre) {
        expect(vue.fenetre).toMatchObject({ cle: 'cascade', etape: { genre: 'effet', interaction: 'affichage' } });
        const continuer = zones['fenetre.gestes'].find((e) => e.type === 'bouton' && e.id === 'jetValider@cascade');
        expect(continuer?.type).toBe('bouton');
        if (continuer?.type !== 'bouton') throw new Error('Le bouton Continuer n’est pas offert');
        envoyerLIntention(partie, intentionDuGeste(s, lireGeste(continuer.jeu)));
        const cascade = partie.etat().pendingCascade;
        expect(cascade?.participants[cascade.cursor]?.kind).toBe('evenementDInterlude');
      }
      draineCascade(partie.etat, 200, poseSansEffet);
      expect(partie.etat().interlude?.phase).toBe('achats');
      expect(partie.etat().modificateursDuMarcheDIntermede).toEqual(region ? [expect.objectContaining({ region })] : []);
      const avis = partie.etat().journal.filter((e) => e.sorte === 'donnee' && e.detail?.nature === 'recolteSansRegion');
      expect(avis).toEqual(region ? [] : [expect.objectContaining({ cible: { category: 'effectTableRows', id: 'local-crop-failure' } })]);
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      expect(partie.etat().interlude?.phase).toBe('activities');
    } finally {
      partie.fermer();
    }
  });

  it('un groupe mixte paie la hausse une fois quand les deux tables tirent la même récolte', () => {
    const partie = monterLeMarche('mixte');
    try {
      partie.etat().ouvrirLInterlude(1);
      draineCascade(partie.etat, 200, (etape) => {
        const table = etape.table?.tableId;
        if (table !== 'evenements-regionaux' && table !== 'tableau-des-evenements') return poseSansEffet(etape);
        const source = table === 'evenements-regionaux' ? 'local-crop-failure' : 'mauvaise-recolte';
        return tableDIntermede(table).entries.find((r) => r.id === source)!.min;
      });
      expect(partie.etat().modificateursDuMarcheDIntermede).toEqual([
        expect.objectContaining({ source: 'local-crop-failure', region: 'reikland', prixDesAlimentsPct: 100 }),
      ]);
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      expect(toBrass(marchandEnVue(partie.etat())!.panier.total)).toBe(20);
    } finally {
      partie.fermer();
    }
  });

  /** La partie `partie` reprise de sa sauvegarde, le groupe posé au lieu `lieu` et l'état complété de `etat`. */
  function reprendreAuLieu(partie: Partie, lieu: IdDeLieu, etat: (reprise: EtatDeJeu) => Partial<EtatDeJeu>): Partie {
    const reprise = chargerLaSave(snapshotSave(partie.etat(), '2026-11-30T00:00:00Z'));
    partie.fermer();
    return creerPartie({ ...reprise.etat, ...avecLaPosition(reprise.etat, { lieu }), ...etat(reprise.etat) }, entreesDuMarche(reprise.graine));
  }

  it('une transition garde la région de la position du groupe, quelle que soit la scène d’arrivée', () => {
    const partie = monterLeMarche('5e');
    try {
      partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      tirer(partie, 'local-crop-failure', 'region');
      partie.etat().quitterLaScene(ICI_INCONNU);
      naitreDOffice(() => partie.etat());
      expect(partie.etat()).toMatchObject({ scene: { id: ICI_INCONNU }, lieuOuvert: false });
      expect(positionDuGroupe(partie.etat())).toEqual({ lieu: LIEU });
      partie.envoyer({ type: 'jouerAction', args: [commerceDe(ICI_INCONNU), 'commercer'] });
      const bourse = () => partie.etat().party.reduce((total, h) => total + toBrass(bourseOf(h)), 0);
      const avant = bourse();
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payeur', PAYEUR] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      expect(toBrass(marchandEnVue(partie.etat())!.panier.total)).toBe(20);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });
      expect(bourse()).toBe(avant - 20);
    } finally {
      partie.fermer();
    }
  });

  it('en région inconnue, refuse seulement les aliments payants, jusque dans la reprise', () => {
    let partie = monterLeMarche('5e');
    try {
      partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      tirer(partie, 'local-crop-failure', 'region');
      partie.etat().quitterLaScene(ICI_INCONNU);
      naitreDOffice(() => partie.etat());
      partie.envoyer({ type: 'jouerAction', args: [commerceDe(ICI_INCONNU), 'commercer'] });
      partie = reprendreAuLieu(partie, ICI_INCONNU, (etat) => ({ merchant: { ...etat.merchant!, cart: [{ id: ALIMENT, qty: 1 }] } }));
      const devisIndeterminable = { motif: 'prixDesAlimentsRegionInconnue' };
      const s = partie.etat();
      expect(lignesDAchat(s, s.merchant!).find((l) => l.id === ALIMENT)?.refus).toEqual(devisIndeterminable);
      const bourse = () => partie.etat().party.reduce((total, h) => total + toBrass(bourseOf(h)), 0);
      const avant = bourse();
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });
      expect(bourse()).toBe(avant);
      expect(marchandEnVue(partie.etat())!.panier.payer.refus).toEqual(devisIndeterminable);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'retirerDuPanier', ALIMENT] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', BOISSON] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });
      expect(bourse()).toBe(avant - 3);
    } finally {
      partie.fermer();
    }
  });

  // LDB 22 l.64 ; CRB 046 l.89 ; LDB 59 l.54, l.60, l.66
  it.each([
    { lieu: AUTRE_BOURG, revente: 5, prevalue: 7, bieres: 7, aliments: 2 },
    { lieu: HORS_REGION, revente: 3, prevalue: 3, bieres: 4, aliments: 3 },
    { lieu: ICI_INCONNU, revente: 0, prevalue: 0, bieres: null, aliments: null },
  ])('cote et règle la vente et le troc à $lieu après une mauvaise récolte', ({ lieu, revente, prevalue, bieres, aliments }) => {
    let partie = monterLeMarche('5e');
    try {
      partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      tirer(partie, 'local-crop-failure', 'region');
      partie.etat().quitterLaScene(lieu);
      naitreDOffice(() => partie.etat());
      partie.envoyer({ type: 'jouerAction', args: [commerceDe(lieu), 'commercer'] });
      const objet = (id: string) => ({ ...itemFromTrappingById(id, idsDeTest)!, equipped: false });
      const nourriture = objet(ALIMENT);
      const prisee = { ...objet(ALIMENT), valeurDeMarche: fromBrass(7) };
      const boisson = objet(BOISSON);
      const repas = objet('repas-auberge');
      const tonnelet = Array.from({ length: 8 }, () => objet(BOISSON));
      const demande: DemandeDeTroc = { giveHeroId: PAYEUR, giveArticle: BOISSON, getStockId: ALIMENT };
      const motif = lieu === ICI_INCONNU ? { motif: 'prixDesAlimentsRegionInconnue' } : null;
      partie = reprendreAuLieu(partie, lieu, (etat) => ({
        party: etat.party.map((h) => h.id !== PAYEUR ? h : {
          ...h, items: [...(h.items ?? []), nourriture, prisee, boisson, ...tonnelet, repas],
        }),
        merchant: motif ? {
          ...etat.merchant!, sellCart: [{ uid: nourriture.uid, heroId: PAYEUR }, { uid: prisee.uid, heroId: PAYEUR }],
          troc: { cede: { heroId: PAYEUR, article: BOISSON }, recu: ALIMENT, quantite: 1 },
        } : etat.merchant,
      }));

      const porteur = () => partie.etat().party.find((h) => h.id === PAYEUR)!;
      const porte = (uid: string) => porteur().items!.some((it) => it.uid === uid);
      const quantite = (trappingId: string) => porteur().items!.filter((it) => it.trappingId === trappingId).length;
      const stock = () => partie.etat().merchant!.stock.find((l) => l.id === ALIMENT)!.qty;
      const bourse = () => toBrass(bourseOf(porteur()));
      const devis = (d = demande) => devisDeTroc(partie.etat().merchant!, partie.etat(), d, findTrappingById);
      const vueVente = () => marchandEnVue(partie.etat())!.vente;
      const ligneDeVente = (uid: string) => vueVente().heros.find((h) => h.id === PAYEUR)!.possessions.find((l) => l.uid === uid)!;
      const choisir = (...args: ArgumentsDuChoix) => partie.envoyer({ type: 'fenetreChoisir', args });
      const avant = bourse();

      expect(ligneDeVente(nourriture.uid).refus).toEqual(motif);
      expect(ligneDeVente(prisee.uid).refus).toEqual(motif);
      expect(ligneDeVente(boisson.uid).refus).toBeNull();
      if (motif) {
        expect(vueVente().vendre.refus).toEqual(motif);
        choisir('marchand', 'vendre', true);
        expect(bourse()).toBe(avant);
      } else {
        choisir('marchand', 'baisserLePrix', prisee.uid);
        expect(toBrass(ligneDeVente(nourriture.uid).gain)).toBe(revente);
        expect(toBrass(ligneDeVente(prisee.uid).gain)).toBe(prevalue);
        choisir('marchand', 'ajouterALaVente', nourriture.uid);
        choisir('marchand', 'ajouterALaVente', prisee.uid);
      }
      choisir('marchand', 'ajouterALaVente', boisson.uid);
      expect(toBrass(vueVente().total)).toBe(revente + prevalue + 1);
      choisir('marchand', 'vendre', true);
      expect(bourse()).toBe(avant + revente + prevalue + 1);
      expect(porte(boisson.uid)).toBe(false);
      expect(porte(nourriture.uid)).toBe(motif !== null);
      expect(porte(prisee.uid)).toBe(motif !== null);

      expect(devis().refus).toEqual(motif);
      expect(devis().quote?.giveCount ?? null).toBe(bieres);
      const deuxAliments = devis({ ...demande, giveArticle: 'repas-auberge' });
      expect(deuxAliments.quote?.giveCount ?? null).toBe(motif ? null : 1);
      const donneUnAliment = devis({ ...demande, giveArticle: 'repas-auberge', getStockId: BOISSON, getCount: 9 });
      expect(donneUnAliment.quote?.giveCount ?? null).toBe(aliments);
      if (motif) expect(donneUnAliment.refus).toEqual(motif);

      const stockAvant = stock();
      const portefeuille = bourse();
      const nourrituresAvant = quantite(ALIMENT);
      if (!motif) {
        choisir('marchand', 'trocCeder', tonnelet[0].uid);
        choisir('marchand', 'trocRecevoir', ALIMENT);
      }
      choisir('marchand', 'troquer', true);
      expect(stock()).toBe(stockAvant - (motif ? 0 : 1));
      expect(quantite(BOISSON)).toBe(tonnelet.length - (bieres ?? 0));
      expect(quantite(ALIMENT)).toBe(nourrituresAvant + (motif ? 0 : 1));
      expect(bourse()).toBe(portefeuille);
    } finally {
      partie.fermer();
    }
  });

  function ouvrirParLInterlude(partie: Partie, marchand: string) {
    const ouverture = interludeEnVue(partie.etat())?.achats?.find((a) => a.id === `scene/${marchand}`);
    expect(ouverture?.refus).toBeNull();
    if (ouverture?.geste.verbe !== 'jouerAction') throw new Error(`offre absente : ${marchand}`);
    const [entite, action] = ouverture.geste.args;
    if (typeof entite !== 'string' || typeof action !== 'string') throw new Error(`offre invalide : ${marchand}`);
    partie.envoyer({ type: 'jouerAction', args: [entite, action] });
  }

  it('propose le rabais à l’étal au payeur qui n’a que la moitié du prix', () => {
    const partie = monterLeMarche('5e', [], 5);
    try {
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      expect(partie.etat().merchant).toBeNull();
      tirerLeRabais(partie);
      expect(partie.etat().interlude?.phase).toBe('achats');
      const heure = partie.etat().gameTime;
      expect(interludeEnVue(partie.etat())?.achats?.map((a) => a.id)).not.toContain('scene/homonyme');
      partie.envoyer({ type: 'jouerAction', args: ['homonyme', 'commercer'] });
      expect(partie.etat().gameTime).toBe(heure);
      expect(partie.etat().merchant).toBeNull();
      ouvrirParLInterlude(partie, PREMIER);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payeur', PAYEUR] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      expect(partie.etat().merchant?.cart).toEqual([]);

      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'beneficiaireDuRabais', TITULAIRE] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'articleAuRabais', ALIMENT] });
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', ALIMENT] });
      expect(toBrass(marchandEnVue(partie.etat())!.panier.total)).toBe(5);
      partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });

      expect(toBrass(bourseOf(partie.etat().party.find((h) => h.id === PAYEUR)!))).toBe(0);
      expect(partie.etat().merchant?.pendingDistribution).toHaveLength(1);
      expect(droit(partie)).toBeUndefined();
    } finally {
      partie.fermer();
    }
  });

  it.each([[LIEU, true], [AUTRE_BOURG, false]])('au lieu %s, les marchands de la scène du bourg s’offrent à l’interlude : %s', (lieu, offerts) => {
    const partie = monterLeMarche('5e', [FORGE], undefined, false, lieu);
    try {
      partie.etat().ouvrirLInterlude(1);
      draineCascade(partie.etat, 200, poseSansEffet);
      expect(partie.etat().interlude?.phase).toBe('achats');
      const achats = interludeEnVue(partie.etat())!.achats!.map((a) => a.id);
      expect(achats, 'la forge du lieu').toContainEqual(expect.stringMatching(/^(?!scene\/)/));
      expect([PREMIER, SECOND].map((id) => achats.includes(`scene/${id}`))).toEqual([offerts, offerts]);
    } finally {
      partie.fermer();
    }
  });

  it('garde la phase d’achats pendant le réassort du marchand de scène', () => {
    const partie = monterLeMarche('5e', [], undefined, true);
    try {
      tirerLeRabais(partie);
      ouvrirParLInterlude(partie, PREMIER);
      expect(lotOuvert(partie.etat())?.lot.cible).toBe('reassort');
      partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });
      expect(partie.etat().interlude?.phase).toBe('achats');
      expect(droit(partie)).toBeDefined();
    } finally {
      partie.fermer();
    }
  });

  it('améliore un cran non exotique sur le stock frais et respecte celui qui existe', () => {
    const partie = monterLeMarche('5e');
    try {
      partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      const ancien = partie.etat().merchantStocks[PREMIER];
      expect(quotiteDuStock(partie, PREMIER)).toMatchObject({ [LIMITE]: 1, [EXOTIQUE]: 1 });
      partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] });
      tirer(partie, 'glorious-weather', 'region');
      partie.envoyer({ type: 'jouerAction', args: [PREMIER, 'commercer'] });
      expect(partie.etat().merchantStocks[PREMIER]).toEqual(ancien);
      expect(partie.etat().merchant?.stock).toEqual(ancien.stock);
      partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] });
      partie.envoyer({ type: 'jouerAction', args: [SECOND, 'commercer'] });
      expect(quotiteDuStock(partie, SECOND)).toMatchObject({ [LIMITE]: 2, [EXOTIQUE]: 1 });
    } finally {
      partie.fermer();
    }
  });
});
