import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = path.join(__dirname, '..', 'prisma', 'dev.db')
const db = new Database(dbPath)

// Cake types with base prices and estimated costs
const cakeTypes = [
  { name: 'Bento cake', basePrice: 22, estimatedCost: 4, defaultServings: 3 },
  { name: 'Bento box', basePrice: 30, estimatedCost: 6.5, defaultServings: 5 },
  { name: 'Bento box P', basePrice: 35, estimatedCost: 7, defaultServings: 5 },
  { name: 'Layer cake', basePrice: 40, estimatedCost: 11.5, defaultServings: 8 },
  { name: 'Cupcakes x6', basePrice: 18, estimatedCost: 5.5, defaultServings: 6 },
  { name: 'Cupcakes x12', basePrice: 28, estimatedCost: 10, defaultServings: 12 },
  { name: 'Cupcakes x20', basePrice: 40, estimatedCost: 16, defaultServings: 20 },
  { name: 'Cupcakes x30', basePrice: 55, estimatedCost: 22, defaultServings: 30 },
  { name: 'Cupcakes x100', basePrice: 150, estimatedCost: 65, defaultServings: 100 },
  { name: 'Number cake', basePrice: 50, estimatedCost: 13, defaultServings: 10 },
  { name: 'Short cake', basePrice: 35, estimatedCost: 10, defaultServings: 6 },
  { name: 'Pièce montée', basePrice: 120, estimatedCost: 40, defaultServings: 20 },
  { name: 'Wedding cake', basePrice: 180, estimatedCost: 55, defaultServings: 30 },
  { name: 'Entremets', basePrice: 35, estimatedCost: 10, defaultServings: 6 },
  { name: 'Bûche de Noël', basePrice: 35, estimatedCost: 12, defaultServings: 8 },
  { name: 'Box de Noël', basePrice: 25, estimatedCost: 8, defaultServings: 4 },
]

// Unit costs for ingredients (€ per unit)
const ingredientCosts = {
  'Farine': 1.20 / 1000, // per g
  'Sucre': 1.50 / 1000,
  'Beurre': 2.20 / 250, // per g
  'Œufs': 3.00 / 12, // per piece
  'Mascarpone': 2.50 / 250, // per g
  'Crème liquide': 2.50 / 500, // per ml
  'Chocolat pâtissier': 2.50 / 200, // per g
  'Fruits frais': 4.00 / 1000, // per g
  'Colorant alimentaire': 0.50, // per use (pièce)
  'Déco / toppings': 1.50, // per use
  'Boîte + emballage': 1.50, // per piece
  'Pâte sablée': 2.00 / 500, // per g
  'Levure chimique': 0.80 / 100, // per g
  'Vanille (extrait)': 3.50 / 100, // per ml
  'Cacao en poudre': 3.00 / 250, // per g
}

