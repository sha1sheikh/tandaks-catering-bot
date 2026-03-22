export type MenuCategory = 'starters' | 'mains' | 'snacks' | 'desserts' | 'drinks';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string | null;
  price_per_head: number;   // GBP
  min_order_count: number;
  is_vegetarian: boolean;
  is_vegan: boolean;
  contains_gluten: boolean;
  contains_nuts: boolean;
  is_halal: boolean;
  is_available: boolean;
  sort_order: number;
}

export interface MenuPackage {
  id: string;
  name: string;
  description: string | null;
  price_per_head: number;   // GBP
  min_guests: number;
  max_guests: number | null;
  is_available: boolean;
  sort_order: number;
}

export interface SelectedMenuItem {
  menu_item_id: string;
  name: string;
  price_per_head: number;
}
