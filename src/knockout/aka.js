// Famous nicknames (and the real names of fighters the bank lists by their
// ring names) the Knockout search also knows, by the answer's exact name in
// FIGHTERS (src/grid/search.test.js checks each one finds them first). A
// nickname matches from its start only; the suggestion still shows the bank's
// name. Keep it short and unambiguous: no nickname another answer in the bank
// also goes by (a test can't know that; "Suga" is O'Malley's and Rashad Evans').
export const AKA = {
  'Jon Jones': ['Bones'],
  'Georges St-Pierre': ['GSP'],
  'Daniel Cormier': ['DC'],
  'Quinton Jackson': ['Rampage'],
  'Anderson Silva': ['The Spider'],
  'Israel Adesanya': ['Stylebender', 'Izzy'],
  'Conor McGregor': ['The Notorious'],
  'Demetrious Johnson': ['Mighty Mouse'],
  'Alex Pereira': ['Poatan'],
  'Khabib Nurmagomedov': ['The Eagle'],
  'Max Holloway': ['Blessed'],
  'Donald Cerrone': ['Cowboy'],
  'Stephen Thompson': ['Wonderboy'],
  'Chuck Liddell': ['The Iceman'],
  'Rose Namajunas': ['Thug Rose'],
  'Chan Sung Jung': ['The Korean Zombie'],
  'Jorge Masvidal': ['Gamebred'],
  'Tony Ferguson': ['El Cucuy'],
  'Amanda Nunes': ['The Lioness'],
  'Ronda Rousey': ['Rowdy'],
  'Fedor Emelianenko': ['The Last Emperor'],
  'Shogun Rua': ['Mauricio Rua'],
  'Mirko Cro Cop': ['Mirko Filipović'],
  'Cris Cyborg': ['Cristiane Justino'],
};
