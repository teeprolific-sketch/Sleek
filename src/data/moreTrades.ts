/**
 * 300 more everyday Nigerian trades (100 → 400). One per line:
 *   id | Name | group code | Ionicons icon (blank = group default) | flags
 * Flags: h high-risk (always human review, priority audit), s short jobs,
 * l large jobs, m good for several jobs a day, i inspection fee by default,
 * c consultancy fee by default.
 */

export const GROUPS: Record<string, { name: string; icon: string }> = {
  B: { name: 'Building & Construction', icon: 'construct-outline' },
  H: { name: 'Home Repairs', icon: 'home-outline' },
  A: { name: 'Appliances & Tech', icon: 'hardware-chip-outline' },
  V: { name: 'Auto', icon: 'car-sport-outline' },
  C: { name: 'Cleaning & Home', icon: 'sparkles-outline' },
  F: { name: 'Fashion & Beauty', icon: 'cut-outline' },
  E: { name: 'Events & Media', icon: 'balloon-outline' },
  L: { name: 'Lessons & Wellness', icon: 'school-outline' },
  M: { name: 'Health & Care', icon: 'medkit-outline' },
  D: { name: 'Food & Drinks', icon: 'restaurant-outline' },
  T: { name: 'Transport & Logistics', icon: 'bus-outline' },
  G: { name: 'Farming & Animals', icon: 'leaf-outline' },
  O: { name: 'Office & Business', icon: 'briefcase-outline' },
  P: { name: 'Professional Services', icon: 'document-text-outline' },
  R: { name: 'Crafts & Makers', icon: 'color-wand-outline' },
};

