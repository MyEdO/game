// @vitest-environment jsdom
/** Le duché d'Ubersreik (MyEdO/game#7553) : sa page passe de la ville au duché et du duché à la ville ; chaque fief a son
 *  seigneur, qui tient ses lieux, et la couleur de qui tient son chef-lieu ; un colporteur y achète et y revend une cargaison d'un bourg à l'autre, dans
 *  une charrette du foirail ; un hors-la-loi rejoint la bande des Buttes de Vongal ; un noble fonde son domaine ; des brigands y
 *  tendent une embuscade ; une tour s'y prend devant son enceinte. BI, « La province d'Ubersreik » ; Guide de Roche Noire, « Configuration du terrain » ; MSRC 40 l.122-126 ; ADE3 17 l.5-31 ; DSLF 098 l.5-7 */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { garanti } from '../../../src/lib/garanti';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { exporterLaSauvegarde, paquetDuJeu, type SaveGame } from '../../../src/noyau';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { acheterAuMarche, trouverLAcheteur, validerLeLotDeDes } from '../../../src/noyau/cargaison.testkit';
import { bulkCargoRefs } from '../../../src/noyau/carriers';
import { draineCascade, draineCascadeDifferee } from '../../../src/noyau/cascade.testkit';
import { refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { avecLaPosition } from '../../../src/noyau/compagnies';
import { refusDeBatir } from '../../../src/noyau/developpement';
import { confirmerLeTestDuFlow, interludeAuLieu, pratiquer } from '../../../src/noyau/interlude.testkit';
import { refusDeVenteALaHalle } from '../../../src/noyau/marcheTerrestre/vente';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { mondeEnVue } from '../../../src/noyau/carteEnVue';
import { cadreDe } from '../../../src/noyau/worldMap';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { catalogueDu } from '../../../src/engine/catalogueDu';
import { createHero } from '../../../src/engine/character';
import { nombreDHommes } from '../../../src/engine/effectifs';
import { minCargoEnc } from '../../../src/engine/landCargo';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { toBrass } from '../../../src/engine/money';
import { entreeDe } from '../../../src/data/schemas/catalogue/catalogue';
import { cleDuNoeud } from '../../../src/data/schemas/grammaire/lieu';
import { tientSonPoste, type EmploiEnArmes } from '../../../src/noyau/gardeEnVue';
import { contenu, ubersreik } from '../contenu';
import habitants from '../releve/habitants.json';
import { modeles } from '../releve/habitants/index.json';
import { demarrer } from '../page';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie, recharger, sauver } from '../partie';
import { jouerUnAssaut } from '../../../src/hote/assaut.testkit';

const CARTE = paquetDuJeu(ubersreik).worldMap!;
const VILLE = CARTE.regions!.find((r) => r.plan)!;
const DE_LA_VILLE = CARTE.places.filter((p) => cadreDe(CARTE, { lieu: p.id }) === VILLE.id);
const DU_DUCHE = CARTE.places.filter((p) => cadreDe(CARTE, { lieu: p.id }) === null);

const LIVREE = campagneDuJeu(ubersreik);
/** La campagne sans ses compagnies de départ, que le banc n'a pas à lever. */
const SANS_COMPAGNIES = { ...LIVREE, worldMap: { ...LIVREE.worldMap!, places: LIVREE.worldMap!.places.map(({ compagnies: _levees, ...lieu }) => lieu) } };

/** Le banc du duché sans ses autres compagnies, dés fixés : un héros de la carrière `carriere`, riche de cent couronnes. */
function ouvrir(carriere: string): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  banc.actions.fixerLeGroupe([withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: carriere, label: 'Héros', seed: 1 }), { gold: 100, silver: 0, brass: 0 }, idsDeTest)]);
  expect(poserLaCampagne(banc.getState, SANS_COMPAGNIES)).toBeNull();
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const seRendre = (banc: Banc, lieu: string) => banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest(lieu) }));
const etablissement = (banc: Banc, lieu: string, sorte: string) => banc.getState().worldMap!.places.find((p) => p.id === lieu)!.services?.find((s) => s.kind.id === sorte);

