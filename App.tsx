
import React, { useState, useEffect } from 'react';
import { UserRole, Event, JobType, User, Transaction, Recipe, Ingredient, InventoryItem, Application, EventLogisticsItem } from './types';
import { AdminDashboard } from './views/AdminDashboard';
import { EventList } from './views/EventList';
import { TeamList } from './views/TeamList';
import { FinanceDashboard } from './views/FinanceDashboard';
import { KitchenModule } from './views/KitchenModule';
import { InventoryDashboard } from './views/InventoryDashboard';
import { Icons } from './components/Icons';

// --- MOCK DATA ---

const MOCK_INGREDIENTS: Ingredient[] = [
  { id: 'i1', name: 'Arroz Arbóreo', unit: 'kg', costPerUnit: 22.00, category: 'Mercearia' },
  { id: 'i2', name: 'Camarão Limpo G', unit: 'kg', costPerUnit: 85.00, category: 'Pescados' },
  { id: 'i3', name: 'Vinho Branco Seco', unit: 'L', costPerUnit: 35.00, category: 'Bebidas' },
  { id: 'i4', name: 'Queijo Parmesão', unit: 'kg', costPerUnit: 90.00, category: 'Laticínios' },
  { id: 'i5', name: 'Manteiga Sem Sal', unit: 'kg', costPerUnit: 40.00, category: 'Laticínios' },
  { id: 'i6', name: 'Filé Mignon', unit: 'kg', costPerUnit: 70.00, category: 'Carnes' },
  { id: 'i7', name: 'Queijo Brie', unit: 'kg', costPerUnit: 120.00, category: 'Laticínios' },
  { id: 'i8', name: 'Presunto Parma', unit: 'kg', costPerUnit: 150.00, category: 'Frios' },
  { id: 'i9', name: 'Salmão Fresco', unit: 'kg', costPerUnit: 80.00, category: 'Pescados' },
];

const MOCK_RECIPES: Recipe[] = [
  { 
    id: 'r1', 
    name: 'Risoto de Camarão', 
    category: 'Jantar', 
    preparationTime: '45 min', 
    instructions: 'Refogar cebola, adicionar arroz, vinho e caldo aos poucos. Finalizar com camarões salteados.',
    items: [
      { ingredientId: 'i1', quantity: 0.08 }, // 80g de arroz por pessoa
      { ingredientId: 'i2', quantity: 0.15 }, // 150g de camarão
      { ingredientId: 'i3', quantity: 0.05 },
      { ingredientId: 'i4', quantity: 0.03 },
      { ingredientId: 'i5', quantity: 0.02 },
    ]
  },
  {
    id: 'r2',
    name: 'Medalhão de Mignon',
    category: 'Jantar', 
    preparationTime: '30 min',
    instructions: 'Selar a carne em fogo alto. Finalizar no forno.',
    items: [
      { ingredientId: 'i6', quantity: 0.2 }, // 200g carne
      { ingredientId: 'i5', quantity: 0.02 },
    ]
  },
  {
    id: 'r3',
    name: 'Mesa de Frios Premium',
    category: 'Petiscos', 
    preparationTime: '60 min',
    instructions: 'Montagem artística com frutas e queijos.',
    items: [
      { ingredientId: 'i7', quantity: 0.1 },
      { ingredientId: 'i8', quantity: 0.08 },
    ]
  },
  {
    id: 'r4',
    name: 'Canapés de Salmão',
    category: 'Entradas',
    preparationTime: '40 min',
    instructions: 'Torradas finas com cream cheese e salmão.',
    items: [
      { ingredientId: 'i9', quantity: 0.05 },
    ]
  }
];

const MOCK_INVENTORY: InventoryItem[] = [
  { id: 'inv1', name: 'Prato Raso Cerâmica', totalQuantity: 300, minQuantity: 50, category: 'LOUÇA', costReplace: 25.00 },
  { id: 'inv2', name: 'Taça Vinho Cristal', totalQuantity: 200, minQuantity: 40, category: 'CRISTALERIA', costReplace: 40.00 },
  { id: 'inv3', name: 'Garfo Mesa Inox', totalQuantity: 400, minQuantity: 100, category: 'TALHER', costReplace: 12.00 },
  { id: 'inv4', name: 'Faca Mesa Inox', totalQuantity: 400, minQuantity: 100, category: 'TALHER', costReplace: 12.00 },
  { id: 'inv5', name: 'Taça Água Padrão', totalQuantity: 250, minQuantity: 50, category: 'CRISTALERIA', costReplace: 18.00 },
  { id: 'inv6', name: 'Cadeira Tiffany Branca', totalQuantity: 150, minQuantity: 10, category: 'MÓVEL', costReplace: 250.00 },
];

