/** LE GUIDE DE MALEPIERRE (MyEdO/game#5215) : Hedda l'Ardoise, qui lève les bras à louer du camp. Elle parle à toute faction, et ne dit
 *  chaque chose qu'une fois, quand elle arrive. */
import type { Bulle, Guide, IssueDeLaSemaineZero, NiveauAChoisir } from '../../src/hote/guide';
import { garanti } from '../../src/lib/garanti';
import { habitantDuPaquet, PRETES, type NIVEAUX } from './contenu';
import { prologue } from './prologue';

/** Hedda, lue de sa scène quand elle parle : l'écran titre n'attend pas la campagne. MyEdO/game#7977 */
let hedda: Guide['qui'] | undefined;
function lireHedda(): Guide['qui'] {
  const habitante = habitantDuPaquet('bourg', 'hedda');
  return { ...habitante, label: garanti(habitante.label, 'hedda', 'nom de la recruteuse') };
}

/** Une fenêtre de jet où le joueur se défend. */
const DEFENSE = '[data-id*="#reaction/"]';

const BULLES: Bulle[] = [
  { id: 'envoyer', quand: 'semaineZero', cible: '.gs-cite [data-id="sortir"]:not([aria-disabled="true"])', texte: 'Je vous prête trois de mes gens. Deux rôdeurs tiennent ce quartier, pas plus : **envoyez-les**.' },
  // Le premier combat.
  { id: 'placer', serie: 'combat', cible: '[data-id="fenetreValider@debutDuRound"]', texte: 'Chacun sur une case dorée, puis **engagez le combat**. Vous ne partez jamais au hasard.' },
  { id: 'deplacer', serie: 'combat', cible: '.pion.camp-groupe.actif', texte: 'C’est à lui de jouer. **Les cases dorées sont à sa portée** : touchez-en une, il y va.' },
  { id: 'charger', serie: 'combat', cible: '.main [data-id="charge"]:enabled', texte: '**Charger** porte le premier coup, avec un bonus. Touchez-le, puis l’ennemi. Trop loin ? Avancez d’abord.' },
  { id: 'attaquer', serie: 'combat', cible: `.gs-fenetre:not(:has(${DEFENSE})) .gs-chances`, texte: 'Avant de frapper, lisez **vos chances**, et ce que le coup peut faire. Puis lancez.' },
  { id: 'defendre', serie: 'combat', cible: `.gs-puces:has(${DEFENSE})`, texte: 'À lui de frapper. **Parer ou esquiver ?** Votre meilleure chance est déjà choisie.' },
  { id: 'fin-du-tour', serie: 'combat', cible: '.main:has(#etat [data-jouee]) [data-id="fin-de-tour"]', texte: 'Plus rien à faire ? **Fin du tour**, et c’est au suivant, en haut de l’écran.' },
  { id: 'prise', cible: '.gs-moment .gs-corps:has(.gs-puces)', texte: 'Le quartier est à vous. Voici ce qu’il **vous rapporte chaque semaine**.' },
  // La bande qui se lève.
  { id: 'chef', serie: 'bande', cible: '.gs-fondation [data-id^="recruter/"]', texte: 'À vous de choisir le **chef** : il négocie, et tout le monde le suit. S’il meurt, un lieutenant prend sa place.' },
  { id: 'lieutenant', serie: 'bande', cible: '.gs-chrome .gs-ligne[data-id="rang-de-bande/lieutenant"]', texte: 'Un **lieutenant** apprend aussi vite que le chef, et vous choisissez ses armes. Deux pour commencer, cinq au plus.' },
  { id: 'homme-de-main', serie: 'bande', cible: '.gs-chrome .gs-ligne[data-id="rang-de-bande/homme"]', texte: 'Un **homme de main** apprend moitié moins et s’équipe seul. Après trois batailles, il peut passer lieutenant.' },
  { id: 'a-servi', cible: '.gs-fondation .gs-compagnon[data-regarde$="/a-servi"]', texte: 'Celui-là revient du quartier avec vous : il ne demande **pas d’avance**, seulement sa semaine.' },
  { id: 'bourse', cible: '.gs-fondation .gs-bourse', texte: 'J’y ai mis **cinq couronnes** du butin. L’avance se paie à l’engagement, les gages chaque semaine.' },
  { id: 'semaine', cible: '.gs-de-la-semaine', texte: 'Votre bande est prête. **Chaque semaine, vous choisissez** ici : la cité ou le camp.' },
  // Ce qui arrive ensuite.
  { id: 'blesse', cible: '.gs-bilan .gs-vecu .gs-mesure', texte: 'Il est **blessé**. Au camp, une semaine de repos lui rend des Blessures ; mal en point, laissez-le hors du prochain combat.' },
  { id: 'soldes', quand: 'ensuite', cible: '.gs-bilan .gs-comptes .depense', texte: 'Les **gages et les repas** sortent de votre bourse chaque semaine. Un homme impayé s’en va.' },
  { id: 'progresser', quand: 'ensuite', cible: '[data-a-progresser]', texte: 'Il a assez vu pour **progresser** : choisissez ce qu’il apprend.' },
  { id: 'nommer', cible: '[data-semaine-volet="nommer"]', texte: 'Une place de **lieutenant** est libre. Un homme de main qui a trois batailles derrière lui peut la prendre.' },
];

