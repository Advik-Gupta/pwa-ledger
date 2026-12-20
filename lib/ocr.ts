import type { Worker } from "tesseract.js";
import type { OcrLine } from "./receipt";

let workerPromise: Promise<Worker> | null = null;
let report: (progress: number, label: string) => void = () => undefined;

const STAGES: Record<string, [number, number, string]> = {
  "loading tesseract core": [0, 0.15, "Loading the reader"],
  "initializing tesseract": [0.15, 0.2, "Loading the reader"],
  "loading language traineddata": [0.2, 0.3, "Loading English"],
  "initializing api": [0.3, 0.35, "Getting ready"],
  "recognizing text": [0.35, 1, "Reading the bill"],
};

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM, PSM } = await import("tesseract.js");
      const base = `${window.location.origin}/ocr`;
      const worker = await createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: `${base}/worker.min.js`,
        corePath: `${base}/`,
        langPath: base,
        gzip: true,
        cacheMethod: "none",
        workerBlobURL: false,
        logger: (m) => {
          const stage = STAGES[m.status];
          if (stage) report(stage[0] + (stage[1] - stage[0]) * m.progress, stage[2]);
        },
      });
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
      return worker;
    })();
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

export async function recognize(canvas: HTMLCanvasElement, onProgress: (progress: number, label: string) => void): Promise<{ text: string; lines: OcrLine[] }> {
  report = onProgress;
  onProgress(0, "Loading the reader");
  const worker = await getWorker();
  const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
  const lines: OcrLine[] = [];
  for (const block of data.blocks ?? []) for (const para of block.paragraphs) for (const line of para.lines) lines.push({ text: line.text.trim(), confidence: line.confidence });
  onProgress(1, "Done");
  return { text: data.text, lines: lines.length > 0 ? lines : data.text.split("\n").map((text) => ({ text, confidence: data.confidence })) };
}

export async function stopOcr(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (pending) await (await pending).terminate().catch(() => undefined);
}
