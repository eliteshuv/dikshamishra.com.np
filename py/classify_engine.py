#!/usr/bin/env python3
"""
HS 8708 — Advanced Automotive Parts Classification Engine v3
============================================================
300+ keyword rules, abbreviation decoding, HS description fallback,
vehicle segment tagging, confidence scoring, and conflict resolution.
"""

import re

# =============================================================================
# MASTER TAXONOMY — 16 Main Categories, 65+ Sub-Categories
# =============================================================================

MAIN_CATEGORIES = [
    "Engine & Powertrain",
    "Transmission & Drivetrain",
    "Braking System",
    "Suspension & Steering",
    "Body & Exterior",
    "Interior & Safety",
    "Electrical & Electronics",
    "HVAC",
    "Filters & Maintenance",
    "Fasteners, Seals & Hardware",
    "Exhaust System",
    "Bearings",
    "Wheels & Rims",
    "3-Wheeler & Auto Rickshaw",
    "Tractor & Agricultural",
    "Truck & HCV",
]

SUB_CATEGORIES = {
    "Engine & Powertrain": [
        "Engine Block & Components",
        "Pistons, Rings & Liners",
        "Crankshaft & Camshaft",
        "Valves & Cylinder Head",
        "Gaskets & Seals",
        "Engine Mounts & Rubber",
        "Turbocharger & Fuel System",
        "Oil Pump & Cooling",
    ],
    "Transmission & Drivetrain": [
        "Clutch & Flywheel",
        "Gearbox & Manual Transmission",
        "Automatic & CVT Transmission",
        "Propeller Shaft & Universal Joint",
        "Differential & Axle",
        "CV Joint & Drive Shaft",
    ],
    "Braking System": [
        "Disc Brakes & Pads",
        "Drum Brakes & Shoes",
        "Brake Cylinders & Boosters",
        "Brake Lines, Hoses & Cables",
        "ABS & Brake Hydraulics",
    ],
    "Suspension & Steering": [
        "Leaf Springs & U-Bolts",
        "Shock Absorbers & Struts",
        "Control Arms & Bushings",
        "Steering Rack, Column & End",
        "Stabilizer Bar & Links",
        "Air Suspension",
    ],
    "Body & Exterior": [
        "Panels, Doors & Fenders",
        "Bumpers, Grilles & Trim",
        "Mirrors, Glass & Wipers",
        "Lighting & Lamps",
        "Locks, Handles & Latches",
    ],
    "Interior & Safety": [
        "Seats, Belts & Airbags",
        "Dashboard, Switches & Controls",
        "Mats, Liners & Upholstery",
        "Cabin Accessories",
    ],
    "Electrical & Electronics": [
        "Starter, Alternator & Battery",
        "Sensors, ECU & Wiring",
        "Relays, Fuses & Switches",
        "Horns, Audio & Instruments",
    ],
    "HVAC": [
        "Compressor & Clutch",
        "Condenser & Evaporator",
        "Heater, Hoses & Blower",
    ],
    "Filters & Maintenance": [
        "Oil, Air & Fuel Filters",
        "Cabin & Hydraulic Filters",
        "Belts, Chains & Fluids",
    ],
    "Fasteners, Seals & Hardware": [
        "Bolts, Nuts & Washers",
        "O-Rings, Seals & Gaskets",
        "Clips, Pins & Hardware",
        "Rubber Mountings & Bushings",
    ],
    "Exhaust System": [
        "Mufflers, Silencers & Pipes",
        "Catalytic Converter & DPF",
    ],
    "Bearings": [
        "Wheel Bearings & Hubs",
        "Engine & Gearbox Bearings",
        "Clutch Release Bearings",
    ],
    "Wheels & Rims": [
        "Alloy & Steel Wheels",
        "Wheel Covers & Hub Caps",
        "Wheel Nuts, Bolts & Accessories",
    ],
    "3-Wheeler & Auto Rickshaw": [
        "3-Wheeler Engine & Drive",
        "3-Wheeler Body & Chassis",
        "3-Wheeler Brakes & Suspension",
    ],
    "Tractor & Agricultural": [
        "Tractor Engine & Drivetrain",
        "Tractor Hydraulics & Hitch",
        "Tractor Body & Steering",
    ],
    "Truck & HCV": [
        "HCV Suspension & Axles",
        "HCV Air Brakes & Valves",
        "HCV Cabin & Chassis",
    ],
}


# =============================================================================
# ABBREVIATION DECODER
# =============================================================================

