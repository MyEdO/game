/**
 * Le carnet d'enquête (#4411, MyEdO/game#7160) : les zones `carnet.*` de l'hôte (`zonesDuCarnet` de
 * `src/hote/ecran.ts`) posées aux rôles du gabarit `carnet` : le cartouche, le rail des affaires et des documents remis,
 * la page de l'affaire ouverte, ses indices et leurs lectures, la dernière en tête ; les objectifs et les Ambitions du
 * groupe (`objectif/<id>`, `ambition/<id>`, `carnetEnVue` de `src/noyau/campagne.ts`) sous leur rubrique du rail, l'entrée
 * ouverte sur la page, ses puces en étiquettes et les étapes d'une Ambition (MyEdO/game#7025). Chaînes HTML que dessine
 * `carnet.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Entite, Ligne, Puce } from '../../src/hote/elements';
import { CADRES, aLaPlace, auxPlaces, cartoucheAuTitre, ecran, place } from './ecran';
import { TEINTE, designe, dessinerLesElements, gesteDuBouton, presse, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, croix, esc, plaque, ruban } from './kit';
import { filet } from './listes';
import { colonne, defile, prose } from './pages';
import { etiquette, glose, nom, pluriel, rubrique, sousTitre, titre } from './textes';

/** Le gabarit du carnet : le titre au cartouche, le rail des affaires et des documents remis, la page de l'affaire
 *  ouverte. */
