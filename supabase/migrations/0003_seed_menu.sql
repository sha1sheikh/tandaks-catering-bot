-- Tandak's Catering — Indian Street Food Menu (GBP pricing, UK market)

INSERT INTO menu_items (name, category, description, price_per_head, is_vegetarian, is_vegan, contains_nuts, is_halal, sort_order) VALUES
-- STARTERS / CHAAT
('Pani Puri Station',    'starters', 'Live station: crispy puris with 4 flavoured waters, tamarind & mint chutneys',   4.50, true,  true,  false, true,  1),
('Dahi Puri',            'starters', 'Crispy puris filled with sweetened yoghurt, pomegranate & chutneys',              3.50, true,  false, false, true,  2),
('Sev Puri',             'starters', 'Flat puris topped with potatoes, raw mango chutney and fine sev',                 3.00, true,  true,  false, true,  3),
('Bhel Puri',            'starters', 'Puffed rice tossed with vegetables, tamarind chutney and fresh herbs',            3.00, true,  true,  false, true,  4),
('Aloo Tikki Chaat',     'starters', 'Crispy potato patties with chickpea ragda, yoghurt and chutneys',                 4.00, true,  false, false, true,  5),
('Samosa Chaat',         'starters', 'Crushed samosas layered with chickpeas, yoghurt and three chutneys',              4.00, true,  false, false, true,  6),
('Papdi Chaat',          'starters', 'Crispy wafers with boiled potato, chickpeas, yoghurt and sweet tamarind chutney', 3.50, true,  false, false, true,  7),
('Ragda Pattice',        'starters', 'White peas curry topped with potato patties and spiced chutneys',                 4.50, true,  false, false, true,  8),
('Kachori Chaat',        'starters', 'Flaky lentil-stuffed pastries with tangy toppings',                              4.00, true,  false, false, true,  9),

-- MAINS
('Pav Bhaji',            'mains', 'Spiced mixed vegetable mash served with buttered, toasted pav rolls',               6.00, true,  false, false, true,  1),
('Vada Pav',             'mains', 'Mumbai-style potato fritter burger with green chutney — the Indian slider',          4.50, true,  true,  false, true,  2),
('Misal Pav',            'mains', 'Fiery sprouted moth bean curry with farsan topping and crusty pav',                  5.50, true,  true,  false, true,  3),
('Chole Bhature',        'mains', 'Slow-cooked spiced chickpea curry with deep-fried fluffy bhature bread',             6.50, true,  true,  false, true,  4),
('Lamb Keema Pav',       'mains', 'Spiced minced lamb with peas, served in soft pav rolls',                             8.00, false, false, false, true,  5),
('Chicken Tikka Wrap',   'mains', 'Tandoor-marinated chicken tikka in a roomali roti wrap with mint raita',             8.50, false, false, false, true,  6),
('Dal Makhani',          'mains', 'Creamy slow-cooked black lentils with butter and fenugreek, served with rice',       6.00, true,  false, false, true,  7),
('Paneer Tikka',         'mains', 'Chargrilled cottage cheese with peppers and onion in tandoori marinade',             7.00, true,  false, false, true,  8),

-- SNACKS / SIDES
('Dabeli',               'snacks', 'Kutchi-style sweet-spicy potato burger with pomegranate, peanuts and sev',          3.50, true,  false, true,  true,  1),
('Corn Chaat',           'snacks', 'Sweet corn kernels tossed with masala, lemon and fresh coriander',                  3.00, true,  true,  false, true,  2),
('Bread Pakora',         'snacks', 'Stuffed bread fritters with spiced potato filling and green chutney',               3.50, true,  false, false, true,  3),
('Onion Bhaji',          'snacks', 'Crispy fried onion fritters with cumin and green chillies',                         3.00, true,  true,  false, true,  4),
('Masala Papad',         'snacks', 'Roasted poppadums topped with diced tomatoes, onion and coriander',                 2.50, true,  true,  false, true,  5),

-- DESSERTS
('Kulfi Falooda',        'desserts', 'Traditional Indian ice cream on a stick with rose falooda — live station',        4.00, true,  false, false, true,  1),
('Gulab Jamun',          'desserts', 'Soft milk-solid dumplings in warm rose sugar syrup — served in cups',             3.00, true,  false, false, true,  2),
('Jalebi',               'desserts', 'Crispy spiral sweets soaked in saffron sugar syrup — freshly fried',              3.00, true,  false, false, true,  3),
('Gajar Ka Halwa',       'desserts', 'Slow-cooked carrot pudding with cardamom, ghee and cashews',                      3.50, true,  false, true,  true,  4),
('Ras Malai',            'desserts', 'Chilled sponge cheese dumplings in sweetened, cardamom-scented milk',             4.00, true,  false, false, true,  5),

-- DRINKS
('Masala Chai Station',  'drinks', 'Live cutting chai station — ginger, cardamom and Assam tea blend',                  2.00, true,  true,  false, true,  1),
('Mango Lassi',          'drinks', 'Chilled yoghurt smoothie blended with Alphonso mango pulp',                         3.00, true,  false, false, true,  2),
('Nimbu Pani',           'drinks', 'Fresh lemon water with black salt and roasted cumin — still or sparkling',          2.00, true,  true,  false, true,  3),
('Thandai',              'drinks', 'Chilled rose and almond milk drink with saffron — Holi festival special',           3.50, true,  false, true,  true,  4),
('Aam Panna',            'drinks', 'Raw green mango cooler with cumin and black salt — naturally cooling',              2.50, true,  true,  false, true,  5);

-- ─── PACKAGES ───────────────────────────────────────────────────────────────

INSERT INTO menu_packages (name, description, price_per_head, min_guests, sort_order) VALUES
(
  'Chaat Carnival',
  '6 chaat stations + 2 desserts + masala chai. Perfect for evening garden parties and birthday celebrations.',
  18.00,
  30,
  1
),
(
  'Street Food Feast',
  '4 starters + 3 mains + 2 snacks + 2 desserts + chai and lassi bar. Our most popular package for weddings and large events.',
  28.00,
  50,
  2
),
(
  'Premium Banquet',
  'Full spread: 5 starters + 4 mains + 3 snacks + 3 desserts + full drinks station. For weddings and premium corporate events.',
  42.00,
  80,
  3
);