describe('la carte du duché', () => {
  poserLEcranDeJsdom();

  it('la page s’ouvre sur la ville ; « Sortir d’Ubersreik » rend le duché, ses lieux et la ville en un symbole', () => {
    const page = document.createElement('main');
    page.dataset.theme = 'campagne';
    document.body.append(page);
    const lieux = () => new Set([...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .lieu[data-lieu]')].map((g) => g.dataset.lieu!));
    const sortie = () => page.querySelector<HTMLElement>('.gs-carte-vive .gs-barre [data-jeu]');
    try {
      history.replaceState(null, '', '?jeu');
      demarrer(page, stockageEnMemoire());
      page.querySelector<HTMLElement>('[data-id="observer"]')!.click();
      const voisins = CARTE.routes.flatMap((r) => [[r.a.id, r.b.id], [r.b.id, r.a.id]]).filter(([a, b]) => DE_LA_VILLE.some((p) => p.id === a) && DU_DUCHE.some((p) => p.id === b)).map(([, b]) => b);
      expect([lieux(), sortie()?.textContent?.trim()], 'la ville et les bouts des routes qui en sortent').toEqual([new Set([...DE_LA_VILLE.map((p) => p.id), ...voisins]), 'Sortir d’Ubersreik']);
      sortie()!.click();
      expect([lieux(), sortie()], 'le duché').toEqual([new Set([...DU_DUCHE.map((p) => p.id), VILLE.id]), null]);
    } finally {
      history.replaceState(null, '', location.pathname);
      page.remove();
    }
  }, 120_000);

  it('chaque fief a son seigneur, qui tient ses lieux', () => {
    const fiefs = CARTE.regions!.filter((r) => r.parent && !r.plan);
    expect(fiefs.length).toBe(9);
    for (const fief of fiefs) {
      const tenants = DU_DUCHE.filter((p) => p.region?.id === fief.id && p.tenant).map((p) => p.tenant!.faction!.id);
      const chefLieu = CARTE.places.find((p) => p.id === fief.chefLieu?.id)!;
      expect(new Set(tenants), fief.label).toEqual(new Set([chefLieu.tenant!.faction!.id]));
    }
  });

  it('prendre Karstadt repeint son duché, et lui seul, à la couleur du preneur ; prendre un autre de ses bourgs n’y change rien (MyEdO/game#7563)', () => {
    const banc = ouvrir('noble');
    banc.setState({ cadreDeLaCarte: { duGroupe: VILLE.id, cadre: null } });
    const tenantDAuteur = (lieu: string) => CARTE.places.find((p) => p.id === lieu)!.tenant!;
    const couleurDe = (lieu: string) => entreeDe('factions', tenantDAuteur(lieu).faction.id, catalogueDu(banc.getState()))!.couleur!;
    const zonesTeintees = (couleur: string) => mondeEnVue(banc.getState())!.decor.fragments.filter((f) => f.includes(`fill="${couleur}"`)).length;
    const [bruner, jungfreud] = [couleurDe('karstadt'), couleurDe('neufaljung')];
    expect([zonesTeintees(bruner), zonesTeintees(jungfreud)], 'Karstadt et Grauwerk ; Roche Noire et Graustadt').toEqual([2, 2]);
    const prendre = (lieu: string) => banc.setState((s) => ({ tenants: { ...s.tenants, [cleDuNoeud({ lieu: lieuDeTest(lieu) })]: tenantDAuteur('neufaljung') } }));
    prendre('ranzig');
    expect([zonesTeintees(bruner), zonesTeintees(jungfreud)]).toEqual([2, 2]);
    prendre('karstadt');
    expect([zonesTeintees(bruner), zonesTeintees(jungfreud)]).toEqual([1, 3]);
  });

  it('chaque faction du projet a sa couleur, et deux n’ont jamais la même (MyEdO/game#7563)', () => {
    const ids = new Set([...CARTE.places.flatMap((p) => [...(p.tenant?.faction ? [p.tenant.faction.id] : []), ...(p.compagnies ?? []).flatMap((c) => c.faction?.id ?? [])])]);
    const cat = catalogueDu(ouvrir('noble').getState());
    const couleurs = [...ids].map((id) => entreeDe('factions', id, cat)!.couleur);
    expect(couleurs).not.toContain(undefined);
    expect(new Set(couleurs).size).toBe(ids.size);
  });
});

describe('les vies du duché', () => {
  it('le colporteur achète une charrette au foirail de Karstadt, sa cargaison à la halle, et la revend à Graustadt', () => {
    const banc = ouvrir('colporteur');
    seRendre(banc, 'karstadt');
    banc.actions.ouvrirLaBoutique('foirail');
    validerLeLotDeDes(banc.getState);
    expect(banc.getState().merchant!.stock.map((l) => l.id)).toEqual(expect.arrayContaining(['mule', 'cheval-de-trait', 'charrette']));
    banc.actions.fenetreChoisir('marchand', 'ajouterAuPanier', 'charrette');
    banc.actions.fenetreChoisir('marchand', 'payer', true);
    banc.actions.fenetreValider('marchand');
    banc.actions.fenetreFermer('marchand');
    const porteur = garanti(banc.getState().possessions.find((p) => p.nature === 'vehicule' && p.ownerId === lui(banc).id), 'charrette', 'charrette du colporteur');

    const offreDuJour = () => banc.getState().landMarket?.offers.find((o) => o.enc >= minCargoEnc());
    for (let jour = 0; jour < 14 && !offreDuJour(); jour++) {
      banc.setState((s) => ({ gameTime: s.gameTime + 24 * 60 }));
      banc.actions.ouvrirLeMarche();
      validerLeLotDeDes(banc.getState);
      draineCascade(banc.getState);
    }
    const offre = offreDuJour()!;
    expect(acheterAuMarche(banc.getState, 'marcheDeTerre', porteur.uid, offre.cargoId, minCargoEnc(), undefined,
      () => { banc.actions.jetValider('cascade'); banc.reprendreLesEnAttente(); })).toBeNull();
    draineCascadeDifferee(banc.getState, () => banc.reprendreLesEnAttente());
    const [ref] = bulkCargoRefs(banc.getState());
    expect(ref.lot).toMatchObject({ cargoId: offre.cargoId, enc: minCargoEnc() });
    banc.actions.fenetreFermer('marcheDeTerre');

    seRendre(banc, 'graustadt');
    banc.actions.ouvrirLeMarche();
    validerLeLotDeDes(banc.getState);
    draineCascade(banc.getState);
    expect(refusDeVenteALaHalle(banc.getState(), ref.lot)).toBeNull();
    const avant = toBrass(bourseOf(lui(banc)));
    banc.actions.fenetreChoisir('marcheDeTerre', 'vendre', ref.lot.uid);
    trouverLAcheteur(banc.getState, () => banc.reprendreLesEnAttente(), 1, 10, 100);
    draineCascadeDifferee(banc.getState, () => banc.reprendreLesEnAttente());
    expect(bulkCargoRefs(banc.getState()), 'le lot vendu').toEqual([]);
    expect(toBrass(bourseOf(lui(banc)))).toBeGreaterThan(avant);
  }, 60_000);

  it('le hors-la-loi rejoint la bande des Buttes de Vongal', () => {
    const banc = ouvrir('hors-la-loi');
    interludeAuLieu(banc, lieuDeTest('buttes-de-vongal'), 3);
    pratiquer(banc.getState, lui(banc).id, 'rejoindre-une-bande');
    confirmerLeTestDuFlow(banc, true, 3);
    draineCascade(banc.getState);
    expect(etablissement(banc, 'buttes-de-vongal', 'bande-de-hors-la-loi')?.membres?.map((m) => m.id)).toEqual([lui(banc).id]);
  }, 60_000);

  it('le noble de sang fonde son domaine à Grunwächt, terre tenue ; un autre y est refusé (ADE3 17 l.49)', () => {
    const banc = ouvrir('noble');
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, talents: h.talents.filter((t) => t.talentId !== 'noblesse') })) }));
    interludeAuLieu(banc, lieuDeTest('grunwacht'), 3);
    expect(refusDeBatir(banc.getState(), 'entreprise-domaine', [lui(banc).id])).toEqual({ motif: 'prerequisNonRempli' });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, talents: [...h.talents, { talentId: 'noblesse', times: 1 }] })) }));
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', 'fonder-une-entreprise', lui(banc).id)).toBeNull();
    pratiquer(banc.getState, lui(banc).id, 'fonder-une-entreprise', { batiment: 'entreprise-domaine', apports: [[lui(banc).id, 1200]] });
    draineCascade(banc.getState);
    expect(etablissement(banc, 'grunwacht', 'entreprise-domaine')).toBeDefined();
  }, 60_000);

  it('les brigands de Vongal guettent la route de Neufaljung et tombent sur qui la passe', () => {
    const neuve = ouvrirAuDepartRetenu(partie)(1);
    const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, '2026-01-01T00:00:00.000Z'))) as SaveGame;
    const voyageurs = neuve.partie.etat().compagnies.find((c) => c.faction === 'chasseurs-de-primes')!.id;
    neuve.partie.fermer();
    save.data.compagnies = save.data.compagnies!.map((c) => {
      if (c.id !== voyageurs) return c;
      const { pilotage: _ia, ...reste } = c;
      return { ...reste, position: { lieu: lieuDeTest('neufaljung') }, reserve: c.reserve.map((m) => ({ ...m, lieu: null })) };
    });
    const o = recharger(save);
    try {
      const route = CARTE.routes.find((r) => [r.a.id, r.b.id].sort().join() === 'buttes-de-vongal,neufaljung')!;
      o.partie.envoyer({ type: 'ordonner', args: [voyageurs, { verbe: 'deplacer', route: route.id, vers: { lieu: 'buttes-de-vongal' }, mode: 'pied' }], siege: o.partie.etat().net.mySeat } as never);
      jouerLeTour(o);
      expect(o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'embuscade' ? [[fait.bande.nom, fait.proie?.id]] : []))).toEqual([['Brigands de Vongal', voyageurs]]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('chaque fief compte les hommes de sa garnison, au nombre du livre (BI, « La province d’Ubersreik », table des garnisons), et aucune compagnie de départ n’en est une (MyEdO/game#7672)', () => {
    const garnison = (id: string) => nombreDHommes(CARTE.places.find((p) => p.id === id)!.effectif, 'garnison');
    expect(['bastion', 'neufaljung', 'graustadt', 'graumarkschlosse', 'karstadt', 'tour-hohewacht', 'aschaffen', 'schluesselschloss', 'manoir-steirlich', 'hugeldal'].map(garnison))
      .toEqual([1000, 1000, 1000, 400, 300, 200, 150, 150, 150, 50]);
    expect(CARTE.places.flatMap((p) => p.compagnies ?? []).map((c) => c.profil)).not.toEqual(expect.arrayContaining([expect.stringMatching(/troupe/)]));
  });

  it('chaque habitant en armes de la ville sert un poste que son quartier compte, et s’y rencontre au départ (MyEdO/game#7672)', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: CARTE });
    const rangs = new Map<string, number>();
    const enArmes = (habitants as { id: string; emploi?: { armes?: EmploiEnArmes } }[]).flatMap(({ id, emploi }) => (emploi?.armes ? [{ id, emploi: emploi.armes }] : []));
    expect(enArmes.length).toBeGreaterThan(0);
    for (const { id, emploi } of enArmes) {
      const cle = `${emploi.lieu}/${emploi.poste}`, rang = rangs.get(cle) ?? 0;
      if (!emploi.chef) rangs.set(cle, rang + 1);
      expect(tientSonPoste(banc.getState(), emploi, rang), id).toBe(true);
    }
  });

  it('chaque habitant de la ville s’habille : une pièce au plus de chaque groupe de son modèle, une des groupes obligatoires (MyEdO/game#7264)', () => {
    const fautes = (habitants as { id: string; modele: string; pieces: string[] }[]).flatMap(({ id, modele, pieces }) =>
      modeles.find((m) => m.id === modele)!.groupesDePieces.flatMap((g: { pieces: string[]; obligatoire?: boolean }) => {
        const portees = pieces.filter((p) => g.pieces.includes(p));
        return portees.length > 1 || (g.obligatoire && !portees.length) ? [`${id} : ${portees.join(' + ') || `rien parmi ${g.pieces.join(', ')}`}`] : [];
      }));
    expect(fautes).toEqual([]);
  });

  /** La compagnie de la faction `assaillante` devant la tour de Hohewacht, que tiennent six soldats, avec ses `machines` ou sans,
   *  jouée jusqu'à ce que `prouve` attend de sa porte. */
  const assautDeLaTour = (assaillante: string, { machines = true, prouve }: { machines?: boolean; prouve?: Parameters<typeof jouerUnAssaut>[2] } = {}) => jouerUnAssaut(partie, {
    lieu: lieuDeTest('tour-hohewacht'),
    graine: 6,
    camps: ({ data }) => {
      const defenseurs = data.compagnies!.find((c) => c.position?.lieu === 'graustadt')!;
      Object.assign(defenseurs, { faction: 'maison-schadelfaust', reserve: defenseurs.reserve.slice(-6) });
      if (!machines) data.possessions = data.possessions!.filter((p) => p.nature !== 'engin');
      return [[data.compagnies!.find((c) => c.faction === assaillante && !c.franche)!], [defenseurs]];
    },
  }, prouve);

  it('la tour de Hohewacht se prend devant son enceinte : douze soldats en forcent la porte, que leur bélier vide de ses Blessures en quelques rounds, plus tôt que six gobelins sans machine (MyEdO/game#7566 ; MyEdO/game#7632)', () => {
    const plateau = 'plateau-enceinte-de-chateau';
    const belier = assautDeLaTour('maison-jungfreud');
    expect(belier).toMatchObject({ scene: plateau, effectifs: [12, 6], issue: 'porteForcee' });
    const avec = belier.porteAZero!;
    /** L'assaut qui n'a pas vidé la porte au round où le bélier l'a fait. */
    const plusTard = { prouve: ({ round }: { round: number }) => round > avec };
    const [sansMachine, gobelins] = [assautDeLaTour('maison-jungfreud', { machines: false, ...plusTard }), assautDeLaTour('gobelins-des-forets', plusTard)];
    expect(sansMachine).toMatchObject({ scene: plateau, effectifs: [12, 6] });
    expect(sansMachine.porteAZero ?? Infinity, 'le bélier gagne des rounds sur la porte').toBeGreaterThan(avec);
    expect(gobelins).toMatchObject({ scene: plateau, effectifs: [6, 6] });
    expect(gobelins.porteAZero ?? Infinity, 'les gobelins y peinent, ou renoncent').toBeGreaterThan(avec);
  }, 240_000);
});
