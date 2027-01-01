/** Décisions rendues par l'écran de la vraie colonie de Lustrie. MyEdO/game#5236, #5481, #6503 */
import { expect, it, onTestFinished } from 'vitest';
import { factions } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { creerPartie } from '../noyau/partie';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { scenario } from '../scenes/test-scenarios/colonie-de-lustrie';
import { tirerSansEffet } from '../noyau/interlude.testkit';
import { premierTour } from '../noyau/tourDeCampagne/reglage';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { domainesDeLaPartie } from './domaines';
import type { Bouton, Choix, Entite, Formulaire } from './elements';
import { envoyerLIntention, intentionDuGeste, lireGeste } from './geste';
import { etatInitialDuJeu } from '../noyau/etatInitial';

const soldat = 'soldat-de-test';

function dansLaColonie() {
  const partie = creerPartie(etatInitialDuJeu(), {
    graine: 7, catalogue: catalogueDuBanc(), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {},
  });
  onTestFinished(() => partie.fermer());
  const get = partie.etat;
  partie.lancer(lancementDuScenario(scenario, idsDeTest, get().catalogue));
  tirerSansEffet(get);
  partie.envoyer({ type: 'fenetreValider', args: ['interlude'] });

  const corps = () => {
    const s = get();
    const p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, p, fenetreADessiner(s), null, null, [])['fenetre.corps'];
  };
  const elements = () => corps().find((x): x is Entite => x.type === 'entite' && x.id === 'repit/' + soldat)!.elements;
  const jouer = (jeu: unknown) => envoyerLIntention(partie, intentionDuGeste(get(), lireGeste(jeu)));
  const clic = (b: Bouton) => {
    expect(b.refus, b.libelle).toBeNull();
    jouer(b.jeu);
  };
  const choisir = (axe: string, valeur?: string) => {
    const c = elements().find((x): x is Choix => (x.type === 'choix' || x.type === 'liste') && x.id === axe)!;
    const bouton = c.valeurs.find((v) => !v.refus && (valeur === undefined || ('type' in v.jeu && v.jeu.args[2] === valeur)))!;
    clic(bouton);
    return bouton.libelle;
  };
  const regler = (axe: string, montant: number) => {
    const f = elements().find((x): x is Formulaire => x.type === 'formulaire' && x.id === axe + '/' + soldat)!;
    const args = f.champs.map((c) => {
      if (c.type === 'fixe') return c.valeur;
      if (c.type !== 'saisieNombre') throw new Error(c.type);
      expect(montant).toBeGreaterThanOrEqual(c.min);
      expect(montant).toBeLessThanOrEqual(c.max);
      return montant;
    });
    expect(args).toEqual(['interlude', axe, montant, soldat]);
    jouer({ type: f.verbe, args });
  };
  const pratiquer = () => clic(elements().find((x): x is Bouton => x.type === 'bouton' && x.id === 'pratiquer')!);
  return { get, corps, choisir, regler, pratiquer };
}

it('le soldat choisit son bateau et le Bois à fournir depuis ses activités (Lustria 88 l.43-52)', () => {
  const { get, corps, choisir, regler, pratiquer } = dansLaColonie();
  const [colonie] = domainesDeLaPartie(get());
  expect(colonie).toMatchObject({ ici: true, colonie: { ravitaillement: 0, stocks: [], paliers: [], menaces: [] }, nom: 'Colonie' });
  expect(colonie.etablissements).toHaveLength(8);
  expect(colonie.etablissements.every((x) => x.faits.some((f) => f.valeur === 'En fonction'))).toBe(true);
  const port = colonie.etablissements.find((e) => e.sorte === 'Port de colonie')!;
  expect(port.faits).toContainEqual({ libelle: 'Importation', valeur: 'Importer 10 Bois' });
  // L’exportation du bois requiert une coque à flot.
  expect(port.faits.some((f) => f.valeur === 'Exporter 10 Bois')).toBe(false);
  expect(corps().some((x) => x.id === 'domaine/' + colonie.id)).toBe(true);
  choisir('activite', 'construction-navale');
  choisir('possession', 'barque-fluviale');
  regler('montant', 0);
  pratiquer();
  expect(get().possessions).toContainEqual(expect.objectContaining({ ownerId: soldat, vehicleId: 'barque-fluviale' }));
});

