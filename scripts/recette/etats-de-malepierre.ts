/** Les états que la campagne jouée n'atteint pas sur les écrans d'ouverture et la table en ligne de Malepierre : bandes de
 *  un à vingt membres, noms les plus longs du catalogue, factions prises en ligne. Page que `malepierre.mjs` construit
 *  et mesure. MyEdO/game#5215, MyEdO/game#5325 */
import { monterLeGabarit } from '../../hotes/kit/gabarits';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage } from '../../hotes/pions/page';
import carrieres from '../../src/data/careers.json';
import factionsDuCatalogue from '../../src/data/factions.json';
import { bouton, entite, ligne, portraitDe, puce, type Bouton, type Entite, type Jeu, type Ton } from '../../src/hote/elements';
import { zonesDeLaFondation } from '../../src/hote/fondation';
import { zonesDeLaPartie } from '../../src/hote/groupe';
import { ouvrirLaPartieJoueur } from '../../src/hote/joueurDeCampagne';
import { t } from '../../src/i18n';
import { fixtureText } from '../../src/i18n/fixtureText';
import type { ZonesDeLaTable } from '../../src/hote/table';
import { effectifDeLaCompagnie } from '../../src/noyau';
import { partie } from '../../projets/malepierre/partie';

const RIEN: Jeu = { fiche: null };
const { o: { partie: { etat } } } = ouvrirLaPartieJoueur(partie, { graine: 3 });
const neuves = zonesDeLaPartie(etat(), null, []);
const FACTIONS = neuves['groupe.factions'];
const FONDATION = zonesDeLaFondation(etat());

const plusLong = (noms: readonly string[]) => [...noms].sort((a, b) => b.length - a.length)[0]!;
/** Le plus long nom de faction, et les vingt plus longs noms de métier, sa race à la suite. */
const NOM_DE_FACTION = plusLong([...FACTIONS.map((f) => f.nom), ...factionsDuCatalogue.map((f) => f.label)]);
const METIERS = carrieres.flatMap((c) => [c.label, c.labelF ?? '']).sort((a, b) => b.length - a.length).slice(0, 20).map((m) => `${m} halfling`);
const DECOR = ['ruine-corrompue'];
const NOM = 'Abelheim Schultzmann Ren';
const JOUEUR = 'Maximilienne';

/** Les figures de la bande que mène la faction `id`, assez pour `n` membres. */
function figures(id: string, n: number): string[] {
  const ids = etat().compagnies.filter((c) => c.faction === id).flatMap((c) => effectifDeLaCompagnie(etat(), c.id)).map((h) => h.id);
  return Array.from({ length: n }, (_, i) => ids[i % ids.length]!);
}

/** Le choix de la faction, chaque faction de `prises` au nom de son joueur, `pressee` regardée ; `longue` : chaque nom à sa
 *  longueur la plus grande. */
function faction({ pressee, prises = {}, longue = false }: { pressee?: string; prises?: Record<string, string>; longue?: boolean }) {
  const factions = FACTIONS.map((f): Entite => {
    const joueur = longue && f !== FACTIONS[1] ? JOUEUR : prises[f.id.replace('faction/', '')];
    return { ...f, nom: longue ? NOM_DE_FACTION : f.nom, elements: f.elements.map((e) => (joueur && e.type === 'bouton' ? { ...e, refus: joueur } : e)) };
  });
  const monde = FONDATION['fondation.monde'];
  return monterLeGabarit('factionDeScene', {
    zones: { ...neuves, 'groupe.factions': factions, 'fondation.monde': Object.keys(prises).length ? [...monde, ligne('ligne', 'Partie en ligne, 4 joueurs')] : monde },
    decor: DECOR, regardee: pressee && `faction/${pressee}`, retour: { id: 'titre', libelle: 'Écran titre', refus: null }, refus: null,
  }, dessins);
}

