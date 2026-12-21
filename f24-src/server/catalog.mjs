// Comprehensive ICAO aircraft type taxonomy for silhouettes, wake class & specs
export const AIRCRAFT_TYPES = {
  // Super & Quad Heavies
  A388: { model: 'Airbus A380-800', mfr: 'Airbus', cat: 'heavy', wake: 'J', cruiseKt: 490, ceilingFt: 43000, eng: 4 },
  B744: { model: 'Boeing 747-400', mfr: 'Boeing', cat: 'heavy', wake: 'H', cruiseKt: 490, ceilingFt: 45100, eng: 4 },
  B748: { model: 'Boeing 747-8', mfr: 'Boeing', cat: 'heavy', wake: 'H', cruiseKt: 495, ceilingFt: 43100, eng: 4 },
  B742: { model: 'Boeing 747-200', mfr: 'Boeing', cat: 'heavy', wake: 'H', cruiseKt: 485, ceilingFt: 45000, eng: 4 },
  A343: { model: 'Airbus A340-300', mfr: 'Airbus', cat: 'heavy', wake: 'H', cruiseKt: 475, ceilingFt: 41000, eng: 4 },
  A346: { model: 'Airbus A340-600', mfr: 'Airbus', cat: 'heavy', wake: 'H', cruiseKt: 480, ceilingFt: 41000, eng: 4 },
  A124: { model: 'Antonov An-124 Ruslan', mfr: 'Antonov', cat: 'heavy', wake: 'J', cruiseKt: 435, ceilingFt: 39000, eng: 4 },
  MD11: { model: 'McDonnell Douglas MD-11', mfr: 'McDonnell Douglas', cat: 'heavy', wake: 'H', cruiseKt: 475, ceilingFt: 43000, eng: 3 },
  // Twin Widebodies
  B77W: { model: 'Boeing 777-300ER', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 490, ceilingFt: 43100, eng: 2 },
  B77L: { model: 'Boeing 777-200LR/F', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 490, ceilingFt: 43100, eng: 2 },
  B772: { model: 'Boeing 777-200', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 485, ceilingFt: 43100, eng: 2 },
  B773: { model: 'Boeing 777-300', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 485, ceilingFt: 43100, eng: 2 },
  B788: { model: 'Boeing 787-8 Dreamliner', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 488, ceilingFt: 43000, eng: 2 },
  B789: { model: 'Boeing 787-9 Dreamliner', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 490, ceilingFt: 43000, eng: 2 },
  B78X: { model: 'Boeing 787-10 Dreamliner', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 490, ceilingFt: 41000, eng: 2 },
  A359: { model: 'Airbus A350-900', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 490, ceilingFt: 43100, eng: 2 },
  A35K: { model: 'Airbus A350-1000', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 490, ceilingFt: 41450, eng: 2 },
  A332: { model: 'Airbus A330-200', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 470, ceilingFt: 41000, eng: 2 },
  A333: { model: 'Airbus A330-300', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 470, ceilingFt: 41000, eng: 2 },
  A339: { model: 'Airbus A330-900neo', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 475, ceilingFt: 41450, eng: 2 },
  A338: { model: 'Airbus A330-800neo', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 475, ceilingFt: 41450, eng: 2 },
  B763: { model: 'Boeing 767-300', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 460, ceilingFt: 43100, eng: 2 },
  B764: { model: 'Boeing 767-400ER', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 465, ceilingFt: 43100, eng: 2 },
  B762: { model: 'Boeing 767-200', mfr: 'Boeing', cat: 'widebody', wake: 'H', cruiseKt: 460, ceilingFt: 43100, eng: 2 },
  A306: { model: 'Airbus A300-600', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 455, ceilingFt: 40000, eng: 2 },
  A310: { model: 'Airbus A310', mfr: 'Airbus', cat: 'widebody', wake: 'H', cruiseKt: 460, ceilingFt: 41000, eng: 2 },
  // Narrowbody Airliners
  A318: { model: 'Airbus A318', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 41000, eng: 2 },
  A319: { model: 'Airbus A319', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 41000, eng: 2 },
  A19N: { model: 'Airbus A319neo', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 39800, eng: 2 },
  A320: { model: 'Airbus A320', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 39800, eng: 2 },
  A20N: { model: 'Airbus A320neo', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 39800, eng: 2 },
  A321: { model: 'Airbus A321', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 39800, eng: 2 },
  A21N: { model: 'Airbus A321neo', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 39800, eng: 2 },
  BCS1: { model: 'Airbus A220-100', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 41000, eng: 2 },
  BCS3: { model: 'Airbus A220-300', mfr: 'Airbus', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 41000, eng: 2 },
  B737: { model: 'Boeing 737-700', mfr: 'Boeing', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 41000, eng: 2 },
  B738: { model: 'Boeing 737-800', mfr: 'Boeing', cat: 'narrowbody', wake: 'M', cruiseKt: 453, ceilingFt: 41000, eng: 2 },
  B739: { model: 'Boeing 737-900', mfr: 'Boeing', cat: 'narrowbody', wake: 'M', cruiseKt: 453, ceilingFt: 41000, eng: 2 },
  B37M: { model: 'Boeing 737 MAX 7', mfr: 'Boeing', cat: 'narrowbody', wake: 'M', cruiseKt: 453, ceilingFt: 41000, eng: 2 },
  B38M: { model: 'Boeing 737 MAX 8', mfr: 'Boeing', cat: 'narrowbody', wake: 'M', cruiseKt: 453, ceilingFt: 41000, eng: 2 },
  B39M: { model: 'Boeing 737 MAX 9', mfr: 'Boeing', cat: 'narrowbody', wake: 'M', cruiseKt: 453, ceilingFt: 41000, eng: 2 },
  B752: { model: 'Boeing 757-200', mfr: 'Boeing', cat: 'narrowbody', wake: 'H', cruiseKt: 460, ceilingFt: 42000, eng: 2 },
  B753: { model: 'Boeing 757-300', mfr: 'Boeing', cat: 'narrowbody', wake: 'H', cruiseKt: 460, ceilingFt: 42000, eng: 2 },
  B712: { model: 'Boeing 717-200', mfr: 'Boeing', cat: 'narrowbody', wake: 'M', cruiseKt: 438, ceilingFt: 37000, eng: 2 },
  MD82: { model: 'McDonnell Douglas MD-82', mfr: 'McDonnell Douglas', cat: 'narrowbody', wake: 'M', cruiseKt: 438, ceilingFt: 37000, eng: 2 },
  MD88: { model: 'McDonnell Douglas MD-88', mfr: 'McDonnell Douglas', cat: 'narrowbody', wake: 'M', cruiseKt: 438, ceilingFt: 37000, eng: 2 },
  E190: { model: 'Embraer E190', mfr: 'Embraer', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 41000, eng: 2 },
  E195: { model: 'Embraer E195', mfr: 'Embraer', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 41000, eng: 2 },
  E290: { model: 'Embraer E190-E2', mfr: 'Embraer', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 41000, eng: 2 },
  E295: { model: 'Embraer E195-E2', mfr: 'Embraer', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 41000, eng: 2 },
  C919: { model: 'COMAC C919', mfr: 'COMAC', cat: 'narrowbody', wake: 'M', cruiseKt: 450, ceilingFt: 39800, eng: 2 },
  SU95: { model: 'Sukhoi Superjet 100', mfr: 'Sukhoi', cat: 'narrowbody', wake: 'M', cruiseKt: 447, ceilingFt: 40000, eng: 2 },
  // Regional Jets & Turboprops
  E170: { model: 'Embraer E170', mfr: 'Embraer', cat: 'regional', wake: 'M', cruiseKt: 435, ceilingFt: 41000, eng: 2 },
  E75L: { model: 'Embraer E175 Long Wing', mfr: 'Embraer', cat: 'regional', wake: 'M', cruiseKt: 435, ceilingFt: 41000, eng: 2 },
  E75S: { model: 'Embraer E175', mfr: 'Embraer', cat: 'regional', wake: 'M', cruiseKt: 435, ceilingFt: 41000, eng: 2 },
  E145: { model: 'Embraer ERJ-145', mfr: 'Embraer', cat: 'regional', wake: 'M', cruiseKt: 430, ceilingFt: 37000, eng: 2 },
  CRJ2: { model: 'Bombardier CRJ-200', mfr: 'Bombardier', cat: 'regional', wake: 'M', cruiseKt: 425, ceilingFt: 41000, eng: 2 },
  CRJ7: { model: 'Bombardier CRJ-700', mfr: 'Bombardier', cat: 'regional', wake: 'M', cruiseKt: 440, ceilingFt: 41000, eng: 2 },
  CRJ9: { model: 'Bombardier CRJ-900', mfr: 'Bombardier', cat: 'regional', wake: 'M', cruiseKt: 445, ceilingFt: 41000, eng: 2 },
  CRJX: { model: 'Bombardier CRJ-1000', mfr: 'Bombardier', cat: 'regional', wake: 'M', cruiseKt: 445, ceilingFt: 41000, eng: 2 },
  AT72: { model: 'ATR 72', mfr: 'ATR', cat: 'regional', wake: 'M', cruiseKt: 275, ceilingFt: 25000, eng: 2 },
  AT75: { model: 'ATR 72-500', mfr: 'ATR', cat: 'regional', wake: 'M', cruiseKt: 275, ceilingFt: 25000, eng: 2 },
  AT76: { model: 'ATR 72-600', mfr: 'ATR', cat: 'regional', wake: 'M', cruiseKt: 275, ceilingFt: 25000, eng: 2 },
  AT43: { model: 'ATR 42', mfr: 'ATR', cat: 'regional', wake: 'M', cruiseKt: 270, ceilingFt: 25000, eng: 2 },
  AT45: { model: 'ATR 42-500', mfr: 'ATR', cat: 'regional', wake: 'M', cruiseKt: 270, ceilingFt: 25000, eng: 2 },
  DH8D: { model: 'De Havilland Dash 8-400', mfr: 'De Havilland', cat: 'regional', wake: 'M', cruiseKt: 360, ceilingFt: 25000, eng: 2 },
  DH8C: { model: 'De Havilland Dash 8-300', mfr: 'De Havilland', cat: 'regional', wake: 'M', cruiseKt: 285, ceilingFt: 25000, eng: 2 },
  DHC6: { model: 'DHC-6 Twin Otter', mfr: 'De Havilland', cat: 'regional', wake: 'L', cruiseKt: 160, ceilingFt: 25000, eng: 2 },
  SF34: { model: 'Saab 340', mfr: 'Saab', cat: 'regional', wake: 'M', cruiseKt: 250, ceilingFt: 25000, eng: 2 },
  B190: { model: 'Beechcraft 1900', mfr: 'Beechcraft', cat: 'regional', wake: 'L', cruiseKt: 275, ceilingFt: 25000, eng: 2 },
  // Business Jets
  GLEX: { model: 'Bombardier Global Express', mfr: 'Bombardier', cat: 'bizjet', wake: 'M', cruiseKt: 490, ceilingFt: 51000, eng: 2 },
  GL5T: { model: 'Bombardier Global 5000', mfr: 'Bombardier', cat: 'bizjet', wake: 'M', cruiseKt: 488, ceilingFt: 51000, eng: 2 },
  GL7T: { model: 'Bombardier Global 7500', mfr: 'Bombardier', cat: 'bizjet', wake: 'M', cruiseKt: 516, ceilingFt: 51000, eng: 2 },
  GLF4: { model: 'Gulfstream IV', mfr: 'Gulfstream', cat: 'bizjet', wake: 'M', cruiseKt: 460, ceilingFt: 45000, eng: 2 },
  GLF5: { model: 'Gulfstream V / G550', mfr: 'Gulfstream', cat: 'bizjet', wake: 'M', cruiseKt: 488, ceilingFt: 51000, eng: 2 },
  GLF6: { model: 'Gulfstream G650', mfr: 'Gulfstream', cat: 'bizjet', wake: 'M', cruiseKt: 516, ceilingFt: 51000, eng: 2 },
  GA5C: { model: 'Gulfstream G500', mfr: 'Gulfstream', cat: 'bizjet', wake: 'M', cruiseKt: 516, ceilingFt: 51000, eng: 2 },
  GA6C: { model: 'Gulfstream G600', mfr: 'Gulfstream', cat: 'bizjet', wake: 'M', cruiseKt: 516, ceilingFt: 51000, eng: 2 },
  GA7C: { model: 'Gulfstream G700', mfr: 'Gulfstream', cat: 'bizjet', wake: 'M', cruiseKt: 516, ceilingFt: 51000, eng: 2 },
  CL30: { model: 'Bombardier Challenger 300', mfr: 'Bombardier', cat: 'bizjet', wake: 'M', cruiseKt: 460, ceilingFt: 45000, eng: 2 },
  CL35: { model: 'Bombardier Challenger 350', mfr: 'Bombardier', cat: 'bizjet', wake: 'M', cruiseKt: 460, ceilingFt: 45000, eng: 2 },
  CL60: { model: 'Bombardier Challenger 600', mfr: 'Bombardier', cat: 'bizjet', wake: 'M', cruiseKt: 460, ceilingFt: 41000, eng: 2 },
  FA7X: { model: 'Dassault Falcon 7X', mfr: 'Dassault', cat: 'bizjet', wake: 'M', cruiseKt: 488, ceilingFt: 51000, eng: 3 },
  FA8X: { model: 'Dassault Falcon 8X', mfr: 'Dassault', cat: 'bizjet', wake: 'M', cruiseKt: 488, ceilingFt: 51000, eng: 3 },
  F2TH: { model: 'Dassault Falcon 2000', mfr: 'Dassault', cat: 'bizjet', wake: 'M', cruiseKt: 460, ceilingFt: 47000, eng: 2 },
  F900: { model: 'Dassault Falcon 900', mfr: 'Dassault', cat: 'bizjet', wake: 'M', cruiseKt: 470, ceilingFt: 51000, eng: 3 },
  C56X: { model: 'Cessna Citation Excel/XLS', mfr: 'Cessna', cat: 'bizjet', wake: 'M', cruiseKt: 430, ceilingFt: 45000, eng: 2 },
  C680: { model: 'Cessna Citation Sovereign', mfr: 'Cessna', cat: 'bizjet', wake: 'M', cruiseKt: 458, ceilingFt: 47000, eng: 2 },
  C68A: { model: 'Cessna Citation Latitude', mfr: 'Cessna', cat: 'bizjet', wake: 'M', cruiseKt: 446, ceilingFt: 45000, eng: 2 },
  C700: { model: 'Cessna Citation Longitude', mfr: 'Cessna', cat: 'bizjet', wake: 'M', cruiseKt: 483, ceilingFt: 45000, eng: 2 },
  C525: { model: 'Cessna CitationJet', mfr: 'Cessna', cat: 'bizjet', wake: 'L', cruiseKt: 380, ceilingFt: 45000, eng: 2 },
  C25A: { model: 'Cessna Citation CJ2', mfr: 'Cessna', cat: 'bizjet', wake: 'L', cruiseKt: 413, ceilingFt: 45000, eng: 2 },
  C25B: { model: 'Cessna Citation CJ3', mfr: 'Cessna', cat: 'bizjet', wake: 'L', cruiseKt: 416, ceilingFt: 45000, eng: 2 },
  C25C: { model: 'Cessna Citation CJ4', mfr: 'Cessna', cat: 'bizjet', wake: 'L', cruiseKt: 451, ceilingFt: 45000, eng: 2 },
  E55P: { model: 'Embraer Phenom 300', mfr: 'Embraer', cat: 'bizjet', wake: 'M', cruiseKt: 453, ceilingFt: 45000, eng: 2 },
  E50P: { model: 'Embraer Phenom 100', mfr: 'Embraer', cat: 'bizjet', wake: 'L', cruiseKt: 406, ceilingFt: 41000, eng: 2 },
  E545: { model: 'Embraer Praetor 500', mfr: 'Embraer', cat: 'bizjet', wake: 'M', cruiseKt: 466, ceilingFt: 45000, eng: 2 },
  E550: { model: 'Embraer Praetor 600', mfr: 'Embraer', cat: 'bizjet', wake: 'M', cruiseKt: 466, ceilingFt: 45000, eng: 2 },
  LJ45: { model: 'Learjet 45', mfr: 'Learjet', cat: 'bizjet', wake: 'M', cruiseKt: 457, ceilingFt: 51000, eng: 2 },
  LJ60: { model: 'Learjet 60', mfr: 'Learjet', cat: 'bizjet', wake: 'M', cruiseKt: 457, ceilingFt: 51000, eng: 2 },
  H25B: { model: 'Hawker 800XP', mfr: 'Hawker', cat: 'bizjet', wake: 'M', cruiseKt: 447, ceilingFt: 41000, eng: 2 },
  PC24: { model: 'Pilatus PC-24', mfr: 'Pilatus', cat: 'bizjet', wake: 'M', cruiseKt: 440, ceilingFt: 45000, eng: 2 },
  HDJT: { model: 'HondaJet HA-420', mfr: 'Honda', cat: 'bizjet', wake: 'L', cruiseKt: 422, ceilingFt: 43000, eng: 2 },
  // Light GA & Turboprop Singles
  PC12: { model: 'Pilatus PC-12', mfr: 'Pilatus', cat: 'light', wake: 'L', cruiseKt: 285, ceilingFt: 30000, eng: 1 },
  TBM9: { model: 'Daher TBM 900/940/960', mfr: 'Daher', cat: 'light', wake: 'L', cruiseKt: 330, ceilingFt: 31000, eng: 1 },
  BE20: { model: 'Beechcraft King Air 200', mfr: 'Beechcraft', cat: 'light', wake: 'L', cruiseKt: 285, ceilingFt: 35000, eng: 2 },
  B350: { model: 'Beechcraft King Air 350', mfr: 'Beechcraft', cat: 'light', wake: 'L', cruiseKt: 312, ceilingFt: 35000, eng: 2 },
  C208: { model: 'Cessna 208 Caravan', mfr: 'Cessna', cat: 'light', wake: 'L', cruiseKt: 186, ceilingFt: 25000, eng: 1 },
  C172: { model: 'Cessna 172 Skyhawk', mfr: 'Cessna', cat: 'light', wake: 'L', cruiseKt: 122, ceilingFt: 14000, eng: 1 },
  C182: { model: 'Cessna 182 Skylane', mfr: 'Cessna', cat: 'light', wake: 'L', cruiseKt: 145, ceilingFt: 18100, eng: 1 },
  C152: { model: 'Cessna 152', mfr: 'Cessna', cat: 'light', wake: 'L', cruiseKt: 107, ceilingFt: 14700, eng: 1 },
  PA28: { model: 'Piper PA-28 Cherokee', mfr: 'Piper', cat: 'light', wake: 'L', cruiseKt: 125, ceilingFt: 14000, eng: 1 },
  SR22: { model: 'Cirrus SR22', mfr: 'Cirrus', cat: 'light', wake: 'L', cruiseKt: 183, ceilingFt: 17500, eng: 1 },
  SR20: { model: 'Cirrus SR20', mfr: 'Cirrus', cat: 'light', wake: 'L', cruiseKt: 155, ceilingFt: 17500, eng: 1 },
  DA40: { model: 'Diamond DA40', mfr: 'Diamond', cat: 'light', wake: 'L', cruiseKt: 142, ceilingFt: 16400, eng: 1 },
  DA42: { model: 'Diamond DA42 Twin Star', mfr: 'Diamond', cat: 'light', wake: 'L', cruiseKt: 176, ceilingFt: 18000, eng: 2 },
  DA62: { model: 'Diamond DA62', mfr: 'Diamond', cat: 'light', wake: 'L', cruiseKt: 192, ceilingFt: 20000, eng: 2 },
  // Helicopters
  R44:  { model: 'Robinson R44', mfr: 'Robinson', cat: 'heli', wake: 'L', cruiseKt: 110, ceilingFt: 14000, eng: 1 },
  R22:  { model: 'Robinson R22', mfr: 'Robinson', cat: 'heli', wake: 'L', cruiseKt: 96, ceilingFt: 14000, eng: 1 },
  R66:  { model: 'Robinson R66', mfr: 'Robinson', cat: 'heli', wake: 'L', cruiseKt: 120, ceilingFt: 14000, eng: 1 },
  AS50: { model: 'Airbus H125 / AS350', mfr: 'Airbus Helicopters', cat: 'heli', wake: 'L', cruiseKt: 135, ceilingFt: 23000, eng: 1 },
  EC35: { model: 'Airbus H135 / EC135', mfr: 'Airbus Helicopters', cat: 'heli', wake: 'L', cruiseKt: 137, ceilingFt: 20000, eng: 2 },
  EC45: { model: 'Airbus H145 / EC145', mfr: 'Airbus Helicopters', cat: 'heli', wake: 'L', cruiseKt: 134, ceilingFt: 20000, eng: 2 },
  EC55: { model: 'Airbus H155', mfr: 'Airbus Helicopters', cat: 'heli', wake: 'L', cruiseKt: 143, ceilingFt: 15000, eng: 2 },
  A139: { model: 'Leonardo AW139', mfr: 'Leonardo', cat: 'heli', wake: 'L', cruiseKt: 165, ceilingFt: 20000, eng: 2 },
  A109: { model: 'Leonardo AW109', mfr: 'Leonardo', cat: 'heli', wake: 'L', cruiseKt: 154, ceilingFt: 19600, eng: 2 },
  B06:  { model: 'Bell 206 JetRanger', mfr: 'Bell', cat: 'heli', wake: 'L', cruiseKt: 115, ceilingFt: 13500, eng: 1 },
  B407: { model: 'Bell 407', mfr: 'Bell', cat: 'heli', wake: 'L', cruiseKt: 133, ceilingFt: 18690, eng: 1 },
  B429: { model: 'Bell 429', mfr: 'Bell', cat: 'heli', wake: 'L', cruiseKt: 150, ceilingFt: 20000, eng: 2 },
  S76:  { model: 'Sikorsky S-76', mfr: 'Sikorsky', cat: 'heli', wake: 'L', cruiseKt: 155, ceilingFt: 15000, eng: 2 },
  S92:  { model: 'Sikorsky S-92', mfr: 'Sikorsky', cat: 'heli', wake: 'M', cruiseKt: 151, ceilingFt: 14000, eng: 2 },
  H60:  { model: 'Sikorsky UH-60 Black Hawk', mfr: 'Sikorsky', cat: 'heli', wake: 'M', cruiseKt: 150, ceilingFt: 19000, eng: 2 },
  H47:  { model: 'Boeing CH-47 Chinook', mfr: 'Boeing', cat: 'heli', wake: 'M', cruiseKt: 160, ceilingFt: 20000, eng: 2 },
  // Military Fighters / Trainers / Recon / Tankers / Transports
  F16:  { model: 'Lockheed Martin F-16', mfr: 'Lockheed Martin', cat: 'mil_fighter', wake: 'M', cruiseKt: 540, ceilingFt: 50000, eng: 1 },
  F15:  { model: 'Boeing F-15 Eagle', mfr: 'Boeing', cat: 'mil_fighter', wake: 'M', cruiseKt: 570, ceilingFt: 65000, eng: 2 },
  F18:  { model: 'Boeing F/A-18 Hornet', mfr: 'Boeing', cat: 'mil_fighter', wake: 'M', cruiseKt: 540, ceilingFt: 50000, eng: 2 },
  F35:  { model: 'Lockheed Martin F-35', mfr: 'Lockheed Martin', cat: 'mil_fighter', wake: 'M', cruiseKt: 540, ceilingFt: 50000, eng: 1 },
  EUFI: { model: 'Eurofighter Typhoon', mfr: 'Eurofighter', cat: 'mil_fighter', wake: 'M', cruiseKt: 560, ceilingFt: 55000, eng: 2 },
  RFAL: { model: 'Dassault Rafale', mfr: 'Dassault', cat: 'mil_fighter', wake: 'M', cruiseKt: 550, ceilingFt: 50000, eng: 2 },
  T38:  { model: 'Northrop T-38 Talon', mfr: 'Northrop', cat: 'mil_fighter', wake: 'L', cruiseKt: 500, ceilingFt: 50000, eng: 2 },
  TEX2: { model: 'Beechcraft T-6 Texan II', mfr: 'Beechcraft', cat: 'mil_fighter', wake: 'L', cruiseKt: 270, ceilingFt: 31000, eng: 1 },
  HAWK: { model: 'BAE Systems Hawk', mfr: 'BAE Systems', cat: 'mil_fighter', wake: 'L', cruiseKt: 450, ceilingFt: 44500, eng: 1 },
  C17:  { model: 'Boeing C-17 Globemaster III', mfr: 'Boeing', cat: 'mil_heavy', wake: 'H', cruiseKt: 450, ceilingFt: 45000, eng: 4 },
  C130: { model: 'Lockheed C-130 Hercules', mfr: 'Lockheed', cat: 'mil_heavy', wake: 'M', cruiseKt: 300, ceilingFt: 28000, eng: 4 },
  C30J: { model: 'Lockheed C-130J Super Hercules', mfr: 'Lockheed', cat: 'mil_heavy', wake: 'M', cruiseKt: 348, ceilingFt: 28000, eng: 4 },
  C5M:  { model: 'Lockheed C-5M Super Galaxy', mfr: 'Lockheed', cat: 'mil_heavy', wake: 'H', cruiseKt: 460, ceilingFt: 41000, eng: 4 },
  K35R: { model: 'Boeing KC-135 Stratotanker', mfr: 'Boeing', cat: 'mil_heavy', wake: 'H', cruiseKt: 460, ceilingFt: 50000, eng: 4 },
  KC46: { model: 'Boeing KC-46 Pegasus', mfr: 'Boeing', cat: 'mil_heavy', wake: 'H', cruiseKt: 465, ceilingFt: 40100, eng: 2 },
  A330: { model: 'Airbus A330 MRTT', mfr: 'Airbus', cat: 'mil_heavy', wake: 'H', cruiseKt: 470, ceilingFt: 41000, eng: 2 },
  A400: { model: 'Airbus A400M Atlas', mfr: 'Airbus', cat: 'mil_heavy', wake: 'H', cruiseKt: 420, ceilingFt: 40000, eng: 4 },
  P8:   { model: 'Boeing P-8A Poseidon', mfr: 'Boeing', cat: 'mil_heavy', wake: 'M', cruiseKt: 440, ceilingFt: 41000, eng: 2 },
  R135: { model: 'Boeing RC-135 Rivet Joint', mfr: 'Boeing', cat: 'mil_heavy', wake: 'H', cruiseKt: 460, ceilingFt: 50000, eng: 4 },
  E3TF: { model: 'Boeing E-3 Sentry AWACS', mfr: 'Boeing', cat: 'mil_heavy', wake: 'H', cruiseKt: 440, ceilingFt: 41000, eng: 4 },
  B52:  { model: 'Boeing B-52 Stratofortress', mfr: 'Boeing', cat: 'mil_heavy', wake: 'H', cruiseKt: 455, ceilingFt: 50000, eng: 8 },
  Q4:   { model: 'RQ-4 Global Hawk UAV', mfr: 'Northrop Grumman', cat: 'drone', wake: 'M', cruiseKt: 310, ceilingFt: 60000, eng: 1 },
  GLID: { model: 'Sailplane / Glider', mfr: 'Various', cat: 'drone', wake: 'L', cruiseKt: 70, ceilingFt: 18000, eng: 0 },
  BALL: { model: 'High-Altitude Balloon', mfr: 'Various', cat: 'drone', wake: 'L', cruiseKt: 30, ceilingFt: 65000, eng: 0 },
};

