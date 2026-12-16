/** Shapes shared by the staff app context and the screens that use it. */

export interface UserSession {
  id?: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'CASHIER' | 'MANAGER' | string;
  phone?: string;
  active?: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeLogo: string;
  storeAddress: string;
  storePhone: string;
  whatsappNumber: string;
  storeEmail: string;
  currency: string;
  taxRate: string;
  taxEnabled: string;
  defaultDeliveryFee: string;
  invoicePrefix: string;
  invoiceFooter: string;
  openingTime: string;
  closingTime: string;
  socialMedia: string;
  receiptSize: string;
  [key: string]: string;
}

export const defaultSettings: StoreSettings = {
  storeName: 'Urban Spice',
  storeLogo: '/logo.png',
  storeAddress: '180 F, Near Klash Park, Millat Town, Faisalabad',
  storePhone: '0300-5225898',
  whatsappNumber: '0300-5225898',
  storeEmail: 'orders@urbanspice.com',
  currency: 'Rs.',
  taxRate: '0',
  taxEnabled: 'false',
  defaultDeliveryFee: '100',
  invoicePrefix: 'INV',
  invoiceFooter: 'Thank you for ordering from Urban Spice! Ultimate Taste In Every Bite!',
  openingTime: '11:00 AM',
  closingTime: '02:00 AM',
  socialMedia: '@urbanspicefaisalabad',
  receiptSize: '80mm',
};
