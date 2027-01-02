/** LE BILAN DE LA SEMAINE ET SES MOMENTS (MyEdO/game#7875, `bilanDeLaSemaine.ts`, `momentsDeLaSemaine.ts`) : une phrase par fait, au joueur, et des comptes dont chaque ligne nomme sa cause. */
import { describe, expect, it } from 'vitest';
import { toBrass } from '../engine/money';
import { faitDArgent, faitDePossession, objetPossede } from '../engine/faits';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import type { EntreeDuJournal } from '../noyau/index';
import { fermer, partie, sousLesFactionsDeTest } from '../bancDeLaGarde.testkit';
import { bilanDeLaSemaine, semaineQuiPasse, tempsDuTour } from './bilanDeLaSemaine';
import { batailleLivree, momentsDeLaSemaine } from './momentsDeLaSemaine';

type FaitDuTour = Extract<EntreeDuJournal, { sorte: 'tour' }>['fait'];

sousLesFactionsDeTest();

const MIRA = heros('mira', 40, []);
const GRIMOIRE = { label: 'Vieux grimoire' }, PAIN = { label: 'Pain noir' };
const TOUR = { id: 'la-tour', nom: 'La tour de l’Horloge' };
const nom = fixtureText('mira');
const fait = (f: object, source?: object) => ({ sorte: 'fait', fait: f, nom, ...(source ? { source } : {}) }) as unknown as EntreeDuJournal;

/** Ce que `lire` dit de la semaine de la bande de Mira, qui porte son grimoire : les entrées `entrees`, puis les faits du tour que `tours` écrit de sa bande. */
function semaine<T>(lire: (s: Parameters<typeof bilanDeLaSemaine>[0], vecue: { entrees: EntreeDuJournal[]; depart: number }) => T, entrees: EntreeDuJournal[], tours: (nous: { id: string; nom: string }) => object[] = () => []): T {
  const o = partie({}, { party: [{ ...MIRA, items: [{ id: 'grimoire', kind: 'misc', qty: 1, qualities: [], ...GRIMOIRE }] } as never] });
  return fermer(o, () => {
    const s = o.partie.etat();
    const faits = tours({ id: s.compagnieDuGroupe, nom: 'Le groupe' }).map((f) => ({ sorte: 'tour', fait: { numero: 1, ...f } as FaitDuTour }) as EntreeDuJournal);
    return lire(s, { entrees: [...entrees, ...faits], depart: 0 });
  });
}
const bilan = (entrees: EntreeDuJournal[], tours?: Parameters<typeof semaine>[2]) => semaine(bilanDeLaSemaine, entrees, tours);

describe('le temps que l’écran nomme', () => {
  it('le tour d’une journée se dit « journée », celui d’une semaine et la semaine de repos « semaine » (MyEdO/game#7801)', () => {
    const sous = (duree: unknown, reste: object = {}) => semaine((s) => {
      const la = { ...s, reglageDuTour: { ...s.reglageDuTour, duree }, ...reste } as unknown as typeof s;
      return [tempsDuTour(la), semaineQuiPasse(la).titre];
    }, []);
    const [jour, sept] = [480, { semaines: 1 }].map((duree) => sous(duree));
    expect([jour[0], sept[0]]).toEqual(['journée', 'semaine']);
    expect([jour[1], sept[1], sous(480, { interlude: {} })[1]]).toEqual(['journée', 'semaine', 'semaine'].map((temps) => t('ecran.cite.passe', { temps })));
  });
});

