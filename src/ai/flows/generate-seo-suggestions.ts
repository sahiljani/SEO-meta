'use server';

/**
 * @fileOverview A flow to generate SEO suggestions for a given URL's content.
 *
 * - generateSeoSuggestions - A function that generates SEO suggestions.
 * - GenerateSeoSuggestionsInput - The input type for the generateSeoSuggestions function.
 * - GenerateSeoSuggestionsOutput - The return type for the generateSeoSuggestions function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateSeoSuggestionsInputSchema = z.object({
  url: z.string().url().describe('The URL of the page to generate SEO suggestions for.'),
  cleanedHtml: z.string().describe('The cleaned HTML content of the page.'),
});
export type GenerateSeoSuggestionsInput = z.infer<typeof GenerateSeoSuggestionsInputSchema>;

const SeoSuggestionSchema = z.object({
  title: z.string().describe('The suggested title for the page.'),
  description: z.string().describe('The suggested meta description for the page.'),
  h1: z.string().describe('The suggested H1 for the page.'),
});

const GenerateSeoSuggestionsOutputSchema = z.array(SeoSuggestionSchema).length(10).describe('An array of 10 SEO suggestions.');
export type GenerateSeoSuggestionsOutput = z.infer<typeof GenerateSeoSuggestionsOutputSchema>;

export async function generateSeoSuggestions(input: GenerateSeoSuggestionsInput): Promise<GenerateSeoSuggestionsOutput> {
  return generateSeoSuggestionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateSeoSuggestionsPrompt',
  input: {schema: GenerateSeoSuggestionsInputSchema},
  output: {schema: GenerateSeoSuggestionsOutputSchema},
  prompt: `You are an SEO expert. Given the content of a web page, generate 10 distinct SEO suggestions to improve its ranking.

  The suggestions should adhere to the following rules:

  *   Return exactly 10 suggestions for each URL.
  *   Length targets

  *   Title: 45–60 characters.
  *   Meta description: must be 145 minimum, maximum 160 characters.
  *   H1: ≤ 60 characters.
  *   Style constraints

  *   Do not use em dashes or semicolons.
  *   Avoid abbreviations; use full words. Prefer “specifications” instead of “specs”.
  *   No clickbait, emojis, or ALL CAPS.
  *   Be accurate to the page intent; avoid brand stuffing or unsupported claims.
  *   IMPORTANT: Always use keywords and terms from the actual page content. Do not invent facts or add information not present in the HTML.
  *   Always fact-check against the provided content - only use factual information that exists in the page text.
  *   Diversity

  *   The 10 suggestions should be meaningfully distinct.

  Here is the URL of the page: {{{url}}}
  Here is the cleaned HTML content of the page: {{{cleanedHtml}}}

  Return the suggestions in JSON format.
  `,config: {
    safetySettings: [
      {
        category: 'HARM_CATEGORY_HATE_SPEECH',
        threshold: 'BLOCK_ONLY_HIGH',
      },
      {
        category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_HARASSMENT',
        threshold: 'BLOCK_MEDIUM_AND_ABOVE',
      },
      {
        category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
        threshold: 'BLOCK_LOW_AND_ABOVE',
      },
    ],
  },
});

const generateSeoSuggestionsFlow = ai.defineFlow(
  {
    name: 'generateSeoSuggestionsFlow',
    inputSchema: GenerateSeoSuggestionsInputSchema,
    outputSchema: GenerateSeoSuggestionsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
