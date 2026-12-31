// MyEdO/game#5994, #5236
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { contenu } from './contenu';
import { partie } from './partie';
import panoramas from './panoramas.json';
import { accueil, arrivee, visites } from './visites';

export const demarrer = pageDeCampagne({
  partie, joueur: contenu, titre: 'Ubersreik', depart: 'marktplatz', adresse: import.meta.url, enScene: { barre: ['carte', 'lieu', 'interlude'] },
  visites,
  survol: { accueil, arrivee, vues: panoramas.map((vue) => vue.id) },
  seuleEntree: 'visiter',
});

if (import.meta.main) demarrer();