describe('le bilan de la semaine', () => {
  it('la carte d’un membre ne redit pas son nom, et ne compte reçu que ce qu’il porte encore', () => {
    const { meneurs, hommes } = bilan([
      fait({ genre: 'corruption', cible: 'mira', camp: 'groupe', valeur: 2, total: 2 }),
      fait(faitDePossession(MIRA, objetPossede(GRIMOIRE as never), 1)), fait(faitDePossession(MIRA, objetPossede(PAIN as never), 1)),
    ]);
    const lignes = [...meneurs, ...hommes].flatMap((c) => c.lignes);
    expect(lignes).toEqual(['A reçu : Vieux grimoire', expect.stringMatching(/^\+2 Points de Corruption/)]);
  });

  it('ce qui s’est acheté se lit aux comptes, pas à la carte de qui le porte', () => {
    const achat = { libelle: 'Achat' };
    const { meneurs, hommes, comptes } = bilan([fait(faitDePossession(MIRA, objetPossede(GRIMOIRE as never), 1), achat), fait(faitDArgent(MIRA, -60), achat)]);
    expect([...meneurs, ...hommes].flatMap((c) => c.lignes)).toEqual([]);
    expect(comptes.lignes.map((l) => l.nom)).toEqual(['Achat']);
  });

  it('un lieu désert puis fouillé tient en une pastille, un objectif atteint en une autre, sans nommer le groupe', () => {
    const { bande } = bilan([], (nous) => [
      { genre: 'croisement', lieu: TOUR, compagnies: [nous], fouilles: [nous] },
      { genre: 'fouille', compagnie: nous, lieu: TOUR, rangee: { id: 'cave', nom: 'Cave murée' } },
      { genre: 'objectif-rempli', objectif: { id: 'engager', nom: 'Engager une compagnie' }, paye: 0, enEntier: true },
      { genre: 'objectif-echoue', porteur: nous, objectif: { id: 'tenir', nom: 'Tenir la place' } },
    ]);
    expect(bande).toEqual([
      { icone: 'action/ramasser', nom: 'La tour de l’Horloge', valeur: 'fouillé : Cave murée' },
      { icone: 'interface/etoile', nom: 'Engager une compagnie', valeur: 'objectif atteint' },
      { icone: 'interface/etoile', nom: 'Tenir la place', valeur: 'objectif échoué', mal: true },
    ]);
  });

  it('les captifs d’autrui se comptent, une ligne par lieu et par sort ; ceux du groupe se nomment', () => {
    const { bande, ailleurs } = bilan([], () => ['Karl', 'Odo', 'mira'].flatMap((nom) => [
      { genre: 'prisonniers', sort: 'pris', lieu: TOUR, hommes: 1, nom: nom === 'mira' ? MIRA.label : nom }, { genre: 'prisonniers', sort: 'rancon', lieu: TOUR, hommes: 1, nom: nom === 'mira' ? MIRA.label : nom, montant: 20 },
    ]));
    expect(ailleurs).toEqual([
      { icone: 'objet/menottes', nom: 'La tour de l’Horloge', valeur: 'prisonniers : 2 hommes' },
      { icone: 'objet/menottes', nom: 'La tour de l’Horloge', valeur: 'rançon demandée pour 2 hommes : 3 pistoles 4 sous' },
    ]);
    expect(bande).toHaveLength(2);
  });

  it('un objectif secret révélé est aux nouvelles de la bande de son héros, sinon à celles des autres (MyEdO/game#5278)', () => {
    const revele = (porteur: { id: string; nom: string }, nom: string) => ({ genre: 'objectif-revele', porteur, objectif: { id: nom, nom } }) as const;
    const { bande, ailleurs } = bilan([], () => [revele({ id: 'mira', nom: 'Mira' }, 'Voler le sceau'), revele({ id: 'odo', nom: 'Odo' }, 'Brûler le pont')]);
    expect([bande, ailleurs]).toEqual([[{ nom: 'Objectif secret de Mira : Voler le sceau' }], [{ nom: 'Objectif secret d’Odo : Brûler le pont' }]]);
  });

  it('la Corruption gagnée en plusieurs fois tient en une ligne', () => {
    const { meneurs, hommes } = bilan([[3, 3], [-2, 1], [2, 3]].map(([valeur, total]) => fait({ genre: 'corruption', cible: 'mira', camp: 'groupe', valeur, total })));
    expect([...meneurs, ...hommes].flatMap((c) => c.lignes)).toEqual([expect.stringMatching(/^\+3 Points de Corruption \(total 3\)/)]);
  });

  it('qui est parti faute de gages se dit pour toute la bande', () => {
    const { bande } = bilan([{ ...fait({ genre: 'gages', cible: 'parti', camp: 'groupe', valeur: 0, depart: 'impaye' }), nom: fixtureText('Odo') } as EntreeDuJournal]);
    expect(bande).toEqual([{ nom: 'Odo, impayé, quitte sa compagnie.', mal: true }]);
  });

  it('l’Événement tiré pour un membre se lit à sa carte, avec l’occupation qu’il lui ôte (MyEdO/game#7026)', () => {
    const [rangee] = collectionDuCatalogue('effectTables', catalogueDuBanc()).flatMap((table) => table.entries);
    const tire = (heros: string) => ({ sorte: 'donnee', cible: { category: 'effectTableRows', id: rangee.id }, detail: { nature: 'evenementDuHeros', nom, heros } }) as unknown as EntreeDuJournal;
    const { meneurs, hommes } = bilan([tire('mira'), tire('un-autre'), fait({ genre: 'activites', cible: 'mira', camp: 'groupe', valeur: -1 })]);
    expect([...meneurs, ...hommes].map((c) => c.lignes)).toEqual([[`Événement : ${rangee.label}`, 'Occupations en moins : 1']]);
  });

  it('l’occupation qui demande un Test dit si elle a réussi, d’après son dernier jet ; les jets venus après ses suites ne la jugent pas', () => {
    const offre = (qui: string, de: string) => ({ sorte: 'geste', acteur: { id: qui, nom: de }, geste: { verbe: 'accepterLOffre', offre: 'Escorter un marchand' } }) as unknown as EntreeDuJournal;
    const jet = (de: string, reussi: boolean) => ({ sorte: 'jet', camp: { nom: de }, reussi }) as unknown as EntreeDuJournal;
    const reserve = fait({ genre: 'reserve', cible: 'mira', camp: 'groupe', champ: 'fortune', valeur: -1, reste: 1 } as never);
    const paie = fait({ genre: 'argent', cible: 'mira', camp: 'groupe', valeur: 60 });
    const lignes = (...suite: EntreeDuJournal[]) => {
      const { meneurs, hommes } = bilan([offre('mira', nom), ...suite]);
      return [...meneurs, ...hommes].flatMap((c) => c.lignes);
    };
    expect(lignes(jet(nom, false), reserve, jet(nom, true), paie, jet(nom, false))).toEqual(['Escorter un marchand : réussite']);
    expect(lignes(jet(nom, false), offre('un-autre', 'Un autre'), jet('Un autre', true))).toEqual(['Escorter un marchand : échec']);
    expect(lignes(jet('Un autre', true))).toEqual(['Escorter un marchand']);
  });

  it('un quartier perdu nomme qui le prend, un quartier repris qui le perd', () => {
    const adverse = { id: 'la-guilde', nom: 'Guilde des marchands' };
    const { bande, ailleurs } = bilan([], (nous) => [
      { genre: 'prise', lieu: TOUR, tenant: adverse, ancien: nous },
      { genre: 'prise', lieu: { id: 'le-pont', nom: 'Le pont Neuf' }, tenant: nous, ancien: adverse },
      { genre: 'prise', lieu: { id: 'le-puits', nom: 'Le puits' }, tenant: adverse },
    ]);
    expect(bande).toEqual([
      expect.objectContaining({ nom: 'La tour de l’Horloge', valeur: 'perdu, pris par Guilde des marchands', mal: true }),
      expect.objectContaining({ nom: 'Le pont Neuf', valeur: 'à vous, repris à Guilde des marchands' }),
    ]);
    expect(ailleurs).toEqual([expect.not.objectContaining({ mal: true })]);
  });

  it('ce que fouille une autre bande tient en son écu et le lieu, sa phrase au survol ; deux autres qui se croisent n’en disent rien', () => {
    const [x, y] = [{ id: 'la-guilde', nom: 'Guilde des marchands' }, { id: 'la-ligue', nom: 'La Ligue' }];
    const { ailleurs } = bilan([], () => [
      { genre: 'croisement', lieu: TOUR, compagnies: [x, y], fouilles: [x, y] },
      ...[x, y].map((compagnie) => ({ genre: 'fouille' as const, compagnie, lieu: TOUR, rangee: { id: 'cave', nom: 'Cave murée' } })),
    ]);
    expect(ailleurs).toEqual([x, y].map(({ nom }) => ({ icone: 'creature/cornes', nom: 'Fouille : La tour de l’Horloge', dit: expect.stringContaining(nom) })));
  });

  it('une Exposition se lit au quartier d’où elle vient, jamais à celui qui rapporte avant elle', () => {
    const exposition = (origine: string) => ({ sorte: 'jalon', jalon: { flux: 'corruption', moment: 'ouverture', porteur: { id: MIRA.id, nom }, test: 'exposition', niveau: 'mineure', origine } }) as unknown as EntreeDuJournal;
    const { quartiers } = semaine((s) => bilanDeLaSemaine(s, {
      entrees: [{ sorte: 'tour', fait: { numero: 1, genre: 'rapport', compagnie: { id: s.compagnieDuGroupe, nom: 'Le groupe' }, lieu: TOUR } } as unknown as EntreeDuJournal, exposition(TOUR.nom), exposition('Malepierre (brute)')], depart: 0,
    }), []);
    expect(quartiers).toEqual([{ nom: TOUR.nom, lignes: [t('ecran.bilan.expose', { nom })] }]);
  });

  it('des rivaux levés pour prendre un lieu de la bande sont une menace, pour prendre celui d’une autre une nouvelle (Lustria 86 l.100)', () => {
    const adverse = { id: 'la-guilde', nom: 'Guilde des marchands' };
    const { bande, ailleurs } = bilan([], (nous) => [nous, adverse].map((tenante, i) => ({ genre: 'levee', compagnie: { id: `rapaces-${i}`, nom: 'Les rapaces' }, lieu: { id: 'le-port', nom: 'Le port' }, pretention: { lieu: TOUR, tenante } })));
    const dite = { nom: 'Les rapaces', valeur: 'en route pour prendre La tour de l’Horloge' };
    expect([bande, ailleurs]).toEqual([[expect.objectContaining({ ...dite, mal: true })], [expect.not.objectContaining({ mal: true })]]);
    expect(ailleurs[0]).toMatchObject(dite);
  });

  it('une colonie dit son fret, un total par marchandise, et ce qui s’y est bâti (Lustria 86 l.40)', () => {
    const alaColonie = (category: string, id: string, detail: object) => ({ sorte: 'donnee', cible: { category, id }, detail: { lieu: 'La Baie', ...detail } }) as unknown as EntreeDuJournal;
    const [marchandise] = collectionDuCatalogue('cargoes', catalogueDuBanc()), [service] = collectionDuCatalogue('lieuxServices', catalogueDuBanc());
    const bois = (enc: number) => alaColonie('cargoes', marchandise.id, { nature: 'fretApporte', enc });
    expect(bilan([bois(10), alaColonie('lieuxServices', service.id, { nature: 'etablissementBati' }), bois(20)]).quartiers)
      .toEqual([{ nom: 'La Baie', lignes: [`+30 ${marchandise.label}`, `bâti : ${service.label}`] }]);
  });

  it('chaque ligne des comptes nomme sa cause', () => {
    const { comptes } = bilan([fait(faitDArgent(MIRA, 120), { libelle: 'Travail honnête' }), fait(faitDArgent(MIRA, -24), { libelle: 'Vivres des captifs' })]);
    expect(comptes.lignes.map((l) => [l.nom, l.signe])).toEqual([['Travail honnête', '+'], ['Vivres des captifs', '−']]);
  });

  it('qui est parti faute de gages avait payé sa part : le prix du voyage se lit en entier (MyEdO/game#7976)', () => {
    const parti = heros('parti', 40, []), voyage = { libelle: 'Traversée' };
    const { comptes } = bilan([
      fait(faitDArgent(MIRA, -60), voyage), fait(faitDArgent(parti, -40), voyage),
      { ...fait({ genre: 'gages', cible: parti.id, camp: 'groupe', valeur: 0, depart: 'impaye' }), nom: fixtureText('Odo') } as EntreeDuJournal,
    ]);
    expect(comptes.lignes.map((l) => [l.nom, l.signe, toBrass(l.montant)])).toEqual([['Traversée', '−', 100]]);
  });

  it('ce qu’un membre a perdu dit à cause de quoi', () => {
    const { meneurs, hommes } = bilan([fait(faitDePossession(MIRA, objetPossede(PAIN as never), -1), { libelle: 'Vente à l’échoppe' })]);
    expect([...meneurs, ...hommes].flatMap((c) => c.lignes)).toEqual([expect.stringMatching(/Pain noir.*Vente à l’échoppe/)]);
  });

  it('l’entente de deux bandes se dit d’un verbe, au camp de qui la tient', () => {
    const entente = (id: string, nomDuPalier: string) => ({ genre: 'entente', faction: { id: 'la-guilde', nom: 'Guilde des marchands' }, envers: { id: 'les-forcats', nom: 'Les forçats' }, palier: { id, nom: nomDuPalier } });
    const { ailleurs } = bilan([], () => [entente('guerre', 'En guerre'), entente('hostile', 'Hostile'), entente('alliee', 'Alliée')]);
    expect(ailleurs.map((x) => x.nom)).toEqual([expect.stringMatching(/entre en guerre contre les forçats/), expect.stringMatching(/cherche querelle aux forçats/), expect.stringMatching(/s’allie aux forçats/)]);
  });
});

