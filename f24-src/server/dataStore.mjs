import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const CACHE_FILE = path.join(DATA_DIR, 'aviation-db.json');
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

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

// Starter fallback major hubs while full OurAirports dataset downloads on first boot
const STARTER_AIRPORTS = [
  { ident: 'EGLL', iata: 'LHR', name: 'London Heathrow Airport', type: 'large_airport', lat: 51.4706, lon: -0.461941, elev: 83, country: 'GB', municipality: 'London', continent: 'EU' },
  { ident: 'KJFK', iata: 'JFK', name: 'John F Kennedy International Airport', type: 'large_airport', lat: 40.6398, lon: -73.7789, elev: 13, country: 'US', municipality: 'New York', continent: 'NA' },
  { ident: 'OMDB', iata: 'DXB', name: 'Dubai International Airport', type: 'large_airport', lat: 25.2528, lon: 55.3644, elev: 62, country: 'AE', municipality: 'Dubai', continent: 'AS' },
  { ident: 'RJTT', iata: 'HND', name: 'Tokyo Haneda International Airport', type: 'large_airport', lat: 35.5523, lon: 139.7797, elev: 35, country: 'JP', municipality: 'Tokyo', continent: 'AS' },
  { ident: 'KLAX', iata: 'LAX', name: 'Los Angeles International Airport', type: 'large_airport', lat: 33.9425, lon: -118.4081, elev: 125, country: 'US', municipality: 'Los Angeles', continent: 'NA' },
  { ident: 'LFPG', iata: 'CDG', name: 'Paris Charles de Gaulle Airport', type: 'large_airport', lat: 49.0128, lon: 2.55, elev: 392, country: 'FR', municipality: 'Paris', continent: 'EU' },
  { ident: 'EDDF', iata: 'FRA', name: 'Frankfurt am Main Airport', type: 'large_airport', lat: 50.0333, lon: 8.5706, elev: 364, country: 'DE', municipality: 'Frankfurt', continent: 'EU' },
  { ident: 'WSSS', iata: 'SIN', name: 'Singapore Changi Airport', type: 'large_airport', lat: 1.3502, lon: 103.994, elev: 22, country: 'SG', municipality: 'Singapore', continent: 'AS' },
  { ident: 'VNKT', iata: 'KTM', name: 'Tribhuvan International Airport', type: 'large_airport', lat: 27.6966, lon: 85.3591, elev: 4390, country: 'NP', municipality: 'Kathmandu', continent: 'AS' },
  { ident: 'YSSY', iata: 'SYD', name: 'Sydney Kingsford Smith Airport', type: 'large_airport', lat: -33.9461, lon: 151.1772, elev: 21, country: 'AU', municipality: 'Sydney', continent: 'OC' },
];

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

class AviationDataStore {
  constructor() {
    this.airports = [...STARTER_AIRPORTS];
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

  async init() {
    if (this.loading) return;
    this.loading = true;
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      if (fs.existsSync(CACHE_FILE)) {
        const stat = fs.statSync(CACHE_FILE);
        if (Date.now() - stat.mtimeMs < MAX_AGE_MS) {
          const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
          this.airports = parsed.airports || STARTER_AIRPORTS;
          this.navaids = parsed.navaids || [];
          this.runwaysByIcao = new Map(Object.entries(parsed.runways || {}));
          this.airlinesByIcao = new Map(Object.entries(parsed.airlines || {}));
          this.rebuildIndexes();
          this.ready = true;
          console.log(`[DataStore] Loaded cached aviation DB: ${this.airports.length} airports, ${this.runwaysByIcao.size} runway sets, ${this.navaids.length} navaids, ${this.airlinesByIcao.size} airlines`);
          return;
        }
      }
      await this.downloadAndBuild();
    } catch (err) {
      console.error('[DataStore] Init failed, using starter dataset:', err.message);
    } finally {
      this.loading = false;
    }
  }

  async downloadAndBuild() {
    console.log('[DataStore] Fetching live open-source OurAirports & OpenFlights datasets...');
    const ua = { 'User-Agent': 'AetherRadar/1.0' };
    const [apRes, rwyRes, navRes, alRes] = await Promise.all([
      fetch('https://davidmegginson.github.io/ourairports-data/airports.csv', { headers: ua }),
      fetch('https://davidmegginson.github.io/ourairports-data/runways.csv', { headers: ua }),
      fetch('https://davidmegginson.github.io/ourairports-data/navaids.csv', { headers: ua }),
      fetch('https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat', { headers: ua }),
    ]);

    const airports = [];
    const keptIdents = new Set();
    if (apRes.ok) {
      const text = await apRes.text();
      const lines = text.split(/\r?\n/);
      const header = parseCsvLine(lines[0]);
      const idx = Object.fromEntries(header.map((h, i) => [h, i]));
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const c = parseCsvLine(lines[i]);
        const type = c[idx.type];
        const iata = (c[idx.iata_code] || '').trim();
        const ident = (c[idx.ident] || '').trim().toUpperCase();
        const sched = c[idx.scheduled_service] === 'yes';
        if (type === 'large_airport' || type === 'medium_airport' || (type === 'small_airport' && iata && sched)) {
          const lat = parseFloat(c[idx.latitude_deg]);
          const lon = parseFloat(c[idx.longitude_deg]);
          if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
          airports.push({
            ident,
            iata: iata || '',
            name: c[idx.name] || ident,
            type,
            lat: Math.round(lat * 10000) / 10000,
            lon: Math.round(lon * 10000) / 10000,
            elev: parseInt(c[idx.elevation_ft], 10) || 0,
            country: c[idx.iso_country] || '',
            municipality: c[idx.municipality] || '',
            continent: c[idx.continent] || '',
          });
          keptIdents.add(ident);
        }
      }
    }

