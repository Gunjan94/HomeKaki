import type { Category } from './categories';

/**
 * D6 — curated grocery-name dictionary. Human translations beat machine translation for short,
 * ambiguous product names ("chye sim", "batang", "ikan bilis"), so item names are looked up here first.
 */
export type DictLang = 'en' | 'zh-Hans' | 'id' | 'ms';

export interface GroceryEntry {
  readonly key: string;
  readonly category: Category;
  readonly names: Readonly<Partial<Record<DictLang, string>>> & { readonly en: string };
  readonly aliases: readonly string[];
}

const e = (
  key: string, category: Category, en: string, zh: string, id: string, ms: string | null, aliases: readonly string[] = [],
): GroceryEntry => ({ key, category, names: ms ? { en, 'zh-Hans': zh, id, ms } : { en, 'zh-Hans': zh, id }, aliases });

export const GROCERY_DICTIONARY: readonly GroceryEntry[] = [
  // vegetables & fruit
  e('bokChoy', 'vegetables', 'Bok choy', '小白菜', 'Sawi sendok', null, ['pak choy', 'pak choi', 'bak choy']),
  e('choySum', 'vegetables', 'Chye sim', '菜心', 'Sawi hijau', 'Sawi hijau', ['choy sum', 'cai xin', 'caixin']),
  e('kailan', 'vegetables', 'Kai lan', '芥兰', 'Kailan', 'Kailan', ['chinese broccoli', 'gai lan', 'kailan']),
  e('kangkong', 'vegetables', 'Kangkong', '空心菜', 'Kangkung', 'Kangkung', ['water spinach', 'morning glory']),
  e('spinach', 'vegetables', 'Spinach', '菠菜', 'Bayam', 'Bayam'),
  e('cabbage', 'vegetables', 'Cabbage', '包菜', 'Kubis', 'Kobis', ['round cabbage']),
  e('napaCabbage', 'vegetables', 'Chinese cabbage', '大白菜', 'Sawi putih', 'Kobis cina', ['napa cabbage', 'wong bok']),
  e('broccoli', 'vegetables', 'Broccoli', '西兰花', 'Brokoli', 'Brokoli'),
  e('cauliflower', 'vegetables', 'Cauliflower', '花椰菜', 'Kembang kol', 'Kubis bunga'),
  e('carrot', 'vegetables', 'Carrot', '胡萝卜', 'Wortel', 'Lobak merah'),
  e('potato', 'vegetables', 'Potato', '马铃薯', 'Kentang', 'Ubi kentang', ['potatoes']),
  e('sweetPotato', 'vegetables', 'Sweet potato', '番薯', 'Ubi jalar', 'Keledek', ['sweet potatoes']),
  e('onion', 'vegetables', 'Onion', '洋葱', 'Bawang bombay', 'Bawang besar', ['big onion', 'yellow onion']),
  e('shallot', 'vegetables', 'Shallots', '红葱头', 'Bawang merah', 'Bawang merah', ['shallot', 'small onion']),
  e('garlic', 'vegetables', 'Garlic', '蒜头', 'Bawang putih', 'Bawang putih'),
  e('ginger', 'vegetables', 'Ginger', '姜', 'Jahe', 'Halia'),
  e('springOnion', 'vegetables', 'Spring onion', '葱', 'Daun bawang', 'Daun bawang', ['scallion', 'green onion']),
  e('coriander', 'vegetables', 'Coriander', '香菜', 'Daun ketumbar', 'Daun ketumbar', ['cilantro', 'chinese parsley']),
  e('chilli', 'vegetables', 'Red chilli', '红辣椒', 'Cabai merah', 'Cili merah', ['chilli', 'chili', 'red chili']),
  e('chilliPadi', 'vegetables', 'Chilli padi', '小辣椒', 'Cabai rawit', 'Cili padi', ['bird eye chilli', 'chili padi']),
  e('tomato', 'vegetables', 'Tomato', '番茄', 'Tomat', 'Tomato', ['tomatoes']),
  e('cucumber', 'vegetables', 'Cucumber', '黄瓜', 'Mentimun', 'Timun', ['timun']),
  e('brinjal', 'vegetables', 'Brinjal', '茄子', 'Terong', 'Terung', ['eggplant', 'aubergine']),
  e('ladysFinger', 'vegetables', "Lady's finger", '羊角豆', 'Okra', 'Bendi', ['okra', 'ladies finger']),
  e('longBeans', 'vegetables', 'Long beans', '长豆', 'Kacang panjang', 'Kacang panjang', ['long bean']),
  e('frenchBeans', 'vegetables', 'French beans', '四季豆', 'Buncis', 'Kacang buncis', ['french bean']),
  e('beanSprouts', 'vegetables', 'Bean sprouts', '豆芽', 'Tauge', 'Taugeh', ['taugeh', 'tauge']),
  e('bitterGourd', 'vegetables', 'Bitter gourd', '苦瓜', 'Pare', 'Peria', ['bitter melon']),
  e('pumpkin', 'vegetables', 'Pumpkin', '南瓜', 'Labu kuning', 'Labu'),
  e('corn', 'vegetables', 'Corn', '玉米', 'Jagung', 'Jagung', ['sweet corn']),
  e('mushroom', 'vegetables', 'Mushrooms', '蘑菇', 'Jamur', 'Cendawan', ['button mushroom']),
  e('shiitake', 'vegetables', 'Shiitake mushrooms', '香菇', 'Jamur shiitake', 'Cendawan shiitake', ['shiitake']),
  e('lettuce', 'vegetables', 'Lettuce', '生菜', 'Selada', 'Salad'),
  e('lemongrass', 'vegetables', 'Lemongrass', '香茅', 'Serai', 'Serai', ['serai']),
  e('pandan', 'vegetables', 'Pandan leaves', '斑兰叶', 'Daun pandan', 'Daun pandan', ['pandan']),
  e('curryLeaves', 'vegetables', 'Curry leaves', '咖喱叶', 'Daun kari', 'Daun kari'),
  e('radish', 'vegetables', 'White radish', '白萝卜', 'Lobak', 'Lobak putih', ['daikon', 'radish']),
  e('tofu', 'vegetables', 'Tofu', '豆腐', 'Tahu', 'Tauhu', ['beancurd', 'bean curd', 'tauhu']),
  e('banana', 'vegetables', 'Bananas', '香蕉', 'Pisang', 'Pisang', ['banana']),
  e('apple', 'vegetables', 'Apples', '苹果', 'Apel', 'Epal', ['apple']),
  e('orange', 'vegetables', 'Oranges', '橙', 'Jeruk', 'Oren', ['orange']),
  e('papaya', 'vegetables', 'Papaya', '木瓜', 'Pepaya', 'Betik'),
  e('watermelon', 'vegetables', 'Watermelon', '西瓜', 'Semangka', 'Tembikai'),
  e('lime', 'vegetables', 'Lime', '青柠', 'Jeruk nipis', 'Limau nipis', ['limes']),
  e('calamansi', 'vegetables', 'Calamansi', '酸柑', 'Jeruk kalamansi', 'Limau kasturi', ['kalamansi', 'lime kasturi']),
  e('lemon', 'vegetables', 'Lemon', '柠檬', 'Lemon', 'Lemon', ['lemons']),
  e('grapes', 'vegetables', 'Grapes', '葡萄', 'Anggur', 'Anggur'),
  e('mango', 'vegetables', 'Mango', '芒果', 'Mangga', 'Mangga', ['mangoes']),
  e('pear', 'vegetables', 'Pears', '梨', 'Pir', 'Pear', ['pear']),
  e('avocado', 'vegetables', 'Avocado', '牛油果', 'Alpukat', 'Avokado'),
  // meat, fish & eggs
  e('chicken', 'meatFish', 'Chicken', '鸡肉', 'Ayam', 'Ayam', ['whole chicken']),
  e('chickenWings', 'meatFish', 'Chicken wings', '鸡翅', 'Sayap ayam', 'Kepak ayam'),
  e('chickenThigh', 'meatFish', 'Chicken thigh', '鸡腿肉', 'Paha ayam', 'Peha ayam', ['chicken thighs']),
  e('chickenBreast', 'meatFish', 'Chicken breast', '鸡胸肉', 'Dada ayam', 'Dada ayam'),
  e('pork', 'meatFish', 'Pork', '猪肉', 'Daging babi', 'Daging babi'),
  e('porkBelly', 'meatFish', 'Pork belly', '五花肉', 'Samcan babi', null, ['sam chan bak']),
  e('mincedPork', 'meatFish', 'Minced pork', '猪肉碎', 'Daging babi cincang', 'Daging babi kisar'),
  e('porkRibs', 'meatFish', 'Pork ribs', '排骨', 'Iga babi', null, ['spare ribs']),
  e('beef', 'meatFish', 'Beef', '牛肉', 'Daging sapi', 'Daging lembu'),
  e('mincedBeef', 'meatFish', 'Minced beef', '牛肉碎', 'Daging sapi giling', 'Daging lembu kisar', ['ground beef']),
  e('mutton', 'meatFish', 'Mutton', '羊肉', 'Daging kambing', 'Daging kambing', ['lamb']),
  e('duck', 'meatFish', 'Duck', '鸭肉', 'Bebek', 'Itik'),
  e('fish', 'meatFish', 'Fish', '鱼', 'Ikan', 'Ikan'),
  e('salmon', 'meatFish', 'Salmon', '三文鱼', 'Ikan salmon', 'Ikan salmon'),
  e('pomfret', 'meatFish', 'Pomfret', '鲳鱼', 'Ikan bawal', 'Ikan bawal'),
  e('threadfin', 'meatFish', 'Threadfin', '午鱼', 'Ikan kurau', 'Ikan kurau', ['ikan kurau', 'kurau']),
  e('spanishMackerel', 'meatFish', 'Batang fish', '马鲛鱼', 'Ikan tenggiri', 'Ikan tenggiri', ['batang', 'spanish mackerel', 'tenggiri']),
  e('seaBass', 'meatFish', 'Sea bass', '金目鲈', 'Ikan kakap putih', 'Ikan siakap', ['barramundi', 'siakap']),
  e('prawns', 'meatFish', 'Prawns', '虾', 'Udang', 'Udang', ['prawn', 'shrimp', 'shrimps']),
  e('squid', 'meatFish', 'Squid', '苏东', 'Cumi-cumi', 'Sotong', ['sotong']),
  e('crab', 'meatFish', 'Crab', '螃蟹', 'Kepiting', 'Ketam', ['crabs']),
  e('clams', 'meatFish', 'Clams', '啦啦', 'Kerang', 'Kerang', ['lala']),
  e('fishBalls', 'meatFish', 'Fish balls', '鱼丸', 'Bakso ikan', 'Bebola ikan', ['fishball', 'fishballs']),
  e('eggs', 'meatFish', 'Eggs', '鸡蛋', 'Telur', 'Telur', ['egg', 'chicken eggs']),
  e('sausages', 'meatFish', 'Sausages', '香肠', 'Sosis', 'Sosej', ['sausage', 'hotdog']),
  e('bacon', 'meatFish', 'Bacon', '培根', 'Bacon', null),
  // dry goods, staples, sauces, dairy & drinks
  e('rice', 'dryGoods', 'Rice', '米', 'Beras', 'Beras', ['white rice', 'jasmine rice']),
  e('brownRice', 'dryGoods', 'Brown rice', '糙米', 'Beras merah', 'Beras perang'),
  e('noodles', 'dryGoods', 'Noodles', '面条', 'Mi', 'Mi', ['mee', 'egg noodles']),
  e('beeHoon', 'dryGoods', 'Bee hoon', '米粉', 'Bihun', 'Bihun', ['rice vermicelli', 'vermicelli', 'mee hoon']),
  e('kwayTeow', 'dryGoods', 'Kway teow', '粿条', 'Kwetiau', 'Kuey teow', ['kuey teow', 'flat rice noodles']),
  e('instantNoodles', 'dryGoods', 'Instant noodles', '方便面', 'Mi instan', 'Mi segera', ['maggi', 'indomie']),
  e('pasta', 'dryGoods', 'Pasta', '意大利面', 'Pasta', 'Pasta', ['spaghetti']),
  e('bread', 'dryGoods', 'Bread', '面包', 'Roti', 'Roti', ['white bread', 'wholemeal bread']),
  e('flour', 'dryGoods', 'Plain flour', '面粉', 'Tepung terigu', 'Tepung gandum', ['flour']),
  e('cornFlour', 'dryGoods', 'Corn flour', '玉米粉', 'Tepung maizena', 'Tepung jagung', ['cornstarch', 'corn starch']),
  e('sugar', 'dryGoods', 'Sugar', '糖', 'Gula', 'Gula'),
  e('salt', 'dryGoods', 'Salt', '盐', 'Garam', 'Garam'),
  e('cookingOil', 'dryGoods', 'Cooking oil', '食用油', 'Minyak goreng', 'Minyak masak', ['oil', 'vegetable oil']),
  e('sesameOil', 'dryGoods', 'Sesame oil', '麻油', 'Minyak wijen', 'Minyak bijan'),
  e('soySauce', 'dryGoods', 'Light soy sauce', '生抽', 'Kecap asin', 'Kicap cair', ['soy sauce', 'soya sauce', 'light soya sauce']),
  e('darkSoySauce', 'dryGoods', 'Dark soy sauce', '老抽', 'Kecap hitam', 'Kicap pekat', ['dark soya sauce']),
  e('oysterSauce', 'dryGoods', 'Oyster sauce', '蚝油', 'Saus tiram', 'Sos tiram'),
  e('chilliSauce', 'dryGoods', 'Chilli sauce', '辣椒酱', 'Saus sambal', 'Sos cili', ['chili sauce']),
  e('ketchup', 'dryGoods', 'Tomato ketchup', '番茄酱', 'Saus tomat', 'Sos tomato', ['ketchup', 'tomato sauce']),
  e('vinegar', 'dryGoods', 'Vinegar', '醋', 'Cuka', 'Cuka'),
  e('belacan', 'dryGoods', 'Belacan', '峇拉煎', 'Terasi', 'Belacan', ['shrimp paste']),
  e('curryPowder', 'dryGoods', 'Curry powder', '咖喱粉', 'Bubuk kari', 'Serbuk kari'),
  e('turmeric', 'dryGoods', 'Turmeric powder', '黄姜粉', 'Kunyit bubuk', 'Serbuk kunyit', ['turmeric']),
  e('pepper', 'dryGoods', 'Pepper', '胡椒粉', 'Merica', 'Lada', ['white pepper', 'black pepper']),
  e('tamarind', 'dryGoods', 'Tamarind', '罗望子', 'Asam jawa', 'Asam jawa', ['assam', 'asam']),
  e('coconutMilk', 'dryGoods', 'Coconut milk', '椰浆', 'Santan', 'Santan', ['santan']),
  e('anchovies', 'dryGoods', 'Ikan bilis', '江鱼仔', 'Ikan teri', 'Ikan bilis', ['anchovies', 'dried anchovies']),
  e('driedShrimp', 'dryGoods', 'Dried shrimp', '虾米', 'Ebi', 'Udang kering', ['hae bee', 'ebi']),
  e('peanuts', 'dryGoods', 'Peanuts', '花生', 'Kacang tanah', 'Kacang tanah', ['groundnuts']),
  e('redBeans', 'dryGoods', 'Red beans', '红豆', 'Kacang merah', 'Kacang merah', ['adzuki beans']),
  e('mungBeans', 'dryGoods', 'Mung beans', '绿豆', 'Kacang hijau', 'Kacang hijau'),
  e('cannedTuna', 'dryGoods', 'Canned tuna', '金枪鱼罐头', 'Tuna kaleng', 'Tuna dalam tin', ['tuna']),
  e('luncheonMeat', 'dryGoods', 'Luncheon meat', '午餐肉', 'Daging kornet', 'Daging dalam tin', ['spam']),
  e('bakedBeans', 'dryGoods', 'Baked beans', '焗豆', 'Kacang panggang', null),
  e('milk', 'dryGoods', 'Fresh milk', '鲜奶', 'Susu segar', 'Susu segar', ['milk']),
  e('butter', 'dryGoods', 'Butter', '牛油', 'Mentega', 'Mentega'),
  e('cheese', 'dryGoods', 'Cheese', '芝士', 'Keju', 'Keju', ['cheese slices']),
  e('yoghurt', 'dryGoods', 'Yoghurt', '酸奶', 'Yoghurt', 'Dadih', ['yogurt']),
  e('oats', 'dryGoods', 'Oats', '燕麦', 'Oat', 'Oat', ['oatmeal', 'rolled oats']),
  e('cereal', 'dryGoods', 'Breakfast cereal', '麦片', 'Sereal', 'Bijirin', ['cereal', 'cornflakes']),
  e('coffee', 'dryGoods', 'Coffee', '咖啡', 'Kopi', 'Kopi', ['kopi', 'coffee powder']),
  e('tea', 'dryGoods', 'Tea', '茶', 'Teh', 'Teh', ['teh', 'tea bags']),
  e('milo', 'dryGoods', 'Milo', '美禄', 'Milo', 'Milo'),
  e('mineralWater', 'dryGoods', 'Mineral water', '矿泉水', 'Air mineral', 'Air mineral', ['bottled water', 'water']),
  e('honey', 'dryGoods', 'Honey', '蜂蜜', 'Madu', 'Madu'),
  e('kaya', 'dryGoods', 'Kaya', '咖椰', 'Selai kaya', 'Kaya', ['kaya jam', 'coconut jam']),
  e('peanutButter', 'dryGoods', 'Peanut butter', '花生酱', 'Selai kacang', 'Mentega kacang'),
  e('biscuits', 'dryGoods', 'Biscuits', '饼干', 'Biskuit', 'Biskut', ['crackers', 'cookies']),
  // household
  e('dishwashingLiquid', 'household', 'Dishwashing liquid', '洗洁精', 'Sabun cuci piring', 'Sabun pencuci pinggan', ['dish soap', 'dishwashing soap']),
  e('laundryDetergent', 'household', 'Laundry detergent', '洗衣液', 'Deterjen', 'Detergen', ['detergent', 'washing powder']),
  e('fabricSoftener', 'household', 'Fabric softener', '柔顺剂', 'Pelembut pakaian', 'Pelembut fabrik', ['softener']),
  e('bleach', 'household', 'Bleach', '漂白水', 'Pemutih', 'Peluntur', ['clorox']),
  e('toiletPaper', 'household', 'Toilet paper', '卫生纸', 'Tisu toilet', 'Tisu tandas', ['toilet roll', 'toilet tissue']),
  e('tissues', 'household', 'Facial tissue', '纸巾', 'Tisu', 'Tisu', ['tissue', 'tissues', 'tissue paper']),
  e('kitchenTowel', 'household', 'Kitchen towel', '厨房纸巾', 'Tisu dapur', 'Tisu dapur', ['paper towel']),
  e('trashBags', 'household', 'Trash bags', '垃圾袋', 'Kantong sampah', 'Beg sampah', ['garbage bags', 'rubbish bags', 'bin bags']),
  e('floorCleaner', 'household', 'Floor cleaner', '地板清洁剂', 'Pembersih lantai', 'Pencuci lantai'),
  e('sponge', 'household', 'Sponge', '海绵', 'Spons', 'Span', ['scrub sponge']),
  e('bodyWash', 'household', 'Body wash', '沐浴露', 'Sabun mandi cair', 'Sabun mandi', ['shower gel', 'soap']),
  e('shampoo', 'household', 'Shampoo', '洗发水', 'Sampo', 'Syampu'),
  e('toothpaste', 'household', 'Toothpaste', '牙膏', 'Pasta gigi', 'Ubat gigi'),
  e('toothbrush', 'household', 'Toothbrush', '牙刷', 'Sikat gigi', 'Berus gigi'),
  e('handSoap', 'household', 'Hand soap', '洗手液', 'Sabun cuci tangan', 'Sabun tangan'),
  e('aluminiumFoil', 'household', 'Aluminium foil', '铝箔纸', 'Aluminium foil', 'Kerajang aluminium', ['aluminum foil', 'foil']),
  e('clingWrap', 'household', 'Cling wrap', '保鲜膜', 'Plastik wrap', 'Pembalut plastik', ['cling film', 'plastic wrap']),
  e('insectSpray', 'household', 'Insect spray', '杀虫剂', 'Semprotan serangga', 'Racun serangga', ['ridsect', 'baygon']),
  e('batteries', 'household', 'Batteries', '电池', 'Baterai', 'Bateri', ['battery']),
  e('lightBulb', 'household', 'Light bulb', '灯泡', 'Bola lampu', 'Mentol', ['bulb']),
  // pharmacy
  e('paracetamol', 'pharmacy', 'Paracetamol', '扑热息痛', 'Parasetamol', 'Parasetamol', ['panadol']),
  e('plasters', 'pharmacy', 'Plasters', '创可贴', 'Plester', 'Plaster', ['band-aid', 'bandaid', 'plaster']),
  e('vitamins', 'pharmacy', 'Vitamins', '维生素', 'Vitamin', 'Vitamin'),
  e('medicatedOil', 'pharmacy', 'Medicated oil', '药油', 'Minyak angin', 'Minyak angin', ['minyak angin', 'axe oil']),
  e('faceMasks', 'pharmacy', 'Face masks', '口罩', 'Masker', 'Pelitup muka', ['masks', 'mask']),
  e('handSanitiser', 'pharmacy', 'Hand sanitiser', '免洗洗手液', 'Hand sanitizer', 'Pensanitasi tangan', ['hand sanitizer', 'sanitiser']),
  e('coughSyrup', 'pharmacy', 'Cough syrup', '止咳糖浆', 'Obat batuk sirup', 'Ubat batuk', ['cough mixture']),
  e('antiseptic', 'pharmacy', 'Antiseptic liquid', '消毒药水', 'Antiseptik', 'Antiseptik', ['dettol', 'antiseptic']),
  // baby
  e('diapers', 'baby', 'Diapers', '纸尿裤', 'Popok', 'Lampin pakai buang', ['nappies', 'pampers', 'diaper']),
  e('babyWipes', 'baby', 'Baby wipes', '婴儿湿巾', 'Tisu basah bayi', 'Tisu basah bayi', ['wet wipes', 'wipes']),
  e('formulaMilk', 'baby', 'Formula milk', '奶粉', 'Susu formula', 'Susu formula', ['milk powder', 'formula']),
  e('babyCereal', 'baby', 'Baby cereal', '婴儿米粉', 'Bubur bayi', 'Bijirin bayi', ['baby porridge']),
  e('babyShampoo', 'baby', 'Baby shampoo', '婴儿洗发水', 'Sampo bayi', 'Syampu bayi', ['baby wash']),
  // pet
  e('dogFood', 'pet', 'Dog food', '狗粮', 'Makanan anjing', 'Makanan anjing', ['kibble', 'dog kibble']),
  e('catFood', 'pet', 'Cat food', '猫粮', 'Makanan kucing', 'Makanan kucing'),
  e('catLitter', 'pet', 'Cat litter', '猫砂', 'Pasir kucing', 'Pasir kucing', ['litter']),
  e('dogTreats', 'pet', 'Dog treats', '狗零食', 'Camilan anjing', 'Snek anjing', ['dog snacks']),
  e('peePads', 'pet', 'Pet pee pads', '宠物尿垫', 'Alas pipis hewan', null, ['pee pads', 'training pads']),
];