describe('les moments de la semaine', () => {
  const ADVERSE = { id: 'la-guilde', nom: 'Guilde des marchands' }, PONT = { id: 'le-pont', nom: 'Le pont Neuf' };
  const moments = (entrees: EntreeDuJournal[], tours?: Parameters<typeof semaine>[2]) => semaine(momentsDeLaSemaine, entrees, tours).map((m) => [m.genre, m.titre, m.membres]);

  it('une semaine sans rien de grave n’en a aucun', () => {
    expect(moments([fait({ genre: 'corruption', cible: 'mira', camp: 'groupe', valeur: 1, total: 1 })], (nous) => [{ genre: 'fouille', compagnie: nous, lieu: TOUR, rangee: { id: 'cave', nom: 'Cave murée' } }])).toEqual([]);
  });

  it('les morts en font un seul, un quartier perdu et un quartier pris chacun le sien ; ce qui arrive aux autres bandes, aucun', () => {
    const mort = (compagnie: object, id: string, nomDe: string) => ({ genre: 'mort', compagnie, heros: { id, nom: nomDe }, cause: 'coup' });
    expect(moments([], (nous) => [
      mort(nous, 'odo', 'Odo'), mort(nous, 'willi', 'Willi'), mort(ADVERSE, 'karl', 'Karl'),
      { genre: 'prise', lieu: TOUR, tenant: ADVERSE, ancien: nous }, { genre: 'prise', lieu: PONT, tenant: nous, ancien: ADVERSE },
      { genre: 'prise', lieu: { id: 'le-puits', nom: 'Le puits' }, tenant: ADVERSE },
    ])).toEqual([
      ['mort', expect.stringMatching(/2 des vôtres/), ['mira']], ['perte', expect.stringMatching(/La tour de l’Horloge/), []], ['prise', expect.stringMatching(/Le pont Neuf/), ['mira']],
    ]);
  });

  it('chaque mort dit de quoi il est mort', () => {
    const deuil = (nous: object) => [['odo', 'Odo', 'coup'], ['willi', 'Willi', 'hemorragie']].map(([id, nom, cause]) => ({ genre: 'mort', compagnie: nous, heros: { id, nom }, cause }));
    const [veillee] = semaine(momentsDeLaSemaine, [], deuil);
    expect(veillee!.dits).toEqual(expect.arrayContaining(['Odo meurt au combat.', 'Willi meurt d’hémorragie.']));
  });

  it('un quartier pris puis reperdu la même semaine ne se dit que perdu', () => {
    expect(moments([], (nous) => [{ genre: 'prise', lieu: TOUR, tenant: nous, ancien: ADVERSE }, { genre: 'prise', lieu: TOUR, tenant: ADVERSE, ancien: nous }]).map(([genre]) => genre)).toEqual(['perte']);
  });

  it('les mutations d’un même combattant tiennent en un moment, qui le montre', () => {
    const mutation = (mutationId: string) => fait({ genre: 'mutation', cible: 'mira', camp: 'groupe', valeur: 1, id: mutationId });
    const deux = collectionDuCatalogue('mutations', catalogueDuBanc()).slice(0, 2).map((m) => mutation(m.id));
    expect(moments(deux)).toEqual([['mutation', expect.stringMatching(/mira/i), ['mira']]]);
  });

  it('la bataille livrée est la sienne, et son issue celle de sa propre rencontre, quand d’autres se battent la même semaine', () => {
    const nousLisons = (vainqueurs: 'nous' | 'eux') => semaine((s, vecue) => {
      const nous = { id: s.compagnieDuGroupe, nom: 'Le groupe' }, tiers = { id: 'les-forcats', nom: 'Les forçats' };
      const rencontre = (rang: number, ...camps: object[]) => ({ rang, fait: { genre: 'rencontre', numero: 1, minute: 0, lieu: TOUR, camps: camps.map((c) => [c]) } });
      const issue = (origine: number, lieu: object, vainqueur: object) => ({ sorte: 'tour', fait: { genre: 'issue', numero: 1, lieu, vainqueurs: [vainqueur], origine } }) as unknown as EntreeDuJournal;
      const etat = { ...s, faitsDuTour: [rencontre(3, nous, ADVERSE), rencontre(4, ADVERSE, tiers)] } as unknown as typeof s;
      return batailleLivree(etat, { ...vecue, entrees: [issue(3, TOUR, vainqueurs === 'nous' ? nous : ADVERSE), issue(4, PONT, tiers)] });
    }, []);
    expect([nousLisons('nous'), nousLisons('eux')]).toEqual([{ lieu: TOUR.nom, victoire: true }, { lieu: TOUR.nom, victoire: false }]);
  });

  it('aucune bataille livrée sans rencontre où la bande était', () => {
    expect(semaine(batailleLivree, [], () => [{ genre: 'issue', lieu: TOUR, vainqueurs: [ADVERSE], origine: 9 }])).toBeNull();
  });
});