ABBREVIATIONS = {
    r'\bW\s*[/.]?\s*C\b': 'WHEEL_CYLINDER',
    r'\bM\s*[/.]?\s*C\b': 'MASTER_CYLINDER',
    r'\bCMC\b': 'CLUTCH_MASTER_CYLINDER',
    r'\bBMC\b': 'BRAKE_MASTER_CYLINDER',
    r'\bTMC\b': 'TANDEM_MASTER_CYLINDER',
    r'\bCSC\b': 'CONCENTRIC_SLAVE_CYLINDER',
    r'\bCWP\b': 'CROWN_WHEEL_PINION',
    r'\bUJ\b': 'UNIVERSAL_JOINT',
    r'\bU\s*J\b': 'UNIVERSAL_JOINT',
    r'\bPS\s+PUMP\b': 'POWER_STEERING_PUMP',
    r'\bSTG\b': 'STEERING',
    r'\bPR\s*&\s*P\b': 'POWER_RACK_PINION',
    r'\bCL\s*\.\s*COVER\b': 'CLUTCH_COVER',
    r'\bCL\s*\.\s*DISC\b': 'CLUTCH_DISC',
    r'\bCL\s+COVER\b': 'CLUTCH_COVER',
    r'\bCL\s+DISC\b': 'CLUTCH_DISC',
    r'\bORVM\b': 'OUTSIDE_REAR_VIEW_MIRROR',
    r'\bGB\b': 'GEARBOX',
    r'\bPTO\b': 'POWER_TAKE_OFF',
    r'\bKP\b': 'KING_PIN',
    r'\bBPR\b': 'BUMPER',
    r'\bFR\b': 'FRONT',
    r'\bRR\b': 'REAR',
    r'\bLH\b': 'LEFT',
    r'\bRH\b': 'RIGHT',
    r'\bFRT\b': 'FRONT',
    r'\bW\s*[/.]?\s*R\s*\.?\s*ASSY\b': 'WINDOW_REGULATOR_ASSY',
    r'\bW\s*C\s+ASSY\b': 'WHEEL_CYLINDER_ASSY',
    r'\bM\s*C\s+ASSY\b': 'MASTER_CYLINDER_ASSY',
    r'\bO\s*/\s*S\s+HANDLE\b': 'OUTSIDE_HANDLE',
    r'\bF\s*\.\s*T\s*\.\s*CAP\b': 'FUEL_TANK_CAP',
    r'\bACC\s+CABLE\b': 'ACCELERATOR_CABLE',
}


# =============================================================================
# CLASSIFICATION RULES — Priority Ordered
# =============================================================================
# Rules are checked top-to-bottom. First match wins.
# Each rule: (main_category, sub_category, [keywords], [exclusions], confidence)
# Exclusions prevent false positives.

