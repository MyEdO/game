/** Ce qu'une bande gagne à un quartier, à son matériel et à ses sacs, joué dans la campagne ouverte : l'avantage du quartier tenu, l'objet qui aide la
 *  fouille, la malepierre annoncée, les vivres mangés avant la bourse. MyEdO/game#5215 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { withBourseMoney } from '../../../src/engine/bourse';
import { activityById } from '../../../src/engine/activities';
import { cibleAtteinte } from '../../../src/engine/postesDEtape';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { fromBrass } from '../../../src/engine/money';
import { rationCount } from '../../../src/engine/provisions';
import { testValue } from '../../../src/engine/skills';
import { campEnVue, catalogueDu, entreeDe, exporterLaSauvegarde, flowFromEffects, lireSave, mondeEnVue, toBrass, type SaveGame } from '../../../src/noyau';
import { coutDeLaSemaine } from '../../../src/noyau/gages';
import { porteursEnVue } from '../../../src/noyau/interactionsDExploration';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { citeEnScene } from '../../../src/hote/citeEnScene';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { jouerLeTourDeCampagne } from '../../../src/hote/tour';
import { JEU, leverLaBande } from '../partie';
import { ouvrirLaCampagne, recharger, sauver } from './bandes.testkit';

const BANDE = 'bande-de-mordheim';
let ouverte: PartieDeLHote | undefined;
afterEach(() => { ouverte?.partie.fermer(); ouverte = undefined; });

const jouerLesOps = (o: PartieDeLHote, ops: unknown[], on: 'groupe' | 'heros' = 'groupe') =>
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on, ops: ops as GameOp[] }]) }).issue).toBe('appliquee');

/** La campagne de la bande, deux membres au groupe, seule dans une cité que nul ne tient ni ne finit, sauvée. */
let seule: SaveGame;
beforeAll(() => {
  const o = ouvrirLaCampagne(2, [BANDE]);
  leverLaBande(o, 2);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
  seule = sauver(o, '2026-12-29');
  o.partie.fermer();
  const d = seule.data as unknown as { compagnies: { id: string }[]; compagnieDuGroupe: string; tenants: unknown; campaignDoc: { narratif: object } };
  Object.assign(d, {
    compagnies: d.compagnies.filter((c) => c.id === d.compagnieDuGroupe),
    tenants: Object.fromEntries(o.partie.etat().worldMap!.places.map((p) => [p.id, null])),
    campaignDoc: { ...d.campaignDoc, narratif: { ...d.campaignDoc.narratif, clotures: [] } },
  });
}, 60_000);

/** Cette campagne rouverte, le chef de la bande à cent couronnes. */
function campagne(): PartieDeLHote {
  const lue = lireSave(exporterLaSauvegarde(seule), null, composerLeJeu(JEU.composition));
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  const o = (ouverte = recharger(lue));
  Object.assign(chef(o), withBourseMoney(chef(o), fromBrass(240 * 100), idsDeTest, catalogueDu(o.partie.etat())));
  return o;
}
const chef = (o: PartieDeLHote) => o.partie.etat().party[0]!;
/** Le quartier `lieu` passe à `faction`, `null` : à personne. */
const tenir = (o: PartieDeLHote, lieu: string, faction: string | null) => Object.assign(o.partie.etat().tenants, { [lieu]: faction && { faction: { id: faction } } });
/** Une semaine passe, la bande à son camp. */
function semaine(o: PartieDeLHote): void {
  if (!o.partie.etat().lieuOuvert) auSiege(o, 'ouvrirLeLieu');
  auSiege(o, 'ordonner', [o.partie.etat().compagnieDuGroupe, { verbe: 'tenir' }]);
  jouerLeTourDeCampagne(o, JEU, { choisir: choisirSansJoueur });
}

