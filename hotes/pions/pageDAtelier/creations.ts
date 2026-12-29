/** La création pas à pas ouverte par-dessus la page, et celles qu'on laisse en route. */
import { jsonCanonique } from '../../../src/lib/jsonCanonique.mjs';
import type { CreationAMener } from '../creationDAtelier';
import type { CreationLaissee, SorteDeCreation } from '../vueDAtelier';
import type { PageOuverte } from './tenue';
import { afficher, rendreLeFocus, dire, cacherLaVue } from './vue';

/** La création de `sorte` laissée telle que `laissee`, ou aucune ; faux si le navigateur ne la garde pas. */
function laisser(p: PageOuverte, sorte: SorteDeCreation, laissee: CreationLaissee | undefined): boolean {
  if (laissee) p.laissees.set(sorte, laissee);
  else p.laissees.delete(sorte);
  return p.projet.laissees.garder(p.laissees);
}

/** La création laissée de `sorte` : d'un personnage neuf, ou reprise du même personnage, `depart` inchangé. */
function laisseeDe(p: PageOuverte, sorte: SorteDeCreation, depart: CreationAMener['brouillon']) {
  const l = p.laissees.get(sorte);
  return l && (sorte !== 'reprise' || jsonCanonique(l.depart) === jsonCanonique(depart)) ? l : undefined;
}

/** La création pas à pas de `sorte` par-dessus l'atelier, caché sous elle, où elle avait été laissée sauf `neuve` ; en
 *  sortant, le focus revient à son bouton, ou va au personnage né d'elle. */
export function creer(p: PageOuverte, sorte: SorteDeCreation, neuve = false): void {
  const { garder, ...creation } = p.projet.creation(sorte);
  const { depart, ...laissee } = (neuve ? undefined : laisseeDe(p, sorte, creation.brouillon)) ?? { depart: creation.brouillon, brouillon: creation.brouillon };
  const avant = p.laissees.get(sorte);
  let gardee = true;
  const refus = p.ouvrirLaCreation({
    ...creation, ...laissee,
    suivre(brouillon, page) { gardee = laisser(p, sorte, { depart, brouillon, page }); },
    sortir(rendu, fin) {
      if (fin === 'engagee') {
        laisser(p, sorte, undefined);
        garder(rendu);
        if (sorte !== 'reprise') p.vueOuverte = 'fiche';
      } else if (fin === 'intacte') {
        laisser(p, sorte, avant);
        p.projet.message('Création fermée : rien n’a changé.');
      } else p.projet.message(gardee ? 'Création mise de côté : rouvrez-la, elle reprend où vous en étiez.' : 'Création mise de côté tant que cette page reste ouverte : le navigateur ne la garde pas.');
      p.couverte = false;
      afficher(p);
      if (fin === 'engagee' && sorte !== 'reprise') rendreLeFocus(p, 'modifier');
      else rendreLeFocus(p, 'creer', sorte);
    },
  });
  if (refus !== null) return dire(p, refus);
  cacherLaVue(p);
}