CLASSIFICATION_RULES = [

    # =========================================================================
    # PRIORITY GROUP 1: Very specific patterns first (prevent conflicts)
    # =========================================================================

    # --- Clutch System (MUST come before generic Brake to avoid CLUTCH BRAKE conflicts) ---
    ("Transmission & Drivetrain", "Clutch & Flywheel", [
        "clutch set", "clutch kit", "clutch assembly", "clutch assy",
        "clutch disc", "clutch plate", "clutch driven plate",
        "clutch cover", "clutch press plate", "pressure plate",
        "clutch repair kit", "clutch cable", "clutch fork",
        "clutch hub", "clutch center", "clutch servo",
        "clutch cylinder", "clutch  cylinder", "clutch cyl", "clutch master",
        "concentric slave", "clutch slave", "clutch booster",
        "s c assy", "sc assy", "s.c. assy",
        "friction disc", "friction plate", "driven plate",
        "flywheel", "dual mass flywheel", "dmf",
        "clutch release", "throw out bearing",
        "double clutch",
        "kupplungsdruckplatte",  # German for clutch pressure plate
    ], ["brake"], "high"),

    # Clutch abbreviation patterns
    ("Transmission & Drivetrain", "Clutch & Flywheel", [
        "clutch_cover", "clutch_disc",
        "clutch_master_cylinder", "concentric_slave_cylinder",
    ], [], "high"),

    # Clutch patterns with DIA (diameter) — e.g., "352 DIA CL.DISC"
    ("Transmission & Drivetrain", "Clutch & Flywheel", [
        "cl.cover", "cl.disc", "cl cover", "cl disc",
        "cover assy-clutch", "cover assy clutch",
        "disc assy-clutch", "disc assy clutch",
        "dia cover assy", "dia cl.disc", "dia cl disc",
        "combo set 240", "combo set 280", "combo set 310", "combo set 352", "combo set 380",
    ], [], "high"),

    # Catch-all clutch patterns with numbers — "352-CLUTCH SET PACK"
    ("Transmission & Drivetrain", "Clutch & Flywheel", [
        "clutch set pack", "clutch press plate assly",
        "0352 clutch", "352 clutch", "380 clutch", "310 clutch",
        "140-701", "310-701",  # clutch part numbers
        "exedy", "exedyclutch", 'exedy"clutch', "exedy clutch",
        "9001com009kt",  # clutch assembly kit code
        "lp10193007",  # clutch set code
        "7008/0105",  # clutch set pack code
    ], [], "high"),

    # CMC (Clutch Master Cylinder) — must be T&D, not Braking
    ("Transmission & Drivetrain", "Clutch & Flywheel", [
        "cmc assy", "cmc/csc", "cable clutch",
    ], [], "high"),

    # --- Spring Brake (MUST be Braking, NOT Suspension despite "spring") ---
    ("Braking System", "ABS & Brake Hydraulics", [
        "spring brake act", "spring brake actuator",
    ], [], "high"),

    # --- Slack Adjuster (Braking, NOT Suspension) ---
    ("Braking System", "ABS & Brake Hydraulics", [
        "slack adjuster", "manual slack", "automatic slack",
        "brake adjustment", "brake adjuster",
    ], [], "high"),

    # --- Brake Valve (Braking, NOT Engine) ---
    ("Braking System", "ABS & Brake Hydraulics", [
        "brake valve", "dual brake valve", "kit dual brake",
        "kit valve 003086", "kit valve 006018",
        "magnetic valve 305971",
        "proportioning valve",
    ], [], "high"),

    # --- Wheel Cylinder (Braking, must come before generic "wheel") ---
    ("Braking System", "Brake Cylinders & Boosters", [
        "wheel cylinder", "wheel brake cylinder",
        "wheel_cylinder", "wheel_cylinder_assy",
        "w c assy", "wc assy", "wc kit",
    ], [], "high"),

    # --- Master Cylinder / Brake Booster ---
    ("Braking System", "Brake Cylinders & Boosters", [
        "master cylinder", "master_cylinder", "master_cylinder_assy",
        "brake_master_cylinder", "tandem_master_cylinder",
        "tandem master", "booster & m c",
        "brake booster", "vacuum booster", "brake servo",
        "m c assy w/reservoir",
    ], ["clutch"], "high"),

    # --- BMC (Brake Master Cylinder) ---
    ("Braking System", "Brake Cylinders & Boosters", [
        "bmc assy",
    ], [], "high"),

    # =========================================================================
    # PRIORITY GROUP 2: Vehicle Segment-Specific (detect before generic)
    # =========================================================================

    # --- 3-Wheeler & Auto Rickshaw ---
    ("3-Wheeler & Auto Rickshaw", "3-Wheeler Engine & Drive", [
        "auto rickshaw", "three wheeler", "3 wheeler", "3-wheeler",
        "ape ", "ape compact", "ape maxima",
        "tvs king", "bajaj re", "bajaj auto",
        "re 4st", "re compact", "re 4-st",
        "slider block kit auto24", "slider block set",
        "slider block re", "slider block tvs",
        "slider block iax", "slider block ivx",
        "flange v series small", "flange small 4 tvs",
        "gear cable re 4",
    ], [], "high"),

    ("3-Wheeler & Auto Rickshaw", "3-Wheeler Body & Chassis", [
        "electric rickshaw", "electric ricksahw", "e-rickshaw",
        "rickshaw spare", "ricksaw spare",
        "plug cap rre", "plug cap baj",
        "body dcm", "body cabin", "body volvo",
        "body medium", "body luxury", "body mini",
        "body tv ", "body 6\"", "body 6''", "body 6 round",
        "body biding", "cabin pipe", "cabin cilp",
        "fitting set", "gol fitting",
        "silent bush trailing arm",
    ], [], "medium"),

    ("3-Wheeler & Auto Rickshaw", "3-Wheeler Brakes & Suspension", [
        "bellow auto h duty",
    ], [], "medium"),

    # --- Tractor & Agricultural ---
    ("Tractor & Agricultural", "Tractor Engine & Drivetrain", [
        "power tiller", "mini tiller", "tiller spare",
        "tractor", "john deere",
        "agricultural", "agri ",
        "throttle cable for mini tiller",
        "clutch cable for mini tiller",
        "spark plubg.*tiller", "spark plug.*tiller",
    ], [], "high"),

    ("Tractor & Agricultural", "Tractor Hydraulics & Hitch", [
        "power_take_off", "pto shaft", "pto ",
        "hitch", "drawbar", "lift rod",
        "hydraulic apex",
    ], [], "high"),

    # --- Truck & HCV ---
    ("Truck & HCV", "HCV Cabin & Chassis", [
        "trimmed cabin", "camper cabin",
        "cabin lock", "chassis buffer",
        "ecomet",
    ], [], "medium"),

    ("Truck & HCV", "HCV Air Brakes & Valves", [
        "brake chamber", "air brake",
        "spring brake", "chamber assy",
    ], ["clutch"], "medium"),

    ("Truck & HCV", "HCV Suspension & Axles", [
        "tandem axle", "stg cross",
        "steering cross", "heavy duty",
    ], [], "medium"),

    # =========================================================================
    # PRIORITY GROUP 3: Functional Categories
    # =========================================================================

    # --- Braking System ---
    ("Braking System", "Disc Brakes & Pads", [
        "brake pad", "pad kit", "kit pad assy", "kit pad",
        "brake disc", "brake rotor", "rotor",
        "caliper", "caliper kit", "slide pin",
        "disc brake", "disc pad", "pad assy",
    ], ["clutch"], "high"),

    ("Braking System", "Drum Brakes & Shoes", [
        "brake shoe", "shoe & lining", "shoe assy",
        "lined shoe", "brake lining",
        "brake drum", "drum brake",
        "anchor plate", "backplate", "back plate",
        "brake spring kit",
        "brake plate cover",
        "wear pad", "wear pad adjuster",
    ], [], "high"),

    ("Braking System", "Brake Lines, Hoses & Cables", [
        "brake hose", "brake pipe", "brake line",
        "brake cable", "parking brake cable",
        "cable assy rear parking",
        "cable assy parking brake",
    ], [], "high"),

    ("Braking System", "ABS & Brake Hydraulics", [
        "abs sensor", "abs module", "abs ",
        "brake fluid",
    ], [], "high"),

    # --- Transmission & Drivetrain (non-clutch) ---
    ("Transmission & Drivetrain", "Gearbox & Manual Transmission", [
        "main shaft", "counter shaft", "output shaft", "input shaft", "lay shaft",
        "intermediate gear", "transfer case", "transfer xase", "t18",
        "gear box", "gearbox", "gearbox_",
        "synchronizer", "synchro", "synchro cone",
        "shift fork", "gear lever", "gear knob",
        "reverse idler", "gear bush",
        "gear oil seal", "speed sensor",
        "transmission assembly", "transmission assy",
        "slider block",
    ], ["steering", "power steering", "rack"], "high"),

    ("Transmission & Drivetrain", "Differential & Axle", [
        "crown wheel", "crown_wheel_pinion", "cwp",
        "pinion", "spider gear", "differential", "diff ",
        "axle shaft", "half shaft", "bevel gear",
        "side gear", "diff housing", "diff case",
        "axle housing", "sun gear", "planet gear",
        "kit-diff", "kit diff", "hypoid pair",
        "axle hub", "auto hub block", "hub lock",
        "set cwp", "cwp set", "cwp-",
    ], [], "high"),

    ("Transmission & Drivetrain", "Propeller Shaft & Universal Joint", [
        "uj cross", "universal joint", "universal_joint",
        "u joint", "u j kit", "uj kit", "u/j", "u / j",
        "journal", "u/j journal",
        "yoke", "slip yoke", "propeller shaft",
        "prop shaft", "cross holder", "joint cross",
        "drive shaft", "driveshaft", "slip spline",
    ], [], "high"),

    ("Transmission & Drivetrain", "CV Joint & Drive Shaft", [
        "cv joint", "cv axle", "cv boot",
        "constant velocity",
    ], [], "high"),

    ("Transmission & Drivetrain", "Automatic & CVT Transmission", [
        "automatic transmission", "cvt ", "torque converter",
        "auto transmission",
    ], [], "medium"),

    # --- Suspension & Steering ---
    ("Suspension & Steering", "Shock Absorbers & Struts", [
        "shock absorber", "shocker", "shock abs",
        "strut", "gas spring", "strut mount",
        "coil spring",
        "absorber assy",
        "rear shock", "front shock",
    ], [], "high"),

    ("Suspension & Steering", "Leaf Springs & U-Bolts", [
        "leaf spring", "kamani", "spring bush",
        "spring pin", "spring shackle", "spring bracket",
        "spring hanger", "spring pad",
        "u bolt", "u-bolt",
        "jhoola", "hanger",
        "spring leaf pad",
        "torque rod",
    ], ["valve spring", "brake spring"], "high"),

    ("Suspension & Steering", "Control Arms & Bushings", [
        "control arm", "lower arm", "upper arm",
        "wishbone", "trailing arm", "radius arm",
        "suspension bush", "a-arm", "subframe bush",
        "arm complete-fr lwr", "arm complete-fr upr",
        "arm assy-fr lwr", "arm assy front",
        "arm assy suspension", "suspension kit",
        "2ubj", "2lbj", "ibjubj", "twist beam",
        "bush-stabilizer", "bush stabilizer",
        "bush silent block", "bush rubber rear suspens",
        "balance rod bush",
        "resilient mount",
        "torsion axle",
    ], [], "high"),

    ("Suspension & Steering", "Steering Rack, Column & End", [
        "steering rack", "steering gear", "steering column",
        "tie rod", "tie rod end", "tie rod outer", "rack end",
        "rodo", "trackrod", "track rod",
        "ball joint", "pitman arm", "idler arm",
        "drag link", "center link",
        "steering box", "power steering", "steering pump",
        "rack and pinion", "steering knuckle",
        "power_steering_pump", "power_rack_pinion",
        "stg gear assy", "power stg",
        "ps pump", "vane pump",
        "intermediate shaft",
        "car steering cover",
        "reducer assembly",
    ], [], "high"),

    ("Suspension & Steering", "Stabilizer Bar & Links", [
        "stabilizer", "stabiliser", "sway bar",
        "anti roll", "stab bar", "stab link",
        "link stabilizer",
    ], [], "high"),

    ("Suspension & Steering", "Air Suspension", [
        "air suspension", "air spring", "air bag suspension",
    ], [], "medium"),

    # --- Engine & Powertrain ---
    ("Engine & Powertrain", "Valves & Cylinder Head", [
        "cylinder head", "cyl head", "cyl. head",
        "valve", "rocker arm", "tappet", "lifter",
        "stem seal", "valve spring", "valve stem",
        "cam follower", "push rod", "retainer",
        "seal valve stem",
    ], ["brake valve", "dual brake", "kit valve", "magnetic valve",
        "expansion valve", "proportioning valve", "exhaust valve assy",
        "throttle", "egr valve"], "high"),

    ("Engine & Powertrain", "Engine Block & Components", [
        "engine block", "cylinder liner", "liner",
        "connecting rod", "con rod", "gudgeon",
        "core assembly kit",
    ], ["fender liner", "brake lining", "cabin liner"], "medium"),

    ("Engine & Powertrain", "Pistons, Rings & Liners", [
        "piston", "piston ring",
    ], [], "high"),

    ("Engine & Powertrain", "Crankshaft & Camshaft", [
        "crankshaft", "camshaft", "crank shaft", "cam shaft",
        "crank ", "camshaft machining",
    ], [], "high"),

    ("Engine & Powertrain", "Gaskets & Seals", [
        "gasket kit", "overhaul kit", "gasket set",
        "head gasket", "exhaust manifold gasket",
        "inlet gasket", "oil seal kit",
    ], [], "high"),

    ("Engine & Powertrain", "Engine Mounts & Rubber", [
        "engine mounting", "engine mount", "engine support",
        "insulator engine", "engine insulator", "insulator eng", "eng mtg",
        "gutka",
    ], ["bump stop gutka"], "high"),

    ("Engine & Powertrain", "Turbocharger & Fuel System", [
        "turbocharger", "turbo ", "turbo assembly",
        "intercooler", "egr", "egr valve",
        "fuel injector", "injector", "assy. injector",
        "nozzle and holder", "nozzle", "fuel nozzle",
        "fuel pump", "throttle body", "throttle",
        "intake manifold", "carburetor", "carburettor",
        "fuel rail", "fuel tank cap", "fuel_tank_cap",
        "petrol cap", "fuel pipe", "fuel hose",
        "fuel line", "fuel tank assy", "fuel tank",
        "breather", "air box",
    ], ["cabin filter"], "high"),

    ("Engine & Powertrain", "Oil Pump & Cooling", [
        "oil pump", "oil pan", "oil sump", "oil cooler",
        "water pump", "thermostat", "radiator",
        "coolant", "fan blade", "fan assembly", "fan clutch",
        "expansion tank", "cooling hose", "fan belt",
        "fan motor", "water hose", "overflow tank",
        "header tank", "water outlet pipe",
        "cap degassing", "degassing tank",
    ], ["cabin fan"], "high"),

    # --- Timing system ---
    ("Engine & Powertrain", "Belts, Chains & Fluids", [
        "timing chain", "timing belt", "tensioner",
        "timing kit", "sprocket", "idler gear",
        "timing cover", "cvvt", "timing guide",
    ], [], "high"),

    # --- Body & Exterior ---
    ("Body & Exterior", "Bumpers, Grilles & Trim", [
        "bumper", "bumper_", "front bumper", "rear bumper",
        "fr bumper", "rr bumper",
        "fascia", "facia bumper", "facia",
        "grille", "grill", "front grill",
        "skid plate", "skid plate-fr",
        "spoiler", "finisher",
        "cover-fr bumper", "cover-rr bumper",
        "bmpr assy", "bumper_up_assy",
        "upr body-fr bumper", "lwr body-fr bumper",
        "panel assy-rear bumper", "assy rear bumper",
        "bracket-fr bumper",
        "cover assy-bumper",
        "bumper-rubber", "bumper rubber",
        "draw spring support bar of bumper",
        "molding", "moulding", "molding assy",
        "outer garnish", "garnish",
        "cladding assy", "wheel arch",
        "carrier assy-front end",
        "support",
        "trim",
    ], ["brake", "clutch", "steering", "engine", "shock", "valve",
        "pillar trim fastner", "int pillar"], "medium"),

    ("Body & Exterior", "Panels, Doors & Fenders", [
        "fender", "bonnet", "hood",
        "door panel", "quarter panel",
        "mudguard", "mud flap", "mudflap",
        "fender liner", "splash shield",
        "front panel", "rear panel",
        "panel assy-front door", "panel assy-rear door",
        "panel assy-tail gate", "panel assy-back door",
        "panel assy-under cover", "under cover",
        "tail gate", "tailgate",
        "dala", "diggi", "dicky", "trunk", "boot",
        "pickup bed", "tonneau",
        "battery protection skid",
        "side foot set", "foot step",
        "lid cover set",
        "guard assy-front wheel",
        "door visor",
        "fully-enclosed deflector",
    ], ["brake panel", "clutch panel", "instrument panel",
        "crash pad", "dashboard"], "high"),

    ("Body & Exterior", "Locks, Handles & Latches", [
        "door handle", "outer handle", "inner handle",
        "outside_handle", "o/s handle",
        "handle assy-door", "handle assy door",
        "door hinge", "hinge assy", "assy door hinge",
        "door latch", "door lock", "lock cylinder",
        "striker", "door check", "door stopper",
        "window regulator", "window_regulator_assy",
        "glass machine", "run channel",
    ], [], "high"),

    ("Body & Exterior", "Mirrors, Glass & Wipers", [
        "orvm", "outside_rear_view_mirror", "mirror",
        "rear view", "wiper arm", "wiper blade",
        "wiper motor", "wiper linkage", "wiper",
        "washer pump", "washer nozzle", "spray nozzle",
        "windshield", "windscreen", "rear glass",
        "side glass", "quarter glass", "tempered glass",
        "laminated glass", "sun roof",
    ], [], "high"),

    ("Body & Exterior", "Lighting & Lamps", [
        "headlamp", "headlight", "tail lamp", "tail light",
        "fog lamp", "fog light", "indicator lamp",
        "turn signal", "reflector", "bulb", "led lamp",
        "drl", "day light", "day running",
    ], [], "high"),

    # --- Interior & Safety ---
    ("Interior & Safety", "Seats, Belts & Airbags", [
        "seat belt", "seatbelt", "pretensioner",
        "airbag", "air bag", "clock spring",
        "seat frame", "seat cover",
        "airbag module", "driver airbag", "passenger airbag",
        "seat belt assembly",
    ], [], "high"),

    ("Interior & Safety", "Dashboard, Switches & Controls", [
        "dashboard", "crash pad", "instrument panel",
        "center console",
    ], [], "high"),

    ("Interior & Safety", "Mats, Liners & Upholstery", [
        "carpet", "floor mat", "headliner",
        "door pad", "door trim", "pillar trim",
        "package tray",
    ], [], "medium"),

    ("Interior & Safety", "Cabin Accessories", [
        "glove box", "sun visor", "armrest",
        "cigar lighter",
    ], [], "medium"),

    # --- Electrical & Electronics ---
    ("Electrical & Electronics", "Starter, Alternator & Battery", [
        "alternator", "starter motor", "starter assy",
        "dynamo", "battery terminal",
    ], [], "high"),

    ("Electrical & Electronics", "Sensors, ECU & Wiring", [
        "sensor", "crank sensor", "cam sensor",
        "tpms", "oxygen sensor", "o2 sensor",
        "map sensor", "maf sensor",
        "temperature sensor", "pressure sensor",
        "ecu", "ecm", "engine control",
        "wiring harness", "wire harness",
        "connector", "ignition coil",
        "spark plug", "module",
        "control unit", "electronic control",
        "injection ctrl",
        "mcu assembly", "mcu assy", "iccu assy", "iccu",
        "power electronics", "drive motor controller",
        "integrated controller", "controller", "electric drive motor",
        "revert multi in one controller",
    ], ["clutch", "brake", "steering", "bumper", "cabin",
        "ac compressor", "compressor", "blower"], "medium"),

    ("Electrical & Electronics", "Relays, Fuses & Switches", [
        "relay", "fuse", "glass fuse",
        "combination switch",
        "switch", "p/p switch",
    ], ["clutch", "brake", "ignition"], "medium"),

    ("Electrical & Electronics", "Horns, Audio & Instruments", [
        "horn", "speaker", "audio",
        "instrument cluster",
    ], [], "medium"),

    # --- HVAC ---
    ("HVAC", "Compressor & Clutch", [
        "ac compressor", "a/c compressor",
        "compressor assy", "compressor assembly",
        "magnetic clutch",
    ], [], "high"),

    ("HVAC", "Condenser & Evaporator", [
        "condenser", "evaporator",
        "expansion valve", "txv",
        "receiver drier", "refrigerant",
    ], [], "high"),

    ("HVAC", "Heater, Hoses & Blower", [
        "heater core", "blower motor", "blower assy",
        "heater hose", "climate control",
        "air duct", "cabin filter", "pollen filter",
        "heater", "blower",
        "electric air heater", "air heater",
        "ac hose", "a/c hose", "ac pipe", "ac filter",
    ], [], "high"),

    # --- Filters & Maintenance ---
    ("Filters & Maintenance", "Oil, Air & Fuel Filters", [
        "oil filter", "air filter", "fuel filter",
        "filter element", "filter cartridge",
    ], ["cabin filter", "pollen filter", "hydraulic filter"], "high"),

    ("Filters & Maintenance", "Cabin & Hydraulic Filters", [
        "cabin filter", "pollen filter", "hydraulic filter",
    ], [], "high"),

    ("Filters & Maintenance", "Belts, Chains & Fluids", [
        "fan belt", "drive belt", "v belt", "serpentine belt",
        "ac belt",
    ], ["seat belt", "timing belt", "timing chain"], "medium"),

    # --- Exhaust System ---
    ("Exhaust System", "Mufflers, Silencers & Pipes", [
        "exhaust pipe", "muffler", "silencer",
        "exhaust manifold", "exhaust system",
        "exhaust bracket",
    ], [], "high"),

    ("Exhaust System", "Catalytic Converter & DPF", [
        "catalytic converter", "cat converter", "dpf",
        "catalytic", "converter assy-catalytic",
    ], [], "high"),

    # --- Bearings ---
    ("Bearings", "Wheel Bearings & Hubs", [
        "wheel bearing", "hub assembly", "wheel hub",
        "hub cap", "hub bearing",
    ], [], "high"),

    ("Bearings", "Engine & Gearbox Bearings", [
        "main bearing", "con rod bearing", "big end bearing",
        "small end bearing", "thrust bearing",
        "needle bearing", "roller bearing", "crank bearing",
        "bush cam end",
        "bush thin walled",
    ], [], "high"),

    ("Bearings", "Clutch Release Bearings", [
        "release bearing", "throw out",
        "clutch bearing",
    ], [], "high"),

    # --- Wheels & Rims ---
    ("Wheels & Rims", "Alloy & Steel Wheels", [
        "alloy wheel", "aluminum alloy wheel", "aluminium wheel",
        "aluminum wheel", "steel wheel", "wheel assy-steel",
        "wheel rim", "rim assy", "wheel comp",
    ], [], "high"),

    ("Wheels & Rims", "Wheel Covers & Hub Caps", [
        "wheel cover", "hub cap", "hubcap",
        "wheel cap",
    ], [], "medium"),

    ("Wheels & Rims", "Wheel Nuts, Bolts & Accessories", [
        "wheel nut", "wheel bolt", "wheel stud",
        "weight-wheel balance", "wheel balance",
        "lug nut",
    ], [], "medium"),

    # --- Fasteners, Seals & Hardware ---
    ("Fasteners, Seals & Hardware", "O-Rings, Seals & Gaskets", [
        "o ring", "o-ring", "oil seal", "gasket",
        "seal kit", "lip seal", "shaft seal", "axle seal",
        "snap ring", "snapring", "circlip",
    ], ["gasket kit", "overhaul kit", "head gasket", "engine seal",
        "gasket set"], "medium"),

    ("Fasteners, Seals & Hardware", "Bolts, Nuts & Washers", [
        "bolt", "nut ", "screw", "washer",
        "lock strap",
    ], ["u bolt", "u-bolt", "ball joint", "king bolt",
        "hub cap", "wheel nut", "wheel bolt"], "medium"),

    ("Fasteners, Seals & Hardware", "Clips, Pins & Hardware", [
        "clip", "pin ", "cotter pin", "retainer",
        "grommet", "rivet",
        "fastner", "fastener",
        "cable tie",
    ], ["king pin", "spring pin", "gudgeon"], "medium"),

    ("Fasteners, Seals & Hardware", "Rubber Mountings & Bushings", [
        "rubber bush", "rubber mount",
        "dust cover", "dust boot", "boot kit",
        "bump stop", "body mounting",
        "nvh damper",
        "tikki rubber", "coin rubber",
    ], [], "medium"),
]