    const runwaysObj = {};
    if (rwyRes.ok) {
      const text = await rwyRes.text();
      const lines = text.split(/\r?\n/);
      const header = parseCsvLine(lines[0]);
      const idx = Object.fromEntries(header.map((h, i) => [h, i]));
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const c = parseCsvLine(lines[i]);
        const apIdent = (c[idx.airport_ident] || '').trim().toUpperCase();
        if (!keptIdents.has(apIdent)) continue;
        if (c[idx.closed] === '1') continue;
        const leIdent = (c[idx.le_ident] || '').trim();
        const heIdent = (c[idx.he_ident] || '').trim();
        const leHdg = parseFloat(c[idx.le_heading_degT]);
        const heHdg = parseFloat(c[idx.he_heading_degT]);
        // Fallback heading from runway number if missing
        const inferHdg = (id) => {
          const m = id.match(/^(\d{1,2})/);
          return m ? (parseInt(m[1], 10) * 10) % 360 : null;
        };
        const rwy = {
          leIdent,
          heIdent,
          leHdg: Number.isFinite(leHdg) ? Math.round(leHdg) : inferHdg(leIdent),
          heHdg: Number.isFinite(heHdg) ? Math.round(heHdg) : inferHdg(heIdent),
          lengthFt: parseInt(c[idx.length_ft], 10) || 0,
          widthFt: parseInt(c[idx.width_ft], 10) || 0,
          surface: (c[idx.surface] || 'UNK').slice(0, 12),
          lighted: c[idx.lighted] === '1',
        };
        if (!runwaysObj[apIdent]) runwaysObj[apIdent] = [];
        runwaysObj[apIdent].push(rwy);
      }
    }

    const navaids = [];
    if (navRes.ok) {
      const text = await navRes.text();
      const lines = text.split(/\r?\n/);
      const header = parseCsvLine(lines[0]);
      const idx = Object.fromEntries(header.map((h, i) => [h, i]));
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const c = parseCsvLine(lines[i]);
        const type = c[idx.type];
        if (!['VOR', 'VORTAC', 'VOR-DME', 'NDB', 'TACAN'].includes(type)) continue;
        const lat = parseFloat(c[idx.latitude_deg]);
        const lon = parseFloat(c[idx.longitude_deg]);
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
        navaids.push({
          ident: c[idx.ident],
          name: c[idx.name],
          type,
          freq: parseInt(c[idx.frequency_khz], 10) || 0,
          lat: Math.round(lat * 10000) / 10000,
          lon: Math.round(lon * 10000) / 10000,
          country: c[idx.iso_country] || '',
        });
      }
    }

    const airlinesObj = {};
    if (alRes.ok) {
      const text = await alRes.text();
      const lines = text.split(/\r?\n/);
      for (const line of lines) {
        if (!line) continue;
        const c = parseCsvLine(line);
        const name = c[1];
        const iata = c[3] && c[3] !== '\\N' && c[3] !== '-' ? c[3] : '';
        const icao = c[4] && c[4] !== '\\N' && c[4].length === 3 ? c[4].toUpperCase() : '';
        const callsign = c[5] && c[5] !== '\\N' ? c[5] : '';
        const country = c[6] && c[6] !== '\\N' ? c[6] : '';
        const active = c[7] === 'Y';
        if (icao && (active || !airlinesObj[icao])) {
          airlinesObj[icao] = { name, iata, icao, callsign, country };
        }
      }
    }

    if (airports.length > 100) {
      this.airports = airports;
      this.navaids = navaids;
      this.runwaysByIcao = new Map(Object.entries(runwaysObj));
      this.airlinesByIcao = new Map(Object.entries(airlinesObj));
      this.rebuildIndexes();
      this.ready = true;
      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({ airports, runways: runwaysObj, navaids, airlines: airlinesObj }),
        'utf8'
      );
      console.log(`[DataStore] Built & cached aviation DB: ${airports.length} airports, ${Object.keys(runwaysObj).length} runway sets, ${navaids.length} navaids, ${Object.keys(airlinesObj).length} airlines`);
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

export const dataStore = new AviationDataStore();
