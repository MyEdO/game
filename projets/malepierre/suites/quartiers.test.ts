/** Ce qu'une bande gagne à un quartier, à son matériel et à ses sacs, joué dans la campagne ouverte : l'avantage du quartier tenu, l'objet qui aide la
 *  fouille, la malepierre annoncée, les vivres mangés avant la bourse. MyEdO/game#5215 */
import { poserLInventaire } from '../../../src/engine/items/pose';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { withBourseMoney } from '../../../src/engine/bourse';
import { activityById } from '../../../src/engine/activities';
import { combattantDeTest } from '../../../src/engine/combattantDeTest.testkit';
import { opsAuxFaces } from '../../../src/engine/opsAuxDes.testkit';
import { contratDe } from '../../../src/engine/gages';
import { cibleAtteinte } from '../../../src/engine/postesDEtape';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { fromBrass } from '../../../src/engine/money';
import { rationCount } from '../../../src/engine/provisions';
import { augmentationsDe, testValue } from '../../../src/engine/skills';
import {
  campEnVue,
  catalogueDu,
  entreeDe,
  exporterLaSauvegarde,
  flowFromEffects,
  lireSave,
  mondeEnVue,
  toBrass,
  totalDesBourses,
  type SaveGame,
} from '../../../src/noyau';
import { changer, faireRapporter } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { prixDesExemplaires } from '../../../src/noyau/coursDesBiens';
import { coutDeLaSemaine } from '../../../src/noyau/gages';
import { porteursEnVue } from '../../../src/noyau/interactionsDExploration';
import type { Jeu } from '../../../src/noyau/etat';
import { fouilleAVenir } from '../../../src/noyau/sites';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { citeEnScene } from '../../../src/hote/citeEnScene';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { t } from '../../../src/i18n';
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
  const o = ouvrirLaCampagne(1, [BANDE]);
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
    const cat = catalogueDu(o.partie.etat()), perception = { id: 'perception' } as never;
    /** La valeur de Perception de chacun, ce que ses PX de la semaine lui ont acheté ôté. */
    const perceptions = () => o.partie.etat().party.map((h) => testValue(h, { skill: perception }, undefined, cat) - augmentationsDe(h, perception, cat) - (h.charAdvances?.initiative ?? 0));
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

  it('l’arène entraîne chacun de 20 PX de plus que la semaine survécue', () => {
    const o = campagne();
    const px = () => o.partie.etat().party.map((h) => h.xpGagnes ?? 0);
    const gagnes = () => { const avant = px(); semaine(o); return px().map((x, i) => x - avant[i]!); };
    const sans = gagnes();
    expect(Math.max(...sans), 'une semaine survécue').toBe(100);
    tenir(o, 'amphitheatre', BANDE);
    expect(gagnes()).toEqual(sans.map((x) => x + (x === 100 ? 20 : 10)));
  }, 120_000);

  /** Le quartier `lieu` passe à la bande et lui rapporte ce qu'il vaut une semaine. */
  const rapporter = (o: PartieDeLHote, lieu: string) => { tenir(o, lieu, BANDE); faireRapporter(o.partie, lieu); jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null); };
  const auLieu = (o: PartieDeLHote, id: string) => o.partie.etat().worldMap!.places.find((p) => p.id === id)!;
  const des = (o: PartieDeLHote) => fouilleAVenir(o.partie.etat(), auLieu(o, 'fosse'), o.partie.etat().compagnieDuGroupe)!.des;
  /** Le nombre de fois sur vingt campagnes où `lieu`, préparé par `avant`, laisse `apres` vrai. */
  const surVingt = (lieu: string, avant: (o: PartieDeLHote) => void, apres: (o: PartieDeLHote) => boolean) => {
    const o = campagne(), { party } = o.partie.etat();
    return Array.from({ length: 20 }, () => {
      changer(o.partie, { party: structuredClone(party) });
      avant(o);
      rapporter(o, lieu);
      return apres(o);
    }).filter(Boolean).length;
  };

  it('les Exécutions et le Quartier Pauvre donnent chacun un dé de fouille de plus, la bande entière n’en valant qu’un', () => {
    const o = campagne(), avant = des(o);
    rapporter(o, 'executions');
    expect(des(o)).toBe(avant + 1);
    rapporter(o, 'quartier-pauvre');
    expect(des(o)).toBe(avant + 2);
  });

  it('le Roc fait payer un cinquième de plus chaque éclat vendu', () => {
    const o = campagne(), prix = () => prixDesExemplaires(o.partie.etat(), o.partie.etat().compagnieDuGroupe, 'malepierre-brute' as never, 1)!;
    const avant = prix();
    rapporter(o, 'roc');
    expect(prix()).toBe(Math.round(avant * 1.2));
  });

  it('le Temple de Sigmar guérit une séquelle, et le Temple de Morr relève un mort de la semaine, chacun une fois sur trois', () => {
    const boite = (o: PartieDeLHote) => { chef(o).traumas = [{ id: 't', traumaId: 'fracture-jambe-mineure', localisation: 'jambeG', kind: 'fracture' }] as never; };
    const gueris = surVingt('temple-de-sigmar', boite, (o) => !chef(o).traumas?.length);
    const second = (o: PartieDeLHote) => o.partie.etat().party[1]!;
    const releves = surVingt('temple-de-morr', (o) => Object.assign(second(o), { dead: true, mortNotifiee: true, deces: { a: o.partie.etat().gameTime - 60 } }), (o) => !second(o).dead);
    for (const n of [gueris, releves]) { expect(n).toBeGreaterThan(1); expect(n).toBeLessThan(15); }
    expect(surVingt('temple-de-morr', (o) => Object.assign(second(o), { dead: true, mortNotifiee: true, deces: { a: o.partie.etat().gameTime - 30_000 } }), (o) => !second(o).dead), 'mort d’il y a trois semaines').toBe(0);
  });

  it('les Geôles rendent à la bande les siens que l’on garde ailleurs', () => {
    const o = campagne(), [, pris] = o.partie.etat().party, { compagnieDuGroupe: compagnie, gameTime: depuis } = o.partie.etat();
    changer(o.partie, (s) => ({
      party: s.party.filter((h) => h.id !== pris!.id),
      detenus: [{ heros: pris!, compagnie, lieu: { lieu: 'fosse' }, geole: 'poste', gravite: 'mineur', depuis, captif: { gardien: compagnie } }] as never,
    }));
    rapporter(o, 'geoles');
    expect([o.partie.etat().detenus, o.partie.etat().party.map((h) => h.id)]).toEqual([[], expect.arrayContaining([pris!.id])]);
  });

  it('le Quartier Riche donne à chaque trouvaille sa plus haute valeur', () => {
    const o = campagne(), or = () => toBrass(totalDesBourses(o.partie.etat().party)), avant = or();
    rapporter(o, 'quartier-riche');
    const recu = or() - avant;
    (o.partie.etat() as unknown as Jeu).entrerAuSite('maison-du-preteur' as never);
    auSiege(o, 'fouillerLeSite', [chef(o).id, 'forcer-la-caisse-du-preteur']);
    expect((or() - avant - recu) / 240).toBe(12);
  });
});

