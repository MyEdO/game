/**
 * Le voyage fluvial (#4411) : une journée de descente du Reik, le vent capté, puis le barrage de débris qui l'arrête
 * (`../../voyage.md`, sections `voyage-fluvial*`). Vent : MSRC 7 l.23-39 ; barrage de débris : MSRC 7 l.128 ;
 * `src/noyau/riverVoyageFlow.ts` ; cadence : `voyageEnVue` (`src/noyau/voyageEnVue.ts`).
 */
import { RESERVES } from './compagnie.ts';
import { reservesDuJet } from './dome.ts';
import { choix, entite, jet, ligne, puce } from './elements.ts';
import type { Ecran } from './maquette.ts';
import { cadence, carte, commettre, compagnie, evenement, journee, voyage, type Temps } from './route.ts';

const JOUR: Temps = { jour: 'Festag', date: '16 Pflugzeit · 1ᵉʳ jour de descente', meteo: 'nautique/vent', moment: 'Vent modéré, de côté', arche: 'arche-matin' };
const REIK = { titre: 'Le Reik', de: 'Grünburg', vers: 'Altdorf' };

export default {
  etats: [
    voyage('voyage-fluvial', 'fleuve', [
      ...journee('fleuve', JOUR, { ...REIK, part: 0.4, reste: ['27', 'km'] }), cadence('commande'),
      ...evenement('Sur le Reik · Journée de descente', 'Le vent prend la barge par le travers. Mira louvoie et le capte : la voile porte, le courant fait le reste.'),
      compagnie({ bjorn: 'sonde le chenal à la perche', mira: ['Barre : louvoie et capte le vent de côté', 'action/tenir-la-barre'], aldric: 'suit les bornes du chemin de halage', greta: 'veille sur la cargaison, à l’avant' }),
    ], { survol: 'heros/mira', portes: { mira: [{ ...jet('jet', { qui: 'Mira', combattant: 'mira', libelle: 'Voile', poste: { nom: 'à la barre' }, cible: '54', modificateurs: [puce('difficulte', 'Accessible', '+20')], resultat: '31', dr: '+2 DR', verdict: 'Réussite', ton: 'reussite', reserves: reservesDuJet(RESERVES.mira) }),
      page: entite('effet', 'Vent', [puce('vent', 'Vent de côté capté', '+5 % de vitesse')]) }] } }),
    voyage('voyage-fluvial-peril', 'fleuve', [
      ...journee('fleuve', JOUR, { ...REIK, part: 0.62 }), { type: 'icone', id: 'voyage/peril', icone: 'nautique/bois-flottant' },
      ligne('voyage/enjeu', 'Là où le cours d’eau est étroit ou l’eau est peu profonde, les débris se sont peut-être agglomérés et forment un barrage qui doit être dégagé avant de continuer.', 'alerte'),
      compagnie({ bjorn: 'jauge le courant à la perche', mira: 'Barre : tient la barge bout au courant', aldric: 'compte les troncs pris dans le barrage', greta: 'a déjà ôté ses bottes' }),
    ], { barrage: true, zones: {
      'fenetre.etape': [ligne('etape', 'Barrage de débris')],
      'fenetre.reglages': [choix('jetRegler@cascade#choix', 'Choisir', [
        carte('obstacle', 'forcer', 'Forcer au bélier', ['+10 Dégâts à la coque', puce('coque', 'Coque', '60 / 60')], { presse: true }),
        carte('obstacle', 'deblayer', 'Déblayer à la main', ['Du temps perdu', 'la coque est épargnée'])])],
      'fenetre.gestes': [commettre('Enfoncer le barrage')],
    } }),
  ],
} satisfies Ecran;
