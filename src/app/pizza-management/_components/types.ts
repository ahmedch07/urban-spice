export type PizzaTab = 'flavors' | 'sizes' | 'crusts' | 'toppings';

export type GenericItemType = 'crust' | 'topping';

type PizzaDeleteType = 'flavor' | 'size' | GenericItemType;

export interface PizzaDeleteTarget {
  type: PizzaDeleteType;
  id: string;
  name?: string;
}
