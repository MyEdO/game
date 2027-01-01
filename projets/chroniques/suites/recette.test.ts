/** La recette du projet chroniques (MyEdO/game#5585) : les deux premiers tours de campagne à la graine 1 donnent des
 *  marches, des rencontres de lieu et de route, et des prises ; la partie sauvée puis rechargée par son point d'entrée rejoue le tour
 *  suivant à l'identique de la partie qui ne l'a pas été ; des héros sont pris avec de la contrebande (MyEdO/game#7473). */
import { afterAll, describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave, toBrass, totalDesBourses } from '../../../src/noyau';
import { provenanceDesNavires } from '../../../src/noyau/planDeNavire';
import { isObjet } from '../../../src/engine/structures';
import { jouerLeCombat } from '../../../src/hote/combat';
import { rencontresDuTour } from '../../../src/hote/partieDeCampagne';
import { ouvrirLaRencontre } from '../../../src/hote/tour';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { ENC, enContrebande } from '../../../src/contrebande.testkit';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie, recharger, sauver } from '../partie';
import { contenu } from '../contenu';
import { idDuTest } from '../../../src/noyau/testDeScene.testkit';

const DATE = '2026-01-01T00:00:00.000Z';

/** Les compagnies de l'IA de `o` et leur position. */
const positions = (o: PartieAuGroupe) =>
  structuredClone(o.partie.etat().compagnies.filter((c) => c.pilotage).map(({ id, position }) => ({ id, position })));
/** Ce que le monde de `o` garde d'un tour : compagnies, tenants, tour, date et prochain id. */
const etatDuMonde = (o: PartieAuGroupe) => {
  const { compagnies, tenants, tourDeCampagne, gameTime, prochainId } = o.partie.etat();
  return structuredClone({ compagnies, tenants, tourDeCampagne, gameTime, prochainId });
};

const ouvrir = ouvrirAuDepartRetenu(partie), o = ouvrir(1);
afterAll(() => o.partie.fermer());

