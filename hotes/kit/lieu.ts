/** Un lieu pendant l'interlude. Chaque enseigne ouvre les gestes projetés pour le membre choisi. MyEdO/game#5742 */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Element, Entite, Jauge, Puce } from '../../src/hote/elements';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { carte, rang } from './figures';
import type { Gabarit } from './gabarits';
import { rangDePas, sceau } from './marques';
import { cadre, coins, esc, medaillon, retour, rond } from './kit';
import { separateur } from './listes';
import { etiquette, nom, sousTitre, titre } from './textes';
import type { DomaineEnVue } from '../../src/hote/domaines';
import { panoramaDeLaColonie } from './cote';
import { planDeVille } from './ville';

export const LIEU = {
  titre: { icone: 'scenario/ville', zone: 'fenetre.titre' },
  cadres: [
    { role: 'colonne-gauche', ruban: 'L’interlude', zones: ['fenetre.corps'] },
    { role: 'carte-de-la-ville', ruban: '', zones: ['fenetre.corps'] },
    { role: 'colonne-droite', ruban: '', zones: ['fenetre.corps', 'fenetre.reglages', 'journal.lignes'] },
    { role: 'note', ruban: '', zones: ['fenetre.etape'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

export interface ChoixDuLieu { membre?: string; service?: string; colonie?: DomaineEnVue }
type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;

/** L'élément `id` de type `type` parmi `es`. */
const parmi = <T extends Element['type']>(es: readonly Element[], type: T, id: string) =>
  es.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);

/** La sélection est locale à la page. Les choix d'une Activité viennent de la partie, même après rechargement. */
export function lieu(z: Zones, d: DessinsDeLHote, selection: ChoixDuLieu = {}, avis = ''): string {
  const [gauche, plan, droite, note] = LIEU.cadres;
  const elements = (es: readonly Element[]) => dessinerLesElements([...es], d);
  const corps = z[droite.zones[0]] ?? [];
  const ligne = (id: string) => esc(parmi(corps, 'ligne', 'repit/' + id)?.texte ?? '');
  const membres = corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('repit/') && e.id !== 'repit/depots');
  const composee = (m: Entite) => parmi(m.elements, 'entite', 'composee');
  const actif = membres.find((m) => m.id === selection.membre) ?? membres.find(composee) ?? membres[0];
  const heros = (m: Entite) => z[LIEU.socle[0]]?.find((h) => h.id === m.id.replace('repit/', 'heros/'))?.elements ?? [];
  const portrait = (m: Entite) => elements(heros(m).filter((x) => x.type === 'portrait'));
  const choix = (m: Entite) => `data-membre-du-lieu="${esc(m.id)}"`;
  const icone = (e: Entite) => d.icone(parmi(e.elements, 'icone', 'icone')?.icone ?? 'repos/chope');

  // L'Activité en cours sur la carte du héros, ou l'attente du héros choisi qui n'en compose aucune.
  const enCours = (m: Entite) => {
    const a = composee(m);
    if (a) return `<div class="en-cours">${medaillon(icone(a), { taille: 'petit', inerte: true })}<i>${esc(a.nom)}</i></div>`;
    return m === actif && m.elements.some((x) => x.id === 'activite') ? etiquette({ texte: 'À envoyer en ville', teinte: 'or' }) : '';
  };
  const cartes = membres.map((m) => `<div>${carte({
    nom: esc(m.nom), sous: heros(m).flatMap((x) => x.type === 'ligne' ? [esc(x.texte)] : []).join(' · '),
    portrait: portrait(m), attrs: choix(m), choisie: m === actif,
    corps: elements(heros(m).filter((x) => x.type === 'jauge')) + enCours(m),
  })}</div>`);

  // Les Activités restantes : un rang par héros, l'Événement de sa période, ses losanges.
  const restantes = (m: Entite): Jauge | undefined => parmi(m.elements, 'jauge', 'restantes');
  const evenement = (m: Entite): Puce | undefined => parmi(m.elements, 'puce', 'evenement');
  const rangs = membres.map((m) => {
    const r = restantes(m);
    const e = evenement(m);
    return `<button type="button" class="habitant" ${choix(m)} aria-pressed="${m === actif}">${rang({
      portrait: portrait(m), nom: esc(m.nom), gothique: 'moyen',
      sous: e ? `${esc(e.libelle)}${separateur()}${esc(e.valeur ?? '')}` : '',
      fin: r ? `<div class="r">${rangDePas({ pleins: r.courant, total: r.max, taille: 'petit' })}</div>` : '',
    })}</button>`;
  }).join('');
  const intitule = membres.map(restantes).find(Boolean)?.libelle;
  const rythme = parmi(corps, 'ligne', 'repit/semaines')?.detail;
  const tete = (intitule ? titre({ texte: esc(intitule) }) : '') + (rythme ? sousTitre({ texte: esc(rythme) }) : '');
  const suite = membres.length ? cadreA(CADRES[gauche.role], `${tete}<div class="rangs">${rangs}</div>`, { fond: 'bois', ruban: gauche.ruban, classe: 'habitants' }) : '';

  // Les enseignes du plan : ce qu'on y fait, et qui y est envoyé.
  const gestes = actif?.elements.filter((x) => x.type !== 'puce' && x.type !== 'jauge' && x.id !== 'composee') ?? [];
  const depot = (x: Element) => x.id.startsWith('depot/');
  const fixes = [
    { id: 'achats', nom: 'Échoppes', quoi: 'Acheter et vendre', icone: 'ressource/bourse', x: 64, y: 58, contenu: corps.filter((x) => x.type === 'bouton') },
    { id: 'activites', nom: 'Activités', quoi: 'Entreprendre une Activité', icone: 'repos/chope', x: 40, y: 40, contenu: gestes.filter((x) => x.id !== 'order' && !depot(x)) },
    { id: 'commandes', nom: 'Commandes', quoi: 'Passer commande', icone: 'objet/marteau', x: 62, y: 20, contenu: gestes.filter((x) => x.id === 'order') },
    { id: 'banque', nom: 'Banque', quoi: 'Opérations bancaires', icone: 'ressource/bourse', x: 38, y: 76, contenu: [...gestes.filter(depot), ...corps.filter((x) => x.id === 'repit/depots')] },
    { id: 'domaines', nom: 'Domaines', quoi: 'Gérer les domaines', icone: 'scenario/ville', x: 64, y: 94, contenu: corps.filter((x) => x.id.startsWith('domaine/')) },
    { id: 'journal', nom: 'Journal', quoi: '', icone: 'navigation/journal', x: 72, y: 49, contenu: z[droite.zones[2]] ?? [] },
  ];
  // Chaque service du site (`service/<id>`, `ecranDuLieu`) prend, à son rang, la place d'une enseigne vacante.
  const vacantes = fixes.filter((s) => !s.contenu.length && s.id !== 'journal');
  const duSite = corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('service/')).map((e, k) => ({
    id: e.id, nom: e.nom, quoi: '', icone: parmi(e.elements, 'icone', 'icone')!.icone, x: vacantes[k].x, y: vacantes[k].y,
    contenu: e.elements.filter((x) => x.type !== 'icone'),
  }));
  const services = [...fixes.filter((s) => s.contenu.length), ...duSite];
  const service = services.find((s) => s.id === selection.service) ?? services[0];
  const journal = services.find((s) => s.id === 'journal');
  const coin = journal ? coins(rond(d.icone(journal.icone), journal.nom, `data-service="journal" aria-pressed="${service === journal}"`, 'grand', { arme: service === journal }), place(CADRES.coins)) : '';
  const envoyes = (id: string) => (id === 'activites' ? membres.filter(composee).map(portrait).join('')
    + (actif && !composee(actif) ? `<div class="fantome">${portrait(actif)}</div>` : '') : '');
  const enseignes = services.filter((s) => s !== journal).map((s) => `<button type="button" class="enseigne bois${s === service ? ' choisie' : ''}" data-service="${s.id}" aria-pressed="${s === service}" style="left:${s.x}%;top:${s.y}%">${medaillon(d.icone(s.icone), { taille: 'petit' })}<div>${nom({ texte: esc(s.nom), taille: 'petit' })}<span class="rubrique">${esc(s.quoi)}</span></div><div class="qui">${envoyes(s.id)}</div></button>`).join('');
  const decor = selection.colonie
    ? panoramaDeLaColonie(selection.colonie, undefined, () => 'data-colonie="colonie"')
      + `<div class="enseignes-colonie">${enseignes}</div>`
    : planDeVille() + enseignes;
  const ville = `<div class="place-cadre ville" ${place(CADRES[plan.role])} data-extension="xy">${cadre(decor, { fond: 'parchemin' })}</div>`;

  // Le lieu choisi : son nom, le héros qui s'y rend, l'Activité prise en entier, ses gestes, l'envoi au pied.
  const prise = service?.id === 'activites' && actif ? composee(actif) : undefined;
  const activite = prise ? `<div class="activite prise">${medaillon(icone(prise), { taille: 'petit', inerte: true })}<div>${nom({ texte: esc(prise.nom), taille: 'petit' })}${[parmi(prise.elements, 'ligne', 'enjeu')].flatMap((l) => l ? [`<i>${esc(l.texte)}</i>`] : []).join('')}</div></div>` : '';
  const puce = (m: Entite, id: string) => esc(parmi(m.elements, 'puce', id)?.valeur ?? '');
  const visiteur = actif ? `<div class="visiteur">${portrait(actif)}<span><b class="gothique">${esc(actif.nom)}</b><small>${puce(actif, 'px')} PX · ${puce(actif, 'bourse')}</small></span>${elements(heros(actif).filter((x) => x.type === 'bouton'))}</div>` : '';
  const contenu = service?.contenu.map((e) => {
    if (e.type === 'bouton' && e.id === 'pratiquer') return bouton({ ...e, focus: e.refus === null }, d);
    const presse = e.type === 'liste' ? e.valeurs.find((b) => b.presse) : undefined;
    return presse ? `<details><summary><span class="gothique">${esc(presse.libelle)}</span> · Modifier</summary>${elements([e])}</details>` : elements([e]);
  }).join('') ?? '';
  const teteDuLieu = service ? titre({ texte: esc(service.nom), cle: 'lieu' }) : '';
  const panneau = cadreA(CADRES[droite.role], teteDuLieu + visiteur + avis + activite + elements(z[droite.zones[1]] ?? []) + contenu, { fond: 'bois', classe: 'services' });

  const fenetre = z[LIEU.titre.zone]?.[0]?.texte ?? '';
  const titreDuLieu = cartoucheAuTitre({ icone: d.icone(LIEU.titre.icone), nom: esc(fenetre), sous: ligne('semaines') });

  // Les avis sous les Activités restantes, chacun à son sceau : la perte de la clôture, l'événement régional.
  const aSonSceau = (dessin: string, texte: string, classe: string) => (texte ? `<div class="avis ${classe}">${sceau(d.icone(dessin))}<span>${texte}</span></div>` : '');
  const nouvelles = elements(z[note.zones[0]] ?? []) + aSonSceau('marchand/pieces', ligne('cloture'), 'perte') + aSonSceau('expedition/rumeurs', ligne('regional'), 'regional');
  const avisDuLieu = nouvelles ? `<div class="place-cadre nouvelles" ${place(CADRES[note.role])}>${nouvelles}</div>` : '';
  const fin = (z[LIEU.geste] ?? []).map((b) => b.type === 'bouton'
    ? retour(esc(b.libelle), d.icone('interface/attendre'), `${place(CADRES.retour)} ${gesteDuBouton(b)}${b.refus ? ' disabled title="' + esc(b.refus) + '"' : ''}`)
    : elements([b])).join('');
  const cadres = titreDuLieu + suite + ville + panneau + avisDuLieu + coin + `<div data-zone="${LIEU.geste}">${fin}</div>`;
  return `<div class="interlude">${ecran({ nom: fenetre, classe: LIEU.classe, cadres, socle: membres.length ? { cartes } : undefined })}</div>`;
}
