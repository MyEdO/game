/** Les quatre cadres du dossier des possessions (#4411). Les onglets rouvrent la fiche au
 * même porteur. Les gestes de localisation et de transfert restent ceux du noyau. */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite } from '../../src/hote/elements';
import { CADRES, cadreA, ecran } from './ecran';
import { bouton, carteDeLEntite, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { caseDeCarac } from './fiche';
import { croix, esc, jauge, medaillon, picto, ruban } from './kit';
import { filet } from './listes';
import { pionDuDecor } from './personnages';
import { glose, ligne, nom, rubrique } from './textes';

// Silhouettes des dossiers de la planche voyage/voyage.js, communes à tous les projets.
const figures = {
  navire: `<svg viewBox="-330 -450 680 520"><defs><linearGradient id="ombreDeLaVoileDuDossier" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>    <path d="M-250 -60c20 50 60 76 110 80h250c60-4 110-40 140-96l-60 14h-380z" fill="#2a1d12"/>
    <path d="M-262 -110h120v52h-110z" fill="#2a1d12"/><path d="M-268 -110h132v-8h-132z" fill="#2a1d12"/>
    <path d="M150 -92h96l6 30-110 6z" fill="#2a1d12"/><path d="M144 -98h108v8H144z" fill="#2a1d12"/>
    <g stroke="#2a1d12" stroke-width="3"><path d="M-256 -110v-14M-236 -110v-14M-216 -110v-14M-196 -110v-14M-176 -110v-14M-156 -110v-14M158 -98v-12M178 -98v-12M198 -98v-12M218 -98v-12M238 -98v-12"/></g>
    <path d="M-10 -60v-330" stroke="#2a1d12" stroke-width="9"/><path d="M-150 -330h280" stroke="#2a1d12" stroke-width="6"/>
    <path d="M-144 -326c40 14 228 14 268 0 16 70 14 150-8 214-60 18-192 18-252 0-22-64-24-144-8-214z" fill="#7d2020"/>
    <path d="M-144 -326c40 14 228 14 268 0 16 70 14 150-8 214-60 18-192 18-252 0-22-64-24-144-8-214z" fill="url(#ombreDeLaVoileDuDossier)"/>
    <path d="M-26 -392h32v16h-32z" fill="#2a1d12"/><path d="M-10 -420v30" stroke="#2a1d12" stroke-width="3"/><path d="M-10 -420l44 9-44 9z" fill="#7d2020"/>
    <path d="M-10 -388L290 -76M-10 -388L-262 -116M-136 -112l-40 50M116 -112l50 40M-10 -388L196 -98" stroke="#2a1d12" stroke-width="1.4" fill="none"/>
    <path d="M246 -86l90 -34 2 5-88 36z" fill="#2a1d12"/>
    <path d="M-250 -42h390" stroke="#3b2a1c" stroke-width="2" opacity=".8"/>
<path d="M-300 26q60 -12 120 0t120 0 120 0 120 0 120 0" fill="none" stroke="#5f7a80" stroke-width="4"/></svg>`,
  mule: '<svg viewBox="0 0 240 520"><ellipse cx="120" cy="420" rx="92" ry="9" fill="#2a1d12" opacity=".3"/><g fill="#2a1d12"><path d="M52 300c0-34 20-50 56-52h44c22 0 36 10 40 30l4 30-12 2-6-20c-6 10-14 16-26 18H86c-10 0-18-4-22-10z"/><path d="M64 300h14v116H64zM92 318h13v98H92zM150 318h13v98h-13zM176 296h14v120h-14z"/><path d="M60 262l-16-44c-8 2-18 0-26-6l-10-24c-2-6 2-10 8-8l18 8 6-34 10 26 10-28 4 36c8 10 12 24 12 44z"/><path d="M196 290c10 14 12 34 6 60l-8-2c4-22 2-38-6-50z"/></g><path d="M96 250h56l6 40H90z" fill="#7d2020" stroke="#2a1d12" stroke-width="3"/><path d="M84 262h80" stroke="#2a1d12" stroke-width="5"/></svg>',
  charrette: '<svg viewBox="0 0 240 520"><ellipse cx="120" cy="420" rx="100" ry="9" fill="#2a1d12" opacity=".3"/><g fill="#2a1d12"><path d="M30 300h150l14 20v46H30z"/><path d="M190 334h44v8h-44z"/><path d="M36 300l-8-40h10l10 40zM172 300l8-40h-10l-10 40z"/></g><g fill="none" stroke="#2a1d12"><circle cx="96" cy="372" r="44" stroke-width="10"/><path d="M96 328v88M52 372h88M65 341l62 62M127 341l-62 62" stroke-width="5"/></g><circle cx="96" cy="372" r="9" fill="#2a1d12"/></svg>',
};

/** Le dossier remplace la fiche du personnage quand un bien de son registre y est choisi. */
export function dossier(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, avis = ''): string {
  const bien = z['fiche.objet']?.find((e) => e.id.startsWith('dossier/'));
  if (!bien) return '';
  const parties = bien.elements.filter((e): e is Entite => e.type === 'entite');
  const bloc = (id: string) => parties.find((e) => e.id === id);
  const infos = bloc('identite')?.elements ?? [];
  const figure = infos.find((e) => e.type === 'icone');
  const dessin = figure?.type === 'icone' ? d.icone(figure.icone) : d.icone('ressource/bourse');
  const retour = bien.elements.find((e) => e.id === 'retour');
  const proprietaire = retour?.type === 'bouton' && 'fiche' in retour.jeu ? retour.jeu.fiche?.porteur : undefined;
  const compagnon = figure?.id === 'figure/bete' && proprietaire ? pionDuDecor(d, 224, 416, 212, 'soldat', proprietaire, -1) : '';
  const monture = compagnon ? figures.mule.replace('0 0 240 520', '-8 0 320 520').replace('</svg>', compagnon + '</svg>') : figures.mule;
  const serviteur = figure?.id === 'figure/serviteur' ? pionDuDecor(d, 120, 420, 290, 'artisan') : '';
  const image = figure?.id === 'figure/navire' || figure?.id === 'figure/campagne' ? figures.navire
    : figure?.id === 'figure/vehicule' ? figures.charrette : figure?.id === 'figure/bete' ? monture
    : serviteur ? `<svg viewBox="0 0 240 520">${serviteur}</svg>` : picto(dessin, 96);
  const fermer = retour?.type === 'bouton' ? croix(d.icone('interface/fermer'), gesteDuBouton(retour)) : '';
  const rendre = (e: Element): string => {
    if (e.type === 'entite') return `<section data-id="${esc(e.id)}">${rubrique({ texte: esc(e.nom) })}${e.elements.map(rendre).join('')}</section>`;
    if (e.type === 'puce') return ligne({ libelle: esc(e.libelle), valeur: esc(e.valeur ?? '') });
    if (e.type === 'jauge') return ligne({
      libelle: esc(e.libelle), valeur: esc(e.texte), variante: 'mesure', format: 'nombre',
      dessous: jauge(e.courant / Math.max(1, e.max), { teinte: e.id === 'blessures' ? 'cire' : 'or', taille: 'forte' }),
    });
    const refus = (e.type === 'bouton' || e.type === 'formulaire') && e.refus;
    return dessinerLesElements([e], d) + (refus ? glose({ texte: esc(refus), variante: 'avertissement' }) : '');
  };
  const nature = infos.find((e) => e.id === 'nature');
  const identite = `<div class="tete">${medaillon(dessin, { taille: 'grand', inerte: true })}<div class="q">${nom({ texte: esc(bien.nom) })}
    ${nature?.type === 'puce' ? rubrique({ texte: esc(nature.libelle) }) : ''}</div></div>`
    + infos.filter((e) => e !== figure && e !== nature).map(rendre).join('');
  const profil = bloc('profil');
  const bande = profil?.elements.map((e) => e.type === 'puce' ? caseDeCarac({
    abr: e.libelle, valeur: esc(e.valeur ?? '–'), apercu: e.apercu ?? (e.detail ? { nom: e.detail } : undefined),
  }) : '').join('') ?? '';
  const onglets = bloc('volets')?.elements.map((b) => b.type === 'bouton'
    ? b.presse ? ruban(esc(b.libelle)) : bouton(b, d, 'petite') : '').join('') ?? '';
  const contenu = bloc('contenu');
  const gestes = bloc('gestes')?.elements ?? [];
  const corps = `<nav class="sections-du-bien">${onglets}</nav>` + avis
    + (contenu?.elements.map(rendre).join('') ?? '')
    + (gestes.length ? filet({ losange: true }) + gestes.map(rendre).join('') : '');
  const cadres = cadreA(CADRES.identite, identite, { classe: 'ident' })
    + cadreA(CADRES.profil, bande, { classe: 'bande', ruban: esc(profil?.nom ?? bien.nom) })
    + cadreA(CADRES.figure, `<div class="silhouette" aria-hidden="true">${image}</div>`, { classe: 'figure-du-bien' })
    + cadreA(CADRES.sections, corps, { classe: 'sections-du-dossier' }) + fermer;
  const cartes = z['groupe.heros']?.map((e) => carteDeLEntite(e, d)) ?? [];
  return `<div class="dossier" data-zone="fiche.objet" data-id="${esc(bien.id)}">${ecran({ nom: bien.nom, cadres, socle: cartes.length ? { cartes } : undefined })}</div>`;
}