describe('recette du projet chroniques (MyEdO/game#5585)', () => {
  it('deux tours à la graine 1 : des marches, des rencontres de lieu et de route résumées sans combat, des prises', () => {
    const depart = positions(o);
    const rencontres = [jouerLeTour(o), jouerLeTour(o)].flatMap(rencontresDuTour);
    expect(o.partie.etat().tourDeCampagne?.numero, 'deux tours clos').toBe(3);
    const marchees = positions(o).filter((c, i) => JSON.stringify(c.position) !== JSON.stringify(depart[i].position));
    expect(marchees.length, 'des compagnies ont marché').toBeGreaterThan(0);
    expect(rencontres.filter((r) => 'lieu' in r.ou).length, 'une rencontre de lieu').toBeGreaterThan(0);
    expect(rencontres.filter((r) => 'entre' in r.ou).length, 'une rencontre de route').toBeGreaterThan(0);
    expect(rencontres.every((r) => r.combat === null), 'aucune ne se joue : personne n’en tient une compagnie (MyEdO/game#5982)').toBe(true);
    expect(Object.keys(o.partie.etat().tenants).length, 'des lieux pris').toBeGreaterThan(0);
  }, 180_000);

  it('sauvée puis rechargée, la partie rejoue le tour suivant à l’identique de la partie qui ne l’a pas été', () => {
    const lue = lireSave(exporterLaSauvegarde(sauver(o, DATE)), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = recharger(lue);
    try {
      expect(etatDuMonde(rechargee), 'le monde rechargé').toEqual(etatDuMonde(o));
      expect(jouerLeTour(rechargee), 'le même journal, rencontres comprises').toEqual(jouerLeTour(o));
      expect(etatDuMonde(rechargee), 'le même monde').toEqual(etatDuMonde(o));
    } finally {
      rechargee.partie.fermer();
    }
  }, 180_000);

  it('trois tours joués, la patrouille routière soigne ses chevaux, et chaque compagnie de l’IA a joué le jour qui s’achève (MyEdO/game#6407, #5885)', () => {
    const { possessions, compagnies, gameTime } = o.partie.etat();
    const cavaliers = new Set(compagnies.filter((c) => c.faction === 'service-imperial-des-patrouilleurs-routiers').flatMap((c) => c.reserve.filter(({ heros }) => !heros.dead).map(({ heros }) => heros.id)));
    const chevaux = possessions.flatMap((p) => (p.nature === 'bete' && cavaliers.has(p.ownerId) ? [p.corps] : []));
    expect(chevaux.length, 'des chevaux à la patrouille').toBeGreaterThan(0);
    expect(chevaux.filter((c) => c?.hunger || c?.conditions?.length), 'négligés ou épuisés').toEqual([]);
    expect(compagnies.filter((c) => c.pilotage && gameTime - c.pilotage.dernierTour >= 2 * contenu.profilsDeCompagnie[c.pilotage.profil].periode).map((c) => c.id), 'en retard d’un tour').toEqual([]);
  });
});

/** Les ponts d'une barge à flot, au-dessus de sa cale (`vehicles.json › barge-fluviale › ponts`). */
const PONT_PRINCIPAL = 1;
const PONT_SUPERIEUR = 2;

describe('l’embuscade d’une route fluviale (MyEdO/game#6461)', () => {
  it('sur le fleuve, deux barges posées par leurs ponts, chaque camp sur le pont de la sienne, trois grappins, et le combat mené à son issue', () => {
    const monde = ouvrir(1);
    const s = monde.partie.etat();
    const route = s.worldMap!.routes.find((r) => r.voie?.id === 'fluvial' && r.ambush?.scene.id === 'combat-fleuve')!;
    const [patrouille, pirates] = ['patrouille-fluviale-imperiale', 'pirates-des-rivieres'].map((f) => s.compagnies.find((c) => c.faction === f)!.id);
    const save = sauver(monde, DATE);
    monde.partie.fermer();
    const tour = save.data.tourDeCampagne!;
    const designe = (id: string) => ({ id, nom: id });
    const fait = save.data.lignesAuJournal;
    const enRoute = { ...save, data: { ...save.data,
      compagnies: save.data.compagnies.flatMap((c) => (c.id === patrouille || c.id === pirates ? [{ ...c, position: null }] : c.pilotage ? [] : [c])),
      lignesAuJournal: fait + 1,
      faitsDuTour: [...save.data.faitsDuTour, { rang: fait, fait: { numero: tour.numero, genre: 'rencontre' as const, route: [designe(route.a.id), designe(route.b.id)] as const, idDeRoute: route.id, minute: 60, camps: [[designe(patrouille)], [designe(pirates)]] as const } }],
      tourDeCampagne: { ...tour, rencontres: [{ route: route.id, minute: 60, camps: [[patrouille], [pirates]] as [string[], string[]], fait }] } } };
    const o = recharger(enRoute);
    const d = ouvrirLaRencontre(o, contenu);
    try {
      const { battle, scene, catalogue } = d.partie.etat();
      const { cases, flottaison } = provenanceDesNavires(scene!, catalogue);
      expect([...new Set(flottaison.values())].sort(), 'les deux barges posées par leurs ponts').toEqual(['barge-adverse', 'barge-du-groupe']);
      const posDe = (id: string) => battle!.combatants.find((c) => c.id === id)!.pos!;
      const bordDe = (id: string) => cases.get(`${posDe(id).x},${posDe(id).y},${posDe(id).z ?? 0}`);
      const camp = (compagnie: string) => s.compagnies.find((c) => c.id === compagnie)!.reserve.map((m) => m.heros.id).filter((id) => battle!.combatants.some((c) => c.id === id));
      const pontDe = (id: string) => [bordDe(id), posDe(id).z];
      expect(camp(patrouille).map(pontDe), 'le groupe sur le pont supérieur de sa barge').toEqual(camp(patrouille).map(() => ['barge-du-groupe', PONT_SUPERIEUR]));
      expect(camp(pirates).map(pontDe), 'l’adversaire sur le pont principal de la sienne').toEqual(camp(pirates).map(() => ['barge-adverse', PONT_PRINCIPAL]));
      expect(battle!.amarrages!.flatMap((a) => a.cordes.map(({ lanceur }) => [a.coque, a.cible, lanceur])), 'trois lignes de grappin').toEqual(
        [1, 2, 3].map((i) => ['barge-adverse', 'barge-du-groupe', `marinier-adverse-${i}`]));
      expect(battle!.combatants.filter(isObjet).map((c) => bordDe(c.id)), 'les cordes sur la barge du groupe').toEqual(['barge-du-groupe', 'barge-du-groupe', 'barge-du-groupe']);
      const { issue, pas } = jouerLeCombat(d, [d.lancement]);
      expect(issue, 'le combat mené à son issue').not.toBe('impasse');
      expect(pas.length, 'joué pas à pas').toBeGreaterThan(0);
    } finally {
      d.partie.fermer();
      o.partie.fermer();
    }
  }, 120_000);
});

describe('la contrebande par les gestes du jeu (MyEdO/game#7473)', () => {
  sousLaCadence('manuel');

  it('du métal acheté sous le manteau à Weissbruck, trouvé à Altdorf : plaidé, l’amende payée, il est en règle', () => enContrebande(partie, 'weissbruck', (c) => {
    c.entrerALaHalle(100, 100);
    c.acheterAuMilieu();
    expect(c.voyager('fleuve-altdorf-weissbruck', 'altdorf', 'barge-fluviale'), 'le contrôle d’Altdorf').toBe(true);
    c.etreFouille(100);
    c.trancher('oui');
    c.geste('jetLancer', 'cascade', idDuTest(c.etat()));
    c.geste('jetImposerLeResultat', 'cascade', 1, idDuTest(c.etat()));
    c.geste('jetValider', 'cascade');
    const avant = toBrass(totalDesBourses(c.etat().party));
    c.trancher('oui');
    const amende = avant - toBrass(totalDesBourses(c.etat().party));
    expect(c.reposer()).toBe(false);
    c.entrerALaHalle(100, 100);
    const [lot] = c.marche().cargaison[0].lots;
    expect(lot).toMatchObject({ cargo: 'metal', nature: 'Taxée, courante', enRegle: true, enc: ENC });
    expect(amende, 'un dixième de la cargaison').toBe((ENC * toBrass(lot.prixParEnc)) / 10);
  }), 180_000);
});
