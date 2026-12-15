// Le catalogue du roguelite, de la côte de Lustrie au hameau historique de Grisefosse.
// Usage : npx tsx projets/roguelite/catalogue.ts
import { writeFileSync } from 'node:fs';
import { composerLeJeu } from '../../src/hote/catalogue';
import { fileURLToPath } from 'node:url';
import {
  ARMES_DE_LA_FORGE,
  COMPETENCES_UTILES,
  DESTINATIONS,
  GROUPES_SANS_COMPETENCE,
  PRIX_DES_LARMES,
  TARIFS_DE_L_HOSPICE,
  PROFILS,
  REMEDES_DE_L_HOSPICE,
  VIVRES_DU_DEPART,
  article,
  enCouronnes,
  ROLES,
  SORTS_MINEURS,
  TALENTS_HORS_DU_COMBAT,
  PRIERE_DE_SOIN,
  ARMURES_DE_LA_FORGE,
  identiteDuProfil,
} from './src/jeu';
import {
  articleDuCatalogue, carteDuHameau, formatMoney, JEU_DU_ROGUELITE, LOGEMENT_DU_RELAIS, nomDeCarriere, nomDeCompetence, nomDeCreature, nomDeGroupe, nomDeTalent, refLabel, SORTES_DU_HAMEAU,
  carriereSousLEdition, carteDeLustrie, entreeDe, jeuDeLustrie, METIERS, POSTES, RELAIS, rencontreDuSite, sortsDuPlan,
} from './src/noyau';

export const CHEMIN_DU_CATALOGUE = fileURLToPath(new URL('./CATALOGUE.md', import.meta.url));

const nomme = (nom: string, id: string): string => `${nom} (${id})`;
const objet = (id: string): string => nomme(articleDuCatalogue(id).label, id);
/** Le prix d'un acte de l'hospice à un palier : en CO, gratuit, ou un tiret s'il n'y est pas pratiqué. */
const prixALHospice = (co: number | null): string => (co == null ? '–' : co ? formatMoney(enCouronnes(co)) : 'gratuit');
const sort = (id: string): string => nomme(refLabel('spells', { id }), id);
const competence = (cle: string): string => { const [id, spec] = cle.split(':'); return nomme(nomDeCompetence(spec ? { id, spec } : { id }), cle); };
const talent = (ref: { id: string; spec?: string }): string => nomme(nomDeTalent(ref), ref.spec ? `${ref.id}:${ref.spec}` : ref.id);
const creatures = (ids: readonly string[]): string => ids.map((id) => nomme(nomDeCreature(id), id)).join(' + ');
const tableau = (entete: readonly string[], lignes: readonly (readonly string[])[]): string =>
  [`| ${entete.join(' | ')} |`, `|${entete.map(() => '---').join('|')}|`, ...lignes.map((l) => `| ${l.join(' | ')} |`)].join('\n');

/** Les postes du relais et les rencontres sont lus sur les tables qui servent à lancer la colonie. */
function catalogueDeLustrie(): string[] {
  const cat = composerLeJeu(jeuDeLustrie.composition);
  const colonnes = ['humain', 'norse', 'nain', 'halfling', 'haut-elfe', 'elfe-sylvain'] as const;
  const carrieres = tableau(
    ['Poste', 'Carrière', 'Humain', 'Nordique', 'Nain', 'Halfling', 'Haut Elfe', 'Elfe Sylvain', 'Complément de départ'],
    POSTES.flatMap((poste) => RELAIS[poste].map(({ id, poids, complement }) => {
      const carriere = entreeDe('careers', id, cat);
      if (!carriere) throw new Error('Carrière absente du catalogue de Lustrie ' + id);
      return [
        METIERS[poste], nomme(carriere.label, id), ...colonnes.map((origine) => String(poids[origine] ?? '–')),
        complement?.map(({ ref, n }) => (n && n > 1 ? n + ' × ' : '') + objet(ref.id)).join(', ') ?? '–',
      ];
    })),
  );
  const carte = carteDeLustrie(cat);
  const sites = carte.places.filter((p) => p.site);
  const rangees = new Set(sites.map((p) => p.site?.rangee ?? 'rien-ne-subsiste'));
  const decouvertes = [...rangees].map((id) => {
    const rangee = entreeDe('citesTemples', id, cat);
    if (!rangee) throw new Error('Rangée absente du catalogue de Lustrie ' + id);
    return rangee;
  }).sort((a, b) => (a.min ?? 0) - (b.min ?? 0));
  const maitres = tableau(['Découverte', 'Site connu', 'Maître facultatif'], decouvertes.map(({ id, label }) => {
    const lieux = sites.filter((p) => p.site?.rangee === id).map((p) => p.label);
    const combat = rencontreDuSite(id, POSTES.length, cat);
    return [nomme(label, id), lieux.join(', ') || '–', combat?.nom ?? '–'];
  }));
  return [
    '## Lustrie', '',
    '### Carrières et rôles au relais', '',
    'Le groupe de départ comprend une recrue par poste. Au relais, choisissez le poste à pourvoir. L’origine est tirée parmi celles qui donnent accès à ce poste, puis la carrière est tirée selon le poids indiqué dans la colonne de cette origine. Un tiret exclut la carrière du tirage.', '',
    carrieres, '',
    // Lustria 82, lignes 39 à 114.
    'La compagnie fournit les compléments de départ manquants et quatre rations par recrue.', '',
    '### Sites et maîtres', '',
    // Lustria 84, lignes 44 à 51.
    'La piste inconnue révèle sa découverte à la première visite. Les autres sites ont une découverte fixe. Le combat contre le maître est facultatif.', '',
    maitres, '',
  ];
}

