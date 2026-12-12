/** Le panneau droit de l'éditeur de scène et de carte. MyEdO/game#6789 */
import type { ZonesDeLEditeur } from '../../src/hote/editeur';
import type { Bouton, Choix, Ligne, Plan, PointDuPlan } from '../../src/hote/elements';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { esc, picto } from './kit';
import { filet } from './listes';
import { colonne } from './pages';
import { segments } from './saisies';
import { glose, ligne, rubrique, sousTitre, titre } from './textes';
import { listeDuVolet, logiqueDuVoletDeCarte } from './voletsDEdition';

type Propriete = ZonesDeLEditeur['editeur.inspecteur'][number];
const edition = (b: Bouton) => ('edition' in b.jeu ? b.jeu.edition : undefined);
const section = (cle: string, nom: string, contenu: string) =>
  `<details data-section="${esc(cle)}"><summary>${nom}</summary>${contenu}</details>`;
const note = (texte: string) => glose({ texte: esc(texte), variante: 'avertissement' });

/** Le jeu d'une bascule inverse sa valeur. Seul l'autre segment porte ce jeu. */
function bascule(b: Bouton): string {
  const etat = b.presse ? '1' : '0';
  const valeurs = segments([['0', 'Non', b.refus], ['1', 'Oui', b.refus]], etat,
    (k) => (k === etat ? 'aria-disabled="true"' : gesteDuBouton(b)));
  return ligne({ libelle: esc(b.libelle), valeur: valeurs });
}

function boutons(c: Choix, d: DessinsDeLHote): string {
  const els = c.valeurs;
  const retenue = els.find((v) => v.presse);
  const premier = els[0] && edition(els[0]);
  const libelle = esc(c.libelle);
  const palette = premier?.geste === 'outil' && premier.outil.mode === 'terrain';
  const pinceau = premier?.geste === 'pinceau';
  let contenu: string;
  if (palette) {
    const tuiles = els.map((v) => `<button type="button" ${gesteDuBouton(v)} aria-pressed="${v.presse}"${v.refus !== null ? ' disabled' : ''}${
      v.refus || v.detail ? ` data-bulle="${esc(v.refus || v.detail)}"` : ''}>${esc(v.libelle)}</button>`).join('');
    contenu = rubrique({ texte: libelle }) + `<div class="terrains">${tuiles}</div>`;
  } else if (pinceau || (c.type === 'choix' && els.length === 2 && els.every((v) => v.libelle.length < 10))) {
    const choix = segments(els.map((v, k) => [String(k), esc(v.libelle), v.refus] as const), String(els.findIndex((v) => v.presse)),
      (k) => gesteDuBouton(els[Number(k)]));
    contenu = pinceau ? rubrique({ texte: libelle }) + `<div class="pinceau">${choix}</div>` : ligne({ libelle, valeur: choix });
  } else {
    const offre = els.map((v) => bouton(v, d, 'petite')).join('');
    contenu = section(c.id, ligne({ libelle, valeur: esc(retenue?.libelle ?? '—') }), offre);
  }
  return `<div data-element="${c.type}" data-id="${esc(c.id)}" data-ton="${c.ton}">${contenu}${c.refus ? note(c.refus) : ''}</div>`;
}

/** Les boutons ordinaires et les formulaires gardent les gestes du kit et tous leurs arguments. */
function propriete(e: Propriete, d: DessinsDeLHote): string {
  if (e.type === 'choix' || e.type === 'liste') return boutons(e, d);
  if (e.type !== 'bouton') return dessinerLesElements([e], d);
  const g = edition(e);
  if (g?.geste === 'arete') {
    const secret = g.brouillon?.secret !== undefined || g.patch?.secret !== undefined;
    if (secret && !e.presse) return bascule(e) + ['Difficulté de Perception', 'Découvrable depuis']
      .map((libelle) => ligne({ libelle, valeur: '—', etat: 'grise' })).join('');
    if (secret || g.patch?.closed !== undefined || g.patch?.window !== undefined || g.patch?.shuttered !== undefined || g.patch?.crossable !== undefined) return bascule(e);
  }
  return bouton(e, d, 'petite');
}

/** Chaque ligne ouvre la liste et les commandes de sa famille de porteurs, sans modifier leur ordre. */
function logique(els: ZonesDeLEditeur['editeur.logique'], d: DessinsDeLHote, registres = false): string {
  let resultat = '';
  for (let i = 0; i < els.length; i++) {
    const e = els[i];
    if (e.type !== 'ligne') {
      resultat += propriete(e, d);
      continue;
    }
    const debut = i + 1;
    while (i + 1 < els.length && els[i + 1].type !== 'ligne') i++;
    const suite = els.slice(debut, i + 1).map((x) =>
      registres && x.type === 'liste' ? listeDuVolet(x, d) : propriete(x, d)).join('');
    const intitule = `<span data-element="ligne" data-id="${esc(e.id)}">${esc(e.texte)}</span>`;
    resultat += suite ? section(e.id, intitule, suite) : `<div class="sans-renvoi">${intitule}</div>`;
  }
  return resultat;
}