export class Catalog {
  constructor() {
    this.airports = [];
    this.airportsByIcao = new Map();
    this.airportsByIata = new Map();
    this.runwaysByIcao = new Map();
    this.navaids = [];
    this.airlinesByIcao = new Map();
    this.ready = false;
    this.loading = false;
    this.rebuildIndexes();
  }

  rebuildIndexes() {
    this.airportsByIcao.clear();
    this.airportsByIata.clear();
    for (const a of this.airports) {
      if (a.ident) this.airportsByIcao.set(a.ident.toUpperCase(), a);
      if (a.iata) this.airportsByIata.set(a.iata.toUpperCase(), a);
    }
  }

  getAirport(code) {
    if (!code) return null;
    const up = code.trim().toUpperCase();
    return this.airportsByIcao.get(up) || this.airportsByIata.get(up) || null;
  }

  getRunways(icao) {
    if (!icao) return [];
    return this.runwaysByIcao.get(icao.toUpperCase()) || [];
  }

  getAirlineByCallsign(callsign) {
    if (!callsign || callsign.length < 3) return null;
    const prefix = callsign.trim().toUpperCase().slice(0, 3);
    if (!/^[A-Z]{3}$/.test(prefix)) return null;
    return this.airlinesByIcao.get(prefix) || null;
  }