# =============================================================================
# HS DESCRIPTION-BASED FALLBACK MAPPING
# =============================================================================

HS_DESCRIPTION_MAP = {
    "clutch": ("Transmission & Drivetrain", "Clutch & Flywheel"),
    "brakes and servobrakes": ("Braking System", "Disc Brakes & Pads"),
    "suspension": ("Suspension & Steering", "Shock Absorbers & Struts"),
    "bumpers and parts thereof": ("Body & Exterior", "Bumpers, Grilles & Trim"),
    "safety seat belt": ("Interior & Safety", "Seats, Belts & Airbags"),
    "safety airbag": ("Interior & Safety", "Seats, Belts & Airbags"),
    "road wheels": ("Wheels & Rims", "Alloy & Steel Wheels"),
    "drive-axle": ("Transmission & Drivetrain", "Differential & Axle"),
    "driveaxle": ("Transmission & Drivetrain", "Differential & Axle"),
    "parts and accessories of bodies": ("Body & Exterior", "Panels, Doors & Fenders"),
    "gear box": ("Transmission & Drivetrain", "Gearbox & Manual Transmission"),
    "steering": ("Suspension & Steering", "Steering Rack, Column & End"),
    "exhaust": ("Exhaust System", "Mufflers, Silencers & Pipes"),
    "radiator": ("Engine & Powertrain", "Oil Pump & Cooling"),
}