function validation(els: (Ligne | Bouton)[], d: DessinsDeLHote): string {
  if (els.length !== 1 || els[0].type !== 'ligne') return els.map((e) => propriete(e, d)).join('');
  return `<div class="valide">${picto(d.icone('interface/fait'), 15, '', 2.2)}${dessinerLesElements(els, d)}</div>`;
}

interface Route { id: string; km: number; from?: { id: string } }

/** Raccourcis vers les routes du lieu. Une fois la route sélectionnée, son inspecteur en règle le sens. */
function routesDuLieu(plan: Plan, lieu: PointDuPlan, logiqueDeCarte: ZonesDeLEditeur['editeur.logique'], routes: readonly Route[]): string {
  const boutons = new Map<string, Bouton>();
  for (const e of logiqueDeCarte) {
    if (e.type !== 'liste') continue;
    for (const b of e.valeurs) {
      const g = edition(b);
      if (g?.geste === 'selectionner' && g.porteur.sorte === 'route') boutons.set(g.porteur.id, b);
    }
  }
  const reliees = plan.traits.filter((r) => r.de === lieu.id || r.vers === lieu.id);
  return rubrique({ texte: `Routes (${reliees.length})` }) + reliees.map((r) => {
    const autre = r.de === lieu.id ? r.vers : r.de;
    const nom = plan.points.find((p) => p.id === autre)?.nom ?? autre;
    const route = routes.find((x) => x.id === r.id);
    const sens = route?.from ? (route.from.id === lieu.id ? '→' : '←') : '↔';
    const texte = ligne({ libelle: esc(nom), valeur: route ? `${route.km} km ${sens}` : '›' });
    const b = boutons.get(r.id);
    return b ? `<button type="button" class="route-du-lieu" ${gesteDuBouton({ ...b, id: `liaison/${r.id}` })}${
      b.refus !== null ? ` disabled data-bulle="${esc(b.refus)}"` : ''}>${texte}</button>` : texte;
  }).join('');
}

/** Les champs de premier rang du lieu précèdent le reste du formulaire tiré du schéma. */
function proprietesDuLieu(els: Propriete[], d: DessinsDeLHote, routes: string): string {
  const identite: string[] = [];
  const plan: string[] = [];
  const etablissements: string[] = [];
  const autres: string[] = [];
  for (const e of els) {
    const [zone, cle] = e.id.split('/');
    if (zone === 'valeur' && cle === 'label' && e.type === 'formulaire') {
      identite.push(propriete({ ...e, champs: e.champs.map((c) => c.type === 'saisieTexte' ? { ...c, libelle: 'Nom' } : c) }, d));
    } else if (zone === 'valeur' && cle === 'scene') {
      if (e.type === 'liste') identite.push(boutons({ ...e, libelle: 'Scène' }, d));
      else if (e.type !== 'ligne') identite.push(propriete(e, d));
    } else if (zone === 'lieu' && cle === 'plan' && e.type === 'bouton') {
      plan.push(rubrique({ texte: esc(e.libelle) }), bouton({ ...e, libelle: 'Ouvrir le plan du lieu' }, d, 'petite'));
    } else if (zone === 'lieu' && cle === 'etablissements' && e.type === 'ligne') {
      etablissements.push(rubrique({ texte: esc(e.texte) }));
    } else if (zone === 'lieu' && cle === 'etablissement') {
      etablissements.push(propriete(e, d));
    } else autres.push(propriete(e, d));
  }
  return `<div class="identite-du-lieu">${identite.join('')}</div><div class="plan-du-lieu">${plan.join('')}</div>${etablissements.join('')}${routes}${
    autres.length ? section('proprietes-du-lieu', 'Autres propriétés', autres.join('')) : ''}`;
}

/** Le formulaire de troupe est propre au personnage. La suppression reste sous la zone défilante. */
function proprietesDuPersonnage(els: Propriete[], d: DessinsDeLHote) {
  const identite: string[] = [];
  const objets: string[] = [];
  const carriere: string[] = [];
  const rencontres: string[] = [];
  const autres: string[] = [];
  let nombre = 0;
  let troupe = '';
  let pied = '';
  for (const e of els) {
    const [zone, cle] = e.id.split('/');
    if (e.type === 'bouton' && edition(e)?.geste === 'supprimer') {
      pied = bouton({ ...e, icone: 'interface/fermer' }, d);
    } else if (zone === 'nommer' || (zone === 'entite' && ['type', 'cap', 'couche'].includes(cle))) {
      identite.push(propriete(e, d));
    } else if (zone === 'inventaire') objets.push(propriete(e, d));
    else if (zone === 'carriere') carriere.push(propriete(e, d));
    else if (zone === 'rencontre') {
      if (e.type === 'choix') nombre++;
      rencontres.push(propriete(e, d));
    } else if (e.type === 'formulaire' && e.verbe === 'troupe') troupe = propriete(e, d);
    else autres.push(propriete(e, d));
  }
  const champs = `<div class="identite-du-personnage">${identite.join('')}</div>` + rubrique({ texte: 'Inventaire' })
    + objets.join('') + `<div class="troupe">${troupe}</div>`
    + (carriere.length ? section('carriere', 'Carrière', carriere.join('')) : '')
    + (rencontres.length ? section('rencontres', `Rencontres (${nombre})`, rencontres.join('')) : '')
    + (autres.length ? section('proprietes-du-personnage', 'Autres propriétés', autres.join('')) : '');
  return { champs, pied };
}