/** Lower-case, unify apostrophes/spaces and drop a simple English plural so "Carrots" finds "Carrot". */
export function normalizeName(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const singular = (n: string) => (/[a-z]{3,}s$/.test(n) ? n.slice(0, -1) : n);

const INDEX: ReadonlyMap<string, GroceryEntry> = (() => {
  const m = new Map<string, GroceryEntry>();
  const put = (raw: string, entry: GroceryEntry) => {
    const k = normalizeName(raw);
    if (!m.has(k)) m.set(k, entry);
    const s = singular(k);
    if (!m.has(s)) m.set(s, entry);
  };
  // Primary names first so they win over aliases of another entry.
  for (const entry of GROCERY_DICTIONARY) Object.values(entry.names).forEach((n) => n && put(n, entry));
  for (const entry of GROCERY_DICTIONARY) entry.aliases.forEach((a) => put(a, entry));
  return m;
})();

export function findGroceryEntry(name: string): GroceryEntry | undefined {
  const k = normalizeName(name);
  if (!k) return undefined;
  return INDEX.get(k) ?? INDEX.get(singular(k));
}

/** Human translation of a grocery name into `to`, or null when the dictionary doesn't know it. */
export function translateGroceryName(name: string, to: string): string | null {
  const entry = findGroceryEntry(name);
  if (!entry) return null;
  return entry.names[to as DictLang] ?? null;
}

/** Autocomplete: entries whose name in `lang` (or English) starts with / contains the query. */
export function searchGrocery(query: string, lang: string, limit = 6): GroceryEntry[] {
  const q = normalizeName(query);
  if (q.length < 2) return [];
  const label = (en: GroceryEntry) => normalizeName(en.names[lang as DictLang] ?? en.names.en);
  const hits = GROCERY_DICTIONARY.filter(
    (en) => label(en).includes(q) || normalizeName(en.names.en).includes(q) || en.aliases.some((a) => normalizeName(a).includes(q)),
  );
  const starts = hits.filter((en) => label(en).startsWith(q));
  const rest = hits.filter((en) => !label(en).startsWith(q));
  return [...starts, ...rest].slice(0, limit);
}
