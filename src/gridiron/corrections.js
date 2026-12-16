// Verified corrections to ./data.js (which never changes), as dated batches.
// A batch changes grid generation only from its `from` date, so boards already
// dealt never change: pick a day no time zone has reached when it ships (2+
// days after the push). Answer checking uses every batch, staying lenient on
// boards dealt from older data (see answerEras / answerTimeline in
// ../grid/engine.js). Add a NEW batch for new fixes; never edit a shipped one.
// A batch: { from, note, corrections, added } (corrections and added optional).
// corrections: { [name]: { [field]: { add: [...], remove: [...] } } } — t teams, a awards.
// added: whole new answers, { n, t, a, f } tagged as in data.js (relocated
// codes folded by FRANCHISES like everyone else), each with a source comment.
// They join from the batch's date; a name already listed, or added twice, throws.
export const BATCHES = [
  {
    from: '2026-10-25',
    note: 'Full fact-check: every tag of every answer checked by one agent and confirmed by a second, independent one, against the source noted (2026-10-22).',
    corrections: {
      "Joe Montana": { a: { add: ['OPOY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Player_of_the_Year
      "Brett Favre": { a: { add: ['OPOY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Player_of_the_Year
      "John Elway": { a: { add: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/List_of_NFL_annual_passing_yards_leaders
      "Steve Young": { a: { add: ['OPOY'], remove: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Player_of_the_Year
      "Joe Flacco": { t: { remove: ['MIN'] }, a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Joe_Flacco
      "Ben Roethlisberger": { a: { add: ['OROY', 'PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Rookie_of_the_Year
      "Donovan McNabb": { t: { add: ['MIN'] } }, // https://en.wikipedia.org/wiki/Donovan_McNabb
      "Joe Burrow": { a: { add: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/List_of_NFL_annual_passing_yards_leaders
      "Kirk Cousins": { t: { add: ['LV'] } }, // https://en.wikipedia.org/wiki/Kirk_Cousins
      "Matthew Stafford": { a: { add: ['NFL_MVP', 'PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Most_Valuable_Player
      "Andy Dalton": { t: { add: ['NO', 'PHI'], remove: ['NYG', 'BAL'] } }, // https://en.wikipedia.org/wiki/Andy_Dalton
      "Ryan Tannehill": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Ryan_Tannehill
      "Jimmy Garoppolo": { t: { add: ['LAR'] }, a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Jimmy_Garoppolo
      "Nick Foles": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Nick_Foles
      "Derek Carr": { t: { remove: ['ATL'] } }, // https://en.wikipedia.org/wiki/Derek_Carr
      "Kyler Murray": { t: { add: ['MIN'] } }, // https://en.wikipedia.org/wiki/Kyler_Murray
      "Tua Tagovailoa": { t: { add: ['ATL'] }, a: { add: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/Tua_Tagovailoa
      "Baker Mayfield": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Baker_Mayfield
      "Deshaun Watson": { a: { add: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/List_of_NFL_annual_passing_yards_leaders
      "Brad Johnson": { t: { remove: ['NYJ', 'ATL'] }, a: { add: ['PRO_BOWL'], remove: ['SB_MVP'] } }, // https://en.wikipedia.org/wiki/Brad_Johnson_(American_football)
      "Trent Dilfer": { a: { add: ['PRO_BOWL'], remove: ['SB_MVP'] } }, // https://en.wikipedia.org/wiki/Trent_Dilfer
      "Mark Brunell": { a: { add: ['SB_CHAMP', 'PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/Mark_Brunell
      "Jeff Garcia": { t: { remove: ['OAK'] } }, // https://en.wikipedia.org/wiki/Jeff_Garcia
      "Ryan Fitzpatrick": { t: { add: ['STL'], remove: ['PHI'] } }, // https://en.wikipedia.org/wiki/Ryan_Fitzpatrick
      "Josh McCown": { t: { remove: ['MIA', 'MIN', 'HOU'] } }, // https://en.wikipedia.org/wiki/Josh_McCown
      "Case Keenum": { t: { add: ['CHI'] } }, // https://en.wikipedia.org/wiki/Case_Keenum
      "Brock Osweiler": { t: { remove: ['CLE'] } }, // https://en.wikipedia.org/wiki/Brock_Osweiler
      "Emmitt Smith": { a: { add: ['OROY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Rookie_of_the_Year
      "Barry Sanders": { a: { add: ['OROY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Rookie_of_the_Year
      "Jerome Bettis": { t: { add: ['LAR'] } }, // https://en.wikipedia.org/wiki/Jerome_Bettis
      "Edgerrin James": { t: { remove: ['JAX'] } }, // https://en.wikipedia.org/wiki/Edgerrin_James
      "Ricky Williams": { t: { remove: ['HOU'] } }, // https://en.wikipedia.org/wiki/Ricky_Williams
      "Priest Holmes": { a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Priest_Holmes
      "Le'Veon Bell": { t: { add: ['TB'] } }, // https://en.wikipedia.org/wiki/Le%27Veon_Bell
      "Todd Gurley": { a: { remove: ['RUSH_TITLE'] } }, // https://en.wikipedia.org/wiki/List_of_NFL_annual_rushing_yards_leaders
      "Leonard Fournette": { t: { add: ['BUF'] }, a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Leonard_Fournette
      "Nick Chubb": { t: { add: ['HOU'] } }, // https://en.wikipedia.org/wiki/Nick_Chubb
      "De'Von Achane": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/2026_Pro_Bowl_Games
      "Reggie Bush": { a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Reggie_Bush
      "Corey Dillon": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Corey_Dillon
      "Willis McGahee": { t: { remove: ['MIA'] } }, // https://en.wikipedia.org/wiki/Willis_McGahee
      "Thomas Jones": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Thomas_Jones_(American_football)
      "Clinton Portis": { a: { add: ['OROY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Rookie_of_the_Year
      "Darren McFadden": { t: { remove: ['NE'] } }, // https://en.wikipedia.org/wiki/Darren_McFadden
      "Darren Sproles": { a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Darren_Sproles
      "David Johnson": { t: { add: ['NO'] } }, // https://en.wikipedia.org/wiki/David_Johnson_(running_back)
      "Devonta Freeman": { t: { add: ['BAL'] } }, // https://en.wikipedia.org/wiki/Devonta_Freeman
      "Latavius Murray": { t: { add: ['BUF'] } }, // https://en.wikipedia.org/wiki/Latavius_Murray
      "LeGarrette Blount": { t: { remove: ['TEN'] } }, // https://en.wikipedia.org/wiki/LeGarrette_Blount
      "Dion Lewis": { t: { add: ['NYG'], remove: ['CLE'] } }, // https://en.wikipedia.org/wiki/Dion_Lewis
      "Phillip Lindsay": { t: { add: ['MIA'] } }, // https://en.wikipedia.org/wiki/Phillip_Lindsay
      "Kenyan Drake": { t: { add: ['GB'] } }, // https://en.wikipedia.org/wiki/Kenyan_Drake
      "David Montgomery": { t: { add: ['HOU'] } }, // https://en.wikipedia.org/wiki/David_Montgomery_(American_football)
      "Miles Sanders": { t: { add: ['DAL'] } }, // https://en.wikipedia.org/wiki/Miles_Sanders
      "Andre Johnson": { t: { remove: ['CLE', 'DET'] } }, // https://en.wikipedia.org/wiki/Andre_Johnson
      "Marvin Harrison": { a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Marvin_Harrison
      "Isaac Bruce": { t: { add: ['LAR'] } }, // https://en.wikipedia.org/wiki/Isaac_Bruce
      "Wes Welker": { t: { add: ['SD'] } }, // https://en.wikipedia.org/wiki/Wes_Welker
      "Antonio Brown": { t: { remove: ['OAK'] } }, // https://en.wikipedia.org/wiki/Antonio_Brown
      "Odell Beckham Jr.": { t: { add: ['MIA'] } }, // https://en.wikipedia.org/wiki/Odell_Beckham_Jr
      "Dez Bryant": { t: { add: ['BAL'], remove: ['NO', 'CLE'] } }, // https://en.wikipedia.org/wiki/Dez_Bryant
      "Stefon Diggs": { t: { add: ['WAS'] } }, // https://en.wikipedia.org/wiki/Stefon_Diggs
      "Cooper Kupp": { a: { add: ['SB_MVP'] } }, // https://en.wikipedia.org/wiki/Cooper_Kupp
      "Ja'Marr Chase": { a: { remove: ['OPOY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Player_of_the_Year
      "Mike Evans": { t: { add: ['SF'] } }, // https://en.wikipedia.org/wiki/Mike_Evans_(wide_receiver)
      "Amari Cooper": { t: { remove: ['NO'] } }, // https://en.wikipedia.org/wiki/Amari_Cooper
      "Keenan Allen": { t: { add: ['IND'] } }, // https://en.wikipedia.org/wiki/Keenan_Allen
      "Adam Thielen": { t: { add: ['PIT'] } }, // https://en.wikipedia.org/wiki/Adam_Thielen
      "Tyler Lockett": { t: { add: ['LV'] } }, // https://en.wikipedia.org/wiki/Tyler_Lockett
      "Brandin Cooks": { t: { add: ['BUF', 'SF'] }, a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Brandin_Cooks
      "T.Y. Hilton": { t: { add: ['DAL'] } }, // https://en.wikipedia.org/wiki/T._Y._Hilton
      "Demaryius Thomas": { t: { remove: ['NE'] } }, // https://en.wikipedia.org/wiki/Demaryius_Thomas
      "Julian Edelman": { a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Julian_Edelman
      "Anquan Boldin": { t: { remove: ['BUF', 'NO'] } }, // https://en.wikipedia.org/wiki/Anquan_Boldin
      "Mike Wallace": { t: { remove: ['BUF'] } }, // https://en.wikipedia.org/wiki/Mike_Wallace_(American_football)
      "Golden Tate": { t: { remove: ['SF'] }, a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Golden_Tate
      "Plaxico Burress": { a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Plaxico_Burress
      "Keyshawn Johnson": { t: { remove: ['ATL'] } }, // https://en.wikipedia.org/wiki/Keyshawn_Johnson
      "Deion Branch": { a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Deion_Branch
      "Diontae Johnson": { t: { add: ['HOU'] } }, // https://en.wikipedia.org/wiki/Diontae_Johnson
      "Jason Witten": { t: { remove: ['MIA'] } }, // https://en.wikipedia.org/wiki/Jason_Witten
      "Zach Ertz": { t: { add: ['WAS'] } }, // https://en.wikipedia.org/wiki/Zach_Ertz
      "Dallas Clark": { t: { add: ['BAL'] } }, // https://en.wikipedia.org/wiki/Dallas_Clark
      "Jeremy Shockey": { t: { remove: ['MIA'] } }, // https://en.wikipedia.org/wiki/Jeremy_Shockey
      "Tyler Eifert": { t: { remove: ['NO'] } }, // https://en.wikipedia.org/wiki/Tyler_Eifert
      "Jordan Reed": { t: { add: ['SF'] } }, // https://en.wikipedia.org/wiki/Jordan_Reed
      "David Njoku": { t: { add: ['LAC'] } }, // https://en.wikipedia.org/wiki/David_Njoku
      "Hunter Henry": { a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Hunter_Henry
      "Darren Waller": { t: { add: ['CAR'] } }, // https://en.wikipedia.org/wiki/Darren_Waller
      "Tyron Smith": { t: { add: ['NYJ'] } }, // https://en.wikipedia.org/wiki/Tyron_Smith
      "Laremy Tunsil": { t: { add: ['WAS'] } }, // https://en.wikipedia.org/wiki/Laremy_Tunsil
      "Von Miller": { t: { add: ['WAS', 'DAL'] } }, // https://en.wikipedia.org/wiki/Von_Miller
      "Myles Garrett": { t: { add: ['LAR'] } }, // https://en.wikipedia.org/wiki/Myles_Garrett
      "Dwight Freeney": { t: { add: ['DET'] } }, // https://en.wikipedia.org/wiki/Dwight_Freeney
      "Gerald McCoy": { t: { add: ['LV'], remove: ['BAL'] } }, // https://en.wikipedia.org/wiki/Gerald_McCoy
      "Michael Bennett": { t: { add: ['TB'] } }, // https://en.wikipedia.org/wiki/Michael_Bennett_(defensive_lineman)
      "Carlos Dunlap": { a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Carlos_Dunlap
      "Frank Clark": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Frank_Clark_(American_football)
      "Leonard Williams": { a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Leonard_Williams
      "Rashan Gary": { a: { add: ['PRO_BOWL'] }, t: { add: ['DAL'] } }, // https://en.wikipedia.org/wiki/2025_Pro_Bowl_Games
      "Lawrence Taylor": { a: { add: ['DROY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Defensive_Rookie_of_the_Year
      "Darius Leonard": { t: { add: ['PHI'] } }, // https://en.wikipedia.org/wiki/Shaquille_Leonard
      "Elvis Dumervil": { t: { remove: ['NO'] } }, // https://en.wikipedia.org/wiki/Elvis_Dumervil
      "Zach Thomas": { t: { remove: ['KC'] } }, // https://en.wikipedia.org/wiki/Zach_Thomas
      "Jordan Hicks": { t: { add: ['CLE'] }, a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Jordan_Hicks_(American_football)
      "Darrelle Revis": { t: { remove: ['PIT'] } }, // https://en.wikipedia.org/wiki/Darrelle_Revis
      "Richard Sherman": { t: { add: ['TB'] } }, // https://en.wikipedia.org/wiki/Richard_Sherman_(American_football)
      "Jalen Ramsey": { t: { add: ['PIT'] }, a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Jalen_Ramsey
      "Stephon Gilmore": { t: { add: ['MIN'] } }, // https://en.wikipedia.org/wiki/Stephon_Gilmore
      "Minkah Fitzpatrick": { t: { add: ['NYJ'] } }, // https://en.wikipedia.org/wiki/Minkah_Fitzpatrick
      "Tyrann Mathieu": { t: { remove: ['NE'] } }, // https://en.wikipedia.org/wiki/Tyrann_Mathieu
      "Marshon Lattimore": { t: { add: ['WAS'] } }, // https://en.wikipedia.org/wiki/Marshon_Lattimore
      "Sauce Gardner": { t: { add: ['IND'] } }, // https://en.wikipedia.org/wiki/Sauce_Gardner
      "Trevon Diggs": { t: { add: ['GB', 'SEA'] } }, // https://en.wikipedia.org/wiki/Trevon_Diggs
      "Darius Slay": { t: { add: ['PIT'] }, a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Darius_Slay
      "Aqib Talib": { t: { remove: ['MIA'] } }, // https://en.wikipedia.org/wiki/Aqib_Talib
      "Malcolm Butler": { a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Malcolm_Butler
      "Eric Berry": { t: { remove: ['TEN'] } }, // https://en.wikipedia.org/wiki/Eric_Berry
      "Xavien Howard": { t: { add: ['IND'] } }, // https://en.wikipedia.org/wiki/Xavien_Howard
      "Kevin Byard": { t: { add: ['CHI', 'NE'] } }, // https://en.wikipedia.org/wiki/Kevin_Byard
      "Jordan Poyer": { t: { add: ['PHI'] } }, // https://en.wikipedia.org/wiki/Jordan_Poyer
      "Devon Witherspoon": { a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Super_Bowl_LX
      "Devin Hester": { t: { remove: ['NO'] } }, // https://en.wikipedia.org/wiki/Devin_Hester
      "David Patten": { t: { add: ['CLE'] } }, // https://en.wikipedia.org/wiki/David_Patten
      "Matt Cassel": { t: { add: ['DET'], remove: ['CHI'] }, a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Matt_Cassel
      "Donte Stallworth": { t: { remove: ['MIA'] }, a: { remove: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Donte_Stallworth
      "Stevan Ridley": { t: { add: ['ATL', 'PIT'], remove: ['STL'] } }, // https://en.wikipedia.org/wiki/Stevan_Ridley
      "Chris Hogan": { t: { add: ['NO'] } }, // https://en.wikipedia.org/wiki/Chris_Hogan_(American_football)
      "Martellus Bennett": { t: { remove: ['BAL'] }, a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Martellus_Bennett
      "Duron Harmon": { t: { add: ['LV', 'CHI', 'CLE'] } }, // https://en.wikipedia.org/wiki/Duron_Harmon
      "Jerod Mayo": { a: { add: ['DROY'] } }, // https://en.wikipedia.org/wiki/Jerod_Mayo
      "Dan Koppen": { t: { remove: ['CAR'] }, a: { add: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Dan_Koppen
      "Harrison Butker": { a: { remove: ['PRO_BOWL'] } }, // https://en.wikipedia.org/wiki/Harrison_Butker
      "Matt Prater": { t: { add: ['ATL', 'BUF'], remove: ['LAC'] } }, // https://en.wikipedia.org/wiki/Matt_Prater
      "Greg Zuerlein": { t: { add: ['NYJ'], remove: ['NYG'] } }, // https://en.wikipedia.org/wiki/Greg_Zuerlein
      "Younghoe Koo": { t: { add: ['NYG'] } }, // https://en.wikipedia.org/wiki/Younghoe_Koo
      "Marcus Allen": { a: { add: ['OPOY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Player_of_the_Year
      "Thurman Thomas": { a: { add: ['OPOY'] } }, // https://en.wikipedia.org/wiki/AP_NFL_Offensive_Player_of_the_Year
      "Ken Anderson": { a: { add: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/List_of_NFL_annual_passing_yards_leaders
      "Daunte Culpepper": { a: { add: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/List_of_NFL_annual_passing_yards_leaders
      "Santonio Holmes": { t: { add: ['CHI'] } }, // https://en.wikipedia.org/wiki/Santonio_Holmes
      "Matt Schaub": { a: { add: ['PASS_TITLE'] } }, // https://en.wikipedia.org/wiki/List_of_NFL_annual_passing_yards_leaders
      "Blaine Gabbert": { t: { add: ['KC'] } }, // https://en.wikipedia.org/wiki/Blaine_Gabbert
      "Marquez Valdes-Scantling": { t: { add: ['SF', 'PIT', 'LAC'] } }, // https://en.wikipedia.org/wiki/Marquez_Valdes-Scantling
      "Mecole Hardman": { t: { add: ['BUF'] } }, // https://en.wikipedia.org/wiki/Mecole_Hardman
      "Sam Darnold": { a: { add: ['SB_CHAMP'] } }, // https://en.wikipedia.org/wiki/Super_Bowl_LX
      "A.J. Brown": { t: { add: ['NE'] } }, // https://en.wikipedia.org/wiki/A._J._Brown
    },
  },
  {
    from: '2026-12-19',
    note: 'Audit F293: 69 missing answers (thin team pairs such as CLE x NE, BAL x NE and CLE x WAS, and every AP award, Super Bowl MVP and yards-title winner since 1990 the bank lacked) and 10 team fixes. Researched from Wikipedia stats tables and the official winner lists (2026-12-15), confirmed by two independent fact-checkers. A title counts for anyone on the roster that season, injured reserve included (Dan Campbell, XLIV), as the bank already counts it.',
    corrections: {
      "Dalvin Cook": { t: { remove: ['BAL'] } }, // https://en.wikipedia.org/wiki/Dalvin_Cook (BAL practice squad 2024-01-04: playoff games only)
      "Devin Hester": { t: { remove: ['SEA'] } }, // https://en.wikipedia.org/wiki/Devin_Hester (signed 2017-01-03, after the regular season: playoff games only)
      "Andy Dalton": { t: { add: ['ATL'] } }, // https://en.wikipedia.org/wiki/Andy_Dalton (2026: 2 ATL games)
      "Keenan Allen": { t: { add: ['SF'] } }, // https://en.wikipedia.org/wiki/Keenan_Allen (2026: 5 SF games from 2026-11-15)
      "Quenton Nelson": { t: { add: ['SEA'] } }, // https://en.wikipedia.org/wiki/Quenton_Nelson (traded 2026-10-27; 2 SEA games)
      "Von Miller": { t: { add: ['NYG'] } }, // https://en.wikipedia.org/wiki/Von_Miller (claimed 2026-12-02; 2 NYG games)
      "Justin Tucker": { t: { add: ['KC'] } }, // https://en.wikipedia.org/wiki/Justin_Tucker (2026: 2 KC games from 2026-12-03)
      "Odell Beckham Jr.": { t: { add: ['MIN'] } }, // https://en.wikipedia.org/wiki/Odell_Beckham_Jr. (1 MIN game, 2026-11-09 vs BUF; ESPN game log agrees)
      "Bobby Wagner": { t: { add: ['DET'] } }, // https://en.wikipedia.org/wiki/Bobby_Wagner (active roster 2026-12-11; 1 DET game)
      "Isiah Pacheco": { t: { add: ['DET'] } }, // https://en.wikipedia.org/wiki/Isiah_Pacheco (activated 2026-12-12; 1 DET game)
    },
    added: [
      { n: "Josh Gordon", t: ['CLE', 'NE', 'SEA', 'KC', 'TEN'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 62 }, // https://en.wikipedia.org/wiki/Josh_Gordon (credited with LIII)
      { n: "Brian Hoyer", t: ['NE', 'ARI', 'CLE', 'HOU', 'CHI', 'SF', 'IND', 'LV'], a: ['SB_CHAMP'], f: 42 }, // https://en.wikipedia.org/wiki/Brian_Hoyer (PIT 2012: no games)
      { n: "Jamie Collins", t: ['NE', 'CLE', 'DET'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 48 }, // https://en.wikipedia.org/wiki/Jamie_Collins_(American_football)
      { n: "Robert Griffin III", t: ['WAS', 'CLE', 'BAL'], a: ['OROY', 'PRO_BOWL'], f: 68 }, // https://en.wikipedia.org/wiki/Robert_Griffin_III (2012 OROY)
      { n: "Colt McCoy", t: ['CLE', 'SF', 'WAS', 'NYG', 'ARI'], a: [], f: 45 }, // https://en.wikipedia.org/wiki/Colt_McCoy
      { n: "Jacoby Brissett", t: ['NE', 'IND', 'MIA', 'CLE', 'WAS', 'ARI', 'BAL'], a: ['SB_CHAMP'], f: 48 }, // https://en.wikipedia.org/wiki/Jacoby_Brissett (BAL: traded 2026-11-06, 4 games)
      { n: "Kellen Winslow II", t: ['CLE', 'TB', 'NE', 'NYJ'], a: ['PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Kellen_Winslow_II (SEA 2012: released before the season)
      { n: "Albert Haynesworth", t: ['TEN', 'WAS', 'NE', 'TB'], a: ['PRO_BOWL'], f: 58 }, // https://en.wikipedia.org/wiki/Albert_Haynesworth
      { n: "Brandon Meriweather", t: ['NE', 'CHI', 'WAS', 'NYG'], a: ['PRO_BOWL'], f: 45 }, // https://en.wikipedia.org/wiki/Brandon_Meriweather
      { n: "Steve Beuerlein", t: ['OAK', 'DAL', 'ARI', 'JAX', 'CAR', 'DEN'], a: ['SB_CHAMP', 'PRO_BOWL', 'PASS_TITLE'], f: 45 }, // https://en.wikipedia.org/wiki/Steve_Beuerlein (1999 yards leader; LA Raiders 1987-89 = OAK)
      { n: "Haason Reddick", t: ['ARI', 'CAR', 'PHI', 'NYJ', 'TB'], a: ['PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Haason_Reddick
      { n: "Ted Ginn Jr.", t: ['MIA', 'SF', 'CAR', 'ARI', 'NO', 'CHI'], a: [], f: 52 }, // https://en.wikipedia.org/wiki/Ted_Ginn_Jr.
      { n: "Teddy Bridgewater", t: ['MIN', 'NO', 'CAR', 'DEN', 'MIA', 'DET', 'TB'], a: ['PRO_BOWL'], f: 58 }, // https://en.wikipedia.org/wiki/Teddy_Bridgewater (DET: 1 game in 2023; NYJ 2018: no games)
      { n: "C.J. Anderson", t: ['DEN', 'CAR', 'LAR', 'DET'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 48 }, // https://en.wikipedia.org/wiki/C._J._Anderson (OAK 2018: waived without playing)
      { n: "DeSean Jackson", t: ['PHI', 'WAS', 'TB', 'LAR', 'LV', 'BAL'], a: ['PRO_BOWL'], f: 78 }, // https://en.wikipedia.org/wiki/DeSean_Jackson (LV: 9 games in 2021)
      { n: "Nnamdi Asomugha", t: ['OAK', 'PHI', 'SF'], a: ['PRO_BOWL'], f: 58 }, // https://en.wikipedia.org/wiki/Nnamdi_Asomugha
      { n: "Nelson Agholor", t: ['PHI', 'LV', 'NE', 'BAL'], a: ['SB_CHAMP'], f: 45 }, // https://en.wikipedia.org/wiki/Nelson_Agholor
      { n: "Doug Flutie", t: ['CHI', 'NE', 'BUF', 'SD'], a: ['PRO_BOWL'], f: 65 }, // https://en.wikipedia.org/wiki/Doug_Flutie (NFL teams only: USFL and CFL left out)
      { n: "Mitchell Trubisky", t: ['CHI', 'BUF', 'PIT'], a: ['PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Mitchell_Trubisky (TEN 2026: no game yet)
      { n: "Kyle Orton", t: ['CHI', 'DEN', 'KC', 'DAL', 'BUF'], a: [], f: 42 }, // https://en.wikipedia.org/wiki/Kyle_Orton
      { n: "Jay Cutler", t: ['DEN', 'CHI', 'MIA'], a: ['PRO_BOWL'], f: 72 }, // https://en.wikipedia.org/wiki/Jay_Cutler
      { n: "Brandon Marshall", t: ['DEN', 'MIA', 'CHI', 'NYJ', 'NYG', 'SEA'], a: ['PRO_BOWL'], f: 72 }, // https://en.wikipedia.org/wiki/Brandon_Marshall (the receiver; NO 2018: no games)
      { n: "Montez Sweat", t: ['WAS', 'CHI'], a: ['PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Montez_Sweat
      { n: "Rex Grossman", t: ['CHI', 'HOU', 'WAS'], a: [], f: 50 }, // https://en.wikipedia.org/wiki/Rex_Grossman (CLE 2014, ATL 2015: no games)
      { n: "Jason Campbell", t: ['WAS', 'OAK', 'CHI', 'CLE', 'CIN'], a: [], f: 42 }, // https://en.wikipedia.org/wiki/Jason_Campbell
      { n: "Mark Rypien", t: ['WAS', 'CLE', 'STL', 'PHI', 'IND'], a: ['SB_CHAMP', 'SB_MVP', 'PRO_BOWL'], f: 50 }, // https://en.wikipedia.org/wiki/Mark_Rypien (XXVI MVP; STL = St. Louis Rams 1995, 1997; ATL 1998, SEA 2002: no games)
      { n: "Earnest Byner", t: ['CLE', 'WAS', 'BAL'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 45 }, // https://en.wikipedia.org/wiki/Earnest_Byner (XXVI as a player; old Browns = CLE, 1996-97 Ravens = BAL)
      { n: "Terrelle Pryor", t: ['OAK', 'CLE', 'WAS', 'NYJ', 'BUF'], a: [], f: 50 }, // https://en.wikipedia.org/wiki/Terrelle_Pryor (SEA, KC, CIN, JAX: no games)
      { n: "Tramon Williams", t: ['GB', 'CLE', 'ARI', 'BAL'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 45 }, // https://en.wikipedia.org/wiki/Tramon_Williams
      { n: "Za'Darius Smith", t: ['BAL', 'GB', 'MIN', 'CLE', 'DET', 'PHI', 'ATL'], a: ['PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Za%27Darius_Smith (ATL: 11 games in 2026)
      { n: "Jaire Alexander", t: ['GB', 'BAL'], a: ['PRO_BOWL'], f: 62 }, // https://en.wikipedia.org/wiki/Jaire_Alexander (BAL: 2 games in 2025; PHI: no games)
      { n: "Greg Jennings", t: ['GB', 'MIN', 'MIA'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 62 }, // https://en.wikipedia.org/wiki/Greg_Jennings
      { n: "Arik Armstead", t: ['SF', 'JAX'], a: [], f: 48 }, // https://en.wikipedia.org/wiki/Arik_Armstead
      { n: "Calvin Ridley", t: ['ATL', 'JAX', 'TEN'], a: [], f: 65 }, // https://en.wikipedia.org/wiki/Calvin_Ridley
      { n: "Vinny Testaverde", t: ['TB', 'CLE', 'BAL', 'NYJ', 'DAL', 'NE', 'CAR'], a: ['PRO_BOWL'], f: 65 }, // https://en.wikipedia.org/wiki/Vinny_Testaverde (1993-95 old Browns = CLE)
      { n: "Matthew Judon", t: ['BAL', 'NE', 'ATL', 'MIA', 'BUF', 'SF'], a: ['PRO_BOWL'], f: 58 }, // https://en.wikipedia.org/wiki/Matthew_Judon (SF: 1 game, week 4 of 2026 vs DEN, in the text, not yet the stats table)
      { n: "Danny Woodhead", t: ['NYJ', 'NE', 'SD', 'BAL'], a: [], f: 48 }, // https://en.wikipedia.org/wiki/Danny_Woodhead
      { n: "Kyle Van Noy", t: ['DET', 'NE', 'MIA', 'LAC', 'BAL', 'MIN'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 45 }, // https://en.wikipedia.org/wiki/Kyle_Van_Noy (MIN: 13 games in 2026)
      { n: "Willie McGinest", t: ['NE', 'CLE'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Willie_McGinest
      { n: "Dan Campbell", t: ['NYG', 'DAL', 'DET'], a: ['SB_CHAMP'], f: 50 }, // https://en.wikipedia.org/wiki/Dan_Campbell (XLIV: on NO's injured reserve all 2009, credited like Chase Daniel and Rypien's XXII; no NO games, so no NO tag)
      { n: "Bill Romanowski", t: ['SF', 'PHI', 'DEN', 'OAK'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Bill_Romanowski
      { n: "Kerry Collins", t: ['CAR', 'NO', 'NYG', 'OAK', 'TEN', 'IND'], a: ['PRO_BOWL'], f: 58 }, // https://en.wikipedia.org/wiki/Kerry_Collins
      { n: "Warren Moon", t: ['TEN', 'MIN', 'SEA', 'KC'], a: ['OPOY', 'PASS_TITLE', 'PRO_BOWL'], f: 78 }, // https://en.wikipedia.org/wiki/Warren_Moon (1990 OPOY, 1990-91 yards leader; Houston Oilers = TEN)
      { n: "Rich Gannon", t: ['MIN', 'WAS', 'KC', 'OAK'], a: ['NFL_MVP', 'PASS_TITLE', 'PRO_BOWL'], f: 62 }, // https://en.wikipedia.org/wiki/Rich_Gannon (2002 MVP and yards leader)
      { n: "Drew Bledsoe", t: ['NE', 'BUF', 'DAL'], a: ['SB_CHAMP', 'PASS_TITLE', 'PRO_BOWL'], f: 72 }, // https://en.wikipedia.org/wiki/Drew_Bledsoe (1994 yards leader)
      { n: "Jeff George", t: ['IND', 'ATL', 'OAK', 'MIN', 'WAS'], a: ['PASS_TITLE'], f: 50 }, // https://en.wikipedia.org/wiki/Jeff_George (1997 yards leader; SEA 2002, CHI 2004: no games)
      { n: "Michael Thomas", t: ['NO'], a: ['OPOY', 'PRO_BOWL'], f: 72 }, // https://en.wikipedia.org/wiki/Michael_Thomas_(wide_receiver,_born_1993) (2019 OPOY; the receiver)
      { n: "Jaxon Smith-Njigba", t: ['SEA'], a: ['SB_CHAMP', 'OPOY', 'PRO_BOWL'], f: 80 }, // https://en.wikipedia.org/wiki/Jaxon_Smith-Njigba (2025 OPOY, LX champion)
      { n: "Kenneth Walker III", t: ['SEA', 'KC'], a: ['SB_CHAMP', 'SB_MVP'], f: 70 }, // https://en.wikipedia.org/wiki/Kenneth_Walker_III (LX MVP; KC: 10 games in 2026)
      { n: "Desmond Howard", t: ['WAS', 'JAX', 'GB', 'OAK', 'DET'], a: ['SB_CHAMP', 'SB_MVP', 'PRO_BOWL'], f: 65 }, // https://en.wikipedia.org/wiki/Desmond_Howard (XXXI MVP)
      { n: "Ottis Anderson", t: ['ARI', 'NYG'], a: ['SB_CHAMP', 'SB_MVP', 'OROY', 'PRO_BOWL'], f: 52 }, // https://en.wikipedia.org/wiki/Ottis_Anderson (XXV MVP, 1979 OROY; St. Louis Cardinals = ARI)
      { n: "Malcolm Smith", t: ['SEA', 'OAK', 'SF', 'JAX', 'DAL', 'CLE'], a: ['SB_CHAMP', 'SB_MVP'], f: 45 }, // https://en.wikipedia.org/wiki/Malcolm_Smith_(American_football) (XLVIII MVP; SF: 12 games in 2018)
      { n: "Dexter Jackson", t: ['TB', 'ARI', 'CIN'], a: ['SB_CHAMP', 'SB_MVP'], f: 38 }, // https://en.wikipedia.org/wiki/Dexter_Jackson_(safety) (XXXVII MVP)
      { n: "Eddie George", t: ['TEN', 'DAL'], a: ['OROY', 'PRO_BOWL'], f: 78 }, // https://en.wikipedia.org/wiki/Eddie_George (1996 OROY; Houston Oilers = TEN)
      { n: "Percy Harvin", t: ['MIN', 'SEA', 'NYJ', 'BUF'], a: ['SB_CHAMP', 'OROY', 'PRO_BOWL'], f: 65 }, // https://en.wikipedia.org/wiki/Percy_Harvin (2009 OROY)
      { n: "Eddie Lacy", t: ['GB', 'SEA'], a: ['OROY', 'PRO_BOWL'], f: 58 }, // https://en.wikipedia.org/wiki/Eddie_Lacy (2013 OROY)
      { n: "Garrett Wilson", t: ['NYJ'], a: ['OROY'], f: 68 }, // https://en.wikipedia.org/wiki/Garrett_Wilson_(American_football) (2022 OROY)
      { n: "Tetairoa McMillan", t: ['CAR'], a: ['OROY'], f: 60 }, // https://en.wikipedia.org/wiki/Tetairoa_McMillan (2025 OROY)
      { n: "Cadillac Williams", t: ['TB', 'STL'], a: ['OROY'], f: 50 }, // https://en.wikipedia.org/wiki/Cadillac_Williams (2005 OROY; STL = 2011 St. Louis Rams)
      { n: "Joey Bosa", t: ['SD', 'LAC', 'BUF'], a: ['DROY', 'PRO_BOWL'], f: 78 }, // https://en.wikipedia.org/wiki/Joey_Bosa (2016 DROY; SD 2016, LAC 2017-24)
      { n: "Shawne Merriman", t: ['SD', 'BUF'], a: ['DROY', 'PRO_BOWL'], f: 68 }, // https://en.wikipedia.org/wiki/Shawne_Merriman (2005 DROY)
      { n: "Simeon Rice", t: ['ARI', 'TB', 'DEN', 'IND'], a: ['SB_CHAMP', 'DROY', 'PRO_BOWL'], f: 60 }, // https://en.wikipedia.org/wiki/Simeon_Rice (1996 DROY; 2007: 6 DEN games, 2 IND)
      { n: "Jonathan Vilma", t: ['NYJ', 'NO'], a: ['SB_CHAMP', 'DROY', 'PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Jonathan_Vilma (2004 DROY)
      { n: "Will Anderson Jr.", t: ['HOU'], a: ['DROY', 'PRO_BOWL'], f: 72 }, // https://en.wikipedia.org/wiki/Will_Anderson_Jr. (2023 DROY)
      { n: "Jared Verse", t: ['LAR', 'CLE'], a: ['DROY', 'PRO_BOWL'], f: 62 }, // https://en.wikipedia.org/wiki/Jared_Verse (2024 DROY; CLE: traded 2026-06-01, 12 games)
      { n: "Bob Sanders", t: ['IND', 'SD'], a: ['SB_CHAMP', 'DPOY', 'PRO_BOWL'], f: 58 }, // https://en.wikipedia.org/wiki/Bob_Sanders (2007 DPOY)
      { n: "James Cook", t: ['BUF'], a: ['RUSH_TITLE', 'PRO_BOWL'], f: 70 }, // https://en.wikipedia.org/wiki/James_Cook_III (2025 rushing-yards leader)
      { n: "DeMeco Ryans", t: ['HOU', 'PHI'], a: ['DROY', 'PRO_BOWL'], f: 52 }, // https://en.wikipedia.org/wiki/DeMeco_Ryans (2006 DROY)
      { n: "Brian Cushing", t: ['HOU'], a: ['DROY', 'PRO_BOWL'], f: 45 }, // https://en.wikipedia.org/wiki/Brian_Cushing (2009 DROY)
    ],
  },
  {
    from: '2026-12-20',
    note: 'Audit F293, part 3: 5 answers for team pairs still dealt whose best answer was fame 45-50. Lifts ARI x GB, DAL x JAX, ARI x NE and IND x WAS above 60, CHI x TB only to 48 (Brian Griese, its best fit found). Games from the Wikipedia and NFL.com stats tables (2026-12-15), confirmed by three independent fact-checkers (teams, awards, fit with the bank).',
    added: [
      { n: "Jim McMahon", t: ['CHI', 'SD', 'PHI', 'MIN', 'ARI', 'GB'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 65 }, // https://en.wikipedia.org/wiki/Jim_McMahon (XX with CHI, XXXI as GB's backup; SD = 1989 San Diego Chargers; ARI: 2 games in 1994; CLE 1995: on the roster, no games)
      { n: "Brian Griese", t: ['DEN', 'MIA', 'TB', 'CHI'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 48 }, // https://en.wikipedia.org/wiki/Brian_Griese (XXXIII as Elway's rookie backup, 1 game in 1998; TB 2004-05 and 2008)
      { n: "Jimmy Smith", t: ['DAL', 'JAX'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 65 }, // https://en.wikipedia.org/wiki/Jimmy_Smith_(wide_receiver) (the receiver; DAL: 7 games in 1992, XXVII as a rookie; PHI 1994: released in camp, no games)
      { n: "Chandler Jones", t: ['NE', 'ARI', 'LV'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 68 }, // https://en.wikipedia.org/wiki/Chandler_Jones (XLIX with NE; LV: 15 games in 2022)
      { n: "Carson Wentz", t: ['PHI', 'IND', 'WAS', 'LAR', 'KC', 'MIN'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 62 }, // https://en.wikipedia.org/wiki/Carson_Wentz (LII: on PHI's injured reserve from week 14 of 2017; LAR: 2 games in 2023, KC: 3 in 2024, MIN from 2025)
    ],
  },
  {
    from: '2026-12-21',
    note: 'Audit F293, part 4: Eric Weddle for BAL x LAC (its best answer was Danny Woodhead, 48). Roy Williams the receiver was researched for DAL x DET and left out: at fame 48 he would not pass Dan Campbell (50), and a 5-Pro-Bowl safety of the same name (DAL, CIN) would make CIN cells cost guesses. Games from the Wikipedia and NFL.com stats tables (2026-12-15), confirmed by three independent fact-checkers.',
    added: [
      { n: "Eric Weddle", t: ['SD', 'BAL', 'LAR'], a: ['SB_CHAMP', 'PRO_BOWL'], f: 65 }, // https://en.wikipedia.org/wiki/Eric_Weddle (SD = 2007-15 San Diego Chargers; LAR: 16 games in 2019; LVI: back from retirement for the 2021 playoffs only, on the roster and started the game)
    ],
  },
  {
    from: '2026-12-22',
    note: 'Audit F293, part 5: Everson Griffen for DAL x DET (its best answer was Dan Campbell, 50), Mac Jones for JAX x SF (Arik Armstead, 48) and Melvin Ingram for KC x LAC (Marquez Valdes-Scantling, 50). Games from the Wikipedia and NFL.com stats tables (2026-12-15), confirmed by three independent fact-checkers.',
    added: [
      { n: "Everson Griffen", t: ['MIN', 'DAL', 'DET'], a: ['PRO_BOWL'], f: 55 }, // https://en.wikipedia.org/wiki/Everson_Griffen (2020: 7 DAL games, traded 2020-10-27, then 7 DET games; MIN 2010-19 and 2021; unsigned since)
      { n: "Mac Jones", t: ['NE', 'JAX', 'SF'], a: ['PRO_BOWL'], f: 52 }, // https://en.wikipedia.org/wiki/Mac_Jones (2021 Pro Bowl as an AFC replacement; JAX: 10 games in 2024; SF from 2025, on its 2026 roster, so a title in LXI would need a later batch)
      { n: "Melvin Ingram", t: ['SD', 'LAC', 'PIT', 'KC', 'MIA'], a: ['PRO_BOWL'], f: 52 }, // https://en.wikipedia.org/wiki/Melvin_Ingram (SD = 2012-16 San Diego Chargers, LAC 2017-20; 2021: 6 PIT games, traded 2021-11-02, then 9 KC games; MIA 2022-23)
    ],
  },
]