# =============================================================================
# VEHICLE SEGMENT DETECTION
# =============================================================================

VEHICLE_SEGMENTS = [
    ("EV", [
        "electric rickshaw", "electric ricksahw", "e-rickshaw",
        "electric vehicle", "ev ", "battery protection",
        "drive motor controller", "power electronics unit",
        "integrated controller", "revert multi",
    ]),
    ("3-Wheeler", [
        "rickshaw", "ricksaw", "auto rickshaw",
        "three wheeler", "3 wheeler", "3-wheeler",
        "ape ", "ape compact", "ape maxima",
        "tvs king", "bajaj re", "bajaj auto",
        "re 4st", "re compact",
        "slider block", "body dcm", "body cabin",
        "body volvo", "body mini", "body luxury",
        "body medium", "body tv",
    ]),
    ("Tractor", [
        "tractor", "john deere", "agricultural", "agri ",
        "power tiller", "mini tiller", "tiller",
        "pto", "power_take_off",
    ]),
    ("HCV", [
        "truck", "lorry", "heavy duty",
        "ecomet", "tata 2515", "tata 2518",
        "tata 1109", "bharat benz", "ashok leyland",
        "hcv ", "trimmed cabin",
        "voss ", "601130", "251580",
    ]),
    ("LCV", [
        "bolero", "scorpio", "sumo", "winger",
        "panel van", "pickup",
    ]),
    ("PV", []),  # Default for passenger vehicles
]