  getTypeInfo(icaoType) {
    if (!icaoType) return null;
    return AIRCRAFT_TYPES[icaoType.trim().toUpperCase()] || null;
  }

  getAirportsInBbox(lamin, lomin, lamax, lomax, zoom = 6) {
    const out = [];
    for (const a of this.airports) {
      if (a.lat < lamin || a.lat > lamax || a.lon < lomin || a.lon > lomax) continue;
      if (zoom < 5 && a.type !== 'large_airport') continue;
      if (zoom < 7.5 && a.type === 'small_airport') continue;
      out.push(a);
      if (out.length >= 450) break;
    }
    return out;
  }

  getNavaidsInBbox(lamin, lomin, lamax, lomax) {
    const out = [];
    for (const n of this.navaids) {
      if (n.lat < lamin || n.lat > lamax || n.lon < lomin || n.lon > lomax) continue;
      out.push(n);
      if (out.length >= 350) break;
    }
    return out;
  }

  searchAirports(query, limit = 12) {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    const exact = [];
    const partial = [];
    for (const a of this.airports) {
      if (a.iata === q || a.ident === q) {
        exact.push(a);
      } else if (
        a.ident.includes(q) ||
        a.iata.includes(q) ||
        a.name.toUpperCase().includes(q) ||
        a.municipality.toUpperCase().includes(q)
      ) {
        partial.push(a);
      }
    }
    partial.sort((x, y) => {
      const score = (a) => (a.type === 'large_airport' ? 0 : a.type === 'medium_airport' ? 1 : 2);
      return score(x) - score(y);
    });
    return [...exact, ...partial].slice(0, limit);
  }
}

