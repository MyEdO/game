// Le catalogue du roguelite, Grisefosse.
// Usage : npx tsx projets/roguelite/catalogue.ts
import { writeFileSync } from 'node:fs';
import { composerLeJeu } from '../../src/hote/catalogue';
import { fileURLToPath } from 'node:url';
import { nomEtId, tableauMarkdown } from '../../scripts/docs/lib/tableauMarkdown.mjs';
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
  articleDuCatalogue,
  carteDuHameau,
  formatMoney,
  JEU_DU_ROGUELITE,
  LOGEMENT_DU_RELAIS,
  nomDeCarriere,
  nomDeCompetence,
  nomDeCreature,
  nomDeGroupe,
  nomDeTalent,
  refLabel,
  SORTES_DU_HAMEAU,
  carriereSousLEdition,
  sortsDuPlan,
} from './src/noyau';

export const CHEMIN_DU_CATALOGUE = fileURLToPath(new URL('./CATALOGUE.md', import.meta.url));

const objet = (id: string): string => nomEtId(articleDuCatalogue(id).label, id);
/** Le prix d'un acte de l'hospice à un palier : en CO, gratuit, ou un tiret s'il n'y est pas pratiqué. */
const prixALHospice = (co: number | null): string => (co == null ? '–' : co ? formatMoney(enCouronnes(co)) : 'gratuit');
const sort = (id: string): string => nomEtId(refLabel('spells', { id }), id);

/** Le contenu de `CATALOGUE.md`, produit des tables du jeu. */
export function catalogue(): string {
  const cat = composerLeJeu(JEU_DU_ROGUELITE.composition);
  const competence = (cle: string): string => { const [id, spec] = cle.split(':'); return nomEtId(nomDeCompetence(spec ? { id, spec } : { id }, cat), cle); };
  const talent = (ref: { id: string; spec?: string }): string => nomEtId(nomDeTalent(ref, cat), ref.spec ? `${ref.id}:${ref.spec}` : ref.id);
  const creatures = (ids: readonly string[]): string => ids.map((id) => nomEtId(nomDeCreature(id, cat), id)).join(' + ');
  const carriereDe = (id: string): string => carriereSousLEdition(id, cat) ?? id;
  const carrieres = tableauMarkdown(['Carrière', 'Relais', 'Niveau', 'Rôle', 'Identité', 'Possessions de carrière', 'Désignations', 'Voie'], PROFILS.map((p) => {
    const { identite } = identiteDuProfil(p, cat);
    return [
      nomEtId(nomDeCarriere({ career: carriereDe(p.id) }), carriereDe(p.id)), String(p.relais), String(p.niveau), ROLES[p.role].nom, talent(identite.careerTalent),
      (p.possessionsDeCarriere ?? []).map((niveau) => `niv. ${niveau}`).join(', '),
      (identite.designations ?? []).map(({ niveau, ref }) => `niv. ${niveau} : ${competence(`${ref.id}:${ref.spec}`)}`).join(', '),
      p.voie ? nomDeTalent({ id: p.voie.talent, spec: p.voie.spec }, cat) : p.dieux ? `Invocation, dieu tiré : ${p.dieux.join(', ')}` : '',
    ];
  }));
  const voies = tableauMarkdown(['Carrière', 'Voie', 'Sorts du plan de carrière, par niveau'], PROFILS.flatMap((p) =>
    (p.voie ? [p.voie] : (p.dieux ?? []).map((spec) => ({ talent: 'invocation' as const, spec }))).map((v) => {
      const sorts = sortsDuPlan({ career: carriereDe(p.id), planDeCarriere: p.id }, v.talent, v.spec, cat);
      return [nomEtId(nomDeCarriere({ career: carriereDe(p.id) }), carriereDe(p.id)), talent({ id: v.talent, spec: v.spec }),
        [...new Set(sorts.map((s) => s.niveau))].map((niveau) => `niv. ${niveau} : ${sorts.filter((s) => s.niveau === niveau).map((s) => sort(s.id)).join(', ')}`).join(' ; ')];
    })));
  const forge = tableauMarkdown(['Groupe', 'Armes'], Object.entries(ARMES_DE_LA_FORGE).map(([g, ids]) =>
    [`${nomEtId(nomDeGroupe(g), g)}${GROUPES_SANS_COMPETENCE.has(g as keyof typeof ARMES_DE_LA_FORGE) ? ', sans Compétence' : ''}`, ids.map(objet).join(', ')]));
  const relais = carteDuHameau(composerLeJeu(JEU_DU_ROGUELITE.composition)).places[0].services!.find((sv) => sv.id === LOGEMENT_DU_RELAIS.etablissement)!;
  const chambres = [relais.rest!.qualiteDuRepos!, ...SORTES_DU_HAMEAU.relais.niveaux.map((n) => n.apporte!.rest.qualiteDuRepos)];
  const destinations = tableauMarkdown(['Destination', 'Palier', 'Salles', 'Meutes', 'Élites', 'Maître'], DESTINATIONS.map((d) => [
    nomEtId(d.nom, d.id), String(d.palier), String(d.salles), d.meutes.map(creatures).join(' ; '), d.elites.map(creatures).join(' ; '), creatures(d.boss),
  ]));
  return [
    '# Catalogue du roguelite',
    '',
    '> Ce fichier est généré par `npx tsx projets/roguelite/catalogue.ts`. Modifiez les tables du jeu puis relancez cette commande.',
    '',
    '## Grisefosse', '',
    '### Carrières', '', carrieres, '',
    '### Voies et sorts', '', voies, '',
    `Sorts mineurs d’un lanceur de Collège : ${SORTS_MINEURS.map(sort).join(', ')}. Prière entre deux salles : ${sort(PRIERE_DE_SOIN)}.`, '',
    '### Compétences utiles', '', [...COMPETENCES_UTILES].map(competence).join(', '), '',
    '### Talents de carrière écartés de la salle d’armes', '', [...TALENTS_HORS_DU_COMBAT].map((id) => talent({ id })).join(', '), '',
    '### Forge', '', forge, '', `Armures : ${ARMURES_DE_LA_FORGE.map(objet).join(', ')}.`, '',
    '### Auberge relais', '', 'Les personnes restées au hameau sont nourries et logées gratuitement.', '', tableauMarkdown(['Palier', 'Chambre'], chambres.map((q, i) => [String(i), q])), '',
    '### Hospice', '', tableauMarkdown(['Acte', ...[1, 2, 3].map((i) => `Palier ${i}`)], [
      ...Object.entries(TARIFS_DE_L_HOSPICE).map(([acte, tarifs]) => [acte, ...tarifs.slice(1).map(prixALHospice)]),
      ['Larmes de Shallya', ...PRIX_DES_LARMES.slice(1).map(prixALHospice)],
    ]), '', REMEDES_DE_L_HOSPICE.map(objet).join(', '), '',
    '### Départ', '', `Vivres pour la route : ${VIVRES_DU_DEPART.map((id) => `${objet(id)}, ${formatMoney(article(id).prix)}`).join(' ; ')}.`, '',
    '### Destinations et adversaires', '', destinations, '',
  ].join('\n');
}

if (import.meta.main) writeFileSync(CHEMIN_DU_CATALOGUE, catalogue());
