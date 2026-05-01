import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, './.env') });

const MODEL = 'gemini-3.1-pro-preview';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

async function testGemini() {
    const apiKey = process.env.GEMINI_API_KEY;
    console.log(`Testing Gemini with key: ${apiKey?.substring(0, 5)}...`);
    console.log(`Model: ${MODEL}`);
    
    const url = `${API_BASE}/models/${MODEL}:generateContent?key=${apiKey}`;
    const body = {
        contents: [{ parts: [{ text: "Hello, list 3 colors." }] }],
        generationConfig: { responseMimeType: 'application/json' }
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        
        console.log(`Status: ${response.status}`);
        const data = await response.text();
        console.log(`Response: ${data.substring(0, 500)}`);
    } catch (e) {
        console.error(`Fetch error: ${e.message}`);
    }
}

testGemini();