const MOCK_EVENTS: Event[] = [
  {
    id: '1',
    title: 'Casamento de Verão - Villa Real',
    date: '2024-07-15',
    time: '19:00', // Jantar
    duration: '8 horas',
    location: 'Jardins Reais',
    status: 'EM BREVE',
    description: 'Serviço de buffet completo e coquetel.',
    guestCount: 250,
    checklist: ['Organizar mesas', 'Polir prataria', 'Preparar torre de champanhe'],
    jobs: [
      { id: 'j1', role: JobType.WAITER, payRate: 150, slotsTotal: 10, slotsTaken: 4 },
      { id: 'j2', role: JobType.BARTENDER, payRate: 200, slotsTotal: 3, slotsTaken: 3 },
    ],
    menuIds: ['r1', 'r2', 'r3'], 
    kitchenNotes: '5 convidados alérgicos a camarão (Mesa 4).',
    expectedRevenue: 45000,
    additionalCosts: 5000,
    logistics: []
  },
  {
    id: '2',
    title: 'Almoço Corporativo Tech',
    date: '2024-07-20',
    time: '12:00',
    duration: '4 horas',
    location: 'Centro de Convenções',
    status: 'EM BREVE',
    description: 'Serviço de buffet casual para empresa.',
    guestCount: 100,
    checklist: ['Montar rechauds', 'Repor bebidas'],
    jobs: [
      { id: 'j3', role: JobType.WAITER, payRate: 100, slotsTotal: 5, slotsTaken: 1 },
      { id: 'j4', role: JobType.KITCHEN, payRate: 120, slotsTotal: 2, slotsTaken: 0 },
    ],
    menuIds: ['r2'],
    expectedRevenue: 12000,
    additionalCosts: 1000,
    logistics: []
  }
];

const MOCK_USERS: User[] = [
  { id: 'u1', name: 'Carlos Silva', role: UserRole.COLLABORATOR, avatar: 'CS', rating: 4.8, status: 'ATIVO', jobPreference: JobType.WAITER, email: 'carlos@email.com', phone: '(11) 99999-0001' },
  { id: 'u2', name: 'Ana Paula', role: UserRole.COLLABORATOR, avatar: 'AP', rating: 5.0, status: 'ATIVO', jobPreference: JobType.BARTENDER, email: 'ana@email.com', phone: '(11) 99999-0002' },
  { id: 'u3', name: 'Roberto Dias', role: UserRole.COLLABORATOR, avatar: 'RD', rating: 4.5, status: 'PENDENTE', jobPreference: JobType.SECURITY, email: 'roberto@email.com', phone: '(11) 99999-0003' },
  { id: 'u4', name: 'Mariana Costa', role: UserRole.COLLABORATOR, avatar: 'MC', rating: 4.9, status: 'ATIVO', jobPreference: JobType.KITCHEN, email: 'mari@email.com', phone: '(11) 99999-0004' },
  { id: 'u5', name: 'João Souza', role: UserRole.COLLABORATOR, avatar: 'JS', rating: 3.8, status: 'INATIVO', jobPreference: JobType.WAITER, email: 'joao@email.com', phone: '(11) 99999-0005' },
];

const MOCK_TRANSACTIONS: Transaction[] = [
  { id: 't1', description: 'Pagamento - Casamento Villa Real', category: 'RECEITA', amount: 15000, date: '2024-07-15', status: 'PAGO', eventId: '1' },
  { id: 't2', description: 'Compra de Bebidas', category: 'DESPESA', amount: 4200, date: '2024-07-14', status: 'PAGO', eventId: '1' },
  { id: 't3', description: 'Pagamento Staff (14 pessoas)', category: 'PAGAMENTO_STAFF', amount: 2800, date: '2024-07-16', status: 'PENDENTE', eventId: '1' },
  { id: 't4', description: 'Sinal - Almoço Corp Tech', category: 'RECEITA', amount: 5000, date: '2024-07-18', status: 'PAGO', eventId: '2' },
  { id: 't5', description: 'Decoração Extra', category: 'DESPESA', amount: 800, date: '2024-07-18', status: 'PAGO', eventId: '2' },
];

