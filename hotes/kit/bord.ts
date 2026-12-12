/** Le bord. Les emplacements et la silhouette viennent de la maquette de voyage #4411 et #5236. */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Entite } from '../../src/hote/elements';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { carte } from './figures';
import { esc, plaque, retour } from './kit';
import { ligne, rubrique } from './textes';

const PLACES: Record<string, [number, number]> = {
  vigie: [600, 20], mousse: [600, 150], capitaine: [245, 290], timonier: [415, 290], navigateur: [585, 290], artilleur: [755, 290],
  cuisinier: [245, 430], chirurgien: [415, 430], chansonnier: [585, 430], repos: [755, 430],
};
const ACTIVITES: Record<string, [number, number]> = {
  repos: [590, 150], 'commerce-opportunite': [245, 320], cartographie: [740, 260], 'entrainement-equipage': [550, 418],
  'entretien-du-navire': [230, 445],
};

const cogue = `<svg aria-hidden="true" class="cogue" viewBox="0 0 1280 720">
  <defs><linearGradient id="ombreVoileBord"><stop stop-color="#000" stop-opacity=".5"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient></defs>
  <g transform="translate(602 540) scale(1.2)">
    <path d="M-250 -60c20 50 60 76 110 80h250c60-4 110-40 140-96l-60 14h-380z" fill="#07050a"/>
    <path d="M-262 -110h120v52h-110z" fill="#07050a"/><path d="M-268 -110h132v-8h-132z" fill="#07050a"/>
    <path d="M150 -92h96l6 30-110 6z" fill="#07050a"/><path d="M144 -98h108v8H144z" fill="#07050a"/>
    <g stroke="#07050a" stroke-width="3"><path d="M-256 -110v-14M-236 -110v-14M-216 -110v-14M-196 -110v-14M-176 -110v-14M-156 -110v-14M158 -98v-12M178 -98v-12M198 -98v-12M218 -98v-12M238 -98v-12"/></g>
    <path d="M-10 -60v-330" stroke="#07050a" stroke-width="9"/><path d="M-150 -330h280" stroke="#07050a" stroke-width="6"/>
    <path d="M-144 -326c40 14 228 14 268 0 16 70 14 150-8 214-60 18-192 18-252 0-22-64-24-144-8-214z" fill="#5a1a1a"/>
    <path d="M-144 -326c40 14 228 14 268 0 16 70 14 150-8 214-60 18-192 18-252 0-22-64-24-144-8-214z" fill="url(#ombreVoileBord)"/>
    <path d="M-26 -392h32v16h-32z" fill="#07050a"/><path d="M-10 -420v30" stroke="#07050a" stroke-width="3"/><path d="M-10 -420l44 9-44 9z" fill="#7d2020"/>
    <path d="M-10 -388L290 -76M-10 -388L-262 -116M-136 -112l-40 50M116 -112l50 40M-10 -388L196 -98" stroke="#07050a" stroke-width="1.4" fill="none"/>
    <path d="M246 -86l90 -34 2 5-88 36z" fill="#07050a"/>
    <path d="M-250 -42h390" stroke="#3b2a1c" stroke-width="2" opacity=".8"/>
  </g></svg>`;

const idDe = (h: Entite) => h.id.slice('bord/heros/'.length);
const boutons = (h: Entite, base: string) => h.elements.filter((e): e is Bouton => e.type === 'bouton' && e.id.startsWith(base));
const choisi = (h: Entite, base: string) => boutons(h, base).find((b) => b.presse);
const valeur = (h: Entite, id: string) => h.elements.flatMap((e) => e.type === 'puce' && e.id === id ? [e.valeur] : [])[0];

type ZonesDuBord = Pick<ZonesDeLEcran, 'fenetre.corps' | 'fenetre.gestes' | 'groupe.heros'>;