describe('la bande entre dans un quartier qu’elle tient (MyEdO/game#5215)', () => {
  it('qui tient un service s’y voit dès l’entrée, sans le chercher, à la première visite comme à la suivante', () => {
    const o = campagne(), etat = () => o.partie.etat(), camp = etat().worldMap!.places.find((p) => p.id === 'bourg')!.id;
    const ouverts = etat().worldMap!.places.filter((p) => p.site && p.services?.length);
    const passer = (lieu: string) => {
      auSiege(o, 'passerChezSoi', [etat().compagnieDuGroupe, lieu as never]);
      if (etat().lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    };
    const caches = ouverts.flatMap(({ id, scene }) => {
      tenir(o, id, BANDE);
      return [1, 2].flatMap((visite) => {
        passer(id);
        expect(etat().scene!.id).toBe(scene.id);
        const vus = porteursEnVue(etat()).map((p) => p.id), ouvre = campEnVue(etat())!.lieux.find((l) => l.id === id)!.ouvertures.map((x) => x.id);
        const gens = etat().scene!.entities.filter((e) => e.etablissement && ouvre.includes(e.etablissement.id) && !vus.includes(e.id)).map((e) => `${id}, visite ${visite} : ${e.id}`);
        passer(camp);
        return gens;
      });
    });
    expect(caches).toEqual([]);
  }, 60_000);
});

describe('l’avantage d’un quartier tenu (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('la place des Exécutions vaut +20 en Perception à toute la bande, la même chose la semaine d’après, et plus rien une fois perdue', () => {
    const o = campagne();
    const perceptions = () => o.partie.etat().party.map((h) => testValue(h, { skill: { id: 'perception' } } as never, undefined, catalogueDu(o.partie.etat())));
    const avant = perceptions();
    tenir(o, 'executions', BANDE);
    semaine(o);
    expect(perceptions()).toEqual(avant.map((v) => v + 20));
    semaine(o);
    expect(perceptions(), 'sans cumul').toEqual(avant.map((v) => v + 20));
    tenir(o, 'executions', null);
    semaine(o);
    semaine(o);
    expect(perceptions(), 'perdue').toEqual(avant);
  }, 120_000);

  it('l’arène entraîne chacun de 10 PX de plus que la semaine survécue', () => {
    const o = campagne();
    const px = () => o.partie.etat().party.map((h) => h.xp ?? 0);
    const gagnes = () => { const avant = px(); semaine(o); return px().map((x, i) => x - avant[i]!); };
    const sans = gagnes();
    expect(Math.max(...sans), 'une semaine survécue').toBe(50);
    tenir(o, 'amphitheatre', BANDE);
    expect(gagnes()).toEqual(sans.map((x) => x + (x === 50 ? 10 : 5)));
  }, 120_000);
});

describe('le matériel et la fouille (MyEdO/game#5215)', () => {
  const cible = (o: PartieDeLHote, activite: string) => cibleAtteinte(chef(o), activityById(activite as never, catalogueDu(o.partie.etat()))!, catalogueDu(o.partie.etat()));

  it.each([['lanterne', 'fouiller-la-demeure'], ['carte-de-mordheim', 'fouiller-la-demeure'], ['pendule-de-sourcier', 'fouiller-la-demeure'], ['corde-et-grappin', 'ouvrir-la-cave'], ['pied-de-biche', 'ouvrir-la-cave']])(
    '« %s » dans le sac d’un héros aide à « %s », un second n’y ajoute rien', (objet, activite) => {
      const o = campagne();
      const donner = () => jouerLesOps(o, [{ op: 'giveTrapping', objet: { id: objet } }], 'heros');
      const avant = cible(o, activite);
      donner();
      const avec = cible(o, activite);
      expect(avec).toBeGreaterThan(avant);
      donner();
      expect(cible(o, activite)).toBe(avec);
    });
});