const MOCK_APPLICATIONS: Application[] = [
  {
      id: 'app-init-1',
      eventId: '1', 
      jobId: 'j1',
      status: 'CONCLUIDO', 
      userId: 'u1',
      eventTitle: 'Casamento de Verão - Villa Real',
      eventTime: '16:00',
      jobRole: 'Garçom'
  }
];

// Helper hook for LocalStorage persistence
function useStickyState<T>(defaultValue: T, key: string): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const stickyValue = window.localStorage.getItem(key);
    return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}

const App: React.FC = () => {
  const [adminView, setAdminView] = useState<'dashboard' | 'events' | 'team' | 'finance' | 'kitchen' | 'inventory'>('dashboard');
  
  // Estado Centralizado com Persistência
  const [events, setEvents] = useStickyState<Event[]>(MOCK_EVENTS, 'buffet_events');
  const [users, setUsers] = useStickyState<User[]>(MOCK_USERS, 'buffet_users');
  const [transactions, setTransactions] = useStickyState<Transaction[]>(MOCK_TRANSACTIONS, 'buffet_transactions');
  const [recipes, setRecipes] = useStickyState<Recipe[]>(MOCK_RECIPES, 'buffet_recipes');
  const [ingredients, setIngredients] = useStickyState<Ingredient[]>(MOCK_INGREDIENTS, 'buffet_ingredients');
  const [inventory, setInventory] = useStickyState<InventoryItem[]>(MOCK_INVENTORY, 'buffet_inventory');
  const [applications, setApplications] = useStickyState<Application[]>(MOCK_APPLICATIONS, 'buffet_applications');
  const [systemLogo, setSystemLogo] = useStickyState<string | null>(null, 'buffet_logo');
  const [buffetName, setBuffetName] = useStickyState<string>('BuffetFlow', 'buffet_name');

  // Estado local para edição do nome
  const [isEditingName, setIsEditingName] = useState(false);

  // --- Handlers de Ações ---

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSystemLogo(reader.result as string);
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const handleResetSystem = () => {
    if (window.confirm('Tem certeza? Isso apagará todos os dados salvos e restaurará o estado inicial.')) {
      localStorage.clear();
      window.location.reload();
    }
  };

  // --- Backup & Restore Logic ---
  const handleExportData = () => {
    const data = {
      events,
      users,
      transactions,
      recipes,
      ingredients,
      inventory,
      applications,
      systemLogo,
      buffetName,
      timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `BuffetFlow_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target?.result as string);
          if (confirm('Importar este backup substituirá todos os dados atuais. Deseja continuar?')) {
             if(json.events) setEvents(json.events);
             if(json.users) setUsers(json.users);
             if(json.transactions) setTransactions(json.transactions);
             if(json.recipes) setRecipes(json.recipes);
             if(json.ingredients) setIngredients(json.ingredients);
             if(json.inventory) setInventory(json.inventory);
             if(json.applications) setApplications(json.applications);
             if(json.systemLogo) setSystemLogo(json.systemLogo);
             if(json.buffetName) setBuffetName(json.buffetName);
             alert('Backup restaurado com sucesso!');
          }
        } catch (error) {
          alert('Erro ao ler arquivo de backup. Verifique se é um JSON válido.');
        }
      };
      reader.readAsText(file);
    }
  };


  const handleAddEvent = (newEvent: Event) => {
    setEvents([newEvent, ...events]);
    // Integração Financeira: Cria transação inicial automaticamente
    if (newEvent.expectedRevenue && newEvent.expectedRevenue > 0) {
      setTransactions([
        {
          id: Math.random().toString(),
          description: `Receita Prevista - ${newEvent.title}`,
          category: 'RECEITA',
          amount: newEvent.expectedRevenue,
          date: newEvent.date,
          status: 'PENDENTE',
          eventId: newEvent.id
        },
        ...transactions
      ]);
    }
  };

  const handleEditEvent = (updatedEvent: Event) => {
    setEvents(events.map(e => e.id === updatedEvent.id ? updatedEvent : e));
    
    // Integração Financeira: Sincroniza valor da transação se o evento mudar
    setTransactions(prev => prev.map(t => {
      // Atualiza a transação de Receita vinculada a este evento
      if (t.eventId === updatedEvent.id && t.category === 'RECEITA') {
         return {
           ...t,
           amount: updatedEvent.expectedRevenue || t.amount,
           date: updatedEvent.date, // Sincroniza data se o evento mudou de dia
           description: `Receita Prevista - ${updatedEvent.title}`
         };
      }
      return t;
    }));
  };

  const handleDeleteEvent = (id: string) => {
    // Exclusão em cascata: Remove o evento
    setEvents(events.filter(e => e.id !== id));
    // E remove as transações financeiras vinculadas para manter integridade
    setTransactions(transactions.filter(t => t.eventId !== id));
    // Remove escalas associadas
    setApplications(applications.filter(a => a.eventId !== id));
  };

  const handleProcessReturns = (eventId: string, logisticsData: EventLogisticsItem[]) => {
      // 1. Atualizar o evento com os dados de retorno
      const eventIndex = events.findIndex(e => e.id === eventId);
      if(eventIndex === -1) return;
      
      const updatedEvent = { ...events[eventIndex], logistics: logisticsData };
      const newEvents = [...events];
      newEvents[eventIndex] = updatedEvent;
      setEvents(newEvents);

      // 2. Atualizar o Inventário (Subtrair as perdas/quebras)
      let totalLossValue = 0;
      const newInventory = [...inventory];

      logisticsData.forEach(logItem => {
          if (logItem.lost && logItem.lost > 0) {
              const invItem = newInventory.find(i => i.id === logItem.itemId);
              if (invItem) {
                  invItem.totalQuantity = Math.max(0, invItem.totalQuantity - logItem.lost);
                  totalLossValue += logItem.lost * logItem.costReplace;
              }
          }
      });
      setInventory(newInventory);

      // 3. Criar Transação de Despesa (Prejuízo com Quebras)
      if (totalLossValue > 0) {
          const newTransaction: Transaction = {
              id: Math.random().toString(),
              description: `Quebra/Perda de Material - ${updatedEvent.title}`,
              category: 'DESPESA',
              amount: totalLossValue,
              date: new Date().toISOString().split('T')[0],
              status: 'PENDENTE',
              eventId: eventId
          };
          setTransactions([newTransaction, ...transactions]);
      }
  };

  const handleAddUser = (user: User) => {
    setUsers([user, ...users]);
  };

  const handleUpdateUser = (updatedUser: User) => {
    setUsers(users.map(u => u.id === updatedUser.id ? updatedUser : u));
  };

  const handleDeleteUser = (id: string) => {
    setUsers(users.filter(u => u.id !== id));
  };

  const handleAddRecipe = (newRecipe: Recipe) => {
    setRecipes([...recipes, newRecipe]);
  };

  const handleUpdateRecipe = (updatedRecipe: Recipe) => {
    setRecipes(recipes.map(r => r.id === updatedRecipe.id ? updatedRecipe : r));
  };
  
  const handleAddInventoryItem = (newItem: InventoryItem) => {
      setInventory([...inventory, newItem]);
  }

  const handleUpdateInventory = (item: InventoryItem) => {
    setInventory(inventory.map(i => i.id === item.id ? item : i));
  };

  const handleDeleteInventoryItem = (id: string) => {
    setInventory(inventory.filter(i => i.id !== id));
  };

  const handleAddIngredient = (newIngredient: Ingredient) => {
    setIngredients([...ingredients, newIngredient]);
  };

  const handleUpdateIngredient = (updatedIngredient: Ingredient) => {
    setIngredients(ingredients.map(i => i.id === updatedIngredient.id ? updatedIngredient : i));
  };

  // Nova função para gestão de Escala (Applications)
  const handleUpdateApplications = (newApps: Application[]) => {
      setApplications(newApps);
  };

  const getPageTitle = () => {
    switch(adminView) {
      case 'dashboard': return 'Painel de Controle';
      case 'events': return 'Gerenciar Eventos';
      case 'team': return 'Equipe & Staff';
      case 'finance': return 'Gestão Financeira';
      case 'kitchen': return 'Cozinha & Menu';
      case 'inventory': return 'Acervo & Inventário';
      default: return 'Admin';
    }
  };

  const getPageDescription = () => {
    switch(adminView) {
      case 'dashboard': return 'Visão geral do seu império de buffets.';
      case 'events': return 'Planeje e organize seus próximos eventos.';
      case 'team': return 'Gerencie contratações e avaliações.';
      case 'finance': return 'Análise de custos operacionais e receitas.';
      case 'kitchen': return 'Controle de Fichas Técnicas, KDS e Compras.';
      case 'inventory': return 'Gestão de Louças, Móveis e Materiais.';
      default: return '';
    }
  };

  // Layout Admin (Desktop Only)
  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900 selection:bg-indigo-100">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex-shrink-0 hidden md:flex flex-col fixed h-full shadow-2xl z-20">
        <div className="p-6 border-b border-slate-800 relative group transition-colors hover:bg-slate-800/50">
          <label className="cursor-pointer block mb-3">
             <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
             {systemLogo ? (
                <div className="flex flex-col items-center">
                  <div className="w-full h-40 flex items-center justify-center relative p-2 bg-white/5 rounded-xl border border-white/10 overflow-hidden">
                     <img src={systemLogo} alt="Logo do Sistema" className="w-full h-full object-contain rounded" />
                     <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 backdrop-blur-sm rounded-xl">
                        <div className="flex flex-col items-center">
                           <Icons.Edit className="w-8 h-8 text-white mb-2" />
                           <span className="text-[10px] font-bold text-white uppercase tracking-wider">Alterar Logo</span>
                        </div>
                     </div>
                  </div>
                </div>
             ) : (
                <div className="flex flex-col items-center py-4">
                  <div className="w-16 h-16 bg-indigo-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-500/30 group-hover:bg-indigo-400 transition-colors mb-2">
                    <Icons.Role className="w-8 h-8 text-white" />
                  </div>
                  <span className="text-[9px] text-slate-500 uppercase tracking-widest group-hover:text-indigo-300 transition-colors">Clique p/ Logo</span>
                </div>
             )}
          </label>
          
          {/* Nome do Buffet Editável */}
          <div className="text-center">
             {isEditingName ? (
                <input 
                   autoFocus
                   className="bg-slate-800 text-white font-bold text-xl px-2 py-1 rounded w-full border border-indigo-500 outline-none text-center"
                   value={buffetName}
                   onChange={(e) => setBuffetName(e.target.value)}
                   onBlur={() => setIsEditingName(false)}
                   onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
                />
             ) : (
                <div className="flex items-center justify-center gap-2 group/name cursor-pointer p-1 rounded hover:bg-slate-800" onClick={() => setIsEditingName(true)}>
                   <span className="text-xl font-bold tracking-tight block truncate" title="Clique para editar">{buffetName}</span>
                   <Icons.Edit className="w-3 h-3 text-slate-500 opacity-0 group-hover/name:opacity-100 transition-opacity" />
                </div>
             )}
          </div>
        </div>
        <nav className="p-4 space-y-2 flex-1 overflow-y-auto custom-scrollbar">
          <button 
            onClick={() => setAdminView('dashboard')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 group ${adminView === 'dashboard' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
          >
            <Icons.Dashboard className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">Dashboard</span>
          </button>
          <button 
            onClick={() => setAdminView('events')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 group ${adminView === 'events' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
          >
            <Icons.Calendar className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">Eventos</span>
          </button>
          <button 
            onClick={() => setAdminView('team')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 group ${adminView === 'team' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
          >
            <Icons.People className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">Equipe</span>
          </button>
          <button 
            onClick={() => setAdminView('kitchen')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 group ${adminView === 'kitchen' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
          >
            <Icons.Food className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">Cozinha & Menu</span>
          </button>
          <button 
            onClick={() => setAdminView('inventory')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 group ${adminView === 'inventory' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
          >
            <Icons.Inventory className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">Acervo & Inventário</span>
          </button>
          <button 
            onClick={() => setAdminView('finance')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 group ${adminView === 'finance' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
          >
            <Icons.Wallet className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">Financeiro</span>
          </button>
        </nav>
        
        <div className="p-4 border-t border-slate-800 space-y-4">
           {/* Backup & Restore Controls */}
           <div className="grid grid-cols-2 gap-2">
             <button 
               onClick={handleExportData}
               className="bg-slate-800 hover:bg-slate-700 text-[10px] text-indigo-300 py-2 rounded transition-colors flex flex-col items-center justify-center gap-1 border border-slate-700"
               title="Baixar Backup (JSON)"
             >
               <Icons.Save className="w-4 h-4" /> Exportar
             </button>
             <label className="bg-slate-800 hover:bg-slate-700 text-[10px] text-emerald-300 py-2 rounded transition-colors flex flex-col items-center justify-center gap-1 border border-slate-700 cursor-pointer" title="Restaurar Backup">
                <Icons.UploadCloud className="w-4 h-4" /> Restaurar
                <input type="file" className="hidden" accept=".json" onChange={handleImportData} />
             </label>
           </div>

           <div className="px-4 py-3 rounded-xl bg-slate-800/50 text-xs font-medium text-slate-400 text-center border border-slate-700/50">
             v2.6.0 - Admin Only
           </div>
           <button 
             onClick={handleResetSystem}
             className="w-full text-[10px] text-slate-600 hover:text-rose-500 hover:bg-rose-950/20 py-2 rounded transition-colors flex items-center justify-center gap-1"
           >
             <Icons.Delete className="w-3 h-3" /> Restaurar Fábrica
           </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-8 overflow-y-auto">
        {/* Top Bar Unificado */}
        <header className="flex justify-between items-center mb-10">
          <div className="animate-in slide-in-from-left-4 duration-500">
            <h1 className="text-3xl font-bold text-slate-900 capitalize tracking-tight">
              {getPageTitle()}
            </h1>
            <p className="text-slate-500 text-sm mt-1">{getPageDescription()}</p>
          </div>
          <div className="flex items-center space-x-6">
            <button className="p-2 text-slate-400 hover:text-indigo-600 transition-colors relative">
              <Icons.Bell className="w-6 h-6" />
              <span className="absolute top-1.5 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-slate-50"></span>
            </button>
          </div>
        </header>

        {/* Views */}
        <div className="animate-in fade-in duration-300 pb-10">
            {adminView === 'dashboard' && <AdminDashboard events={events} transactions={transactions} users={users} />}
            {adminView === 'events' && (
                <EventList 
                    events={events} 
                    recipes={recipes} 
                    ingredients={ingredients} 
                    users={users}
                    applications={applications}
                    onAddEvent={handleAddEvent} 
                    onEditEvent={handleEditEvent} 
                    onDeleteEvent={handleDeleteEvent} 
                    onUpdateApplications={handleUpdateApplications}
                    buffetName={buffetName}
                    inventory={inventory}
                />
            )}
            {adminView === 'team' && <TeamList users={users} events={events} onAddUser={handleAddUser} onDeleteUser={handleDeleteUser} onUpdateUser={handleUpdateUser} />}
            {adminView === 'kitchen' && (
              <KitchenModule 
                events={events} 
                recipes={recipes} 
                ingredients={ingredients} 
                onAddRecipe={handleAddRecipe}
                onUpdateRecipe={handleUpdateRecipe}
                onAddIngredient={handleAddIngredient}
                onUpdateIngredient={handleUpdateIngredient}
              />
            )}
            {adminView === 'inventory' && (
              <InventoryDashboard
                inventory={inventory}
                events={events}
                onAddItem={handleAddInventoryItem}
                onUpdateItem={handleUpdateInventory}
                onDeleteItem={handleDeleteInventoryItem}
                onProcessReturns={handleProcessReturns}
              />
            )}
            {adminView === 'finance' && <FinanceDashboard transactions={transactions} events={events} recipes={recipes} ingredients={ingredients} />}
        </div>
      </main>
    </div>
  );
};

export default App;