export function bordDuNavire(z: ZonesDuBord, d: DessinsDeLHote, disposition: string, avis: string, membre = ''): string {
  const semaine = disposition === 'activitesEnMer';
  if (!semaine && disposition !== 'postesDeBord') return '';
  const membres = z['fenetre.corps'].filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('bord/heros/'));
  const navire = z['fenetre.corps'].find((e) => e.id === 'bord/navire');
  const actif = membres.find((h) => idDe(h) === membre) ?? membres[0];
  const base = semaine ? 'activite/' : 'poste/';
  if (navire?.type !== 'entite' || !actif || !boutons(actif, base).length) return '';
  const titre = semaine ? 'Activités de la semaine' : 'Postes de bord';
  const jour = valeur(navire, 'jour');
  const sous = [navire.nom, valeur(navire, 'marins') + ' marins', ...(jour ? ['jour ' + jour] : [])].join(' · ');
  const entete = cartoucheAuTitre({ icone: d.icone('voyage/ancre'), nom: titre, sous: esc(sous) });
  const ocean = d.paysage(['ciel-soir', 'relief-mer', 'voile-coins']);
  const decor = `<div class="mer-du-bord"><svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${ocean}</svg>${cogue}</div>`;
  const placeDuPoste = (b: Bouton) => {
    const id = b.id.slice(base.length);
    const pos = (semaine ? ACTIVITES : PLACES)[id];
    if (!pos) return '';
    const occupants = membres.filter((h) => choisi(h, base)?.id === b.id);
    const noms = occupants.map((h) => h.nom).join(', ');
    const affectation = occupants.length ? `<span class="tenants">${esc(noms)}</span>` : '';
    const competence = actif.elements.find((e) => e.id === 'competence/' + id);
    const texte = competence?.type === 'ligne' ? competence.texte : '';
    const largeur = semaine ? 218 : 158;
    const aide = [b.refus ?? b.detail, noms].filter(Boolean).join(' · ');
    return `<div class="poste-du-bord" ${place([pos[0] - largeur / 2, pos[1], largeur, 108])}>
      ${plaque(`<b class="gothique">${esc(b.libelle)}</b>${texte ? `<small>${esc(texte)}</small>` : ''}${affectation}`,
        gesteDuBouton(b) + ` aria-pressed="${b.presse}"`, { taille: 'petite', armee: b.presse, fermee: b.refus !== null, titre: esc(aide) })}</div>`;
  };
  const postes = boutons(actif, base);
  const pont = `<div class="postes-du-bord">${postes.map(placeDuPoste).join('')}</div>`;
  const restant = postes.filter((b) => !(semaine ? ACTIVITES : PLACES)[b.id.slice(base.length)]);
  const selection = choisi(actif, base);
  const billet = cadreA([25, 123, 385, 166], rubrique({ texte: esc(actif.nom) })
    + (selection ? `<strong>${esc(selection.libelle)}</strong>` : '')
    + `<p>${esc(selection?.detail ?? (semaine ? 'Une activité par héros.' : 'Choisissez un héros puis son poste.'))}</p>`, { classe: 'billet-du-bord' });
  const stats = navire.elements.flatMap((e) => e.type === 'puce' && !['jour', 'marins'].includes(e.id)
    ? [ligne({ libelle: esc(e.libelle), valeur: esc(e.valeur ?? '') })] : []).join('');
  const stations = boutons(actif, 'station/');
  const station = choisi(actif, 'station/');
  const panneau = semaine ? membres.map((h) => {
    const choix = choisi(h, base);
    const formulaires = h.elements.filter((e) => e.type === 'formulaire');
    return rubrique({ texte: esc(h.nom + ' · ' + (choix?.libelle ?? '')) })
      + formulaires.map((f) => {
        const nombre = f.champs.find((c) => c.type === 'saisieNombre');
        return dessinerLesElements([f], d) + (nombre ? ligne({ libelle: 'Plafond', valeur: nombre.max + ' CO' }) : '');
      }).join('');
  }).join('') + `<div data-zone="fenetre.gestes">${dessinerLesElements(z['fenetre.gestes'].filter((e) => e.id.startsWith('fenetreValider')), d)}</div>`
    : `<div class="stations">${stations.map((b) => bouton({ ...b, focus: b.presse, detail: b.presse ? null : b.detail }, d)).join('')}</div>
      ${station?.detail ? `<p>${esc(station.detail)}</p>` : ''}
      <details class="dossier-du-navire"><summary>Dossier du navire</summary>${stats}</details>`;
  const droite = cadreA(CADRES['colonne-droite'], avis + panneau + dessinerLesElements(restant, d),
    { fond: 'bois', classe: 'registre-du-bord', ruban: semaine ? 'La semaine' : 'Station · ' + esc(actif.nom) });
  const cartes = membres.map((h) => {
    const fiche = z['groupe.heros'].find((e) => e.id === 'heros/' + idDe(h));
    const sousTitre = fiche?.elements.find((e) => e.id === 'carriere');
    const situation = [choisi(h, base)?.libelle, choisi(h, 'station/')?.libelle].filter(Boolean).join(' · ');
    return `<div>${carte({ nom: esc(h.nom), attrs: `data-bord-heros="${esc(idDe(h))}"`, choisie: h === actif,
      portrait: d.portrait(idDe(h)), sous: sousTitre?.type === 'ligne' ? esc(sousTitre.texte) : '',
      corps: dessinerLesElements(fiche?.elements.filter((e) => e.type === 'jauge') ?? [], d) + esc(situation) })}</div>`;
  });
  const sortie = semaine ? '' : retour('Revenir à la traversée', d.icone('interface/revenir'), `${place(CADRES.retour)} data-bord="retour"`);
  return `<div class="le-bord">${ecran({ nom: titre, cadres: decor + entete + pont + billet + droite + sortie, socle: { cartes } })}</div>`;
}
