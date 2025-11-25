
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

// --- COZINHA E ESTOQUE (NOVOS TIPOS) ---

export interface Ingredient {
  id: string;
  name: string;
  unit: 'kg' | 'L' | 'un' | 'pct' | 'g' | 'ml';
  costPerUnit: number;
  category?: string; // Nova categoria para ingredientes
}

export interface RecipeItem {
  ingredientId: string;
  quantity: number; // Quantidade per capita (por pessoa)
}

export interface Recipe {
  id: string;
  name: string;
  category: string; // Changed to string to allow dynamic categories
  items: RecipeItem[];
  preparationTime: string; // ex: "40 min"
  instructions?: string;
  imageUrl?: string;
  costType?: 'AUTOMATIC' | 'MANUAL'; 
  manualCost?: number; 
}

export interface InventoryItem {
  id: string;
  name: string;
  totalQuantity: number;
  minQuantity?: number; // Nova propriedade para alerta de estoque minimo
  category: string; // Alterado para string para permitir categorias dinamicas
  costReplace: number; // Custo de reposição (quebra)
}

// ----------------------------------------

export interface TimelineItem {
  time: string;
  activity: string;
  responsible?: string; // Ex: "Cozinha", "Garçons", "Recepção"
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
  timeline?: TimelineItem[]; // Novo campo para o cronograma
  jobs: JobSlot[];
  expectedRevenue?: number; 
  additionalCosts?: number; 
  
  // Novos campos para integração com Cozinha
  menuIds?: string[]; // IDs das receitas (Recipes) selecionadas para este evento
  kitchenNotes?: string; // Observações para o KDS (ex: "5 vegetarianos")
}

export interface User {
  id: string;
  name: string;
  role: UserRole;
  avatar: string; // Iniciais (fallback)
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