/** La bande de `n` membres aux noms les plus longs, devant `offres` métiers à recruter. */
function bande({ n, offres }: { n: number; offres: number }) {
  const geste = (id: string, nom: string): Bouton => bouton(id, nom, RIEN);
  return `<div class="grande-scene en-fond">${monterLeGabarit('fondationDeScene', { zones: { ...FONDATION,
    'fondation.titre': [{ ...FACTIONS[0]!, id: 'compagnie', nom: NOM_DE_FACTION, elements: [ligne('etape', 'Qui la rejoint ?')] }],
    'fondation.chefs': [],
    'fondation.membres': figures('clan-eshin', n).map((id, i) => entite(`membre/${i}`, NOM, [
      ligne('metier', METIERS[i]!), ligne('gages', '1 CO 14/11 la semaine'), portraitDe(id), geste(`fiche/${i}`, 'Ouvrir la fiche'), geste(`renvoyer/${i}`, 'Renvoyer')])),
    'fondation.recrues': figures('bande-de-mordheim', offres).map((id, i) => entite(`recrue/${i}`, METIERS[i]!, [
      ligne('reste', '12 à recruter'), ligne('prix', '19 CO 14/11'), ligne('gages', 'puis 1 CO 14/11 la semaine'), portraitDe(id), geste(`engager/${i}`, 'Engager')])),
  }, comptes: { argent: { gold: 199, silver: 18, brass: 11 }, gages: { texte: fixtureText('19 CO 18/11 de gages par semaine'), manque: false }, effectif: { membres: n, max: 20 } }, regardee: undefined, refus: null,
    geste: { id: 'commencer', libelle: t('ecran.fondation.entrer'), refus: null }, retour: { id: 'titre', libelle: 'Revenir au titre', refus: null } }, dessins)}</div>`;
}

type Siege = [nom: string, faction: string, etat: string, ton: Ton] | null;
const SIEGES: Record<'avant' | 'semaine' | 'longue', readonly Siege[]> = {
  avant: [['Anna', 'soeurs-de-sigmar', 'Bande prête', 'reussite'], ['Marc', 'repurgateurs', 'Fonde sa bande', 'neutre'], ['Karl', 'peaux-vertes', 'Bande prête', 'reussite'], null],
  semaine: [['Anna', 'soeurs-de-sigmar', 'A donné ses ordres', 'reussite'], ['Marc', 'repurgateurs', 'Joue sa semaine', 'neutre'], ['Karl', 'peaux-vertes', 'A donné ses ordres', 'reussite'], ['Lise', 'clan-eshin', 'A quitté la table', 'alerte']],
  longue: FACTIONS.slice(0, 4).map((f) => [NOM, f.id.replace('faction/', ''), 'A donné ses ordres', 'reussite']),
};
/** La table à l'état `quand`. */
function table({ quand }: { quand: keyof typeof SIEGES }) {
  const attente = quand === 'semaine';
  const geste = (id: string, nom: string, focus = false, refus: string | null = null): Bouton => ({ ...bouton(id, nom, RIEN, false, refus), focus });
  const zones: ZonesDeLaTable = {
    'table.titre': [entite('table', attente ? 'Semaine 6' : 'La table de Mordheim', [ligne('attend', attente ? 'On attend Marc' : 'Les cinq autres factions sont menées par l’ordinateur')])],
    'table.code': [ligne('code', 'K7RM4T')],
    'table.joueurs': SIEGES[quand].map((s, i) => {
      if (!s) return entite(`siege/${i}`, 'Place libre', [ligne('faction', 'Donnez le code de la table')]);
      const [nom, id, etatDuSiege, ton] = s;
      const f = FACTIONS.find((x) => x.id === `faction/${id}`)!;
      return { ...entite(`siege/${i}`, nom, [ligne('faction', quand === 'longue' ? NOM_DE_FACTION : f.nom), ligne('etat', etatDuSiege, ton), ...figures(id, 3).map(portraitDe), ...(i ? [] : [puce('vous', 'Vous', null)])]), blason: f.blason };
    }),
    'table.gestes': attente ? [geste('carte', 'Voir la carte'), geste('bande', 'Voir ma bande'), geste('confier', 'Confier Lise à l’ordinateur')]
      : [geste('retoucher', 'Retoucher ma bande'), geste('entrer', 'Entrer dans la cité', true, 'Marc fonde encore sa bande')],
  };
  return monterLeGabarit('tableDeScene', { zones, decor: DECOR, retour: { id: 'quitter', libelle: t('ecran.table.quitter'), refus: null }, refus: null }, dessins);
}

const page = racineDeLaPage();
page.dataset.theme = 'gestion';
page.classList.add('page-de-campagne');
page.innerHTML = '<section class="joueur-de-campagne"><div class="vue"></div></section>';
const vue = page.querySelector<HTMLElement>('.vue')!;
const poser = installerLaPage('malepierre');
const dessins = dessinsDeLaPage(etat);
const ECRANS = { faction, bande, table };
addEventListener('resize', () => poser(vue, 720));

Object.assign(window, {
  montrer: <E extends keyof typeof ECRANS>(ecran: E, etatDeLEcran: Parameters<(typeof ECRANS)[E]>[0]) => {
    vue.innerHTML = (ECRANS[ecran] as (e: typeof etatDeLEcran) => string)(etatDeLEcran);
    poser(vue, 720);
  },
});
