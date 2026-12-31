/** Les nouvelles du monde telles qu'on les raconte dans une conversation (`Nouvelle`, `src/noyau/nouvelles.ts`). MyEdO/game#7917 */
import { dire, t } from '../i18n';
import type { ConversationEnVue, Nouvelle } from '../noyau';

/** Ce que quelqu'un dit de la nouvelle `f`. */
export function raconter(f: Nouvelle): string {
  switch (f.genre) {
    case 'prise': return dire('nouvelle.prise', { lieu: f.lieu.nom, tenant: f.tenant.nom });
    case 'issue': {
      if ('route' in f) return dire('nouvelle.combatEnRoute', { de: f.route[0].nom, a: f.route[1].nom });
      return dire(f.vainqueurs ? 'nouvelle.combat' : 'nouvelle.combatSansIssue', { lieu: f.lieu.nom });
    }
    case 'accord': return dire(f.suite === 'trahi' ? 'nouvelle.accordTrahi' : 'nouvelle.accordConclu', { par: f.par.nom, envers: f.envers.nom });
    case 'politique': return dire('nouvelle.politique', { choix: f.choix.nom });
    case 'defection': {
      const pour = f.pour ?? f.faction;
      if (!pour) return dire('nouvelle.chefParti', { chef: f.chef });
      return f.livre && 'lieu' in f ? dire('nouvelle.placeLivree', { lieu: f.lieu.nom, chef: f.chef, pour: pour.nom }) : dire('nouvelle.chefPasse', { chef: f.chef, pour: pour.nom });
    }
    case 'siege-d-une-place':
      if (f.suite === 'dispersee' || f.suite === 'rendue') return dire('nouvelle.siege.cedee', { lieu: f.lieu.nom });
      return dire(f.suite === 'enfermee' ? 'nouvelle.siege.fermee' : f.suite === 'liberee' ? 'nouvelle.siege.rouverte' : 'nouvelle.siege.affamee', { lieu: f.lieu.nom });
    case 'refugies': return f.vers.id === f.lieu.id ? dire('nouvelle.refugiesRentres', { lieu: f.lieu.nom }) : dire('nouvelle.refugies', { lieu: f.lieu.nom, vers: f.vers.nom });
    case 'delit': return dire('nouvelle.delit', { lieu: f.lieu.nom, acte: f.acte.nom });
    case 'embuscade': return dire(f.issue === 'detroussement' ? 'nouvelle.detroussement' : 'nouvelle.embuscade', { de: f.route[0].nom, a: f.route[1].nom });
    case 'expedition-partie': return dire('nouvelle.expeditionPartie', { site: f.site.nom });
    case 'expedition-rentree': return dire('nouvelle.expeditionRentree', { site: f.site.nom });
    case 'expedition-perdue': return dire('nouvelle.expeditionPerdue', { site: f.site.nom });
    case 'contrat-offert': return dire('nouvelle.travail', { lieu: f.lieu.nom, contrat: f.contrat.nom });
    case 'chasse': return dire(f.issue === 'mort' ? 'nouvelle.primeMort' : f.issue === 'perdu' ? 'nouvelle.primePerdue' : f.issue === 'fuite' ? 'nouvelle.primeRatee' : 'nouvelle.primePris', { cible: f.cible.nom });
  }
}

/** La réplique de la conversation `c`, en Markdown : celle du nœud, puis chaque nouvelle qu'il raconte (`raconter`), ou qu'il n'y en a pas. */
export const repliqueDite = ({ replique, nouvelles }: Pick<ConversationEnVue, 'replique' | 'nouvelles'>): string =>
  [replique, ...(nouvelles?.faits.length === 0 ? [t(`nouvelle.aucune.${nouvelles.sujet}`)] : nouvelles?.faits.map((f) => t('nouvelle.dite', { nouvelle: raconter(f) })) ?? [])].filter(Boolean).join('\n\n');
