/**
 * LE CARNET EN SCÈNE (#7801) : à gauche ce que le groupe suit, rangé sous ses rubriques, puis les documents qu'on lui a remis ; à droite
 * ce qui est ouvert, ce qu'il en sait et ses gestes ; derrière, le lieu assombri. Il lit les zones `carnet.*` de l'hôte (`zonesDuCarnet`),
 * aux mots et aux lectures du carnet (`carnet.ts`). Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Entite, Ligne, Puce } from '../../src/hote/elements';
import {
  MOTS, accomplie, boutonDe, choixDe, entreeOuverte, etapesDe, franchie, indicesDe, issuesDe, lecturesDe, pucesDe, texteDe,
} from './carnet';
import { COMMANDES } from './commandes';
import { designe, gesteDuBouton, presse, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { prose } from './pages';
import { appelDeScene, ligneDeScene, outilsDeScene, pageDeScene, panneauDeScene, pucesDeScene, type GesteDeScene } from './piecesDeScene';
import { pluriel } from './textes';

export interface VueDuCarnetDeScene {
  zones: Partial<ZonesDeLEcran>;
  /** L'entrée ouverte, ou le choix qu'elle porte ; vide, la première. */
  pressee: string;
  refus: string | null;
}

/** Le gabarit du carnet en scène. */
export const CARNET_DE_SCENE = { cadres: [], socle: [], classe: 'gs-devant' } as const;

/** Ce qu'une entrée montre à droite : ce qu'elle est, ce qu'on en sait, ses gestes. */
interface Ouverte { sousTitre: string | null; corps: string; pied: string }

const h3 = (texte: string): string => `<h3>${esc(texte)}</h3>`;
const geste = (b: Bouton): GesteDeScene => ({ nom: b.libelle, attrs: gesteDuBouton(b), fermee: b.refus });
const paragraphes = (textes: readonly (string | undefined)[], titre: string, d: DessinsDeLHote): string => {
  const dits = textes.filter((x): x is string => !!x);
  return dits.length ? prose(dits, titre, { table: d.table }) : '';
};
/** Ce que valent les `puces`, une par ligne. */
const valeurs = (puces: readonly Puce[]): string => puces.filter((p) => p.valeur !== null)
  .map((p) => ligneDeScene({ nom: p.libelle, marques: `<em>${esc(p.valeur!)}</em>` })).join('');
const sousPartie = (titre: string, lignes: readonly string[]): string => (lignes.length ? h3(titre) + lignes.join('') : '');

/** Les étapes d'une Ambition, la franchie en vert, l'autre à son geste quand elle se déclare. */
const etapes = (a: Entite): string => etapesDe(a).map((e) => {
  const faite = franchie(e), declarer = boutonDe(e, 'declarer');
  return ligneDeScene({ nom: e.nom, marques: `<em${faite ? ' class="bon"' : ''}>${esc(faite?.libelle ?? MOTS.aFranchir)}</em>` })
    + (declarer ? outilsDeScene([geste(declarer)]) : '');
}).join('');

/** L'intrigue d'un objectif : sa cible, les leviers connus, ce qui pèse, les actes. */
function intrigue(i: Entite): string {
  const puces = pucesDe(i);
  const cible = puces.find((p) => p.id === 'cible');
  const pese = puces.filter((p) => p.id === 'rivaux' || p.id.startsWith('modificateur/'));
  const devinee = texteDe(i, 'devinee');
  const entites = (prefixe: string, refus: string) => i.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe)).map((e) => {
    const siennes = pucesDe(e), dr = siennes.find((p) => p.id === 'dr');
    return ligneDeScene({
      nom: e.nom, marques: dr ? `<em>${esc(dr.valeur ?? '')}</em>` : '', fermee: texteDe(e, refus), designe: designe('entite', e.id, e.ton),
      precision: [...siennes.filter((p) => p !== dr).map((p) => (p.id === 'tactique' ? p.valeur : `${p.libelle} ${p.valeur}`)), texteDe(e, refus)].filter(Boolean).join(' · '),
    });
  });
  return (cible ? h3(cible.libelle) + ligneDeScene({ nom: cible.valeur ?? '' }) + valeurs(puces.filter((p) => p !== cible && !pese.includes(p))) : '')
    + (devinee ? `<p>${esc(devinee)}</p>` : '')
    + sousPartie(MOTS.leviers, entites('levier/', 'sourd'))
    + sousPartie(MOTS.pese, [valeurs(pese)].filter(Boolean))
    + sousPartie(MOTS.actes, entites('acte/', 'refus'));
}

/** Un objectif, une rumeur ou une annonce : son état, son récit, ses termes, son intrigue, le geste qui le suit ou le prend. */
function objectif(o: Entite, d: DessinsDeLHote): Ouverte {
  const etat = pucesDe(o).find((p) => p.id === 'etat');
  const menee = o.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'intrigue');
  const mener = boutonDe(o, 'prendre') ?? boutonDe(o, 'suivre');
  return {
    sousTitre: etat?.libelle ?? null,
    corps: paragraphes([texteDe(o, 'recit')], 'récit de l’objectif', d) + valeurs(pucesDe(o)) + (menee ? intrigue(menee) : ''),
    pied: mener && !mener.presse ? appelDeScene(geste(mener)) : '',
  };
}

