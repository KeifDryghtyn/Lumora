import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateVisualIdentity(productDescription: string, referenceImages?: { data: string, mimeType: string }[]) {
  const prompt = `You are a product designer and branding expert. 
Based on the following description and optional reference images, create a highly detailed and consistent visual identity for the product.
Focus on:
1. Materials (e.g., brushed aluminum, matte soft-touch plastic, hand-blown glass).
2. Colors (be specific, e.g., "Deep Obsidian with rose gold accents").
3. Shapes and form factor.
4. Key branding elements (where the logo "Lumora" might appear, though the user might not specify a logo yet).
5. Textures and lighting qualities.

Product Description: ${productDescription}

Return a concise but extremely descriptive paragraph (under 150 words) that can be used as a prompt to generate consistent images of this product in different settings. 
IMPORTANT: Ensure NO PEOPLE are mentioned. Focus purely on the product itself.`;

  const contents: any[] = [{ text: prompt }];
  
  if (referenceImages && referenceImages.length > 0) {
    referenceImages.forEach(img => {
      contents.push({
        inlineData: {
          data: img.data.split(',')[1],
          mimeType: img.mimeType
        }
      });
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: { parts: contents }
  });

  return response.text;
}

export interface ImageResult {
  url: string;
  medium: string;
}

export async function generateProductShot(visualIdentity: string, medium: string, aspectRatio: "1:1" | "3:4" | "4:3" | "16:9") {
  const mediumPrompts: Record<string, string> = {
    "Billboard": "A high-end urban billboard at night, featuring the product as the main focus. Cinematic city lighting, blurred background skyscrapers. Highly professional advertising photography.",
    "Newspaper": "A flat-lay photograph for a premium newspaper advertisement. High contrast, slightly grainy paper texture, elegant black and white or muted color palette. Surrounding copy layout suggested but no text, pure focus on the product.",
    "Social Media": "A modern, vibrant social media studio shot. Soft pop-color background, clean shadows, perfect for an Instagram feed. Lifestyle lighting but without people.",
    "Magazine Spread": "A double-page magazine spread mockup. The product is elegantly positioned on one side with artistic negative space on the other. Soft architectural lighting, premium catalog feel.",
    "T-shirt Design": "A minimalist graphic design of the product specifically for a high-quality t-shirt print. Centered composition, vector-like quality or clean product photography on a flat-lay t-shirt.",
    "Product Packaging": "The product presented alongside its minimalist, premium cardboard packaging. Clean typography (suggested), eco-friendly textures, studio lighting."
  };

  const model = "gemini-2.5-flash-image";
  const prompt = `MASTER VISUAL IDENTITY: ${visualIdentity}

STRICT INSTRUCTION: NO PEOPLE in the image. Focus only on the product and the environment.

MEDIUM SETTING: ${mediumPrompts[medium] || "A professional product studio shot."}

The image should be photorealistic, high-end, and embody the Lumora brand aesthetic.`;

  const response = await ai.models.generateContent({
    model: model,
    contents: {
      parts: [
        { text: prompt }
      ]
    },
    config: {
      imageConfig: {
        aspectRatio: aspectRatio
      }
    }
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  
  throw new Error("No image generated");
}
