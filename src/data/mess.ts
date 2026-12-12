/**
 * Editable sample hostel mess menu (Monday = 0 … Sunday = 6).
 * To be replaced by database records or automated extraction later.
 */
export type MealKey = 'breakfast' | 'lunch' | 'dinner'

export interface MealInfo {
  key: MealKey
  label: string
  start: string
  end: string
}

export const MEALS: MealInfo[] = [
  { key: 'breakfast', label: 'Breakfast', start: '07:30', end: '09:30' },
  { key: 'lunch', label: 'Lunch', start: '12:30', end: '14:30' },
  { key: 'dinner', label: 'Dinner', start: '19:30', end: '21:30' },
]

export interface MenuItem {
  name: string
  note?: string
}

export type DayMenu = Record<MealKey, MenuItem[]>

const i = (name: string, note?: string): MenuItem => ({ name, note })

export const MESS_MENU: DayMenu[] = [
  {
    breakfast: [i('Aloo Paratha', 'with curd'), i('Boiled Eggs'), i('Bread, Butter & Jam'), i('Tea / Coffee / Milk')],
    lunch: [i('Steamed Rice'), i('Arhar Dal'), i('Bhindi Fry'), i('Chapati'), i('Salad & Pickle'), i('Buttermilk')],
    dinner: [i('Jeera Rice'), i('Rajma Masala'), i('Mix Veg'), i('Chapati'), i('Gulab Jamun', 'dessert')],
  },
  {
    breakfast: [i('Poha', 'with sev & lemon'), i('Banana'), i('Bread & Butter'), i('Tea / Coffee / Milk')],
    lunch: [i('Steamed Rice'), i('Sambar'), i('Cabbage Poriyal'), i('Chapati'), i('Curd'), i('Papad')],
    dinner: [i('Veg Pulao'), i('Paneer Butter Masala'), i('Dal Tadka'), i('Chapati'), i('Fruit Custard', 'dessert')],
  },
  {
    breakfast: [i('Idli & Vada'), i('Coconut Chutney'), i('Sambar'), i('Tea / Coffee / Milk')],
    lunch: [i('Steamed Rice'), i('Kadhi Pakora'), i('Aloo Gobi'), i('Chapati'), i('Salad'), i('Lassi')],
    dinner: [i('Steamed Rice'), i('Egg Curry', 'paneer option available'), i('Moong Dal'), i('Chapati'), i('Kheer', 'dessert')],
  },
  {
    breakfast: [i('Upma'), i('Boiled Eggs'), i('Bread, Butter & Jam'), i('Tea / Coffee / Milk')],
    lunch: [i('Lemon Rice'), i('Chana Masala'), i('Beetroot Poriyal'), i('Chapati'), i('Curd'), i('Pickle')],
    dinner: [i('Fried Rice'), i('Veg Manchurian'), i('Dal Fry'), i('Chapati'), i('Ice Cream', 'dessert')],
  },
  {
    breakfast: [i('Masala Dosa'), i('Tomato Chutney'), i('Sambar'), i('Tea / Coffee / Milk')],
    lunch: [i('Steamed Rice'), i('Dal Makhani'), i('Baingan Bharta'), i('Chapati'), i('Salad'), i('Buttermilk')],
    dinner: [i('Veg Biryani'), i('Chicken Curry', 'paneer option available'), i('Raita'), i('Chapati'), i('Halwa', 'dessert')],
  },
  {
    breakfast: [i('Puri Bhaji'), i('Sprouts Salad'), i('Bread & Butter'), i('Tea / Coffee / Milk')],
    lunch: [i('Steamed Rice'), i('Rasam'), i('Soya Chunk Curry'), i('Chapati'), i('Curd'), i('Papad')],
    dinner: [i('Khichdi'), i('Kadhi'), i('Aloo Jeera'), i('Chapati'), i('Fruits')],
  },
  {
    breakfast: [i('Chole Bhature'), i('Boiled Eggs'), i('Cornflakes & Milk'), i('Tea / Coffee')],
    lunch: [i('Veg Biryani', 'Sunday special'), i('Paneer Do Pyaza'), i('Mirchi Ka Salan'), i('Raita'), i('Gulab Jamun')],
    dinner: [i('Steamed Rice'), i('Dal Tadka'), i('Mix Veg'), i('Chapati'), i('Rasmalai', 'dessert')],
  },
]
