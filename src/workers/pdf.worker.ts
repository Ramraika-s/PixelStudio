/// <reference lib="webworker" />

let aborted = false;

self.onmessage = async (event) => {
  if (event.data?.type === 'abort') {
    aborted = true;
    return;
  }

  const { tool, payload } = event.data;

  try {
    aborted = false;

    switch (tool) {
      case 'image-to-pdf':
        await handleImageToPdf(payload.files);
        break;
      case 'pdf-to-image':
        await handlePdfToImage(payload.file);
        break;
      default:
        throw new Error(`Unknown tool in pdf.worker: ${tool}`);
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
   Image → PDF
================================ */

async function handleImageToPdf(files: File[]) {
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    assertNotAborted();
    postProgress(((i + 1) / files.length) * 90, `Processing ${i + 1}/${files.length}`);

    const buf = await files[i].arrayBuffer();
    let img;

    try {
      if (files[i].type === 'image/jpeg') img = await pdfDoc.embedJpg(buf);
      else if (files[i].type === 'image/png') img = await pdfDoc.embedPng(buf);
      else continue;
    } catch (e) {
      console.error(`Skipping unsupported image ${files[i].name}: ${e}`);
      continue;
    }

    const page = pdfDoc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }

  postProgress(95, 'Finalizing PDF...');
  const bytes = await pdfDoc.save();
  sendResult(new Blob([bytes], { type: 'application/pdf' }), 'converted.pdf');
}

/* ================================
   PDF → Image (pdf.js)
================================ */

async function handlePdfToImage(file: File) {
  postProgress(5, 'Loading PDF library...');
  const pdfjsLib = await import('pdfjs-dist');
  
  // Set the worker source for pdfjs-dist
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

  const scale = 2;
  const quality = 0.85;

  postProgress(15, 'Reading PDF file...');
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument(buf).promise;

  const results: { blob: Blob; name: string }[] = [];
  const numPages = pdf.numPages;

  for (let i = 0; i < numPages; i++) {
    assertNotAborted();
    const progress = 20 + Math.round(((i + 1) / numPages) * 70);
    postProgress(progress, `Rendering page ${i + 1} of ${numPages}`);

    const page = await pdf.getPage(i + 1);
    const viewport = page.getViewport({ scale });

    const canvas = new OffscreenCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext('2d')!;
    
    await page.render({ canvasContext: ctx as any, viewport } as any).promise;

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    results.push({
      blob,
      name: `${file.name.replace(/\.pdf$/i, '')}_page_${i + 1}.jpg`,
    });
    page.cleanup();
  }

  postProgress(95, 'Finalizing results...');
  self.postMessage({ type: 'result-multi', results });
}
