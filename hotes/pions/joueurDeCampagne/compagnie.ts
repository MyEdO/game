/** La fiche, la création et le pied de page de la compagnie. */
import { type DepartEnScene, type enScene, groupeEnScene } from '../../../src/hote/enScene';
import { t } from '../../../src/i18n';
import { esc } from '../../kit/kit';
import { type Seance, commencee, etat, refusDuGeste, table } from './seance';
import type { FicheOuverte } from '../../../src/hote/elements';
import { vueDeGestion } from '../partieDeGestion';
import { enCommun, ficheEnScene } from '../../../src/hote/ficheEnScene';
import { choseDOffice } from '../../kit/ficheDeScene';
import { joue } from '../../kit/elements';
import { COMMANDES } from '../../kit/commandes';
import { enLettres } from '../../kit/enLettres';
import { gesteDuBoutonDeScene } from '../../kit/piecesDeScene';
import { voyageursEnScene } from '../../../src/hote/voyageurs';
import type { VueDeLaSemaine } from '../../kit/semaineDeScene';

/** Le geste qui mène à ce que porte le membre `m`, à la page de la compagnie. MyEdO/game#7875 */
export const alleger = (m: NonNullable<DepartEnScene['aAlleger']>) => ({ nom: t('ecran.enScene.alleger', { nom: m.nom }), attrs: `data-alleger="${esc(m.id)}"` });
/** La fiche `ouverte` en scène, ouverte à sa chose, sinon à la première de son onglet. MyEdO/game#7875 */
export const montrerLaFiche = (seance: Seance, s: ReturnType<typeof etat>, ouverte: FicheOuverte, vue: ReturnType<typeof vueDeGestion>['zones']): void => {
  let zones = vue, { objet } = ouverte, ajouts = ficheEnScene(s, ouverte)!;
  const pressee = !!zones['fiche.objet'].length || !!ajouts.arme;
  if (!pressee) {
    objet = choseDOffice(zones, seance.onglet);
    const fiche = { porteur: ouverte.porteur, objet };
    ajouts = ficheEnScene(s, fiche)!;
    if (!ajouts.arme) ({ zones } = vueDeGestion(table(seance), { fiche }, (_, jeu) => refusDuGeste(seance, jeu)));
  }
  seance.barre.replaceChildren();
  seance.route.hidden = true;
  seance.afficher({ type: 'repos', refus: null });
  seance.grandeScene.enFond({ fiche: { zones, scene: ajouts, onglet: seance.onglet, objet, pressee, deroule: seance.deroule, refus: seance.refus } });
};
/** L'étape de la création que tient la page, le dé qu'elle jette devant elle. MyEdO/game#7875 */
export const montrerLaCreation = (seance: Seance, s: ReturnType<typeof etat>, vue: ReturnType<typeof vueDeGestion>['zones'], duJet: ReturnType<typeof vueDeGestion>['duJet']): void => {
  seance.barre.replaceChildren();
  seance.route.hidden = true;
  seance.afficher(vue['fenetre.titre'].length ? { type: 'panneau', zones: { ...vue, 'creation.titre': [], 'journal.lignes': [] }, refus: null, monde: null, duJet, scene: { rencontre: null } } : { type: 'repos', refus: null });
  const ecran = { creation: { zones: vue, regarde: seance.regarde, refus: seance.refus } };
  const origines = seance.joueur.origines();
  if (commencee(seance)) seance.grandeScene.enFond(ecran);
  else seance.grandeScene.montrerLeDepart(s, ecran, (origines.find((x) => x.id === seance.origine) ?? origines[0])?.scene ?? seance.joueur.sceneDuDepart());
  seance.section.querySelector('.gs-etapes > .tenu')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
};
/** Le groupe qui se compose, devant le lieu d'où il part ; les dés d'un héros qui vient d'y entrer tiennent la main devant lui
 *  (MyEdO/game#7589). MyEdO/game#7801 */
export const montrerLesVoyageurs = (seance: Seance, s: ReturnType<typeof etat>, vue: ReturnType<typeof vueDeGestion>['zones'], duJet: ReturnType<typeof vueDeGestion>['duJet'], enMemoire: string | null): void => {
  const sousLesDes = vue['fenetre.titre'].length > 0;
  seance.barre.replaceChildren();
  seance.route.hidden = true;
  seance.afficher(sousLesDes ? { type: 'panneau', zones: { ...vue, 'journal.lignes': [] }, refus: null, monde: null, duJet, scene: { rencontre: null } } : { type: 'repos', refus: null });
  const { zones, comptes } = voyageursEnScene(s, vue, seance.joueur.depart(), seance.horsPartie);
  const n = s.party.length, dits = [seance.refus, enMemoire, ...[...seance.retirees, ...vue['groupe.avis']].map((l) => l.texte)].filter(Boolean).join(' ') || null;
  const [creer, importer] = [vue['groupe.gestes'], vue['groupe.import']].map((z) => z.flatMap((b) => (b.type === 'bouton' ? [gesteDuBoutonDeScene(b)] : [])));
  const outils = [...creer.map((b) => ({ ...b, touche: 'N' })), ...importer];
  seance.grandeScene.montrerLeDepart(s, { fondation: {
    zones, comptes, regardee: seance.regardee, refus: dits, equipe: t('ecran.groupe.votreGroupe'), outils, sousLesDes,
    choix: vue['groupe.coeur'].flatMap((c) => c.valeurs.map((v) => ({ nom: `${c.libelle} ${v.libelle}`, attrs: joue(v.jeu), tenue: v.presse }))),
    geste: { id: 'commencer', libelle: n > 1 ? t('ecran.groupe.partirA', { nombre: enLettres(n) }) : t('ecran.groupe.partir'), refus: seance.joueur.refusDuDepart() },
    retour: { id: 'laisser', libelle: seance.sortie.libelle, refus: null },
    ...(seance.abandon ? { demande: {
      question: t('ecran.groupe.abandonner.demande'),
      oui: { nom: t('ecran.groupe.abandonner'), attrs: 'data-geste="abandonner"' }, non: { nom: t('ecran.groupe.abandonner.non'), touche: 'Échap', attrs: 'data-geste="continuer"' },
    } } : {}),
  } }, seance.joueur.sceneDuDepart());
};
/** La bourse de la bande, et ce que lui coûte la semaine. */
export const bourseDeLaBande = (s: ReturnType<typeof etat>) => {
  const { argent, semaine } = groupeEnScene(s);
  return { argent, precision: semaine };
};
/** La bande au pied de l'écran, chacun ouvrant sa fiche. */
export const auPied = (equipe: NonNullable<ReturnType<typeof enScene>>['equipe']) =>
  equipe.map((h, i) => ({ ...h, attrs: joue({ fiche: { porteur: h.id } }) + (i === 0 ? ` data-touche="${COMMANDES.fiche.touche}"` : '') }));
export const laSemaineEnVue = (seance: Seance, { page, choisis, volet }: NonNullable<typeof seance.semaine>): VueDeLaSemaine => {
  const s = etat(seance);
  return { semaine: page.enVue(choisis), choisis, volet, commun: enCommun(s, choisis), nominations: groupeEnScene(s).nominations, attente: null, refus: seance.refus };
};
