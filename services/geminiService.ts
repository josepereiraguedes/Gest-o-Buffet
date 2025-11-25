
import { GoogleGenAI, Type } from "@google/genai";
import { TimelineItem } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateEventChecklist = async (eventType: string, guestCount: number): Promise<string[]> => {
  try {
    const prompt = `Crie um checklist operacional conciso e profissional de 5 itens para um evento de buffet. 
    Tipo de Evento: ${eventType}. 
    Número de Convidados: ${guestCount}.
    Responda em Português do Brasil.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING
          }
        }
      }
    });

    let text = response.text || "[]";
    // Clean up potential markdown code blocks provided by the model (fixes JSON.parse error)
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();

    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini API Error:", error);
    return ["Verificar inventário", "Briefing da equipe", "Preparar welcome drinks", "Montar estações do buffet", "Plano de limpeza"];
  }
};

export const generateEventTimeline = async (eventType: string, startTime: string, duration: string): Promise<TimelineItem[]> => {
  try {
    const prompt = `Crie um cronograma (run-of-show) detalhado para um evento de Buffet.
    Tipo: ${eventType}
    Hora de Início: ${startTime}
    Duração: ${duration}
    
    Retorne uma lista JSON com 5 a 8 etapas chave. 
    Para cada etapa inclua: 'time' (hora exata ex: 18:00), 'activity' (descrição curta) e 'responsible' (ex: Cozinha, Garçons, Recepção).
    Seja realista com os tempos de serviço.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              time: { type: Type.STRING },
              activity: { type: Type.STRING },
              responsible: { type: Type.STRING }
            }
          }
        }
      }
    });

    let text = response.text || "[]";
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(text);

  } catch (error) {
    console.error("Gemini Timeline Error:", error);
    return [
      { time: startTime, activity: "Início do Evento / Recepção", responsible: "Recepção" },
      { time: "...", activity: "Serviço de Volantes", responsible: "Garçons" },
      { time: "...", activity: "Jantar Principal", responsible: "Cozinha" }
    ];
  }
};

export const askAssistant = async (question: string, context: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Contexto do Sistema: Você é um assistente útil para o 'BuffetFlow', um aplicativo de gestão de buffet premium no Brasil.
      Contexto desta consulta: ${context}
      
      Pergunta do Usuário: ${question}
      
      Responda brevemente, profissionalmente e cordialmente em Português do Brasil. Mantenha menos de 50 palavras.`,
    });
    return response.text || "Não consegui gerar uma resposta.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Desculpe, estou com problemas de conexão no momento.";
  }
};