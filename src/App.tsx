import React, { useState, useEffect, useRef, ChangeEvent } from 'react';
import styled, { createGlobalStyle } from 'styled-components';
import { prepareWithSegments, layoutWithLines } from '@chenglou/pretext';

const GlobalStyle = createGlobalStyle`
  body { margin: 0; background: #0f0f0f; color: #888; font-family: monospace; overflow: hidden; font-size: 11px; }
  * { box-sizing: border-box; }
  
  input[type=range] { -webkit-appearance: none; width: 100%; background: transparent; }
  input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; height: 16px; width: 16px; border-radius: 8px; background: #fff; cursor: pointer; margin-top: -6px; }
  input[type=range]::-webkit-slider-runnable-track { width: 100%; height: 4px; border-radius: 2px; cursor: pointer; background: #333; }
  
  select { background: #000; color: #fff; border: 1px solid #333; padding: 4px; font-family: monospace; font-size: 11px; width: 100%; text-transform: uppercase; cursor: pointer; }
  
  input[type="color"] { -webkit-appearance: none; border: none; width: 28px; height: 28px; padding: 0; cursor: pointer; background: transparent; }
  input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
  input[type="color"]::-webkit-color-swatch { border: 1px solid #444; border-radius: 2px; }
  
  input[type="checkbox"] { accent-color: #555; width: 16px; height: 16px; cursor: pointer; }
`;

// --- SHARED LAYOUT STYLES ---
const AppContainer = styled.div`display: flex; height: 100vh; width: 100%; flex-direction: row-reverse; overflow: hidden; @media (max-width: 800px) { flex-direction: column-reverse; }`;
const Sidebar = styled.aside`width: 320px; flex-shrink: 0; background: #141414; border-left: 1px solid #222; display: flex; flex-direction: column; @media (max-width: 800px) { width: 100%; height: 45vh; border-left: none; border-top: 1px solid #222; }`;
const CanvasArea = styled.main`flex-grow: 1; background: #0a0a0a; display: flex; justify-content: center; align-items: center; position: relative; overflow: hidden; width: 100%; cursor: crosshair;`;

// --- EDIT PAGE STYLES ---
const ScrollArea = styled.div`flex-grow: 1; overflow-y: auto; padding: 24px; display: flex; flex-direction: column; gap: 24px;`;
const BottomBar = styled.div`padding: 16px 24px; border-top: 1px solid #222; background: #141414; flex-shrink: 0; display: flex; gap: 8px;`;
const SectionTitle = styled.div`text-transform: uppercase; letter-spacing: 2px; color: #555; margin-bottom: 16px; font-weight: bold; padding-bottom: 8px; font-size: 10px; border-bottom: 1px solid #222;`;
const ControlGroup = styled.div`display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px;`;
const LabelRow = styled.div`display: flex; justify-content: space-between; align-items: center; text-transform: uppercase; letter-spacing: 1px; color: #ccc;`;
const FileInputLabel = styled.label`background: #222; color: #fff; padding: 12px; text-align: center; cursor: pointer; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; display: flex; justify-content: center; align-items: center; border: 1px solid #333; transition: 0.2s; flex-grow: 1; margin: 0; &:hover { background: #333; }`;
const DownloadBtn = styled.button`background: transparent; color: #fff; border: 1px solid #333; padding: 0 16px; cursor: pointer; transition: 0.2s; display: flex; align-items: center; justify-content: center; font-weight: bold; &:hover { background: #222; }`;

// --- LANDER STYLES ---
const DropBox = styled.div<{ $isDragging: boolean }>`
  border: 2px dashed ${props => props.$isDragging ? '#fff' : '#333'}; 
  border-radius: 8px; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; transition: 0.2s; background: ${props => props.$isDragging ? '#1a1a1a' : 'transparent'};
  &:hover { border-color: #555; background: #1a1a1a; }
`;

const AsciiBrand = styled.pre`
  font-family: monospace; font-size: 14px; font-weight: bold; color: #fff; line-height: 1; letter-spacing: 0; text-align: center;
  @media (max-width: 800px) { font-size: 8px; }
`;

