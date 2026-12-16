/* ═══════════════════════════════════════════════════════
   SPECVERSE — Phone Comparison App
   ═══════════════════════════════════════════════════════ */

// ─── Configuration ───
const API_BASE = 'http://localhost:5000/api';
const MAX_COMPARE = 10;
const DEBOUNCE_MS = 300;
const RECENT_SEARCHES_KEY = 'specverse_recent_searches';
const MAX_RECENT = 10;
const TOAST_DURATION = 4000;
const RETRY_COUNT = 3;
const RETRY_DELAY = 800;

// ─── State Management ───
const state = {
  selectedPhones: [],    // Array of { id, name, brand, image }
  phoneSpecs: {},        // Map of id → full specs object
  searchResults: [],     // Current search results
  cachedResults: {},     // Query → results cache
  isLoading: false,
  comparisonVisible: false,
  suggestionIndex: -1,   // Keyboard navigation index
  modalPhoneId: null,
};

// ─── DOM References ───
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const dom = {
  searchInput:      $('#search-input'),
  searchSuggestions: $('#search-suggestions'),
  searchClearBtn:   $('#search-clear-btn'),
  searchContainer:  $('#search-container'),
  recentSearches:   $('#recent-searches'),
  recentTags:       $('#recent-tags'),
  selectedSection:  $('#selected-bar-section'),
  selectedBar:      $('#selected-phones-bar'),
  selectedCount:    $('#selected-count'),
  compareBtn:       $('#compare-btn'),
  compareHint:      $('#compare-hint'),
  clearAllBtn:      $('#clear-all-btn'),
  compareSection:   $('#compare-section'),
  comparisonContainer: $('#comparison-container'),
  diffToggle:       $('#diff-toggle'),
  modalOverlay:     $('#modal-overlay'),
  phoneModal:       $('#phone-modal'),
  modalPhoneName:   $('#modal-phone-name'),
  modalBody:        $('#modal-body'),
  modalCloseBtn:    $('#modal-close-btn'),
  modalCompareBtn:  $('#modal-compare-btn'),
  loadingSpinner:   $('#loading-spinner'),
  toastContainer:   $('#toast-container'),
  navToggle:        $('#nav-toggle'),
  navLinks:         $('#nav-links'),
};

