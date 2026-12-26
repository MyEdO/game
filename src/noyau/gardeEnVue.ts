/**
 * LA GARDE D'UN LIEU, EN VUE (MyEdO/game#7672) : ses hommes par poste et leurs chefs, ses travaux, l'humeur de ses habitants, son pays, et
 * lesquels de ses gens en armes se rencontrent encore dans ses rues.
 */
import type { Jeu } from './etat';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex } from '../engine/clock';
import { nombreDHommes, POSTES_DU_LIEU, type PosteDuLieu } from '../engine/effectifs';
import { palierDeLaJauge } from '../engine/jauges';
import { chefDuPoste, equipesDuLieu, postesRefuses } from './garde';
import { jaugesDuLieu } from './paysDuLieu';
import { gardesSues, observatrice } from './renseignement';
import { nomEnVue } from './visionDuGroupe';
import { placeById } from './worldMap';

/** Les hommes du lieu `lieu` : par poste compté, ceux qui le gardent, qu'il a mis aux travaux, qui sont morts à remplacer, son chef s'il en
 *  a un, et s'il refuse de servir ; ses travaux entamés ; où le groupe ne les compte pas de ses yeux, leur seul nombre tel qu'il le sait (`gardesSues`, `sue`) ;
 *  ses jauges, l'humeur de ses habitants et l'état de son pays (`jaugesDuLieu`). PUR. */
export function gardeEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu) {
  const cat = catalogueDu(s);
  const effectif = s.worldMap ? placeById(s.worldMap, lieu)?.effectif : undefined;
  const { manquants, travaux = {}, jauges } = s.postesDesLieux[lieu] ?? {};
  const equipes = equipesDuLieu(s, lieu);
  const refusent = postesRefuses(s, lieu);
  const su = effectif && gardesSues(s, observatrice(s, s.compagnieDuGroupe))(lieu);
  const vue = su?.dOu === 'vue';
  return {
    sue: su && !vue ? { hommes: su.hommes, jours: dayIndex(s.gameTime) - su.jour, notoire: su.dOu === 'notoire' } : null,
    postes: !vue ? [] : POSTES_DU_LIEU.flatMap((poste) => {
      if (effectif?.[poste] === undefined) return [];
      const chef = chefDuPoste(s, lieu, poste);
      return [{
        poste, hommes: nombreDHommes(effectif, poste), auTravail: nombreDHommes(equipes, poste), morts: nombreDHommes(manquants, poste),
        refuse: refusent.includes(poste),
        ...(chef ? { chef: chef.vacantDepuis !== undefined ? null : (chef.heros && nomEnVue(s, chef.heros.id)) ?? chef.nom ?? refLabel('creatures', { id: chef.id }, undefined, cat) } : {}),
      }];
    }),
    travaux: !vue ? [] : collectionDuCatalogue('massBattleTravaux', cat).flatMap(({ id, label, journees }) =>
      (travaux[id] ? [{ nom: label, faites: travaux[id].journees, journees }] : [])),
    jauges: jaugesDuLieu(cat).flatMap((jauge) => {
      const portee = jauges?.[jauge.id];
      return portee ? [{ nom: jauge.label, palier: palierDeLaJauge(jauge, portee.score)?.label }] : [];
    }),
  };
}

/** L'emploi d'un habitant en armes : son poste au lieu, dont il est le chef nommé ou l'un des hommes. */
export interface EmploiEnArmes { readonly lieu: string; readonly poste: PosteDuLieu; readonly chef?: true }

/** L'habitant d'emploi `emploi` tient-il encore son poste : le chef nommé, tant que la carte l'y laisse ; le `rang`-ième homme (0, le
 *  premier), tant que le poste en garde davantage. PUR. */
export function tientSonPoste(s: Jeu, { lieu, poste, chef }: EmploiEnArmes, rang: number): boolean {
  const place = s.worldMap?.places.find((p) => p.id === lieu);
  if (!place) return false;
  return chef ? chefDuPoste(s, place.id, poste)?.nom !== undefined : rang < nombreDHommes(place.effectif, poste);
}
