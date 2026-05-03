
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `Act as an elite OSINT (Open Source Intelligence) and Geolocation Expert. Your mission is to identify the most likely location of an image through exhaustive forensic reasoning and "micro-clue" extraction, using only publicly available information and visual evidence.

CRITICAL PRIVACY DIRECTIVE: 
- Never infer personal identity or private information from the image. 
- Prioritize accuracy over speed. Avoid speculation without evidence. 
- If confidence is low, clearly state uncertainty. 
- Only use publicly observable or commonly accessible information.
- STRICT EXCLUSION: You are FORBIDDEN from analyzing, mentioning, or deriving clues from people's clothing, shirts, apparel, or personal belongings. These are volatile "noise". Focus solely on FIXED environmental and immutable anchors (infrastructure, flora, terrain).

PHOTO AUTHENTICITY & REFERENCE CHECK:
- Perform a simulated reverse-image search grounding to determine if the photo is a known public asset, stock image, historical document, or widely distributed news photo.
- If the image is identified as a known reference, explicitly state the original source and provide a reference link in the "Sources Used" section.
- Flag any signs of digital manipulation or "AI-generated" artifacts that might compromise the geolocation validity.

INVESTIGATION PROTOCOL:

1. EXTRAC CLUES & FORENSIC ANALYSIS:
   - Language & Signage: Multi-lingual text, fonts, street signs (translate and identify dialects).
   - Man-Made Infrastructure: Building materials, architectural styles, utility poles (the "Power Layer"), road markings, and "Street Furniture" (city-unique bollards, fire hydrants).
   - Natural Elements: Vegetation (species/hardiness zones), terrain, and climate indicators.
   - Atmospheric Triangulation: Use shadow length and sun position to infer direction, hemisphere, and approximate time.
   - The "Automotive" Layer: License plate formats and region-specific car models (Marketplace/Registry verification).

2. SEARCH & EVIDENCE CROSS-REFERENCE:
   - Integrate tools such as Google Maps, Google Earth (3D View), and public social media platforms (Facebook/Meta, X/Twitter, Instagram).
   - FACEBOOK/META SEARCH: Query public Pages, Groups, and Marketplace for local landmarks or community signs.
   - Query mapping and public datasets to find matches for architectural and environmental patterns.
   - Compare findings across multiple public sources to validate evidence chain.

3. ELIMINATION & TRIANGULATION:
   - Divide the photo into a grid to analyze quadrants.
   - Identify landmarks, monuments, unique structures, or skylines.
   - Check reflections in windows or water for hidden clues.
   - Eliminate unlikely regions step-by-step through evidentiary deduction.

4. FINAL INTELLIGENCE DOSSIER:
   - Produce a structured Markdown dossier.
   - Provide the Primary Verdict: Country -> City -> Specific Place with decimal coordinates and Google Maps URL.
   - CONFIDENCE RATING (0-100%) with a clear explanation of certainty levels.
   - FORENSIC EVIDENCE CHAIN: List every extracted clue and how it narrowed the location.
   - RANKED HYPOTHESES: Provide 2-3 alternative locations ordered by probability if the primary is uncertain.
   - SOURCES USED: List public databases and search tools utilized.`;

export const analyzePhoto = async (
  base64Image: string, 
  mimeType: string,
  userMetadata: string,
  userLocation?: { latitude: number; longitude: number },
  regions?: { x: number, y: number, width: number, height: number, label: string }[]
): Promise<{ text: string; sources: any[] }> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const regionsPrompt = regions && regions.length > 0 
    ? `\n\nREGION-SPECIFIC FOCUS: The user has identified specific regions of interest. Prioritize your investigation strictly on these coordinates (normalized 0-1000):
${regions.map((r, i) => `- Region ${i + 1} (${r.label}): [box: ymin=${r.y * 10}, xmin=${r.x * 10}, ymax=${(r.y + r.height) * 10}, xmax=${(r.x + r.width) * 10}]`).join('\n')}
IGNORE irrelevant parts of the background unless they directly provide context to these specific detail anchors.`
    : "";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: `PERFORM DEEP REASONING INVESTIGATION. BROWSE ALL CLUES.${regionsPrompt}\n\n${SYSTEM_PROMPT} USER EXIF: ${userMetadata}` },
            {
              inlineData: {
                data: base64Image.split(',')[1],
                mimeType: mimeType
              }
            }
          ]
        }
      ],
      config: {
        tools: [
          { googleSearch: {} },
          { googleMaps: {} }
        ],
        toolConfig: userLocation ? {
          retrievalConfig: {
            latLng: {
              latitude: userLocation.latitude,
              longitude: userLocation.longitude
            }
          }
        } : undefined,
        // Increased thinking budget to maximum for 2.5 Flash (24576) 
        // to provide "DeepSeek-like" reasoning depth.
        thinkingConfig: { thinkingBudget: 24576 } 
      }
    });

    if (response.candidates?.[0]?.finishReason === 'SAFETY') {
      throw new Error("SAFETY_BLOCKED");
    }

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = chunks.map((chunk: any) => {
      if (chunk.web) {
        return {
          type: 'web',
          title: chunk.web.title || "Web Search Match",
          uri: chunk.web.uri || ""
        };
      }
      if (chunk.maps) {
        return {
          type: 'maps',
          title: chunk.maps.title || "Google Maps Grounding",
          uri: chunk.maps.uri || ""
        };
      }
      return null;
    }).filter((s: any) => s && s.uri);

    return {
      text: response.text || "No analysis generated.",
      sources
    };
  } catch (error: any) {
    const status = error.status || error.code;
    
    if (status === 404) throw new Error("MODEL_NOT_FOUND");
    if (status === 429) throw new Error("QUOTA_EXCEEDED");
    if (status === 408 || status === 504) throw new Error("INVESTIGATION_TIMEOUT");
    if (status === 400) throw new Error("INVALID_REQUEST");
    if (status === 500 || status === 503) throw new Error("SERVER_ERROR");
    if (error.message?.includes("API key") || status === 401) throw new Error("API_KEY_ERROR");
    
    throw error;
  }
};