/** Les pastilles de la fiche du quartier `lieu`, par titre, et ses signes sur la carte. */
function pastilles(o: PartieDeLHote, lieu: string) {
  const cite = citeEnScene(o.partie.etat(), mondeEnVue(o.partie.etat())!, lieu)!;
  return { fiche: Object.fromEntries(cite.choisi.atouts.map((a) => [a.titre, a.liste.map((x) => [x.nom, x.valeur].filter(Boolean).join(' : '))])), signes: cite.lieux.find((l) => l.id === lieu)!.signes };
}

describe('les pastilles d’un quartier (MyEdO/game#5215)', () => {

  it('la fiche dit ce qu’on y gagne, ses effets et ses dangers ; la carte en garde les signes qui le distinguent (EDOC 098 l.46)', () => {
    const o = campagne();
    for (const lieu of ['porte-sud', 'pont']) tenir(o, lieu, BANDE);
    expect(pastilles(o, 'executions')).toEqual({
      fiche: { 'Sur place': ['Personne en vue'], 'À la fouille': [expect.stringMatching(/^Malepierre/)], 'À gagner, en le tenant': [expect.stringMatching(/^Argent : .* par semaine$/), expect.stringMatching(/^Toute la bande : .*20.*Perception/)], 'De là, on atteint': [expect.any(String)] },
      signes: [{ icone: 'ressource/bourse', mal: false }, { icone: 'interface/etoile', mal: false }],
    });
    const fosse = pastilles(o, 'fosse');
    expect(fosse.fiche['Effets du lieu']).toEqual(['Magie noire : +3 DR pour la rassembler']);
    expect(fosse.fiche.Dangers).toEqual(['Corruption : chaque semaine tenue', 'Les Sœurs de Sigmar : un ennemi de plus', 'Les répurgateurs : un ennemi de plus']);
    expect(fosse.signes).toEqual(expect.arrayContaining([{ icone: 'magie/puissance', mal: false }, { icone: 'navigation/mutation', mal: true }]));
  });

  it('y aller annonce les chances d’y trouver un éclat, plus hautes après une victoire', () => {
    const o = campagne();
    expect(pastilles(o, 'porte-sud').fiche['À la fouille']).toEqual(['Malepierre (brute) : 10 %, 20 % après une victoire']);
  });

  it('qui lance des Sorts y lit aussi que ses ratés deviennent graves (CRB 070 l.127-129)', () => {
    const o = campagne();
    expect(pastilles(o, 'executions').fiche.Dangers).toBeUndefined();
    Object.assign(chef(o), { spells: ['flechette'] });
    expect(pastilles(o, 'executions').fiche.Dangers).toEqual(['Sorts ratés : un petit raté devient grave']);
  });

  it('le Sorcier Eshin recruté porte son éclat, sans lequel un skaven perd 4 DR (CRB 070 l.139)', () => {
    const fiche = entreeDe('creatures', 'sorcier-eshin', catalogueDu(campagne().partie.etat()));
    expect(fiche?.trappings?.map((x) => ('id' in x ? x.id : null))).toContain('malepierre-brute');
  });
});

describe('les vivres de la bande (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('elle mange ses sacs d’abord : la semaine annoncée ne compte que les jours qu’ils ne tiennent pas, et nul n’a faim', () => {
    const o = campagne();
    const cout = () => toBrass(coutDeLaSemaine(o.partie.etat())!);
    const sansVivres = cout();
    expect(sansVivres).toBeGreaterThan(0);
    jouerLesOps(o, [{ op: 'giveTrapping', objet: { id: 'ration' }, count: 6 }], 'heros');
    const annonce = cout();
    expect(annonce).toBeLessThan(sansVivres);
    const rations = () => rationCount(chef(o), catalogueDu(o.partie.etat())), avant = rations();
    semaine(o);
    expect(rations()).toBeLessThan(avant);
    expect(o.partie.etat().party.map((h) => h.hunger?.days ?? 0)).toEqual(o.partie.etat().party.map(() => 0));
  }, 120_000);
});
