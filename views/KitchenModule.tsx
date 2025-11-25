
import React, { useState, useMemo } from 'react';
import { Event, Recipe, Ingredient } from '../types';
import { Icons } from '../components/Icons';
import { Button } from '../components/Button';

interface KitchenModuleProps {
  events: Event[];
  recipes: Recipe[];
  ingredients: Ingredient[];
  onAddRecipe: (recipe: Recipe) => void;
  onUpdateRecipe?: (recipe: Recipe) => void;
  onAddIngredient?: (ingredient: Ingredient) => void;
  onUpdateIngredient?: (ingredient: Ingredient) => void;
}

export const KitchenModule: React.FC<KitchenModuleProps> = ({ 
  events, 
  recipes, 
  ingredients, 
  onAddRecipe,
  onUpdateRecipe,
  onAddIngredient,
  onUpdateIngredient
}) => {
  const [activeTab, setActiveTab] = useState<'RECIPES' | 'SHOPPING' | 'KDS'>('RECIPES');
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id || '');

  // --- STATES FOR MODALS ---
  const [isRecipeModalOpen, setIsRecipeModalOpen] = useState(false);
  const [isIngredientModalOpen, setIsIngredientModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  
  // --- EDITING STATES ---
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);

  // --- DYNAMIC CATEGORIES ---
  const categories = useMemo(() => {
    const defaults = ['Bebidas', 'Entradas', 'Petiscos', 'Jantar', 'Saladas', 'Bolo'];
    const used = recipes.map(r => r.category);
    return Array.from(new Set([...defaults, ...used].filter(Boolean))).sort();
  }, [recipes]);

  const ingredientCategories = useMemo(() => {
    const defaults = ['Mercearia', 'Hortifruti', 'Carnes', 'Pescados', 'Laticínios', 'Bebidas', 'Outros'];
    const used = ingredients.map(i => i.category || 'Outros');
    return Array.from(new Set([...defaults, ...used].filter(Boolean))).sort();
  }, [ingredients]);
  
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  
  const [newIngredientCategoryName, setNewIngredientCategoryName] = useState('');
  const [isCreatingIngredientCategory, setIsCreatingIngredientCategory] = useState(false);

  // --- STATE FOR NEW RECIPE ---
  const [newRecipe, setNewRecipe] = useState<Partial<Recipe>>({
    name: '',
    category: 'Jantar',
    preparationTime: '',
    instructions: '', 
    items: [],
    costType: 'AUTOMATIC',
    manualCost: 0
  });
  const [tempIngredient, setTempIngredient] = useState<{id: string, qty: number}>({id: '', qty: 0.1});

  // --- STATE FOR NEW INGREDIENT ---
  const [newIngredient, setNewIngredient] = useState<Partial<Ingredient>>({
    name: '',
    unit: 'kg',
    costPerUnit: 0,
    category: 'Mercearia'
  });

  // --- LOGIC: RECIPES (Ficha Técnica) ---
  const calculateRecipeCost = (recipe: Partial<Recipe>) => {
    if (recipe.costType === 'MANUAL') {
        return recipe.manualCost || 0;
    }
    if (!recipe.items) return 0;
    return recipe.items.reduce((total, item) => {
      const ing = ingredients.find(i => i.id === item.ingredientId);
      return total + (ing ? ing.costPerUnit * item.quantity : 0);
    }, 0);
  };

  const handleAddIngredientToRecipe = () => {
    const ingId = tempIngredient.id || ingredients[0]?.id;
    if(!ingId || tempIngredient.qty <= 0) return;
    
    const exists = newRecipe.items?.find(i => i.ingredientId === ingId);
    if(exists) return;

    setNewRecipe({
      ...newRecipe,
      items: [...(newRecipe.items || []), { ingredientId: ingId, quantity: tempIngredient.qty }]
    });
  };

  const handleRemoveIngredientFromRecipe = (index: number) => {
    const updatedItems = [...(newRecipe.items || [])];
    updatedItems.splice(index, 1);
    setNewRecipe({ ...newRecipe, items: updatedItems });
  };

  const handleUpdateRecipeItemQuantity = (index: number, newQty: number) => {
    const updatedItems = [...(newRecipe.items || [])];
    updatedItems[index].quantity = newQty;
    setNewRecipe({ ...newRecipe, items: updatedItems });
  };

  const handleUpdateIngredientCostDirectly = (ingredientId: string, newCost: number) => {
    const ing = ingredients.find(i => i.id === ingredientId);
    if (ing && onUpdateIngredient) {
      onUpdateIngredient({ ...ing, costPerUnit: newCost });
    }
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === 'NEW') {
        setIsCreatingCategory(true);
        setNewRecipe({...newRecipe, category: ''});
    } else {
        setIsCreatingCategory(false);
        setNewRecipe({...newRecipe, category: value});
    }
  };

  const handleIngredientCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === 'NEW') {
        setIsCreatingIngredientCategory(true);
        setNewIngredient({...newIngredient, category: ''});
    } else {
        setIsCreatingIngredientCategory(false);
        setNewIngredient({...newIngredient, category: value});
    }
  };

  const openRecipeModalForCreate = () => {
    setEditingRecipeId(null);
    setNewRecipe({ 
        name: '', 
        category: 'Jantar', 
        preparationTime: '', 
        instructions: '', 
        items: [],
        costType: 'AUTOMATIC',
        manualCost: 0
    });
    setTempIngredient({ id: ingredients[0]?.id || '', qty: 0.1 });
    setIsRecipeModalOpen(true);
  };

  const openRecipeModalForEdit = (recipe: Recipe) => {
    setEditingRecipeId(recipe.id);
    setNewRecipe({ ...recipe, costType: recipe.costType || 'AUTOMATIC', manualCost: recipe.manualCost || 0 });
    setTempIngredient({ id: ingredients[0]?.id || '', qty: 0.1 });
    setIsRecipeModalOpen(true);
  };

  const handleSaveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if(!newRecipe.name) return;

    const finalCategory = isCreatingCategory ? newCategoryName : newRecipe.category;

    const recipeData: Recipe = {
      id: editingRecipeId || Math.random().toString(36).substr(2, 9),
      name: newRecipe.name,
      category: finalCategory || 'Jantar',
      preparationTime: newRecipe.preparationTime || '30 min',
      instructions: newRecipe.instructions,
      items: newRecipe.items || [],
      imageUrl: newRecipe.imageUrl,
      costType: newRecipe.costType,
      manualCost: Number(newRecipe.manualCost)
    };
    
    if (editingRecipeId && onUpdateRecipe) {
      onUpdateRecipe(recipeData);
    } else {
      onAddRecipe(recipeData);
    }

    setIsRecipeModalOpen(false);
    setNewRecipe({ name: '', category: 'Jantar', preparationTime: '', instructions: '', items: [] });
    setIsCreatingCategory(false);
    setNewCategoryName('');
    setEditingRecipeId(null);
  };

  const handleSaveIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngredient.name || !onAddIngredient) return;

    const finalCategory = isCreatingIngredientCategory ? newIngredientCategoryName : newIngredient.category;
    
    const ingredient: Ingredient = {
      id: Math.random().toString(36).substr(2, 9),
      name: newIngredient.name,
      unit: newIngredient.unit as any,
      costPerUnit: Number(newIngredient.costPerUnit),
      category: finalCategory || 'Outros'
    };

    onAddIngredient(ingredient);
    setIsIngredientModalOpen(false);
    setNewIngredient({ name: '', unit: 'kg', costPerUnit: 0, category: 'Mercearia' });
    setIsCreatingIngredientCategory(false);
    setNewIngredientCategoryName('');
  };

  // --- LOGIC: SHOPPING LIST ---
  const generateShoppingList = (evtId: string) => {
    const event = events.find(e => e.id === evtId);
    if (!event || !event.menuIds) return [];

    const shoppingMap = new Map<string, number>(); 

    event.menuIds.forEach(recipeId => {
      const recipe = recipes.find(r => r.id === recipeId);
      if (recipe && recipe.items) {
        recipe.items.forEach(item => {
          const totalNeeded = item.quantity * event.guestCount;
          const current = shoppingMap.get(item.ingredientId) || 0;
          shoppingMap.set(item.ingredientId, current + totalNeeded);
        });
      }
    });

    return Array.from(shoppingMap.entries()).map(([ingId, qty]) => {
      const ing = ingredients.find(i => i.id === ingId);
      return {
        ingredient: ing,
        quantity: qty,
        estimatedCost: ing ? ing.costPerUnit * qty : 0
      };
    });
  };

  const currentShoppingList = generateShoppingList(selectedEventId);
  const totalShoppingCost = currentShoppingList.reduce((acc, item) => acc + item.estimatedCost, 0);

  const inputStyle = "w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none";
  const labelStyle = "block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1";

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* HEADER NAV */}
      <div className="flex flex-col md:flex-row justify-end items-center bg-white p-2 rounded-xl border border-slate-100 shadow-sm gap-4">
        <div className="flex bg-slate-50 p-1 rounded-lg overflow-x-auto w-full md:w-auto">
           {[
             { id: 'RECIPES', label: 'Fichas Técnicas', icon: Icons.Recipe },
             { id: 'SHOPPING', label: 'Compras', icon: Icons.Cart },
             { id: 'KDS', label: 'KDS (Cozinha)', icon: Icons.Fire },
           ].map(tab => (
             <button
               key={tab.id}
               onClick={() => setActiveTab(tab.id as any)}
               className={`flex items-center px-4 py-2 rounded-md text-sm font-bold transition-all whitespace-nowrap flex-1 md:flex-none justify-center ${activeTab === tab.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
             >
               <tab.icon className="w-4 h-4 mr-2" />
               <span className="hidden md:inline">{tab.label}</span>
             </button>
           ))}
        </div>
      </div>

      {/* CONTENT: RECIPES */}
      {activeTab === 'RECIPES' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
           <div className="lg:col-span-2 space-y-4">
              <div className="flex justify-between items-center">
                 <h3 className="font-bold text-slate-800">Pratos Cadastrados</h3>
                 <Button size="sm" onClick={openRecipeModalForCreate}><Icons.Add className="w-4 h-4 mr-1"/> Novo Prato</Button>
              </div>
              <div className="grid gap-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                {recipes.map(recipe => {
                  const cost = calculateRecipeCost(recipe);
                  return (
                    <div key={recipe.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm hover:border-indigo-200 transition-colors flex gap-4 group relative">
                       <button 
                          onClick={() => openRecipeModalForEdit(recipe)}
                          className="absolute top-2 right-2 p-2 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors z-10"
                          title="Editar Receita"
                       >
                          <Icons.Edit className="w-4 h-4" />
                       </button>

                       <div className="w-20 h-20 bg-slate-100 rounded-lg flex-shrink-0 overflow-hidden relative">
                          {recipe.imageUrl ? <img src={recipe.imageUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-slate-300"><Icons.Food/></div>}
                       </div>
                       <div className="flex-1 pr-8"> 
                          <div className="flex flex-col items-start mb-2">
                             <h4 className="font-bold text-slate-900 leading-tight">{recipe.name}</h4>
                             <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full inline-block mt-1 border border-indigo-100">
                                {recipe.category.replace(/_/g, ' ')}
                             </span>
                          </div>
                          
                          <p className="text-xs text-slate-500 line-clamp-2">{recipe.instructions || 'Sem instruções.'}</p>
                          <div className="mt-3 flex items-center gap-4 text-xs font-medium">
                             <span className="flex items-center text-slate-600"><Icons.Time className="w-3 h-3 mr-1"/> {recipe.preparationTime}</span>
                             <span className="flex items-center text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded">R$ {cost.toFixed(2)} / pax</span>
                             <span className="text-slate-400">
                                {recipe.costType === 'MANUAL' ? '(Custo Fixo)' : `(${recipe.items.length} itens)`}
                             </span>
                          </div>
                       </div>
                    </div>
                  );
                })}
              </div>
           </div>

           <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 h-fit sticky top-6 lg:col-span-1 flex flex-col max-h-[80vh]">
              <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-slate-800 flex items-center">
                    <Icons.Inventory className="w-4 h-4 mr-2"/> Insumos
                  </h3>
                  <button onClick={() => setIsIngredientModalOpen(true)} className="p-1.5 bg-white border border-slate-200 rounded hover:bg-slate-100 text-slate-600" title="Novo Insumo">
                    <Icons.Add className="w-4 h-4" />
                  </button>
              </div>
              
              <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-slate-100 flex-1 overflow-y-auto custom-scrollbar">
                <div className="divide-y divide-slate-50">
                   {ingredientCategories.map(cat => {
                     const catIngredients = ingredients.filter(i => (i.category || 'Outros') === cat);
                     if (catIngredients.length === 0) return null;
                     
                     return (
                       <div key={cat}>
                         <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider sticky top-0">
                           {cat}
                         </div>
                         {catIngredients.map(ing => (
                            <div key={ing.id} className="flex justify-between items-center p-3 hover:bg-slate-50 transition-colors group">
                               <div className="flex flex-col">
                                  <span className="font-medium text-slate-700 text-xs">{ing.name}</span>
                                  <span className="text-[10px] text-slate-400">{ing.unit}</span>
                               </div>
                               <div className="flex flex-col items-end">
                                 <span className="text-xs font-bold text-slate-600">R$ {ing.costPerUnit.toFixed(2)}</span>
                               </div>
                            </div>
                         ))}
                       </div>
                     );
                   })}
                </div>
              </div>
           </div>
        </div>
      )}

      {/* CONTENT: SHOPPING LIST */}
      {activeTab === 'SHOPPING' && (
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm min-h-[500px]">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Gerador de Lista de Compras</h3>
                <p className="text-sm text-slate-500">Selecione o evento para calcular a quantidade exata de insumos.</p>
              </div>
              <div className="flex items-center gap-2">
                 <select 
                   className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                   value={selectedEventId}
                   onChange={(e) => setSelectedEventId(e.target.value)}
                 >
                    {events.map(e => (
                      <option key={e.id} value={e.id}>{e.title} ({e.guestCount} pax)</option>
                    ))}
                 </select>
                 <Button onClick={() => setIsPrintModalOpen(true)}><Icons.Download className="w-4 h-4 mr-2"/> Exportar / Imprimir</Button>
              </div>
           </div>

           {events.find(e => e.id === selectedEventId)?.menuIds ? (
             <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="md:col-span-2 bg-slate-50 p-8 rounded-xl border border-slate-200 shadow-inner font-mono relative">
                   <h4 className="text-center font-bold text-slate-900 text-lg border-b-2 border-dashed border-slate-300 pb-4 mb-4 uppercase tracking-widest">
                     Lista de Compras
                   </h4>
                   <table className="w-full text-sm mb-6">
                      <thead>
                        <tr className="border-b border-slate-300">
                          <th className="text-left py-2">ITEM</th>
                          <th className="text-center py-2">QTD</th>
                          <th className="text-right py-2">ESTIMADO</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dashed divide-slate-300">
                        {currentShoppingList.map((item, i) => (
                           <tr key={i}>
                              <td className="py-2">{item.ingredient?.name}</td>
                              <td className="text-center py-2 font-bold">{item.quantity.toFixed(1)} {item.ingredient?.unit}</td>
                              <td className="text-right py-2">R$ {item.estimatedCost.toFixed(2)}</td>
                           </tr>
                        ))}
                      </tbody>
                   </table>
                   <div className="border-t-2 border-dashed border-slate-300 pt-4 flex justify-between items-center text-lg font-bold text-slate-900">
                      <span>TOTAL ESTIMADO (CMV)</span>
                      <span>R$ {totalShoppingCost.toFixed(2)}</span>
                   </div>
                </div>
             </div>
           ) : (
             <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                <Icons.Recipe className="w-16 h-16 mb-4 opacity-20"/>
                <p>Nenhuma ficha técnica vinculada a este evento.</p>
             </div>
           )}
        </div>
      )}

      {/* CONTENT: KDS */}
      {activeTab === 'KDS' && (
         <div className="flex flex-col items-center justify-center h-96 text-center text-slate-400 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
            <Icons.Fire className="w-16 h-16 mb-4 text-orange-200"/>
            <h3 className="font-bold text-slate-600 text-lg">Kitchen Display System</h3>
            <p className="max-w-md mx-auto mt-2 text-sm">Esta tela seria usada dentro da cozinha para visualizar os pedidos em tempo real. Em construção.</p>
         </div>
      )}

      {/* --- MODALS --- */}

      {/* PRINT MODAL */}
      {isPrintModalOpen && (
         <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
            <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95">
               <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
                  <h3 className="font-bold">Visualização de Impressão</h3>
                  <button onClick={() => setIsPrintModalOpen(false)}><Icons.Close className="w-5 h-5"/></button>
               </div>
               <div className="p-8 bg-white text-black font-mono text-xs overflow-y-auto max-h-[60vh] print-area" id="print-area">
                   <div className="text-center mb-6 border-b border-black pb-4">
                      <h1 className="text-xl font-bold uppercase mb-1">Lista de Compras</h1>
                      <p>{events.find(e => e.id === selectedEventId)?.title}</p>
                      <p className="text-[10px] mt-1">{new Date().toLocaleDateString()} - BuffetFlow System</p>
                   </div>
                   <table className="w-full mb-6">
                      <thead>
                        <tr className="border-b border-black">
                          <th className="text-left py-1">QTD</th>
                          <th className="text-left py-1">UN</th>
                          <th className="text-left py-1">ITEM</th>
                          <th className="text-right py-1">R$ EST.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentShoppingList.map((item, i) => (
                           <tr key={i} className="border-b border-gray-200">
                              <td className="py-2 font-bold">{item.quantity.toFixed(2)}</td>
                              <td className="py-2">{item.ingredient?.unit}</td>
                              <td className="py-2">{item.ingredient?.name}</td>
                              <td className="py-2 text-right">{item.estimatedCost.toFixed(2)}</td>
                           </tr>
                        ))}
                      </tbody>
                   </table>
                   <div className="text-right font-bold text-sm border-t border-black pt-2">
                      TOTAL PREVISTO: R$ {totalShoppingCost.toFixed(2)}
                   </div>
               </div>
               <div className="p-4 bg-slate-100 flex justify-end gap-2 border-t border-slate-200">
                  <Button variant="ghost" onClick={() => setIsPrintModalOpen(false)}>Fechar</Button>
                  <Button onClick={handlePrint} className="bg-black text-white hover:bg-slate-800">
                     <Icons.Download className="w-4 h-4 mr-2" /> Imprimir (Ctrl+P)
                  </Button>
               </div>
            </div>
         </div>
      )}

      {/* RECIPE MODAL */}
      {isRecipeModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[95vh] flex flex-col overflow-hidden animate-in zoom-in-95">
             <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
               <h3 className="text-lg font-bold text-slate-900">{editingRecipeId ? 'Editar Prato' : 'Nova Ficha Técnica'}</h3>
               <button onClick={() => setIsRecipeModalOpen(false)}><Icons.Close className="w-5 h-5 text-slate-400"/></button>
             </div>
             <div className="p-6 overflow-y-auto custom-scrollbar">
                <form id="recipeForm" onSubmit={handleSaveRecipe} className="space-y-4">
                   <div>
                     <label className={labelStyle}>Nome do Prato</label>
                     <input required className={inputStyle} value={newRecipe.name} onChange={e => setNewRecipe({...newRecipe, name: e.target.value})} placeholder="Ex: Risoto de Funghi"/>
                   </div>
                   
                   <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className={labelStyle}>Categoria</label>
                        <select className={inputStyle} value={isCreatingCategory ? 'NEW' : newRecipe.category} onChange={handleCategoryChange}>
                           {categories.map(c => <option key={c} value={c}>{c}</option>)}
                           <option value="NEW">+ Criar Nova Categoria</option>
                        </select>
                        {isCreatingCategory && (
                           <input autoFocus className={`${inputStyle} mt-2`} placeholder="Nome da Categoria" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} />
                        )}
                      </div>
                      <div>
                        <label className={labelStyle}>Tempo de Preparo</label>
                        <input className={inputStyle} value={newRecipe.preparationTime} onChange={e => setNewRecipe({...newRecipe, preparationTime: e.target.value})} placeholder="Ex: 45 min"/>
                      </div>
                   </div>

                   <div>
                      <label className={labelStyle}>Método de Custo</label>
                      <div className="flex gap-4 mb-2">
                          <label className="flex items-center gap-2 text-sm cursor-pointer">
                             <input type="radio" name="costType" checked={newRecipe.costType === 'AUTOMATIC'} onChange={() => setNewRecipe({...newRecipe, costType: 'AUTOMATIC'})} />
                             Automático (Soma dos Ingredientes)
                          </label>
                          <label className="flex items-center gap-2 text-sm cursor-pointer">
                             <input type="radio" name="costType" checked={newRecipe.costType === 'MANUAL'} onChange={() => setNewRecipe({...newRecipe, costType: 'MANUAL'})} />
                             Manual (Preço Fixo)
                          </label>
                      </div>
                   </div>

                   {newRecipe.costType === 'MANUAL' ? (
                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <label className={labelStyle}>Custo Fixo por Pessoa (R$)</label>
                          <input type="number" step="0.01" className={inputStyle} value={newRecipe.manualCost} onChange={e => setNewRecipe({...newRecipe, manualCost: Number(e.target.value)})} placeholder="0.00"/>
                          <p className="text-xs text-slate-500 mt-2">Use esta opção para itens comprados prontos ou serviços cobrados por unidade fixa (ex: Mesa de Frios fechada).</p>
                      </div>
                   ) : (
                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <label className={labelStyle}>Composição (Ingredientes)</label>
                          <div className="flex gap-2 mb-3 items-end">
                             <div className="flex-1">
                                <label className="text-[10px] text-slate-400 mb-1 block">Escolher Insumo</label>
                                <div className="flex">
                                  <select 
                                    className={`${inputStyle} rounded-r-none border-r-0`} 
                                    value={tempIngredient.id} 
                                    onChange={e => setTempIngredient({...tempIngredient, id: e.target.value})}
                                  >
                                    <option value="" disabled>Selecione...</option>
                                    {ingredients.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
                                  </select>
                                  <button 
                                    type="button" 
                                    onClick={() => setIsIngredientModalOpen(true)}
                                    className="bg-emerald-50 border border-emerald-200 border-l-0 rounded-r-lg px-3 hover:bg-emerald-100 text-emerald-600 font-bold text-lg leading-none"
                                    title="Criar Novo Insumo"
                                  >
                                    +
                                  </button>
                                </div>
                             </div>
                             <div className="w-24">
                                <label className="text-[10px] text-slate-400 mb-1 block">Qtd (Per Capita)</label>
                                <input type="number" step="0.001" className={inputStyle} placeholder="Qtd" value={tempIngredient.qty} onChange={e => setTempIngredient({...tempIngredient, qty: Number(e.target.value)})}/>
                             </div>
                             <Button type="button" onClick={handleAddIngredientToRecipe} className="h-[38px]">Adicionar</Button>
                          </div>
                          
                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                             {newRecipe.items?.map((item, idx) => {
                                const ing = ingredients.find(i => i.id === item.ingredientId);
                                if (!ing) return null;
                                return (
                                  <div key={idx} className="grid grid-cols-12 items-center gap-2 text-xs bg-white p-2 rounded border border-slate-100 shadow-sm group">
                                     <span className="col-span-4 font-medium truncate" title={ing.name}>{ing.name}</span>
                                     
                                     <div className="col-span-3 flex items-center bg-slate-50 rounded px-1 border border-slate-200">
                                       <span className="text-[9px] text-slate-400 mr-1">Qtd:</span>
                                       <input 
                                          type="number" 
                                          step="0.001" 
                                          className="w-full bg-transparent outline-none text-center font-bold text-slate-700"
                                          value={item.quantity}
                                          onChange={(e) => handleUpdateRecipeItemQuantity(idx, Number(e.target.value))}
                                       />
                                     </div>
                                     <span className="col-span-1 text-[9px] text-slate-400">{ing.unit}</span>

                                     <div className="col-span-3 flex items-center bg-slate-50 rounded px-1 border border-slate-200 group-hover:border-indigo-200 transition-colors" title="Alterar preço base do ingrediente">
                                       <span className="text-[9px] text-slate-400 mr-1">R$</span>
                                       <input 
                                          type="number" 
                                          step="0.01" 
                                          className="w-full bg-transparent outline-none text-slate-700 font-medium"
                                          value={ing.costPerUnit}
                                          onChange={(e) => handleUpdateIngredientCostDirectly(ing.id, Number(e.target.value))}
                                       />
                                     </div>

                                     <button type="button" onClick={() => handleRemoveIngredientFromRecipe(idx)} className="col-span-1 text-slate-300 hover:text-red-500 flex justify-end"><Icons.Close className="w-3 h-3"/></button>
                                  </div>
                                );
                             })}
                             {(!newRecipe.items || newRecipe.items.length === 0) && <p className="text-xs text-slate-400 italic">Nenhum ingrediente adicionado.</p>}
                          </div>
                          <div className="mt-3 flex justify-between items-center border-t border-slate-200 pt-3">
                             <span className="text-[10px] text-slate-400">Preços alterados acima atualizam o estoque global.</span>
                             <span className="text-sm font-bold text-emerald-600">
                                Custo Calculado: R$ {calculateRecipeCost(newRecipe).toFixed(2)}
                             </span>
                          </div>
                      </div>
                   )}

                   <div>
                     <label className={labelStyle}>Instruções / Modo de Preparo</label>
                     <textarea className={inputStyle} rows={3} value={newRecipe.instructions} onChange={e => setNewRecipe({...newRecipe, instructions: e.target.value})} placeholder="Passo a passo resumido..."/>
                   </div>
                </form>
             </div>
             <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setIsRecipeModalOpen(false)}>Cancelar</Button>
                <Button type="submit" form="recipeForm">Salvar Prato</Button>
             </div>
          </div>
        </div>
      )}

      {/* INGREDIENT MODAL */}
      {isIngredientModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" style={{ zIndex: 60 }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md animate-in zoom-in-95 border-2 border-indigo-100">
             <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-indigo-50/50">
               <h3 className="text-lg font-bold text-slate-900">Novo Insumo</h3>
               <button onClick={() => setIsIngredientModalOpen(false)}><Icons.Close className="w-5 h-5 text-slate-400"/></button>
             </div>
             <form id="ingForm" onSubmit={handleSaveIngredient} className="p-6 space-y-4">
                <div>
                  <label className={labelStyle}>Nome do Insumo</label>
                  <input required autoFocus className={inputStyle} value={newIngredient.name} onChange={e => setNewIngredient({...newIngredient, name: e.target.value})} placeholder="Ex: Açafrão Real"/>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelStyle}>Categoria</label>
                    <select className={inputStyle} value={isCreatingIngredientCategory ? 'NEW' : newIngredient.category} onChange={handleIngredientCategoryChange}>
                       {ingredientCategories.map(c => <option key={c} value={c}>{c}</option>)}
                       <option value="NEW">+ Criar Nova</option>
                    </select>
                    {isCreatingIngredientCategory && (
                       <input className={`${inputStyle} mt-2`} placeholder="Nome da Categoria" value={newIngredientCategoryName} onChange={e => setNewIngredientCategoryName(e.target.value)} />
                    )}
                  </div>
                  <div>
                    <label className={labelStyle}>Unidade</label>
                    <select className={inputStyle} value={newIngredient.unit} onChange={e => setNewIngredient({...newIngredient, unit: e.target.value as any})}>
                       {['kg', 'L', 'un', 'pct', 'g', 'ml'].map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className={labelStyle}>Custo por Unidade (R$)</label>
                  <input required type="number" step="0.01" className={inputStyle} value={newIngredient.costPerUnit} onChange={e => setNewIngredient({...newIngredient, costPerUnit: Number(e.target.value)})} placeholder="0.00"/>
                </div>
             </form>
             <div className="p-4 border-t border-slate-100 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setIsIngredientModalOpen(false)}>Cancelar</Button>
                <Button type="submit" form="ingForm">Cadastrar</Button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};