const LES_NIVEAUX: (NiveauAChoisir & { id: keyof typeof NIVEAUX })[] = [
  { id: 'decouverte', nom: 'Découverte', gravure: 'moment-camp', change: [
    { nom: 'Rivaux', valeur: 'sans leur élite' }, { nom: 'Vos lieutenants', valeur: 'blessés, jamais tués' }, { nom: 'Attaques contre vous', valeur: 'après la semaine 3' },
  ] },
  { id: 'aventure', nom: 'Aventure', gravure: 'moment-cite', change: [
    { nom: 'Rivaux', valeur: 'au complet' }, { nom: 'Vos lieutenants', valeur: 'peuvent mourir' }, { nom: 'Attaques contre vous', valeur: 'à tout moment' },
  ] },
  { id: 'cite-maudite', nom: 'Cité maudite', gravure: 'ruine-corrompue', change: [
    { nom: 'Rivaux', valeur: 'plus nombreux' }, { nom: 'Vos lieutenants', valeur: 'peuvent mourir' }, { nom: 'Bourse de départ', valeur: 'réduite', auDepart: true },
  ] },
];

/** Ce que Hedda conseille à qui a mené ses gens. */
function conseiller(issue: IssueDeLaSemaineZero | null): ReturnType<Guide['conseiller']> {
  if (!issue) return { niveau: 'aventure', dit: 'Je ne vous ai pas vu vous battre. Si vous débutez, prenez Découverte. On en change quand on veut.' };
  if (!issue.pris && issue.morts === PRETES) return { niveau: 'decouverte', dit: 'Personne n’est revenu. Mordheim ne pardonne pas, mais Découverte vous laissera le temps d’apprendre.' };
  if (!issue.pris) return { niveau: 'decouverte', dit: 'Mes gens ont reculé. Rien de grave, tout le monde y passe. Commencez par Découverte.' };
  if (issue.morts) return { niveau: 'decouverte', dit: `Le quartier est pris, mais ${issue.morts > 1 ? `${issue.morts} de mes gens n’en reviendront pas` : 'un de mes gens n’en reviendra pas'}. Commencez par Découverte.` };
  return { niveau: 'aventure', dit: 'Le quartier est pris et tout le monde est rentré. Vous êtes de taille pour l’Aventure ; si c’est votre première bande, Découverte pardonne davantage.' };
}

export const GUIDE: Guide = { get qui() { return (hedda ??= lireHedda()); }, bulles: BULLES, niveaux: LES_NIVEAUX, conseiller, prologue };
