'use server';
/**
 * @fileOverview This file defines a Genkit flow for generating a daily motivational phrase.
 * @function getMotivationalPhrase - The main function to call to get a motivational phrase.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { format } from 'date-fns';

const MotivationalPhraseOutputSchema = z.object({
  phrase: z.string().describe('A short, inspiring motivational phrase.'),
});

const motivationalPhrasePrompt = ai.definePrompt({
  name: 'motivationalPhrasePrompt',
  output: { schema: MotivationalPhraseOutputSchema },
  prompt: `Eres un asistente positivo y motivador para una pequeña empresa de repostería llamada "El mundo de Cioccolatini".
  
  Genera una frase motivadora corta y original para inspirar al equipo hoy, que es {{date}}.
  
  La frase debe ser sobre el éxito, el trabajo en equipo, la creatividad o la alegría de hornear.
  
  Ejemplos de tono:
  - "Cada rosca que horneamos es una oportunidad para crear un momento de felicidad."
  - "El ingrediente secreto de hoy es: ¡trabajo en equipo!"
  - "Que tu día sea tan dulce y exitoso como nuestras creaciones."

  Genera una nueva frase.
  `,
});

export async function getMotivationalPhrase(): Promise<string> {
  // Pass the current date to the prompt so it can generate a unique phrase each day.
  const date = format(new Date(), 'yyyy-MM-dd');
  const { output } = await motivationalPhrasePrompt({ date });
  return output?.phrase ?? "La creatividad es el ingrediente que nunca se agota. ¡A hornear!";
}