describe('le matériel et la fouille (MyEdO/game#5215)', () => {
  const cible = (o: PartieDeLHote, activite: string) => cibleAtteinte(chef(o), activityById(activite as never, catalogueDu(o.partie.etat()))!, catalogueDu(o.partie.etat()));

  it.each([['lanterne', 'fouiller-la-demeure'], ['pendule-de-sourcier', 'fouiller-la-demeure'], ['corde-et-grappin', 'ouvrir-la-cave'], ['pied-de-biche', 'ouvrir-la-cave']])(
    '« %s » dans le sac d’un héros aide à « %s », un second n’y ajoute rien', (objet, activite) => {
      const o = campagne();
      Object.assign(chef(o), { characteristics: { ...chef(o).characteristics, initiative: 38, force: 38 }, items: chef(o).items!.filter((i) => i.trappingId !== objet) });
      const donner = () => jouerLesOps(o, [{ op: 'giveTrapping', objet: { id: objet } }], 'heros');
      const avant = cible(o, activite);
      donner();
      const avec = cible(o, activite);
      expect(avec).toBeGreaterThan(avant);
      donner();
      expect(cible(o, activite)).toBe(avec);
    });

  it('le plan des catacombes vaut un dé de plus à chaque fouille tant que la bande le garde, un second n’y ajoute rien', () => {
    const o = campagne(), des = () => fouilleAVenir(o.partie.etat(), o.partie.etat().worldMap!.places.find((p) => p.id === 'fosse')!, o.partie.etat().compagnieDuGroupe)!.des;
    const avant = des(), donner = () => jouerLesOps(o, [{ op: 'giveTrapping', objet: { id: 'plan-des-catacombes' } }], 'heros');
    for (let n = 0; n < 2; n++) {
      donner();
      for (const { uid } of chef(o).items!.filter((i) => i.trappingId === 'plan-des-catacombes' && !i.equipped)) o.partie.etat().equiperLObjet(uid, true);
      expect(des()).toBe(avant + 1);
    }
    for (const h of o.partie.etat().party) poserLInventaire(h, (h.items ?? []).filter((i) => i.trappingId !== 'plan-des-catacombes'));
    expect(des()).toBe(avant);
  });

  it('la Descente dans la Fosse garde un homme sur trois, les autres en remontent deux à sept éclats ; le Culte des Possédés, toujours sept', () => {
    const catalogue = composerLeJeu(JEU.composition), { flow } = activityById('descente-dans-la-fosse' as never, catalogue)!;
    if (flow?.kind !== 'si') throw new Error('la Descente se lit selon la faction');
    const descend = (branche: typeof flow.alors, face: number, eclats = 0) => {
      if (branche.kind !== 'effet' || branche.effet.type !== 'ops') throw new Error('la Descente se joue en ops');
      const c = combattantDeTest({ items: [] });
      opsAuxFaces(c, branche.effet.ops, { idNeuf: idsDeTest, auteurId: null, catalogue }, (de) => (de.plus ? eclats : face));
      return c.dead ? 'mort' : (c.items ?? []).filter((i) => i.trappingId === 'malepierre-brute').reduce((n, i) => n + (i.qty ?? 1), 0);
    };
    expect([descend(flow.sinon!, 1, 2), descend(flow.sinon!, 2, 7), descend(flow.sinon!, 3, 2), descend(flow.sinon!, 6, 7)]).toEqual(['mort', 'mort', 2, 7]);
    expect(descend(flow.alors, 1)).toBe(7);
  });
});

