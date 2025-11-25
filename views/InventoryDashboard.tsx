
import React, { useState, useMemo } from 'react';
import { InventoryItem, Event, EventLogisticsItem } from '../types';
import { Icons } from '../components/Icons';
import { Button } from '../components/Button';

interface InventoryDashboardProps {
  inventory: InventoryItem[];
  events: Event[];
  onAddItem: (item: InventoryItem) => void;
  onUpdateItem: (item: InventoryItem) => void;
  onDeleteItem: (id: string) => void;
  onProcessReturns: (eventId: string, logistics: EventLogisticsItem[]) => void;
}

export const InventoryDashboard: React.FC<InventoryDashboardProps> = ({ 
  inventory, 
  events, 
  onAddItem, 
  onUpdateItem, 
  onDeleteItem,
  onProcessReturns
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('TODOS');
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Dynamic Categories Logic
  const categories = useMemo(() => {
    const defaults = ['LOUÇA', 'TALHER', 'CRISTALERIA', 'MÓVEL', 'TÊXTIL'];
    const used = inventory.map(i => i.category);
    return Array.from(new Set([...defaults, ...used])).sort();
  }, [inventory]);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<InventoryItem>>({
    name: '',
    category: 'LOUÇA',
    totalQuantity: 0,
    minQuantity: 0,
    costReplace: 0
  });

  // Return Processing State
  const [selectedEventId, setSelectedEventId] = useState('');
  const [returnItems, setReturnItems] = useState<EventLogisticsItem[]>([]);

  // --- LÓGICA DE PROJEÇÃO E DISPONIBILIDADE ---
  
  // 1. Calcula itens atualmente "Na Rua" (Em eventos ativos/não retornados)
  const getInUseQuantity = (itemId: string) => {
      return events.reduce((total, event) => {
          // Ignora eventos cancelados
          if (event.status === 'CANCELADO') return total;

          const logItem = event.logistics?.find(l => l.itemId === itemId);
          if (!logItem) return total;

          // CORREÇÃO: Se quantityIn estiver definido (diferente de undefined), o retorno já foi processado.
          // Portanto, nada está mais "em uso". A diferença (perda) já foi abatida do total no handleProcessReturns do App.tsx.
          if (logItem.quantityIn !== undefined) {
              return total;
          }

          // Se não foi processado o retorno ainda, tudo que saiu está em uso.
          return total + logItem.quantityOut;
      }, 0);
  };

  // 2. Projeção de Necessidade Futura (Planejamento)
  const getProjectedNeed = (itemCategory: string) => {
     const next7DaysEvents = events.filter(e => {
        const diffTime = new Date(e.date).getTime() - new Date().getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays >= 0 && diffDays <= 14; 
     });

     let maxDemand = 0;
     const multipliers: Record<string, number> = {
         'LOUÇA': 2.5, 'TALHER': 3, 'CRISTALERIA': 3.5, 'MÓVEL': 1.1, 'TÊXTIL': 1.1
     };

     next7DaysEvents.forEach(e => {
         const demand = e.guestCount * (multipliers[itemCategory] || 1.0);
         if (demand > maxDemand) maxDemand = demand;
     });

     return Math.ceil(maxDemand);
  };

  // Processamento dos Dados para Tabela
  const inventoryData = useMemo(() => {
    return inventory.map(item => {
      const inUse = getInUseQuantity(item.id);
      const available = item.totalQuantity - inUse;
      
      const projectedNeed = getProjectedNeed(item.category);
      const minQty = item.minQuantity || 0;
      
      let status: 'CRITICAL' | 'WARNING' | 'OK' = 'OK';
      
      // Status baseado na Disponibilidade Real vs Demanda Imediata
      if (available < 0) { 
          status = 'CRITICAL'; // Erro de estoque (negativo)
      } else if (available < projectedNeed) {
          status = 'WARNING'; // Vai faltar para o próximo evento
      } else if (item.totalQuantity <= minQty) {
          status = 'WARNING'; // Estoque total baixo
      }
      
      return {
        ...item,
        inUse,
        available,
        projectedNeed,
        status,
        totalValue: item.totalQuantity * item.costReplace
      };
    }).filter(item => {
       const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
       const matchesCategory = filterCategory === 'TODOS' || item.category === filterCategory;
       return matchesSearch && matchesCategory;
    });
  }, [inventory, events, searchTerm, filterCategory]);

  // Totais para o Header
  const totalAssetValue = inventory.reduce((acc, item) => acc + (item.totalQuantity * item.costReplace), 0);
  const itemsInUseTotal = inventoryData.reduce((acc, item) => acc + item.inUse, 0);

  // --- HANDLERS ---

  const handleOpenModal = (item?: InventoryItem) => {
    if (item) {
      setEditingId(item.id);
      setFormData({ ...item });
      setIsCreatingCategory(false);
    } else {
      setEditingId(null);
      setFormData({ name: '', category: 'LOUÇA', totalQuantity: 0, minQuantity: 0, costReplace: 0 });
      setIsCreatingCategory(false);
    }
    setNewCategoryName('');
    setIsModalOpen(true);
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === 'NEW') {
        setIsCreatingCategory(true);
        setFormData({...formData, category: ''});
    } else {
        setIsCreatingCategory(false);
        setFormData({...formData, category: value});
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    const finalCategory = isCreatingCategory ? newCategoryName : formData.category;

    if (editingId) {
      onUpdateItem({ ...formData, category: finalCategory, id: editingId } as InventoryItem);
    } else {
      onAddItem({
        id: Math.random().toString(36).substr(2, 9),
        name: formData.name,
        category: finalCategory || 'OUTROS',
        totalQuantity: Number(formData.totalQuantity),
        minQuantity: Number(formData.minQuantity || 0),
        costReplace: Number(formData.costReplace)
      } as InventoryItem);
    }
    setIsModalOpen(false);
  };

  const handleQuickAdjust = (id: string, amount: number) => {
     const item = inventory.find(i => i.id === id);
     if (item) {
       onUpdateItem({ ...item, totalQuantity: Math.max(0, item.totalQuantity + amount) });
     }
  };

  // --- HANDLERS FOR RETURNS (Check-in) ---
  const openReturnModal = () => {
      setSelectedEventId('');
      setReturnItems([]);
      setIsReturnModalOpen(true);
  };

  const handleEventSelectForReturn = (evtId: string) => {
      setSelectedEventId(evtId);
      const event = events.find(e => e.id === evtId);
      if (event && event.logistics) {
          setReturnItems(event.logistics.map(l => ({
              ...l,
              quantityIn: l.quantityIn !== undefined ? l.quantityIn : l.quantityOut // Default to full return if undefined
          })));
      } else {
          setReturnItems([]);
      }
  };

  const handleReturnQuantityChange = (idx: number, qty: number) => {
      const updated = [...returnItems];
      updated[idx].quantityIn = qty;
      updated[idx].lost = Math.max(0, updated[idx].quantityOut - qty);
      setReturnItems(updated);
  };

  const submitReturns = () => {
      if(!selectedEventId) return;
      onProcessReturns(selectedEventId, returnItems);
      setIsReturnModalOpen(false);
  };

  const inputStyle = "w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none";
  const labelStyle = "block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* HEADER STATS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-slate-900 text-white p-5 rounded-xl shadow-lg shadow-slate-900/20">
           <div className="flex justify-between items-start mb-4">
              <div>
                <p className="text-xs font-bold opacity-60 uppercase tracking-wider">Patrimônio Total</p>
                <h3 className="text-2xl font-bold">R$ {totalAssetValue.toLocaleString('pt-BR')}</h3>
              </div>
              <div className="p-2 bg-white/10 rounded-lg"><Icons.Wallet className="w-5 h-5"/></div>
           </div>
           <p className="text-[10px] opacity-60">Valor de reposição do acervo.</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start">
               <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Em Uso (Eventos)</p>
                  <h3 className="text-2xl font-bold text-indigo-600">{itemsInUseTotal}</h3>
               </div>
               <div className="p-2 bg-indigo-50 rounded-lg text-indigo-500"><Icons.Inventory className="w-5 h-5"/></div>
            </div>
            <p className="text-[10px] text-slate-400">Itens alocados em eventos ativos</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start">
               <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total em Estoque</p>
                  <h3 className="text-2xl font-bold text-slate-800">{inventory.length} SKUs</h3>
               </div>
               <div className="p-2 bg-slate-50 rounded-lg text-slate-500"><Icons.Box className="w-5 h-5"/></div>
            </div>
             <p className="text-[10px] text-slate-400">Itens distintos cadastrados</p>
        </div>
        
        {/* Placeholder for future Stat */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-center items-center text-center opacity-50 border-dashed">
            <span className="text-xs font-bold">Relatórios Avançados</span>
            <span className="text-[10px]">Em breve</span>
        </div>
      </div>

      {/* TOOLBAR */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
         <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
               <Icons.Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400"/>
               <input 
                 className="w-full bg-slate-50 pl-9 pr-4 py-2 rounded-lg text-sm border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                 placeholder="Buscar item..."
                 value={searchTerm}
                 onChange={e => setSearchTerm(e.target.value)}
               />
            </div>
            <select 
              className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-sm font-bold text-slate-700 outline-none"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
               <option value="TODOS">Todas Categorias</option>
               {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
         </div>
         <div className="flex gap-2 w-full md:w-auto">
             <Button variant="secondary" onClick={openReturnModal} className="flex-1 md:flex-none">
                 <Icons.Check className="w-4 h-4 mr-2"/> Processar Retorno
             </Button>
             <Button onClick={() => handleOpenModal()} className="flex-1 md:flex-none">
                <Icons.Add className="w-4 h-4 mr-2"/> Adicionar Item
             </Button>
         </div>
      </div>

      {/* DATA TABLE */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
         <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
               <tr>
                  <th className="px-6 py-4 font-bold text-slate-500 text-xs uppercase">Item / Categoria</th>
                  <th className="px-6 py-4 font-bold text-slate-500 text-xs uppercase text-center">Total</th>
                  <th className="px-6 py-4 font-bold text-indigo-500 text-xs uppercase text-center bg-indigo-50/30">Em Uso</th>
                  <th className="px-6 py-4 font-bold text-emerald-500 text-xs uppercase text-center bg-emerald-50/30">Disponível</th>
                  <th className="px-6 py-4 font-bold text-slate-500 text-xs uppercase text-center">Status</th>
                  <th className="px-6 py-4 font-bold text-slate-500 text-xs uppercase text-right">Ações</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
               {inventoryData.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                     <td className="px-6 py-4">
                        <p className="font-bold text-slate-900">{item.name}</p>
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-500 rounded border border-slate-200 uppercase mt-1 inline-block">
                           {item.category}
                        </span>
                     </td>
                     
                     {/* Total Físico */}
                     <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                           <button onClick={() => handleQuickAdjust(item.id, -1)} className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">-</button>
                           <span className="font-bold text-slate-800">{item.totalQuantity}</span>
                           <button onClick={() => handleQuickAdjust(item.id, 1)} className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">+</button>
                        </div>
                     </td>

                     {/* Em Uso (Eventos) */}
                     <td className="px-6 py-4 text-center bg-indigo-50/10">
                        <span className={`font-bold ${item.inUse > 0 ? 'text-indigo-600' : 'text-slate-300'}`}>
                           {item.inUse}
                        </span>
                     </td>

                     {/* Disponível Real */}
                     <td className="px-6 py-4 text-center bg-emerald-50/10">
                        <span className={`font-bold text-lg ${item.available <= 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                           {item.available}
                        </span>
                     </td>

                     <td className="px-6 py-4 text-center">
                        {item.status === 'CRITICAL' && (
                           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
                              <Icons.Alert className="w-3 h-3 mr-1"/> INDISPONÍVEL
                           </span>
                        )}
                        {item.status === 'WARNING' && (
                           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              BAIXO ESTOQUE
                           </span>
                        )}
                        {item.status === 'OK' && (
                           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-600 border border-emerald-100 opacity-60">
                              OK
                           </span>
                        )}
                        {item.projectedNeed > item.available && item.status !== 'CRITICAL' && (
                            <p className="text-[9px] text-amber-600 font-bold mt-1">Falta p/ Projeção</p>
                        )}
                     </td>

                     <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-60 group-hover:opacity-100 transition-opacity">
                           <button onClick={() => handleOpenModal(item)} className="p-2 hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 rounded transition-colors">
                              <Icons.Edit className="w-4 h-4"/>
                           </button>
                           <button onClick={() => onDeleteItem(item.id)} className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded transition-colors">
                              <Icons.Delete className="w-4 h-4"/>
                           </button>
                        </div>
                     </td>
                  </tr>
               ))}
               {inventoryData.length === 0 && (
                  <tr>
                     <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                        <Icons.Search className="w-12 h-12 mx-auto mb-3 opacity-20"/>
                        <p>Nenhum item encontrado no acervo.</p>
                     </td>
                  </tr>
               )}
            </tbody>
         </table>
      </div>

      {/* ADD/EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md animate-in zoom-in-95">
             <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
               <h3 className="text-lg font-bold text-slate-900">{editingId ? 'Editar Item' : 'Novo Item de Acervo'}</h3>
               <button onClick={() => setIsModalOpen(false)}><Icons.Close className="w-5 h-5 text-slate-400"/></button>
             </div>
             <form id="invForm" onSubmit={handleSubmit} className="p-6 space-y-4">
                <div>
                  <label className={labelStyle}>Nome do Item</label>
                  <input required autoFocus className={inputStyle} value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Ex: Prato Raso Porcelana"/>
                </div>
                <div>
                    <label className={labelStyle}>Categoria</label>
                    <select className={inputStyle} value={isCreatingCategory ? 'NEW' : formData.category} onChange={handleCategoryChange}>
                       {categories.map(c => <option key={c} value={c}>{c}</option>)}
                       <option value="NEW">+ Criar Nova Categoria</option>
                    </select>
                    {isCreatingCategory && (
                       <input className={`${inputStyle} mt-2`} placeholder="Nome da Nova Categoria" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} />
                    )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelStyle}>Quantidade Total (Física)</label>
                    <input type="number" required className={inputStyle} value={formData.totalQuantity} onChange={e => setFormData({...formData, totalQuantity: Number(e.target.value)})}/>
                  </div>
                  <div>
                    <label className={labelStyle}>Mínimo (Alerta)</label>
                    <input type="number" required className={inputStyle} value={formData.minQuantity} onChange={e => setFormData({...formData, minQuantity: Number(e.target.value)})}/>
                  </div>
                </div>
                <div>
                    <label className={labelStyle}>Custo Reposição (R$)</label>
                    <input type="number" step="0.01" className={inputStyle} value={formData.costReplace} onChange={e => setFormData({...formData, costReplace: Number(e.target.value)})}/>
                </div>
             </form>
             <div className="p-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50">
                <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                <Button type="submit" form="invForm">{editingId ? 'Salvar Alterações' : 'Adicionar ao Estoque'}</Button>
             </div>
          </div>
        </div>
      )}

      {/* RETURN PROCESSING MODAL */}
      {isReturnModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl animate-in zoom-in-95">
                  <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">Processar Retorno de Evento</h3>
                        <p className="text-xs text-slate-500">Confira o acervo que retornou e registre perdas.</p>
                      </div>
                      <button onClick={() => setIsReturnModalOpen(false)}><Icons.Close className="w-5 h-5 text-slate-400"/></button>
                  </div>
                  
                  <div className="p-6">
                      <label className={labelStyle}>Selecione o Evento</label>
                      <select 
                        className={`${inputStyle} mb-6`} 
                        value={selectedEventId} 
                        onChange={e => handleEventSelectForReturn(e.target.value)}
                      >
                          <option value="" disabled>Escolha um evento...</option>
                          {events.filter(e => e.logistics && e.logistics.length > 0).map(e => (
                              <option key={e.id} value={e.id}>{e.title} ({new Date(e.date).toLocaleDateString()})</option>
                          ))}
                          {events.filter(e => e.logistics && e.logistics.length > 0).length === 0 && (
                              <option disabled>Nenhum evento com logística ativa.</option>
                          )}
                      </select>

                      {selectedEventId && returnItems.length > 0 ? (
                          <div className="border border-slate-200 rounded-xl overflow-hidden">
                              <table className="w-full text-sm">
                                  <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                                      <tr>
                                          <th className="px-4 py-3 text-left">Item</th>
                                          <th className="px-4 py-3 text-center">Enviado</th>
                                          <th className="px-4 py-3 text-center">Retornado</th>
                                          <th className="px-4 py-3 text-center text-red-500">Quebra</th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                      {returnItems.map((item, idx) => (
                                          <tr key={item.itemId}>
                                              <td className="px-4 py-3 font-medium text-slate-800">{item.itemName}</td>
                                              <td className="px-4 py-3 text-center bg-slate-50">{item.quantityOut}</td>
                                              <td className="px-4 py-3 text-center">
                                                  <input 
                                                    type="number" 
                                                    className="w-16 text-center border border-slate-300 rounded p-1 font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                                                    value={item.quantityIn}
                                                    onChange={e => handleReturnQuantityChange(idx, Number(e.target.value))}
                                                    max={item.quantityOut}
                                                    min={0}
                                                  />
                                              </td>
                                              <td className="px-4 py-3 text-center font-bold text-red-600">
                                                  {item.lost || 0}
                                                  {(item.lost || 0) > 0 && <span className="text-[9px] block text-slate-400">R$ {(item.lost! * item.costReplace).toFixed(2)}</span>}
                                              </td>
                                          </tr>
                                      ))}
                                  </tbody>
                                  <tfoot className="bg-slate-50 border-t border-slate-200">
                                      <tr>
                                          <td colSpan={3} className="px-4 py-3 text-right font-bold text-slate-600">Total Prejuízo Estimado:</td>
                                          <td className="px-4 py-3 text-center font-bold text-red-600">
                                              R$ {returnItems.reduce((acc, i) => acc + ((i.lost || 0) * i.costReplace), 0).toFixed(2)}
                                          </td>
                                      </tr>
                                  </tfoot>
                              </table>
                          </div>
                      ) : selectedEventId ? (
                          <p className="text-center py-8 text-slate-400 italic">Nenhum item pendente de retorno.</p>
                      ) : null}
                  </div>

                  <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => setIsReturnModalOpen(false)}>Cancelar</Button>
                      <Button onClick={submitReturns} disabled={!selectedEventId}>Confirmar Retorno & Baixar Estoque</Button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};