# =============================================================================
# GENERIC TERM SMART CLASSIFIER
# =============================================================================

GENERIC_DEFAULTS = {
    "bush": ("Suspension & Steering", "Control Arms & Bushings", "medium"),
    "bushing": ("Suspension & Steering", "Control Arms & Bushings", "medium"),
    "cover": ("Body & Exterior", "Panels, Doors & Fenders", "low"),
    "ring": ("Fasteners, Seals & Hardware", "O-Rings, Seals & Gaskets", "low"),
    "plate": ("Fasteners, Seals & Hardware", "Clips, Pins & Hardware", "low"),
    "bracket": ("Fasteners, Seals & Hardware", "Clips, Pins & Hardware", "low"),
    "spacer": ("Fasteners, Seals & Hardware", "Clips, Pins & Hardware", "low"),
    "lever": ("Fasteners, Seals & Hardware", "Clips, Pins & Hardware", "low"),
    "plug": ("Fasteners, Seals & Hardware", "Clips, Pins & Hardware", "low"),
    "housing": ("Transmission & Drivetrain", "Gearbox & Manual Transmission", "low"),
    "fork": ("Transmission & Drivetrain", "Gearbox & Manual Transmission", "low"),
    "cable": ("Electrical & Electronics", "Sensors, ECU & Wiring", "low"),
    "spring": ("Suspension & Steering", "Leaf Springs & U-Bolts", "low"),
    "bearing": ("Bearings", "Engine & Gearbox Bearings", "low"),
    "axle": ("Transmission & Drivetrain", "Differential & Axle", "low"),
    "mounting": ("Engine & Powertrain", "Engine Mounts & Rubber", "low"),
    "fan": ("Engine & Powertrain", "Oil Pump & Cooling", "low"),
    "hose pipe": ("Engine & Powertrain", "Oil Pump & Cooling", "low"),
    "boot": ("Fasteners, Seals & Hardware", "Rubber Mountings & Bushings", "low"),
    "regulator": ("Body & Exterior", "Locks, Handles & Latches", "low"),
    "armature": ("Electrical & Electronics", "Starter, Alternator & Battery", "low"),
    "cross": ("Transmission & Drivetrain", "Propeller Shaft & Universal Joint", "low"),
    "rim": ("Wheels & Rims", "Alloy & Steel Wheels", "low"),
    "disc plate": ("Transmission & Drivetrain", "Clutch & Flywheel", "low"),
    "flange": ("Transmission & Drivetrain", "Differential & Axle", "low"),
    "body parts": ("Body & Exterior", "Panels, Doors & Fenders", "low"),
    "accelerator cable": ("Engine & Powertrain", "Turbocharger & Fuel System", "medium"),
    "acc cable": ("Engine & Powertrain", "Turbocharger & Fuel System", "medium"),
    "brush holder": ("Electrical & Electronics", "Starter, Alternator & Battery", "low"),
    "knob": ("Interior & Safety", "Cabin Accessories", "low"),
    "cushion": ("Interior & Safety", "Seats, Belts & Airbags", "low"),
    "tank unit": ("Engine & Powertrain", "Turbocharger & Fuel System", "low"),
    "fuel tank": ("Engine & Powertrain", "Turbocharger & Fuel System", "medium"),
    "stand spring": ("Fasteners, Seals & Hardware", "Rubber Mountings & Bushings", "low"),
    "pressure pipe": ("Suspension & Steering", "Steering Rack, Column & End", "low"),
    "kit front cover": ("Engine & Powertrain", "Engine Block & Components", "low"),
    "cover assy nvh engine": ("Engine & Powertrain", "Engine Block & Components", "medium"),
    "bracket assy-roll rod": ("Suspension & Steering", "Control Arms & Bushings", "medium"),
    "steering u.j cross": ("Suspension & Steering", "Steering Rack, Column & End", "high"),
    "motorcar parts": ("Unclassified", "Unclassified", "low"),
    "motor parts": ("Unclassified", "Unclassified", "low"),
}


