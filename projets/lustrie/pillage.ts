/** Les fouilles offertes au groupe dans le lieu courant. Lustria 84 l.9-11, l.44-51. MyEdO/game#6505 */
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { t } from '../../src/i18n';
import { isOutOfAction, nomEnVue, poursuitesEnVue, siteDuLieuEnVue, siteEnVue, humanizeRefus, type GesteFermable } from '../../src/noyau';
import { rencontreDuSite } from './maitre';

function action(id: string, titre: string, { geste, refus }: GesteFermable) {
  return { id, titre, refus: humanizeRefus(refus), jouer: () => ({ type: geste.verbe, args: geste.args }) };
}

/** Une entrée par site, une fouille par héros, puis la sortie vers la carte. */
export function pillage(o: PartieDeLHote) {
  const s = o.partie.etat();
  const acces = siteDuLieuEnVue(s);
  const poursuites = poursuitesEnVue(s);
  const site = siteEnVue(s);
  // MyEdO/game#6505 : l'affrontement emprunte la partie ouverte. Seul le clic consomme un id de scène.
  const victoire = site?.victoire;
  const maitre = site && victoire && s.campaignDoc && rencontreDuSite(site.rangee.id, s.campaignDoc, s.catalogue);
  return [
    ...(poursuites.length ? poursuites : site?.fouilles ?? []).flatMap((f) => f.gestes.map((g) => {
      const heros = nomEnVue(s, g.heros) ?? g.heros;
      const titre = f.jours ? t('site.fouilleDuree', { nom: f.nom, heros, jours: f.jours }) : t('site.fouille', { nom: f.nom, heros });
      const choix = { activite: f.nom + (f.jours ? ' · ' + f.jours + ' j' : ''), membre: heros };
      return { ...action(`fouille/${f.activite}/${g.heros}`, titre, g), choix };
    })),
    ...(maitre ? [{
      id: DEFI_DU_MAITRE, titre: 'Affronter le maître du site · ' + maitre.nom,
      refus: s.party.some((h) => !isOutOfAction(h, s.catalogue)) ? null : 'Aucun héros en état de combattre.',
      jouer: () => o.partie.entrer({
        scene: { ...maitre.scene, id: s.forgerUnId('scene') },
        combat: { rencontre: maitre.rencontre, onVictory: victoire },
      }),
    }] : []),
    ...(acces ? [action(acces.geste.verbe, acces.nom, acces)] : []),
  ];
}

export const DEFI_DU_MAITRE = 'affronterLeMaitre';
