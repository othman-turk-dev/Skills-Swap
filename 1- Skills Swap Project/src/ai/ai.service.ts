import { Injectable } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';

interface AIInlineEvidence {
  name: string;
  submittedBy: string;
  mimeType: string;
  data: string;
}

@Injectable()
export class AiService {
  private readonly ai: GoogleGenAI;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is missing');
    }

    this.ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 360000,
      },
    });
  }

  async generateStructuredContent(
    prompt: string,
    evidence: readonly AIInlineEvidence[] = [],
  ): Promise<string> {
    const response = await this.ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            ...evidence.flatMap(({ mimeType, data, name, submittedBy }) => [
              { text: `Evidence file: ${name}; submitted by: ${submittedBy}` },
              { inlineData: { mimeType, data } },
            ]),
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    if (!response.text?.trim()) {
      throw new Error('AI returned an empty response');
    }

    return response.text;
  }
}