const PRESETS: Record<string, string[]> = {
  DETAIL: [' ', '.', ':', '-', '=', '+', '*', 'x', 'X', '#', '@'],
  BINARY: [' ', '0', '1'],
  BLOCKS: [' ', '░', '▒', '▓', '█'],
  MATRIX: [' ', 'ﾊ', 'ﾐ', 'ﾋ', 'ｰ', 'ｳ', 'ｼ', 'ﾅ', 'ﾓ', 'ﾆ', 'ｻ', 'ﾜ', 'ﾂ', 'ｵ', 'ﾘ', 'ｱ', 'ﾎ', 'ﾃ', 'ﾏ', 'ｹ', 'ﾒ', 'ｴ', 'ｶ', 'ｷ', 'ﾑ', 'ﾕ', 'ﾗ', 'ｾ', 'ﾈ', 'ｽ', 'ﾀ', 'ﾇ', 'ﾍ']
};

const TITLE_ART = `
█████╗ ███████╗ ██████╗██╗██╗
██╔══██╗██╔════╝██╔════╝██║██║
███████║███████╗██║     ██║██║
██╔══██║╚════██║██║     ██║██║
██║  ██║███████║╚██████╗██║██║
╚═╝  ╚═╝╚══════╝ ╚═════╝╚═╝╚═╝

S Y S . C T R L  //  G E N E R A T O R
B Y   A S H L E N
`;