export const MORE_TRADES = `
architect|Architect|B|business-outline|lc
structural_engineer|Structural Engineer|B||hc
quantity_surveyor|Quantity Surveyor|B|calculator-outline|c
land_surveyor|Land Surveyor|B|map-outline|c
building_contractor|Building Contractor|B||hli
iron_bender|Iron Bender / Steel Fixer|B||hl
concrete_casting|Concrete Mixing & Casting|B||hl
block_moulding|Block Moulding|B|cube-outline|l
scaffolding|Scaffolding|B||hl
earth_moving|Excavator & Earth Moving|B||hl
sand_granite|Sand, Granite & Gravel Supply|B|cube-outline|l
demolition|Demolition|B|hammer-outline|hl
fence_wall|Fence & Wall Building|B||li
gate_fabrication|Gate Fabrication|B|flame-outline|i
burglary_proof|Burglary Proof Installer|B|shield-outline|i
stone_cladding|Stone Cladding|B||li
terrazzo_epoxy|Terrazzo & Epoxy Floors|B||li
marble_granite|Marble & Granite Installer|B||li
wood_vinyl_floor|Wood & Vinyl Flooring|B||li
waterproofing|Waterproofing|B|water-outline|i
gutter|Gutter Installation & Cleaning|B|rainy-outline|i
drainage|Drainage & Culvert Works|B||li
stone_coated_roof|Stone-Coated & Aluminium Roofing|B|umbrella-outline|hli
exterior_painting|Exterior Painting & Texcote|B|color-palette-outline|l
kitchen_cabinets|Kitchen Cabinets|B|file-tray-stacked-outline|i
wardrobes|Wardrobes & Built-ins|B|file-tray-full-outline|i
staircase_rails|Staircase & Handrails|B||i
glass_partition|Office Glass Partitions|B|easel-outline|i
fire_safety|Fire Alarm & Extinguisher Service|B|flame-outline|hi
lightning_arrestor|Lightning Arrestor Installer|B|thunderstorm-outline|hi
water_treatment|Water Treatment Plant|B|water-outline|i
site_supervisor|Site Engineer / Supervisor|B|clipboard-outline|c
building_inspector|Building Inspector|B|search-outline|c
plan_drafting|Building Plan Drafting (AutoCAD)|B|create-outline|c
swimming_pool_build|Swimming Pool Construction|B|water-outline|hlc
smart_lock|Smart Door Lock Installer|H|lock-closed-outline|s
insect_screen|Mosquito Net & Insect Screens|H|grid-outline|s
ceiling_fan|Ceiling Fan Installer|H|sync-outline|sm
lighting_install|Chandelier & Lighting Installer|H|bulb-outline|h
house_rewiring|House Rewiring|H|flash-outline|hli
pumping_machine|Pumping Machine Repair|H|water-outline|i
toilet_repair|Toilet & WC Repair|H|water-outline|sm
blocked_drain|Blocked Drain & Sink Clearing|H|water-outline|sm
shower_bathtub|Shower & Bathtub Installer|H|water-outline|i
tile_regrouting|Tile Re-grouting & Repair|H|grid-outline|
wall_crack|Wall Crack Repair|H||i
leak_detection|Leak Detection|H|search-outline|i
door_repair|Door Repair & Hinges|H|enter-outline|sm
shelves_hanging|Shelves & Picture Hanging|H|image-outline|sm
furniture_assembly|Furniture Assembly|H|build-outline|sm
carport|Carport Installer|H|car-outline|li
burglar_alarm|Burglar Alarm Installer|H|notifications-outline|i
microwave_repair|Microwave Repair|A||sm
small_appliances|Blender & Small Appliance Repair|A||sm
inverter_repair|Inverter Repair|A|battery-charging-outline|i
inverter_battery|Inverter Battery Maintenance|A|battery-full-outline|s
stabilizer_ups|Stabilizer & UPS Repair|A|pulse-outline|s
home_theatre|Sound System & Home Theatre Repair|A|volume-high-outline|
game_console|Game Console Repair|A|game-controller-outline|sm
tablet_repair|Tablet & iPad Repair|A|tablet-portrait-outline|sm
software_install|Software Installation|A|download-outline|sm
data_recovery|Data Recovery|A|save-outline|c
it_support|IT Support|A|desktop-outline|c
pos_repair|POS Terminal Repair|A|card-outline|s
distribution_board|Distribution Board & Changeover|A|flash-outline|hi
gate_motor|Automatic Gate Motor|A|swap-horizontal-outline|i
access_control|Access Control & Biometrics|A|finger-print-outline|i
satellite_internet|Satellite Internet Setup|A|planet-outline|s
fibre_internet|Fibre Internet Installer|A|wifi-outline|s
solar_cleaning|Solar Panel Cleaning|A|sunny-outline|sm
solar_street_light|Solar Street Lights|A|sunny-outline|i
cold_room|Cold Room Installer|A|snow-outline|hli
industrial_machine|Industrial Machine Repair|A|cog-outline|i
sewing_machine_repair|Sewing Machine Repair|A||s
water_dispenser|Water Dispenser Repair|A|water-outline|s
brakes|Brake Specialist|V|stop-circle-outline|sm
gearbox|Gearbox & Transmission Repair|V|cog-outline|i
engine_overhaul|Engine Overhaul|V|cog-outline|li
car_battery|Car Battery Replacement|V|battery-full-outline|sm
wheel_alignment|Wheel Alignment & Balancing|V|aperture-outline|sm
car_upholstery|Car Upholstery & Seat Covers|V||
car_tint|Car Window Tinting|V|contrast-outline|s
car_key|Car Key Programming|V|key-outline|s
car_diagnostics|Car Diagnostics (Scan)|V|pulse-outline|sm
exhaust|Exhaust & Silencer Repair|V||s
radiator|Radiator Repair|V|thermometer-outline|s
suspension|Suspension & Shock Absorbers|V||i
windscreen|Windscreen Replacement|V|car-outline|s
car_inspection|Pre-Purchase Car Inspection|V|search-outline|sc
truck_mechanic|Truck & Trailer Mechanic|V|bus-outline|i
keke_repair|Keke (Tricycle) Repair|V||sm
car_audio|Car Audio & Screen Installer|V|musical-notes-outline|s
cng_conversion|CNG & Autogas Conversion|V|flame-outline|hi
car_papers|Vehicle Papers & Registration Agent|V|document-text-outline|c
window_cleaning|Window & Facade Cleaning|C|browsers-outline|h
mattress_cleaning|Mattress Cleaning|C|bed-outline|
kitchen_deep_clean|Kitchen Deep Clean|C|restaurant-outline|
move_cleaning|Move-In / Move-Out Cleaning|C|cube-outline|l
disinfection|Disinfection & Sanitisation|C|medkit-outline|
dry_cleaning|Dry Cleaning (Pick-up & Delivery)|C|shirt-outline|m
gateman|Gateman / Watchman|C|shield-outline|h
steward|Domestic Steward|C|home-outline|h
compound_cleaning|Compound Cleaning|C|leaf-outline|s
tree_felling|Tree Cutting & Felling|C|leaf-outline|h
lawn_mowing|Lawn Mowing|C|leaf-outline|sm
hedge_trimming|Hedge Trimming|C|cut-outline|s
rodent_control|Rodent Control|C|bug-outline|i
termite|Termite Treatment|C|bug-outline|i
bed_bugs|Bed Bug Treatment|C|bug-outline|i
house_sitter|House Sitter|C|home-outline|h
floor_polishing|Floor Scrubbing & Polishing|C|sparkles-outline|
aso_oke|Aso-Oke Weaver|F|grid-outline|
adire|Adire & Tie-Dye|F|color-fill-outline|
bead_maker|Bead Maker|F|ellipse-outline|
bridal_makeup|Bridal Makeup|F|brush-outline|
wig_maker|Wig Maker & Revamp|F|woman-outline|m
locs|Locs Stylist|F|woman-outline|
natural_hair|Natural Hair Specialist|F|woman-outline|
pedicure_manicure|Pedicure & Manicure|F|hand-left-outline|sm
home_spa|Home Spa|F|flower-outline|h
facial|Facial & Skin Care|F|happy-outline|sm
waxing|Waxing|F||sm
henna|Henna Artist|F|hand-right-outline|sm
tattoo|Tattoo Artist|F|brush-outline|h
piercing|Ear & Body Piercing|F||hs
shoe_shine|Shoe Cleaning & Shining|F|footsteps-outline|sm
bag_repair|Bag & Leather Repair|F|bag-outline|
leather_goods|Leather Bags & Sandals Maker|F|bag-handle-outline|
embroidery|Embroidery & Monogram|F|color-wand-outline|
alterations|Clothing Alterations|F|cut-outline|sm
native_wear|Native Wear Tailor (Agbada & Kaftan)|F|shirt-outline|
bridal_gown|Bridal Gown Designer|F|heart-outline|
personal_stylist|Personal Stylist|F|glasses-outline|c
kids_haircut|Kids’ Haircut|F|man-outline|sm
photo_booth|Photo Booth & 360 Camera|E|camera-outline|
event_rentals|Chairs, Tables & Canopies Rental|E|grid-outline|l
stage_lighting|Stage & Event Lighting|E|bulb-outline|h
event_generator|Event Generator Rental|E|battery-charging-outline|
event_security|Event Security / Bouncers|E|shield-outline|h
hypeman|Comedian / Hypeman|E|happy-outline|
talking_drummer|Talking Drummer|E|musical-notes-outline|
cultural_dancers|Cultural Dance Troupe|E|people-outline|
choir|Choir & Gospel Singers|E|people-outline|
kids_party|Kids’ Party Entertainer|E|happy-outline|
face_painter|Face Painter|E|color-palette-outline|s
balloon_artist|Balloon Artist|E|balloon-outline|
cocktail_bar|Cocktail & Mocktail Bar|E|wine-outline|
bartender|Bartender|E|wine-outline|
waiters|Waiters & Waitresses|E|people-outline|
wedding_planner|Wedding Planner|E|heart-outline|lc
alaga|Alaga (Traditional Wedding Host)|E|mic-outline|
souvenirs|Souvenirs & Gift Packaging|E|gift-outline|
live_streaming|Live Streaming|E|radio-outline|
music_producer|Music Producer|E|musical-notes-outline|
video_editor|Video Editor|E|film-outline|m
voice_over|Voice-Over Artist|E|mic-outline|s
product_photographer|Product Photographer|E|camera-outline|m
florist|Florist|E|flower-outline|
funeral_services|Funeral & Burial Services|E|flower-outline|l
maths_tutor|Maths Tutor|L|calculator-outline|hm
english_tutor|English Tutor|L|book-outline|hm
science_tutor|Science Tutor (Physics, Chemistry, Biology)|L|flask-outline|hm
exam_coaching|JAMB & WAEC Coaching|L|school-outline|hm
ielts|IELTS & TOEFL Coaching|L|globe-outline|
coding_teacher|Coding Teacher|L|code-slash-outline|
french_teacher|French Teacher|L|language-outline|
arabic_quran|Arabic & Qur’an Teacher|L|book-outline|h
local_languages|Yoruba, Igbo & Hausa Teacher|L|language-outline|
special_needs_tutor|Special Needs Tutor|L|heart-outline|h
early_years|Early Years Teacher|L|happy-outline|h
swimming_coach|Swimming Coach|L|water-outline|h
football_coach|Football Coach|L|football-outline|
yoga|Yoga Instructor|L|body-outline|sm
martial_arts|Martial Arts & Self-Defence|L|body-outline|
dance_instructor|Dance Instructor|L|musical-notes-outline|
life_coach|Life Coach|L|chatbubbles-outline|c
career_coach|CV & Career Coach|L|briefcase-outline|c
art_teacher|Art Teacher|L|color-palette-outline|
cooking_class|Baking & Cooking Classes|L|restaurant-outline|
sewing_class|Sewing Classes|L|cut-outline|
makeup_class|Makeup Classes|L|brush-outline|
computer_training|Computer Training|L|laptop-outline|
home_lab|Home Lab Sample Collection|M|flask-outline|h
home_doctor|Home Doctor Visit|M|medkit-outline|hc
midwife|Midwife / Doula|M|heart-outline|h
optician|Eye Test & Glasses|M|eye-outline|
elderly_companion|Companion for the Elderly|M|people-outline|h
post_surgery|Post-Surgery Carer|M|bandage-outline|h
counsellor|Counsellor / Therapist|M|chatbubbles-outline|hc
speech_therapist|Speech Therapist|M|chatbubble-ellipses-outline|hc
occupational_therapist|Occupational Therapist|M|accessibility-outline|hc
special_needs_carer|Special Needs Carer|M|accessibility-outline|h
first_aid|First Aid Training|M|medkit-outline|
mobility_aid|Wheelchair & Mobility Aid Repair|M|accessibility-outline|
medical_equipment|Medical Equipment Repair|M|pulse-outline|h
lactation|Lactation Consultant|M|heart-outline|c
omugwo|Postnatal Care (Omugwo Help)|M|heart-outline|h
nutritionist|Nutritionist / Dietitian|M|nutrition-outline|c
ambulance|Ambulance & Patient Transport|M|medkit-outline|h
suya|Suya & Grill Master|D|flame-outline|
bbq|Barbecue & Grill|D|bonfire-outline|
culinary|Culinary Specialist|D|restaurant-outline|lc
local_dishes|Local Dishes Cook (Soups & Swallow)|D|restaurant-outline|
party_jollof|Party Jollof (Big Pots)|D|restaurant-outline|l
pastries|Pastries & Snacks (Chin-chin, Puff-puff)|D|cafe-outline|m
fresh_juice|Smoothies & Fresh Juice|D|nutrition-outline|
local_drinks|Zobo, Kunu & Tigernut Drinks|D|beer-outline|
meal_prep|Weekly Meal Prep|D|fast-food-outline|
office_lunch|Office Lunch Delivery|D|fast-food-outline|m
butcher|Butcher|D|restaurant-outline|
fish_smoking|Fish Cleaning & Smoking|D|fish-outline|
grinding|Grinding Mill (Pepper, Beans, Yam)|D|cog-outline|sm
ice_cream|Ice Cream & Popcorn Stand|D|ice-cream-outline|
shawarma|Shawarma & Fast Food|D|fast-food-outline|
barista|Barista|D|cafe-outline|
dispatch_rider|Dispatch Rider|T|bicycle-outline|sm
haulage|Haulage & Truck Hire|T|bus-outline|l
interstate_moving|Interstate Moving|T|cube-outline|l
bus_hire|Bus Hire|T|bus-outline|
airport_pickup|Airport Pickup|T|airplane-outline|sm
chauffeur|Chauffeur|T|car-outline|h
keke_hire|Keke Hire|T||sm
boat_transport|Boat & Jetty Transport|T|boat-outline|h
waybill|Interstate Waybill|T|cube-outline|
clearing_agent|Clearing & Forwarding Agent|T|boat-outline|c
forklift|Forklift Operator|T||h
crane_hire|Crane Hire|T|construct-outline|hl
tipper|Tipper Truck Hire|T|bus-outline|l
water_tanker|Water Tanker Delivery|T|water-outline|
diesel_delivery|Diesel Delivery|T|flame-outline|h
gas_refill|Cooking Gas Refill & Delivery|T|flame-outline|hsm
warehouse_loaders|Warehouse Loaders|T|cube-outline|l
valet|Valet Parking|T|key-outline|h
school_run|School Run Driver|T|school-outline|h
tour_guide|Tour Guide|T|map-outline|
errands|Errand Runner|T|walk-outline|sm
personal_shopper|Personal Shopper|T|cart-outline|s
recycling|Recycling Pick-up|T|refresh-outline|s
poultry|Poultry Farm Hand|G|egg-outline|
fish_farming|Fish Farming (Catfish) Consultant|G|fish-outline|c
vet|Vet (Home Visit)|G|paw-outline|h
dog_trainer|Dog Trainer|G|paw-outline|
dog_walker|Dog Walker|G|paw-outline|sm
pet_sitter|Pet Sitter|G|paw-outline|
farm_labour|Farm Labourer|G|leaf-outline|l
tractor|Tractor Hire & Ploughing|G||l
agronomist|Agronomist & Soil Testing|G|flask-outline|c
greenhouse|Greenhouse Installer|G|leaf-outline|i
irrigation|Irrigation Installer|G|water-outline|i
piggery|Piggery Attendant|G|leaf-outline|
plant_nursery|Plant Nursery & Potted Plants|G|flower-outline|
tree_planting|Tree Planting|G|leaf-outline|
accountant|Accountant / Bookkeeper|O|calculator-outline|c
tax_consultant|Tax Consultant|O|receipt-outline|c
virtual_assistant|Virtual Assistant|O|headset-outline|
typing|Typing & Document Formatting|O|document-text-outline|m
data_entry|Data Entry|O|create-outline|
business_plan|Business Plan Writer|O|document-text-outline|c
cac_agent|CAC Business Registration Agent|O|business-outline|c
recruiter|Recruiter / HR Consultant|O|people-outline|c
brand_strategist|Brand Strategist|O|bulb-outline|c
ui_ux|UI/UX Designer|O|phone-portrait-outline|c
social_media|Social Media Manager|O|share-social-outline|c
digital_marketing|Digital Marketer|O|megaphone-outline|c
seo|SEO Specialist|O|search-outline|c
copywriter|Copywriter|O|create-outline|
proofreader|Proofreader & Editor|O|document-text-outline|
transcription|Transcription|O|text-outline|
pos_agent|POS Agent (Cash Withdrawal)|O|card-outline|hsm
lawyer|Lawyer|P|briefcase-outline|c
property_agent|Property Agent (House Hunting)|P|key-outline|c
facility_manager|Property & Facility Manager|P|business-outline|c
land_documents|Land Documents & C of O Agent|P|document-text-outline|c
notary|Notary Public & Affidavits|P|document-text-outline|s
visa_agent|Passport & Visa Agent|P|airplane-outline|c
insurance_agent|Insurance Agent|P|umbrella-outline|c
financial_adviser|Financial Adviser|P|wallet-outline|c
energy_audit|Energy Audit|P|flash-outline|c
hse_officer|HSE Safety Officer|P|shield-checkmark-outline|c
estate_valuer|Estate Surveyor & Valuer|P|home-outline|c
translator|Translator & Interpreter|P|language-outline|
bodyguard|Bodyguard / Close Protection|P|shield-outline|h
sofa_maker|Upholsterer (Sofa Making & Re-covering)|R|bed-outline|
cane_furniture|Bamboo & Cane Furniture|R|leaf-outline|
woodcarver|Wood Carver|R|hammer-outline|
potter|Potter & Ceramics|R|beaker-outline|
blacksmith|Blacksmith|R|hammer-outline|
goldsmith|Goldsmith|R|diamond-outline|
signage|Signage & Neon Signs|R|bulb-outline|i
sign_writer|Sign Writer|R|brush-outline|
picture_framing|Picture Framing|R|image-outline|s
key_cutting|Key Cutting|R|key-outline|sm
trophies|Trophies & Plaques|R|trophy-outline|
rubber_stamps|Rubber Stamps & Seals|R|document-outline|s
tarpaulin|Tarpaulin & Canopy Maker|R|umbrella-outline|
french_polish|French Polish & Furniture Finishing|R|color-fill-outline|
portrait_artist|Portrait Artist|R|color-palette-outline|
mural|Mural & Wall Art|R|color-palette-outline|
instrument_repair|Musical Instrument Repair|R|musical-note-outline|
watch_repair|Watch & Clock Repair|R|time-outline|s
jewellery_maker|Jewellery Maker|R|diamond-outline|
`;