export function inferCategory(t, emitterCat, isMil) {
  if (t && AIRCRAFT_TYPES[t]) {
    return AIRCRAFT_TYPES[t].cat;
  }
  if (isMil) return 'mil_heavy';
  if (emitterCat) {
    const c = emitterCat.toUpperCase();
    if (c === 'A5') return 'heavy';
    if (c === 'A4') return 'widebody';
    if (c === 'A3') return 'narrowbody';
    if (c === 'A2') return 'bizjet';
    if (c === 'A1') return 'light';
    if (c === 'A7') return 'heli';
    if (c === 'B1' || c === 'B2' || c === 'B6') return 'drone';
  }
  return 'narrowbody';
}

export function cleanCallsign(raw) {
  const s = (raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!s || /^0+$/.test(s)) return '';
  return s;
}

export function normalizePlane(dataStore, a, flags = {}) {
  if (typeof a.lat !== 'number' || typeof a.lon !== 'number') return null;
  const hex = (a.hex || '').trim().toLowerCase().replace(/^~/, '');
  if (!hex) return null;
  const callsign = cleanCallsign(a.flight);
  const typeCode = (a.t || '').trim().toUpperCase();
  const isGround = a.alt_baro === 'ground';
  const altBaro = typeof a.alt_baro === 'number' ? Math.round(a.alt_baro) : (isGround ? 0 : null);
  const altGeom = typeof a.alt_geom === 'number' ? Math.round(a.alt_geom) : null;
  const squawk = a.squawk ? String(a.squawk).padStart(4, '0') : '';
  const isEmergency = ['7700', '7600', '7500'].includes(squawk) || (a.emergency && a.emergency !== 'none');
  const isMilitary = Boolean(flags.isMilitary || (a.dbFlags && (a.dbFlags & 1)));
  const isLadd = Boolean(flags.isLadd || (a.dbFlags && (a.dbFlags & 4)));
  const isPia = Boolean(flags.isPia || (a.dbFlags && (a.dbFlags & 8)));
  const airline = dataStore.getAirlineByCallsign(callsign);
  const typeInfo = dataStore.getTypeInfo(typeCode);

  return {
    hex,
    callsign,
    reg: (a.r || '').trim().toUpperCase(),
    typeCode,
    model: typeInfo?.model || a.desc || '',
    airlineName: airline?.name || '',
    airlineIcao: airline?.icao || '',
    lat: a.lat,
    lon: a.lon,
    altBaro,
    altGeom,
    onGround: isGround,
    gs: typeof a.gs === 'number' ? Math.round(a.gs) : null,
    ias: typeof a.ias === 'number' ? Math.round(a.ias) : null,
    tas: typeof a.tas === 'number' ? Math.round(a.tas) : null,
    mach: typeof a.mach === 'number' ? Number(a.mach.toFixed(3)) : null,
    track: typeof a.track === 'number' ? Math.round(a.track * 10) / 10 : (typeof a.true_heading === 'number' ? a.true_heading : 0),
    magHeading: typeof a.mag_heading === 'number' ? Math.round(a.mag_heading * 10) / 10 : null,
    trueHeading: typeof a.true_heading === 'number' ? Math.round(a.true_heading * 10) / 10 : null,
    roll: typeof a.roll === 'number' ? Math.round(a.roll * 10) / 10 : null,
    vRate: typeof a.baro_rate === 'number' ? a.baro_rate : (typeof a.geom_rate === 'number' ? a.geom_rate : 0),
    windDir: typeof a.wd === 'number' ? Math.round(a.wd) : null,
    windSpeed: typeof a.ws === 'number' ? Math.round(a.ws) : null,
    mcpAlt: typeof a.nav_altitude_mcp === 'number' ? a.nav_altitude_mcp : null,
    navHeading: typeof a.nav_heading === 'number' ? Math.round(a.nav_heading) : null,
    qnh: typeof a.nav_qnh === 'number' ? Math.round(a.nav_qnh * 10) / 10 : null,
    navModes: Array.isArray(a.nav_modes) ? a.nav_modes : [],
    squawk,
    emergency: isEmergency ? (squawk || a.emergency || 'emergency') : '',
    category: inferCategory(typeCode, a.category, isMilitary),
    emitterCat: a.category || '',
    wake: typeInfo?.wake || '',
    rssi: typeof a.rssi === 'number' ? a.rssi : null,
    source: a.type || 'adsb',
    seenPos: typeof a.seen_pos === 'number' ? a.seen_pos : 0,
    isMilitary,
    isLadd,
    isPia,
    isEmergency: Boolean(isEmergency),
    originCountry: a.ownOp || '',
    hasModeS: true,
    ts: Date.now(),
  };
}

