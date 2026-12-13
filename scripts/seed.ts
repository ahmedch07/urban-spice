/**
 * Wipes the menu, tables, riders, customers, settings and order history and
 * loads the official Urban Spice menu. User accounts are kept.
 *
 *   npx tsx scripts/seed.ts
 */
import bcrypt from 'bcryptjs';
import type { ObjectId } from 'mongodb';
import { collection, getDb, newDoc, type ModelName } from '../src/lib/db';
import { closeDb, ensureIndexes, loadEnv } from './ensure-indexes';

loadEnv();

async function deleteAll(model: ModelName) {
  await (await collection(model)).deleteMany({});
}

async function main() {
  await ensureIndexes(await getDb());

  console.log(
    'Cleaning and initializing Urban Spice database with complete menu and restaurant tables...',
  );

  // 1. Clean data (preserving User accounts so client accounts are never wiped)
  await deleteAll('AuditLog');
  await deleteAll('OrderItemTopping');
  await deleteAll('OrderItem');
  await deleteAll('Order');
  await deleteAll('RestaurantTable');
  await deleteAll('Rider');
  await deleteAll('RecipeIngredient');
  await deleteAll('Recipe');
  await deleteAll('InventoryTransaction');
  await deleteAll('InventoryItem');
  await deleteAll('PizzaFlavorPrice');
  await deleteAll('Topping');
  await deleteAll('Crust');
  await deleteAll('PizzaSize');
  await deleteAll('PizzaFlavor');
  await deleteAll('Product');
  await deleteAll('Category');
  await deleteAll('Customer');
  await deleteAll('StoreSetting');

  // 2. Store Settings (Urban Spice Official Details)
  const settings = [
    { key: 'storeName', value: 'Urban Spice' },
    { key: 'storeLogo', value: '/logo.png' },
    { key: 'storeAddress', value: '180 F, Near Klash Park, Millat Town, Faisalabad' },
    { key: 'storePhone', value: '0300-5225898' },
    { key: 'whatsappNumber', value: '0300-5225898' },
    { key: 'storeEmail', value: 'orders@urbanspice.com' },
    { key: 'currency', value: 'Rs.' },
    { key: 'taxRate', value: '0' },
    { key: 'taxEnabled', value: 'false' },
    { key: 'invoicePrefix', value: 'INV' },
    {
      key: 'invoiceFooter',
      value: 'Thank you for ordering from Urban Spice! Ultimate Taste In Every Bite!',
    },
    { key: 'openingTime', value: '11:00 AM' },
    { key: 'closingTime', value: '02:00 AM' },
    { key: 'socialMedia', value: '@urbanspicefaisalabad' },
    { key: 'receiptSize', value: '80mm' },
  ];

  const storeSettings = await collection('StoreSetting');
  for (const setting of settings) {
    await storeSettings.insertOne(newDoc('StoreSetting', setting));
  }

  // 3. Store User Accounts (Only if no users exist in database)
  const users = await collection('User');
  const userCount = await users.countDocuments();
  if (userCount === 0) {
    const hashedAdminPassword = await bcrypt.hash('admin123', 10);
    const hashedCashierPassword = await bcrypt.hash('cashier123', 10);

    await users.insertOne(
      newDoc('User', {
        name: 'Urban Spice Admin',
        email: 'admin@urbanspice.com',
        phone: '0300-5225898',
        password: hashedAdminPassword,
        role: 'ADMIN',
        active: true,
      }),
    );

    await users.insertOne(
      newDoc('User', {
        name: 'Main Cashier',
        email: 'cashier@urbanspice.com',
        phone: '0300-5225899',
        password: hashedCashierPassword,
        role: 'CASHIER',
        active: true,
      }),
    );
  }

  // 4. Restaurant Dine-In Tables (Standard Tables 1 to 12)
  const defaultTables = [
    { name: 'Table 1', number: 1, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 2', number: 2, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 3', number: 3, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 4', number: 4, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 5', number: 5, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 6', number: 6, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 7', number: 7, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 8', number: 8, capacity: 4, status: 'AVAILABLE' },
    { name: 'Table 9', number: 9, capacity: 6, status: 'AVAILABLE' },
    { name: 'Table 10', number: 10, capacity: 6, status: 'AVAILABLE' },
    { name: 'Table 11', number: 11, capacity: 6, status: 'AVAILABLE' },
    { name: 'Table 12', number: 12, capacity: 6, status: 'AVAILABLE' },
  ];

  const restaurantTables = await collection('RestaurantTable');
  for (const table of defaultTables) {
    await restaurantTables.insertOne(newDoc('RestaurantTable', table));
  }

  // 4b. Delivery Fleet & Riders
  const defaultRiders = [
    { name: 'Ali Hassan', phone: '0300-1112233', vehicleNo: 'FSD-1234', active: true },
    { name: 'Usman Tariq', phone: '0301-4445566', vehicleNo: 'FSD-5678', active: true },
    { name: 'Bilal Ahmed', phone: '0302-7778899', vehicleNo: 'FSD-9900', active: true },
  ];

  const riders = await collection('Rider');
  for (const rider of defaultRiders) {
    await riders.insertOne(newDoc('Rider', rider));
  }

  // 5. Pizza Sizes
  const pizzaSizes = await collection('PizzaSize');
  const createSize = async (data: { name: string; code: string; sortOrder: number }) => {
    const doc = newDoc('PizzaSize', data);
    await pizzaSizes.insertOne(doc);
    return doc;
  };
  const sizeSmall = await createSize({ name: 'Small (7")', code: 'S', sortOrder: 1 });
  const sizeMedium = await createSize({ name: 'Medium (10")', code: 'M', sortOrder: 2 });
  const sizeLarge = await createSize({ name: 'Large (13")', code: 'L', sortOrder: 3 });
  const sizeXL = await createSize({ name: 'X.Large (17")', code: 'XL', sortOrder: 4 });

  // 6. Crusts
  await (
    await collection('Crust')
  ).insertMany(
    [
      { name: 'Regular Pan Crust', additionalPrice: 0 },
      { name: 'Thin Crust', additionalPrice: 0 },
      { name: 'Cheese Stuffed Crust', additionalPrice: 150 },
    ].map((crust) => newDoc('Crust', crust)),
  );

  // 7. Toppings
  await (
    await collection('Topping')
  ).insertMany(
    [
      { name: 'Extra Topping Small', additionalPrice: 70 },
      { name: 'Extra Topping Medium', additionalPrice: 150 },
      { name: 'Extra Topping Large', additionalPrice: 200 },
      { name: 'Extra Topping X.Large', additionalPrice: 250 },
      { name: 'Dip Sauce', additionalPrice: 60 },
    ].map((topping) => newDoc('Topping', topping)),
  );

  // 8. Categories
  const categories = await collection('Category');
  const createCategory = async (data: { name: string; slug: string; sortOrder: number }) => {
    const doc = newDoc('Category', data);
    await categories.insertOne(doc);
    return doc;
  };
  const catUrbanPizza = await createCategory({
    name: 'Urban Pizza',
    slug: 'urban-pizza',
    sortOrder: 3,
  });
  const catUrbanSpecialPizza = await createCategory({
    name: 'Urban Special Pizza',
    slug: 'urban-special-pizza',
    sortOrder: 1,
  });
  const catUrbanStufferPizza = await createCategory({
    name: 'Urban Stuffer Pizza',
    slug: 'urban-stuffer-pizza',
    sortOrder: 2,
  });
  const catUrbanSquarePizza = await createCategory({
    name: 'Urban Square Pizza',
    slug: 'urban-square-pizza',
    sortOrder: 4,
  });
  const catPlatter = await createCategory({
    name: 'Urban Special Platter',
    slug: 'urban-special-platter',
    sortOrder: 5,
  });
  const catSandwiches = await createCategory({
    name: 'Sandwiches',
    slug: 'sandwiches',
    sortOrder: 6,
  });
  const catBurgers = await createCategory({ name: 'Burgers', slug: 'burgers', sortOrder: 7 });
  const catWings = await createCategory({ name: 'Wings', slug: 'wings', sortOrder: 8 });
  const catNuggets = await createCategory({ name: 'Nuggets', slug: 'nuggets', sortOrder: 9 });
  const catFries = await createCategory({ name: 'Fries', slug: 'fries', sortOrder: 10 });
  const catPasta = await createCategory({ name: 'Pasta', slug: 'pasta', sortOrder: 11 });
  const catSpinRolls = await createCategory({
    name: 'Spin Rolls',
    slug: 'spin-rolls',
    sortOrder: 12,
  });
  const catBeverages = await createCategory({
    name: 'Beverages',
    slug: 'beverages',
    sortOrder: 13,
  });

  // Helper to create pizza flavor and its prices
  const pizzaFlavors = await collection('PizzaFlavor');
  const pizzaFlavorPrices = await collection('PizzaFlavorPrice');
  const products = await collection('Product');
  const createPizzaFlavorWithPrices = async (
    name: string,
    description: string,
    prices: { S?: number; M?: number; L?: number; XL?: number },
    categoryId: ObjectId,
  ) => {
    const flavor = newDoc('PizzaFlavor', { name, description });
    await pizzaFlavors.insertOne(flavor);

    const priceList: { flavorId: ObjectId; sizeId: ObjectId; price: number }[] = [];
    if (prices.S) priceList.push({ flavorId: flavor._id, sizeId: sizeSmall._id, price: prices.S });
    if (prices.M) priceList.push({ flavorId: flavor._id, sizeId: sizeMedium._id, price: prices.M });
    if (prices.L) priceList.push({ flavorId: flavor._id, sizeId: sizeLarge._id, price: prices.L });
    if (prices.XL) priceList.push({ flavorId: flavor._id, sizeId: sizeXL._id, price: prices.XL });

    if (priceList.length > 0) {
      await pizzaFlavorPrices.insertMany(
        priceList.map((price) => newDoc('PizzaFlavorPrice', price)),
      );
    }

    // Register as a product in catalog for POS product selection
    const basePrice = prices.S || prices.M || prices.L || 500;
    await products.insertOne(
      newDoc('Product', {
        name,
        SKU: `PZ-${name.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        description,
        categoryId,
        basePrice,
        isPizza: true,
      }),
    );
  };

  // --- URBAN PIZZA (S: 500, M: 950, L: 1400, XL: 2150) ---
  const standardPizzaPrices = { S: 500, M: 950, L: 1400, XL: 2150 };
  await createPizzaFlavorWithPrices(
    'Chicken Tikka',
    'Tender chicken tikka chunks with onions & cheese',
    standardPizzaPrices,
    catUrbanPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Chicken Fajita',
    'Fajita chicken, onions, capsicum & mozzarella',
    standardPizzaPrices,
    catUrbanPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Chicken Supreme',
    'Loaded chicken, olives, mushrooms, capsicum & onions',
    standardPizzaPrices,
    catUrbanPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Chicken Fajita Sicilian',
    'Spicy fajita chicken, jalapeños, onions & capsicum',
    standardPizzaPrices,
    catUrbanPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Cheese Lover',
    'Rich double layer of premium mozzarella cheese',
    standardPizzaPrices,
    catUrbanPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Veggie Lover',
    'Onions, capsicum, tomatoes, mushrooms, olives & sweet corn',
    standardPizzaPrices,
    catUrbanPizza._id,
  );

  // --- URBAN SPECIAL PIZZA ---
  const specialPizzaPrices = { S: 500, M: 1000, L: 1450, XL: 2200 };
  await createPizzaFlavorWithPrices(
    'Urban Special',
    'Urban Special Sauce with K&Ns Chicken, Olives, Capsicum, Tomato, Mushroom, Sweet Corn',
    specialPizzaPrices,
    catUrbanSpecialPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Malai Boti',
    'White Sauce with K&Ns Malai Boti Chicken, Onion, Capsicum, Tomato, Olives, Jalapeno, Sweet Corn',
    specialPizzaPrices,
    catUrbanSpecialPizza._id,
  );

  // Behari Kebab & Peri Peri (M: 1100, L: 1600, XL: 2350)
  const behariPeriPrices = { M: 1100, L: 1600, XL: 2350 };
  await createPizzaFlavorWithPrices(
    'Behari Kebab',
    'Special Behari Kebab chunks with onions & capsicum',
    behariPeriPrices,
    catUrbanSpecialPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Peri Peri',
    'Special Peri Peri Sauce with K&Ns Chicken, Onion, Capsicum, Tomato',
    behariPeriPrices,
    catUrbanSpecialPizza._id,
  );

  // --- URBAN STUFFER PIZZA (M: 1300, L: 1750, XL: 2500) ---
  const stufferPrices = { M: 1300, L: 1750, XL: 2500 };
  await createPizzaFlavorWithPrices(
    'Cheese Stuffer',
    'Heavy cheese stuffed crust pizza',
    stufferPrices,
    catUrbanStufferPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Chicken Cheese Stuffer',
    'Chicken and cheese stuffed crust pizza',
    stufferPrices,
    catUrbanStufferPizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Kabab Stuffer',
    'Juicy kabab stuffed crust pizza',
    stufferPrices,
    catUrbanStufferPizza._id,
  );

  // --- URBAN SQUARE PIZZA ---
  await createPizzaFlavorWithPrices(
    'Square Regular',
    'Regular urban square pizza',
    { M: 1300, L: 1750 },
    catUrbanSquarePizza._id,
  );
  await createPizzaFlavorWithPrices(
    'Square Urban Special',
    'Urban special sauce square pizza',
    { M: 1350, L: 1800 },
    catUrbanSquarePizza._id,
  );

  // --- SANDWICHES (All with Fries) ---
  const sandwiches = [
    { name: 'Special Sandwich (with Fries)', price: 800, sku: 'SAND-001' },
    { name: 'Creamy Sandwich (with Fries)', price: 800, sku: 'SAND-003' },
    { name: 'Crunchy Sandwich (with Fries)', price: 850, sku: 'SAND-004' },
    { name: 'Grilled Sandwich (with Fries)', price: 900, sku: 'SAND-002' },
  ];

  for (const item of sandwiches) {
    await products.insertOne(
      newDoc('Product', {
        name: item.name,
        SKU: item.sku,
        categoryId: catSandwiches._id,
        basePrice: item.price,
        isPizza: false,
      }),
    );
  }

  // --- BURGERS (All with Fries) ---
  const burgers = [
    { name: 'Petty Burger (with Fries)', price: 300, sku: 'BURG-002' },
    { name: 'Special (Zinger) Burger (with Fries)', price: 450, sku: 'BURG-003' },
    { name: 'Grilled Burger (with Fries)', price: 450, sku: 'BURG-001' },
    { name: 'Double Decker Burger (with Fries)', price: 800, sku: 'BURG-004' },
  ];

  for (const item of burgers) {
    await products.insertOne(
      newDoc('Product', {
        name: item.name,
        SKU: item.sku,
        categoryId: catBurgers._id,
        basePrice: item.price,
        isPizza: false,
      }),
    );
  }

  // --- PASTA ---
  const pastas = [
    { name: 'Special Pasta (Half)', price: 450, sku: 'PAST-001' },
    { name: 'Special Pasta (Full)', price: 750, sku: 'PAST-002' },
    { name: 'Crunchy Pasta (Full)', price: 850, sku: 'PAST-003' },
    { name: 'Creamy Pasta (Half)', price: 450, sku: 'PAST-004' },
    { name: 'Creamy Pasta (Full)', price: 750, sku: 'PAST-005' },
  ];

  for (const p of pastas) {
    await products.insertOne(
      newDoc('Product', {
        name: p.name,
        SKU: p.sku,
        categoryId: catPasta._id,
        basePrice: p.price,
        isPizza: false,
      }),
    );
  }

  // --- WINGS ---
  const wings = [
    { name: 'Oven Baked Wings (6 Pcs)', price: 400, sku: 'WING-001' },
    { name: 'Oven Baked Wings (12 Pcs)', price: 750, sku: 'WING-002' },
    { name: 'Hot Wings (6 Pcs)', price: 400, sku: 'WING-003' },
    { name: 'Hot Wings (12 Pcs)', price: 750, sku: 'WING-004' },
  ];

  for (const item of wings) {
    await products.insertOne(
      newDoc('Product', {
        name: item.name,
        SKU: item.sku,
        categoryId: catWings._id,
        basePrice: item.price,
        isPizza: false,
      }),
    );
  }

  // --- NUGGETS ---
  const nuggets = [
    { name: 'Nuggets (6 Pcs)', price: 350, sku: 'NUGG-001' },
    { name: 'Nuggets (12 Pcs)', price: 650, sku: 'NUGG-002' },
  ];

  for (const item of nuggets) {
    await products.insertOne(
      newDoc('Product', {
        name: item.name,
        SKU: item.sku,
        categoryId: catNuggets._id,
        basePrice: item.price,
        isPizza: false,
      }),
    );
  }

  // --- FRIES ---
  const fries = [
    { name: 'Simple Fries', price: 300, sku: 'FRIE-001' },
    { name: 'Loaded Fries', price: 800, sku: 'FRIE-002' },
    { name: 'Mayo Garlic Fries', price: 350, sku: 'FRIE-003' },
  ];

  for (const item of fries) {
    await products.insertOne(
      newDoc('Product', {
        name: item.name,
        SKU: item.sku,
        categoryId: catFries._id,
        basePrice: item.price,
        isPizza: false,
      }),
    );
  }

  // --- SPIN ROLLS ---
  const spinRolls = [
    { name: 'Chicken Spin Roll (4Pcs)', price: 450, sku: 'ROLL-001' },
    { name: 'Behari Roll (4Pcs)', price: 450, sku: 'ROLL-002' },
    { name: 'Malai Boti Roll (4Pcs)', price: 450, sku: 'ROLL-003' },
    { name: 'Urban Special Spin Roll (4Pcs)', price: 450, sku: 'ROLL-004' },
  ];

  for (const r of spinRolls) {
    await products.insertOne(
      newDoc('Product', {
        name: r.name,
        SKU: r.sku,
        categoryId: catSpinRolls._id,
        basePrice: r.price,
        isPizza: false,
      }),
    );
  }

  // --- URBAN SPECIAL PLATTER ---
  await products.insertOne(
    newDoc('Product', {
      name: 'Urban Special Platter',
      description: '4Pcs Spin Roll + 6Pcs Oven Baked Wings with Fries',
      SKU: 'PLAT-001',
      categoryId: catPlatter._id,
      basePrice: 850,
      isPizza: false,
    }),
  );

  // --- BEVERAGES ---
  const beverages = [
    { name: 'Can 250ml', price: 120, sku: 'BEV-001' },
    { name: 'Bottle 500ml', price: 120, sku: 'BEV-002' },
    { name: 'Bottle 1 Ltr', price: 180, sku: 'BEV-003' },
    { name: 'Bottle 1.5 Ltr', price: 220, sku: 'BEV-004' },
    { name: 'Small Water', price: 70, sku: 'BEV-005' },
    { name: 'Large Water', price: 120, sku: 'BEV-006' },
  ];

  for (const b of beverages) {
    await products.insertOne(
      newDoc('Product', {
        name: b.name,
        SKU: b.sku,
        categoryId: catBeverages._id,
        basePrice: b.price,
        isPizza: false,
      }),
    );
  }

  // Audit Logs
  const firstUser = await users.findOne({});
  if (firstUser) {
    await (
      await collection('AuditLog')
    ).insertOne(
      newDoc('AuditLog', {
        userId: firstUser._id,
        userName: firstUser.name,
        action: 'SYSTEM_INITIALIZATION',
        details:
          'Populated database with official Urban Spice Menu items, multi-size pizza prices, and restaurant tables.',
      }),
    );
  }

  console.log('Urban Spice official menu & restaurant tables database initialization complete!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(closeDb);
