import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { GEMINI_MODEL_FLASH } from "../constants";

let genAI: GoogleGenAI | null = null;

const getGenAI = () => {
  if (!genAI) {
    // API Key must be provided in the environment
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      console.error("API Key not found");
      throw new Error("API Key is missing. Please ensure process.env.API_KEY is set.");
    }
    genAI = new GoogleGenAI({ apiKey });
  }
  return genAI;
};

/**
 * Analyzes the current whiteboard content using Gemini 2.5 Flash.
 * It handles text transcription, math solving, or general description.
 */
export const analyzeWhiteboard = async (base64Image: string): Promise<string> => {
  try {
    const ai = getGenAI();
    
    // Remove data URL prefix if present to get raw base64
    const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

    const prompt = `
      You are an intelligent assistant viewing an invisible whiteboard.
      The image shows white/colored strokes drawn by a user in the air.
      
      Please analyze the content:
      1. If it is a math problem, solve it step-by-step.
      2. If it is text, transcribe it accurately.
      3. If it is a drawing, describe what it represents.
      4. If it is a question, answer it.

      Keep the response concise, friendly, and helpful. Use markdown for formatting.
    `;

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: GEMINI_MODEL_FLASH,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanBase64
            }
          },
          {
            text: prompt
          }
        ]
      }
    });

    return response.text || "I couldn't interpret the whiteboard. Try drawing clearly again.";
  } catch (error) {
    console.error("Error analyzing whiteboard:", error);
    return "Sorry, I encountered an error while analyzing your drawing. Please check your connection and API key.";
  }
};