it('la colonie dit ce que demande sa croissance, et la ruine qui la menace (Lustria 86 l.64, l.98 ; Lustria 87 l.15)', () => {
  const s = dansLaColonie().get();
  const lieu = s.worldMap!.places[0];
  const reste = (services: typeof lieu.services, ruine = false, tour: Partial<typeof s> = {}) => domainesDeLaPartie({
    ...s, ...tour, worldMap: { ...s.worldMap!, places: [{ ...lieu, services }] }, ruinesAnnoncees: ruine ? { [lieu.id]: true } : {},
  })[0].colonie!;
  expect([reste(lieu.services).paliers, reste(lieu.services).menaces]).toEqual([[], []]);
  const naissante = reste(lieu.services!.slice(0, 2), true);
  expect(naissante.paliers.map((p) => [p.libelle, p.mesure])).toEqual([['Pour une Taille de 2', [2, 5]], ['Pour une Richesse de 2', null]]);
  expect(naissante.paliers.map((p) => p.valeur)).toEqual([
    '5 structures (2 bâties)',
    '3 structures parmi Port de colonie, Monument, Lieu de divertissement (0 bâtie), ou un mécène et 2 structures parmi Port de colonie, Monument, Lieu de divertissement (0 bâtie)',
  ]);
  expect(naissante.menaces).toEqual(['La ruine de la colonie est annoncée.']);
  const auTour = { tourDeCampagne: premierTour(s.gameTime, 7), entreDeuxAventures: { ouverte: s.gameTime, modificateurs: [], perHero: {} } };
  expect(reste(lieu.services, true, auTour).menaces).toEqual([expect.stringMatching(/^La ruine de la colonie est annoncée\. Vous avez jusqu’au .+\.$/)]);
});

it('la colonie dit que le groupe n’en tient plus le siège bâti, sa réputation perdue (Lustria 86 l.100)', () => {
  const s = dansLaColonie().get();
  const lieu = s.worldMap!.places[0];
  const menaces = (sans: readonly string[], tenant: typeof s.tenants[string] = { compagnie: { id: s.compagnieDuGroupe } }) => domainesDeLaPartie({
    ...s, tenants: { [lieu.id]: tenant }, worldMap: { ...s.worldMap!, places: [{ ...lieu, services: lieu.services!.filter((x) => !sans.includes(x.kind.id)) }] },
  })[0].colonie!.menaces;
  const REPUTATION = ['port-de-colonie', 'monument', 'lieu-de-divertissement'];
  expect(menaces([])).toEqual([]);
  expect(menaces(REPUTATION)).toEqual([expect.stringContaining('Des rivaux viendront la prendre')]);
  expect(menaces([...REPUTATION, 'capitole']), 'sans siège').toEqual([]);
  expect(menaces(REPUTATION, { faction: { id: factions[0].id } }), 'à d’autres').toEqual([]);
});

it('une Entreprise fondée à crédit au comptoir expose sa dette, ses investisseurs et sa source (ADE3 06-07, 10)', () => {
  const { get, choisir, regler, pratiquer } = dansLaColonie();
  choisir('activite', 'fonder-une-entreprise');
  choisir('batiment', 'entreprise-coursiers');
  regler('apport', 240);
  const [creancier] = choisir('creancier').split(', ');
  pratiquer();
  const entreprise = domainesDeLaPartie(get())[0].etablissements.find((e) => e.entreprise)!;
  expect(entreprise.sorte).toBe('Service de coursiers');
  expect(Object.fromEntries(entreprise.faits.map((f) => [f.libelle, f.valeur]))).toMatchObject({
    Créancier: creancier, Soldat: '1 CO', Dette: '9 CO', Intérêts: '10/–', Impayés: '0',
    'Livraisons à pied': 'Bronze 4',
  });
});
