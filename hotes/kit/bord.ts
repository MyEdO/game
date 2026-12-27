/**
 * Le bord au kit (MyEdO/game#7160, #4411) : les postes où l'on affecte les héros, autour du mât, ou les Activités de leur
 * semaine en mer ; à droite l'état du navire et ce que la journée jouera, la station du héros choisi, ou ce que chacun
 * engage dans la semaine ; au bandeau, qui l'on affecte. Chaînes HTML que dessine `bord.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Element, Entite, Formulaire, Saisie } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { CADRES, aLaPlace, cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import { bouton, designe, dessinerLesElements, gesteDuBouton, saisie, saisieALaPlace, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { apercuDe, cadre, esc, moinsPlus, onglets, ouvrir, plaque, retour, rond } from './kit';
import { auxSeparateurs, filet, ligneDeListe, separateur } from './listes';
import { prose } from './pages';
import { calque } from './paysage';
import { poste } from './scene';
import { de, ligne, rubrique } from './textes';
import { etatDuNavire, voieDe } from './trajet';

/** Le gabarit du bord. */
export const BORD = {
  cadres: [
    { role: 'cartouche', ruban: '', zones: ['fenetre.corps'] },
    { role: 'colonne-droite', ruban: 'Le bord', zones: ['fenetre.corps', 'fenetre.gestes'] },
    { role: 'ouvrir-1', ruban: '', zones: ['exploration.gestes'] },
  ],
  socle: ['groupe.heros'], classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même du bord. */
const MOTS = { postes: 'Postes de bord', semaine: 'Activités de la semaine', onglet: 'La semaine', chacun: 'une Activité par héros', station: 'Station',
  jouera: 'Ce que la journée jouera', marins: 'marins', jour: { mer: 'jour en mer', fleuve: 'jour de navigation' }, plafond: 'Plafond', revenir: 'Revenir à la traversée' };

/** Ce que l'écran tient hors de la partie : le héros que l'on affecte, et sa station ouverte à la place du navire. */
export interface TenueDuBord { membre?: string; station?: boolean }
type Zones = Partial<ZonesDeLEcran>;
type DuType<T extends Element['type']> = Extract<Element, { type: T }>;
const elementsDe = <T extends Element['type']>(es: readonly Element[], type: T) => es.filter((e): e is DuType<T> => e.type === type);

/** Le trajet des zones `z` descend-il un fleuve ? */
const surLeFleuve = (z: Zones): boolean => voieDe(z['fenetre.corps'] ?? []) === 'fleuve';
const HEROS = 'bord/heros/';
const boutonsDe = (h: Entite, base: string): Bouton[] => elementsDe(h.elements, 'bouton').filter((b) => b.id.startsWith(base));
const tenuPar = (h: Entite, base: string) => boutonsDe(h, base).find((b) => b.presse);
/** Ce qui rend un poste ou une station au choix du jeu. */
const LIBRE = 'libre';

/** Les places de la scène, autour du mât, le centre et le haut de chacune, dans l'ordre de l'hôte ; ce qui n'y tient pas
 *  se lit au panneau. */
const PLACES_DU_PONT = {
  postes: [[245, 290], [415, 290], [600, 20], [600, 150], [585, 290], [755, 290], [245, 430], [415, 430], [585, 430], [755, 430]],
  semaine: [[590, 150], [245, 320], [740, 260], [550, 440], [230, 445]],
} as const;

/** Le poste ou l'Activité `b` du héros choisi à sa place du pont : ses tenants, ce qu'il demande, la place qu'un occupé
 *  offre encore au héros choisi ; celui qu'il tient en lumière, un refusé fermé, sa raison au survol. */
function auPont(b: Bouton, [x, y]: readonly [number, number], tenants: readonly Entite[], d: DessinsDeLHote): string {
  const ferme = b.refus !== null;
  const geste = ferme ? `${designe('bouton', b.id)}${apercuDe(b.apercu)} aria-disabled="true" data-bulle="${esc(b.refus)}"` : gesteDuBouton(b);
  return poste({
    nom: esc(b.libelle), sous: esc(b.exige ?? ''), icone: d.icone(b.dessin ?? 'navigation/repos'), ferme, vise: b.presse,
    tenants: tenants.map((h) => d.portrait(h.id.slice(HEROS.length), 'moyen', b.presse)), ...(b.presse || ferme || !tenants.length ? {} : { plus: d.icone('interface/ajouter') }),
    attrs: `role="button" tabindex="0" ${geste}${b.presse ? ' aria-current="true"' : ''} data-mobile style="left:${x}px;top:${y}px"`,
  });
}

type Nombre = Extract<Saisie, { type: 'saisieNombre' }>;
/** Ce qu'un héros engage dans son Activité (`f`) : le nombre écrit ou réglé par ses ronds, qui se joue aussitôt, son
 *  plafond et ce qui le borne. */
function engagement(f: Formulaire, d: DessinsDeLHote): string {
  const nombre = (s: Nombre) => saisieALaPlace(s, `<span>${esc(s.libelle)}</span>${moinsPlus(`<b class="chiffres"><input type="number" value="${s.valeur}" min="${s.min}" max="${s.max}" step="${s.pas}" aria-label="${esc(s.libelle)}"></b>`, {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, attrsMoins: `data-pas="${-s.pas}"`, attrsPlus: `data-pas="${s.pas}"`, moins: s.valeur > s.min, plus: s.valeur < s.max,
  })}`);
  const reglee = f.champs.find((c): c is Nombre => c.type === 'saisieNombre');
  return `<form class="engagement" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit">${f.champs.map((c) => (c.type === 'saisieNombre' ? nombre(c) : saisie(c))).join('')}</form>
    ${reglee ? ligne({ libelle: MOTS.plafond, valeur: String(reglee.max), format: 'nombre' }) : ''}${(f.limites ?? []).map((p) => ligne({ libelle: esc(p.libelle), valeur: esc(p.valeur ?? ''), format: 'nombre' })).join('')}`;
}

/** L'écran du bord sur ses zones `z` (`BORD`), l'`avis` de l'hôte en tête de son panneau, sur le `decor` que l'hôte peint. */
export function bord(z: Zones, d: DessinsDeLHote, { avis = '', decor = '', membre, station = false }: TenueDuBord & { avis?: string; decor?: string } = {}): string {
  const corps = elementsDe(z['fenetre.corps'] ?? [], 'entite'), navire = corps.find((e) => e.id === 'bord/navire');
  const membres = corps.filter((e) => e.id.startsWith(HEROS)), choisi = membres.find((h) => h.id === HEROS + membre) ?? membres[0];
  if (!navire || !choisi) return '';
  const semaine = boutonsDe(choisi, 'activite/').length > 0, base = semaine ? 'activite/' : 'poste/';
  const offerts = boutonsDe(choisi, base).filter((b) => b.id !== base + LIBRE), places = PLACES_DU_PONT[semaine ? 'semaine' : 'postes'];
  const puces = elementsDe(navire.elements, 'puce'), valeur = (id: string) => puces.find((p) => p.id === id)?.valeur;
  const marins = valeur('marins'), jour = valeur('jour');
  const surnom = esc(choisi.nom.split(' ')[0]);
  const enTexte = (b: Bouton) => bouton({ ...b, focus: b.presse, detail: b.presse ? null : b.detail }, d, 'petite');
  const horsDuPont = offerts.slice(places.length).map(enTexte).join('');
  const auChoixDuJeu = (cle: string) => boutonsDe(choisi, cle).filter((b) => b.id === cle + LIBRE)
    .map((b) => plaque(esc(b.libelle), `${gesteDuBouton(b)} aria-pressed="${b.presse}"`, { armee: b.presse, fermee: b.refus !== null, titre: esc(b.refus ?? '') })).join('');

  const duNavire = () => ({
    corps: `${avis}${etatDuNavire(navire)}${horsDuPont ? `<div class="au-bord">${horsDuPont}</div>` : ''}${navire.jouera?.length ? `${filet({ fondu: true })}${rubrique({ texte: MOTS.jouera })}
    ${navire.jouera.map((p) => ligneDeListe({ marque: rond(d.icone(p.icone ?? 'navigation/des'), esc(p.libelle), '', 'menu', { arme: true, marque: true }), nom: esc(p.libelle), precision: auxSeparateurs(p.valeur ?? '') })).join('')}` : ''}`,
    geste: auChoixDuJeu('poste/'),
  });
  const deLaStation = () => {
    const stations = boutonsDe(choisi, 'station/').filter((b) => b.id !== 'station/' + LIBRE), tenue = stations.find((b) => b.presse);
    return { liste: true, geste: auChoixDuJeu('station/'),
      corps: `${avis}<div class="au-bord">${stations.map(enTexte).join('')}</div>${tenue?.detail ? prose([tenue.detail], 'station', { table: d.table }) : ''}` };
  };
  const deLaSemaine = () => ({
    corps: `${avis}${horsDuPont ? `<div class="au-bord">${horsDuPont}</div>` : ''}${membres.flatMap((h) => {
      const engages = elementsDe(h.elements, 'formulaire');
      return engages.length ? [`${rubrique({ texte: [esc(tenuPar(h, base)?.libelle ?? ''), esc(h.nom.split(' ')[0])].filter(Boolean).join(separateur()) })}${engages.map((f) => engagement(f, d)).join('')}`] : [];
    }).join(filet({ fondu: true }))}`,
    geste: dessinerLesElements(z['fenetre.gestes'] ?? [], d),
  });
  const tetes = semaine ? [MOTS.onglet] : [BORD.cadres[1].ruban, `${MOTS.station} ${de(surnom)}`];
  const ouverte = station && !semaine ? 1 : 0;
  const dossier = (z['exploration.gestes'] ?? []).find((b) => b.place === 'ecrans');
  const dit = (h: Entite) => {
    const bordee = membres.find((m) => m.id === `bord/${h.id}`), [tenu, aLaStation] = bordee ? [tenuPar(bordee, base), tenuPar(bordee, 'station/')] : [];
    const texte = [tenu?.libelle, aLaStation?.id === 'station/' + LIBRE ? '' : aLaStation?.libelle].filter(Boolean).join(' · ');
    return { choisi: bordee === choisi, attrs: bordee ? `data-bord-heros="${esc(bordee.id.slice(HEROS.length))}"` : '', ...(texte ? { dit: { texte: esc(texte) } } : {}) };
  };
  return `<div class="bord-du-navire">${ecran({
    nom: semaine ? MOTS.semaine : MOTS.postes, classe: BORD.classe, decor: '',
    cadres: [
      decor,
      cartoucheAuTitre({ icone: d.icone('nautique/cordage'), nom: semaine ? MOTS.semaine : MOTS.postes, cle: 'titre', attrs: 'id="titre" data-piece="cartouche"',
        sous: [[esc(navire.nom), !semaine && marins && marins !== '0' && `${esc(marins)} ${MOTS.marins}`, jour && `${esc(jour)}${jour === '1' ? 'ᵉʳ' : 'ᵉ'} ${MOTS.jour[surLeFleuve(z) ? 'fleuve' : 'mer']}`].filter(Boolean).join(separateur()), ...(semaine ? [MOTS.chacun] : [])] }),
      `<div class="au-pont" data-zone="fenetre.corps">${offerts.slice(0, places.length).map((b, k) => auPont(b, places[k], membres.filter((h) => tenuPar(h, base)?.id === b.id), d)).join('')}</div>`,
      cadre(colonneAuxPlaces('colonne-droite', semaine ? deLaSemaine() : ouverte ? deLaStation() : duNavire()), {
        fond: 'bois', tete: onglets(tetes.map((t, k) => [`onglet-${k + 1}`, t]), `onglet-${ouverte + 1}`, { place: (id) => aLaPlace('colonne-droite', id, 'onglets') }),
        attrs: `id="bord" data-piece="colonne-droite" ${place(CADRES['colonne-droite'])}` }),
      dossier ? ouvrir(esc(dossier.libelle), d.icone(dossier.icone ?? 'nautique/coque'), `data-piece="ouvrir-1" ${place(CADRES['ouvrir-1'])} ${gesteDuBouton(dossier)}`) : '',
      bandeauDesHeros(z['groupe.heros'] ?? [], d, '', dit),
      semaine ? '' : retour(MOTS.revenir, d.icone('scenario/voyage'), `data-piece="retour" ${place(CADRES.retour)} data-bord="retour"`),
    ].join(''),
  })}</div>`;
}

const COGUE = `<svg aria-hidden="true" class="cogue" viewBox="0 0 1280 720">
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
const BARGE = `<svg aria-hidden="true" class="cogue" viewBox="0 0 1280 720">
  <g transform="translate(602 560) scale(1.2)">
    <path d="M-330 -40h640l-44 58h-552z" fill="#07050a"/><path d="M-344 -48h668v10h-668z" fill="#07050a"/>
    <path d="M-250 -112h210v66h-210z" fill="#07050a"/><path d="M-264 -122h238v12h-238z" fill="#07050a"/>
    <path d="M-222 -94h34v24h-34zM-162 -94h34v24h-34zM-102 -94h34v24h-34z" fill="#c9923c" opacity=".55"/>
    <path d="M60 -48v-292" stroke="#07050a" stroke-width="9"/><path d="M-44 -306l208 -18" stroke="#07050a" stroke-width="6"/>
    <path d="M-38 -302c60 12 136 6 196 -16 10 54 8 108 -8 160-54 20-128 24-184 10-14-50-14-104-4-154z" fill="#5a1a1a"/>
    <path d="M-38 -302c60 12 136 6 196 -16 10 54 8 108 -8 160-54 20-128 24-184 10-14-50-14-104-4-154z" fill="url(#ombreVoileBarge)"/>
    <defs><linearGradient id="ombreVoileBarge"><stop stop-color="#000" stop-opacity=".5"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient></defs>
    <path d="M60 -336L300 -44M60 -336L-300 -44" stroke="#07050a" stroke-width="1.4" fill="none"/>
    <path d="M150 -48v-26h34v26M196 -48v-34h40v34" fill="#07050a"/>
    <path d="M-318 -40L-420 26" stroke="#07050a" stroke-width="6"/><path d="M-440 20l32 18-14 12-34 -16z" fill="#07050a"/>
    <path d="M-330 -26h626" stroke="#3b2a1c" stroke-width="2" opacity=".8"/>
  </g></svg>`;
/** Le navire vu de travers sur la mer du soir, ou la barge entre ses rives, sous les postes. */
const decorDuBord = (d: DessinsDeLHote, auFleuve: boolean): string =>
  `<div class="mer-du-bord">${calque(d.paysage(['ciel-soir', auFleuve ? 'relief-fleuve' : 'relief-mer', 'voile-coins']))}${auFleuve ? BARGE : COGUE}</div>`;

/** Le bord que tient le panneau `disposition` de l'hôte : la semaine en mer, ou les postes que la page ouvre (`postes`) ;
 *  vide pour tout autre. */
export function bordDuPanneau(z: Zones, d: DessinsDeLHote, disposition: string, avis: string, { postes = false, ...tenue }: TenueDuBord & { postes?: boolean } = {}): string {
  return disposition === 'activitesEnMer' || postes ? bord(z, d, { ...tenue, avis, decor: decorDuBord(d, surLeFleuve(z)) }) : '';
}