// ═══════════════════════════════════════════════════════
// DEMO DATA (for graceful offline / no-backend usage)
// ═══════════════════════════════════════════════════════
const DEMO_PHONES = [
  {
    id: 'iphone-16-pro-max',
    name: 'iPhone 16 Pro Max',
    brand: 'Apple',
    image: '📱',
    keySpecs: { display: '6.9" OLED', camera: '48 MP', battery: '4685 mAh' },
    specs: {
      General: { Brand: 'Apple', Model: 'iPhone 16 Pro Max', Status: 'Available', Released: '2024, September' },
      Network: { Technology: 'GSM / CDMA / HSPA / EVDO / LTE / 5G', '5G Bands': '1, 2, 3, 5, 7, 8, 12, 14, 20, 25, 26, 28, 29, 30, 38, 40, 41, 48, 53, 66, 70, 71, 77, 78, 79' },
      Body: { Dimensions: '163 x 77.6 x 8.25 mm', Weight: '227 g', Build: 'Titanium frame, Ceramic Shield front, glass back', SIM: 'Nano-SIM and eSIM', 'IP Rating': 'IP68' },
      Display: { Type: 'LTPO Super Retina XDR OLED', Size: '6.9 inches', Resolution: '2868 x 1320 pixels', Protection: 'Ceramic Shield', 'Refresh Rate': '120 Hz', Brightness: '2000 nits' },
      Platform: { OS: 'iOS 18', Chipset: 'Apple A18 Pro', CPU: '6-core', GPU: '6-core GPU' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '256GB / 512GB / 1TB', RAM: '8 GB' },
      'Main Camera': { 'Sensor 1': '48 MP, f/1.78, 24mm (wide)', 'Sensor 2': '12 MP, f/2.2, 13mm (ultrawide)', 'Sensor 3': '12 MP, f/2.8, 120mm (periscope telephoto)', Features: 'Photonic Engine, Deep Fusion, Smart HDR 5', Video: '4K@24/25/30/60fps, 1080p@25/30/60/120/240fps, Dolby Vision HDR' },
      'Selfie Camera': { Sensor: '12 MP, f/1.9, 23mm (wide)', Features: 'HDR, Cinematic mode', Video: '4K@24/25/30/60fps' },
      Sound: { Loudspeaker: 'Yes, stereo', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e/7', Bluetooth: '5.3, A2DP, LE', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 3.0' },
      Features: { Sensors: 'Face ID, accelerometer, gyro, proximity, compass, barometer', 'Other Features': 'Ultra Wideband 2, Emergency SOS via satellite, Action button, Camera Control' },
      Battery: { Type: 'Li-Ion', Capacity: '4685 mAh', 'Wired Charging': '27W', 'Wireless Charging': '25W MagSafe, 15W Qi2' },
      Misc: { Colors: 'Desert Titanium, Natural Titanium, White Titanium, Black Titanium', Price: '$1199', SAR: '1.14 W/kg (head)' }
    }
  },
  {
    id: 'galaxy-s25-ultra',
    name: 'Galaxy S25 Ultra',
    brand: 'Samsung',
    image: '📱',
    keySpecs: { display: '6.9" AMOLED', camera: '200 MP', battery: '5000 mAh' },
    specs: {
      General: { Brand: 'Samsung', Model: 'Galaxy S25 Ultra', Status: 'Available', Released: '2025, January' },
      Network: { Technology: 'GSM / CDMA / HSPA / EVDO / LTE / 5G', '5G Bands': '1, 2, 3, 5, 7, 8, 12, 20, 25, 26, 28, 38, 40, 41, 48, 66, 71, 77, 78, 79' },
      Body: { Dimensions: '162.8 x 77.6 x 8.2 mm', Weight: '218 g', Build: 'Titanium frame, Gorilla Armor 2 front, glass back', SIM: 'Nano-SIM and eSIM', 'IP Rating': 'IP68' },
      Display: { Type: 'Dynamic LTPO AMOLED 2X', Size: '6.9 inches', Resolution: '3120 x 1440 pixels', Protection: 'Corning Gorilla Armor 2', 'Refresh Rate': '120 Hz', Brightness: '2600 nits' },
      Platform: { OS: 'Android 15, One UI 7', Chipset: 'Qualcomm Snapdragon 8 Elite', CPU: 'Octa-core (2x4.47 GHz + 6x3.53 GHz)', GPU: 'Adreno 830' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '256GB / 512GB / 1TB', RAM: '12 GB' },
      'Main Camera': { 'Sensor 1': '200 MP, f/1.7, 23mm (wide), OIS', 'Sensor 2': '50 MP, f/1.9, 13mm (ultrawide)', 'Sensor 3': '10 MP, f/2.4, 67mm (telephoto)', 'Sensor 4': '50 MP, f/3.4, 111mm (periscope telephoto)', Features: 'AI, HDR10+, Night mode, 100x Space Zoom', Video: '8K@30fps, 4K@30/60/120fps, 1080p@30/60/240fps' },
      'Selfie Camera': { Sensor: '12 MP, f/2.2, 26mm (wide)', Features: 'Dual video call, HDR, Night mode', Video: '4K@30/60fps' },
      Sound: { Loudspeaker: 'Yes, stereo (Dolby Atmos)', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e/7', Bluetooth: '5.4, A2DP, LE', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 3.2' },
      Features: { Sensors: 'Fingerprint (ultrasonic), accelerometer, gyro, proximity, compass, barometer', 'Other Features': 'Samsung DeX, S Pen, Samsung Pay, Galaxy AI' },
      Battery: { Type: 'Li-Ion', Capacity: '5000 mAh', 'Wired Charging': '45W', 'Wireless Charging': '15W, 4.5W reverse' },
      Misc: { Colors: 'Titanium Silverblue, Titanium Gray, Titanium Black, Titanium Whitesilver', Price: '$1299', SAR: '1.18 W/kg (head)' }
    }
  },
  {
    id: 'pixel-9-pro',
    name: 'Pixel 9 Pro',
    brand: 'Google',
    image: '📱',
    keySpecs: { display: '6.3" OLED', camera: '50 MP', battery: '4700 mAh' },
    specs: {
      General: { Brand: 'Google', Model: 'Pixel 9 Pro', Status: 'Available', Released: '2024, August' },
      Network: { Technology: 'GSM / CDMA / HSPA / EVDO / LTE / 5G', '5G Bands': '1, 2, 3, 5, 7, 8, 12, 20, 25, 28, 30, 38, 40, 41, 48, 66, 71, 77, 78' },
      Body: { Dimensions: '152.8 x 72 x 8.5 mm', Weight: '199 g', Build: 'Aluminum frame, Gorilla Glass Victus 2 front and back', SIM: 'Nano-SIM and eSIM', 'IP Rating': 'IP68' },
      Display: { Type: 'LTPO OLED', Size: '6.3 inches', Resolution: '2856 x 1280 pixels', Protection: 'Gorilla Glass Victus 2', 'Refresh Rate': '120 Hz', Brightness: '3000 nits' },
      Platform: { OS: 'Android 14', Chipset: 'Google Tensor G4', CPU: 'Octa-core', GPU: 'Immortalis-G715s MC10' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '128GB / 256GB / 512GB / 1TB', RAM: '16 GB' },
      'Main Camera': { 'Sensor 1': '50 MP, f/1.68, 25mm (wide), OIS', 'Sensor 2': '48 MP, f/1.7, 11mm (ultrawide)', 'Sensor 3': '48 MP, f/2.8, 113mm (periscope telephoto)', Features: 'Dual-LED flash, Pixel Shift, Night Sight, AI', Video: '8K@30fps, 4K@30/60fps, 1080p@30/60/120/240fps' },
      'Selfie Camera': { Sensor: '42 MP, f/2.2, 21mm (ultrawide)', Features: 'Auto-HDR, Night Sight', Video: '4K@30fps' },
      Sound: { Loudspeaker: 'Yes, stereo', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e/7', Bluetooth: '5.3, A2DP, LE, aptX HD', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 3.2' },
      Features: { Sensors: 'Fingerprint (under display), accelerometer, gyro, proximity, compass, barometer', 'Other Features': 'Google AI, Gemini Nano, 7 years of OS updates, Satellite SOS' },
      Battery: { Type: 'Li-Ion', Capacity: '4700 mAh', 'Wired Charging': '27W', 'Wireless Charging': '21W, reverse' },
      Misc: { Colors: 'Obsidian, Porcelain, Hazel, Rose Quartz', Price: '$999', SAR: '1.17 W/kg (head)' }
    }
  },
  {
    id: 'oneplus-13',
    name: 'OnePlus 13',
    brand: 'OnePlus',
    image: '📱',
    keySpecs: { display: '6.82" AMOLED', camera: '50 MP', battery: '6000 mAh' },
    specs: {
      General: { Brand: 'OnePlus', Model: 'OnePlus 13', Status: 'Available', Released: '2025, January' },
      Network: { Technology: 'GSM / HSPA / LTE / 5G', '5G Bands': '1, 2, 3, 5, 7, 8, 12, 20, 25, 28, 38, 40, 41, 48, 66, 71, 77, 78, 79' },
      Body: { Dimensions: '162.9 x 76.5 x 8.5 mm', Weight: '213 g', Build: 'Metal frame, glass front and back', SIM: 'Nano-SIM and eSIM', 'IP Rating': 'IP69' },
      Display: { Type: 'LTPO AMOLED', Size: '6.82 inches', Resolution: '3168 x 1440 pixels', Protection: 'Ceramic Guard', 'Refresh Rate': '120 Hz', Brightness: '4500 nits' },
      Platform: { OS: 'Android 15, OxygenOS 15', Chipset: 'Qualcomm Snapdragon 8 Elite', CPU: 'Octa-core (2x4.32 GHz + 6x3.53 GHz)', GPU: 'Adreno 830' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '256GB / 512GB', RAM: '12 GB' },
      'Main Camera': { 'Sensor 1': '50 MP, f/1.6, 23mm (wide), OIS', 'Sensor 2': '50 MP, f/2.0, 15mm (ultrawide)', 'Sensor 3': '50 MP, f/2.6, 73mm (telephoto), OIS', Features: 'Hasselblad Color Calibration, HDR, Night mode', Video: '8K@30fps, 4K@30/60/120fps, 1080p@30/60/240fps, Dolby Vision' },
      'Selfie Camera': { Sensor: '32 MP, f/2.4, 21mm (wide)', Features: 'HDR, Night mode', Video: '4K@30fps, 1080p@30/60fps' },
      Sound: { Loudspeaker: 'Yes, stereo (Dolby Atmos)', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e/7', Bluetooth: '5.4, A2DP, LE, aptX HD', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 3.2' },
      Features: { Sensors: 'Fingerprint (ultrasonic, under display), accelerometer, gyro, proximity, compass, barometer', 'Other Features': 'Alert Slider, Dual Stereo Speakers, AI features' },
      Battery: { Type: 'Li-Si', Capacity: '6000 mAh', 'Wired Charging': '100W', 'Wireless Charging': '50W, 10W reverse' },
      Misc: { Colors: 'Black Eclipse, Arctic Dawn, Midnight Ocean', Price: '$899', SAR: '0.96 W/kg (head)' }
    }
  },
  {
    id: 'xiaomi-15-ultra',
    name: 'Xiaomi 15 Ultra',
    brand: 'Xiaomi',
    image: '📱',
    keySpecs: { display: '6.73" AMOLED', camera: '50 MP', battery: '5810 mAh' },
    specs: {
      General: { Brand: 'Xiaomi', Model: '15 Ultra', Status: 'Available', Released: '2025, February' },
      Network: { Technology: 'GSM / HSPA / LTE / 5G', '5G Bands': '1, 3, 5, 7, 8, 20, 28, 38, 40, 41, 77, 78, 79' },
      Body: { Dimensions: '161.3 x 75.8 x 9.4 mm', Weight: '229 g', Build: 'Aluminum frame, glass front, ceramic / leather back', SIM: 'Dual Nano-SIM', 'IP Rating': 'IP68' },
      Display: { Type: 'LTPO AMOLED', Size: '6.73 inches', Resolution: '3200 x 1440 pixels', Protection: 'Crystal Shield Ultra', 'Refresh Rate': '120 Hz', Brightness: '3200 nits' },
      Platform: { OS: 'Android 15, HyperOS 2', Chipset: 'Qualcomm Snapdragon 8 Elite', CPU: 'Octa-core (2x4.32 GHz + 6x3.53 GHz)', GPU: 'Adreno 830' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '256GB / 512GB / 1TB', RAM: '16 GB' },
      'Main Camera': { 'Sensor 1': '50 MP, f/1.63, 23mm (wide), OIS', 'Sensor 2': '50 MP, f/2.0, 12mm (ultrawide)', 'Sensor 3': '200 MP, f/2.6, 100mm (periscope telephoto)', Features: 'Leica Summicron optics, 10x optical zoom, UltraHDR, AI', Video: '8K@24fps, 4K@24/30/60fps, 1080p@30/60/120/960fps, Dolby Vision' },
      'Selfie Camera': { Sensor: '32 MP, f/2.0, 22mm (wide)', Features: 'HDR, panorama', Video: '4K@30fps, 1080p@30/60fps' },
      Sound: { Loudspeaker: 'Yes, stereo (Dolby Atmos)', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e/7', Bluetooth: '5.4, A2DP, LE, aptX HD', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 3.2' },
      Features: { Sensors: 'Fingerprint (ultrasonic, under display), accelerometer, gyro, proximity, compass, barometer, IR blaster', 'Other Features': 'Leica camera system, IR blaster, AI features, Satellite messaging' },
      Battery: { Type: 'Li-Si', Capacity: '5810 mAh', 'Wired Charging': '90W', 'Wireless Charging': '50W, 10W reverse' },
      Misc: { Colors: 'White, Black, Silver', Price: '$999', SAR: '0.78 W/kg (head)' }
    }
  },
  {
    id: 'iphone-16',
    name: 'iPhone 16',
    brand: 'Apple',
    image: '📱',
    keySpecs: { display: '6.1" OLED', camera: '48 MP', battery: '3561 mAh' },
    specs: {
      General: { Brand: 'Apple', Model: 'iPhone 16', Status: 'Available', Released: '2024, September' },
      Network: { Technology: 'GSM / CDMA / HSPA / EVDO / LTE / 5G', '5G Bands': '1, 2, 3, 5, 7, 8, 12, 14, 20, 25, 26, 28, 29, 30, 38, 40, 41, 48, 53, 66, 70, 71, 77, 78, 79' },
      Body: { Dimensions: '147.6 x 71.6 x 7.8 mm', Weight: '170 g', Build: 'Aluminum frame, Ceramic Shield front, glass back', SIM: 'Nano-SIM and eSIM', 'IP Rating': 'IP68' },
      Display: { Type: 'Super Retina XDR OLED', Size: '6.1 inches', Resolution: '2556 x 1179 pixels', Protection: 'Ceramic Shield', 'Refresh Rate': '60 Hz', Brightness: '2000 nits' },
      Platform: { OS: 'iOS 18', Chipset: 'Apple A18', CPU: '6-core', GPU: '5-core GPU' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '128GB / 256GB / 512GB', RAM: '8 GB' },
      'Main Camera': { 'Sensor 1': '48 MP, f/1.6, 26mm (wide)', 'Sensor 2': '12 MP, f/2.2, 13mm (ultrawide)', Features: 'Photonic Engine, Deep Fusion, Smart HDR 5', Video: '4K@24/25/30/60fps, 1080p@25/30/60/120/240fps, Dolby Vision HDR' },
      'Selfie Camera': { Sensor: '12 MP, f/1.9, 23mm (wide)', Features: 'HDR, Cinematic mode', Video: '4K@24/25/30/60fps' },
      Sound: { Loudspeaker: 'Yes, stereo', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e', Bluetooth: '5.3, A2DP, LE', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 2.0' },
      Features: { Sensors: 'Face ID, accelerometer, gyro, proximity, compass, barometer', 'Other Features': 'Ultra Wideband 2, Emergency SOS via satellite, Action button, Camera Control' },
      Battery: { Type: 'Li-Ion', Capacity: '3561 mAh', 'Wired Charging': '20W', 'Wireless Charging': '25W MagSafe, 15W Qi2' },
      Misc: { Colors: 'Black, White, Pink, Teal, Ultramarine', Price: '$799', SAR: '1.12 W/kg (head)' }
    }
  },
  {
    id: 'galaxy-s25',
    name: 'Galaxy S25',
    brand: 'Samsung',
    image: '📱',
    keySpecs: { display: '6.2" AMOLED', camera: '50 MP', battery: '4000 mAh' },
    specs: {
      General: { Brand: 'Samsung', Model: 'Galaxy S25', Status: 'Available', Released: '2025, January' },
      Network: { Technology: 'GSM / CDMA / HSPA / EVDO / LTE / 5G', '5G Bands': '1, 2, 3, 5, 7, 8, 12, 20, 25, 26, 28, 38, 40, 41, 48, 66, 71, 77, 78, 79' },
      Body: { Dimensions: '146.9 x 70.1 x 7.2 mm', Weight: '162 g', Build: 'Armor Aluminum frame, Gorilla Glass Victus 2 front, glass back', SIM: 'Nano-SIM and eSIM', 'IP Rating': 'IP68' },
      Display: { Type: 'Dynamic AMOLED 2X', Size: '6.2 inches', Resolution: '2340 x 1080 pixels', Protection: 'Corning Gorilla Glass Victus 2', 'Refresh Rate': '120 Hz', Brightness: '2600 nits' },
      Platform: { OS: 'Android 15, One UI 7', Chipset: 'Qualcomm Snapdragon 8 Elite', CPU: 'Octa-core (2x4.47 GHz + 6x3.53 GHz)', GPU: 'Adreno 830' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '128GB / 256GB / 512GB', RAM: '12 GB' },
      'Main Camera': { 'Sensor 1': '50 MP, f/1.8, 24mm (wide), OIS', 'Sensor 2': '12 MP, f/2.2, 13mm (ultrawide)', 'Sensor 3': '10 MP, f/2.4, 67mm (telephoto), OIS', Features: 'LED flash, HDR10+, Night mode, AI', Video: '8K@30fps, 4K@30/60fps, 1080p@30/60/240fps' },
      'Selfie Camera': { Sensor: '12 MP, f/2.2, 26mm (wide)', Features: 'HDR, Night mode', Video: '4K@30/60fps' },
      Sound: { Loudspeaker: 'Yes, stereo (Dolby Atmos)', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e/7', Bluetooth: '5.4, A2DP, LE', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 3.2' },
      Features: { Sensors: 'Fingerprint (ultrasonic, under display), accelerometer, gyro, proximity, compass, barometer', 'Other Features': 'Samsung DeX, Samsung Pay, Galaxy AI' },
      Battery: { Type: 'Li-Ion', Capacity: '4000 mAh', 'Wired Charging': '25W', 'Wireless Charging': '15W, 4.5W reverse' },
      Misc: { Colors: 'Icy Blue, Navy, Mint, Silver Shadow', Price: '$799', SAR: '0.98 W/kg (head)' }
    }
  },
  {
    id: 'nothing-phone-3',
    name: 'Nothing Phone (3)',
    brand: 'Nothing',
    image: '📱',
    keySpecs: { display: '6.75" AMOLED', camera: '50 MP', battery: '5500 mAh' },
    specs: {
      General: { Brand: 'Nothing', Model: 'Phone (3)', Status: 'Available', Released: '2025, March' },
      Network: { Technology: 'GSM / HSPA / LTE / 5G', '5G Bands': '1, 2, 3, 5, 7, 8, 12, 20, 25, 28, 38, 40, 41, 66, 71, 77, 78' },
      Body: { Dimensions: '162 x 76.2 x 8.2 mm', Weight: '198 g', Build: 'Aluminum frame, glass front and back', SIM: 'Dual Nano-SIM', 'IP Rating': 'IP65' },
      Display: { Type: 'LTPO AMOLED', Size: '6.75 inches', Resolution: '2760 x 1264 pixels', Protection: 'Gorilla Glass Victus 2', 'Refresh Rate': '120 Hz', Brightness: '1800 nits' },
      Platform: { OS: 'Android 15, Nothing OS 3.1', Chipset: 'Qualcomm Snapdragon 8s Gen 4', CPU: 'Octa-core', GPU: 'Adreno 740' },
      Memory: { 'Card Slot': 'No', 'Internal Storage': '128GB / 256GB / 512GB', RAM: '8 GB' },
      'Main Camera': { 'Sensor 1': '50 MP, f/1.88, 24mm (wide), OIS', 'Sensor 2': '50 MP, f/2.2, 14mm (ultrawide)', 'Sensor 3': '50 MP, f/2.5, 65mm (telephoto)', Features: 'TrueLens Engine, HDR, Night mode', Video: '4K@30/60fps, 1080p@30/60/120fps' },
      'Selfie Camera': { Sensor: '32 MP, f/2.45, 22mm (wide)', Features: 'HDR, AI beautify', Video: '4K@30fps, 1080p@30/60fps' },
      Sound: { Loudspeaker: 'Yes, stereo', '3.5mm Jack': 'No' },
      Comms: { WLAN: 'Wi-Fi 802.11 a/b/g/n/ac/6e', Bluetooth: '5.3, A2DP, LE, aptX HD', GPS: 'Yes, dual-band A-GPS', NFC: 'Yes', USB: 'USB Type-C 2.0' },
      Features: { Sensors: 'Fingerprint (under display), accelerometer, gyro, proximity, compass', 'Other Features': 'Glyph Interface 2.0, Nothing AI, Essential Mode' },
      Battery: { Type: 'Li-Si', Capacity: '5500 mAh', 'Wired Charging': '65W', 'Wireless Charging': '15W, 5W reverse' },
      Misc: { Colors: 'White, Dark Grey', Price: '$599', SAR: '0.88 W/kg (head)' }
    }
  }
];