/** Une Ambition : où elle en est, ce qu'elle rapporte, ses étapes, le geste qui ouvre le choix d'une autre. */
function ambition(a: Entite): Ouverte {
  const choix = choixDe(a), refus = texteDe(a, 'refus'), toutes = etapesDe(a);
  return {
    sousTitre: accomplie(a) ? MOTS.accomplie : `${toutes.filter(franchie).length}/${toutes.length} ${MOTS.franchies}`,
    corps: valeurs(pucesDe(a)) + etapes(a),
    pied: choix || refus ? outilsDeScene([{ nom: MOTS.changer, attrs: choix ? presse(choix, false) : '', fermee: choix ? null : refus }]) : '',
  };
}

/** Le choix d'une Ambition : ce que rapportent les offertes, puis chacune, d'où elle vient, ses étapes et les gestes qui la choisissent. */
const choixDAmbition = (c: Entite, d: DessinsDeLHote): Ouverte => ({
  sousTitre: null, pied: '',
  corps: valeurs(pucesDe(c)) + c.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('ambition/')).map((a) => `<section class="gs-offerte" ${designe('entite', a.id, a.ton)}>${h3(a.nom)}${paragraphes([texteDe(a, 'recit')], 'origine de l’Ambition', d)}${valeurs(pucesDe(a))}${
    etapesDe(a).map((e) => ligneDeScene({ nom: e.nom })).join('')}${outilsDeScene(a.elements.filter((e): e is Bouton => e.type === 'bouton' && /^choisir(\/|$)/.test(e.id)).map(geste))}</section>`).join(''),
});

/** Une affaire : ses indices, chacun à ses puces, ses lectures et le geste qui l'épingle. */
function affaire(a: Entite, d: DessinsDeLHote): Ouverte {
  const indices = indicesDe(a), lire = boutonDe(a, 'lecture');
  return {
    sousTitre: pluriel(indices.length, 'indice'),
    corps: indices.map((i) => {
      const epingle = boutonDe(i, 'epingle');
      return `<section class="gs-indice" ${designe('entite', i.id, i.ton)}>${h3(i.nom)}${pucesDeScene(pucesDe(i).map((p) => ({ nom: p.libelle, valeur: p.valeur, tenue: p.id === 'nouveau', mal: p.ton === 'alerte' })))}${
        lecturesDe(i).map(({ titre, textes }) => `${titre ? `<h4>${esc(titre)}</h4>` : ''}${paragraphes(textes, 'lecture', d)}`).join('')}${epingle ? outilsDeScene([geste(epingle)]) : ''}</section>`;
    }).join(''),
    pied: lire ? outilsDeScene([geste(lire)]) : '',
  };
}

/** Une jauge de campagne : son palier, et ce qu'il change. */
const jauge = (j: Entite): Ouverte => {
  const effets = j.elements.filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('effet/'));
  return { sousTitre: pucesDe(j).map((p) => p.libelle).join(' · ') || null, corps: sousPartie(MOTS.change, effets.map((e) => ligneDeScene({ nom: e.texte }))), pied: '' };
};

/** Le carnet, vide sans rien à y lire. */
export function carnetDeScene({ zones, pressee, refus }: VueDuCarnetDeScene, d: DessinsDeLHote): string {
  const tete = zones['carnet.titre']?.[0], entrees = zones['carnet.affaires'] ?? [];
  const ouverte = entreeOuverte(entrees, pressee);
  if (!tete || !ouverte) return '';
  const { enCours, reussis, manques } = issuesDe(entrees);
  const lignes = (parmi: readonly Entite[], ...prefixes: string[]) => parmi.filter((a) => prefixes.some((p) => a.id.startsWith(p))).map((a) => {
    const indices = indicesDe(a).length;
    return ligneDeScene({ nom: a.nom, tenue: a === ouverte, attrs: presse(a, a === ouverte), marques: indices ? `<em>${indices}</em>` : '' });
  });
  const documents = (zones['carnet.documents'] ?? []).map((doc) => ligneDeScene({ nom: doc.nom, attrs: designe('entite', doc.id) }));
  const choix = ouverte.id.startsWith('choix/') ? ouverte : choixDe(ouverte);
  const auChoix = choix && (choix === ouverte || choix.id === pressee) ? choix : undefined;
  const { sousTitre, corps, pied } = auChoix ? choixDAmbition(auChoix, d) : /^(objectif|offre|rumeur)\//.test(ouverte.id) ? objectif(ouverte, d)
    : ouverte.id.startsWith('ambition/') ? ambition(ouverte) : ouverte.id.startsWith('jauge/') ? jauge(ouverte) : affaire(ouverte, d);
  return pageDeScene({
    classe: 'gs-devant gs-carnet', titre: tete.nom, sous: `<p>${esc(texteDe(tete, 'sous') ?? MOTS.sous)}</p>`, refus,
    outils: [{ ...COMMANDES.menu, nom: 'Fermer', attrs: 'data-a="fermer-panneau"' }],
    corps: panneauDeScene({
      cle: 'rail', corps: [
        sousPartie(MOTS.affaires, lignes(entrees, 'affaire/')), sousPartie(MOTS.objectifs, lignes(enCours, 'objectif/')),
        sousPartie(MOTS.annonces, lignes(entrees, 'offre/')), sousPartie(MOTS.ambitions, lignes(entrees, 'ambition/', 'choix/')),
        sousPartie(MOTS.jauges, lignes(entrees, 'jauge/')), sousPartie(MOTS.rumeurs, lignes(entrees, 'rumeur/')), sousPartie(MOTS.finis, lignes([...reussis, ...manques], 'objectif/')),
        sousPartie(MOTS.documents, documents),
      ].join(''),
    }, d) + panneauDeScene({ titre: (auChoix ?? ouverte).nom, sousTitre, corps, pied, cle: (auChoix ?? ouverte).id }, d),
  });
}