export const CARNET = {
  titre: { icone: 'navigation/compendium', zone: 'carnet.titre' },
  cadres: [
    { role: 'colonne-gestion', ruban: 'Affaires', zones: ['carnet.affaires', 'carnet.documents'] },
    { role: 'affaire', ruban: '', zones: ['carnet.affaires'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même au carnet. */
const MOTS = {
  sous: 'Affaires et indices',
  epingles: 'Épinglés',
  note: 'Un indice caché ne s’y lit pas',
  documents: 'Documents remis',
  relire: 'Un document remis se relit ici',
  derniere: 'Dernière lecture',
  precedentes: 'Lectures précédentes',
  objectifs: 'Objectifs',
  aFranchir: 'À franchir',
};

/** Les indices de l'affaire `a` (`indice/<id>`). */
const indicesDe = (a: Entite) => a.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('indice/'));
/** Le bouton `id` parmi les éléments de `e`. */
const boutonDe = (e: Entite, id: string) => e.elements.find((x): x is Bouton => x.type === 'bouton' && x.id === id);

/** Les lectures d'un indice, la dernière en tête : par stade, sa prose (`lecture/<stade>`) et le titre du document qu'il
 *  croise (`titre/<stade>`), dont la `page` porte le texte ; chacune titrée par son document, lue en paragraphes
 *  (`prose`), les précédentes atténuées sous leur rubrique. */
function lectures(i: Entite): string {
  const lignes = i.elements.filter((e): e is Ligne => e.type === 'ligne' && /^(lecture|titre)\//.test(e.id));
  const stades = [...new Set(lignes.map((l) => l.id.slice(l.id.indexOf('/') + 1)))];
  const lues = stades.map((s, k) => {
    const [lue, doc] = ['lecture', 'titre'].map((p) => lignes.find((l) => l.id === `${p}/${s}`));
    const texte = doc?.page?.elements.find((e): e is Ligne => e.type === 'ligne' && e.id === 'texte')?.texte;
    return `<div class="lu${k ? ' attenue' : ''}">${doc ? `<div class="tete">${nom({ texte: esc(doc.texte) })}</div>` : ''}${prose([lue?.texte ?? '', texte ?? ''], 'lecture')}</div>`;
  });
  if (!lues.length) return '';
  return defile(`<div class="lectures"><div>${rubrique({ texte: MOTS.derniere })}${lues[0]}</div>${lues.length > 1 ? `<div>${rubrique({ texte: MOTS.precedentes })}${lues.slice(1).join('')}</div>` : ''}</div>`, { liste: true });
}

/** Un indice de l'affaire ouverte : son nom, ses puces en étiquettes (à la teinte de leur ton, `nouveau` à la cire), le
 *  bouton qui l'épingle, puis ses lectures. */
function indice(i: Entite, d: DessinsDeLHote): string {
  const puces = i.elements.filter((e): e is Puce => e.type === 'puce').map((p) => etiquette({ texte: esc(p.libelle), teinte: p.id === 'nouveau' ? 'cire' : TEINTE[p.ton] })).join('');
  const epingle = boutonDe(i, 'epingle');
  return `<div class="indice" ${designe('entite', i.id, i.ton)}>${nom({ texte: esc(i.nom), taille: 'grand' })}${puces}${epingle ? plaque(esc(epingle.libelle), gesteDuBouton(epingle), { icone: d.icone('outil-de-carte/epingle'), armee: epingle.presse, taille: 'petite' }) : ''}</div>${lectures(i)}`;
}

/** Le carnet d'enquête sur les zones `carnet.*`, vide sans affaire ni objectif : le cartouche de son titre ; le rail, la
 *  ligne des indices épinglés et leur compte, une ligne par affaire et son nombre d'indices, les objectifs et les
 *  Ambitions sous leur rubrique, l'ouverte armée, la note s'il a une affaire, les documents remis ; la page de l'entrée ouverte (`pressee`,
 *  son id, la première sans elle), son nom, pour une affaire son compte d'indices, le geste qui les marque lus, ses
 *  indices, pour un objectif ou une Ambition ses puces et ses étapes ; la croix si l'appelant a de quoi le fermer
 *  (`fermer`). */
export function carnet(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: { pressee?: string; fermer?: true } = {}): string {
  const tete = z['carnet.titre']?.[0];
  const entrees = z['carnet.affaires'] ?? [];
  const ouverte = entrees.find((a) => a.id === o.pressee) ?? entrees[0];
  if (!tete || !ouverte) return '';
  const affaires = entrees.filter((a) => a.id.startsWith('affaire/'));
  const objectifs = entrees.filter((a) => /^(objectif|ambition)\//.test(a.id));
  const epingles = affaires.flatMap(indicesDe).filter((i) => boutonDe(i, 'epingle')?.presse).length;
  const rail = [
    affaires.length ? plaque(MOTS.epingles, '', { icone: d.icone('outil-de-carte/epingle'), prix: String(epingles) }) : '',
    ...affaires.map((a) => plaque(esc(a.nom), presse(a, a === ouverte), { icone: d.icone('interface/oeil'), armee: a === ouverte, prix: String(indicesDe(a).length) })),
    objectifs.length ? `<div class="objectifs">${rubrique({ texte: MOTS.objectifs })}${objectifs.map((a) => plaque(esc(a.nom), presse(a, a === ouverte), { icone: d.icone(a.id.startsWith('ambition/') ? 'interface/etoile' : 'fichier/document'), armee: a === ouverte, gauche: true })).join('')}</div>` : '',
  ].join('');
  const documents = (z['carnet.documents'] ?? []).map((doc) => plaque(esc(doc.nom), designe('entite', doc.id), { icone: d.icone('fichier/lettre') })).join('');
  const lire = boutonDe(ouverte, 'lecture');
  const indices = indicesDe(ouverte);
  const cadres = [
    cartoucheAuTitre({ icone: d.icone(CARNET.titre.icone), nom: esc(tete.nom), sous: MOTS.sous, cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }),
    cadre(`${colonne({ corps: rail, note: affaires.length ? glose({ texte: MOTS.note }) : '', place: (p) => aLaPlace('colonne-gestion', p === 'corps' ? 'plein' : p, 'carnet') })}${auxPlaces('colonne-gestion', {
      documents: documents && `<div class="documents">${rubrique({ texte: MOTS.documents })}${documents}${glose({ texte: MOTS.relire })}</div>`,
    }, 'carnet')}`, { fond: 'bois', tete: ruban(CARNET.cadres[0].ruban), attrs: `id="rail" data-piece="colonne-gestion" ${place(CADRES['colonne-gestion'])}` }),
    cadre(objectifs.includes(ouverte)
      ? `<div class="entree">${titre({ texte: esc(ouverte.nom), cle: 'affaire' })}${filet()}<div class="puces">${dessinerLesElements(ouverte.elements.filter((e) => e.type === 'puce'), d)}</div>${ouverte.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('etape/')).map((e) => {
        const franchie = e.elements.find((p): p is Puce => p.type === 'puce' && p.id === 'franchie');
        return `<div class="etape" ${designe('entite', e.id, e.ton)}>${nom({ texte: esc(e.nom) })}${etiquette({ texte: franchie ? esc(franchie.libelle) : MOTS.aFranchir, teinte: franchie ? 'or' : '' })}</div>`;
      }).join('')}</div>`
      : `<div class="tete">${titre({ texte: esc(ouverte.nom), cle: 'affaire' })}${sousTitre({ texte: pluriel(indices.length, 'indice') })}${lire ? plaque(esc(lire.libelle), gesteDuBouton(lire), { taille: 'petite' }) : ''}</div>${filet()}${indices.map((i) => indice(i, d)).join('')}`,
      { fond: 'parchemin', classe: 'page', attrs: `id="affaire" data-piece="affaire" ${place(CADRES.affaire)}` }),
    o.fermer ? croix(d.icone('interface/fermer'), 'data-piece="fermer" data-a="fermer-panneau"') : '',
  ].join('');
  return ecran({ nom: tete.nom, cadres });
}
