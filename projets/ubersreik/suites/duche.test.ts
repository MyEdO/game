// @vitest-environment jsdom
/** Le duché d'Ubersreik (MyEdO/game#7553) : sa page passe de la ville au duché et du duché à la ville ; chaque fief a son
 *  seigneur, qui tient ses lieux, et la couleur de qui tient son chef-lieu ; un colporteur y achète et y revend une cargaison d'un bourg à l'autre, dans
 *  une charrette du foirail ; un hors-la-loi rejoint la bande des Buttes de Vongal ; un noble fonde son domaine ; des brigands y
 *  tendent une embuscade ; une tour s'y prend devant son enceinte. BI, « La province d'Ubersreik » ; Guide de Roche Noire, « Configuration du terrain » ; MSRC 13 l.127-131 ; ADE3 17 l.5-31 ; DSLF 098 l.5-7 */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { exporterLaSauvegarde, paquetDuJeu, type Jeu, type SaveGame } from '../../../src/noyau';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { campagneDuJeu } from '../../../src/noyau/campagneLivree';
import { acheterAuMarche, trouverLAcheteur } from '../../../src/noyau/cargaison.testkit';
import { bulkCargoRefs } from '../../../src/noyau/carriers';
import { draineCascade, draineCascadeDifferee } from '../../../src/noyau/cascade.testkit';
import { refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { avecLaPosition } from '../../../src/noyau/compagnies';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from '../../../src/noyau/interlude.testkit';
import { refusDeVenteALaHalle } from '../../../src/noyau/landMarketFlow';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { mondeEnVue } from '../../../src/noyau/carteEnVue';
import { cadreDe } from '../../../src/noyau/worldMap';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { catalogueDu } from '../../../src/engine/catalogueDu';
import { createHero } from '../../../src/engine/character';
import { minCargoEnc } from '../../../src/engine/landCargo';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { toBrass } from '../../../src/engine/money';
import { entreeDe } from '../../../src/data/schemas/catalogue/catalogue';
import { cleDuNoeud } from '../../../src/data/schemas/grammaire/lieu';
import { contenu, ubersreik } from '../contenu';
import { demarrer } from '../page';
import { jouerLeTour, ouvrir as ouvrirLaPartie, partie, recharger, sauver } from '../partie';
import { jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { ouvrirLaRencontre } from '../../../src/hote/tour';

const CARTE = paquetDuJeu(ubersreik).worldMap!;
const VILLE = CARTE.regions!.find((r) => r.plan)!;
const DE_LA_VILLE = CARTE.places.filter((p) => cadreDe(CARTE, { lieu: p.id }) === VILLE.id);
const DU_DUCHE = CARTE.places.filter((p) => cadreDe(CARTE, { lieu: p.id }) === null);

/** Le banc du duché sans ses autres compagnies, dés fixés : un héros de la carrière `carriere`, riche de cent couronnes. */
function ouvrir(carriere: string): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  banc.actions.fixerLeGroupe([withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: carriere, label: 'Héros', seed: 1 }), { gold: 100, silver: 0, brass: 0 }, idsDeTest)]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(ubersreik))).toBeNull();
  banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id === s.compagnieDuGroupe) }));
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const seRendre = (banc: Banc, lieu: string) => banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest(lieu) }));
const etablissement = (banc: Banc, lieu: string, sorte: string) => banc.getState().worldMap!.places.find((p) => p.id === lieu)!.services?.find((s) => s.kind.id === sorte);

/** Un interlude de trois semaines au lieu `lieu`, ses Événements tirés sans effet. */
function interlude(banc: Banc, lieu: string): void {
  seRendre(banc, lieu);
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  if (banc.getState().interlude!.phase === 'achats') banc.actions.fenetreValider('interlude');
}

