// Famous nicknames the Gridiron search also knows, by the answer's exact name
// in PLAYERS (src/grid/search.test.js checks each one finds him first). A
// nickname matches from its start only; the suggestion still shows the real
// name. Keep it short and unambiguous: no nickname another answer in the bank
// also goes by (a test can't know that; "LT", "AD" and "Joe Cool" are two
// players' each).
export const AKA = {
  'Rob Gronkowski': ['Gronk'],
  'Calvin Johnson': ['Megatron'],
  'Walter Payton': ['Sweetness'],
  'Deion Sanders': ['Prime Time', 'Neon Deion'],
  'Marshawn Lynch': ['Beast Mode'],
  'Jerome Bettis': ['The Bus'],
  'Joe Greene': ['Mean Joe'],
  'Peyton Manning': ['The Sheriff'],
  'Tom Brady': ['TB12'],
  'Ben Roethlisberger': ['Big Ben'],
  'Matt Ryan': ['Matty Ice'],
  'LeSean McCoy': ['Shady'],
  'Christian McCaffrey': ['CMC'],
  'Odell Beckham Jr.': ['OBJ'],
  'Adrian Peterson': ['All Day'],
  'Derrick Henry': ['King Henry'],
  'Tyreek Hill': ['Cheetah'],
};