/** Le contenu de `CATALOGUE.md`, produit des tables des deux campagnes. */
export function catalogue(): string {
  const cat = composerLeJeu(JEU_DU_ROGUELITE.composition);
  const carriereDe = (id: string): string => carriereSousLEdition(id, cat) ?? id;
  const carrieres = tableau(['Carrière', 'Relais', 'Niveau', 'Rôle', 'Identité', 'Possessions de carrière', 'Désignations', 'Voie'], PROFILS.map((p) => {
    const { identite } = identiteDuProfil(p, cat);
    return [
      nomme(nomDeCarriere({ career: carriereDe(p.id) }), carriereDe(p.id)), String(p.relais), String(p.niveau), ROLES[p.role].nom, talent(identite.talent),
      (p.possessionsDeCarriere ?? []).map((niveau) => `niv. ${niveau}`).join(', '),
      (identite.designations ?? []).map((d) => `niv. ${d.niveau} : ${competence(`${d.id}:${d.spec}`)}`).join(', '),
      p.voie ? nomDeTalent({ id: p.voie.talent, spec: p.voie.spec }) : p.dieux ? `Invocation, dieu tiré : ${p.dieux.join(', ')}` : '',
    ];
  }));
  const voies = tableau(['Carrière', 'Voie', 'Sorts du plan de carrière, par niveau'], PROFILS.flatMap((p) =>
    (p.voie ? [p.voie] : (p.dieux ?? []).map((spec) => ({ talent: 'invocation' as const, spec }))).map((v) => {
      const sorts = sortsDuPlan({ career: carriereDe(p.id), planDeCarriere: p.id }, v.talent, v.spec, cat);
      return [nomme(nomDeCarriere({ career: carriereDe(p.id) }), carriereDe(p.id)), talent({ id: v.talent, spec: v.spec }),
        [...new Set(sorts.map((s) => s.niveau))].map((niveau) => `niv. ${niveau} : ${sorts.filter((s) => s.niveau === niveau).map((s) => sort(s.id)).join(', ')}`).join(' ; ')];
    })));
  const forge = tableau(['Groupe', 'Armes'], Object.entries(ARMES_DE_LA_FORGE).map(([g, ids]) =>
    [`${nomme(nomDeGroupe(g), g)}${GROUPES_SANS_COMPETENCE.has(g as keyof typeof ARMES_DE_LA_FORGE) ? ', sans Compétence' : ''}`, ids.map(objet).join(', ')]));
  const relais = carteDuHameau(composerLeJeu(JEU_DU_ROGUELITE.composition)).places[0].services!.find((sv) => sv.id === LOGEMENT_DU_RELAIS.etablissement)!;
  const chambres = [relais.rest!.quality!, ...SORTES_DU_HAMEAU.relais.niveaux.map((n) => n.apporte!.rest.quality)];
  const destinations = tableau(['Destination', 'Palier', 'Salles', 'Meutes', 'Élites', 'Maître'], DESTINATIONS.map((d) => [
    nomme(d.nom, d.id), String(d.palier), String(d.salles), d.meutes.map(creatures).join(' ; '), d.elites.map(creatures).join(' ; '), creatures(d.boss),
  ]));
  return [
    '# Catalogue du roguelite',
    '',
    '> Ce fichier est généré par `npx tsx projets/roguelite/catalogue.ts`. Modifiez les tables du jeu puis relancez cette commande.',
    '',
    ...catalogueDeLustrie(),
    '## Grisefosse (historique)', '',
    '### Carrières', '', carrieres, '',
    '### Voies et sorts', '', voies, '',
    `Sorts mineurs d’un lanceur de Collège : ${SORTS_MINEURS.map(sort).join(', ')}. Prière entre deux salles : ${sort(PRIERE_DE_SOIN)}.`, '',
    '### Compétences utiles', '', [...COMPETENCES_UTILES].map(competence).join(', '), '',
    '### Talents de carrière écartés de la salle d’armes', '', [...TALENTS_HORS_DU_COMBAT].map((id) => talent({ id })).join(', '), '',
    '### Forge', '', forge, '', `Armures : ${ARMURES_DE_LA_FORGE.map(objet).join(', ')}.`, '',
    '### Auberge relais', '', 'Les personnes restées au hameau sont nourries et logées gratuitement.', '', tableau(['Palier', 'Chambre'], chambres.map((q, i) => [String(i), q])), '',
    '### Hospice', '', tableau(['Acte', ...[1, 2, 3].map((i) => `Palier ${i}`)], [
      ...Object.entries(TARIFS_DE_L_HOSPICE).map(([acte, tarifs]) => [acte, ...tarifs.slice(1).map(prixALHospice)]),
      ['Larmes de Shallya', ...PRIX_DES_LARMES.slice(1).map(prixALHospice)],
    ]), '', REMEDES_DE_L_HOSPICE.map(objet).join(', '), '',
    '### Départ', '', `Vivres pour la route : ${VIVRES_DU_DEPART.map((id) => `${objet(id)}, ${formatMoney(article(id).prix)}`).join(' ; ')}.`, '',
    '### Destinations et adversaires', '', destinations, '',
  ].join('\n');
}

if (import.meta.main) writeFileSync(CHEMIN_DU_CATALOGUE, catalogue());