export default function App() {
  const [media, setMedia] = useState<{ src: string, isVideo: boolean } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
  // Controls State
  const [engineMode, setEngineMode] = useState('ASCII'); // ASCII, HALFTONE, WAVES, SOBEL, DITHER
  const [columns, setColumns] = useState(120);
  const [charColor, setCharColor] = useState('#e4e4e4');
  const [preset, setPreset] = useState('DETAIL');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [invert, setInvert] = useState(false);
  
  // Engine Specific Thresholds
  const [edgeThreshold, setEdgeThreshold] = useState(50); // Sobel
  const [ditherBias, setDitherBias] = useState(128);      // Atkinson Dither
  
  const mediaRef = useRef<HTMLVideoElement | HTMLImageElement | null>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement>(null);
  const visibleCanvasRef = useRef<HTMLCanvasElement>(null);
  
  const mouseRef = useRef({ x: -1000, y: -1000, active: false });

  const processFile = (file: File) => {
    if (file && (file.type.startsWith('video/') || file.type.startsWith('image/'))) {
      setMedia({ src: URL.createObjectURL(file), isVideo: file.type.startsWith('video') });
    }
  };

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) processFile(e.target.files[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) processFile(e.dataTransfer.files[0]);
  };

  const downloadImage = () => {
    if (!visibleCanvasRef.current) return;
    const link = document.createElement('a');
    link.download = `SYS_CTRL_${engineMode}_${Date.now()}.png`;
    link.href = visibleCanvasRef.current.toDataURL('image/png');
    link.click();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = visibleCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouseRef.current = { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY, active: true };
  };

  const handleMouseLeave = () => { mouseRef.current.active = false; };

  useEffect(() => {
    if (!media) return;
    const mediaEl = mediaRef.current;
    const hiddenCtx = hiddenCanvasRef.current?.getContext('2d', { willReadFrequently: true });
    const visibleCanvas = visibleCanvasRef.current;
    const visibleCtx = visibleCanvas?.getContext('2d');
    
    if (!mediaEl || !hiddenCtx || !visibleCanvas || !visibleCtx) return;

    let animationId: number;

    const drawFrame = () => {
      let w = 0, h = 0;
      if (media.isVideo) {
        w = (mediaEl as HTMLVideoElement).videoWidth; h = (mediaEl as HTMLVideoElement).videoHeight;
      } else {
        w = (mediaEl as HTMLImageElement).naturalWidth; h = (mediaEl as HTMLImageElement).naturalHeight;
      }

      if (w === 0 || h === 0) {
        animationId = requestAnimationFrame(drawFrame); return;
      }

      const charW = 10;
      const charH = (engineMode === 'ASCII' || engineMode === 'SOBEL') ? 18 : 10; 
      const rows = Math.floor(columns * (h / w) * (charW / charH));
      
      hiddenCanvasRef.current!.width = columns; 
      hiddenCanvasRef.current!.height = rows;
      
      hiddenCtx.filter = `brightness(${brightness}%) contrast(${contrast}%) ${invert ? 'invert(100%)' : ''}`;
      hiddenCtx.drawImage(mediaEl, 0, 0, columns, rows);
      hiddenCtx.filter = 'none'; 
      
      const pixels = hiddenCtx.getImageData(0, 0, columns, rows).data;
      
      visibleCanvas.width = columns * charW;
      visibleCanvas.height = rows * charH;
      visibleCtx.clearRect(0, 0, visibleCanvas.width, visibleCanvas.height);
      
      const mouse = mouseRef.current;

      // ==========================================
      // RENDER ENGINE ROUTING
      // ==========================================
      
      if (engineMode === 'ASCII') {
        let ascii = '';
        const charRamp = PRESETS[preset];
        for (let i = 0; i < pixels.length; i += 4) {
          const luma = (0.299 * pixels[i] + 0.587 * pixels[i+1] + 0.114 * pixels[i+2]);
          ascii += charRamp[Math.floor((luma / 255) * (charRamp.length - 1))];
          if (((i / 4) + 1) % columns === 0) ascii += '\n';
        }
        
        const font = `${charH}px monospace`;
        visibleCtx.fillStyle = charColor;
        visibleCtx.font = font;
        visibleCtx.textBaseline = "top";

        try {
          const prepared = prepareWithSegments(ascii, font, { whiteSpace: 'pre' });
          const lines = layoutWithLines(prepared, visibleCanvas.width, charH);
          for (const line of lines) {
             let targetX = line.x ?? 0;
             let targetY = line.y;
             if (mouse.active) {
               const dy = targetY - mouse.y;
               if (Math.abs(dy) < 150) {
                  const distanceRatio = 1 - (Math.abs(dy) / 150);
                  targetX += Math.sin(targetY * 0.05 - performance.now() * 0.01) * (20 * distanceRatio);
               }
             }
             visibleCtx.fillText(line.text, targetX, targetY);
          }
        } catch (err) {
          const lines = ascii.split('\n');
          lines.forEach((line, index) => { visibleCtx.fillText(line, 0, index * charH); });
        }
      } 
      
      else if (engineMode === 'SOBEL') {
        const charRamp = PRESETS[preset];
        const font = `${charH}px monospace`;
        visibleCtx.fillStyle = charColor;
        visibleCtx.font = font;
        visibleCtx.textBaseline = "top";

        const getLuma = (x: number, y: number) => {
            if (x < 0 || x >= columns || y < 0 || y >= rows) return 0;
            const i = (y * columns + x) * 4;
            return (0.299 * pixels[i] + 0.587 * pixels[i+1] + 0.114 * pixels[i+2]);
        };

        for (let y = 1; y < rows - 1; y++) {
            for (let x = 1; x < columns - 1; x++) {
                const tl = getLuma(x-1, y-1); const tc = getLuma(x, y-1); const tr = getLuma(x+1, y-1);
                const ml = getLuma(x-1, y);                               const mr = getLuma(x+1, y);
                const bl = getLuma(x-1, y+1); const bc = getLuma(x, y+1); const br = getLuma(x+1, y+1);

                const gx = -tl + tr - 2*ml + 2*mr - bl + br;
                const gy = -tl - 2*tc - tr + bl + 2*bc + br;
                const mag = Math.sqrt(gx*gx + gy*gy);
                
                if (mag > edgeThreshold) { 
                    const normalized = Math.min(mag / 400, 1);
                    const char = charRamp[Math.floor(normalized * (charRamp.length - 1))];
                    let targetX = x * charW;
                    let targetY = y * charH;
                    if (mouse.active) {
                       const dy = targetY - mouse.y;
                       if (Math.abs(dy) < 150) {
                          const distanceRatio = 1 - (Math.abs(dy) / 150);
                          targetX += Math.sin(targetY * 0.05 - performance.now() * 0.01) * (20 * distanceRatio);
                       }
                    }
                    visibleCtx.fillText(char, targetX, targetY);
                }
            }
        }
      }

      else if (engineMode === 'DITHER') {
        visibleCtx.fillStyle = charColor;
        const grid = new Float32Array(columns * rows);
        
        // Populate math grid
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < columns; x++) {
             const i = (y * columns + x) * 4;
             grid[y * columns + x] = (0.299 * pixels[i] + 0.587 * pixels[i+1] + 0.114 * pixels[i+2]);
          }
        }

        // Atkinson Error Diffusion
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < columns; x++) {
            const idx = y * columns + x;
            const oldVal = grid[idx];
            const newVal = oldVal > ditherBias ? 255 : 0;
            grid[idx] = newVal;
            
            // Push 1/8th of the error to the 6 surrounding pixels
            const err = (oldVal - newVal) / 8;
            if (x+1 < columns) grid[idx + 1] += err;
            if (x+2 < columns) grid[idx + 2] += err;
            if (y+1 < rows) {
              if (x-1 >= 0) grid[idx + columns - 1] += err;
              grid[idx + columns] += err;
              if (x+1 < columns) grid[idx + columns + 1] += err;
            }
            if (y+2 < rows) {
              grid[idx + columns*2] += err;
            }

            if (newVal === 255) {
               let targetX = x * charW;
               let targetY = y * charH;
               if (mouse.active) {
                 const dy = targetY - mouse.y;
                 if (Math.abs(dy) < 150) {
                    const distanceRatio = 1 - (Math.abs(dy) / 150);
                    targetX += Math.sin(targetY * 0.05 - performance.now() * 0.01) * (20 * distanceRatio);
                 }
               }
               visibleCtx.beginPath();
               visibleCtx.arc(targetX + charW/2, targetY + charH/2, charW * 0.4, 0, Math.PI * 2);
               visibleCtx.fill();
            }
          }
        }
      }

      else if (engineMode === 'HALFTONE') {
        visibleCtx.fillStyle = charColor;
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < columns; x++) {
             const i = (y * columns + x) * 4;
             const luma = (0.299 * pixels[i] + 0.587 * pixels[i+1] + 0.114 * pixels[i+2]);
             const normalizedLuma = luma / 255;
             const size = normalizedLuma * charW; 
             let targetX = (x * charW) + (charW - size) / 2;
             let targetY = (y * charH) + (charH - size) / 2;
             if (mouse.active) {
               const dy = targetY - mouse.y;
               if (Math.abs(dy) < 150) {
                  const distanceRatio = 1 - (Math.abs(dy) / 150);
                  targetX += Math.sin(targetY * 0.05 - performance.now() * 0.01) * (20 * distanceRatio);
               }
             }
             visibleCtx.fillRect(targetX, targetY, size, size);
          }
        }
      }

      else if (engineMode === 'WAVES') {
        visibleCtx.strokeStyle = charColor;
        visibleCtx.lineWidth = 1.5;
        for (let y = 0; y < rows; y++) {
          visibleCtx.beginPath();
          for (let x = 0; x < columns; x++) {
             const i = (y * columns + x) * 4;
             const luma = (0.299 * pixels[i] + 0.587 * pixels[i+1] + 0.114 * pixels[i+2]);
             const normalizedLuma = luma / 255;
             const waveAmplitude = 18; 
             let targetX = x * charW;
             let targetY = (y * charH) - (normalizedLuma * waveAmplitude);
             if (mouse.active) {
               const dy = targetY - mouse.y;
               if (Math.abs(dy) < 150) {
                  const distanceRatio = 1 - (Math.abs(dy) / 150);
                  targetX += Math.sin(targetY * 0.05 - performance.now() * 0.01) * (20 * distanceRatio);
               }
             }
             if (x === 0) visibleCtx.moveTo(targetX, targetY);
             else visibleCtx.lineTo(targetX, targetY);
          }
          visibleCtx.stroke();
        }
      }

      if (media.isVideo) animationId = requestAnimationFrame(drawFrame);
    };

    if (media.isVideo) {
      (mediaEl as HTMLVideoElement).play().catch(() => {});
      drawFrame();
    } else {
      (mediaEl as HTMLImageElement).onload = drawFrame;
      if ((mediaEl as HTMLImageElement).complete) drawFrame();
    }

    return () => cancelAnimationFrame(animationId);
  }, [media, columns, charColor, preset, brightness, contrast, invert, engineMode, edgeThreshold, ditherBias]);

  // --- WELCOME SCREEN RENDER ---
  if (!media) {
    return (
      <>
        <GlobalStyle />
        <AppContainer>
          <Sidebar style={{ padding: '24px' }}>
            <label 
              htmlFor="lander-upload"
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              style={{ display: 'block', width: '100%', height: '100%', cursor: 'pointer' }}
            >
              <input type="file" id="lander-upload" accept="video/*, image/*" style={{ display: 'none' }} onChange={handleUpload} />
              <DropBox $isDragging={isDragging}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
                <div style={{ fontFamily: 'monospace', fontSize: '12px', letterSpacing: '1px', color: '#888', marginTop: '24px', textAlign: 'center' }}>
                  [ INITIALIZE SOURCE ]
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: '10px', color: '#444', marginTop: '12px', textAlign: 'center' }}>
                  DRAG FILE OR CLICK
                </div>
              </DropBox>
            </label>
          </Sidebar>
          <CanvasArea>
            <AsciiBrand>{TITLE_ART}</AsciiBrand>
          </CanvasArea>
        </AppContainer>
      </>
    );
  }

  // --- MAIN APP RENDER ---
  return (
    <>
      <GlobalStyle />
      <AppContainer>
        <Sidebar>
          <ScrollArea>
            <div>
              <SectionTitle>Render Engine</SectionTitle>
              <ControlGroup>
                 <select value={engineMode} onChange={e => setEngineMode(e.target.value)}>
                    <option value="ASCII">Standard ASCII</option>
                    <option value="SOBEL">Sobel Wireframe</option>
                    <option value="DITHER">Atkinson Dither</option>
                    <option value="HALFTONE">Halftone Blocks</option>
                    <option value="WAVES">Topographic Waves</option>
                  </select>
              </ControlGroup>
            </div>
            
            <div>
              <SectionTitle>Output Detail</SectionTitle>
              <ControlGroup>
                <LabelRow><span>Color</span> <input type="color" value={charColor} onChange={e => setCharColor(e.target.value)} /></LabelRow>
              </ControlGroup>
              <ControlGroup>
                <LabelRow><span>Resolution (Cols)</span><span>{columns}</span></LabelRow>
                <input type="range" min="40" max="300" value={columns} onChange={e => setColumns(Number(e.target.value))} />
              </ControlGroup>
              
              {engineMode === 'SOBEL' && (
                <ControlGroup style={{ marginTop: '12px' }}>
                  <LabelRow><span>Edge Threshold</span><span>{edgeThreshold}</span></LabelRow>
                  <input type="range" min="10" max="150" value={edgeThreshold} onChange={e => setEdgeThreshold(Number(e.target.value))} />
                </ControlGroup>
              )}

              {engineMode === 'DITHER' && (
                <ControlGroup style={{ marginTop: '12px' }}>
                  <LabelRow><span>Dither Bias</span><span>{ditherBias}</span></LabelRow>
                  <input type="range" min="10" max="240" value={ditherBias} onChange={e => setDitherBias(Number(e.target.value))} />
                </ControlGroup>
              )}
            </div>

            {(engineMode === 'ASCII' || engineMode === 'SOBEL') && (
              <div>
                <SectionTitle>Character Setup</SectionTitle>
                <ControlGroup>
                  <LabelRow>
                    <span>Style Preset</span>
                    <select style={{ width: 'auto' }} value={preset} onChange={e => setPreset(e.target.value)}>
                      {Object.keys(PRESETS).map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </LabelRow>
                </ControlGroup>
              </div>
            )}

            <div>
              <SectionTitle>Source Tuning</SectionTitle>
              <ControlGroup>
                <LabelRow><span>Brightness</span><span>{brightness}</span></LabelRow>
                <input type="range" min="0" max="200" value={brightness} onChange={e => setBrightness(Number(e.target.value))} />
              </ControlGroup>
              <ControlGroup>
                <LabelRow><span>Contrast</span><span>{contrast}</span></LabelRow>
                <input type="range" min="0" max="200" value={contrast} onChange={e => setContrast(Number(e.target.value))} />
              </ControlGroup>
              <ControlGroup>
                <LabelRow><span>Invert Data</span> <input type="checkbox" checked={invert} onChange={e => setInvert(e.target.checked)} /></LabelRow>
              </ControlGroup>
            </div>
          </ScrollArea>

          <BottomBar>
            <input type="file" id="upload" accept="video/*, image/*" style={{ display: 'none' }} onChange={handleUpload} />
            <FileInputLabel htmlFor="upload">Load Source</FileInputLabel>
            <DownloadBtn onClick={downloadImage} title="Download Image">
              ↓
            </DownloadBtn>
          </BottomBar>
          
        </Sidebar>
        
        <CanvasArea>
          {media?.isVideo ? (
            <video ref={mediaRef as React.RefObject<HTMLVideoElement>} src={media.src} loop muted playsInline style={{ display: 'none' }} />
          ) : media ? (
            <img ref={mediaRef as React.RefObject<HTMLImageElement>} src={media.src} style={{ display: 'none' }} />
          ) : null}
          <canvas ref={hiddenCanvasRef} style={{ display: 'none' }} />
          <canvas 
            ref={visibleCanvasRef} 
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', padding: '16px' }} 
          />
        </CanvasArea>
      </AppContainer>
    </>
  );
}