/** Ce que vaut le quartier `lieu` sur sa fiche, sans qui s'y trouve ni ce qui s'y joue, et ses signes sur la carte. */
function pastilles(o: PartieDeLHote, lieu: string) {
  const cite = citeEnScene(o.partie.etat(), mondeEnVue(o.partie.etat())!, lieu)!;
  const valeur = cite.choisi.lignes.filter((x) => !/cette semaine$|peut rentrer/.test(x.dit ?? ''));
  return { fiche: valeur.map((x) => [x.nom, x.dit].filter(Boolean).join(' : ')), signes: cite.lieux.find((l) => l.id === lieu)!.signes };
}

describe('ce que vaut un quartier (MyEdO/game#5215)', () => {
  const RATES = 'Sorts ratés plus graves : un petit raté devient grave';

  it('la fiche dit ce qu’on y gagne, ses effets et ses dangers ; la carte en garde les signes qui le distinguent (EDOC 098 l.46)', () => {
    const o = campagne();
    for (const lieu of ['porte-sud', 'pont']) tenir(o, lieu, BANDE);
    expect(pastilles(o, 'executions')).toEqual({
      fiche: [expect.stringMatching(/^\p{Lu}.*20.*Perception/u), expect.stringMatching(/couronnes? : chaque semaine$/)],
      signes: [{ icone: 'ressource/bourse', mal: false }, { icone: 'interface/etoile', mal: false }],
    });
    const fosse = pastilles(o, 'fosse');
    expect(fosse.fiche.slice(-4)).toEqual([expect.stringMatching(/^Magie noire \+3 : \+3 DR/), expect.stringMatching(/^Corruption : .* chaque semaine tenue$/), `Contre vous : les Sœurs de Sigmar : ${t('ecran.cite.danger.ennemi')}`, `Contre vous : les répurgateurs : ${t('ecran.cite.danger.ennemi')}`]);
    expect(fosse.signes).toEqual(expect.arrayContaining([{ icone: 'scenario/magie', mal: false }, { icone: 'creature/oeil-du-chaos', mal: true }]));
  });

  it('y aller annonce les dés de la fouille, un de plus après une victoire ; la fiche, ce qu’un quartier riche y ajoute', () => {
    const o = campagne();
    expect(citeEnScene(o.partie.etat(), mondeEnVue(o.partie.etat())!, 'porte-sud')!.choisi.gestes.find((g) => g.id === 'sortir')?.dit).toMatch(/Fouille : (\d) dés?, (?!\1)\d après une victoire\.$/);
    expect(pastilles(o, 'fosse').fiche).toContainEqual(expect.stringMatching(/Pierre magique \(brute\) : .*, 3 de plus à chaque fouille$/));
  });

  it('qui lance des Sorts y lit aussi que ses ratés deviennent graves (CRB 070 l.127-129)', () => {
    const o = campagne();
    expect(pastilles(o, 'executions').fiche).not.toContain(RATES);
    Object.assign(chef(o), { spells: ['flechette'] });
    expect(pastilles(o, 'executions').fiche).toContain(RATES);
  });

  it('le Sorcier Eshin recruté porte son éclat, sans lequel un skaven perd 4 DR (CRB 070 l.139)', () => {
    const fiche = entreeDe('creatures', 'sorcier-eshin', catalogueDu(campagne().partie.etat()));
    expect(fiche?.trappings?.map((x) => ('id' in x ? x.id : null))).toContain('malepierre-brute');
  });
});

describe('les vivres de la bande (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('le troll des Peaux-vertes mange pour trois couronnes la semaine, à la place de gages', () => {
    const { semaine: due, prime } = contratDe({ creatureId: 'troll' as never }, { tier: 'bronze', standing: 1 }, composerLeJeu(JEU.composition));
    expect([toBrass(due), toBrass(prime!)]).toEqual([3 * 240, 37 * 240]);
  });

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
