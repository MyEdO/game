/**
 * LE LIEU HORS DE SA SCÈNE (MyEdO/game#7801) : où le groupe se tient, sur sa carte ; à gauche à qui parler et ce qu'on y fait, à droite d'où l'on
 * part et qui tient quel rôle en marche, que le récit du lieu ou son journal remplacent. Chaînes HTML que dessinent `routeDeScene.css` et
 * `piecesDeScene.css`.
 */
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import { offresDe } from './carnet';
import { designe, type DessinsDeLHote } from './elements';
import { aLaSuite, gesteDe, ligneDuBouton } from './elementsDeScene';
import { choixDe, de, textesDe } from './epreuve';
import { paragraphes } from './jetDeScene';
import { apercuDe, esc } from './kit';
import { appelDeScene, familleDeScene, ligneDeScene, modesDeScene, outilsDeScene, panneauDeScene, type GesteDeScene } from './piecesDeScene';
import { aDeux, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';

/** Ce que montre le lieu : ce qu'on y fait, son récit ou le journal. */
export type VoletDuLieu = 'surPlace' | 'recit' | 'journal';
/** Une nouvelle au lieu : ce qui arrive, ce que c'est, et le geste qui la suit. */
export interface NouvelleDuLieu { arrive: string; dit: string; geste?: GesteDeScene }
/** Ce que la page pose au lieu : le geste qui le quitte, celui qui passe à la suite, ce qui vient d'arriver ; le `volet` ouvert ; le `nom` du lieu, sa fenêtre
 *  fermée ; `surface`, la carte où il se tient (HTML). */
export interface VueDuLieu {
  zones: Partial<ZonesDeLEcran & ZonesDeLaSuite>;
  sortie?: GesteDeScene;
  appel?: GesteDeScene;
  nouvelles: readonly NouvelleDuLieu[];
  volet: VoletDuLieu;
  nom?: string;
  surface: string;
  refus: string | null;
}

/** Le gabarit du lieu. */
export const LIEU_DE_SCENE = { cadres: [], socle: [], classe: 'gs-au-lieu' } as const;

/** Ce que le kit écrit lui-même au lieu. */
const MOTS = { surPlace: 'Sur place', recit: 'Le lieu', partir: 'Partir', compagnies: 'Compagnies au lieu', parler: 'À qui parler', journal: 'Journal', roles: 'Rôles de marche', rien: 'Aucun service en ce lieu.' };

const h3 = (titre: string): string => `<h3>${esc(titre)}</h3>`;
/** Un service du lieu : ce que son hôte en dit, chaque annonce qu'il ouvre (`data-tableau`), ses autres gestes. */
function service(e: Entite, d: DessinsDeLHote): string {
  const offres = offresDe(e), autres = e.elements.filter((x) => x.type !== 'icone' && !offres.some((o) => o === x));
  return `<section ${designe('entite', e.id, e.ton)}>${h3(e.nom)}${offres.map((o) => ligneDeScene({ nom: o.nom, attrs: `data-tableau="${esc(e.id)}" data-annonce="${esc(o.id)}"` })).join('')}${aLaSuite(autres, d)}</section>`;
}

/** Les trajets `ts` au départ du lieu, chacun ses moyens ; tous fermés de la même raison, elle seule se dit. */
function departs(ts: readonly Entite[]): string {
  const [raison, ...autres] = new Set(ts.flatMap((t) => choixDe(t.elements)).flatMap((c) => c.valeurs.map((v) => v.refus)));
  if (raison && !autres.length) return `<p>${esc(raison)}</p>`;
  return ts.map((t) => `<section ${designe('entite', t.id, t.ton)}>${h3([t.nom, ...choixDe(t.elements).map((c) => c.libelle)].join(' · '))}${choixDe(t.elements).flatMap((c) => c.valeurs).map((b) => ligneDuBouton(b)).join('')}</section>`).join('');
}

/** Le rôle de marche de chacun : le sien, qui se déplie sur ceux qui s'offrent à lui et ce qu'il y pratique. */
const marcheurs = (ms: readonly Entite[]): string => ms.map((m) => {
  const [sien, ...pratiques] = m.elements.flatMap((x) => (x.type === 'choix' || x.type === 'liste' ? [x] : []));
  return sien ? familleDeScene({
    groupe: 'marche', nom: `${m.nom} · ${sien.libelle}`, combien: sien.valeurs.length, precision: null, ouverte: false,
    lignes: sien.valeurs.map((b) => ligneDuBouton(b)).join('') + pratiques.map((x) => h3(x.libelle) + x.valeurs.map((b) => ligneDuBouton(b)).join('')).join(''),
  }) : '';
}).join('');

export function lieuDeScene({ zones: z, sortie, appel, nouvelles, volet, nom = '', surface, refus }: VueDuLieu, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], fenetre = z['fenetre.titre'] ?? [], journal = z['journal.lignes'] ?? [];
  const famille = (prefixe: string): Entite[] => de(corps, 'entite').filter((e) => e.id.startsWith(prefixe)), un = (id: string): Element | undefined => corps.find((e) => e.id === id);
  const date = un('lieu/date'), recit = un('lieu/description'), site = un('site'), carte = un('lieu/carte');
  const boutons = [...de(corps, 'bouton').filter((b) => b !== carte), ...(fenetre.length ? [] : [...(z['exploration.gestes'] ?? []), ...(z['groupe.gestes'] ?? [])])].filter((e): e is Bouton => e.type === 'bouton');
  const parlent = famille('porteParole/').sort((a, b) => Number(b.ton === 'alerte') - Number(a.ton === 'alerte')), compagnies = famille('compagnie/'), trajets = famille('trajet/'), roles = famille('marche/');
  const volets = ([['surPlace', MOTS.surPlace, true], ['recit', MOTS.recit, !!recit], ['journal', MOTS.journal, journal.length > 0]] as const).filter(([, , y]) => y);
  const montre = volets.find(([id]) => id === volet)?.[0] ?? 'surPlace';
  const offert = [...famille('service/'), ...(site?.type === 'entite' ? [site] : []), ...famille('poi/')].map((e) => service(e, d)).join('') + aLaSuite(famille('domaine/'), d);
  const surPlace = (parlent.length ? h3(MOTS.parler) + parlent.map((e) => service(e, d)).join('') : '') + offert + (compagnies.length ? h3(MOTS.compagnies) + compagnies.map((e) => service(e, d)).join('') : '') + boutons.map((b) => ligneDuBouton(b)).join('');
  const partir = (trajets.length ? departs(trajets) : '') + (roles.length ? h3(MOTS.roles) + marcheurs(roles) : '');
  const dits = nouvelles.map((n) => h3(n.arrive) + (n.dit ? `<p>${esc(n.dit)}</p>` : '') + outilsDeScene(n.geste ? [n.geste] : [])).join('');
  const lu = montre === 'recit' ? paragraphes([textesDe(recit ? [recit] : [])]) : montre === 'journal' ? aLaSuite(journal, d) : surPlace || (fenetre.length ? `<p>${MOTS.rien}</p>` : '');
  const titre = fenetre.map((l) => l.texte).join(' · ') || nom;
  return pleinEcranDeScene({
    classe: 'gs-au-lieu', fond: `<div class="gs-surface">${surface}</div>`, titre, sous: date?.type === 'ligne' ? `<p><span${apercuDe(date.apercu)}>${esc(date.texte)}</span></p>` : '',
    milieu: volets.length > 1 ? modesDeScene(volets.map(([id, mot]) => ({ nom: mot, attrs: `data-volet="${id}"`, tenue: id === montre }))) : '',
    droite: outilsDeScene([
      ...(carte?.type === 'bouton' && !sortie ? [gesteDe(carte)] : []), ...(z['carnet.titre'] ?? []).map((c) => ({ nom: c.nom, attrs: 'data-a="carnet"' })),
      ...de(z['fenetre.gestes'] ?? [], 'bouton').map((b) => gesteDe(b, b.id.startsWith('fenetreFermer') ? 'Échap' : undefined)), ...(sortie ? [sortie] : []),
    ]),
    pied: aDeux(refus || lu ? panneauDeScene({ titre: volets.find(([id]) => id === montre)![1], cle: `${titre}/${montre}`, corps: refusDeScene(refus) + lu }, d) : '',
      dits || partir || appel ? panneauDeScene({ titre: partir ? MOTS.partir : undefined, cle: 'partir', corps: dits + partir, pied: appel ? appelDeScene(appel) : '' }, d) : ''),
  });
}
