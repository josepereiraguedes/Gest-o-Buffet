
import React, { useState } from 'react';
import { Event, JobType, JobSlot, Recipe, Ingredient, User, Application, TimelineItem, InventoryItem, EventLogisticsItem } from '../types';
import { Icons } from '../components/Icons';
import { Button } from '../components/Button';
import { generateEventChecklist, generateEventTimeline } from '../services/geminiService';

interface EventListProps {
  events: Event[];
  recipes: Recipe[];
  ingredients: Ingredient[];
  users: User[];
  applications: Application[];
  onAddEvent: (event: Event) => void;
  onEditEvent: (event: Event) => void;
  onDeleteEvent: (id: string) => void;
  onUpdateApplications: (apps: Application[]) => void;
  buffetName: string;
  inventory?: InventoryItem[]; // Injetado para logística
}

export const EventList: React.FC<EventListProps> = ({ events, recipes, ingredients, users, applications, onAddEvent, onEditEvent, onDeleteEvent, onUpdateApplications, buffetName, inventory = [] }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [selectedEventForStaff, setSelectedEventForStaff] = useState<Event | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Menu Builder State
  const [menuMode, setMenuMode] = useState<'FILE' | 'BUILDER'>('BUILDER');
  const [activeCategory, setActiveCategory] = useState<string>('Entradas');

  // Estado do Formulário
  const [newEvent, setNewEvent] = useState<Partial<Event>>({
    title: '',
    date: '',
    time: '18:00',
    duration: '4 horas',
    location: '',
    guestCount: 100,
    description: '',
    checklist: [],
    timeline: [], 
    imageUrl: '',
    layoutImageUrl: '',
    menuFileUrl: '', 
    menuDescription: '',
    menuIds: [], 
    expectedRevenue: 0,
    additionalCosts: 0,
    logistics: []
  });

  // Estado local para saber o tipo de arquivo do menu (para renderizar preview correto)
  const [menuFileType, setMenuFileType] = useState<'image' | 'pdf' | null>(null);

  // Estado para adicionar vagas (Job Slots)
  const [tempJob, setTempJob] = useState<{role: JobType, count: number, rate: number}>({
    role: JobType.WAITER,
    count: 1,
    rate: 150
  });
  const [addedJobs, setAddedJobs] = useState<JobSlot[]>([]);

  // Logistics State
  const [selectedInventoryId, setSelectedInventoryId] = useState('');
  const [logisticsQty, setLogisticsQty] = useState(0);

  // Timeline Helper States
  const [isGeneratingTimeline, setIsGeneratingTimeline] = useState(false);
  const [tempTimelineItem, setTempTimelineItem] = useState<TimelineItem>({ time: '', activity: '', responsible: 'Geral' });

  // --- HELPER PARA DISPONIBILIDADE DO INVENTÁRIO ---
  const getInventoryAvailability = (itemId: string) => {
      const item = inventory.find(i => i.id === itemId);
      if (!item) return { total: 0, available: 0 };

      // Calcular quantos estão em uso em OUTROS eventos ativos
      const inUse = events.reduce((acc, evt) => {
          if (evt.status === 'CANCELADO') return acc;
          if (editingId && evt.id === editingId) return acc;

          const logItem = evt.logistics?.find(l => l.itemId === itemId);
          if (!logItem) return acc;
          
          const stillOut = logItem.quantityIn !== undefined ? 0 : logItem.quantityOut;
          
          return acc + stillOut;
      }, 0);

      return { 
          total: item.totalQuantity, 
          available: Math.max(0, item.totalQuantity - inUse) 
      };
  };

  const selectedItemAvailability = selectedInventoryId ? getInventoryAvailability(selectedInventoryId) : { total: 0, available: 0 };


  // --- LOGIC: MENU BUILDER & COSTING ---

  const calculateRecipeCost = (recipe: Recipe) => {
    if (recipe.costType === 'MANUAL') {
        return recipe.manualCost || 0;
    }
    if ((!recipe.items || recipe.items.length === 0) && recipe.manualCost) {
        return recipe.manualCost;
    }
    return recipe.items.reduce((total, item) => {
      const ing = ingredients.find(i => i.id === item.ingredientId);
      return total + (ing ? ing.costPerUnit * item.quantity : 0);
    }, 0);
  };

  const toggleRecipeSelection = (recipeId: string) => {
    const currentIds = newEvent.menuIds || [];
    if (currentIds.includes(recipeId)) {
      setNewEvent({ ...newEvent, menuIds: currentIds.filter(id => id !== recipeId) });
    } else {
      setNewEvent({ ...newEvent, menuIds: [...currentIds, recipeId] });
    }
  };

  const selectedRecipes = recipes.filter(r => newEvent.menuIds?.includes(r.id));
  const foodCostPerHead = selectedRecipes.reduce((acc, r) => acc + calculateRecipeCost(r), 0);
  const totalFoodCost = foodCostPerHead * (newEvent.guestCount || 0);

  // --- HANDLERS ---

  const handleGenerateChecklist = async () => {
    if (!newEvent.title) return;
    setIsGenerating(true);
    const checklist = await generateEventChecklist(newEvent.title, newEvent.guestCount || 50);
    setNewEvent(prev => ({ ...prev, checklist }));
    setIsGenerating(false);
  };

  const handleGenerateTimeline = async () => {
    if (!newEvent.title || !newEvent.time || !newEvent.duration) {
      alert("Por favor, preencha Título, Início e Duração para gerar o cronograma.");
      return;
    }
    setIsGeneratingTimeline(true);
    const timeline = await generateEventTimeline(
        newEvent.title, 
        newEvent.time, 
        newEvent.duration
    );
    setNewEvent(prev => ({ ...prev, timeline }));
    setIsGeneratingTimeline(false);
  };

  const handleAddTimelineItem = () => {
      if (!tempTimelineItem.time || !tempTimelineItem.activity) return;
      const current = newEvent.timeline || [];
      const updated = [...current, tempTimelineItem].sort((a, b) => a.time.localeCompare(b.time));
      setNewEvent({...newEvent, timeline: updated});
      setTempTimelineItem({ time: '', activity: '', responsible: 'Geral' });
  };

  const handleRemoveTimelineItem = (idx: number) => {
      const current = newEvent.timeline || [];
      const updated = [...current];
      updated.splice(idx, 1);
      setNewEvent({...newEvent, timeline: updated});
  };

  const handleAddLogisticsItem = () => {
      if (!selectedInventoryId || logisticsQty <= 0) return;
      
      const avail = getInventoryAvailability(selectedInventoryId);
      
      if (logisticsQty > avail.available) { 
          alert(`Quantidade indisponível! Você só tem ${avail.available} unidades livres no momento.`);
          return;
      }

      const invItem = inventory.find(i => i.id === selectedInventoryId);
      if (!invItem) return;

      const newItem: EventLogisticsItem = {
          itemId: invItem.id,
          itemName: invItem.name,
          quantityOut: logisticsQty,
          quantityIn: undefined, 
          lost: 0,
          costReplace: invItem.costReplace
      };

      const current = newEvent.logistics || [];
      const exists = current.findIndex(i => i.itemId === newItem.itemId);
      
      let updated;
      if (exists > -1) {
          updated = [...current];
          updated[exists] = newItem;
      } else {
          updated = [...current, newItem];
      }

      setNewEvent({ ...newEvent, logistics: updated });
      setLogisticsQty(0);
      setSelectedInventoryId('');
  };

  const handleRemoveLogisticsItem = (itemId: string) => {
      const updated = (newEvent.logistics || []).filter(i => i.itemId !== itemId);
      setNewEvent({ ...newEvent, logistics: updated });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const imageUrl = URL.createObjectURL(file);
      setNewEvent({ ...newEvent, imageUrl });
    }
  };

  const handleLayoutUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const layoutImageUrl = URL.createObjectURL(file);
      setNewEvent({ ...newEvent, layoutImageUrl });
    }
  };

  const handleMenuUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const url = URL.createObjectURL(file);
      if (file.type === 'application/pdf') {
        setMenuFileType('pdf');
      } else {
        setMenuFileType('image');
      }
      setNewEvent({ ...newEvent, menuFileUrl: url });
    }
  };

  const handleAddJobSlot = () => {
    const newSlot: JobSlot = {
      id: Math.random().toString(36).substr(2, 9),
      role: tempJob.role,
      slotsTotal: tempJob.count,
      slotsTaken: 0, 
      payRate: tempJob.rate,
      description: `Função de ${tempJob.role}`
    };
    setAddedJobs([...addedJobs, newSlot]);
  };

  const handleRemoveJobSlot = (id: string) => {
    setAddedJobs(addedJobs.filter(j => j.id !== id));
  };

  const openModalForCreate = () => {
    setEditingId(null);
    setNewEvent({ 
      title: '', date: '', time: '18:00', duration: '4 horas', location: '', guestCount: 100, 
      description: '', checklist: [], timeline: [], imageUrl: '', layoutImageUrl: '', menuFileUrl: '', menuDescription: '', menuIds: [],
      expectedRevenue: 0, additionalCosts: 0, logistics: []
    });
    setMenuFileType(null);
    setAddedJobs([]);
    setIsModalOpen(true);
    setMenuMode('BUILDER');
  };

  const openModalForEdit = (event: Event) => {
    setEditingId(event.id);
    setNewEvent({ ...event, menuIds: event.menuIds || [], timeline: event.timeline || [], logistics: event.logistics || [] });
    if (event.menuFileUrl) {
       setMenuFileType('image'); 
       setMenuMode('FILE');
    } else {
       setMenuFileType(null);
       setMenuMode('BUILDER');
    }
    setAddedJobs(event.jobs.map(j => ({...j})));
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const eventData: Event = {
      id: editingId || Math.random().toString(36).substr(2, 9),
      title: newEvent.title || 'Evento Sem Título',
      date: newEvent.date || new Date().toISOString().split('T')[0],
      time: newEvent.time || '18:00',
      duration: newEvent.duration || 'Não especificado',
      location: newEvent.location || 'Local a definir',
      status: (newEvent.status as any) || 'EM BREVE',
      description: newEvent.description || '',
      guestCount: newEvent.guestCount || 0,
      checklist: newEvent.checklist || [],
      timeline: newEvent.timeline || [],
      imageUrl: newEvent.imageUrl,
      layoutImageUrl: newEvent.layoutImageUrl,
      menuFileUrl: newEvent.menuFileUrl,
      menuDescription: newEvent.menuDescription,
      menuIds: newEvent.menuIds,
      expectedRevenue: newEvent.expectedRevenue || 0,
      additionalCosts: newEvent.additionalCosts || 0,
      jobs: addedJobs,
      logistics: newEvent.logistics || []
    };

    if (editingId) {
      onEditEvent(eventData);
    } else {
      onAddEvent(eventData);
    }
    
    setIsModalOpen(false);
    setEditingId(null);
  };

  const getNextStatus = (current: Event['status']): Event['status'] => {
    const flow: Record<Event['status'], Event['status']> = {
      'EM BREVE': 'AO VIVO',
      'AO VIVO': 'CONCLUÍDO',
      'CONCLUÍDO': 'CANCELADO',
      'CANCELADO': 'EM BREVE'
    };
    return flow[current] || 'EM BREVE';
  };

  const handleStatusClick = (e: React.MouseEvent, event: Event) => {
    e.stopPropagation();
    const nextStatus = getNextStatus(event.status);
    onEditEvent({ ...event, status: nextStatus });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'EM BREVE': return 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 ring-1 ring-blue-400';
      case 'AO VIVO': return 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 ring-2 ring-emerald-400 animate-pulse';
      case 'CONCLUÍDO': return 'bg-slate-600 text-slate-100 shadow-lg shadow-slate-600/30 ring-1 ring-slate-500';
      case 'CANCELADO': return 'bg-rose-600 text-white shadow-lg shadow-rose-600/30 ring-1 ring-rose-400';
      default: return 'bg-slate-500 text-white';
    }
  };

  // Helper para calcular finanças do evento no card
  const calculateEventFinancials = (event: Event) => {
    const staffCost = event.jobs.reduce((acc, job) => acc + (job.slotsTotal * job.payRate), 0);
    
    let foodCost = 0;
    if(event.menuIds && event.menuIds.length > 0) {
       const eventRecipes = recipes.filter(r => event.menuIds?.includes(r.id));
       const costPerHead = eventRecipes.reduce((acc, r) => acc + calculateRecipeCost(r), 0);
       foodCost = costPerHead * event.guestCount;
    }

    const opsCost = event.additionalCosts || 0;
    const totalCost = staffCost + opsCost + foodCost;
    const revenue = event.expectedRevenue || 0;
    const profit = revenue - totalCost;
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
    
    return { staffCost, opsCost, foodCost, totalCost, revenue, profit, margin };
  };
  
  // --- STAFF MANAGEMENT HANDLERS ---
  const openStaffModal = (event: Event) => {
      setSelectedEventForStaff(event);
      setIsStaffModalOpen(true);
  };

  const sendWhatsAppInvite = (user: User, job: JobSlot, event: Event) => {
      if(!user.phone) return alert('Usuário sem telefone cadastrado.');
      
      const cleanPhone = user.phone.replace(/\D/g, '');
      const msg = `Olá *${user.name.split(' ')[0]}*! 👋\n\nSou do *${buffetName}* e tenho uma oportunidade para você:\n\n📅 *Evento:* ${event.title}\n🗓 *Data:* ${new Date(event.date).toLocaleDateString('pt-BR')}\n⏰ *Hora:* ${event.time}\n📍 *Local:* ${event.location}\n💰 *Cachê:* R$ ${job.payRate}\n\nFunção: *${job.role}*\n\nVocê tem disponibilidade para confirmar presença? Aguardo seu retorno!`;
      
      const url = `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank');
  };

  const confirmUserPresence = (user: User, job: JobSlot, event: Event) => {
      const newApp: Application = {
          id: Math.random().toString(36).substr(2, 9),
          eventId: event.id,
          jobId: job.id,
          userId: user.id,
          status: 'APROVADO',
          eventTitle: event.title,
          eventTime: event.time,
          jobRole: job.role
      };
      
      const updatedApps = [...applications, newApp];
      onUpdateApplications(updatedApps);
      
      const updatedEvent = {
          ...event,
          jobs: event.jobs.map(j => j.id === job.id ? { ...j, slotsTaken: j.slotsTaken + 1 } : j)
      };
      onEditEvent(updatedEvent);
      setSelectedEventForStaff(updatedEvent);
  };
  
  const removeUserPresence = (appId: string, jobId: string, event: Event) => {
      const updatedApps = applications.filter(a => a.id !== appId);
      onUpdateApplications(updatedApps);

       const updatedEvent = {
        ...event,
        jobs: event.jobs.map(j => j.id === jobId ? { ...j, slotsTaken: Math.max(0, j.slotsTaken - 1) } : j)
      };
      onEditEvent(updatedEvent);
      setSelectedEventForStaff(updatedEvent);
  };

  const inputStyle = "w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-slate-400";
  const labelStyle = "block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5";

  const categories = ['Bebidas', 'Entradas', 'Petiscos', 'Jantar', 'Saladas', 'Bolo'];

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={openModalForCreate} className="shadow-xl shadow-indigo-200">
          <Icons.Add className="w-4 h-4 mr-2" />
          Criar Novo Evento
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {events.map((event, idx) => {
          const fin = calculateEventFinancials(event);
          const percentUsed = fin.revenue > 0 ? (fin.totalCost / fin.revenue) * 100 : 0;
          
          return (
            <div 
              key={event.id} 
              className="group bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300 overflow-hidden relative flex flex-col"
              style={{ animationDelay: `${idx * 100}ms` }}
            >
              <div className="h-32 w-full bg-slate-200 relative overflow-hidden">
                {event.imageUrl ? (
                  <img src={event.imageUrl} alt={event.title} className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 ${event.status === 'CANCELADO' || event.status === 'CONCLUÍDO' ? 'grayscale opacity-80' : ''}`} />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                    <Icons.Calendar className="text-white/30 w-12 h-12" />
                  </div>
                )}
                
                <div className="absolute top-3 right-3 z-20">
                  <button 
                    onClick={(e) => handleStatusClick(e, event)}
                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md flex items-center gap-1.5 transition-all active:scale-95 hover:brightness-110 cursor-pointer ${getStatusColor(event.status)}`}
                  >
                    {event.status === 'AO VIVO' && <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />}
                    {event.status}
                  </button>
                </div>
              </div>
              
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-2">
                   <h3 className={`text-lg font-bold leading-tight ${event.status === 'CANCELADO' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                     {event.title}
                   </h3>
                   <div className="flex gap-1 -mr-2">
                      <button onClick={() => openModalForEdit(event)} className="text-slate-300 hover:text-indigo-500 p-1"><Icons.Edit className="w-4 h-4" /></button>
                      <button onClick={() => onDeleteEvent(event.id)} className="text-slate-300 hover:text-red-500 p-1"><Icons.Delete className="w-4 h-4" /></button>
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="flex items-center"><Icons.Calendar className="w-3 h-3 mr-1.5 opacity-70"/> {new Date(event.date).toLocaleDateString('pt-BR')}</div>
                  <div className="flex items-center"><Icons.Time className="w-3 h-3 mr-1.5 opacity-70"/> {event.time}</div>
                  <div className="flex items-center col-span-2"><Icons.People className="w-3 h-3 mr-1.5 opacity-70"/> {event.guestCount} Convidados</div>
                </div>

                {/* Staff Quick Action */}
                <button 
                    onClick={() => openStaffModal(event)}
                    className="w-full mb-4 flex items-center justify-between p-3 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 hover:bg-indigo-100 transition-colors group/btn"
                >
                    <div className="flex items-center gap-2">
                        <div className="bg-white p-1.5 rounded-md shadow-sm group-hover/btn:scale-110 transition-transform"><Icons.People className="w-4 h-4" /></div>
                        <div className="text-left">
                            <p className="text-xs font-bold uppercase">Gestão & Convites</p>
                            <p className="text-[10px] opacity-70">
                                {event.jobs.reduce((acc, j) => acc + j.slotsTaken, 0)}/{event.jobs.reduce((acc, j) => acc + j.slotsTotal, 0)} confirmados
                            </p>
                        </div>
                    </div>
                    <Icons.ChevronDown className="w-4 h-4 -rotate-90" />
                </button>

                {/* ADMIN FINANCIAL OVERVIEW */}
                <div className="mb-5 bg-slate-900 rounded-xl p-4 text-white relative overflow-hidden shadow-inner ring-1 ring-slate-700">
                   <div className="absolute top-0 right-0 p-10 bg-white/5 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

                   <div className="flex justify-between items-start mb-3 relative z-10">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Receita Total</p>
                        <p className="text-lg font-bold text-white">R$ {(fin.revenue).toLocaleString('pt-BR')}</p>
                      </div>
                      <div className={`text-right px-2 py-1 rounded-lg border ${fin.margin >= 30 ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-rose-500/10 border-rose-500/30'}`}>
                         <p className={`text-xs font-bold ${fin.margin >= 30 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {fin.margin.toFixed(0)}% Mg.
                         </p>
                      </div>
                   </div>

                   {/* Progress Bar (Visual Costs) */}
                   <div className="relative z-10 mb-4 group/bar">
                     <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                        <span>Custo Total: R$ {fin.totalCost.toLocaleString('pt-BR')}</span>
                     </div>
                     <div className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden flex ring-1 ring-slate-700">
                        <div className="h-full bg-indigo-500" style={{ width: `${fin.revenue > 0 ? (fin.staffCost/fin.revenue)*100 : 0}%` }} title="Staff"></div>
                        <div className="h-full bg-orange-500" style={{ width: `${fin.revenue > 0 ? (fin.foodCost/fin.revenue)*100 : 0}%` }} title="Comida (CMV)"></div>
                        <div className="h-full bg-rose-500" style={{ width: `${fin.revenue > 0 ? (fin.opsCost/fin.revenue)*100 : 0}%` }} title="Extras"></div>
                     </div>
                   </div>

                   <div className="grid grid-cols-2 gap-4 border-t border-slate-700 pt-3 relative z-10">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">Custo/Pax</p>
                        <p className="text-sm font-bold text-slate-200">R$ {(fin.totalCost / (event.guestCount || 1)).toFixed(0)}</p>
                      </div>
                      <div className="text-right">
                         <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">Lucro Real</p>
                         <p className="text-xl font-bold text-emerald-400">R$ {fin.profit.toLocaleString('pt-BR')}</p>
                      </div>
                   </div>
                </div>

                <div className="space-y-3 mt-auto">
                   {/* Mostrando resumo do cardápio se houver */}
                   {event.menuIds && event.menuIds.length > 0 && (
                     <div className="text-xs text-slate-500 bg-slate-50 p-2 rounded border border-slate-100 flex flex-wrap gap-1">
                        <span className="font-bold mr-1">Menu:</span>
                        {event.menuIds.slice(0, 3).map(mid => {
                           const r = recipes.find(rec => rec.id === mid);
                           return r ? <span key={mid} className="px-1.5 py-0.5 bg-white border rounded text-[10px]">{r.name}</span> : null;
                        })}
                        {event.menuIds.length > 3 && <span>+{event.menuIds.length - 3}</span>}
                     </div>
                   )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* --- MODAL: STAFF MANAGEMENT (WhatsApp & Escala) --- */}
      {isStaffModalOpen && selectedEventForStaff && (
         <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in zoom-in-95 border border-slate-100 overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-900 text-white">
                    <div>
                        <h3 className="text-lg font-bold">Gestão de Escala</h3>
                        <p className="text-xs opacity-70">{selectedEventForStaff.title} • {new Date(selectedEventForStaff.date).toLocaleDateString()}</p>
                    </div>
                    <button onClick={() => setIsStaffModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors">
                        <Icons.Close className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
                    <div className="space-y-6">
                        {selectedEventForStaff.jobs.map(job => {
                             const compatibleUsers = users.filter(u => u.jobPreference === job.role || u.status === 'ATIVO');
                             const confirmedApps = applications.filter(a => a.eventId === selectedEventForStaff.id && a.jobId === job.id && a.status === 'APROVADO');
                             const slotsRemaining = job.slotsTotal - confirmedApps.length;

                             return (
                                 <div key={job.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                                     <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                                         <div className="flex items-center gap-3">
                                             <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shadow-sm">
                                                <Icons.Role className="w-5 h-5"/>
                                             </div>
                                             <div>
                                                 <h4 className="font-bold text-slate-800">{job.role}</h4>
                                                 <p className="text-xs text-slate-500">Cachê: R$ {job.payRate}</p>
                                             </div>
                                         </div>
                                         <div className="text-right">
                                             <span className={`text-xs font-bold px-2 py-1 rounded ${slotsRemaining <= 0 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                                                 {slotsRemaining > 0 ? `${slotsRemaining} vagas restantes` : 'Lotado'}
                                             </span>
                                             <p className="text-[10px] text-slate-400 mt-1">Total: {job.slotsTotal}</p>
                                         </div>
                                     </div>

                                     {confirmedApps.length > 0 && (
                                        <div className="p-4 border-b border-slate-100 bg-emerald-50/30">
                                            <p className="text-[10px] font-bold text-emerald-700 uppercase mb-2">Confirmados na Equipe</p>
                                            <div className="flex flex-wrap gap-2">
                                                {confirmedApps.map(app => {
                                                    const u = users.find(user => user.id === app.userId);
                                                    return (
                                                        <div key={app.id} className="flex items-center gap-2 bg-white border border-emerald-200 pl-1 pr-3 py-1 rounded-full shadow-sm">
                                                            <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold overflow-hidden">
                                                                {u?.imageUrl ? <img src={u.imageUrl} className="w-full h-full object-cover"/> : u?.avatar}
                                                            </div>
                                                            <span className="text-xs font-bold text-emerald-800">{u?.name.split(' ')[0]}</span>
                                                            <button onClick={() => removeUserPresence(app.id, job.id, selectedEventForStaff)} className="text-slate-300 hover:text-red-500 ml-1"><Icons.Close className="w-3 h-3"/></button>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                     )}

                                     <div className="p-4">
                                         <p className="text-[10px] font-bold text-slate-400 uppercase mb-3">Enviar Convites (WhatsApp)</p>
                                         <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                                            {compatibleUsers
                                                .filter(u => !confirmedApps.some(ca => ca.userId === u.id))
                                                .map(user => (
                                                <div key={user.id} className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-100 group">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
                                                            {user.imageUrl ? <img src={user.imageUrl} className="w-full h-full object-cover rounded-full"/> : user.avatar}
                                                        </div>
                                                        <div>
                                                            <p className="text-sm font-bold text-slate-700">{user.name}</p>
                                                            <div className="flex gap-1">
                                                                <span className="text-[10px] text-slate-400">{user.rating?.toFixed(1)} ★</span>
                                                                {user.jobPreference === job.role && <span className="text-[10px] text-indigo-400 font-medium">• Preferencial</span>}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 opacity-60 group-hover:opacity-100 transition-opacity">
                                                        <button 
                                                            onClick={() => sendWhatsAppInvite(user, job, selectedEventForStaff)}
                                                            className="flex items-center gap-1 px-3 py-1.5 bg-[#25D366] text-white rounded text-xs font-bold hover:brightness-110 shadow-sm"
                                                            title="Enviar proposta de trabalho via WhatsApp"
                                                        >
                                                            <Icons.WhatsApp className="w-3 h-3" /> Enviar Convite
                                                        </button>
                                                        <button 
                                                            onClick={() => confirmUserPresence(user, job, selectedEventForStaff)}
                                                            disabled={slotsRemaining <= 0}
                                                            className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 text-white rounded text-xs font-bold hover:bg-slate-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                                            title="Confirmar Presença Manualmente"
                                                        >
                                                            <Icons.Check className="w-3 h-3" /> Confirmar
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                            {compatibleUsers.length === 0 && <p className="text-xs text-slate-400 italic">Nenhum colaborador disponível para esta função.</p>}
                                         </div>
                                     </div>
                                 </div>
                             );
                        })}
                    </div>
                </div>
            </div>
         </div>
      )}

      {/* Create/Edit Event Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[95vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-slate-100">
            
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 flex-shrink-0">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{editingId ? 'Editar Evento' : 'Novo Evento'}</h3>
                <p className="text-xs text-slate-500">Defina os detalhes, equipe e construa o cardápio.</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-full transition-colors">
                <Icons.Close className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
              {/* LEFT COLUMN - FORM */}
              <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar border-r border-slate-100">
                <form id="eventForm" onSubmit={handleSubmit} className="space-y-8">
                  
                  {/* 1. Detalhes Básicos */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                       <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs">1</span>
                       Detalhes do Evento
                    </h4>
                    
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 bg-slate-100 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden relative transition-colors hover:border-indigo-400">
                         {newEvent.imageUrl ? (
                           <img src={newEvent.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                         ) : (
                           <div className="text-center p-2">
                              <Icons.Add className="text-slate-400 mx-auto w-5 h-5 mb-1" />
                              <span className="text-[8px] text-slate-400 block font-bold uppercase">Capa</span>
                           </div>
                         )}
                         <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                      </div>
                      <div className="flex-1">
                        <label className={labelStyle}>Título do Evento</label>
                        <input required className={inputStyle} placeholder="ex: Casamento no Ritz" value={newEvent.title} onChange={e => setNewEvent({...newEvent, title: e.target.value})} />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className={labelStyle}>Data</label>
                        <input type="date" required className={inputStyle} value={newEvent.date} onChange={e => setNewEvent({...newEvent, date: e.target.value})} />
                      </div>
                      <div>
                        <label className={labelStyle}>Nº Convidados (Estimado)</label>
                        <input type="number" required className={inputStyle} value={newEvent.guestCount} onChange={e => setNewEvent({...newEvent, guestCount: Number(e.target.value)})} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className={labelStyle}>Horário Início</label>
                        <input type="time" required className={inputStyle} value={newEvent.time} onChange={e => setNewEvent({...newEvent, time: e.target.value})} />
                      </div>
                      <div>
                        <label className={labelStyle}>Tempo de Festa (Duração)</label>
                        <input required className={inputStyle} placeholder="ex: 6 horas" value={newEvent.duration} onChange={e => setNewEvent({...newEvent, duration: e.target.value})} />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      <div>
                         <label className={labelStyle}>Endereço Completo</label>
                         <input required className={inputStyle} placeholder="Rua, Número, Cidade" value={newEvent.location} onChange={e => setNewEvent({...newEvent, location: e.target.value})} />
                      </div>
                    </div>
                  </div>

                  {/* 2. Menu Selection Mode */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                       <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs">2</span>
                       Gastronomia & Cardápio
                    </h4>

                    <div className="flex bg-slate-100 p-1 rounded-lg">
                       <button 
                         type="button"
                         onClick={() => setMenuMode('BUILDER')}
                         className={`flex-1 py-2 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-2 ${menuMode === 'BUILDER' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
                       >
                         <Icons.Food className="w-4 h-4" /> Construtor de Menu
                       </button>
                       <button 
                         type="button"
                         onClick={() => setMenuMode('FILE')}
                         className={`flex-1 py-2 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-2 ${menuMode === 'FILE' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
                       >
                         <Icons.Menu className="w-4 h-4" /> Upload de Arquivo
                       </button>
                    </div>

                    {menuMode === 'FILE' ? (
                       <div className="w-full h-32 bg-slate-50 rounded-lg border-2 border-dashed border-slate-300 flex flex-col items-center justify-center relative transition-colors hover:border-indigo-400 hover:bg-slate-100 group/upload">
                         {newEvent.menuFileUrl ? (
                           <div className="flex flex-col items-center justify-center p-2">
                             <span className="text-xs font-bold text-slate-700 mb-1">Arquivo Carregado</span>
                             <button onClick={(e) => {e.preventDefault(); setNewEvent({...newEvent, menuFileUrl: ''})}} className="text-xs text-red-500 underline z-10">Remover</button>
                           </div>
                         ) : (
                           <>
                             <Icons.Menu className="text-slate-400 w-8 h-8 mb-2" />
                             <span className="text-xs text-slate-500">Clique para enviar PDF/Imagem</span>
                           </>
                         )}
                         <input type="file" accept="image/*,application/pdf" onChange={handleMenuUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                       </div>
                    ) : (
                       <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 text-center">
                          <p className="text-sm text-indigo-900 font-medium mb-1">Construtor Inteligente Ativo</p>
                          <p className="text-xs text-indigo-500">Selecione os pratos no painel à direita para calcular custos e montar o cardápio.</p>
                       </div>
                    )}
                  </div>

                  {/* 3. Financeiro */}
                  <div className="space-y-4">
                     <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                       <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs">3</span>
                       Financeiro
                    </h4>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                           <label className={labelStyle}>Valor Contrato (Receita)</label>
                           <input type="number" className={inputStyle} value={newEvent.expectedRevenue} onChange={e => setNewEvent({...newEvent, expectedRevenue: Number(e.target.value)})} />
                        </div>
                        <div>
                           <label className={labelStyle}>Custos Extras (Decor/Logística)</label>
                           <input type="number" className={inputStyle} value={newEvent.additionalCosts} onChange={e => setNewEvent({...newEvent, additionalCosts: Number(e.target.value)})} />
                        </div>
                    </div>
                  </div>

                  {/* 4. Staff */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                       <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs">4</span>
                       Equipe
                    </h4>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-3">
                        <div className="grid grid-cols-3 gap-2">
                           <select className={inputStyle} value={tempJob.role} onChange={e => setTempJob({...tempJob, role: e.target.value as JobType})}>
                             {Object.values(JobType).map(role => <option key={role} value={role}>{role}</option>)}
                           </select>
                           <input type="number" className={inputStyle} placeholder="Qtd" value={tempJob.count} onChange={e => setTempJob({...tempJob, count: Number(e.target.value)})} />
                           <input type="number" className={inputStyle} placeholder="R$" value={tempJob.rate} onChange={e => setTempJob({...tempJob, rate: Number(e.target.value)})} />
                        </div>
                        <Button type="button" onClick={handleAddJobSlot} className="w-full h-8 text-xs">Adicionar Vaga</Button>
                    </div>
                    {addedJobs.length > 0 && (
                      <div className="space-y-2">
                        {addedJobs.map(job => (
                           <div key={job.id} className="flex justify-between items-center bg-white p-2 rounded border border-slate-200 text-xs">
                              <span className="font-bold">{job.role} ({job.slotsTotal})</span>
                              <div className="flex items-center gap-2">
                                <span>R$ {job.payRate * job.slotsTotal}</span>
                                <button type="button" onClick={() => handleRemoveJobSlot(job.id)} className="text-red-500 hover:bg-red-50 p-1 rounded"><Icons.Close className="w-3 h-3"/></button>
                              </div>
                           </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 5. Cronograma (Timeline) */}
                  <div className="space-y-4">
                     <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                           <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs">5</span>
                           Cronograma (Run-of-Show)
                        </h4>
                        <Button 
                            type="button" 
                            size="sm" 
                            variant="secondary"
                            onClick={handleGenerateTimeline}
                            isLoading={isGeneratingTimeline}
                            className="text-xs"
                        >
                            <Icons.Star className="w-3 h-3 mr-1" />
                            Gerar com IA
                        </Button>
                     </div>

                     <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        {/* Timeline Visual */}
                        <div className="space-y-4 relative">
                           {/* Vertical Line */}
                           <div className="absolute left-[5.5rem] top-2 bottom-2 w-0.5 bg-indigo-100 z-0"></div>

                           {newEvent.timeline && newEvent.timeline.length > 0 ? newEvent.timeline.map((item, idx) => (
                               <div key={idx} className="relative z-10 flex items-center gap-4 group">
                                   <div className="w-20 text-right text-xs font-bold text-slate-600 font-mono">{item.time}</div>
                                   <div className="w-3 h-3 rounded-full bg-indigo-500 border-2 border-white shadow-sm flex-shrink-0"></div>
                                   <div className="flex-1 bg-white p-2 rounded-lg border border-slate-100 shadow-sm flex justify-between items-center">
                                      <div>
                                          <p className="text-sm font-medium text-slate-800">{item.activity}</p>
                                          <p className="text-[10px] text-slate-400 uppercase tracking-wide">{item.responsible}</p>
                                      </div>
                                      <button type="button" onClick={() => handleRemoveTimelineItem(idx)} className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                         <Icons.Close className="w-3 h-3" />
                                      </button>
                                   </div>
                               </div>
                           )) : (
                               <div className="text-center py-6 text-slate-400 text-xs italic">
                                  Nenhum item no cronograma. Adicione manualmente ou use a IA.
                               </div>
                           )}
                           
                           {/* Add Manual Item */}
                           <div className="relative z-10 flex items-center gap-4 pt-2">
                              <input 
                                  type="time" 
                                  className="w-20 text-right text-xs font-bold bg-white border border-slate-200 rounded px-1 py-1 outline-none focus:ring-1 focus:ring-indigo-500" 
                                  value={tempTimelineItem.time}
                                  onChange={e => setTempTimelineItem({...tempTimelineItem, time: e.target.value})}
                              />
                              <div className="w-3 h-3 rounded-full bg-slate-300 border-2 border-white flex-shrink-0"></div>
                              <div className="flex-1 flex gap-2">
                                  <input 
                                      className="flex-1 text-xs bg-white border border-slate-200 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-500" 
                                      placeholder="Atividade"
                                      value={tempTimelineItem.activity}
                                      onChange={e => setTempTimelineItem({...tempTimelineItem, activity: e.target.value})}
                                  />
                                  <input 
                                      className="w-24 text-xs bg-white border border-slate-200 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-indigo-500" 
                                      placeholder="Resp."
                                      value={tempTimelineItem.responsible}
                                      onChange={e => setTempTimelineItem({...tempTimelineItem, responsible: e.target.value})}
                                  />
                                  <button 
                                    type="button" 
                                    onClick={handleAddTimelineItem}
                                    className="bg-indigo-600 text-white rounded px-2 py-1 text-xs font-bold hover:bg-indigo-700"
                                  >
                                      +
                                  </button>
                              </div>
                           </div>
                        </div>
                     </div>
                  </div>

                  {/* 6. Logística & Acervo */}
                  <div className="space-y-4">
                     <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                       <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs">6</span>
                       Logística & Acervo
                    </h4>
                    
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-3">
                         <div className="flex gap-2">
                             <div className="flex-1">
                                <label className="text-[10px] text-slate-400 mb-1 block uppercase">Item do Acervo</label>
                                <select 
                                    className={inputStyle} 
                                    value={selectedInventoryId} 
                                    onChange={e => setSelectedInventoryId(e.target.value)}
                                >
                                    <option value="" disabled>Selecione um item...</option>
                                    {inventory.map(i => <option key={i.id} value={i.id}>{i.name} ({i.category})</option>)}
                                </select>
                             </div>
                             <div className="w-24">
                                <label className="text-[10px] text-slate-400 mb-1 block uppercase">Qtd (Enviar)</label>
                                <input 
                                    type="number" 
                                    className={inputStyle} 
                                    value={logisticsQty} 
                                    onChange={e => setLogisticsQty(Number(e.target.value))}
                                />
                             </div>
                             <div className="flex items-end">
                                <Button type="button" onClick={handleAddLogisticsItem} className="h-[42px] mb-[1px]">Adicionar</Button>
                             </div>
                         </div>
                         {/* Helper de Disponibilidade */}
                         {selectedInventoryId && (
                            <div className="flex justify-between items-center text-xs px-1">
                               <span className="text-slate-500">Total Físico: <b>{selectedItemAvailability.total}</b></span>
                               <span className={`font-bold ${selectedItemAvailability.available < logisticsQty ? 'text-red-500' : 'text-emerald-600'}`}>
                                  Disponível Agora: {selectedItemAvailability.available} un.
                               </span>
                            </div>
                         )}
                    </div>

                    <div className="space-y-2">
                        {newEvent.logistics && newEvent.logistics.length > 0 ? newEvent.logistics.map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center bg-white p-3 rounded-lg border border-slate-200 text-xs shadow-sm">
                                <div>
                                    <p className="font-bold text-slate-800">{item.itemName}</p>
                                    <p className="text-[10px] text-slate-400">Enviando: {item.quantityOut} un.</p>
                                </div>
                                <button type="button" onClick={() => handleRemoveLogisticsItem(item.itemId)} className="text-slate-300 hover:text-red-500 p-1"><Icons.Delete className="w-4 h-4"/></button>
                            </div>
                        )) : (
                            <p className="text-center py-4 text-xs text-slate-400 italic bg-slate-50 rounded border border-dashed border-slate-200">
                                Nenhum item de acervo vinculado a este evento.
                            </p>
                        )}
                    </div>
                  </div>

                </form>
              </div>

              {/* RIGHT COLUMN - MENU BUILDER INTERFACE */}
              <div className="w-full md:w-[450px] bg-slate-50 flex flex-col border-l border-slate-200 shadow-inner">
                {menuMode === 'BUILDER' ? (
                  <>
                    <div className="p-4 bg-white border-b border-slate-200 shadow-sm z-10">
                       <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-3 flex items-center">
                         <Icons.Food className="w-4 h-4 mr-2 text-indigo-600"/>
                         Selecione os Pratos
                       </h3>
                       
                       {/* Category Tabs */}
                       <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                          {categories.map(cat => (
                             <button
                               key={cat}
                               onClick={() => setActiveCategory(cat)}
                               className={`px-3 py-1.5 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors border ${
                                 activeCategory === cat 
                                 ? 'bg-slate-800 text-white border-slate-800' 
                                 : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
                               }`}
                             >
                               {cat.replace(/_/g, ' ')}
                             </button>
                          ))}
                       </div>
                    </div>

                    {/* Recipe List */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                       {recipes.filter(r => r.category === activeCategory).map(recipe => {
                          const cost = calculateRecipeCost(recipe);
                          const isSelected = newEvent.menuIds?.includes(recipe.id);
                          
                          return (
                             <div 
                               key={recipe.id} 
                               onClick={() => toggleRecipeSelection(recipe.id)}
                               className={`p-3 rounded-xl border cursor-pointer transition-all relative overflow-hidden group ${
                                 isSelected 
                                 ? 'bg-indigo-50 border-indigo-500 shadow-md' 
                                 : 'bg-white border-slate-200 hover:border-indigo-300'
                               }`}
                             >
                                <div className="flex justify-between items-start">
                                   <div className="pr-8">
                                      <h4 className={`text-sm font-bold ${isSelected ? 'text-indigo-900' : 'text-slate-800'}`}>{recipe.name}</h4>
                                      <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">{recipe.instructions || 'Sem descrição.'}</p>
                                   </div>
                                   <div className="text-right">
                                      <span className="block text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                                        R$ {cost.toFixed(2)}
                                      </span>
                                      <span className="text-[10px] text-slate-400 mt-1 block">/ pax</span>
                                   </div>
                                </div>
                                {isSelected && (
                                   <div className="absolute top-2 right-2 text-indigo-600">
                                      <Icons.Check className="w-5 h-5 fill-current" />
                                   </div>
                                )}
                             </div>
                          );
                       })}
                       {recipes.filter(r => r.category === activeCategory).length === 0 && (
                          <div className="text-center py-10 text-slate-400 italic text-xs">
                             Nenhum prato cadastrado nesta categoria.
                          </div>
                       )}
                    </div>

                    {/* Financial Summary Footer */}
                    <div className="p-4 bg-slate-900 text-white mt-auto shadow-2xl">
                       <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3 border-b border-slate-700 pb-2">
                          Resumo do Cardápio
                       </h4>
                       
                       <div className="space-y-2 mb-4">
                          <div className="flex justify-between text-xs">
                             <span className="text-slate-300">Itens Selecionados</span>
                             <span className="font-bold">{newEvent.menuIds?.length || 0}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                             <span className="text-slate-300">Custo Comida / Pessoa</span>
                             <span className="font-bold text-orange-300">R$ {foodCostPerHead.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                             <span className="text-slate-300">Custo Total Comida ({newEvent.guestCount} pax)</span>
                             <span className="font-bold text-orange-300">R$ {totalFoodCost.toFixed(2)}</span>
                          </div>
                       </div>

                       <div className="pt-3 border-t border-slate-700">
                          {(() => {
                             // Cálculo rápido de Lucro Estimado no painel
                             const rev = newEvent.expectedRevenue || 0;
                             const staff = addedJobs.reduce((acc, j) => acc + (j.payRate * j.slotsTotal), 0);
                             const extra = newEvent.additionalCosts || 0;
                             const profit = rev - (staff + extra + totalFoodCost);
                             return (
                                <div className="flex justify-between items-center">
                                   <span className="text-xs font-bold text-slate-400">LUCRO PROJETADO</span>
                                   <span className={`text-lg font-bold ${profit > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                      R$ {profit.toFixed(2)}
                                   </span>
                                </div>
                             )
                          })()}
                       </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-full p-8 text-center bg-slate-50">
                     <div>
                        <Icons.Menu className="w-16 h-16 text-slate-200 mx-auto mb-4" />
                        <h4 className="font-bold text-slate-400">Modo Arquivo</h4>
                        <p className="text-xs text-slate-400 mt-2">Você optou por usar um arquivo pronto.<br/>O cálculo de custo automático está desativado.</p>
                     </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end space-x-3 flex-shrink-0">
              <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" form="eventForm">
                 {editingId ? 'Salvar Alterações' : 'Publicar Evento'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};