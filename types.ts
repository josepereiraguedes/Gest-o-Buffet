
export enum UserRole {
  ADMIN = 'ADMIN',
  COLLABORATOR = 'COLLABORATOR'
}

export enum JobType {
  WAITER = 'Garçom',
  BARTENDER = 'Bartender',
  KITCHEN = 'Cozinha',
  SECURITY = 'Segurança',
  CLEANING = 'Limpeza'
}

export interface JobSlot {
  id: string;
  role: JobType;
  payRate: number; // Agora representa o valor total (Cachê) por evento
  slotsTotal: number;
  slotsTaken: number;
  description?: string;
}

// --- COZINHA E ESTOQUE ---

export interface Ingredient {
  id: string;
  name: string;
  unit: 'kg' | 'L' | 'un' | 'pct' | 'g' | 'ml';
  costPerUnit: number;
  category?: string; 
}

export interface RecipeItem {
  ingredientId: string;
  quantity: number; // Quantidade per capita (por pessoa)
}

export interface Recipe {
  id: string;
  name: string;
  category: string; 
  items: RecipeItem[];
  preparationTime: string; 
  instructions?: string;
  imageUrl?: string;
  costType?: 'AUTOMATIC' | 'MANUAL'; 
  manualCost?: number; 
}

export interface InventoryItem {
  id: string;
  name: string;
  totalQuantity: number;
  minQuantity?: number; 
  category: string; 
  costReplace: number; 
}

// --- LOGÍSTICA DE ACERVO (CHECK-IN/OUT) ---
export interface EventLogisticsItem {
  itemId: string;
  itemName: string;
  quantityOut: number; // Enviado para o evento
  quantityIn?: number; // Retornado do evento (undefined = não processado)
  lost?: number;       // Quebra/Perda (Out - In)
  costReplace: number; // Custo unitário da quebra
}

export interface TimelineItem {
  time: string;
  activity: string;
  responsible?: string; 
}

export interface Event {
  id: string;
  title: string;
  date: string;
  time: string;
  duration: string; 
  location: string;
  imageUrl?: string;
  layoutImageUrl?: string; 
  menuDescription?: string; 
  menuFileUrl?: string; 
  status: 'EM BREVE' | 'AO VIVO' | 'CONCLUÍDO' | 'CANCELADO';
  description: string;
  guestCount: number;
  checklist: string[];
  timeline?: TimelineItem[]; 
  jobs: JobSlot[];
  expectedRevenue?: number; 
  additionalCosts?: number; 
  
  // Novos campos integrados
  menuIds?: string[]; 
  kitchenNotes?: string; 
  logistics?: EventLogisticsItem[]; 
}

export interface User {
  id: string;
  name: string;
  role: UserRole;
  avatar: string; 
  imageUrl?: string; 
  earnings?: number;
  rating?: number;
  status?: 'ATIVO' | 'INATIVO' | 'PENDENTE';
  jobPreference?: JobType;
  email?: string;
  phone?: string;
  pixKey?: string;      
  address?: string;     
  notes?: string;       
}

export interface Application {
  id: string;
  eventId: string;
  jobId: string;
  status: 'PENDENTE' | 'APROVADO' | 'CHECK_IN' | 'REJEITADO' | 'CONCLUIDO';
  userId: string;
  jobRole?: string; 
  eventTitle?: string; 
  eventTime?: string; 
}

export interface Transaction {
  id: string;
  description: string;
  category: 'RECEITA' | 'DESPESA' | 'PAGAMENTO_STAFF';
  amount: number;
  date: string;
  status: 'PAGO' | 'PENDENTE';
  eventId?: string;
}