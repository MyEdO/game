// Le catalogue de Lustrie : les postes du relais et les sites, lus sur les tables qui lancent la colonie.
// Usage : npx tsx projets/lustrie/catalogue.ts
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { nomEtId, tableauMarkdown } from '../../scripts/docs/lib/tableauMarkdown.mjs';
import { composerLeJeu } from '../../src/hote/catalogue';
import { entreeDe, paquetDuJeu, rangeeDeSite } from '../../src/noyau';
import { METIERS, POSTES, RELAIS } from './colons';
import { COTE } from './cote';
import { rencontreDuSite } from './maitre';
import { JEU } from './partie';

export const CHEMIN_DU_CATALOGUE = fileURLToPath(new URL('./CATALOGUE.md', import.meta.url));


/** Le contenu de `CATALOGUE.md`. */
export function catalogue(): string {
  const cat = composerLeJeu(JEU.composition);
  const objet = (id: string): string => nomEtId(entreeDe('trappings', id, cat)?.label ?? id, id);
  const colonnes = ['humain', 'norse', 'nain', 'halfling', 'haut-elfe', 'elfe-sylvain'] as const;
  const carrieres = tableauMarkdown(
    ['Poste', 'Carrière', 'Humain', 'Nordique', 'Nain', 'Halfling', 'Haut Elfe', 'Elfe Sylvain', 'Complément de départ'],
    POSTES.flatMap((poste) => RELAIS[poste].map(({ id, poids, complement }) => {
      const carriere = entreeDe('careers', id, cat);
      if (!carriere) throw new Error('Carrière absente du catalogue de Lustrie ' + id);
      return [
        METIERS[poste], nomEtId(carriere.label, id), ...colonnes.map((origine) => String(poids[origine] ?? '–')),
        complement?.map(({ ref, n }) => (n && n > 1 ? n + ' × ' : '') + objet(ref.id)).join(', ') ?? '–',
      ];
    })),
  );
  const paquet = paquetDuJeu(COTE);
  const sites = paquet.worldMap?.places.filter((p) => p.site) ?? [];
  const rangees = new Set(sites.map((p) => p.site?.rangee ?? 'rien-ne-subsiste'));
  const decouvertes = [...rangees].map((id) => {
    const rangee = rangeeDeSite(id, cat);
    if (!rangee) throw new Error('Rangée absente du catalogue de Lustrie ' + id);
    return rangee;
  }).sort((a, b) => (a.min ?? 0) - (b.min ?? 0));
  const maitres = tableauMarkdown(['Découverte', 'Site connu', 'Maître facultatif'], decouvertes.map(({ id, label }) => {
    const lieux = sites.filter((p) => p.site?.rangee === id).map((p) => p.label);
    const combat = rencontreDuSite(id, paquet, cat);
    return [nomEtId(label, id), lieux.join(', ') || '–', combat?.nom ?? '–'];
  }));
  return [
    '# Catalogue de Lustrie',
    '',
    '> Ce fichier est généré par `npx tsx projets/lustrie/catalogue.ts`. Modifiez les tables du jeu puis relancez cette commande.',
    '',
    '## Carrières et rôles au relais', '',
    'Le groupe de départ comprend une recrue par poste. Au relais, choisissez le poste à pourvoir. L’origine est tirée parmi celles qui donnent accès à ce poste, puis la carrière est tirée selon le poids indiqué dans la colonne de cette origine. Un tiret exclut la carrière du tirage.', '',
    carrieres, '',
    // Lustria 82, lignes 39 à 114.
    'La compagnie fournit les compléments de départ manquants et quatre rations par recrue.', '',
    '## Sites et maîtres', '',
    // Lustria 84, lignes 44 à 51.
    'La piste inconnue révèle sa découverte à la première visite. Les autres sites ont une découverte fixe. Le combat contre le maître est facultatif.', '',
    maitres, '',
  ].join('\n');
}

if (import.meta.main) writeFileSync(CHEMIN_DU_CATALOGUE, catalogue());
