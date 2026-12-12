/** Un lieu pendant l'interlude. Chaque épingle ouvre les gestes projetés pour le membre choisi. MyEdO/game#5742 */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Element, Entite } from '../../src/hote/elements';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { carte } from './figures';
import type { Gabarit } from './gabarits';
import { sceau } from './marques';
import { cadre, coins, esc, medaillon, retour, rond } from './kit';
import type { DomaineEnVue } from '../../src/hote/domaines';
import { panoramaDeLaColonie } from './cote';
import { planDeVille } from './ville';

export const LIEU = {
  titre: { icone: 'scenario/ville', zone: 'fenetre.titre' },
  cadres: [
    { role: 'colonne-droite', ruban: '', zones: ['fenetre.corps', 'fenetre.reglages', 'journal.lignes'] },
    { role: 'carte-de-la-ville', ruban: '', zones: ['fenetre.corps'] },
    { role: 'colonne-gauche', ruban: 'L’interlude', zones: ['fenetre.corps'] },
    { role: 'note', ruban: '', zones: ['fenetre.etape'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

export interface ChoixDuLieu { membre?: string; service?: string; colonie?: DomaineEnVue }
type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;

/** La sélection est locale à la page. Les choix d'une Activité viennent de la partie, même après rechargement. */
export function lieu(z: Zones, d: DessinsDeLHote, selection: ChoixDuLieu = {}, avis = ''): string {
  const [droite, plan, gauche, note] = LIEU.cadres;
  const elements = (es: Element[]) => dessinerLesElements(es, d);
  const corps = z[droite.zones[0]] ?? [];
  const ligne = (id: string) => corps.flatMap((e) => e.type === 'ligne' && e.id === 'repit/' + id ? [esc(e.texte)] : []).join('');
  const membres = corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('repit/') && e.id !== 'repit/depots');
  const actif = membres.find((m) => m.id === selection.membre)
    ?? membres.find((m) => m.elements.some((e) => e.id === 'activite' && (e.type === 'liste' || e.type === 'choix') && e.valeurs.some((b) => b.presse)))
    ?? membres[0];
  const heros = (m: Entite) => z[LIEU.socle[0]]?.find((h) => h.id === m.id.replace('repit/', 'heros/'))?.elements ?? [];
  const portrait = (m: Entite) => elements(heros(m).filter((x) => x.type === 'portrait'));
  const puce = (m: Entite, id: string) => m.elements.flatMap((x) => x.type === 'puce' && x.id === id ? [esc(x.valeur ?? x.libelle)] : []).join('');
  const choix = (m: Entite) => `data-membre-du-lieu="${esc(m.id)}"`;
  const cartes = membres.map((m) => `<div>${carte({
    nom: esc(m.nom), sous: heros(m).flatMap((x) => x.type === 'ligne' ? [esc(x.texte)] : []).join(' · '),
    portrait: portrait(m), attrs: choix(m), choisie: m === actif,
    corps: elements(heros(m).filter((x) => x.type === 'jauge')) + puce(m, 'bourse'),
  })}</div>`);
  const rangs = membres.map((m) => `<button type="button" class="habitant" ${choix(m)} aria-pressed="${m === actif}">
    ${portrait(m)}<span><b class="gothique">${esc(m.nom)}</b><small>${puce(m, 'evenement')}</small></span><strong>${puce(m, 'restantes')}</strong></button>`).join('');
  const gestes = actif?.elements.filter((x) => x.type !== 'puce') ?? [];
  const depot = (x: Element) => x.id.startsWith('depot/');
  const services = [
    { id: 'achats', nom: 'Échoppes', icone: 'ressource/bourse', x: 46, y: 42, contenu: corps.filter((x) => x.type === 'bouton') },
    { id: 'activites', nom: 'Activités', icone: 'repos/chope', x: 28, y: 46, contenu: gestes.filter((x) => x.id !== 'order' && !depot(x)) },
    { id: 'commandes', nom: 'Commandes', icone: 'objet/marteau', x: 65, y: 23, contenu: gestes.filter((x) => x.id === 'order') },
    { id: 'banque', nom: 'Banque', icone: 'ressource/bourse', x: 61, y: 73, contenu: [...gestes.filter(depot), ...corps.filter((x) => x.id === 'repit/depots')] },
    { id: 'domaines', nom: 'Domaines', icone: 'scenario/ville', x: 23, y: 74, contenu: corps.filter((x) => x.id.startsWith('domaine/')) },
    { id: 'journal', nom: 'Journal', icone: 'navigation/journal', x: 72, y: 49, contenu: z[droite.zones[2]] ?? [] },
  ].filter((s) => s.contenu.length);
  const service = services.find((s) => s.id === selection.service) ?? services[0];
  const journal = services.find((s) => s.id === 'journal');
  const coin = journal ? coins(rond(d.icone(journal.icone), journal.nom, `data-service="journal" aria-pressed="${service === journal}"`, 'grand', { arme: service === journal }), place(CADRES.coins)) : '';
  const epingles = services.filter((s) => s !== journal).map((s) => `<button type="button" class="enseigne bois" data-service="${s.id}" aria-pressed="${s === service}" style="left:${s.x}%;top:${s.y}%">${medaillon(d.icone(s.icone), { taille: 'petit' })}${esc(s.nom)}</button>`).join('');
  const contenu = service?.contenu.map((e) => {
    if (e.type === 'bouton' && e.id === 'pratiquer') return bouton({ ...e, focus: e.refus === null }, d);
    const presse = e.type === 'liste' ? e.valeurs.find((b) => b.presse) : undefined;
    return presse ? `<details><summary><span class="gothique">${esc(presse.libelle)}</span> · Modifier</summary>${elements([e])}</details>` : elements([e]);
  }).join('') ?? '';
  const nom = z[LIEU.titre.zone]?.[0]?.texte ?? '';
  const titre = cartoucheAuTitre({ icone: d.icone(LIEU.titre.icone), nom: esc(nom), sous: ligne('semaines') });
  const fiche = actif ? `<div class="visiteur">${portrait(actif)}<span><b class="gothique">${esc(actif.nom)}</b><small>${puce(actif, 'px')} PX · ${puce(actif, 'bourse')}</small></span>${elements(heros(actif).filter((x) => x.type === 'bouton'))}</div>` : '';
  const panneau = cadreA(CADRES[droite.role], fiche + avis + elements(z[droite.zones[1]] ?? []) + contenu, { fond: 'bois', classe: 'services', ruban: service?.nom ?? '' });
  const decor = selection.colonie
    ? panoramaDeLaColonie(selection.colonie, undefined, () => 'data-colonie="colonie"')
      + `<div class="enseignes-colonie">${epingles}</div>`
    : planDeVille() + epingles;
  const ville = `<div class="place-cadre ville" ${place(CADRES[plan.role])} data-extension="xy">${cadre(decor, { fond: 'parchemin' })}</div>`;
  const suite = cadreA(CADRES[gauche.role], `<b class="gothique">Activités restantes</b>${rangs}`, { fond: 'bois', ruban: gauche.ruban, classe: 'habitants' });
  const perte = ligne('cloture');
  const nouvelles = elements(z[note.zones[0]] ?? []) + (perte ? `<div class="perte">${sceau(d.icone('marchand/pieces'))}<span>${perte}</span></div>` : '') + ligne('regional');
  const avisDuLieu = nouvelles ? `<div class="place-cadre nouvelles" ${place(CADRES[note.role])}>${nouvelles}</div>` : '';
  const fin = (z[LIEU.geste] ?? []).map((b) => b.type === 'bouton'
    ? retour(esc(b.libelle), d.icone('interface/attendre'), `${place(CADRES.retour)} ${gesteDuBouton(b)}${b.refus ? ' disabled title="' + esc(b.refus) + '"' : ''}`)
    : elements([b])).join('');
  const cadres = titre + ville + panneau + suite + avisDuLieu + coin + `<div data-zone="${LIEU.geste}">${fin}</div>`;
  return `<div class="interlude">${ecran({ nom, classe: LIEU.classe, cadres, socle: { cartes } })}</div>`;
}