# =============================================================================
# MAIN CLASSIFICATION FUNCTION
# =============================================================================

def decode_abbreviations(text):
    """Expand known abbreviations in the text."""
    decoded = text
    for pattern, replacement in ABBREVIATIONS.items():
        decoded = re.sub(pattern, replacement, decoded, flags=re.IGNORECASE)
    return decoded


def detect_vehicle_segment(text):
    """Detect vehicle segment from text."""
    text_lower = text.lower()
    for segment, keywords in VEHICLE_SEGMENTS:
        for kw in keywords:
            if kw.lower() in text_lower:
                return segment
    return ""


def classify(local_name, description="", hs_code=""):
    """
    Classify an automotive part based on its local name and description.

    Returns: (main_category, sub_category, method, confidence, vehicle_segment)
    """
    if not local_name or str(local_name).strip() == "":
        return ("Unclassified", "Unclassified", "unclassified", "low", "")

    # Build search text
    raw_text = str(local_name).strip()
    desc_text = str(description).strip() if description else ""
    combined = raw_text + " " + desc_text

    # Decode abbreviations
    decoded = decode_abbreviations(combined)
    search_text = decoded.lower()
    raw_lower = raw_text.lower()

    # Detect vehicle segment
    vehicle_segment = detect_vehicle_segment(combined)

    # PASS 1: Keyword-based classification (priority ordered)
    for main_cat, sub_cat, keywords, exclusions, confidence in CLASSIFICATION_RULES:
        # Check exclusions first
        excluded = False
        for ex in exclusions:
            if ex.lower() in raw_lower:
                excluded = True
                break
        if excluded:
            continue

        # Check keywords
        for kw in keywords:
            if kw.lower() in search_text:
                return (main_cat, sub_cat, "keyword", confidence, vehicle_segment)

    # PASS 2: HS description-based fallback
    if desc_text:
        desc_lower = desc_text.lower()
        for hs_key, (main_cat, sub_cat) in HS_DESCRIPTION_MAP.items():
            if hs_key in desc_lower:
                return (main_cat, sub_cat, "hs_desc", "medium", vehicle_segment)

    # PASS 3: Generic term matching
    for generic_key, (main_cat, sub_cat, conf) in GENERIC_DEFAULTS.items():
        if generic_key in raw_lower:
            if main_cat == "Unclassified":
                return ("Unclassified", "Unclassified", "unclassified", "low", vehicle_segment)
            return (main_cat, sub_cat, "keyword", conf, vehicle_segment)

    # PASS 4: Unclassified
    return ("Unclassified", "Unclassified", "unclassified", "low", vehicle_segment)


