// La charte des pages lues hors du jeu, le guide et les manuels : ses polices incluses, ses couleurs et ses formes.
import { readFileSync } from 'node:fs'

const POLICES = ['400-normal', '400-italic', '500-normal', '700-normal', '800-normal'].map((nom) => {
  const [graisse, style] = nom.split('-')
  const police = readFileSync(new URL(`../../../hotes/kit/polices/alegreya-sans-latin-${nom}.woff2`, import.meta.url), 'base64')
  return `@font-face{font-family:"Alegreya Sans";font-weight:${graisse};font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${police}) format("woff2")}`
}).join('\n')

export const CHARTE = `${POLICES}\n${readFileSync(new URL('./charte.css', import.meta.url), 'utf8')}`
