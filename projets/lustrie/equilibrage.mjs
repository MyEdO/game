// Usage : node projets/lustrie/equilibrage.mjs <première graine> <nombre de graines> (EQUILIBRAGE.md)
import { chargerEnNode } from './enNode.mjs';

const { equilibrer } = await chargerEnNode(["export { equilibrer } from '/projets/lustrie/equilibrage.ts';"]);
equilibrer(Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 16));
