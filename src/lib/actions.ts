'use server';

import { suggestFillings } from '@/ai/flows/filling-suggestion-tool';
import type { FillingSuggestionInput } from '@/ai/flows/filling-suggestion-tool';

// Order and settings CRUD operations run client-side directly via Cloud Firestore.
// This file holds server actions such as Genkit AI filling suggestions.

export async function getFillingSuggestionsAction(input: FillingSuggestionInput) {
  try {
    const result = await suggestFillings(input);
    return { suggestions: result.suggestedFillings, error: null };
  } catch (e) {
    console.error(e);
    return { suggestions: [], error: 'No se pudieron obtener sugerencias de la IA.' };
  }
}