describe('la carte du duché', () => {
  poserLEcranDeJsdom();

  it('la page s’ouvre sur la ville ; « Sortir d’Ubersreik » rend le duché, ses lieux et la ville en un symbole', () => {
    const page = document.createElement('main');
    page.dataset.theme = 'campagne';
    document.body.append(page);
    const lieux = () => new Set([...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .lieu[data-lieu]')].map((g) => g.dataset.lieu!));
    const sortie = () => page.querySelector<HTMLElement>('.gestes [data-jeu]');
    try {
      demarrer(page, stockageEnMemoire());
      page.querySelector<HTMLElement>('[data-id="observer"]')!.click();
      const voisins = CARTE.routes.flatMap((r) => [[r.a.id, r.b.id], [r.b.id, r.a.id]]).filter(([a, b]) => DE_LA_VILLE.some((p) => p.id === a) && DU_DUCHE.some((p) => p.id === b)).map(([, b]) => b);
      expect([lieux(), sortie()?.textContent], 'la ville et les bouts des routes qui en sortent').toEqual([new Set([...DE_LA_VILLE.map((p) => p.id), ...voisins]), 'Sortir d’Ubersreik']);
      sortie()!.click();
      expect([lieux(), sortie()], 'le duché').toEqual([new Set([...DU_DUCHE.map((p) => p.id), VILLE.id]), null]);
    } finally {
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
    const ids = new Set([...CARTE.places.flatMap((p) => [...(p.tenant?.faction ? [p.tenant.faction.id] : []), ...(p.compagnies ?? []).map((c) => c.faction.id)])]);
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
    expect(banc.getState().merchant!.stock.map((l) => l.id)).toEqual(expect.arrayContaining(['mule', 'cheval-de-trait', 'charrette']));
    banc.actions.fenetreChoisir('marchand', 'ajouterAuPanier', 'charrette');
    banc.actions.fenetreChoisir('marchand', 'payer', true);
    banc.actions.fenetreValider('marchand');
    banc.actions.fenetreFermer('marchand');
    const [porteur] = banc.getState().possessions;
    expect(porteur, 'la charrette du colporteur').toMatchObject({ ownerId: lui(banc).id });

    const offreDuJour = () => banc.getState().landMarket?.offers.find((o) => o.enc >= minCargoEnc());
    for (let jour = 0; jour < 14 && !offreDuJour(); jour++) {
      banc.setState((s) => ({ gameTime: s.gameTime + 24 * 60 }));
      banc.actions.ouvrirLeMarche();
      draineCascade(banc.getState);
    }
    const offre = offreDuJour()!;
    expect(acheterAuMarche(banc.getState, 'marcheDeTerre', porteur.uid, offre.cargoId, minCargoEnc())).toBeNull();
    draineCascade(banc.getState);
    const [ref] = bulkCargoRefs(banc.getState());
    expect(ref.lot).toMatchObject({ cargoId: offre.cargoId, enc: minCargoEnc() });
    banc.actions.fenetreFermer('marcheDeTerre');

    seRendre(banc, 'graustadt');
    banc.actions.ouvrirLeMarche();
    draineCascade(banc.getState);
    expect(refusDeVenteALaHalle(banc.getState(), offre.cargoId)).toBeNull();
    const avant = toBrass(bourseOf(lui(banc)));
    banc.actions.fenetreChoisir('marcheDeTerre', 'vendre', ref.lot.uid);
    trouverLAcheteur(banc.getState, () => banc.reprendreLesEnAttente(), 1, 10, 100);
    draineCascadeDifferee(banc.getState, () => banc.reprendreLesEnAttente());
    expect(bulkCargoRefs(banc.getState()), 'le lot vendu').toEqual([]);
    expect(toBrass(bourseOf(lui(banc)))).toBeGreaterThan(avant);
  }, 60_000);

  it('le hors-la-loi rejoint la bande des Buttes de Vongal', () => {
    const banc = ouvrir('hors-la-loi');
    interlude(banc, 'buttes-de-vongal');
    pratiquer(banc.getState, lui(banc).id, 'rejoindre-une-bande');
    confirmerLeTestDuFlow(banc, true, 3);
    draineCascade(banc.getState);
    expect(etablissement(banc, 'buttes-de-vongal', 'bande-de-hors-la-loi')?.membres?.map((m) => m.id)).toEqual([lui(banc).id]);
  }, 60_000);

  it('le noble fonde son domaine à Grunwächt', () => {
    const banc = ouvrir('noble');
    interlude(banc, 'grunwacht');
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', 'fonder-une-entreprise', lui(banc).id)).toBeNull();
    pratiquer(banc.getState, lui(banc).id, 'fonder-une-entreprise', { batiment: 'entreprise-domaine', apports: [[lui(banc).id, 1200]] });
    draineCascade(banc.getState);
    expect(etablissement(banc, 'grunwacht', 'entreprise-domaine')).toBeDefined();
  }, 60_000);

  it('les brigands de Vongal guettent la route de Neufaljung et tombent sur qui la passe', () => {
    const neuve = ouvrirLaPartie(1);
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

  /** La compagnie de la faction `assaillante` devant la tour de Hohewacht, tour de graine `graine`, jouée par l'IA dans ses deux camps
   *  jusqu'à la chute de la porte ou à la fin de la bataille. */
  function assautDeLaTour(assaillante: string, graine: number) {
    const neuve = ouvrirLaPartie(1);
    const save = JSON.parse(exporterLaSauvegarde(sauver(neuve, '2026-01-01T00:00:00.000Z'))) as SaveGame;
    neuve.partie.fermer();
    const garnison = save.data.compagnies!.find((c) => c.position?.lieu === 'tour-hohewacht')!;
    const bande = save.data.compagnies!.find((c) => c.faction === assaillante)!;
    const lieu = { lieu: lieuDeTest('tour-hohewacht') };
    save.data.compagnies = save.data.compagnies!.map((c) => (c === bande ? { ...c, position: lieu } : c));
    save.data.tourDeCampagne = { ...save.data.tourDeCampagne!, graine, rencontres: [{ lieu, camps: [[bande.id], [garnison.id]], fait: 0 }] };
    const o = recharger(save);
    const derivee = ouvrirLaRencontre(o, partie.contenu);
    try {
      /** Les deux battants de l'enceinte ne sont plus tous debout, bataille en cours. */
      const forcee = ({ battle }: Jeu) => !!battle && !battle.over && battle.combatants.filter((c) => c.bodyShape === 'structure').length < 2;
      const arret = jouerLesGestesAttendus(derivee, [derivee.lancement], {}, (e) => (forcee(e) ? { issue: 'porteForcee' } : e.battle?.over ? { issue: e.battle.over } : null), forcee);
      return { scene: derivee.partie.etat().scene!.id, effectifs: [bande, garnison].map((c) => c.reserve.length), issue: 'fin' in arret ? arret.fin.issue : arret };
    } finally {
      derivee.partie.fermer();
      o.partie.fermer();
    }
  }

  it('la tour de Hohewacht se prend devant son enceinte : six gobelins y sont repoussés, douze soldats en forcent la porte (MyEdO/game#7566)', () => {
    expect(assautDeLaTour('gobelins-des-forets', 23_757)).toEqual({ scene: 'plateau-enceinte-de-chateau', effectifs: [6, 6], issue: 'fuite' });
    expect(assautDeLaTour('maison-jungfreud', 31_676)).toEqual({ scene: 'plateau-enceinte-de-chateau', effectifs: [12, 6], issue: 'porteForcee' });
  }, 240_000);
});
