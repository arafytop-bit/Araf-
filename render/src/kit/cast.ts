// Cast looks for the Lucia Caminos life story (original designs from the script's descriptions; not traced from any art).
import {Look} from './Character';
const S = {lat: ['#b97a56', '#93583a'], tan: ['#d8a080', '#b07a5a'], fair: ['#ecc6a8', '#c99a7a'], olive: ['#c89a72', '#a07450'], brown: ['#8a5a3a', '#6a4028'], deep: ['#6a4028', '#4e2c1a']};
type In = Omit<Partial<Look>, 'skin'> & {skin: string[]};
const L = (o: In): Look => ({hair: '#1e1410', hairShade: '#120a06', hairHi: '#5a3a2a', iris: '#5a3418', lips: '#a85a48', hairStyle: 'short', jaw: 'square', outfit: 'tshirt', top: '#4a4a52', topShade: '#36363c', ...o, skin: o.skin[0], skinShade: o.skin[1]} as Look);
export const CAST: Record<string, Look> = {
  lucia: L({skin: S.lat, hairStyle: 'ponytail', jaw: 'soft', outfit: 'tank_denim', top: '#4e78a8', topShade: '#3a5a82', accent: '#f2efe8', lips: '#9a4a3c', acc: ['hoops']}),
  luciaPrison: L({skin: S.lat, hairStyle: 'ponytail', jaw: 'soft', outfit: 'inmate', top: '#d9772e', topShade: '#a8571c', lips: '#9a4a3c', acc: ['hoops']}),
  luciaKid: L({skin: S.lat, hairStyle: 'puffs', jaw: 'child', outfit: 'tshirt', top: '#e0604a', topShade: '#b4442f', lips: '#b0604e', age: 'child'}),
  luciaTeen: L({skin: S.lat, hairStyle: 'ponytail', jaw: 'soft', outfit: 'hoodie', top: '#3a3a44', topShade: '#2a2a32', lips: '#9a4a3c'}),
  jason: L({skin: S.fair, hair: '#6a4a2e', hairShade: '#4a321c', hairHi: '#9a7450', iris: '#5a8ab0', lips: '#b0705a', hairStyle: 'short', facial: 'stubble', outfit: 'jacket', top: '#5a6a46', topShade: '#46543a', accent: '#e8e4dc'}),
  mom: L({skin: S.olive, hair: '#2a1a12', hairStyle: 'curly', jaw: 'soft', outfit: 'dress', top: '#c0465a', topShade: '#98344a', lips: '#a8484c', acc: ['earring']}),
  dad: L({skin: S.lat, hairStyle: 'buzz', facial: 'mustache', outfit: 'tshirt', top: '#3a4a6a', topShade: '#2c3a54'}),
  cal: L({skin: S.fair, hair: '#b08a58', hairShade: '#8a6a40', hairStyle: 'cap', hat: '#3a5a3a', jaw: 'round', facial: 'beard', outfit: 'hoodie', top: '#6a6a72', topShade: '#55555c', iris: '#6a8a5a'}),
  brian: L({skin: S.fair, hair: '#d8d4cc', hairShade: '#a8a49c', hairHi: '#ffffff', hairStyle: 'slick', facial: 'mustache', outfit: 'hawaiian', top: '#2f8a9a', topShade: '#226a78', accent: '#f2e8c8', acc: ['shades'], age: 'old'}),
  joe: L({skin: S.brown, hairStyle: 'buzz', jaw: 'round', outfit: 'shirt_tie', top: '#e8e4dc', topShade: '#c8c2b8', accent: '#3a5a8a', acc: ['glasses']}),
  kat: L({skin: S.fair, hair: '#b8442e', hairShade: '#8a3020', hairHi: '#e07a5a', hairStyle: 'bob', jaw: 'soft', outfit: 'inmate', top: '#d9772e', topShade: '#a8571c', iris: '#5a8a5a', acc: ['freckles']}),
  mattia: L({skin: S.olive, hairStyle: 'slick', facial: 'goatee', outfit: 'suit', top: '#efe9dc', topShade: '#cfc6b4', accent: '#9ac0e0', acc: ['shades', 'chain']}),
  burim: L({skin: S.fair, hair: '#2a2018', hairStyle: 'buzz', facial: 'beard', outfit: 'jacket', top: '#2a2a30', topShade: '#1e1e24', accent: '#3a3a40'}),
  cop: L({skin: S.tan, hairStyle: 'cap', hat: '#1e2a44', outfit: 'police', top: '#3a4e78', topShade: '#2c3c5e'}),
  cop2: L({skin: S.brown, hairStyle: 'cap', hat: '#1e2a44', jaw: 'round', outfit: 'police', top: '#3a4e78', topShade: '#2c3c5e'}),
  mendez: L({skin: S.lat, hairStyle: 'cap', hat: '#1e2a44', facial: 'mustache', outfit: 'police', top: '#2c3a5c', topShade: '#1e2a44', acc: ['shades']}),
  raul: L({skin: S.olive, hair: '#8a8680', hairShade: '#5e5a56', hairHi: '#c8c4bc', hairStyle: 'slick', facial: 'stubble', outfit: 'suit', top: '#3a3a44', topShade: '#2a2a32', accent: '#e8e4dc', acc: ['scar'], age: 'old'}),
  abe: L({skin: S.tan, hair: '#4a3a2a', hairStyle: 'short', jaw: 'round', outfit: 'suit', top: '#5a4a3a', topShade: '#46382a', accent: '#e8e4dc', acc: ['glasses']}),
  valentina: L({skin: S.tan, hair: '#141012', hairStyle: 'bob', jaw: 'soft', outfit: 'suit', top: '#1e1e24', topShade: '#141418', accent: '#e8e4dc', lips: '#8a2a2a', acc: ['earring']}),
  andres: L({skin: S.tan, hair: '#e0dcd4', hairShade: '#b0aca4', hairStyle: 'slick', outfit: 'suit', top: '#2a3a5a', topShade: '#1e2a44', accent: '#e8e4dc', age: 'old'}),
  kordell: L({skin: S.deep, hairStyle: 'cap', hat: '#b8322a', facial: 'goatee', outfit: 'hoodie', top: '#2a2a2e', topShade: '#1e1e22', acc: ['chain']}),
  giorgio: L({skin: S.fair, hair: '#e2bc5c', hairShade: '#b8923a', hairHi: '#fff0b0', hairStyle: 'slick', outfit: 'suit', top: '#f2efe8', topShade: '#d6d0c4', accent: '#9ac0e0', iris: '#4a7ab0', acc: ['shades']}),
  camila: L({skin: S.tan, hair: '#3a2018', hairStyle: 'long', jaw: 'soft', outfit: 'dress', top: '#d4a52e', topShade: '#a8801e', lips: '#b03a4a', acc: ['hoops']}),
  danica: L({skin: S.brown, hair: '#1a1210', hairStyle: 'bun', jaw: 'soft', outfit: 'suit', top: '#4a4a56', topShade: '#3a3a44', accent: '#e8e4dc', acc: ['glasses']}),
  vicki: L({skin: S.fair, hair: '#e0b84a', hairShade: '#b08a2a', hairHi: '#fff0a0', hairStyle: 'wavy', jaw: 'soft', outfit: 'dress', top: '#d04a8a', topShade: '#a8386a', iris: '#5a8ab0', lips: '#c04a6a'}),
  dunk: L({skin: S.olive, hairStyle: 'buzz', jaw: 'round', facial: 'beard', outfit: 'tshirt', top: '#6a6a6e', topShade: '#55555a'}),
  doctor: L({skin: S.fair, hair: '#5a4a3a', hairStyle: 'short', outfit: 'scrubs', top: '#5aa8a0', topShade: '#3e8a82', acc: ['glasses']}),
  gunman: L({skin: S.fair, hairStyle: 'buzz', outfit: 'jacket', top: '#26262c', topShade: '#1a1a1e', accent: '#3a3a40', mask: true}),
  counselor: L({skin: S.brown, hair: '#2a1a12', hairStyle: 'bun', jaw: 'soft', outfit: 'polo', top: '#8a9ab0', topShade: '#6e7e94', acc: ['glasses']}),
};