export function nearbyTraffic(airport,all,radiusNm=85) {
    const toRad = (d) => (d * Math.PI) / 180;
    const distNm = (lat1, lon1, lat2, lon2) => {
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return 3440.065 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    const bearingTo = (lat1, lon1, lat2, lon2) => {
      const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
      const x =
        Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
        Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
      return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    };

    const arrivals = [];
    const departures = [];

    for (const p of all.values()) {
      // Skip airport surface vehicles / beacons (category C1/C2/C3)
      if (p.emitterCat && p.emitterCat.toUpperCase().startsWith('C')) continue;
      const d = distNm(airport.lat, airport.lon, p.lat, p.lon);
      if ((p.onGround && d >= 6) || d > radiusNm) continue;
      if (p.altBaro !== null && p.altBaro > 26000 && d > 35) continue;

      const brgToAp = bearingTo(p.lat, p.lon, airport.lat, airport.lon);
      const trackDiff = Math.abs((((p.track || 0) - brgToAp + 540) % 360) - 180);
      const etaMin = p.gs && p.gs > 40 ? Math.max(1, Math.round((d / p.gs) * 60)) : null;
      const item = {
        hex: p.hex,
        callsign: p.callsign || p.reg || p.hex.toUpperCase(),
        reg: p.reg,
        typeCode: p.typeCode,
        airlineName: p.airlineName,
        altBaro: p.altBaro,
        gs: p.gs,
        vRate: p.vRate,
        onGround: p.onGround,
        distNm: Math.round(d * 10) / 10,
        etaMin,
        lat: p.lat,
        lon: p.lon,
      };

      if (p.onGround && d < 6) {
        departures.push({ ...item, status: 'ON GROUND / TAXI' });
      } else if (trackDiff < 62 && (p.vRate <= 200 || d < 22)) {
        arrivals.push({ ...item, status: d < 12 ? 'FINAL APPROACH' : 'APPROACHING' });
      } else if (trackDiff > 110 && (p.vRate >= -200 || d < 25)) {
        departures.push({ ...item, status: p.vRate > 350 ? 'CLIMBING' : 'DEPARTED' });
      }
    }

    arrivals.sort((a, b) => a.distNm - b.distNm);
    departures.sort((a, b) => a.distNm - b.distNm);
    return {
      arrivals: arrivals.slice(0, 25),
      departures: departures.slice(0, 25),
    };
  }