export function inspecteurDEdition(zones: Partial<ZonesDeLEditeur>, d: DessinsDeLHote, routes: readonly Route[] = [], sansPlan = false): string {
  const options = zones['editeur.options'] ?? [];
  const inspecteur = zones['editeur.inspecteur'] ?? [];
  const plan = zones['editeur.carte']?.[0];
  const carte = !!plan;
  const ouverture = inspecteur.find((e) => e.type === 'bouton' && edition(e)?.geste === 'planDuLieu');
  const g = ouverture?.type === 'bouton' && edition(ouverture);
  const lieu = g && g.geste === 'planDuLieu' && g.lieu ? plan?.points.find((p) => p.id === g.lieu) : undefined;
  const renvois = (zones['editeur.logique'] ?? []).filter((e) => !carte || !logiqueDuVoletDeCarte(e));
  const controle = zones['editeur.validation'] ?? [];
  if (!options.length && !inspecteur.length && !renvois.length && !controle.length) return '';

  const outil = zones['editeur.outils']?.flatMap((x) => x.valeurs).find((v) => v.presse);
  const premier = inspecteur[0];
  const type = premier?.type === 'choix' && premier.valeurs.find((v) => v.presse);
  const arete = type && edition(type)?.geste === 'arete' ? type : undefined;
  const repere = zones['editeur.pointee']?.filter((p) => p.ton === 'neutre').slice(-1)[0]?.texte;
  const personnage = !options.length && inspecteur.some((e) => e.type === 'formulaire' && e.verbe === 'troupe')
    ? proprietesDuPersonnage(inspecteur, d) : undefined;
  const nom = personnage ? 'Personnage' : options.length ? outil?.libelle : lieu ? 'Lieu' : arete?.libelle;
  const document = zones['editeur.fichier']?.find((b) => b.presse && edition(b)?.geste === 'document');
  const contexte = options.length ? 'Options de l’outil'
    : lieu && plan?.unites ? `Carte du monde · ${Math.round(lieu.x * plan.unites)}, ${Math.round(lieu.y * plan.unites)}`
      : repere ?? zones['editeur.titre']?.[0]?.texte ?? '';
  const tete = titre({ texte: esc(nom ?? document?.libelle ?? outil?.libelle ?? 'Propriétés') }) + sousTitre({ texte: esc(contexte) }) + filet();
  const annexes = (cle: string, libelle: string, html: string) => {
    if (!html) return '';
    return options.length || personnage ? section(cle, esc(libelle), html) : rubrique({ texte: esc(libelle) }) + html;
  };
  const champs = personnage ? personnage.champs : lieu && plan
    ? proprietesDuLieu(inspecteur, d, routesDuLieu(plan, lieu, zones['editeur.logique'] ?? [], routes))
    : inspecteur.map((e) => propriete(e, d)).join('');
  if (sansPlan) {
    const panneau = (nom: string, enTete: string, contenu: string) =>
      `<section class="${nom}">${colonne({ tete: enTete, corps: contenu, liste: true })}</section>`;
    const registres = renvois.length ? panneau('registres', titre({ texte: 'Registres' }) + filet(), logique(renvois, d, true)) : '';
    const fiche = panneau('fiche-du-document', tete, dessinerLesElements(zones['editeur.pointee'] ?? [], d) + champs);
    const bilan = panneau('bilan-du-document', titre({ texte: 'Validation' }) + filet(), validation(controle, d));
    return `<div class="inspecteur-d-edition contenu-du-document">${registres}${fiche}${bilan}</div>`;
  }
  const corps = options.map((e) => propriete(e, d)).join('')
    + (options.length && champs ? section('proprietes', 'Propriétés', champs) : champs)
    + ((lieu || personnage) && renvois.length ? section('logique', carte ? 'Logique de la carte' : 'Logique de la scène', logique(renvois, d)) : annexes('logique', carte ? 'Logique de la carte' : 'Logique de la scène', logique(renvois, d)))
    + annexes('validation', 'Validation', validation(controle, d));
  return `<div class="inspecteur-d-edition">${colonne({ tete, corps, pied: personnage?.pied, liste: true })}</div>`;
}
