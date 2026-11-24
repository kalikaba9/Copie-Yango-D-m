// Lieux connus de Dakar, proposés en un geste sur l'écran « Où allez-vous ? ».
// Coordonnées approximatives : à vérifier sur le terrain et à compléter.
// Plus tard : recherche d'adresse avec Google Places.
export const PLACES = [
  { name: 'Marché Sandaga', area: 'Plateau', lat: 14.6708, lng: -17.4381 },
  { name: 'Place de l’Indépendance', area: 'Plateau', lat: 14.6681, lng: -17.432 },
  { name: 'Hôpital Principal', area: 'Plateau', lat: 14.6627, lng: -17.4375 },
  { name: 'Université Cheikh Anta Diop', area: 'Fann', lat: 14.6927, lng: -17.4627 },
  { name: 'Marché HLM', area: 'HLM', lat: 14.71, lng: -17.444 },
  { name: 'Rond-point Liberté 6', area: 'Liberté 6', lat: 14.7245, lng: -17.4593 },
  { name: 'Monument de la Renaissance', area: 'Ouakam', lat: 14.7222, lng: -17.495 },
  { name: 'Stade Léopold Sédar Senghor', area: 'Parcelles', lat: 14.747, lng: -17.451 },
  { name: 'Plage de Ngor', area: 'Ngor', lat: 14.752, lng: -17.515 },
  { name: 'Aéroport AIBD', area: 'Diass', lat: 14.67, lng: -17.0733 },
];

const simplify = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .toLowerCase()
    .trim();

// Recherche sans tenir compte des accents ni des majuscules : « liberte » trouve « Liberté 6 ».
export function searchPlaces(query, places = PLACES) {
  const q = simplify(query || '');
  if (!q) return places;
  const words = q.split(/\s+/);
  return places.filter((p) => {
    const text = simplify(`${p.name} ${p.area}`);
    return words.every((w) => text.includes(w));
  });
}
