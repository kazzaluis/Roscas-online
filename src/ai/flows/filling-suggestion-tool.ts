// src/ai/flows/filling-suggestion-tool.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow for suggesting popular fillings based on past order history.
 *
 * The flow uses a tool to retrieve order history and an LLM to suggest fillings.
 *
 * @interface FillingSuggestionInput - The input type for the filling suggestion flow, including the current rosca size and filling.
 * @interface FillingSuggestionOutput - The output type for the filling suggestion flow, providing a list of suggested fillings.
 * @function suggestFillings - The main function to call to get filling suggestions.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const FillingSuggestionInputSchema = z.object({
  size: z.enum(['chica', 'mediana', 'grande']).describe('The size of the rosca.'),
  currentFilling: z.string().describe('The filling currently selected by the user.'),
});
export type FillingSuggestionInput = z.infer<typeof FillingSuggestionInputSchema>;

const FillingSuggestionOutputSchema = z.object({
  suggestedFillings: z.array(z.string()).describe('A list of suggested fillings based on order history.'),
});
export type FillingSuggestionOutput = z.infer<typeof FillingSuggestionOutputSchema>;

export async function suggestFillings(input: FillingSuggestionInput): Promise<FillingSuggestionOutput> {
  return fillingSuggestionFlow(input);
}

const getOrderHistory = ai.defineTool({
  name: 'getOrderHistory',
  description: 'Retrieves the past order history to provide useful suggestions for new orders.',
  inputSchema: z.object({
    size: z.enum(['chica', 'mediana', 'grande']).describe('The size of the rosca to filter order history by.'),
  }),
  outputSchema: z.array(z.string()).describe('A list of fillings from past orders of the given size.'),
}, async (input) => {
  // TODO: Replace with actual implementation to fetch order history from a database or other source
  // For now, return some dummy data.
  const orderHistory = [
    'queso con nutela',
    'queso con zarza',
    'tradicional (ate)',
    'custom with chocolate',
    'queso con nutela',
  ];

  // Filter order history by size.
  const filteredOrderHistory = orderHistory;
  return filteredOrderHistory;
});

const fillingSuggestionPrompt = ai.definePrompt({
  name: 'fillingSuggestionPrompt',
  input: {schema: FillingSuggestionInputSchema},
  output: {schema: FillingSuggestionOutputSchema},
  tools: [getOrderHistory],
  prompt: `You are a helpful assistant that suggests fillings for roscas based on past order history.

The user is currently ordering a rosca of size {{{size}}} and has selected "{{{currentFilling}}}" as the filling.

Use the getOrderHistory tool to retrieve a list of fillings from past orders of the same size.

Based on this order history, suggest fillings that the user might be interested in.  Do not suggest fillings that the user has already selected.

Return the suggestions as a list of strings.
`,
});

const fillingSuggestionFlow = ai.defineFlow(
  {
    name: 'fillingSuggestionFlow',
    inputSchema: FillingSuggestionInputSchema,
    outputSchema: FillingSuggestionOutputSchema,
  },
  async input => {
    const {output} = await fillingSuggestionPrompt(input);
    return output!;
  }
);