def get_all_categories():
    """Return the full category hierarchy."""
    return SUB_CATEGORIES


def get_all_main_categories():
    """Return list of main categories."""
    return MAIN_CATEGORIES


if __name__ == "__main__":
    # Test cases
    test_cases = [
        ("CLUTCH SET", "Other parts & accessories of motor vehic"),
        ("W C ASSY 66790", "Other parts & accessories of motor vehic"),
        ("KIT PAD ASSY", "Other parts & accessories of motor vehic"),
        ("MANUAL SLACK ADJUSTER", "Brakes and servobrakes; parts thereof"),
        ("FRONT BUMPER", "Other parts & accessories of motor vehic"),
        ("ALLOY WHEEL", "Road wheels and parts and accessories th"),
        ("CWP SET FOR TATA 2515EX", "Other parts & accessories of motor vehic"),
        ("ELECTRIC RICKSAHW SPARE PARTS BACK DRUM", "Other parts & accessories of motor vehic"),
        ("POWER STG. PUMP ASSY.", "Other parts & accessories of motor vehic"),
        ("BUSH", "Other parts & accessories of motor vehic"),
        ("CORE ASSEMBLY KIT", "Other parts & accessories of motor vehic"),
        ("352-CLUTCH SET PACK 7008/0105-E", "Clutches and parts thereof ."),
        ("SPRING BRAKE ACT TY 24/75", "Other parts & accessories of motor vehic"),
        ("MCU ASSEMBLY", "Other parts & accessories of motor vehic"),
        ("COVER  DOOR HANDLE", "Other parts & accessories of motor vehic"),
        ("LOCK CYLINDER DOOR LOCK ASSEMBLY", "Parts and accessories of bodies"),
        ("INJECTION CTRL UNITS ENGINE CONTROLLER", "Other parts & accessories of motor vehic"),
        ("DISC ASSY-CLUTCH", "Clutches and parts thereof ."),
        ("MOULDING", "Bumpers and parts thereof ."),
        ("BEARING", "Other parts & accessories of motor vehic"),
    ]

    print("=" * 100)
    print("HS 8708 Classification Engine v3 — Test Results")
    print("=" * 100)

    for local_name, desc in test_cases:
        main_cat, sub_cat, method, conf, segment = classify(local_name, desc)
        seg_str = f" [{segment}]" if segment else ""
        print(f"  {local_name:50s} → {main_cat} > {sub_cat} ({method}/{conf}){seg_str}")
