/**
 * Families of closely related trades, for "Can you also do these?" at skill
 * verification. Someone who does one trade in a family very often does the
 * others (rodent control → bed bugs, fumigation, termites). Hand-picked, so
 * suggestions are never a loose fit; a trade can sit in more than one family.
 * Trades in no family fall back to strong word matches (see tradeSearch.ts).
 */
export const TRADE_FAMILIES: string[][] = [
  // Cleaning
  ['cleaner', 'deep_cleaning', 'office_cleaning', 'move_cleaning', 'kitchen_deep_clean', 'window_cleaning', 'compound_cleaning', 'floor_polishing', 'disinfection', 'housekeeper', 'upholstery', 'mattress_cleaning', 'laundry'],
  ['upholstery', 'mattress_cleaning', 'car_upholstery', 'deep_cleaning', 'dry_cleaning', 'laundry'],
  ['laundry', 'dry_cleaning', 'housekeeper', 'steward', 'shoe_shine'],
  ['pool', 'swimming_pool_build', 'water_treatment', 'solar_cleaning'],
  // Pests
  ['rodent_control', 'fumigation', 'bed_bugs', 'termite', 'disinfection', 'insect_screen'],
  // Garden and outdoors
  ['gardener', 'lawn_mowing', 'hedge_trimming', 'tree_felling', 'tree_planting', 'plant_nursery', 'compound_cleaning', 'irrigation'],
  ['waste', 'recycling', 'septic', 'compound_cleaning'],
  // Home help and care
  ['nanny', 'early_years', 'house_sitter', 'housekeeper', 'school_run', 'kids_haircut'],
  ['caregiver', 'elderly_companion', 'home_nurse', 'post_surgery', 'special_needs_carer', 'mobility_aid', 'physio'],
  ['housekeeper', 'steward', 'gateman', 'house_sitter', 'errands', 'personal_shopper'],
  ['gateman', 'security_guard', 'event_security', 'bodyguard'],
  // Plumbing and water
  ['plumber', 'blocked_drain', 'toilet_repair', 'leak_detection', 'shower_bathtub', 'water_heater', 'water_tank', 'pumping_machine', 'borehole', 'tile_regrouting', 'septic'],
  ['borehole', 'pumping_machine', 'water_tank', 'water_treatment', 'water_tanker', 'irrigation'],
  // Electrical
  ['electrician', 'house_rewiring', 'distribution_board', 'lighting_install', 'ceiling_fan', 'meter_installer', 'electric_fence', 'burglar_alarm', 'smart_home', 'inverter_repair', 'solar_installer', 'lightning_arrestor', 'gate_motor'],
  ['solar_installer', 'inverter_repair', 'inverter_battery', 'solar_cleaning', 'solar_street_light', 'stabilizer_ups', 'energy_audit', 'generator_tech'],
  ['generator_tech', 'event_generator', 'stabilizer_ups', 'inverter_repair', 'diesel_delivery'],
  ['cctv', 'burglar_alarm', 'access_control', 'smart_lock', 'gate_motor', 'electric_fence', 'smart_home', 'network_tech'],
  // Woodwork, fitting and finishing
  ['carpenter', 'furniture_repair', 'furniture_assembly', 'kitchen_cabinets', 'wardrobes', 'door_repair', 'doors_windows', 'shelves_hanging', 'wood_vinyl_floor', 'staircase_rails', 'french_polish', 'sofa_maker'],
  ['handyman', 'furniture_assembly', 'shelves_hanging', 'tv_mounting', 'curtains', 'door_repair', 'ceiling_fan', 'insect_screen', 'smart_lock', 'tile_regrouting'],
  ['tv_mounting', 'curtains', 'shelves_hanging', 'wallpaper', 'lighting_install', 'dstv_installer'],
  ['locksmith', 'smart_lock', 'door_repair', 'car_key', 'key_cutting', 'burglary_proof'],
  ['glazier', 'glass_partition', 'doors_windows', 'insect_screen', 'windscreen'],
  ['painter', 'exterior_painting', 'wallpaper', 'plasterer', 'pop_ceiling', 'wall_crack', 'mural', 'waterproofing'],
  ['tiler', 'tile_regrouting', 'marble_granite', 'terrazzo_epoxy', 'interlock', 'mason', 'floor_polishing'],
  ['pop_ceiling', 'plasterer', 'painter', 'wallpaper', 'lighting_install', 'interior_designer'],
  ['interior_designer', 'curtains', 'wallpaper', 'pop_ceiling', 'kitchen_cabinets', 'wardrobes', 'lighting_install', 'decorator'],
  // Building
  ['mason', 'block_moulding', 'concrete_casting', 'iron_bender', 'plasterer', 'fence_wall', 'interlock', 'stone_cladding', 'wall_crack'],
  ['building_contractor', 'site_supervisor', 'mason', 'iron_bender', 'concrete_casting', 'scaffolding', 'quantity_surveyor', 'building_inspector'],
  ['architect', 'structural_engineer', 'plan_drafting', 'quantity_surveyor', 'land_surveyor', 'building_inspector', 'interior_designer'],
  ['roofer', 'stone_coated_roof', 'gutter', 'waterproofing', 'carport', 'lightning_arrestor'],
  ['welder', 'gate_fabrication', 'burglary_proof', 'staircase_rails', 'carport', 'blacksmith', 'fence_wall'],
  ['earth_moving', 'sand_granite', 'tipper', 'demolition', 'drainage', 'crane_hire', 'forklift'],
  ['fire_safety', 'hse_officer', 'first_aid', 'lightning_arrestor', 'burglar_alarm'],
  ['gas_installer', 'gas_refill', 'cooker_repair'],
  // Appliances
  ['ac_tech', 'fridge_tech', 'auto_ac', 'cold_room', 'water_dispenser'],
  ['fridge_tech', 'ac_tech', 'washing_machine', 'cooker_repair', 'microwave_repair', 'small_appliances', 'water_dispenser', 'cold_room', 'water_heater'],
  ['tv_tech', 'home_theatre', 'dstv_installer', 'satellite_internet', 'game_console', 'car_audio', 'tv_mounting'],
  ['phone_repair', 'tablet_repair', 'computer_repair', 'data_recovery', 'game_console', 'pos_repair'],
  ['industrial_machine', 'sewing_machine_repair', 'pumping_machine', 'generator_tech', 'pos_repair'],
  // IT
  ['it_support', 'computer_repair', 'network_tech', 'software_install', 'data_recovery', 'printer_tech', 'cctv', 'fibre_internet', 'satellite_internet', 'smart_home', 'access_control', 'pos_repair', 'tablet_repair', 'computer_training'],
  ['network_tech', 'fibre_internet', 'satellite_internet', 'cctv', 'access_control', 'it_support'],
  ['web_developer', 'ui_ux', 'seo', 'digital_marketing', 'coding_teacher', 'software_install', 'graphic_designer'],
  ['graphic_designer', 'ui_ux', 'brand_strategist', 'printing', 'signage', 'social_media', 'video_editor', 'souvenirs'],
  ['social_media', 'digital_marketing', 'seo', 'copywriter', 'brand_strategist', 'graphic_designer', 'video_editor'],
  ['copywriter', 'proofreader', 'transcription', 'translator', 'typing', 'virtual_assistant', 'data_entry'],
  ['accountant', 'tax_consultant', 'business_plan', 'cac_agent', 'financial_adviser', 'virtual_assistant'],
  // Auto
  ['mechanic', 'engine_overhaul', 'gearbox', 'brakes', 'suspension', 'exhaust', 'radiator', 'car_diagnostics', 'wheel_alignment', 'car_battery', 'auto_electrician', 'auto_ac', 'car_inspection', 'cng_conversion', 'truck_mechanic', 'keke_repair'],
  ['auto_electrician', 'car_diagnostics', 'car_battery', 'car_tracker', 'car_audio', 'car_key', 'auto_ac'],
  ['vulcanizer', 'wheel_alignment', 'suspension', 'brakes', 'towing'],
  ['panel_beater', 'car_detailing', 'windscreen', 'car_tint', 'car_upholstery'],
  ['car_wash', 'car_detailing', 'car_upholstery', 'car_tint', 'valet'],
  ['bike_repair', 'keke_repair', 'dispatch_rider', 'vulcanizer'],
  ['driver', 'chauffeur', 'airport_pickup', 'school_run', 'bus_hire', 'valet', 'driving_instructor', 'errands', 'tour_guide'],
  ['car_papers', 'car_inspection', 'car_tracker', 'insurance_agent'],
  // Moving and logistics
  ['movers', 'interstate_moving', 'haulage', 'furniture_assembly', 'move_cleaning', 'warehouse_loaders', 'tv_mounting'],
  ['dispatch_rider', 'waybill', 'errands', 'personal_shopper', 'gas_refill', 'diesel_delivery'],
  ['haulage', 'tipper', 'forklift', 'crane_hire', 'warehouse_loaders', 'clearing_agent', 'water_tanker'],
  // Fashion
  ['tailor', 'native_wear', 'alterations', 'bridal_gown', 'embroidery', 'aso_oke', 'adire', 'sewing_class', 'sewing_machine_repair'],
  ['cobbler', 'shoe_shine', 'bag_repair', 'leather_goods'],
  ['jeweller', 'jewellery_maker', 'bead_maker', 'goldsmith', 'watch_repair', 'piercing'],
  // Beauty
  ['hair_stylist', 'braider', 'locs', 'natural_hair', 'wig_maker', 'gele', 'kids_haircut', 'barber'],
  ['barber', 'kids_haircut', 'hair_stylist', 'locs'],
  ['makeup', 'bridal_makeup', 'gele', 'lash_brow', 'makeup_class', 'face_painter', 'henna', 'facial', 'nails'],
  ['nails', 'pedicure_manicure', 'lash_brow', 'waxing', 'henna', 'home_spa'],
  ['massage', 'home_spa', 'facial', 'waxing', 'pedicure_manicure', 'yoga', 'physio'],
  ['tattoo', 'piercing', 'henna', 'portrait_artist', 'mural'],
  ['personal_stylist', 'personal_shopper', 'gele'],
  // Events
  ['dj', 'mc', 'hypeman', 'sound_engineer', 'live_band', 'music_producer', 'stage_lighting', 'event_generator', 'talking_drummer', 'alaga'],
  ['mc', 'alaga', 'hypeman', 'dj', 'event_planner', 'cultural_dancers', 'kids_party'],
  ['photographer', 'videographer', 'drone', 'photo_booth', 'live_streaming', 'video_editor', 'product_photographer', 'picture_framing'],
  ['event_planner', 'wedding_planner', 'decorator', 'event_rentals', 'ushers', 'florist', 'souvenirs', 'balloon_artist', 'caterer', 'stage_lighting'],
  ['decorator', 'florist', 'balloon_artist', 'event_rentals', 'stage_lighting', 'interior_designer'],
  ['caterer', 'party_jollof', 'chef', 'culinary', 'local_dishes', 'pastries', 'baker', 'waiters', 'cocktail_bar', 'bartender', 'shawarma', 'suya', 'bbq', 'fresh_juice', 'ice_cream'],
  ['cocktail_bar', 'bartender', 'barista', 'waiters', 'fresh_juice', 'local_drinks'],
  ['ushers', 'waiters', 'event_security', 'steward'],
  ['live_band', 'choir', 'talking_drummer', 'music_teacher', 'instrument_repair', 'cultural_dancers'],
  ['kids_party', 'face_painter', 'balloon_artist', 'photo_booth', 'baker', 'cultural_dancers'],
  ['printing', 'signage', 'sign_writer', 'souvenirs', 'tarpaulin', 'rubber_stamps', 'trophies'],
  ['funeral_services', 'event_rentals', 'caterer', 'choir', 'florist', 'ushers'],
  // Food
  ['chef', 'culinary', 'local_dishes', 'meal_prep', 'office_lunch', 'party_jollof', 'cooking_class', 'caterer', 'pastries'],
  ['baker', 'pastries', 'ice_cream', 'caterer', 'cooking_class'],
  ['suya', 'bbq', 'shawarma', 'butcher', 'fish_smoking'],
  ['grinding', 'local_drinks', 'fresh_juice', 'fish_smoking'],
  // Lessons
  ['tutor', 'maths_tutor', 'english_tutor', 'science_tutor', 'exam_coaching', 'early_years', 'special_needs_tutor', 'french_teacher', 'local_languages', 'arabic_quran', 'ielts', 'coding_teacher'],
  ['fitness', 'yoga', 'martial_arts', 'dance_instructor', 'swimming_coach', 'football_coach', 'nutritionist'],
  ['music_teacher', 'live_band', 'choir', 'instrument_repair', 'dance_instructor'],
  ['life_coach', 'career_coach', 'counsellor', 'recruiter'],
  ['art_teacher', 'portrait_artist', 'mural', 'face_painter', 'woodcarver', 'potter'],
  // Health
  ['home_nurse', 'home_doctor', 'home_lab', 'post_surgery', 'midwife', 'first_aid', 'ambulance', 'medical_equipment'],
  ['midwife', 'lactation', 'omugwo', 'nanny', 'home_nurse'],
  ['physio', 'occupational_therapist', 'speech_therapist', 'special_needs_carer', 'mobility_aid', 'massage'],
  // Animals and farming
  ['pet_care', 'dog_walker', 'pet_sitter', 'dog_trainer', 'vet'],
  ['poultry', 'piggery', 'fish_farming', 'farm_labour', 'agronomist', 'vet'],
  ['farm_labour', 'tractor', 'irrigation', 'greenhouse', 'agronomist', 'plant_nursery'],
  // Property and professional
  ['property_agent', 'land_documents', 'estate_valuer', 'facility_manager', 'land_surveyor', 'lawyer'],
  ['lawyer', 'notary', 'land_documents', 'cac_agent', 'translator'],
  ['visa_agent', 'translator', 'tour_guide', 'airport_pickup', 'ielts'],
  ['facility_manager', 'hse_officer', 'fire_safety', 'security_guard', 'energy_audit'],
  // Crafts
  ['sofa_maker', 'cane_furniture', 'furniture_repair', 'french_polish', 'upholstery', 'car_upholstery'],
  ['woodcarver', 'potter', 'blacksmith', 'portrait_artist', 'picture_framing', 'mural'],
  ['watch_repair', 'jeweller', 'instrument_repair', 'phone_repair'],
  ['voice_over', 'mc', 'music_producer', 'video_editor', 'sound_engineer'],
  ['keke_hire', 'keke_repair', 'bus_hire', 'dispatch_rider'],
  ['pos_agent', 'pos_repair'],
  ['optician', 'home_doctor', 'home_lab'],
  ['boat_transport', 'tour_guide', 'bus_hire'],
];
