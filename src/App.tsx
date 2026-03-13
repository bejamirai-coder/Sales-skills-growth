import React, { useState, useRef } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { UploadCloud, FileAudio, Play, Pause, TrendingUp, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface TranscriptItem {
  speaker: string;
  text: string;
  timestamp: string;
}

interface SentimentPoint {
  time: string;
  engagement: number;
}

interface CoachingCard {
  strengths: string[];
  opportunities: string[];
}

interface AnalysisResult {
  transcript: TranscriptItem[];
  sentiment: SentimentPoint[];
  coaching: CoachingCard;
}

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.type.startsWith('audio/')) {
        setError('Please upload a valid audio file.');
        return;
      }
      setFile(selectedFile);
      setAudioUrl(URL.createObjectURL(selectedFile));
      setResult(null);
      setError(null);
    }
  };

  const processAudio = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);

    try {
      // Convert file to base64
      const buffer = await file.arrayBuffer();
      const base64Data = btoa(
        new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
      );

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          transcript: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                speaker: { type: Type.STRING, description: "'Salesperson' or 'Prospect'" },
                text: { type: Type.STRING },
                timestamp: { type: Type.STRING, description: "MM:SS format" }
              },
              required: ["speaker", "text", "timestamp"]
            }
          },
          sentiment: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING, description: "MM:SS format" },
                engagement: { type: Type.NUMBER, description: "Engagement level from 1 to 10" }
              },
              required: ["time", "engagement"]
            }
          },
          coaching: {
            type: Type.OBJECT,
            properties: {
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Exactly 3 things the salesperson did well."
              },
              opportunities: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Exactly 3 missed opportunities."
              }
            },
            required: ["strengths", "opportunities"]
          }
        },
        required: ["transcript", "sentiment", "coaching"]
      };

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            inlineData: {
              data: base64Data,
              mimeType: file.type,
            }
          },
          {
            text: "Analyze this sales call audio. Provide a JSON response with: 1. A diarized transcript with speaker 'Salesperson' and 'Prospect', text, and timestamp (MM:SS). 2. A sentiment/engagement graph data points over time (every 30 seconds or so), with time (MM:SS) and engagement level (1-10). 3. A coaching card with exactly 3 things the salesperson did well (strengths) and 3 missed opportunities."
          }
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: responseSchema,
        }
      });

      if (response.text) {
        const parsedResult = JSON.parse(response.text) as AnalysisResult;
        setResult(parsedResult);
      } else {
        throw new Error("No response from AI.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred while processing the audio.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-indigo-600" />
            <h1 className="text-xl font-semibold tracking-tight">Sales Coaching Intelligence</h1>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {!result && !isProcessing && (
          <div className="max-w-2xl mx-auto mt-12">
            <div 
              className="border-2 border-dashed border-slate-300 rounded-2xl p-12 text-center bg-white hover:bg-slate-50 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept="audio/*" 
                className="hidden" 
              />
              <div className="mx-auto w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mb-4">
                <UploadCloud className="w-8 h-8 text-indigo-600" />
              </div>
              <h2 className="text-xl font-medium mb-2">Upload Sales Call Audio</h2>
              <p className="text-slate-500 mb-6">MP3, WAV, or M4A up to 20MB</p>
              
              {file && (
                <div className="flex items-center justify-center gap-2 text-sm font-medium text-slate-700 bg-slate-100 py-2 px-4 rounded-full inline-flex mx-auto">
                  <FileAudio className="w-4 h-4" />
                  {file.name}
                </div>
              )}
            </div>

            {file && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={processAudio}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-medium transition-colors shadow-sm"
                >
                  Analyze Call
                </button>
              </div>
            )}

            {error && (
              <div className="mt-6 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm text-center">
                {error}
              </div>
            )}
          </div>
        )}

        {isProcessing && (
          <div className="max-w-2xl mx-auto mt-24 text-center">
            <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mx-auto mb-6" />
            <h2 className="text-2xl font-medium mb-2">Analyzing Sales Call...</h2>
            <p className="text-slate-500">Transcribing audio, evaluating sentiment, and generating coaching insights.</p>
          </div>
        )}

        {result && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Audio & Coaching */}
            <div className="lg:col-span-1 space-y-8">
              {/* Audio Player */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Call Recording</h3>
                {audioUrl && (
                  <audio controls className="w-full" src={audioUrl}>
                    Your browser does not support the audio element.
                  </audio>
                )}
                <div className="mt-4 flex justify-between items-center text-sm text-slate-500">
                  <span className="truncate max-w-[200px]">{file?.name}</span>
                  <button 
                    onClick={() => {
                      setResult(null);
                      setFile(null);
                      setAudioUrl(null);
                    }}
                    className="text-indigo-600 hover:text-indigo-700 font-medium"
                  >
                    Upload New
                  </button>
                </div>
              </div>

              {/* Coaching Card */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 px-6 py-4">
                  <h3 className="text-white font-medium flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-emerald-400" />
                    AI Coaching Card
                  </h3>
                </div>
                
                <div className="p-6 space-y-6">
                  <div>
                    <h4 className="flex items-center gap-2 text-emerald-700 font-medium mb-3">
                      <CheckCircle className="w-5 h-5" />
                      Strengths
                    </h4>
                    <ul className="space-y-3">
                      {result.coaching.strengths.map((strength, idx) => (
                        <li key={idx} className="flex gap-3 text-sm text-slate-700">
                          <span className="text-emerald-500 font-bold mt-0.5">•</span>
                          <span>{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="flex items-center gap-2 text-amber-600 font-medium mb-3">
                      <AlertCircle className="w-5 h-5" />
                      Missed Opportunities
                    </h4>
                    <ul className="space-y-3">
                      {result.coaching.opportunities.map((opp, idx) => (
                        <li key={idx} className="flex gap-3 text-sm text-slate-700">
                          <span className="text-amber-500 font-bold mt-0.5">•</span>
                          <span>{opp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Graph & Transcript */}
            <div className="lg:col-span-2 space-y-8">
              {/* Sentiment Graph */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-6">Engagement & Sentiment</h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={result.sentiment} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis 
                        dataKey="time" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fill: '#64748b', fontSize: 12 }} 
                        dy={10}
                      />
                      <YAxis 
                        domain={[0, 10]} 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fill: '#64748b', fontSize: 12 }}
                      />
                      <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        formatter={(value: number) => [`${value}/10`, 'Engagement']}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="engagement" 
                        stroke="#4f46e5" 
                        strokeWidth={3} 
                        dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#fff' }} 
                        activeDot={{ r: 6, fill: '#4f46e5', stroke: '#fff', strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Diarized Transcript */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[600px]">
                <div className="px-6 py-4 border-b border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Call Transcript</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {result.transcript.map((item, idx) => {
                    const isSalesperson = item.speaker.toLowerCase().includes('sales');
                    return (
                      <div key={idx} className={`flex gap-4 ${isSalesperson ? 'flex-row' : 'flex-row-reverse'}`}>
                        <div className="flex-shrink-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white
                            ${isSalesperson ? 'bg-indigo-600' : 'bg-slate-400'}`}>
                            {isSalesperson ? 'S' : 'P'}
                          </div>
                        </div>
                        <div className={`flex flex-col max-w-[80%] ${isSalesperson ? 'items-start' : 'items-end'}`}>
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="text-sm font-medium text-slate-900">
                              {item.speaker}
                            </span>
                            <span className="text-xs text-slate-400">{item.timestamp}</span>
                          </div>
                          <div className={`p-4 rounded-2xl text-sm leading-relaxed
                            ${isSalesperson 
                              ? 'bg-indigo-50 text-indigo-900 rounded-tl-none' 
                              : 'bg-slate-100 text-slate-800 rounded-tr-none'}`}>
                            {item.text}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
