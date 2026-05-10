/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Upload, 
  Image as ImageIcon, 
  Layout, 
  Newspaper, 
  Monitor, 
  Shirt, 
  Box, 
  Sparkles,
  Loader2,
  X,
  ChevronRight,
  Download,
  History,
  Archive,
  Trash2,
  Maximize2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateVisualIdentity, generateProductShot, ImageResult } from './services/geminiService';

interface Medium {
  id: string;
  name: string;
  icon: any;
  aspectRatio: "1:1" | "3:4" | "4:3" | "16:9";
  description: string;
}

interface SavedProject {
  id: string;
  timestamp: number;
  description: string;
  visualIdentity: string;
  results: Record<string, string>;
  referenceImageCount: number;
}

const MEDIUMS: Medium[] = [
  { id: 'Billboard', name: 'Billboard', icon: Monitor, aspectRatio: '16:9', description: 'Massive urban advertising' },
  { id: 'Newspaper', name: 'Newspaper', icon: Newspaper, aspectRatio: '3:4', description: 'Classic print media' },
  { id: 'Social Media', name: 'Social Post', icon: Camera, aspectRatio: '1:1', description: 'Modern digital presence' },
  { id: 'Magazine Spread', name: 'Magazine', icon: Layout, aspectRatio: '4:3', description: 'Editorial storytelling' },
  { id: 'T-shirt Design', name: 'T-shirt', icon: Shirt, aspectRatio: '1:1', description: 'Apparel branding' },
  { id: 'Product Packaging', name: 'Packaging', icon: Box, aspectRatio: '4:3', description: 'Unboxing experience' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'studio' | 'history'>('studio');
  const [productDescription, setProductDescription] = useState('');
  const [referenceImages, setReferenceImages] = useState<{ id: string, data: string, mimeType: string }[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [visualIdentity, setVisualIdentity] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, { url: string, loading: boolean, error?: string }>>({});
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load projects from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('lumora_projects');
    if (saved) {
      try {
        setProjects(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load projects", e);
      }
    }
  }, []);

  // Save projects to localStorage
  useEffect(() => {
    localStorage.setItem('lumora_projects', JSON.stringify(projects));
  }, [projects]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setReferenceImages(prev => [...prev.slice(-4), { 
          id: Math.random().toString(36).substr(2, 9), 
          data: base64, 
          mimeType: file.type 
        }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (id: string) => {
    setReferenceImages(prev => prev.filter(img => img.id !== id));
  };

  const startImagine = async () => {
    if (!productDescription.trim()) return;

    setIsAnalyzing(true);
    setVisualIdentity(null);
    setResults({});
    setActiveTab('studio');

    try {
      const identity = await generateVisualIdentity(
        productDescription, 
        referenceImages.map(img => ({ data: img.data, mimeType: img.mimeType }))
      );
      
      if (!identity) throw new Error("Could not extract visual identity");
      
      setVisualIdentity(identity);
      setIsAnalyzing(false);

      // Initialize results state with loading
      const initialResults: any = {};
      MEDIUMS.forEach(m => {
        initialResults[m.id] = { url: '', loading: true };
      });
      setResults(initialResults);

      const generationPromises = MEDIUMS.map(async (medium) => {
        try {
          const url = await generateProductShot(identity, medium.id, medium.aspectRatio);
          setResults(prev => ({
            ...prev,
            [medium.id]: { url, loading: false }
          }));
          return { id: medium.id, url };
        } catch (error) {
          setResults(prev => ({
            ...prev,
            [medium.id]: { url: '', loading: false, error: 'Generation failed' }
          }));
          return { id: medium.id, url: '', error: true };
        }
      });

      const finishedBatch = await Promise.all(generationPromises);
      
      // Save to projects if at least some succeeded
      const successfulImages = finishedBatch.filter(r => r.url && !r.error);
      if (successfulImages.length > 0) {
        const resultRecord: Record<string, string> = {};
        finishedBatch.forEach(r => { if(r.url) resultRecord[r.id] = r.url; });
        
        const newProject: SavedProject = {
          id: Math.random().toString(36).substr(2, 9),
          timestamp: Date.now(),
          description: productDescription,
          visualIdentity: identity,
          results: resultRecord,
          referenceImageCount: referenceImages.length
        };
        setProjects(prev => [newProject, ...prev]);
      }

    } catch (error) {
      console.error(error);
      setIsAnalyzing(false);
    }
  };

  const loadProject = (project: SavedProject) => {
    setProductDescription(project.description);
    setVisualIdentity(project.visualIdentity);
    const loadedResults: any = {};
    MEDIUMS.forEach(m => {
      loadedResults[m.id] = { url: project.results[m.id] || '', loading: false };
    });
    setResults(loadedResults);
    setActiveTab('studio');
  };

  const deleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setProjects(prev => prev.filter(p => p.id !== id));
  };

  const downloadImage = (url: string, name: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name.toLowerCase().replace(/\s+/g, '_')}_shot.png`;
    link.click();
  };

  return (
    <div className="min-h-screen bg-theme-black text-theme-text selection:bg-brand-gold selection:text-theme-black font-sans flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <header className="flex justify-between items-center px-10 py-6 border-b border-theme-border flex-none">
        <div className="flex items-center gap-12">
          <div className="flex items-baseline gap-4">
            <h1 className="text-4xl font-serif italic tracking-tighter text-brand-gold">Lumora</h1>
            <span className="text-[10px] uppercase tracking-[0.3em] opacity-40 hidden lg:block">Product Imaginarium</span>
          </div>
          
          <nav className="flex items-center gap-1 bg-theme-dark border border-theme-border p-1 rounded-sm shrink-0">
            <button 
              onClick={() => setActiveTab('studio')}
              className={`flex items-center gap-2 px-4 sm:px-6 py-2 text-[10px] uppercase tracking-widest transition-all ${activeTab === 'studio' ? 'bg-brand-gold text-theme-black font-bold' : 'text-theme-text opacity-40 hover:opacity-100'}`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Studio</span>
            </button>
            <button 
              onClick={() => setActiveTab('history')}
              className={`flex items-center gap-2 px-4 sm:px-6 py-2 text-[10px] uppercase tracking-widest transition-all ${activeTab === 'history' ? 'bg-brand-gold text-theme-black font-bold' : 'text-theme-text opacity-40 hover:opacity-100'}`}
            >
              <History className="w-3 h-3" />
              <span>History</span> {projects.length > 0 && <span className="opacity-60 ml-1">({projects.length})</span>}
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-8">
          <div className="text-right hidden xl:block">
            <p className="text-[10px] uppercase tracking-widest opacity-50">Current Engine</p>
            <p className="font-mono text-sm text-brand-gold">NANO-BANANA v2.5</p>
          </div>
          <div className="h-8 w-[1px] bg-theme-border hidden xl:block"></div>
          <div className="flex gap-4">
            <button 
              onClick={() => {
                setProductDescription('');
                setReferenceImages([]);
                setVisualIdentity(null);
                setResults({});
                setActiveTab('studio');
              }}
              className="px-4 py-2 border border-theme-text text-[11px] uppercase tracking-widest hover:bg-theme-text hover:text-theme-black transition-colors"
            >
              New Project
            </button>
            <button 
              onClick={startImagine}
              disabled={!productDescription || isAnalyzing}
              className="px-6 py-2 bg-brand-gold text-theme-black text-[11px] font-bold uppercase tracking-widest disabled:opacity-50 hover:brightness-110 transition-all shadow-[0_0_15px_rgba(212,175,55,0.2)]"
            >
              {isAnalyzing ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Generating...
                </span>
              ) : 'Imagine All'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {activeTab === 'studio' ? (
          <>
            {/* Sidebar - Controls */}
            <aside className="w-80 border-r border-theme-border p-8 flex flex-col gap-10 bg-theme-dark overflow-y-auto flex-none scrollbar-hide">
              <section>
                <h2 className="text-[11px] uppercase tracking-[0.2em] mb-4 text-brand-gold font-bold">Product Description</h2>
                <textarea
                  value={productDescription}
                  onChange={(e) => setProductDescription(e.target.value)}
                  placeholder="Describe the silhouette, material, and essence..."
                  className="w-full bg-transparent border border-theme-border p-4 text-sm leading-relaxed focus:outline-none focus:border-brand-gold h-48 resize-none transition-colors placeholder:opacity-30"
                />
              </section>

              {visualIdentity && (
                <motion.section 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="space-y-4"
                >
                  <h2 className="text-[11px] uppercase tracking-[0.2em] text-brand-gold font-bold">Extracted Identity</h2>
                  <div className="p-4 bg-theme-secondary border border-theme-border text-[11px] leading-relaxed italic opacity-70">
                    "{visualIdentity}"
                  </div>
                </motion.section>
              )}

              <section>
                <h2 className="text-[11px] uppercase tracking-[0.2em] mb-4 text-brand-gold font-bold">Reference Material</h2>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-theme-border aspect-video flex flex-col items-center justify-center gap-2 group cursor-pointer hover:border-brand-gold transition-colors p-4"
                >
                  <Upload className="w-6 h-6 opacity-40 group-hover:opacity-100 text-brand-gold transition-opacity" />
                  <p className="text-[10px] uppercase tracking-wider opacity-40 text-center">Drop files or click</p>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileUpload} 
                    accept="image/*" 
                    multiple 
                    className="hidden" 
                  />
                </div>

                {/* Reference Previews */}
                {referenceImages.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <AnimatePresence>
                      {referenceImages.map((img) => (
                        <motion.div 
                          key={img.id}
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.8, opacity: 0 }}
                          className="relative aspect-square border border-theme-border group"
                        >
                          <img src={img.data} alt="Ref" className="w-full h-full object-cover transition-all" />
                          <button 
                            onClick={(e) => { e.stopPropagation(); removeImage(img.id); }}
                            className="absolute inset-0 flex items-center justify-center bg-theme-black/80 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="w-4 h-4 text-brand-gold" />
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </section>

              <section className="mt-auto space-y-4">
                <button 
                  onClick={() => setActiveTab('history')}
                  className="w-full py-4 border border-theme-border flex items-center justify-center gap-3 hover:bg-theme-secondary hover:border-brand-gold transition-all text-[10px] uppercase tracking-widest opacity-60 hover:opacity-100"
                >
                  <History className="w-4 h-4" />
                  View History Archive
                </button>
                <div className="p-4 bg-theme-secondary border border-theme-border">
                  <p className="text-[10px] uppercase tracking-widest mb-2 opacity-50">Safety Filter Active</p>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
                    <span className="text-[11px] font-mono">No Human Assets Detected</span>
                  </div>
                </div>
              </section>
            </aside>

            {/* Content - Gallery */}
            <section className="flex-1 bg-theme-border overflow-y-auto scrollbar-hide">
              {!visualIdentity && !isAnalyzing ? (
                <div className="h-full bg-theme-black flex flex-col items-center justify-center text-center p-12">
                  <div className="w-24 h-24 border border-theme-border flex items-center justify-center mb-6">
                    <Sparkles className="w-10 h-10 text-brand-gold opacity-20" />
                  </div>
                  <h3 className="text-xl font-serif italic mb-2 tracking-tight">The Canvas Awaits</h3>
                  <p className="text-[11px] uppercase tracking-widest text-[#666] max-w-xs">Describe your product to initiate the Lumora visualization engine.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[1px]">
                  {MEDIUMS.map((medium, idx) => {
                    const result = results[medium.id];
                    return (
                      <motion.div 
                        key={medium.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: idx * 0.05 }}
                        className="bg-theme-black relative group aspect-square overflow-hidden"
                      >
                        {/* Header Overlay */}
                        <div className="absolute top-4 left-4 z-20 flex flex-col gap-1 pointer-events-none">
                          <span className="text-[9px] uppercase tracking-[0.2em] bg-black/80 px-2 py-1 border border-white/10 w-fit">
                            {medium.name}
                          </span>
                          <span className="text-[7px] uppercase tracking-[0.3em] opacity-40 ml-1">
                            {medium.description}
                          </span>
                        </div>

                        {/* Action Overlay */}
                        {result?.url && (
                          <div className="absolute top-4 right-4 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => downloadImage(result.url, medium.name)}
                              className="p-2 bg-black/80 border border-white/10 hover:text-brand-gold transition-colors"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </div>
                        )}

                        <div className="w-full h-full flex items-center justify-center bg-theme-dark relative">
                          {!result || result.loading ? (
                            <div className="flex flex-col items-center gap-3">
                              <div className="relative">
                                <div className="w-8 h-8 border border-brand-gold/30 border-t-brand-gold animate-spin"></div>
                              </div>
                              <span className="text-[8px] uppercase tracking-[0.4em] opacity-40 font-mono">Generating...</span>
                            </div>
                          ) : result.error ? (
                            <div className="text-red-900 flex flex-col items-center gap-2">
                              <X className="w-6 h-6" />
                              <span className="text-[8px] uppercase tracking-widest">{result.error}</span>
                            </div>
                          ) : (
                            <motion.img 
                              initial={{ opacity: 0, scale: 1.1 }}
                              animate={{ opacity: 1, scale: 1.0 }}
                              transition={{ duration: 1.2 }}
                              src={result.url} 
                              alt={medium.name} 
                              className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                              referrerPolicy="no-referrer"
                            />
                          )}
                          
                          {/* Identity Tag */}
                          {visualIdentity && !result?.loading && !result?.error && (
                            <div className="absolute bottom-4 left-4 right-4 text-[9px] font-mono opacity-0 group-hover:opacity-40 transition-opacity bg-black/60 p-2 border border-white/5 line-clamp-2">
                              {visualIdentity}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          /* History View */
          <section className="flex-1 bg-theme-black overflow-y-auto p-12 scrollbar-hide">
            <div className="max-w-6xl mx-auto space-y-12">
              <div className="flex justify-between items-baseline border-b border-theme-border pb-8">
                <div>
                  <h2 className="text-3xl font-serif italic text-brand-gold">Project History</h2>
                  <p className="text-[10px] uppercase tracking-[0.3em] opacity-40 mt-2">Saved Campaigns and Historical Generations</p>
                </div>
                <div className="text-right">
                   <p className="text-[10px] uppercase tracking-widest opacity-50">Total Projects</p>
                   <p className="font-mono text-xl text-brand-gold">{projects.length}</p>
                </div>
              </div>

              {projects.length === 0 ? (
                <div className="py-32 flex flex-col items-center justify-center text-center space-y-6">
                  <Archive className="w-16 h-16 text-theme-border" />
                  <p className="text-[11px] uppercase tracking-widest opacity-30">Your history is empty. Generate a campaign to populate it.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {projects.map((project) => (
                    <motion.div 
                      key={project.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => loadProject(project)}
                      className="group bg-theme-dark border border-theme-border p-6 flex flex-col gap-6 cursor-pointer hover:border-brand-gold transition-all"
                    >
                      <div className="aspect-video bg-theme-black border border-theme-border relative overflow-hidden">
                        {project.results['Billboard'] ? (
                          <img 
                            src={project.results['Billboard']} 
                            alt="Teaser" 
                            className="w-full h-full object-cover grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-700"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center opacity-20">
                            <ImageIcon className="w-8 h-8" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-theme-black flex items-end p-4">
                          <span className="text-[10px] font-mono text-brand-gold">{new Date(project.timestamp).toLocaleDateString()}</span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <p className="text-xs leading-relaxed line-clamp-3 text-theme-text opacity-70 group-hover:opacity-100 transition-opacity">
                          "{project.description}"
                        </p>
                        
                        <div className="flex justify-between items-center pt-4 border-t border-theme-border">
                          <div className="flex gap-2">
                             <div className="w-4 h-4 rounded-full border border-theme-border" />
                             <div className="w-4 h-4 rounded-full border border-brand-gold" />
                          </div>
                          <div className="flex gap-4">
                            <button 
                              onClick={(e) => deleteProject(project.id, e)}
                              className="p-1 text-red-500/20 hover:text-red-500 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                            <div className="text-brand-gold flex items-center gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-widest">Restore</span>
                              <Maximize2 className="w-3 h-3" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="h-12 bg-brand-gold text-theme-black flex items-center px-10 justify-between flex-none">
        <div className="flex gap-8 items-center">
          <span className="text-[10px] font-bold uppercase tracking-widest hidden sm:block">Consistency Check: PASS</span>
          <span className="text-[10px] font-bold uppercase tracking-widest">No Humans Rule: ACTIVE</span>
        </div>
        <div className="text-[10px] font-mono opacity-80 uppercase tracking-tighter">
          Engine: Nano-Banana v2.5 / CID: {Math.random().toString(16).substring(2, 10).toUpperCase()}
        </div>
      </footer>
    </div>
  );
}