// ═══════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════

function debounce(fn, ms) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

function formatSpecValue(category, key, value) {
  if (value === null || value === undefined) return '—';
  return String(value);
}

function isNumericSpec(key) {
  const numericKeys = [
    'capacity', 'ram', 'weight', 'refresh rate', 'brightness',
    'wired charging', 'wireless charging', 'size', 'sar'
  ];
  return numericKeys.some(k => key.toLowerCase().includes(k));
}

function extractNumeric(value) {
  if (typeof value !== 'string') return NaN;
  const match = value.match(/([\d,.]+)/);
  if (!match) return NaN;
  return parseFloat(match[1].replace(',', ''));
}

function showToast(message, type = 'info') {
  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ',
  };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
  `;
  dom.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove());
  }, TOAST_DURATION);
}

function showLoading() {
  state.isLoading = true;
  dom.loadingSpinner.hidden = false;
}

function hideLoading() {
  state.isLoading = false;
  dom.loadingSpinner.hidden = true;
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderPhoneImage(imageVal, className = '') {
  if (!imageVal) return '📱';
  if (typeof imageVal === 'string' && (imageVal.startsWith('http') || imageVal.startsWith('/') || imageVal.startsWith('data:'))) {
    return `<img src="${imageVal}" alt="Phone Image" class="${className}" onerror="this.outerHTML='📱'">`;
  }
  return escapeHTML(imageVal);
}

// ═══════════════════════════════════════════════════════
// API CLIENT
// ═══════════════════════════════════════════════════════

async function apiRequest(endpoint, options = {}, retries = RETRY_COUNT) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        headers: { 'Content-Type': 'application/json', ...options.headers },
        ...options,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (err) {
      if (attempt === retries) {
        console.warn(`API request failed: ${endpoint}`, err.message);
        return null; // graceful fallback
      }
      await new Promise(r => setTimeout(r, RETRY_DELAY * (attempt + 1)));
    }
  }
}

// ═══════════════════════════════════════════════════════
// RECENT SEARCHES (localStorage)
// ═══════════════════════════════════════════════════════

function getRecentSearches() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY)) || [];
  } catch { return []; }
}

function addRecentSearch(query) {
  if (!query || query.trim().length < 2) return;
  let recent = getRecentSearches();
  recent = recent.filter(q => q.toLowerCase() !== query.toLowerCase());
  recent.unshift(query.trim());
  if (recent.length > MAX_RECENT) recent = recent.slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recent));
  renderRecentSearches();
}

function renderRecentSearches() {
  const recent = getRecentSearches();
  if (recent.length === 0) {
    dom.recentSearches.hidden = true;
    return;
  }
  dom.recentSearches.hidden = false;
  dom.recentTags.innerHTML = recent.map(q =>
    `<button class="recent-tag" data-query="${escapeHTML(q)}">${escapeHTML(q)}</button>`
  ).join('');
}

// ═══════════════════════════════════════════════════════
// SEARCH SYSTEM
// ═══════════════════════════════════════════════════════

function fuzzyMatch(query, text) {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (t.includes(q)) return true;
  // simple fuzzy: check if all query chars appear in order
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

async function searchPhones(query) {
  if (!query || query.trim().length < 1) {
    hideSuggestions();
    return;
  }

  // Try API first
  const data = await apiRequest(`/search?q=${encodeURIComponent(query)}`);

  let results;
  if (data && Array.isArray(data)) {
    results = data;
    // Cache results
    state.cachedResults[query.toLowerCase()] = results;
  } else {
    // Fallback: search demo data + cached data
    results = searchDemoData(query);
  }

  state.searchResults = results;
  state.suggestionIndex = -1;
  renderSuggestions(results, query);
}

function searchDemoData(query) {
  const q = query.toLowerCase().trim();
  return DEMO_PHONES.filter(phone =>
    fuzzyMatch(q, phone.name) ||
    fuzzyMatch(q, phone.brand) ||
    fuzzyMatch(q, `${phone.brand} ${phone.name}`)
  ).map(phone => ({
    id: phone.id,
    name: phone.name,
    brand: phone.brand,
    image: phone.image,
    keySpecs: phone.keySpecs,
  }));
}

function renderSuggestions(results, query) {
  if (results.length === 0) {
    dom.searchSuggestions.innerHTML = `
      <li class="suggestion-empty">
        <span style="font-size:1.5rem;display:block;margin-bottom:8px;">🔍</span>
        No phones found for "<strong>${escapeHTML(query)}</strong>"
      </li>
    `;
    dom.searchSuggestions.hidden = false;
    dom.searchInput.setAttribute('aria-expanded', 'true');
    return;
  }

  // Filter out already selected phones
  const selectedIds = new Set(state.selectedPhones.map(p => p.id));

  dom.searchSuggestions.innerHTML = results.map((phone, i) => {
    const isSelected = selectedIds.has(phone.id);
    const specs = phone.keySpecs || {};
    return `
      <li class="suggestion-item${isSelected ? ' already-selected' : ''}"
          role="option"
          data-index="${i}"
          data-phone-id="${phone.id}"
          ${isSelected ? 'style="opacity:0.45;pointer-events:none;"' : ''}>
        <div class="suggestion-thumb">${renderPhoneImage(phone.image, 'suggestion-img')}</div>
        <div class="suggestion-info">
          <div class="suggestion-name">${escapeHTML(phone.name)}</div>
          <div class="suggestion-brand">${escapeHTML(phone.brand)}${isSelected ? ' — Already added' : ''}</div>
          ${Object.keys(specs).length ? `
          <div class="suggestion-specs">
            ${specs.display ? `<span class="suggestion-spec-tag">📺 ${escapeHTML(specs.display)}</span>` : ''}
            ${specs.camera ? `<span class="suggestion-spec-tag">📷 ${escapeHTML(specs.camera)}</span>` : ''}
            ${specs.battery ? `<span class="suggestion-spec-tag">🔋 ${escapeHTML(specs.battery)}</span>` : ''}
          </div>` : ''}
        </div>
        <svg class="suggestion-add-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      </li>
    `;
  }).join('');

  dom.searchSuggestions.hidden = false;
  dom.searchInput.setAttribute('aria-expanded', 'true');
}

function hideSuggestions() {
  dom.searchSuggestions.hidden = true;
  dom.searchInput.setAttribute('aria-expanded', 'false');
  state.suggestionIndex = -1;
  updateSuggestionHighlight();
}

function updateSuggestionHighlight() {
  const items = dom.searchSuggestions.querySelectorAll('.suggestion-item:not(.already-selected)');
  items.forEach((item, i) => {
    item.classList.toggle('active', i === state.suggestionIndex);
    if (i === state.suggestionIndex) {
      item.scrollIntoView({ block: 'nearest' });
    }
  });
}

const debouncedSearch = debounce((query) => searchPhones(query), DEBOUNCE_MS);

// ═══════════════════════════════════════════════════════
// SELECTED PHONES MANAGER
// ═══════════════════════════════════════════════════════

async function addPhone(phoneData) {
  if (state.selectedPhones.length >= MAX_COMPARE) {
    showToast(`Maximum ${MAX_COMPARE} phones allowed for comparison`, 'warning');
    return;
  }

  if (state.selectedPhones.find(p => p.id === phoneData.id)) {
    showToast(`${phoneData.name} is already selected`, 'info');
    return;
  }

  // Add to selected list immediately
  const phone = {
    id: phoneData.id,
    name: phoneData.name,
    brand: phoneData.brand,
    image: phoneData.image || '📱',
  };
  state.selectedPhones.push(phone);

  // Fetch full specs
  let specs = null;
  const apiData = await apiRequest(`/phone/${phoneData.id}`);
  if (apiData && apiData.specs) {
    specs = apiData.specs;
  } else {
    // Fallback to demo data
    const demoPhone = DEMO_PHONES.find(p => p.id === phoneData.id);
    if (demoPhone) {
      specs = demoPhone.specs;
    }
  }

  if (specs) {
    state.phoneSpecs[phoneData.id] = specs;
  }

  // Update search recent
  addRecentSearch(phoneData.name);

  // Update UI
  renderSelectedBar();
  hideSuggestions();
  dom.searchInput.value = '';
  dom.searchClearBtn.hidden = true;
  dom.searchInput.focus();

  showToast(`${phoneData.name} added to comparison`, 'success');
}

function removePhone(phoneId) {
  const chip = dom.selectedBar.querySelector(`[data-phone-id="${phoneId}"]`);
  if (chip) {
    chip.classList.add('removing');
    chip.addEventListener('animationend', () => {
      state.selectedPhones = state.selectedPhones.filter(p => p.id !== phoneId);
      delete state.phoneSpecs[phoneId];
      renderSelectedBar();

      // Rebuild table if comparison is visible
      if (state.comparisonVisible && state.selectedPhones.length >= 2) {
        buildComparisonTable();
      } else if (state.selectedPhones.length < 2) {
        dom.compareSection.hidden = true;
        state.comparisonVisible = false;
      }
    });
  } else {
    state.selectedPhones = state.selectedPhones.filter(p => p.id !== phoneId);
    delete state.phoneSpecs[phoneId];
    renderSelectedBar();
  }
}

function clearAllPhones() {
  state.selectedPhones = [];
  state.phoneSpecs = {};
  renderSelectedBar();
  dom.compareSection.hidden = true;
  state.comparisonVisible = false;
  showToast('All phones cleared', 'info');
}

function renderSelectedBar() {
  const count = state.selectedPhones.length;

  if (count === 0) {
    dom.selectedSection.hidden = true;
    return;
  }

  dom.selectedSection.hidden = false;
  dom.selectedCount.textContent = count;

  dom.selectedBar.innerHTML = state.selectedPhones.map((phone, i) => `
    <div class="phone-chip" data-phone-id="${phone.id}" role="listitem" style="animation-delay: ${i * 0.05}s">
      <div class="phone-chip-icon">${renderPhoneImage(phone.image, 'phone-chip-img')}</div>
      <span class="phone-chip-name">${escapeHTML(phone.name)}</span>
      <button class="phone-chip-remove" aria-label="Remove ${escapeHTML(phone.name)}" data-remove-id="${phone.id}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
  `).join('');

  // Update button and hint
  if (count >= 2) {
    dom.compareBtn.disabled = false;
    dom.compareHint.textContent = `${count} phone${count > 1 ? 's' : ''} ready to compare`;
  } else {
    dom.compareBtn.disabled = true;
    dom.compareHint.textContent = 'Select at least 2 phones to compare';
  }
}

// ═══════════════════════════════════════════════════════
// COMPARISON TABLE BUILDER
// ═══════════════════════════════════════════════════════

const SPEC_CATEGORIES = [
  { key: 'General',       icon: 'ℹ️',  fields: ['Brand', 'Model', 'Status', 'Released'] },
  { key: 'SpecVerse AI Insights (AIG)', icon: '🧠', fields: ['Manufacturer Spotlight (AIG)', 'Expert Critic Review Consensus (AIG)', 'Real-World Gaming Performance (AIG)', 'Camera DXOMark Estimation (AIG)', 'Value for Money Rating (AIG)', 'AIG Conflict Resolution Note (AIG)'] },
  { key: 'Network',       icon: '📡', fields: ['Technology', '5G Bands'] },
  { key: 'Body',          icon: '📐', fields: ['Dimensions', 'Weight', 'Build', 'SIM', 'IP Rating'] },
  { key: 'Display',       icon: '📺', fields: ['Type', 'Size', 'Resolution', 'Protection', 'Refresh Rate', 'Brightness'] },
  { key: 'Platform',      icon: '⚙️',  fields: ['OS', 'Chipset', 'CPU', 'GPU'] },
  { key: 'Memory',        icon: '💾', fields: ['Card Slot', 'Internal Storage', 'RAM'] },
  { key: 'Main Camera',   icon: '📷', fields: ['Sensor 1', 'Sensor 2', 'Sensor 3', 'Sensor 4', 'Features', 'Video'] },
  { key: 'Selfie Camera', icon: '🤳', fields: ['Sensor', 'Features', 'Video'] },
  { key: 'Sound',         icon: '🔊', fields: ['Loudspeaker', '3.5mm Jack'] },
  { key: 'Comms',         icon: '📶', fields: ['WLAN', 'Bluetooth', 'GPS', 'NFC', 'USB'] },
  { key: 'Features',      icon: '✨', fields: ['Sensors', 'Other Features'] },
  { key: 'Battery',       icon: '🔋', fields: ['Type', 'Capacity', 'Wired Charging', 'Wireless Charging'] },
  { key: 'Misc',          icon: '🏷️',  fields: ['Colors', 'Price', 'SAR'] },
];

// Specs where higher = better
const HIGHER_IS_BETTER = ['capacity', 'ram', 'refresh rate', 'brightness', 'wired charging', 'wireless charging', 'size'];
// Specs where lower = better
const LOWER_IS_BETTER = ['weight', 'sar'];

function buildComparisonTable() {
  const phones = state.selectedPhones;
  if (phones.length < 2) {
    showToast('Select at least 2 phones to compare', 'warning');
    return;
  }

  dom.compareSection.hidden = false;
  state.comparisonVisible = true;

  // Scroll to comparison
  setTimeout(() => {
    dom.compareSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);

  // Build table HTML
  const colCount = phones.length + 1; // +1 for label column

  let html = '<table class="comparison-table">';

  // ── Header row with phone info ──
  html += '<thead><tr>';
  html += '<th class="spec-label-cell phone-column-header" style="background:rgba(12,16,32,0.5)!important;"></th>';
  phones.forEach(phone => {
    html += `
      <th class="phone-column-header">
        <button class="phone-col-remove" data-remove-id="${phone.id}" aria-label="Remove ${escapeHTML(phone.name)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <div class="phone-col-image">${renderPhoneImage(phone.image, 'phone-col-img')}</div>
        <div class="phone-col-name" data-phone-detail="${phone.id}">${escapeHTML(phone.name)}</div>
        <div class="phone-col-brand">${escapeHTML(phone.brand)}</div>
      </th>
    `;
  });
  html += '</tr></thead>';

  // ── Body with spec categories ──
  html += '<tbody>';

  SPEC_CATEGORIES.forEach(category => {
    // Category header row
    html += `
      <tr class="spec-category-header" data-category="${category.key}">
        <td class="spec-label-cell" colspan="${colCount}">
          <span class="spec-category-label">
            <span>${category.icon}</span>
            <span>${category.key}</span>
            <span class="spec-category-arrow">▼</span>
          </span>
        </td>
      </tr>
    `;

    // Collect all fields that exist across all phones for this category
    const allFields = new Set(category.fields);
    phones.forEach(phone => {
      const specs = state.phoneSpecs[phone.id];
      if (specs && specs[category.key]) {
        Object.keys(specs[category.key]).forEach(k => allFields.add(k));
      }
    });

    // Spec rows
    allFields.forEach(field => {
      // Get values for each phone
      const values = phones.map(phone => {
        const specs = state.phoneSpecs[phone.id];
        if (!specs || !specs[category.key]) return '—';
        return specs[category.key][field] || '—';
      });

      // Check if all same
      const allSame = values.every(v => v === values[0]);

      // Find best value for numeric specs
      let bestIndex = -1;
      if (isNumericSpec(field)) {
        const numericValues = values.map(v => extractNumeric(v));
        const validValues = numericValues.filter(n => !isNaN(n));

        if (validValues.length >= 2) {
          const isLowerBetter = LOWER_IS_BETTER.some(k => field.toLowerCase().includes(k));
          const bestVal = isLowerBetter ? Math.min(...validValues) : Math.max(...validValues);
          bestIndex = numericValues.indexOf(bestVal);
        }
      }

      html += `<tr class="spec-row${allSame ? ' same-values' : ''}" data-category="${category.key}">`;
      html += `<td class="spec-label-cell">${escapeHTML(field)}</td>`;
      values.forEach((val, i) => {
        const isBest = (i === bestIndex && !allSame);
        html += `<td class="spec-value${isBest ? ' best-value' : ''}">${escapeHTML(formatSpecValue(category.key, field, val))}</td>`;
      });
      html += '</tr>';
    });
  });

  html += '</tbody></table>';

  dom.comparisonContainer.innerHTML = html;

  // Attach category collapse listeners
  attachTableListeners();
}

function attachTableListeners() {
  // Category collapse/expand
  dom.comparisonContainer.querySelectorAll('.spec-category-header').forEach(header => {
    header.addEventListener('click', () => {
      header.classList.toggle('collapsed');
      const category = header.dataset.category;
      const rows = dom.comparisonContainer.querySelectorAll(`.spec-row[data-category="${category}"]`);
      const isCollapsed = header.classList.contains('collapsed');
      rows.forEach(row => {
        row.style.display = isCollapsed ? 'none' : '';
      });
    });
  });

  // Phone detail click
  dom.comparisonContainer.querySelectorAll('[data-phone-detail]').forEach(el => {
    el.addEventListener('click', () => openPhoneModal(el.dataset.phoneDetail));
  });

  // Remove phone from table header
  dom.comparisonContainer.querySelectorAll('.phone-col-remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      removePhone(btn.dataset.removeId);
    });
  });
}

// ─── Differences Only Toggle ───
function applyDiffFilter() {
  const showDiffOnly = dom.diffToggle.checked;
  const rows = dom.comparisonContainer.querySelectorAll('.spec-row');
  rows.forEach(row => {
    if (showDiffOnly && row.classList.contains('same-values')) {
      row.classList.add('hidden-diff');
    } else {
      row.classList.remove('hidden-diff');
    }
  });
}

// ═══════════════════════════════════════════════════════
// PHONE DETAIL MODAL
// ═══════════════════════════════════════════════════════

function openPhoneModal(phoneId) {
  const phone = state.selectedPhones.find(p => p.id === phoneId) ||
                DEMO_PHONES.find(p => p.id === phoneId);
  if (!phone) return;

  const specs = state.phoneSpecs[phoneId] ||
                (DEMO_PHONES.find(p => p.id === phoneId) || {}).specs;

  state.modalPhoneId = phoneId;
  dom.modalPhoneName.textContent = `${phone.brand} ${phone.name}`;

  if (!specs) {
    dom.modalBody.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:40px;">No detailed specs available.</p>';
  } else {
    let bodyHTML = '';

    SPEC_CATEGORIES.forEach(category => {
      if (!specs[category.key]) return;
      const entries = Object.entries(specs[category.key]);
      if (entries.length === 0) return;

      bodyHTML += `
        <div class="modal-spec-section">
          <div class="modal-section-header" data-section="${category.key}">
            <span class="modal-section-title">${category.icon} ${category.key}</span>
            <span class="modal-section-arrow">▼</span>
          </div>
          <div class="modal-spec-grid" data-section-body="${category.key}">
            ${entries.map(([key, val]) => `
              <div class="modal-spec-key">${escapeHTML(key)}</div>
              <div class="modal-spec-val">${escapeHTML(String(val))}</div>
            `).join('')}
          </div>
        </div>
      `;
    });

    dom.modalBody.innerHTML = bodyHTML;

    // Accordion handlers
    dom.modalBody.querySelectorAll('.modal-section-header').forEach(header => {
      header.addEventListener('click', () => {
        header.classList.toggle('collapsed');
        const body = dom.modalBody.querySelector(`[data-section-body="${header.dataset.section}"]`);
        if (body) {
          body.style.display = header.classList.contains('collapsed') ? 'none' : '';
        }
      });
    });
  }

  // Update compare button state
  const isSelected = state.selectedPhones.find(p => p.id === phoneId);
  dom.modalCompareBtn.textContent = isSelected ? '✓ Already in Comparison' : '+ Add to Compare';
  dom.modalCompareBtn.disabled = !!isSelected;

  dom.modalOverlay.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closePhoneModal() {
  dom.modalOverlay.hidden = true;
  document.body.style.overflow = '';
  state.modalPhoneId = null;
}

// ═══════════════════════════════════════════════════════
// EVENT LISTENERS
// ═══════════════════════════════════════════════════════

function setupEventListeners() {
  // ─── Search Input ───
  dom.searchInput.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    dom.searchClearBtn.hidden = val.length === 0;
    if (val.length === 0) {
      hideSuggestions();
      return;
    }
    debouncedSearch(val);
  });

  // ─── Search Keyboard Navigation ───
  dom.searchInput.addEventListener('keydown', (e) => {
    const items = dom.searchSuggestions.querySelectorAll('.suggestion-item:not(.already-selected)');
    const itemCount = items.length;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (dom.searchSuggestions.hidden) return;
        state.suggestionIndex = Math.min(state.suggestionIndex + 1, itemCount - 1);
        updateSuggestionHighlight();
        break;

      case 'ArrowUp':
        e.preventDefault();
        if (dom.searchSuggestions.hidden) return;
        state.suggestionIndex = Math.max(state.suggestionIndex - 1, -1);
        updateSuggestionHighlight();
        break;

      case 'Enter':
        e.preventDefault();
        if (state.suggestionIndex >= 0 && state.suggestionIndex < itemCount) {
          const activeItem = items[state.suggestionIndex];
          const phoneId = activeItem.dataset.phoneId;
          const result = state.searchResults.find(r => r.id === phoneId);
          if (result) addPhone(result);
        }
        break;

      case 'Escape':
        hideSuggestions();
        dom.searchInput.blur();
        break;
    }
  });

  // ─── Search Clear ───
  dom.searchClearBtn.addEventListener('click', () => {
    dom.searchInput.value = '';
    dom.searchClearBtn.hidden = true;
    hideSuggestions();
    dom.searchInput.focus();
  });

  // ─── Click on suggestion ───
  dom.searchSuggestions.addEventListener('click', (e) => {
    const item = e.target.closest('.suggestion-item:not(.already-selected)');
    if (!item) return;
    const phoneId = item.dataset.phoneId;
    const result = state.searchResults.find(r => r.id === phoneId);
    if (result) addPhone(result);
  });

  // ─── Click outside to close suggestions ───
  document.addEventListener('click', (e) => {
    if (!dom.searchContainer.contains(e.target)) {
      hideSuggestions();
    }
  });

  // ─── Recent search tags ───
  dom.recentTags.addEventListener('click', (e) => {
    const tag = e.target.closest('.recent-tag');
    if (!tag) return;
    dom.searchInput.value = tag.dataset.query;
    dom.searchClearBtn.hidden = false;
    debouncedSearch(tag.dataset.query);
    dom.searchInput.focus();
  });

  // ─── Selected bar: Remove chips ───
  dom.selectedBar.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('.phone-chip-remove');
    if (!removeBtn) return;
    removePhone(removeBtn.dataset.removeId);
  });

  // ─── Clear All ───
  dom.clearAllBtn.addEventListener('click', clearAllPhones);

  // ─── Compare Button ───
  dom.compareBtn.addEventListener('click', () => {
    buildComparisonTable();
  });

  // ─── Diff Toggle ───
  dom.diffToggle.addEventListener('change', applyDiffFilter);

  // ─── Modal close ───
  dom.modalCloseBtn.addEventListener('click', closePhoneModal);
  dom.modalOverlay.addEventListener('click', (e) => {
    if (e.target === dom.modalOverlay) closePhoneModal();
  });

  // ─── Modal add to compare ───
  dom.modalCompareBtn.addEventListener('click', () => {
    if (state.modalPhoneId) {
      const phone = DEMO_PHONES.find(p => p.id === state.modalPhoneId);
      if (phone) {
        addPhone({
          id: phone.id,
          name: phone.name,
          brand: phone.brand,
          image: phone.image,
          keySpecs: phone.keySpecs,
        });
        closePhoneModal();
      }
    }
  });

  // ─── Escape key: close modal ───
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!dom.modalOverlay.hidden) {
        closePhoneModal();
      }
    }
    // '/' to focus search
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      dom.searchInput.focus();
    }
  });

  // ─── Mobile nav toggle ───
  dom.navToggle.addEventListener('click', () => {
    dom.navLinks.classList.toggle('open');
  });

  // ─── Window resize: responsive adjustments ───
  window.addEventListener('resize', debounce(() => {
    // Close mobile nav on larger screens
    if (window.innerWidth > 768) {
      dom.navLinks.classList.remove('open');
    }
  }, 200));
}

// ═══════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════

function init() {
  renderRecentSearches();
  setupEventListeners();

  // Pre-populate search results cache from demo data
  DEMO_PHONES.forEach(phone => {
    state.cachedResults[phone.name.toLowerCase()] = [{
      id: phone.id,
      name: phone.name,
      brand: phone.brand,
      image: phone.image,
      keySpecs: phone.keySpecs,
    }];
  });

  console.log(
    '%c◈ SpecVerse %cReady',
    'color:#3b82f6;font-size:16px;font-weight:700;',
    'color:#10b981;font-size:16px;font-weight:400;'
  );
}

document.addEventListener('DOMContentLoaded', init);
