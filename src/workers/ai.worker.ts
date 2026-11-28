/// <reference lib="webworker" />

export {};

let aborted = false;
let isModelPreloaded = false;
let bgModule: any = null; // Cache the imported module

async function loadBgModule() {
  if (!bgModule) {
    postProgress(0, 'Loading AI model...');
    bgModule = await import('@imgly/background-removal');
  }
  return bgModule;
}

self.onmessage = async (event) => {
  if (event.data?.type === 'abort') {
    aborted = true;
    return;
  }

  const { tool, payload } = event.data;

  try {
    aborted = false;

    switch (tool) {
      case 'preload-model':
        await handlePreload();
        break;
      case 'bg-remover':
        await handleBackgroundRemoval(payload.file);
        break;
      default:
        throw new Error(`Unknown tool in ai.worker: ${tool}`);
    }
  } catch (err: any) {
    self.postMessage({ type: 'error', error: err.message });
  }
};

function assertNotAborted() {
  if (aborted) throw new Error('Operation cancelled by user.');
}

function postProgress(progress: number, message: string) {
  self.postMessage({ type: 'progress', progress, message });
}

function sendResult(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  self.postMessage({
    type: 'result',
    fileName: name,
    resultUrl: url,
  });
}

/* ================================
   Background Remover (AI / WASM)
================================ */

async function handlePreload() {
    if (isModelPreloaded) return; 

    try {
        const { preload } = await loadBgModule();
        await preload();
        isModelPreloaded = true;
        console.log("AI Model preloaded and ready.");
    } catch (err) {
        console.error("Preload failed (non-critical):", err);
    }
}

async function handleBackgroundRemoval(file: File) {
    postProgress(5, 'Initializing AI Model...');
    assertNotAborted();

    try {
        const { removeBackground } = await loadBgModule();
        
        const config: any = {
            progress: (key: string, current: number, total: number) => {
                assertNotAborted();
                const fraction = total ? (current / total) : 0;
                const percent = Math.round(fraction * 100);
                
                let message = 'Processing...';
                let uiProgress = 0;

                if (key.includes('fetch')) {
                    message = `Downloading AI Model (${percent}%)...`;
                    uiProgress = 5 + (percent * 0.4); // 5% -> 45%
                } else if (key.includes('compute')) {
                    message = `Removing Background (${percent}%)...`;
                    uiProgress = 45 + (percent * 0.5); // 45% -> 95%
                }

                postProgress(uiProgress, message);
            },
            output: {
                format: 'image/png',
                quality: 0.9
            }
        };

        const blob = await removeBackground(file, config);

        postProgress(95, 'Finalizing...');
        
        sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_nobg.png'));

    } catch (error: any) {
        if (aborted) {
            throw new Error('Operation cancelled by user.');
        }
        console.error("BG Removal Error:", error);
        throw new Error(`Background removal failed: ${error.message || 'An unknown error occurred.'}`);
    }
}