// Recipes per cake type
const recipes = {
  'Bento cake': [
    { ingredient: 'Œufs', quantity: 1, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 60, unit: 'g' },
    { ingredient: 'Sucre', quantity: 50, unit: 'g' },
    { ingredient: 'Beurre', quantity: 40, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 100, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 100, unit: 'ml' },
    { ingredient: 'Vanille (extrait)', quantity: 5, unit: 'ml' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Bento box': [
    { ingredient: 'Œufs', quantity: 2, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 120, unit: 'g' },
    { ingredient: 'Sucre', quantity: 100, unit: 'g' },
    { ingredient: 'Beurre', quantity: 80, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 200, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 200, unit: 'ml' },
    { ingredient: 'Vanille (extrait)', quantity: 5, unit: 'ml' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Bento box P': [
    { ingredient: 'Œufs', quantity: 2, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 120, unit: 'g' },
    { ingredient: 'Sucre', quantity: 100, unit: 'g' },
    { ingredient: 'Beurre', quantity: 80, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 200, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 200, unit: 'ml' },
    { ingredient: 'Chocolat pâtissier', quantity: 100, unit: 'g' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Layer cake': [
    { ingredient: 'Œufs', quantity: 3, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 200, unit: 'g' },
    { ingredient: 'Sucre', quantity: 200, unit: 'g' },
    { ingredient: 'Beurre', quantity: 150, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 250, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 200, unit: 'ml' },
    { ingredient: 'Chocolat pâtissier', quantity: 150, unit: 'g' },
    { ingredient: 'Levure chimique', quantity: 8, unit: 'g' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Cupcakes x6': [
    { ingredient: 'Œufs', quantity: 2, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 120, unit: 'g' },
    { ingredient: 'Sucre', quantity: 100, unit: 'g' },
    { ingredient: 'Beurre', quantity: 80, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 150, unit: 'g' },
    { ingredient: 'Vanille (extrait)', quantity: 5, unit: 'ml' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Cupcakes x12': [
    { ingredient: 'Œufs', quantity: 4, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 240, unit: 'g' },
    { ingredient: 'Sucre', quantity: 200, unit: 'g' },
    { ingredient: 'Beurre', quantity: 160, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 300, unit: 'g' },
    { ingredient: 'Vanille (extrait)', quantity: 10, unit: 'ml' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Number cake': [
    { ingredient: 'Pâte sablée', quantity: 400, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 300, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 200, unit: 'ml' },
    { ingredient: 'Sucre', quantity: 80, unit: 'g' },
    { ingredient: 'Fruits frais', quantity: 200, unit: 'g' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Short cake': [
    { ingredient: 'Œufs', quantity: 3, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 150, unit: 'g' },
    { ingredient: 'Sucre', quantity: 120, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 200, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 200, unit: 'ml' },
    { ingredient: 'Fruits frais', quantity: 300, unit: 'g' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Entremets': [
    { ingredient: 'Œufs', quantity: 3, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 120, unit: 'g' },
    { ingredient: 'Sucre', quantity: 150, unit: 'g' },
    { ingredient: 'Beurre', quantity: 100, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 200, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 250, unit: 'ml' },
    { ingredient: 'Chocolat pâtissier', quantity: 100, unit: 'g' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Pièce montée': [
    { ingredient: 'Œufs', quantity: 8, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 500, unit: 'g' },
    { ingredient: 'Sucre', quantity: 400, unit: 'g' },
    { ingredient: 'Beurre', quantity: 350, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 500, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 500, unit: 'ml' },
    { ingredient: 'Déco / toppings', quantity: 3, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Wedding cake': [
    { ingredient: 'Œufs', quantity: 12, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 700, unit: 'g' },
    { ingredient: 'Sucre', quantity: 600, unit: 'g' },
    { ingredient: 'Beurre', quantity: 500, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 750, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 600, unit: 'ml' },
    { ingredient: 'Chocolat pâtissier', quantity: 300, unit: 'g' },
    { ingredient: 'Fruits frais', quantity: 400, unit: 'g' },
    { ingredient: 'Déco / toppings', quantity: 5, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Bûche de Noël': [
    { ingredient: 'Œufs', quantity: 4, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 150, unit: 'g' },
    { ingredient: 'Sucre', quantity: 150, unit: 'g' },
    { ingredient: 'Beurre', quantity: 120, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 250, unit: 'g' },
    { ingredient: 'Crème liquide', quantity: 300, unit: 'ml' },
    { ingredient: 'Chocolat pâtissier', quantity: 200, unit: 'g' },
    { ingredient: 'Déco / toppings', quantity: 2, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
  'Box de Noël': [
    { ingredient: 'Œufs', quantity: 2, unit: 'pièce' },
    { ingredient: 'Farine', quantity: 100, unit: 'g' },
    { ingredient: 'Sucre', quantity: 80, unit: 'g' },
    { ingredient: 'Beurre', quantity: 60, unit: 'g' },
    { ingredient: 'Mascarpone', quantity: 150, unit: 'g' },
    { ingredient: 'Chocolat pâtissier', quantity: 100, unit: 'g' },
    { ingredient: 'Déco / toppings', quantity: 1, unit: 'pièce' },
    { ingredient: 'Boîte + emballage', quantity: 1, unit: 'pièce' },
  ],
}

// Insert cake types
const insertCakeType = db.prepare(`
  INSERT OR REPLACE INTO CakeType (name, basePrice, estimatedCost, defaultServings)
  VALUES (?, ?, ?, ?)
`)

for (const ct of cakeTypes) {
  insertCakeType.run(ct.name, ct.basePrice, ct.estimatedCost, ct.defaultServings)
}
console.log(`Inserted ${cakeTypes.length} cake types`)

// Insert recipes with unit costs
const insertRecipe = db.prepare(`
  INSERT OR REPLACE INTO Recipe (cakeType, ingredient, quantity, unit, unitCost)
  VALUES (?, ?, ?, ?, ?)
`)

let recipeCount = 0
for (const [cakeType, ingredients] of Object.entries(recipes)) {
  for (const ing of ingredients) {
    const unitCost = ingredientCosts[ing.ingredient] || 0
    insertRecipe.run(cakeType, ing.ingredient, ing.quantity, ing.unit, unitCost)
    recipeCount++
  }
}
console.log(`Inserted ${recipeCount} recipe entries`)

db.close()
console.log('Done!')
